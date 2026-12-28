/**
 * `beltype serve`: `beltype print` behind an HTTP door, with one Chromium kept warm, as Gotenberg does.
 *
 * @remarks
 * **One browser, one context, one holder page.** The context carries the companions' routes; the holder page opens the shared writer worker (Caster's `formeSharedWorkerUrl()`) and keeps it for as long as the page lives, so forme's WebAssembly stays warm across prints. A print is a new page in that context, routed to its own folder alone ({@link routeDocument}), run through {@link printOnPage} with `sharedWriter`, and closed.
 *
 * **One kept print page, for a document with no script of its own.** A print re-seats the kept page as Caster's kept frame does (`document.open()` keeps the `Window`, so the realm, Caster's registry and the companions' modules stay warm; *the printer runs in the realm it prints*, Caster's DESIGN.md S20, S87, S89): its routes are swapped for the print's folder, the served document is written in, and each module script the document names gets a query of its own. That page is shared only by a document whose text, its JSON-LD data blocks aside, holds none of `<script`, `<iframe`, `<object`, `<embed`, `<frame`, `<portal`, `javascript:` or an `on…=` attribute ({@link keptRoad}); any other gets a new page, and the log line names the road. A print that fails or times out closes the kept page, and the next opens a new one.
 *
 * **A mail merge, on the same page.** `POST /templates` takes a template's folder once, and `POST /templates/<id>/print` takes one customer's values and rows as JSON. Every customer seats the template, written anew as the kept page's document, and merges in the tab (`merge-tab.ts`): the `Window` stays, with the modules, the faces and the warm writer, and nothing of the customer before's document does. That is the `seated` road, the default (ruled 2026-11-19, *a mail merge seats the template for every customer* in `codeberg.org/BelType/decisions`); `mergeRoad` (`--merge-road`) chooses another ({@link MergeRoad}). Under `kept`, the default until then, a customer after the first has only the top-level boxes that changed replaced and the cut resumed, and where the shape of the body changed, or Cicero will not promise the patch, the template is seated again and the log line says why; it is 47 ms a bill cheaper (measured 2026-11-18, 279 against 326) and prints what the printer froze into a box no customer changes, a page number read there among it, as the customer before's. Under `fresh` each customer has a page of their own.
 *
 * **One at a time in each worker, and kept alive.** A worker is the browser, context, holder page and kept page above, with a promise chain that runs its prints in turn; `--workers` says how many the server runs, one unless told, and a print goes to the worker with the least waiting, a customer to one that has their template seated where two wait alike. A worker's browser is closed and started again (routes, holder page, warm-up) after `restartAfter` prints and after a print that failed with a 500, and a disconnected browser is started again before the next print; the workers' first restarts are spread, so the server slows and does not stop. The warm-up prints a built-in document twice under forme, so the first request is warm too.
 *
 * @packageDocumentation
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright-core';
import { ciceroFlags } from '@beltype/cicero/flags';
import { BuildError, ValidationError, FlagError } from '@beltype/common/errors';
import { cliFlags, createdFromEnv, parseFlagArgs, type Given } from './flags.ts';
import { ARGS, ORIGIN, VIEWPORT, documentAssets, servedHtml, routeCompanions, routeDocument, printOnPage, cutAndPrint, refusal, deferralLine, noticeLine, standardOf, type Assets, type Printed } from './run.ts';
import { keepMergeInPage, reseatInPage, seatMergeInPage, type Archival, type Conformance, type Refusal } from './in-page.ts';
import type { MergeData } from './merge-tab.ts';

/** `maxUpload` is in bytes and `timeout` in milliseconds here; the command line speaks megabytes and seconds. `sandbox` false launches Chromium without its sandbox, for a container that runs as root. `allowedHosts` are the `Host` values answered besides the bound address, each `name` (any port) or `name:port`; a wildcard bind answers them alone and will not start without one. `workers` is how many prints run at once, each in a browser of its own, one where it is not given. `mergeRoad` is how much of the customer before a mail merge's kept page carries to the next ({@link MergeRoad}), `seated` where it is not given. `keepFonts` has each worker's writer keep the font programs and pictures it has checked between prints (Caster's `formeKeepsBlobs`), under `caster.writer=forme` only; the file is the same either way. `onBrowser` is told each browser as it starts, for tests. */
/**
 * What a mail merge's customer finds of the customer before: under `kept` the page, with only the top-level boxes that changed replaced; under `seated` the page's `Window` alone, the template written anew as a document for every customer; under `fresh` nothing, a page of their own, closed after.
 */
export type MergeRoad = 'kept' | 'seated' | 'fresh';
export const MERGE_ROADS: readonly MergeRoad[] = ['seated', 'kept', 'fresh'];

export type ServeOptions = { host: string; port: number; maxUpload: number; timeout: number; restartAfter: number; workers?: number; mergeRoad?: MergeRoad; keepFonts?: boolean; sandbox?: boolean; allowedHosts?: string[]; log?: (line: string) => void; onBrowser?: (browser: Browser) => void };

const HOLDER_PATH = '/_beltype/holder.html';
const HOLDER = `<!doctype html><html><head><meta charset="utf-8"><title>holder</title></head><body><script type="module">
const c = await import('/_beltype/caster/src/index.js');
window.sw = new SharedWorker(c.formeSharedWorkerUrl(), { type: 'module', name: 'forme' });
</script></body></html>`;

// Run from src/ or from dist/src/: the package root is the first folder up that holds `assets`.
export const WARMUP_FONT = [1, 2].map((up) => fileURLToPath(new URL(`${'../'.repeat(up)}assets/warmup/SourceSans3-Variable.woff2`, import.meta.url))).find((f) => fs.existsSync(f))!;
const WORDS = 'the quick brown fox jumps over a lazy dog while leaf litter decomposes along an altitudinal gradient and soil carbon settles slowly beneath the canopy of old beech and spruce'.split(' ');
const paragraph = (n: number) => Array.from({ length: 90 }, (_, i) => WORDS[(i * 7 + n * 3) % WORDS.length]).join(' ') + '.';
/** Plain paragraphs and one heading, in the one face the CLI ships for it (`assets/warmup/`, SIL OFL): neither Cicero nor Caster supplies a default face, and Caster refuses a document with none. */
export const WARMUP = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Warm-up</title><style>@font-face { font-family: Warm; src: url(warm.woff2) format("woff2"); font-weight: 200 900 } @page { size: A4; margin: 20mm } body { font: 11pt/1.4 Warm }</style></head><body><h1>Warm-up</h1>${Array.from({ length: 16 }, (_, n) => `<p>${paragraph(n)}</p>`).join('')}</body></html>`;

/** One print's road and the milliseconds of each step, by name. */
type Trace = { road: 'kept' | 'fresh' | 'merge seated' | 'merge kept' | 'merge fresh'; ms: Record<string, number> };

/** A template uploaded once: its folder on disk and the run's values. */
type Template = { id: string; root: string; author: string; given: Given };

/** ponytail: the oldest template is dropped past this, and its id answers 404; a named delete when a host needs to hold more. */
const TEMPLATES_KEPT = 16;

const DOC_PATH = '/index.html';

/** The binds that listen on every address, under which a request's `Host` cannot be checked against one name. */
const WILDCARD = new Set(['0.0.0.0', '::', '[::]']);

const lapper = (steps: Record<string, number>) => {
  const began: Record<string, number> = {};
  return { start: (name: string) => { began[name] = performance.now(); }, end: (name: string) => { steps[name] = performance.now() - (began[name] ?? performance.now()); } };
};

/** One metric of `Server-Timing` (RFC 9110's token for a name), its milliseconds to a tenth. */
const metric = (name: string, ms: number) => `${name.replace(/[^\w!#$%&'*+.^`|~-]/g, '-')};dur=${Math.round(ms * 10) / 10}`;

/**
 * A print's answer's `Server-Timing`: the road, the worker where there are several, then a metric a step in time's order, and the whole.
 *
 * @remarks
 * `read` is the request's body read and parsed, `queue` the wait for the worker's turn (a restart of its browser included), then the print's own steps as the log line names them (`folder`, `page`, `load`, `merge`, `cut`, `print`, `close`; a step the road does not take is absent). After `print` come its parts, each inside it: `print-ready` (Caster's module and the writer's port), `print-settled` (the wait for Cicero's `settled()`, which the cut already awaited), Caster's stages as `caster-<stage>`, `caster-rest` (Caster's `print()` beyond its stages, never below zero, since each stage is rounded to a tenth), `print-encode` (the bytes to base64 in the page), `print-cross` (the `evaluate` call beyond the page's own time), `print-decode` (base64 to bytes in node) and `print-rest` (what the step holds beyond those). `total` is from the request's arrival to the answer's head. The testbench parses these names; keep them.
 */
export const serverTiming = (trace: Trace, printed: Printed, at: { read: number; queue: number; total: number; worker?: number }): string => {
  const out = [`road;desc="${trace.road}"`, ...(at.worker !== undefined ? [`worker;desc="${at.worker}"`] : []), metric('read', at.read), metric('queue', at.queue)];
  for (const [name, ms] of Object.entries(trace.ms)) {
    out.push(metric(name, ms));
    const parts = printed.parts;
    if (name !== 'print' || !parts) continue;
    const stages = Object.entries(printed.caster?.ms ?? {}).map(([k, v]) => [k, Number(v)] as const);
    out.push(metric('print-ready', parts.ready), metric('print-settled', parts.settled), ...stages.map(([k, v]) => metric(`caster-${k}`, v)), metric('caster-rest', Math.max(0, parts.caster - stages.reduce((t, [, v]) => t + v, 0))), metric('print-encode', parts.encode), metric('print-cross', parts.cross), metric('print-decode', parts.decode), metric('print-rest', ms - parts.ready - parts.settled - parts.caster - parts.encode - parts.cross - parts.decode));
  }
  out.push(metric('total', at.total));
  return out.join(', ');
};

const stepsLine = ({ road, ms: steps }: Trace, printed: Printed) => `road ${road}; ${['page', 'load', 'merge', 'cut', 'print', 'close'].map((n) => `${n} ${Math.round(steps[n] ?? 0)}`).join(', ')}; caster ${Object.entries(printed.caster?.ms ?? {}).map(([k, v]) => `${k} ${Math.round(Number(v))}`).join(', ')}`;

/** A JSON-LD data block, which the browser never runs: an opening tag with that attribute and at most a plain `id`, as a store host saves it, to the first `</script` (the tokenizer ends the element there or later, never sooner, so what is cut is always inside the block). */
const DATA_BLOCK = /<script\s+type\s*=\s*(["']?)application\/ld\+json\1(?:\s+id\s*=\s*(["']?)[\w-]+\2)?\s*>[\s\S]*?<\/script/gi;

/** Whether a document may share the kept page: only one with no script of its own (the `Window` outlives `document.open()`, and so does a timer, a listener or a global a script left on it). A JSON-LD data block is data, not script, and does not count. The test is conservative; a false alarm costs only speed. */
export const keptRoad = (html: string) => !/<script|<iframe|<object|<embed|<frame|<portal|javascript:|\bon[a-z]+\s*=/i.test(html.replace(DATA_BLOCK, ''));

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

export async function serve(options: ServeOptions): Promise<{ url: string; close(): Promise<void> }> {
  const log = options.log ?? ((line: string) => console.log(line));
  const wildcard = WILDCARD.has(options.host);
  const allowed = new Set((options.allowedHosts ?? []).map((h) => h.toLowerCase()));
  if (wildcard && !allowed.size) throw new ValidationError(`beltype serve: --host ${options.host} listens on every address, so the server cannot tell its own name from a rebound one; name the hosts it answers with --allowed-hosts <name[:port],…>.`);
  const assets: Assets = documentAssets();
  const templates = new Map<string, Template>();
  let version = 'unknown';
  /** Prints ended and prints begun: the first is what `/health` tells, the second numbers the log's lines. */
  let prints = 0;
  let started = 0;
  const count = options.workers ?? 1;
  const keepBlobs = options.keepFonts === true;
  const mergeRoad = options.mergeRoad ?? 'seated';

  /**
   * A worker: everything one print needs and no other print may touch while it runs: a browser, its context and routes, the holder page with the shared writer, the kept page with the template seated on it and the faces it has seen, and a promise chain of its own.
   *
   * @remarks
   * Not several pages in one browser: what a print could not fetch is noted once for the whole context, so two prints at once could not tell whose miss it was, and the shared writer is one for the browser. Measured 2026-11-16 in the testbench (its `docs/plan.md`, *The server in parallel*): four servers sharing four CPUs printed 2.6 to 3.2 times what one did, and a print keeps about 1.2 CPUs busy, so workers past the machine's CPUs gain nothing.
   */
  const worker = (n: number) => {
    /** What the print running now could not answer; null between prints, so a page left over from one never writes into the next. */
    let active: Set<string> | null = null;
    /** The routes' one sink, context's and pages' alike: a kept page's routes outlive the print that set them. */
    const missing = { add: (entry: string) => active?.add(entry) };
    /** The page the print running now uses, which a timeout closes. */
    let current: Page | null = null;
    let kept: Page | null = null;
    /** The template whose merge the kept page shows, or null when it shows anything else. */
    let seated: string | null = null;
    /** What Cicero could not honour in the seated template's style sheets, which a later customer's run does not judge again. */
    let seatedNotices: string[] = [];
    /** The SHA-256 of the bytes the kept page was served at each font address: Chromium keeps the first face it measured for a URL, so other bytes at a known address need a fresh page. */
    const fontSeen = new Map<string, string>();
    let reseats = 0;
    let browser: Browser | null = null;
    let context: BrowserContext | null = null;
    let restarting = false;
    let needsRestart = false;
    let sinceStart = 0;
    let queued = 0;
    /** The prints waiting and the one running. */
    let pending = 0;
    let tail: Promise<unknown> = Promise.resolve();

    const stopBrowser = async () => {
      const old = browser;
      browser = context = kept = seated = null;
      await old?.close().catch(() => {});
    };

    /** The kept page, opened on a blank document at the document's own path so that relative references resolve as a print's would. */
    const openKept = async () => {
      const page = await context!.newPage();
      page.on('pageerror', (error) => console.warn(`page error: ${error.message}`));
      await routeDocument(page, missing, { root: path.join(os.tmpdir(), 'beltype-serve-none'), docPath: DOC_PATH, served: servedHtml('<!doctype html><html><head></head><body></body></html>') });
      await page.goto(ORIGIN + DOC_PATH, { waitUntil: 'load' });
      seated = null;
      fontSeen.clear();
      return kept = page;
    };

    /** Closes `page`, and forgets it if it is the kept one: a page a failed or timed-out print used is never reused. */
    const closePage = async (page: Page) => {
      if (kept === page) kept = seated = null;
      await page.close().catch(() => {});
    };

    /** Run `html` and `files` through the print's road: re-seated on the kept page where the document carries no script of its own, else on a new page. The folder is gone after. */
    const render = async (files: Map<string, Uint8Array>, given: Given, created: string | undefined, trace: Trace = { road: 'fresh', ms: {} }): Promise<Printed> => {
      const lapped = lapper(trace.ms);
      lapped.start('folder');
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'beltype-serve-'));
      const mine = new Set<string>();
      try {
        for (const [name, bytes] of files) {
          const file = path.join(root, ...name.split('/'));
          fs.mkdirSync(path.dirname(file), { recursive: true });
          fs.writeFileSync(file, bytes);
        }
        lapped.end('folder');
        const flags = { caster: given.caster, cicero: ciceroFlags.resolve(given.cicero as never), beltype: cliFlags.resolve(given.beltype as never) };
        const author = Buffer.from(files.get('index.html')!).toString('utf8');
        const served = servedHtml(author);
        const keep = keptRoad(author);
        trace.road = keep ? 'kept' : 'fresh';
        lapped.start('page');
        const fonts = [...files].filter(([name]) => /\.(woff2?|ttf|otf)$/i.test(name)).map(([name, bytes]) => [name, crypto.createHash('sha256').update(bytes).digest('hex')] as const);
        if (keep && kept && fonts.some(([name, hash]) => fontSeen.get(name) !== undefined && fontSeen.get(name) !== hash)) await closePage(kept);
        const page = current = keep ? (kept ?? await openKept()) : await context!.newPage();
        if (keep) for (const [name, hash] of fonts) fontSeen.set(name, hash);
        active = mine;
        try {
          if (keep) {
            seated = null;
            await page.unrouteAll({ behavior: 'wait' });
          }
          await routeDocument(page, missing, { root, docPath: DOC_PATH, served });
          lapped.end('page');
          const reseat = keep ? served.replace(/(<script type="module" src="[^"?]+)"/g, `$1?kept=${++reseats}"`) : undefined;
          const printed = await printOnPage(page, mine, flags, { docPath: DOC_PATH, sharedWriter: true, keepBlobs, progress: { step: lapped.start, lap: lapped.end }, ...(reseat !== undefined ? { reseat } : {}), ...(created !== undefined ? { created } : {}) });
          lapped.end('print');
          if (mine.size) throw refusal(mine, null);
          if (!keep) { lapped.start('close'); await closePage(page); lapped.end('close'); }
          return printed;
        } catch (error) {
          await closePage(page);
          throw error;
        }
      } finally {
        if (active === mine) active = null;
        fs.rmSync(root, { recursive: true, force: true });
      }
    };

    /** One customer of `template`. On the kept page, under the `kept` road the changed boxes are replaced where the template is seated, else the template is seated and merged, as it is for every customer under `seated`; under `fresh` the template is loaded and merged on a page of the customer's own. */
    const renderMerge = async (template: Template, data: MergeData, created: string | undefined, trace: Trace): Promise<Printed> => {
      const flags = { caster: template.given.caster, cicero: ciceroFlags.resolve(template.given.cicero as never), beltype: cliFlags.resolve(template.given.beltype as never) };
      const mine = new Set<string>();
      const lapped = lapper(trace.ms);
      lapped.start('page');
      const fresh = mergeRoad === 'fresh';
      const page = current = fresh ? await context!.newPage() : kept ?? await openKept();
      active = mine;
      lapped.end('page');
      const merged = <T extends object>(answer: T | Refusal): T => {
        if ('refused' in answer) throw refusal(mine, answer);
        return answer;
      };
      try {
        let resumeAt: unknown = null;
        lapped.start('merge');
        if (mergeRoad === 'kept' && seated === template.id) {
          const answer = merged(await page.evaluate(keepMergeInPage, data));
          if ('again' in answer) {
            log(`beltype serve: the template is seated again: ${answer.again}`);
            seated = null;
          } else {
            resumeAt = answer.resumeAt;
            trace.road = 'merge kept';
          }
        }
        if (fresh || mergeRoad === 'seated' || seated !== template.id) {
          lapped.start('load');
          const served = servedHtml(template.author);
          if (fresh) {
            page.on('pageerror', (error) => console.warn(`page error: ${error.message}`));
            await routeDocument(page, missing, { root: template.root, docPath: DOC_PATH, served });
            await page.goto(ORIGIN + DOC_PATH, { waitUntil: 'load' });
          } else {
            seated = null;
            await page.unrouteAll({ behavior: 'wait' });
            await routeDocument(page, missing, { root: template.root, docPath: DOC_PATH, served });
            await page.evaluate(reseatInPage, served.replace(/(<script type="module" src="[^"?]+)"/g, `$1?kept=${++reseats}"`));
          }
          lapped.end('load');
          lapped.start('merge');
          merged(await page.evaluate(seatMergeInPage, { template: template.author, data }));
          if (!fresh) seated = template.id;
          trace.road = fresh ? 'merge fresh' : 'merge seated';
        }
        lapped.end('merge');
        const printed = await cutAndPrint(page, mine, flags, { sharedWriter: true, keepBlobs, resumeAt, progress: { step: lapped.start, lap: lapped.end }, ...(created !== undefined ? { created } : {}) });
        lapped.end('print');
        if (trace.road === 'merge kept') printed.notices = [...new Set([...seatedNotices, ...printed.notices])];
        else seatedNotices = printed.sheetNotices;
        if (mine.size) throw refusal(mine, null);
        if (fresh) { lapped.start('close'); await closePage(page); lapped.end('close'); }
        return printed;
      } catch (error) {
        await closePage(page);
        throw error;
      } finally {
        if (active === mine) active = null;
      }
    };

    const start = async (since = 0) => {
      browser = await chromium.launch({ headless: true, args: ARGS, chromiumSandbox: options.sandbox ?? true });
      const mine = browser;
      version = mine.version();
      mine.on('disconnected', () => { if (browser === mine) needsRestart = true; });
      options.onBrowser?.(mine);
      context = await mine.newContext({ viewport: VIEWPORT, serviceWorkers: 'block' });
      await routeCompanions(context, missing, assets);
      // Registered after the companions' routes, so it runs first.
      await context.route(ORIGIN + HOLDER_PATH, (route) => route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: servedHtml(HOLDER) }));
      const holder = await context.newPage();
      await holder.goto(ORIGIN + HOLDER_PATH, { waitUntil: 'load' });
      await holder.waitForFunction(() => (window as unknown as { sw?: unknown }).sw !== undefined);
      await openKept();
      const given = await parseFlagArgs(['caster.writer=forme']);
      for (const n of [1, 2]) {
        const printed = await render(new Map([['index.html', Buffer.from(WARMUP)], ['warm.woff2', fs.readFileSync(WARMUP_FONT)]]), given, undefined);
        log(`beltype serve: warm-up ${n}: ${printed.pages} pages, forme write ${printed.caster?.ms['emit'] ?? '?'} ms`);
      }
      needsRestart = false;
      sinceStart = since;
    };

    const restart = async () => {
      restarting = true;
      try {
        await stopBrowser();
        log(`beltype serve: restarting the browser${count > 1 ? ` of worker ${n + 1}` : ''}`);
        await start();
      } catch (error) {
        needsRestart = true;
        throw error;
      } finally {
        restarting = false;
      }
    };

    /** Runs `job` after every earlier job and after any restart it needs; the restart a job asks for happens before the next one. */
    const enqueue = <T>(job: () => Promise<T>): Promise<T> => {
      queued++;
      pending++;
      const result = tail.then(async () => {
        queued--;
        if (needsRestart || sinceStart >= options.restartAfter) await restart();
        return job();
      });
      const done = () => { pending--; };
      result.then(done, done);
      tail = result.then(async () => { if (needsRestart || sinceStart >= options.restartAfter) await restart(); }).catch(() => {});
      return result;
    };

    /** A print's turn: logged, held to the timeout, and counted towards a restart. `asked` and `began` are when it was queued and when its turn came. */
    const inTurn = (writer: string, run: (trace: Trace) => Promise<Printed>): Promise<{ bytes: Buffer; printed: Printed; writer: string; trace: Trace; asked: number; began: number; worker?: number }> => {
      const asked = performance.now();
      return enqueue(async () => {
        const began = performance.now();
        const id = ++started;
        log(`beltype serve: print ${id} started${count > 1 ? ` on worker ${n + 1}` : ''}`);
        const t0 = performance.now();
        const trace: Trace = { road: 'fresh', ms: {} };
        const running = run(trace);
        let timer: NodeJS.Timeout | undefined;
        const limit = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new HttpError(504, `beltype serve: the print took over ${options.timeout / 1000} s.`)), options.timeout); });
        try {
          const printed = await Promise.race([running, limit]);
          prints++;
          sinceStart++;
          log(`beltype serve: print ${id}: 200, ${printed.pages} pages, ${writer}, ${Math.round(performance.now() - t0)} ms (write ${printed.caster?.ms['emit'] ?? '?'} ms)`);
          log(`beltype serve: print ${id}: ${stepsLine(trace, printed)}`);
          return { bytes: printed.bytes, printed, writer, trace, asked, began, ...(count > 1 ? { worker: n + 1 } : {}) };
        } catch (error) {
          prints++;
          sinceStart++;
          running.catch(() => {});
          if (error instanceof HttpError) {
            // The page the print still runs on is closed, so it asks for nothing more, and the print is let end, so its folder goes before the answer.
            if (current) await closePage(current);
            if (kept) await closePage(kept);
            await running.catch(() => {});
          }
          if (!(error instanceof BuildError) && !(error instanceof HttpError)) needsRestart = true;
          throw error;
        } finally {
          clearTimeout(timer);
        }
      });
    };

    return { start, stop: stopBrowser, inTurn, render, renderMerge, load: () => pending + (restarting ? 1e6 : 0), queued: () => queued, restarting: () => restarting, seated: () => seated, settled: () => tail };
  };

  const workers = Array.from({ length: count }, (_, n) => worker(n));
  // The first restarts are spread over the workers, so no two come due together: the server slows where one worker would stop.
  await Promise.all(workers.map((w, n) => w.start(Math.floor((options.restartAfter * (count - 1 - n)) / count))));
  /** The worker a print goes to: the one with the least waiting, and among equals one whose kept page already shows the print's template, or shows none for a folder, so that no seated template is lost for nothing. A worker starting its browser again is the last choice. */
  const pick = (template: string | null) => workers.reduce((best, w) => (w.load() < best.load() || (w.load() === best.load() && w.seated() === template && best.seated() !== template) ? w : best));

  /** A request's form: the document's files, the flags, and the instant the file says it was made. */
  const readDocument = async (req: http.IncomingMessage): Promise<{ files: Map<string, Uint8Array>; args: string[]; given: Given; created: string | undefined; writer: string }> => {
    const form = await readForm(req, options.maxUpload);
    const files = new Map<string, Uint8Array>();
    const args: string[] = [];
    let created: string | undefined;
    for (const [name, value] of form.entries()) {
      if (typeof value !== 'string') {
        files.set(plainName(name), new Uint8Array(await value.arrayBuffer()));
      } else if (name === 'created') {
        created = instant(value);
      } else {
        if (name === 'beltype.check') throw new ValidationError('beltype serve: beltype.check is refused; the server writes no files of its own.');
        args.push(`${name}=${value}`);
      }
    }
    if (!files.has('index.html')) throw new ValidationError('beltype serve: the form has no index.html file.');
    const given = await parseFlagArgs(args);
    created ??= createdFromEnv();
    return { files, args, given, created, writer: String(given.caster['writer'] ?? 'pdf-lib') };
  };

  const print = async (req: http.IncomingMessage) => {
    const { files, given, created, writer } = await readDocument(req);
    const w = pick(null);
    return w.inTurn(writer, (trace) => w.render(files, given, created, trace));
  };

  /** A template's folder, kept on disk under the hash of what it holds, so uploading it again is the same template. */
  const uploadTemplate = async (req: http.IncomingMessage): Promise<string> => {
    const { files, args, given } = await readDocument(req);
    const author = Buffer.from(files.get('index.html')!).toString('utf8');
    if (!keptRoad(author)) throw new ValidationError('beltype serve: a template holds no script of its own, nor an <iframe>, <object>, <embed>, <frame>, <portal>, javascript: or on…= attribute: the merge runs in one kept page, which they would outlive.');
    if (author.search(DATA_BLOCK) < 0) throw new ValidationError('beltype serve: a template has a data block, a <script type="application/ld+json">; this one has none.');
    const hash = crypto.createHash('sha256');
    for (const name of [...files.keys()].sort()) hash.update(name).update('\0').update(files.get(name)!).update('\0');
    const id = hash.update(args.sort().join('\0')).digest('hex').slice(0, 32);
    if (templates.has(id)) return id;
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'beltype-template-'));
    for (const [name, bytes] of files) {
      const file = path.join(root, ...name.split('/'));
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, bytes);
    }
    templates.set(id, { id, root, author, given });
    for (const old of templates.values()) {
      if (templates.size <= TEMPLATES_KEPT) break;
      if (workers.some((w) => w.seated() === old.id)) continue;
      templates.delete(old.id);
      fs.rmSync(old.root, { recursive: true, force: true });
    }
    return id;
  };

  /** One customer of a template: the body is JSON, `{ values, rows, created }`. */
  const printMerge = async (id: string, req: http.IncomingMessage) => {
    const template = templates.get(id);
    if (!template) throw new HttpError(404, `beltype serve: no template ${id}; POST its folder to /templates (the oldest are dropped past ${TEMPLATES_KEPT}, and a restart of the server forgets them all).`);
    const { data, created } = mergeBody(await readBody(req, options.maxUpload));
    const w = pick(template.id);
    return w.inTurn(String(template.given.caster['writer'] ?? 'pdf-lib'), (trace) => w.renderMerge(template, data, created ?? createdFromEnv(), trace));
  };

  /** The `Host` a request must name; set once the server listens. */
  let authority = '';
  /**
   * Whether a request does not name this server, or comes from a page of another origin: a page in the user's browser can POST a form here with no preflight, and a rebound name reaches it under its own `Host`.
   *
   * @remarks
   * Under a wildcard bind (`0.0.0.0`, `::`) the server cannot know which name it is reached by, so the `Host` must be on `allowedHosts`, which `serve` demands there. An entry with no port names the host on any port.
   */
  const foreign = (req: http.IncomingMessage) => {
    const host = (req.headers.host ?? '').toLowerCase();
    const named = (!wildcard && host === authority) || allowed.has(host) || allowed.has(host.replace(/:\d+$/, ''));
    if (!named) return true;
    const origin = req.headers.origin;
    return origin !== undefined && origin !== '' && origin.toLowerCase() !== `http://${host}`;
  };

  const server = http.createServer(async (req, res) => {
    const send = (status: number, type: string, body: string | Buffer, headers: Record<string, string | number> = {}) => {
      res.writeHead(status, { 'content-type': type, ...headers });
      res.end(body);
    };
    const text = (status: number, message: string) => send(status, 'text/plain; charset=utf-8', message + '\n');
    const arrived = performance.now();
    try {
      if (foreign(req)) throw new HttpError(403, `beltype serve: refused a request for ${req.headers.host ?? 'no host'} from ${req.headers.origin ?? 'no origin'}; it answers ${[...(wildcard ? [] : [authority]), ...allowed].join(', ')} and no page of another origin.`);
      const pathname = new URL(req.url ?? '/', 'http://x').pathname;
      if (pathname === '/health') {
        if (req.method !== 'GET') return text(405, 'beltype serve: /health takes GET.');
        // Restarting only when no worker can take a print: one worker starting its browser again slows the server and does not stop it.
        const restarting = workers.every((w) => w.restarting());
        return send(restarting ? 503 : 200, 'application/json', JSON.stringify({ status: restarting ? 'restarting' : 'up', chromium: version, prints, queued: workers.reduce((t, w) => t + w.queued(), 0), workers: count }));
      }
      if (pathname === '/templates') {
        if (req.method !== 'POST') return text(405, 'beltype serve: /templates takes POST.');
        return send(201, 'application/json', JSON.stringify({ template: await uploadTemplate(req) }));
      }
      const merge = /^\/templates\/([0-9a-f]+)\/print$/.exec(pathname);
      if (pathname !== '/print' && !merge) return text(404, `beltype serve: no ${pathname}; there is POST /print, POST /templates, POST /templates/<id>/print and GET /health.`);
      if (req.method !== 'POST') return text(405, `beltype serve: ${pathname} takes POST.`);
      const { bytes, printed, trace, asked, began, worker } = await (merge ? printMerge(merge[1]!, req) : print(req));
      for (const warning of printed.warnings) log(`beltype serve: warning: ${typeof warning === 'string' ? warning : JSON.stringify(warning)}`);
      for (const deferral of printed.deferred) log(`beltype serve: ${deferralLine(deferral)}`);
      for (const sentence of printed.notices) log(`beltype serve: ${noticeLine(sentence)}`);
      const timing = serverTiming(trace, printed, { read: asked - arrived, queue: began - asked, total: performance.now() - arrived, ...(worker !== undefined ? { worker } : {}) });
      send(200, 'application/pdf', bytes, { 'server-timing': timing, 'x-beltype-pages': printed.pages, 'x-beltype-notices': printed.notices.length, ...(printed.words === null ? {} : { 'x-beltype-words': printed.words, 'x-beltype-warnings': printed.warnings.length, 'x-beltype-deferred': printed.deferred.length }), ...standardHeader(printed.conformance, printed.archival, printed.version) });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const status = error instanceof HttpError ? error.status : error instanceof BuildError ? 422 : error instanceof ValidationError || error instanceof FlagError ? 400 : 500;
      log(`beltype serve: ${req.method} ${req.url}: ${status}`);
      if (status === 413 || status === 403) {
        // Keep nothing more: answer, discard what still arrives (a client cut off mid-write sees EPIPE, not the answer), and drop the connection after a second if the client is still sending.
        res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8' });
        res.end(message + '\n', () => {
          req.resume();
          setTimeout(() => req.destroy(), 1000).unref();
        });
      } else if (!res.headersSent) text(status, message);
    }
  });
  await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(options.port, options.host, resolve); });
  const address = server.address() as { port: number };
  authority = `${options.host.includes(':') ? `[${options.host}]` : options.host}:${address.port}`.toLowerCase();
  const url = `http://${authority}`;
  log(`beltype serve: listening on ${url}`);
  return {
    url,
    async close() {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await Promise.all(workers.map((w) => w.settled()));
      await Promise.all(workers.map((w) => w.stop()));
      for (const { root } of templates.values()) fs.rmSync(root, { recursive: true, force: true });
    }
  };
}

/** The request's body, read up to `limit` bytes. @throws {HttpError} 413 as soon as the count passes the limit. */
async function readBody(req: http.IncomingMessage, limit: number): Promise<Buffer<ArrayBuffer>> {
  const declared = Number(req.headers['content-length'] ?? 0);
  if (declared > limit) throw new HttpError(413, `beltype serve: the upload is ${declared} bytes, over the limit of ${limit}.`);
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > limit) throw new HttpError(413, `beltype serve: the upload is over the limit of ${limit} bytes.`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/** One customer's JSON: `values` a flat object of strings, numbers and booleans, `rows` a table of arrays of flat objects whose cells are each a string or a value-and-text pair, `created` an instant. @throws {ValidationError} */
function mergeBody(body: Buffer): { data: MergeData; created: string | undefined } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body.toString('utf8'));
  } catch {
    throw new ValidationError('beltype serve: the customer is JSON: { "values": { … }, "rows": { "<table>": [ { … } ] } }; the body does not parse.');
  }
  const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
  if (!isObject(parsed)) throw new ValidationError('beltype serve: the customer is a JSON object with "values" and "rows".');
  const { values = {}, rows = {}, created } = parsed;
  if (!isObject(values) || Object.values(values).some((v) => !['string', 'number', 'boolean'].includes(typeof v))) throw new ValidationError('beltype serve: "values" is an object of strings, numbers and booleans.');
  if (!isObject(rows) || Object.values(rows).some((table) => !Array.isArray(table) || table.some((row) => !isObject(row)))) throw new ValidationError('beltype serve: "rows" is an object of tables, each an array of objects.');
  // A cell the tab cannot write would print blank, or fail inside the merge: refuse it here, naming where it is.
  const isCell = (c: unknown) => typeof c === 'string' || (isObject(c) && ['number', 'boolean'].includes(typeof c['value']) && typeof c['text'] === 'string');
  for (const [table, list] of Object.entries(rows as Record<string, Record<string, unknown>[]>)) {
    for (const [i, row] of list.entries()) {
      for (const [column, cell] of Object.entries(row)) if (!isCell(cell)) throw new ValidationError(`beltype serve: in table "${table}", row ${i + 1}, column "${column}": a cell is a string or { "value": <number or boolean>, "text": <string> }; got ${JSON.stringify(cell)}.`);
    }
  }
  if (created !== undefined && typeof created !== 'string') throw new ValidationError('beltype serve: "created" is an ISO 8601 instant.');
  return { data: { values, rows } as MergeData, created: created === undefined ? undefined : instant(created) };
}

/** The request's multipart form, read up to `limit` bytes. @throws {HttpError} 413 as soon as the count passes the limit; {ValidationError} where the body is not a form. */
async function readForm(req: http.IncomingMessage, limit: number): Promise<FormData> {
  const body = await readBody(req, limit);
  const type = req.headers['content-type'] ?? '';
  if (!/^multipart\/form-data/i.test(type)) throw new ValidationError('beltype serve: POST /print takes multipart/form-data.');
  try {
    return await new Response(body, { headers: { 'content-type': type } }).formData();
  } catch {
    throw new ValidationError('beltype serve: the body is not a well-formed multipart/form-data.');
  }
}

/** A file's name as a path relative to the document: plain segments joined by `/`. @throws {ValidationError} where it is absolute, climbs out or is not a plain name. */
function plainName(name: string): string {
  const segments = name.split('/');
  if (!name || segments.some((s) => s === '' || s === '.' || s === '..' || /[\\\0:]/.test(s))) throw new ValidationError(`beltype serve: the file name "${name}" is not a plain relative path with / separators (no absolute path, no "..").`);
  return name;
}

/** An ISO 8601 instant, normalised. @throws {ValidationError} */
function instant(value: string): string {
  const date = new Date(value);
  if (!/^\d{4}-\d\d-\d\dT/.test(value) || Number.isNaN(date.getTime())) throw new ValidationError(`beltype serve: created is an ISO 8601 instant; got "${value}".`);
  return date.toISOString();
}

/** What the file claims, as Caster's report says it: `x-beltype-standard: pdf-2.0; pdf-ua-2`, with `; pdf-a-4` after it where the file is archival, `pdf-1.7; pdf-ua-1; pdf-a-2a` for the PDF 1.7 family, or `pdf-2.0` alone where no claim was asked for or the one asked for was withdrawn. A print under `beltype.printer=chromium` is Chromium's own file, which Caster never saw, and carries no header. */
export const standardHeader = (conformance: Conformance | null, archival: Archival | null = null, version: '1.7' | null = null): Record<string, string> => {
  const standard = standardOf(conformance, archival, version);
  return standard === null ? {} : { 'x-beltype-standard': standard };
};
