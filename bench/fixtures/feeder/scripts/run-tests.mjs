// npm test: every *.test.mjs under test/, or only the files named after `npm test --`.
// a folder or a glob would read shorter, but what `node --test` makes of them differs by node version and by shell.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));

const find = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  return e.isDirectory() ? find(p) : /\.test\.[cm]?js$/.test(e.name) ? [p] : [];
});

const args = process.argv.slice(2);
const named = args.filter((a) => !a.startsWith('-'));
const files = named.length ? named : find('test').sort();
if (!files.length) {
  console.error('no *.test.mjs under test/');
  process.exit(1);
}
const r = spawnSync(process.execPath, ['--test', ...args.filter((a) => a.startsWith('-')), ...files], { stdio: 'inherit' });
process.exit(r.status ?? 1);
