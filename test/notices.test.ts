// What Cicero could not honour is said once, under each printer, and a running foot that shows an author's counter shows each page's own value. The style sheets are rewritten before Caster prepares the document (specs/001-reports-and-train, requirements 1 and 2). A case marked `next Cicero` needs the Cicero after 0.1.17: it runs, and is red until the pin moves.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as mupdf from 'mupdf';
import { specimen } from '@beltype/specimens';
import { print } from '../src/print.ts';

const FONTS = path.join(path.dirname(specimen('paper').entry), 'fonts');

const page = (css: string, body: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>T</title><style>
@font-face { font-family: "Source Serif 4"; src: url("fonts/SourceSerif4-Variable.woff2") format("woff2"); font-weight: 200 900; }
@page { size: A5; margin: 20mm; }
body { font: 12pt/1.4 "Source Serif 4"; }
${css}</style></head><body>${body}</body></html>`;

/** Print `html` under `printer`: the lines it said, the count it answers, and each page's text. */
async function run(t: { mock: { method: typeof import('node:test').mock.method; restoreAll(): void } }, html: string, printer: string) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'beltype-notices-'));
  fs.cpSync(FONTS, path.join(dir, 'fonts'), { recursive: true });
  const input = path.join(dir, 'doc.html');
  fs.writeFileSync(input, html);
  const lines: string[] = [];
  t.mock.method(console, 'warn', (line: unknown) => { lines.push(String(line)); });
  const result = await print(input, path.join(dir, 'doc.pdf'), { given: { beltype: { printer } }, created: '2026-12-28T12:00:00.000Z' });
  t.mock.restoreAll();
  const bytes = fs.readFileSync(path.join(dir, 'doc.pdf'));
  const doc = mupdf.Document.openDocument(bytes, 'application/pdf');
  const pages = Array.from({ length: doc.countPages() }, (_, i) => doc.loadPage(i).toStructuredText('').asText());
  fs.rmSync(dir, { recursive: true });
  return { result, lines, pages, bytes };
}

for (const printer of ['caster', 'chromium']) {
  test(`${printer}: each sentence of what Cicero does not honour is printed once, and the result counts them`, { todo: 'next Cicero' }, async (t) => {
    const { result, lines } = await run(t, page('@page { bleed: 3mm; } .toc a::after { content: leader(".") target-counter(attr(href), page); }', '<p class="toc"><a href="#one">One</a></p><h1 id="one">One</h1><p>Words.</p>'), printer);
    const notices = lines.filter((line) => line.startsWith('notice: '));
    for (const name of ['bleed', 'leader']) assert.equal(notices.filter((line) => line.includes(name)).length, 1, `${name}: ${JSON.stringify(lines)}`);
    assert.equal(new Set(notices).size, notices.length);
    assert.equal(result.notices, notices.length);
  });

  test(`${printer}: a running foot that shows only an author's counter shows each page's own value`, { todo: 'next Cicero' }, async (t) => {
    const css = 'body { counter-reset: al; } h1 { counter-increment: al; break-before: page; } .foot { position: running(foot); } .foot::after { content: "Annex " counter(al); } @page { @bottom-center { content: element(foot); } }';
    const { pages } = await run(t, page(css, '<div class="foot"></div><h1>First</h1><p>Words.</p><h1>Second</h1><p>Words.</p><h1>Third</h1><p>Words.</p>'), printer);
    // A margin reads the counter as it stands where the page starts, before the page's own heading raises it.
    assert.deepEqual(pages.map((text) => /Annex\s+(\d+)/.exec(text)?.[1]), ['0', '1', '2']);
  });
}

test('a document that asks for nothing unusual says nothing, and its result counts no notice', async (t) => {
  const { result, lines } = await run(t, page('', '<ul><li>One</li><li>Two</li></ul>'), 'caster');
  assert.deepEqual(lines, []);
  assert.equal(result.notices, 0);
});
