// A document whose pages lose, cut or repeat a word is not printed: the command line asks Cicero's `words()` and refuses with its sentences (specs/001-reports-and-train, requirement 11a; Cicero's spec 005). Where the count cannot tell, the print goes on and says so. Each case needs the Cicero after 0.1.17.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { specimen } from '@beltype/specimens';
import { print } from '../src/print.ts';
import { serve } from '../src/serve.ts';

const FONT = fs.readFileSync(path.join(path.dirname(specimen('paper').entry), 'fonts', 'SourceSerif4-Variable.woff2'));
const words = (from: number, to = from) => Array.from({ length: to - from + 1 }, (_, i) => `<p>t${from + i}</p>`).join('');
const page = (body: string, head = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>T</title>${head}<style>
@font-face { font-family: "Source Serif 4"; src: url("serif.woff2") format("woff2"); font-weight: 200 900; }
@page { size: 220px 210px; margin: 20px; }
body { font: 16px/20px "Source Serif 4"; margin: 0; } p { margin: 0; }
</style></head><body>${body}</body></html>`;

/** `t5` hangs 260 px below its box, past the foot of the paper. */
const LOST = `${words(1, 3)}<div style="position: relative">t4<div style="position: absolute; bottom: -260px">t5</div></div>${words(6)}`;
/** A document whose own script has the count answer a doubt: which documents earn one is Cicero's to test, and what the command line does with it is this file's. */
const DOUBT = '<p>t1</p><script>addEventListener("load", () => { const h = window.__beltypeCicero; const words = h.words; h.words = async () => { await words.call(h); return { faults: [], doubts: ["1 word may be missing near page 1: \\"t17\\", in <p>."] }; }; });</script>';

const DATA = '<script type="application/ld+json">{"@context":{"@vocab":"https://schema.org/"},"@graph":[{"@id":"#doc","name":"T"}]}</script>';

const log: string[] = [];
let server: Awaited<ReturnType<typeof serve>>;
before(async () => { server = await serve({ host: '127.0.0.1', port: 0, maxUpload: 50 * 1024 * 1024, timeout: 60_000, restartAfter: 100, log: (line) => log.push(line) }); });
after(() => server.close());

function form(html: string, printer: string): FormData {
  const body = new FormData();
  body.append('index.html', new Blob([html]), 'index.html');
  body.append('serif.woff2', new Blob([FONT]), 'serif.woff2');
  body.append('beltype.printer', printer);
  return body;
}

for (const printer of ['caster', 'chromium']) {
  const onDisk = (html: string) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'beltype-words-'));
    fs.writeFileSync(path.join(dir, 'serif.woff2'), FONT);
    fs.writeFileSync(path.join(dir, 'doc.html'), html);
    return { output: path.join(dir, 'doc.pdf'), run: () => print(path.join(dir, 'doc.html'), path.join(dir, 'doc.pdf'), { given: { beltype: { printer } } }) };
  };

  test(`${printer}: a page that loses a word is not printed, and the refusal names the word`, { todo: 'next Cicero' }, async () => {
    const { output, run } = onDisk(page(LOST));
    await assert.rejects(run(), { name: 'BuildError', message: /t5/ });
    assert.ok(!fs.existsSync(output), 'no file is written');
  });

  test(`${printer}: a word the count cannot be sure of is named in a notice, and the print goes on`, { todo: 'next Cicero' }, async (t) => {
    const lines: string[] = [];
    t.mock.method(console, 'warn', (line: unknown) => { lines.push(String(line)); });
    const { output, run } = onDisk(page(DOUBT));
    await run();
    assert.ok(fs.existsSync(output));
    assert.equal(lines.filter((line) => /^notice: 1 word may be missing/.test(line) && line.includes('t17')).length, 1, JSON.stringify(lines));
  });

  test(`${printer}: the server refuses the lost word with 422, and counts the doubtful one`, { todo: 'next Cicero' }, async () => {
    const lost = await fetch(`${server.url}/print`, { method: 'POST', body: form(page(LOST), printer) });
    assert.equal(lost.status, 422);
    assert.match(await lost.text(), /t5/);
    const doubt = await fetch(`${server.url}/print`, { method: 'POST', body: form(page(DOUBT), printer) });
    assert.equal(doubt.status, 200, await doubt.clone().text());
    assert.equal(doubt.headers.get('x-beltype-notices'), '1');
  });
}

test('a mail merge refuses the customer whose page loses a word', { todo: 'next Cicero' }, async () => {
  const made = await fetch(`${server.url}/templates`, { method: 'POST', body: form(page(LOST, DATA).replace('<body>', '<body itemscope itemid="#doc">'), 'caster') });
  assert.equal(made.status, 201, await made.clone().text());
  const { template } = await made.json() as { template: string };
  const res = await fetch(`${server.url}/templates/${template}/print`, { method: 'POST', body: '{"values":{}}' });
  assert.equal(res.status, 422);
  assert.match(await res.text(), /t5/);
});
