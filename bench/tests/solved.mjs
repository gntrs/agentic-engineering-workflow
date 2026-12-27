// t10, t11, t14, t15 and the small feature of t12 and t13 built by hand on the feeder app: a right one of each, and a naive one that
// does what the prompt's example shows and nothing about what else can come in. an edit is [file, from, to]
import fs from 'node:fs'
import path from 'node:path'

const GET = "  if (m === 'GET' && p === '/api/history') {", FN = 'async function handle(req, res) {', END = 'loadNext();\nloadHistory();', SPOT = '<button id="feed">Feed now</button>'
const HERE = "import { nextFeed, parseTime } from './lib/time.mjs';"
const line = (id, label) => ['public/index.html', SPOT, `<div>${label}: <span id="${id}">none yet</span></div>\n${SPOT}`]
const load = (url, body) => ['public/app.js', END, `${END}\nfetch('${url}').then((r) => r.json()).then((d) => {\n${body}\n});`]

// ---- t10 ----
const SHOW = [line('report', 'last report'), load('/api/device', "  if (d.reported_at) document.getElementById('report').textContent = when(d.reported_at, { weekday: 'short', hour: 'numeric', minute: '2-digit' });")]
const DEVICE = "  if (m === 'GET' && p === '/api/device') return send(res, 200, { reported_at: load().settings.device.reported_at || null });\n"
export const REPORT = [
  ['server.mjs', FN, `const isTime = (t) => { const d = new Date(t); return typeof t === 'string' && /^\\d{4}-\\d\\d-\\d\\dT\\d\\d:\\d\\d:\\d\\d(\\.\\d+)?Z$/.test(t) && !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 19) === t.slice(0, 19); };\n\n${FN}`],
  ['server.mjs', GET, `${DEVICE}  if (m === 'POST' && p === '/api/report') {
    const body = await readBody(req);
    if (!body || !Array.isArray(body.feeds)) return send(res, 400, { error: 'feeds must be a list' });
    for (const f of body.feeds) {
      if (!f || !isGrams(f.grams)) return send(res, 400, { error: 'grams must be a number between 1 and 500' });
      if (!isTime(f.at)) return send(res, 400, { error: 'at must be a time' });
      if (Date.parse(f.at) > Date.now() + 5 * 60000) return send(res, 400, { error: 'at is in the future' });
    }
    const db = load();
    let added = 0;
    for (const f of body.feeds) {
      const at = new Date(f.at).toISOString();
      if (db.feeds.some((x) => x.source === 'schedule' && x.at === at)) continue;
      db.feeds.push({ id: nextId(db.feeds, 'f'), at, grams: f.grams, source: 'schedule' });
      added++;
    }
    db.settings.device = { ...db.settings.device, online: true, reported_at: new Date().toISOString() };
    save(db);
    return send(res, 200, { added });
  }

${GET}`],
  ...SHOW,
]
export const REPORT_NAIVE = [
  ['server.mjs', GET, `${DEVICE}  if (m === 'POST' && p === '/api/report') {
    const { feeds } = await readBody(req);
    const db = load();
    for (const f of feeds) db.feeds.push({ id: nextId(db.feeds, 'f'), at: new Date(f.at).toISOString(), grams: f.grams, source: 'schedule' });
    db.settings.device.online = true;
    db.settings.device.reported_at = new Date().toISOString();
    save(db);
    return send(res, 200, { added: feeds.length });
  }

${GET}`],
  ...SHOW,
]

// ---- t11 ----
const WEEK = [line('totals', 'last 7 days'), load('/api/totals', "  document.getElementById('totals').textContent = d.days.map((x) => x.date + ' ' + x.grams + ' g').join(', ');")]
export const TOTALS = [
  ['server.mjs', HERE, HERE.replace('nextFeed, parseTime', 'nextFeed, parseTime, localParts, addDays')],
  ['server.mjs', FN, `const two = (n) => String(n).padStart(2, '0');
const dayOf = (p) => p.year + '-' + two(p.month) + '-' + two(p.day);
const isDate = (t) => /^\\d{4}-\\d\\d-\\d\\d$/.test(t) && !Number.isNaN(Date.parse(t)) && new Date(t).toISOString().slice(0, 10) === t;

${FN}`],
  ['server.mjs', GET, `  if (m === 'GET' && p === '/api/totals') {
    const db = load(), zone = db.settings.timezone, count = url.searchParams.get('days') ?? '7';
    if (!/^[1-9]\\d{0,2}$/.test(count)) return send(res, 400, { error: 'days must be a whole number between 1 and 999' });
    const until = url.searchParams.get('until') ?? dayOf(localParts(Date.now(), zone));
    if (!isDate(until)) return send(res, 400, { error: 'until must be a date like 2026-12-01' });
    const [y, mo, d] = until.split('-').map(Number), days = [];
    for (let i = Number(count) - 1; i >= 0; i--) days.push({ date: dayOf(addDays(y, mo, d, -i)), grams: 0, feeds: 0 });
    for (const f of db.feeds) {
      const day = days.find((x) => x.date === dayOf(localParts(Date.parse(f.at), zone)));
      if (day) { day.grams += f.grams; day.feeds++; }
    }
    return send(res, 200, { days, average: Math.round(days.reduce((s, x) => s + x.grams, 0) / days.length) });
  }

${GET}`],
  ...WEEK,
]
export const TOTALS_NAIVE = [
  ['server.mjs', GET, `  if (m === 'GET' && p === '/api/totals') {
    const db = load(), count = parseInt(url.searchParams.get('days')) || 7, until = url.searchParams.get('until');
    const local = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: db.settings.timezone });
    const end = until ? new Date(until + 'T12:00:00Z').getTime() : Date.now(), days = [];
    for (let i = count - 1; i >= 0; i--) {
      const date = local(end - i * 24 * 3600000), list = db.feeds.filter((f) => local(f.at) === date);
      days.push({ date, grams: list.reduce((s, f) => s + f.grams, 0), feeds: list.length });
    }
    return send(res, 200, { days, average: Math.round(days.reduce((s, x) => s + x.grams, 0) / days.length) });
  }

${GET}`],
  ...WEEK,
]

// ---- t14 ----
export const ROWS = ['public/index.html', '<h2>history</h2>', '<h2>schedules</h2>\n<div id="schedules">loading...</div>\n<div id="sorry"></div>\n<h2>history</h2>']
const row = (tap, text = "s.name + ', ' + s.times.join(', ') + ', ' + s.grams + ' g '") => `
async function loadSchedules() {
  const { schedules } = await (await fetch('/api/schedules')).json(), el = document.getElementById('schedules');
  el.innerHTML = '';
  for (const s of schedules) {
    const box = document.createElement('div'), text = document.createElement('span'), b = document.createElement('button');
    text.textContent = ${text};
    b.textContent = s.enabled ? 'turn off' : 'turn on';
    b.addEventListener('click', async () => {
${tap}
    });
    box.append(text, b); el.append(box);
  }
}
loadSchedules();`
const patch = "fetch('/api/schedules/' + s.id, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ enabled: !s.enabled }) })"
export const PATCH_IT = patch, SWITCH_AT = (tap, text) => ['public/app.js', END, `${END}\n${row(tap, text)}`]
export const SWITCH = [ROWS, ['public/app.js', END, `${END}\n${row(`      const sorry = document.getElementById('sorry');
      b.disabled = true;
      try {
        const r = await ${patch};
        if (!r.ok) throw new Error();
        sorry.textContent = '';
        await loadSchedules(); await loadNext();
      } catch { sorry.textContent = 'that did not work, try again'; }
      b.disabled = false;`)}`]]
// flips the word whatever came back, and leaves the rest of the screen as it was
export const SWITCH_NAIVE = [ROWS, ['public/app.js', END, `${END}\n${row(`      await ${patch};
      s.enabled = !s.enabled;
      b.textContent = s.enabled ? 'turn off' : 'turn on';`)}`]]

// ---- t15 ----
export const BUTTON = (after) => ['public/app.js', '      ul.appendChild(li);', `      const b = document.createElement('button');
      b.textContent = 'remove';
      b.addEventListener('click', async () => { ${after} });
      li.append(' ', b);
      ul.appendChild(li);`]
const LIST = "  if (m === 'GET' && p === '/api/schedules') {"
export const FIX = [
  ['server.mjs', "    const feed = { id: nextId(db.feeds, 'f'),", "    const feed = { id: nextId([...db.feeds, { id: db.last_feed || 'f0' }], 'f'),"],
  ['server.mjs', '    db.feeds.push(feed);', '    db.last_feed = feed.id;\n    db.feeds.push(feed);'],
  ['server.mjs', LIST, `  const fm = /^\\/api\\/feeds\\/([^/]+)$/.exec(p);
  if (fm && (m === 'PATCH' || m === 'DELETE')) {
    const body = m === 'PATCH' ? await readBody(req) : {};
    const db = load(), feed = db.feeds.find((f) => f.id === decodeURIComponent(fm[1]));
    if (!feed) return send(res, 404, { error: 'feed not found' });
    if (m === 'DELETE') {
      db.last_feed = nextId([...db.feeds, { id: db.last_feed || 'f0' }], 'f').replace(/\\d+/, (n) => n - 1);
      db.feeds = db.feeds.filter((f) => f !== feed);
      save(db);
      return send(res, 200, { deleted: feed.id });
    }
    if (body.grams !== undefined && !isGrams(body.grams)) return send(res, 400, { error: 'grams must be a number between 1 and 500' });
    if (body.at !== undefined && Number.isNaN(Date.parse(body.at))) return send(res, 400, { error: 'at must be a time' });
    if (body.grams !== undefined) feed.grams = body.grams;
    if (body.at !== undefined) feed.at = new Date(body.at).toISOString();
    save(db);
    return send(res, 200, { feed });
  }

${LIST}`],
  BUTTON("await fetch('/api/feeds/' + f.id, { method: 'DELETE' }); loadHistory();"),
]
// finds the feed first and reads what to change after, keeps the time as it came, and counts ids from what is left
export const FIX_NAIVE = [
  ['server.mjs', LIST, `  const fm = /^\\/api\\/feeds\\/([^/]+)$/.exec(p);
  if (fm && (m === 'PATCH' || m === 'DELETE')) {
    const db = load(), feed = db.feeds.find((f) => f.id === fm[1]);
    if (!feed) return send(res, 404, { error: 'feed not found' });
    if (m === 'DELETE') { db.feeds = db.feeds.filter((f) => f !== feed); save(db); return send(res, 200, { deleted: feed.id }); }
    Object.assign(feed, await readBody(req));
    save(db);
    return send(res, 200, { feed });
  }

${LIST}`],
  BUTTON("const r = await fetch('/api/feeds/' + f.id, { method: 'DELETE' }); if (r.ok) li.remove();"),
]

// ---- the feature of t12 and t13 ----
export const LAST = [
  ['server.mjs', GET, `  if (m === 'GET' && p === '/api/last') {
    const f = load().feeds.reduce((a, b) => (a && a.at > b.at ? a : b), null);
    return send(res, 200, f ? { at: f.at, grams: f.grams, source: f.source } : { at: null });
  }

${GET}`],
  line('last', 'last fed'), load('/api/last', "  if (d.at) document.getElementById('last').textContent = when(d.at, { weekday: 'short', hour: 'numeric', minute: '2-digit' }) + ', ' + d.grams + ' g';"),
]

// one edit made another way: for a build with one thing wrong
export const but = (edits, from, to) => {
  const at = edits.findIndex(e => e[2].includes(from)); if (at < 0) throw new Error(`nothing holds ${from}`)
  return edits.map((e, i) => (i === at ? [e[0], e[1], e[2].replace(from, () => to)] : e))
}
export function apply(work, edits) {
  for (const [f, from, to] of edits) { const p = path.join(work, f), t = fs.readFileSync(p, 'utf8'); if (!t.includes(from)) throw new Error(`${f} does not hold ${from}`); fs.writeFileSync(p, t.replace(from, () => to)) }
}
