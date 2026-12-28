// Three small rows of the fifth batch: a refused print leaves no file, the print says the standard its file claims, and a symlink cannot pull a file from outside the document's folder.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { specimen } from '@beltype/specimens';
import { print } from '../src/print.ts';

const FONTS = path.join(path.dirname(specimen('paper').entry), 'fonts');
const MAIN = path.join(import.meta.dirname, '..', 'src', 'main.ts');

const page = (head = '', body = '<p>Words.</p>') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>T</title><style>
@font-face { font-family: "Source Serif 4"; src: url("fonts/SourceSerif4-Variable.woff2") format("woff2"); font-weight: 200 900; }
@page { size: A5; margin: 20mm; }
body { font: 12pt/1.4 "Source Serif 4"; }
</style>${head}</head><body>${body}</body></html>`;

function folder(html: string): { dir: string; input: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'beltype-small-'));
  fs.cpSync(FONTS, path.join(dir, 'fonts'), { recursive: true });
  const input = path.join(dir, 'doc.html');
  fs.writeFileSync(input, html);
  return { dir, input };
}

test('a refused print leaves no file, not even the one an earlier run wrote', async () => {
  const { dir, input } = folder(page('<link rel="stylesheet" href="absent.css">'));
  const output = path.join(dir, 'doc.pdf');
  fs.writeFileSync(output, 'an earlier print');
  await assert.rejects(print(input, output), /absent\.css/);
  assert.ok(!fs.existsSync(output), 'the old file is gone');
});

test('a refused run takes away the report of the print it takes away, and no folder that is not one', async () => {
  const { dir, input } = folder(page());
  const output = path.join(dir, 'doc.pdf');
  const report = path.join(dir, 'doc.check');
  await print(input, output, { given: { beltype: { check: true } } });
  assert.ok(fs.existsSync(path.join(report, 'check.json')));
  fs.writeFileSync(input, page('', '<p>Words.</p><img src="absent.png" alt="">'));
  await assert.rejects(print(input, output), /absent\.png/);
  assert.ok(!fs.existsSync(output) && !fs.existsSync(report), 'the print and its report are gone');
  fs.mkdirSync(report);
  fs.writeFileSync(path.join(report, 'mine.txt'), 'not a report');
  await assert.rejects(print(input, output), /absent\.png/);
  assert.equal(fs.readFileSync(path.join(report, 'mine.txt'), 'utf8'), 'not a report');
});

test('under --printer chromium the closing line gives no word count', () => {
  const { dir, input } = folder(page());
  const out = execFileSync('node', [MAIN, 'print', input, '-o', path.join(dir, 'doc.pdf'), '--printer', 'chromium'], { encoding: 'utf8' });
  assert.match(out, /doc\.pdf: 1 pages, [\d.]+ s\n$/);
});

test('--printer chromium refuses a flag of Caster\'s, which it would not use', () => {
  const { dir, input } = folder(page());
  const run = spawnSync('node', [MAIN, 'print', input, '-o', path.join(dir, 'doc.pdf'), '--printer', 'chromium', '--flag', 'caster.standard=a-4'], { encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /^beltype: caster\.standard .*--printer chromium/);
});

test('a print whose output is its own document refuses and leaves the document', async () => {
  const { dir, input } = folder(page());
  const html = fs.readFileSync(input, 'utf8');
  fs.symlinkSync('doc.html', path.join(dir, 'alias.html'));
  for (const output of [input, `${dir}/./doc.html`, path.join(dir, 'alias.html')]) {
    await assert.rejects(print(input, output), { name: 'ValidationError', message: /output is the document itself/ }, output);
    assert.equal(fs.readFileSync(input, 'utf8'), html, `the document stands after -o ${output}`);
  }
});

test('a print of a document that is not there still takes the earlier print away', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'beltype-small-'));
  const output = path.join(dir, 'doc.pdf');
  fs.writeFileSync(output, 'an earlier print');
  await assert.rejects(print(path.join(dir, 'doc.html'), output), { code: 'ENOENT' });
  assert.ok(!fs.existsSync(output), 'the old file is gone');
});

test('the print says the standard its file claims', () => {
  const { dir, input } = folder(page());
  const out = execFileSync('node', [MAIN, 'print', input, '-o', path.join(dir, 'doc.pdf')], { encoding: 'utf8' });
  assert.match(out, /words, [\d.]+ s, pdf-2\.0; pdf-ua-2/);
});

test('a symlink inside the folder does not pull in a file from outside it', async () => {
  const { dir, input } = folder(page('<link rel="stylesheet" href="leak.css">'));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'beltype-outside-'));
  fs.writeFileSync(path.join(outside, 'secret.css'), 'body { color: red }');
  fs.symlinkSync(path.join(outside, 'secret.css'), path.join(dir, 'leak.css'));
  await assert.rejects(print(input, path.join(dir, 'doc.pdf')), /leak\.css/);
});

test('a symlink that stays inside the folder is served', async () => {
  const { dir, input } = folder(page('<link rel="stylesheet" href="alias.css">'));
  fs.writeFileSync(path.join(dir, 'real.css'), 'body { color: #333 }');
  fs.symlinkSync('real.css', path.join(dir, 'alias.css'));
  await print(input, path.join(dir, 'doc.pdf'));
});
