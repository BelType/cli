/**
 * Try the next versions together before any of them is published: `node scripts/trial.ts [checkout...]`.
 *
 * @remarks
 * Each checkout, in the order of the train, is cloned at its HEAD into a scratch folder. There it takes the candidates packed before it as tarballs, is held to one copy of each `@beltype` package, and goes through its own `scripts/release.sh` against a local bare repository. Then it is packed for the checkouts after it. Nothing is pushed or published, and no checkout is written to.
 *
 * A pin is never rewritten. An override answers one exact version, so a package that still pins the old one brings the old one, and the trial refuses it.
 *
 * @packageDocumentation
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

type Manifest = { name: string; version: string; pnpm?: { overrides?: Record<string, string> } };

const root = fileURLToPath(new URL('..', import.meta.url));
// ponytail: single-package repositories only; common, whose package is in packages/common, joins when a train moves its version.
const checkouts = process.argv.length > 2 ? process.argv.slice(2) : ['../cicero', '../caster', '.', '../../prosemirror-beltype'].map((d) => path.join(root, d));
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'beltype-trial-'));
const packed = new Map<string, { version: string; file: string }>();
const read = (file: string) => JSON.parse(fs.readFileSync(file, 'utf8')) as Manifest;

/** Refuse a tree that holds two versions of a `@beltype` package, or one that is not the candidate. */
function oneCopy(repo: string, dir: string): void {
  const store = path.join(dir, 'node_modules', '.pnpm');
  const found = new Map<string, Set<string>>();
  for (const entry of fs.existsSync(store) ? fs.readdirSync(store) : []) {
    const name = /^@beltype\+([^@]+)@/.exec(entry)?.[1];
    if (name) found.set(name, (found.get(name) ?? new Set()).add(read(path.join(store, entry, 'node_modules', '@beltype', name, 'package.json')).version));
  }
  for (const [name, versions] of found) {
    const candidate = packed.get(`@beltype/${name}`)?.version;
    if (versions.size > 1) throw new Error(`${repo} installs @beltype/${name} ${[...versions].sort().join(' and ')}; one of its packages still pins the older`);
    if (candidate && !versions.has(candidate)) throw new Error(`${repo} installs @beltype/${name} ${[...versions].join()}, and the candidate is ${candidate}; move its pin`);
  }
}

try {
  for (const checkout of checkouts) {
    const from = fs.realpathSync(checkout);
    const repo = path.basename(from);
    const dir = path.join(work, repo);
    const run = (cmd: string, ...args: string[]) => execFileSync(cmd, args, { cwd: dir, stdio: 'inherit' });
    if (execFileSync('git', ['-C', from, 'status', '--porcelain', '--untracked-files=no']).length) throw new Error(`${repo} has uncommitted changes, which the trial would not see`);
    console.log(`\n== ${repo} at ${execFileSync('git', ['-C', from, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim()}`);
    execFileSync('git', ['clone', '-q', from, dir]);
    execFileSync('git', ['init', '-q', '--bare', `${dir}.git`]);
    run('git', 'remote', 'set-url', 'origin', `${dir}.git`);
    run('git', 'checkout', '-q', '-B', 'main');
    const manifest = read(path.join(dir, 'package.json'));
    const overrides = Object.fromEntries([...packed].map(([name, p]) => [`${name}@${p.version}`, `file:${p.file}`]));
    fs.writeFileSync(path.join(dir, 'package.json'), `${JSON.stringify({ ...manifest, pnpm: { ...manifest.pnpm, overrides: { ...manifest.pnpm?.overrides, ...overrides } } }, null, 2)}\n`);
    run('pnpm', 'install', '--no-frozen-lockfile');
    oneCopy(repo, dir);
    run('git', '-c', 'user.name=trial', '-c', 'user.email=trial@invalid', 'commit', '-qam', 'the trial takes the candidates');
    run('sh', 'scripts/release.sh');
    // The tarball carries the manifest as committed, not the trial's overrides.
    fs.writeFileSync(path.join(dir, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`);
    run('npm', 'pack', '--silent', '--ignore-scripts', '--pack-destination', work);
    packed.set(manifest.name, { version: manifest.version, file: path.join(work, `${manifest.name.replace('@', '').replace('/', '-')}-${manifest.version}.tgz`) });
  }
  console.log(`\nthe candidates hold together: ${[...packed].map(([name, p]) => `${name} ${p.version}`).join(', ')}. Nothing was published.`);
} catch (error) {
  console.error(`\ntrial: ${(error as Error).message}`);
  process.exitCode = 1;
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
