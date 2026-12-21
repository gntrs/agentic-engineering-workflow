#!/usr/bin/env node
// the half of scripts/check.sh that needs a parser. node only, no packages. run from anywhere: node scripts/check.mjs
//   1. every #anchor in a markdown link lands on a real heading (github's slug rules) or an html id,
//      and every <img src> and <source srcset> in markdown points at a file that exists
//   2. one home per rule: a phrase in scripts/rules-once.txt appears in skills/ and rules/ only in its home and its "also" files
//      (a line that links to the home is fine)
//   3. setup/files.txt, the list the installers read, matches skills/, tools/ and pstack/
//   4. the lists in README.md, SETUP.md, AGENTS.md, llms.txt, the initiate skill and package.json match setup/files.txt
//      (lists only: the docs say "the tools", never a count, so prose is never parsed for numbers)
//   5. install.sh and install.ps1 take the same flags, and the pstack steps in install.ps1 mirror pstack/install.sh
// prints one line per problem and exits 1, or prints nothing and exits 0.
//   node scripts/check.mjs --self-test   checks the slug and link rules on planted cases
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const problems = [];
const bad = (msg) => problems.push(msg);
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const exists = (p) => existsSync(join(ROOT, p));
const isDir = (p) => exists(p) && statSync(join(ROOT, p)).isDirectory();

// ---------- markdown

// lines outside fenced code blocks, each with its line number counted from 1
function prose(text) {
  const out = [];
  let fence = null;
  text.split(/\r?\n/).forEach((line, i) => {
    const m = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (m) { if (!fence) fence = m[1][0]; else if (m[1][0] === fence) fence = null; return; }
    if (!fence) out.push({ line, n: i + 1 });
  });
  return out;
}
const stripCode = (line) => line.replace(/(`+)[\s\S]*?\1/g, (m) => ' '.repeat(m.length));

// github's heading slug: the rendered text, lowercased, punctuation dropped (hyphen and underscore stay), spaces to hyphens
export function slug(heading) {
  const text = heading.trim()
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .replace(/(\*\*|__|\*|~~)/g, '');
  return text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '').replace(/ /g, '-');
}
export function anchors(text) {
  const seen = new Map(), out = new Set();
  for (const { line } of prose(text)) {
    const h = line.match(/^\s{0,3}#{1,6}\s+(.*?)(?:\s+#+)?\s*$/);
    if (h) {
      const base = slug(h[1]);
      const n = seen.get(base) || 0;
      seen.set(base, n + 1);
      out.add(n ? `${base}-${n}` : base);
    }
    for (const m of line.matchAll(/<[a-z][^>]*\s(?:id|name)=["']([^"']+)["']/gi)) out.add(m[1]);
  }
  return out;
}
// every markdown link target in prose, code spans and fences left out
export function links(text) {
  const out = [];
  for (const { line, n } of prose(text)) {
    for (const m of stripCode(line).matchAll(/\]\(\s*(?:<([^>]+)>|([^)\s]+))(?:\s+"[^"]*")?\s*\)/g)) out.push({ target: m[1] || m[2], n });
  }
  return out;
}

function tracked() {
  const git = (...a) => execFileSync('git', ['-C', ROOT, ...a], { encoding: 'utf8' }).split('\n').filter(Boolean);
  const all = new Set([...git('ls-files'), ...git('ls-files', '--others', '--exclude-standard')]);
  return [...all].filter((f) => !f.startsWith('.claude/') && exists(f)).sort();
}

function checkAnchors(files) {
  const cache = new Map();
  const anchorsOf = (p) => { if (!cache.has(p)) cache.set(p, anchors(read(p))); return cache.get(p); };
  for (const f of files.filter((x) => x.endsWith('.md'))) {
    for (const { target, n } of links(read(f))) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('/') || target.startsWith('~')) continue;
      const hash = target.indexOf('#');
      if (hash < 0) continue;
      const path = target.slice(0, hash), anchor = decodeURIComponent(target.slice(hash + 1));
      const to = path ? normalize(join(dirname(f), path)) : f;
      if (!to.endsWith('.md') || !exists(to) || isDir(to)) continue; // a missing file is the link check's, a non markdown anchor (#L10) is github's
      if (!anchorsOf(to).has(anchor)) bad(`${f}:${n}: anchor #${anchor} is not a heading in ${to}`);
    }
  }
}

// every relative <img src> and <source srcset> in prose
export function images(text) {
  const out = [];
  for (const { line, n } of prose(text)) {
    for (const m of stripCode(line).matchAll(/<(?:img|source)\b[^>]*?\b(src|srcset)=["']([^"']+)["']/gi)) {
      const urls = m[1].toLowerCase() === 'srcset' ? m[2].split(',').map((u) => u.trim().split(/\s+/)[0]) : [m[2].trim()];
      for (const u of urls) if (u) out.push({ target: u, n });
    }
  }
  return out;
}

function checkImages(files) {
  for (const f of files.filter((x) => x.endsWith('.md'))) {
    for (const { target, n } of images(read(f))) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('/') || target.startsWith('//')) continue;
      const to = normalize(join(dirname(f), target.split(/[?#]/)[0]));
      if (!exists(to)) bad(`${f}:${n}: image ${target} does not exist`);
    }
  }
}

// ---------- one home per rule

function checkRulesOnce(files) {
  const listPath = 'scripts/rules-once.txt';
  if (!exists(listPath)) { console.log(`note: no ${listPath}, the one home per rule lint has nothing to check`); return; }
  const rows = [];
  read(listPath).split(/\r?\n/).forEach((raw, i) => {
    if (!raw.trim() || raw.startsWith('#')) return;
    const [phrase, home, also = '-'] = raw.split('\t');
    if (!phrase || !home) { bad(`${listPath}:${i + 1}: needs phrase<TAB>home<TAB>also<TAB>why`); return; }
    const alsoList = also.trim() === '-' || !also.trim() ? [] : also.split(',').map((s) => s.trim()).filter(Boolean);
    for (const p of [home, ...alsoList]) if (!exists(p)) bad(`${listPath}:${i + 1}: ${p} does not exist`);
    rows.push({ phrase: phrase.trim(), needle: phrase.trim().toLowerCase(), home: home.trim(), allowed: [home.trim(), ...alsoList], n: i + 1 });
  });
  if (!rows.length) { console.log(`note: ${listPath} lists no phrase, the one home per rule lint has nothing to check`); return; }
  const scope = files.filter((f) => (f.startsWith('skills/') || f.startsWith('rules/')) && !/\.(png|jpe?g|gif|webp|woff2?|mp3|mp4|ico)$/i.test(f));
  const inside = (f, p) => f === p || f.startsWith(`${p.replace(/\/$/, '')}/`);
  for (const r of rows) {
    if (exists(r.home) && !isDir(r.home) && !read(r.home).toLowerCase().includes(r.needle)) bad(`${listPath}:${r.n}: its home ${r.home} no longer says "${r.phrase}"`);
    for (const f of scope) {
      if (r.allowed.some((p) => inside(f, p))) continue;
      read(f).split(/\r?\n/).forEach((line, i) => {
        if (!line.toLowerCase().includes(r.needle)) return;
        const pointsHome = links(line).some(({ target }) => {
          const path = target.split('#')[0];
          return path && normalize(join(dirname(f), path)) === normalize(r.home);
        });
        if (!pointsHome) bad(`${f}:${i + 1}: "${r.phrase}" lives in ${r.home}. link to it instead of saying it again (or add this file to its "also" in ${listPath})`);
      });
    }
  }
}

// ---------- setup/files.txt

const KINDS = new Set(['skill', 'tool', 'renamed', 'pstack', 'pstack-once', 'notes', 'retired']);
function readList() {
  const entries = [];
  read('setup/files.txt').split(/\r?\n/).forEach((raw, i) => {
    const w = raw.trim().split(/\s+/);
    if (!w[0] || w[0].startsWith('#')) return;
    entries.push({ kind: w[0], name: w[1], more: w[2], extra: w.slice(3), n: i + 1 });
  });
  return entries;
}

function checkList(entries) {
  const at = (e) => `setup/files.txt:${e.n}`;
  const seen = new Set();
  for (const e of entries) {
    if (!KINDS.has(e.kind)) bad(`${at(e)}: unknown kind "${e.kind}" (one of ${[...KINDS].join(', ')})`);
    if (!e.name) bad(`${at(e)}: "${e.kind}" needs a name`);
    if (e.extra.length) bad(`${at(e)}: too many words, the installers read only <kind> <name> [<more>]`);
    if (e.more && !(e.kind === 'skill' && e.more === 'optional') && e.kind !== 'renamed') bad(`${at(e)}: unexpected "${e.more}"`);
    if (e.kind === 'renamed' && !e.more) bad(`${at(e)}: renamed needs OLD NEW`);
    const key = `${e.kind} ${e.name}`;
    if (seen.has(key)) bad(`${at(e)}: ${key} is listed twice`);
    seen.add(key);
  }
  const names = (k) => entries.filter((e) => e.kind === k).map((e) => e.name);
  const skills = names('skill'), tools = names('tool');
  const dirSkills = readdirSync(join(ROOT, 'skills')).filter((d) => isDir(`skills/${d}`) && exists(`skills/${d}/SKILL.md`));
  for (const s of dirSkills) if (!skills.includes(s)) bad(`skills/${s} is not in setup/files.txt, so no installer ships it. add "skill ${s}"`);
  for (const s of skills) if (!dirSkills.includes(s)) bad(`setup/files.txt lists skill ${s}, but skills/${s}/SKILL.md does not exist`);
  const dirTools = readdirSync(join(ROOT, 'tools')).filter((f) => !isDir(`tools/${f}`) && f !== '.DS_Store');
  for (const t of dirTools) if (!tools.includes(t)) bad(`tools/${t} is not in setup/files.txt: tools/ holds only what ships (fixtures go in test/fixtures/)`);
  for (const t of tools) if (!dirTools.includes(t)) bad(`setup/files.txt lists tool ${t}, but tools/${t} does not exist`);
  for (const d of readdirSync(join(ROOT, 'tools'))) if (isDir(`tools/${d}`)) bad(`tools/${d}/ is a folder: tools/ holds only what ships (fixtures go in test/fixtures/)`);
  const pstack = [...names('pstack'), ...names('pstack-once')];
  for (const f of pstack) if (!exists(`pstack/${f}`)) bad(`setup/files.txt lists pstack ${f}, but pstack/${f} does not exist`);
  for (const f of readdirSync(join(ROOT, 'pstack'))) if (!pstack.includes(f) && f !== '.DS_Store') bad(`pstack/${f} is not in setup/files.txt (pstack or pstack-once)`);
  for (const e of entries.filter((x) => x.kind === 'renamed')) {
    if (skills.includes(e.name)) bad(`setup/files.txt:${e.n}: ${e.name} is renamed but still a skill`);
    if (e.more && !skills.includes(e.more)) bad(`setup/files.txt:${e.n}: ${e.name} is renamed to ${e.more}, which is not a skill`);
  }
  for (const e of entries.filter((x) => x.kind === 'retired')) {
    const p = e.name || '';
    const ships = p === 'RULES.md' || (p.startsWith('tools/') && tools.includes(p.slice(6)))
      || (p.startsWith('skills/pstack/') && pstack.includes(p.slice(14)))
      || (p.startsWith('skills/') && skills.includes(p.split('/')[1]) && exists(p));
    if (ships) bad(`setup/files.txt:${e.n}: ${p} is retired but still shipped`);
    if (p.startsWith('/') || p.includes('..')) bad(`setup/files.txt:${e.n}: a retired path is relative to ~/.claude, without ..`);
  }
  return { skills, tools, notes: names('notes') };
}

// ---------- the docs agree with the list

const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const diff = (want, got) => {
  const miss = want.filter((x) => !got.includes(x)), extra = got.filter((x) => !want.includes(x));
  return [miss.length ? `missing ${miss.join(' ')}` : '', extra.length ? `not in setup/files.txt ${extra.join(' ')}` : ''].filter(Boolean).join(', ');
};

function checkDocs({ skills, tools, notes }) {
  const docs = ['README.md', 'SETUP.md', 'AGENTS.md', 'llms.txt'];
  const linked = (text, re) => [...new Set([...text.matchAll(re)].map((m) => m[1]))].sort();
  for (const d of docs) {
    const text = read(d);
    // a tools/ file named anywhere is one that ships
    for (const t of linked(text, /\btools\/([\w.-]+\.(?:m?js))\b/g)) if (!tools.includes(t)) bad(`${d}: names tools/${t}, which is not in setup/files.txt`);
    for (const s of linked(text, /\bskills\/([\w-]+)\/SKILL\.md/g)) if (!skills.includes(s)) bad(`${d}: links skills/${s}/SKILL.md, which is not in setup/files.txt`);
  }
  for (const d of ['README.md', 'llms.txt']) {
    const got = linked(read(d), /\bskills\/([\w-]+)\/SKILL\.md/g);
    if (!sameSet(skills, got)) bad(`${d}: its skill links disagree with setup/files.txt: ${diff(skills, got)}`);
  }
  const llmsTools = linked(read('llms.txt'), /\]\(tools\/([\w.-]+)\)/g);
  if (!sameSet(tools, llmsTools)) bad(`llms.txt: its tool links disagree with setup/files.txt: ${diff(tools, llmsTools)}`);

  const setup = read('SETUP.md').split(/\r?\n/);
  const ours = setup.findIndex((l) => l.includes('same name as one of ours'));
  if (ours < 0) bad('SETUP.md: no "same name as one of ours" line listing the skills');
  else {
    const got = [...setup[ours].split('same name as one of ours')[1].split(')')[0].matchAll(/`([\w-]+)`/g)].map((m) => m[1]).sort();
    if (!sameSet(skills, got)) bad(`SETUP.md:${ours + 1}: the skill list disagrees with setup/files.txt: ${diff(skills, got)}`);
  }
  const ls = setup.findIndex((l) => /`ls ~\/\.claude\/tools\//.test(l));
  if (ls < 0) bad('SETUP.md: no `ls ~/.claude/tools/...` line in the proof');
  else {
    const got = [...setup[ls].matchAll(/~\/\.claude\/tools\/([\w.-]+)/g)].map((m) => m[1]).sort();
    if (!sameSet(tools, got)) bad(`SETUP.md:${ls + 1}: the ls line disagrees with setup/files.txt: ${diff(tools, got)}`);
  }

  const initiate = 'skills/initiate/SKILL.md';
  if (exists(initiate)) {
    const text = read(initiate);
    for (const p of notes) if (!text.includes(`\`${p}\``)) bad(`${initiate}: the notes path \`${p}\` from setup/files.txt is not in its list`);
  }
  const testTools = JSON.parse(read('package.json')).scripts?.['test:tools'] || '';
  for (const t of tools.filter((x) => x.endsWith('.mjs'))) if (!testTools.includes(`tools/${t}`)) bad(`package.json: test:tools does not run tools/${t}`);
}

// ---------- the two installers stay in step

function checkInstallers() {
  const sh = read('install.sh'), ps = read('install.ps1');
  const shFlags = [...new Set([...sh.matchAll(/^\s+(--[a-z-]+)(?:\|-\w)?\)/gm)].map((m) => m[1]))].filter((f) => !f.startsWith('--no-') && f !== '--help').sort();
  const param = ps.match(/param\(([\s\S]*?)\)\s*\n/);
  const psFlags = param ? [...param[1].matchAll(/\[switch\]\$(\w+)/g)].map((m) => m[1]) : [];
  const kebab = (p) => `--${p.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase()}`;
  const psAsSh = psFlags.map(kebab).sort();
  if (!sameSet(shFlags, psAsSh)) bad(`install.sh and install.ps1 take different flags: sh ${shFlags.join(' ')}, ps1 ${psAsSh.join(' ')}`);
  const header = (text) => text.split(/\r?\n/).filter((l) => l.startsWith('#')).join('\n');
  for (const f of shFlags) if (!header(sh).includes(f)) bad(`install.sh: ${f} is not in the header the --help prints`);
  for (const p of psFlags) if (!new RegExp(`-${p}\\b`).test(header(ps))) bad(`install.ps1: -${p} is not in its header`);

  const steps = (text) => [...text.matchAll(/claude plugin (marketplace (?:add|remove)|install|update)\b/g)].map((m) => m[1]).join(', ');
  const pin = read('pstack/install.sh');
  if (steps(pin) !== steps(ps)) bad(`install.ps1 does not mirror pstack/install.sh: ${steps(ps)} vs ${steps(pin)}`);
  for (const k of ['TAG', 'REPO']) if (!new RegExp(`^${k}="[^"]+"`, 'm').test(pin)) bad(`pstack/install.sh: no ${k}="..." line, install.ps1 reads it from there`);
  if (/open-pstack\.git#/.test(ps)) bad('install.ps1: the pstack repo or pin is written out, read it from pstack/install.sh');
}

// ---------- self-test

function selfTest() {
  let failed = 0;
  const t = (ok, what) => { console.log(`${ok ? 'pass' : 'FAIL'}  ${what}`); if (!ok) failed++; };
  t(slug('the ending') === 'the-ending', 'a plain heading');
  t(slug('2. `/preship`, then the chain') === '2-preship-then-the-chain', 'numbers, code and punctuation');
  t(slug('### <img src="a.png"> /cook &lt;task&gt;'.replace(/^#+\s*/, '')) === '-cook-task', 'an inline image and escaped brackets');
  t(slug('**bold** and [a link](x.md)') === 'bold-and-a-link', 'emphasis and a link keep their text');
  t(slug('snake_case stays, ünïcode too') === 'snake_case-stays-ünïcode-too', 'underscore and letters beyond ascii stay');
  const a = anchors('# one\n## one\n```\n# not a heading\n```\n<a id="here"></a>\n## Two  ##\n');
  t(a.has('one') && a.has('one-1') && a.has('here') && a.has('two') && !a.has('not-a-heading'), 'duplicates, html ids, closing hashes, fences skipped');
  const l = links('see [a](x.md#y) and `[b](z.md#w)`\n```\n[c](q.md#r)\n```\n[d](<s p.md#t> "title")');
  t(l.map((x) => x.target).join(' ') === 'x.md#y s p.md#t', 'links in code spans and fences are skipped');
  const im = images('<img src="a.png" width="9"> <picture><source media="x" srcset="b.svg 1x, c.svg 2x"></picture>\n`<img src="d.png">`\n```\n<img src="e.png">\n```');
  t(im.map((x) => x.target).join(' ') === 'a.png b.svg c.svg', 'img src and every srcset url, code skipped');
  return failed ? 1 : 0;
}

if (process.argv[2] === '--self-test') process.exit(selfTest());
const files = tracked();
checkAnchors(files);
checkImages(files);
checkRulesOnce(files);
const list = checkList(readList());
checkDocs(list);
checkInstallers();
for (const p of problems) console.log(p);
process.exit(problems.length ? 1 : 0);
