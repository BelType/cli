/**
 * The two steps that run inside the page: Cicero cuts the document into pages, and Caster prints the pages Cicero presented.
 *
 * @remarks
 * Each function is handed to `page.evaluate`, which sends its source text, so neither may close over anything in this module: the modules it needs are imported by URL, from the `/_beltype/` routes `print.ts` answers. A refusal comes back as data, never as a throw across the boundary, so the message survives the trip.
 *
 * @packageDocumentation
 */

import type { KeepAnswer, MergeData } from './merge-tab.ts';
import type { Confession } from './check.ts';

/** What either step answers when it refuses. */
export type Refusal = { refused: string; at: string };

/** One of Cicero's `performance.measure` entries, as the trace carries it. */
export type Measure = { name: string; ms: number; detail: unknown };

/**
 * Caster's `prepare()` makes markers real elements before the cut, and its `ready` loads the faces the document's SVG images set text in, which the document itself never asks for (codeberg.org/BelType/caster issue 11); then Cicero's client paginates the whole document. A face that arrived after the cut would make Cicero cut again under the printer.
 *
 * @remarks
 * The style sheets are rewritten first, by the same call `run()` makes later: only then does the cascade hold the counters, strings and running elements in the form Caster's `prepare()` reads, and a running foot that shows an author's counter shows each page's own (specs/001-reports-and-train). The rewrite makes the browser ask for the faces again, and a marker measured on the fallback face is a pixel too small, so the faces are awaited before `prepare()`. A resumed run finds the sheets already rewritten and skips the call.
 *
 * `notices` is what Cicero could not honour, each sentence once: the first call's, which alone sees what it replaced, the run's, and the words the count could not be sure of. A word it is sure the pages lost, cut or repeated refuses the print (specs/001-reports-and-train, 11a). `sheetNotices` is the first call's part, which holds for every later run on the same sheets.
 *
 * @param run - `cicero` is the resolved Cicero flags, handed to `run()`; `measures` asks for Cicero's own timings, read after the cut; `resumeAt` is the address of the first box a mail merge replaced, which makes the cut a resumed run.
 */
export async function cutInPage(run: { cicero: Record<string, unknown>; measures: boolean; resumeAt?: unknown }): Promise<{ pages: number; measures: Measure[]; notices: string[]; sheetNotices: string[] } | Refusal> {
  let at = 'paginate';
  try {
    const cicero = (window as any).__beltypeCicero;
    if (!cicero?.run) return { refused: 'the document loaded no Cicero client, so there is nothing to paginate with', at };
    let sheetNotices: string[] = [];
    if (!run.resumeAt) {
      // @ts-expect-error a URL the page resolves, not a module the checker can find.
      const sheets = await import('/_beltype/cicero/seam/rewrite-document.js');
      sheetNotices = (await sheets.rewriteDocumentSheets(document)).notices;
      document.documentElement.getBoundingClientRect(); // a layout asks for the faces the rewritten sheets name
      await document.fonts.ready;
    }
    at = 'prepare';
    // @ts-expect-error a URL the page resolves, not a module the checker can find. A literal on purpose: a computed `import()` is wrapped by `rewriteRelativeImportExtensions` in a helper the page does not have.
    const caster = await import('/_beltype/caster/src/index.js');
    await caster.prepare(document).ready;
    at = 'paginate';
    const answer = await cicero.run(run.resumeAt ? { ...run.cicero, resumeAt: run.resumeAt } : run.cicero);
    // Not `run()`'s answer: a face the presented pages ask for arrives after it and cuts the document again (Cicero's SPEC XII.5). `words()` waits for that rest, then counts the words of the pages.
    const { faults, doubts } = await cicero.words();
    if (faults.length) return { refused: faults.join('\n'), at };
    const measures = run.measures ? performance.getEntriesByType('measure').filter((m) => m.name.startsWith('cicero:')).map((m) => ({ name: m.name, ms: Math.round(m.duration * 100) / 100, detail: (m as PerformanceMeasure).detail ?? null })) : [];
    const notices = [...new Set<string>([...sheetNotices, ...answer.notices, ...doubts])];
    return { pages: answer.pages, measures, notices, sheetNotices };
  } catch (error) {
    return { refused: String((error as Error | undefined)?.message ?? error), at };
  }
}

/**
 * A mail merge's first customer, on the template just seated (`src/merge-tab.ts`, bundled and imported by URL).
 *
 * @param run - `template` is the template as it was uploaded; `data` the customer.
 */
export async function seatMergeInPage(run: { template: string; data: MergeData }): Promise<{ done: true } | Refusal> {
  try {
    // @ts-expect-error a URL the page resolves, not a module the checker can find.
    const merge = await import('/_beltype/merge/merge.js');
    merge.seat(run.template, run.data);
    return { done: true };
  } catch (error) {
    return { refused: String((error as Error | undefined)?.message ?? error), at: 'merge' };
  }
}

/** A later customer of a mail merge, on the document already presented: the changed top-level boxes replaced, or why the template must be seated again. */
export async function keepMergeInPage(data: MergeData): Promise<KeepAnswer | Refusal> {
  try {
    // @ts-expect-error a URL the page resolves, not a module the checker can find.
    const merge = await import('/_beltype/merge/merge.js');
    return merge.keep(data);
  } catch (error) {
    return { refused: String((error as Error | undefined)?.message ?? error), at: 'merge' };
  }
}

/** A feature Caster drew differently or not at all, as its report's `deferred` names it: the element's path, the feature, and what it was painted as. */
export type Deferral = { path: string; feature: string; paintedAs: string };

/** What Caster's report says the file claims (*the printer guesses, says so, and withdraws the claim*, Caster's DESIGN.md S90): `'pdfua2'` a PDF/UA-2 file, `'pdfua1'` a PDF/UA-1 file (*the PDF 1.7 family joins the list*, Caster's S111), `'tagged'` a tagged file that claims nothing more. */
export type Conformance = 'pdfua2' | 'pdfua1' | 'tagged';

/** What Caster's report says the file keeps for archive: `'pdfa4'`, or a PDF/A-2 level, `'pdfa2b'`, `'pdfa2u'` or `'pdfa2a'` (S109, S111). */
export type Archival = 'pdfa4' | 'pdfa2b' | 'pdfa2u' | 'pdfa2a';

/** Where the page's time went in {@link printInPage}, in milliseconds of the page's clock. */
export type InPageParts = { ready: number; settled: number; caster: number; encode: number; page: number };

/** What Caster's report says of its own time, as the trace carries it. */
export type CasterTrace = { ms: Record<string, number>; timing: unknown; fonts: { id: string; ms: unknown }[] };

/**
 * Caster prints the presented pages; the bytes cross back as base64, the one form `evaluate` carries intact.
 *
 * @param run - `options` is the resolved Caster flags; `created` is the instant the file says it was made, absent for the wall clock; `sharedWriter` has forme write through a `SharedWorker` the page opens (Caster's `formeSharedWorkerUrl()`), so a host that keeps the page's browser alive keeps the writer warm; `keepBlobs` asks that worker to keep the font programs and pictures it has checked between prints and has the page send only what it lacks (Caster's `formeKeepsBlobs`), ignored without `sharedWriter`. `printMs` in the answer is Caster's own time in the page, before the bytes are encoded; `parts` splits the page's whole time into `ready` (Caster's module and the writer's port), `settled` (the wait for Cicero's `settled()`), `caster` (`print()` itself) and `encode` (the bytes to base64), with `page` the whole, so a host can tell the crossing from what the page did; `confessions` is the report's, empty from a Caster that keeps none; `appended` is how many pages at the end of the file are an appended document's own.
 */
export async function printInPage(run: { options: Record<string, unknown>; created?: string; sharedWriter?: boolean; keepBlobs?: boolean }): Promise<{ base64: string; pages: number; words: number; warnings: unknown[]; deferred: Deferral[]; conformance: Conformance; archival: Archival | null; version: '1.7' | null; printMs: number; parts: InPageParts; caster: CasterTrace; confessions: Confession[]; appended: number } | Refusal> {
  try {
    const t0 = performance.now();
    // @ts-expect-error a URL the page resolves, not a module the checker can find. A literal on purpose: a computed `import()` is wrapped by `rewriteRelativeImportExtensions` in a helper the page does not have.
    const caster = await import('/_beltype/caster/src/index.js');
    const formePort = run.sharedWriter ? new SharedWorker(caster.formeSharedWorkerUrl(), { type: 'module', name: 'forme' }).port : undefined;
    const ta = performance.now();
    await (window as any).__beltypeCicero?.settled?.(); // the printer waits: Caster refuses pages that were replaced while it read them
    const t1 = performance.now();
    const printed = await caster.print({ document, ...(run.created !== undefined ? { created: run.created } : {}), ...(formePort ? { formePort, ...(run.keepBlobs ? { formeKeepsBlobs: true } : {}) } : {}) }, run.options);
    const t2 = performance.now();
    const printMs = t2 - t0;
    const bytes: Uint8Array = printed.bytes;
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    const base64 = btoa(binary);
    const t3 = performance.now();
    return { base64, parts: { ready: ta - t0, settled: t1 - ta, caster: t2 - t1, encode: t3 - t2, page: t3 - t0 }, pages: printed.report.timing?.pages ?? 0, words: printed.report.timing?.words ?? 0, warnings: printed.report.warnings ?? [], deferred: printed.report.deferred ?? [], conformance: printed.report.conformance, archival: printed.report.archival ?? null, version: printed.report.version ?? null, printMs, confessions: printed.report.confessions ?? [], appended: (printed.report.appended ?? []).reduce((n: number, a: { pages: number }) => n + a.pages, 0), caster: { ms: printed.report.ms ?? {}, timing: printed.report.timing ?? null, fonts: (printed.report.emission?.faces ?? []).map((f: { id: string; ms?: unknown }) => ({ id: f.id, ms: f.ms ?? null })) } };
  } catch (error) {
    return { refused: String((error as Error | undefined)?.message ?? error), at: 'print' };
  }
}

/** The size of each page Cicero presented, in CSS px. Cicero's pages live in the root's shadow tree. */
export function pageSizesInPage(): { w: number; h: number }[] {
  const root = document.querySelector('beltype-root');
  return [...(root?.shadowRoot?.querySelectorAll('beltype-page') ?? [])].map((p) => {
    const r = p.getBoundingClientRect();
    return { w: r.width, h: r.height };
  });
}

/** Chromium's print sheet: `@page` is document-level, the page-break rule belongs in the shadow tree the pages live in. */
export function chromiumSheetInPage(sheet: { page: string; shadow: string }): void {
  const doc = document.createElement('style');
  doc.textContent = sheet.page;
  document.head.appendChild(doc);
  const shadow = document.createElement('style');
  shadow.textContent = sheet.shadow;
  document.querySelector('beltype-root')?.shadowRoot?.appendChild(shadow);
}

/**
 * Seat `html` as the page's document without a navigation: `document.open()` keeps the `Window`, so the realm Caster measures from, its modules and its capability registry stay (Caster's DESIGN.md S87, S89). The `adoptedStyleSheets` the last document left on the Document are emptied; `load` is awaited as a navigation's would be.
 *
 * @remarks
 * The previous Cicero client is released first (`release()`, Cicero 0.1.6, SPEC XII.7): the `Window` and its one `FontFaceSet` outlive `document.open()`, and an unreleased client heard a face of the next document's family arrive as a late fact and ran beside the host's run, which was let go after one page (measured: the paper after a document of another family cut 1 page, not 4). A released client deletes its handle, so the next document's module scripts must load under a URL of their own, which `serve.ts` keys per re-seat.
 */
export async function reseatInPage(html: string): Promise<void> {
  await (window as any).__beltypeCicero?.release?.();
  document.open();
  document.adoptedStyleSheets = [];
  const loaded = new Promise<void>((resolve) => window.addEventListener('load', () => resolve(), { once: true }));
  document.write(html);
  document.close();
  await loaded;
}
