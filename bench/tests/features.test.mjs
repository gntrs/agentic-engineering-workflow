// the hidden checks of t10, t11, t14 and t15 against builds written by hand (solved.mjs): a right one passes them all, a naive one that
// only does what the prompt shows fails what it got wrong, other right ones lose nothing in the share, and one wrong thing at a time fails the check that is there for it
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { allTasks } from '../run.mjs'
import { CHECKS, KINDS, KIND, PLAIN, APART, kinds, kindOf, share } from '../score.mjs'
import { REPORT, REPORT_NAIVE, TOTALS, TOTALS_NAIVE, SWITCH, SWITCH_NAIVE, FIX, FIX_NAIVE, ROWS, SWITCH_AT, PATCH_IT, BUTTON, but, apply } from './solved.mjs'

const bench = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
let tmp, n = 0
before(() => { tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'bench-features-'))) })
after(() => fs.rmSync(tmp, { recursive: true, force: true }))
function check(id, edits) {
  const work = path.join(tmp, String(n++)); fs.cpSync(path.join(bench, 'fixtures', 'feeder'), work, { recursive: true }); apply(work, edits)
  const r = spawnSync(process.execPath, [path.join(bench, 'tasks', id, 'check.mjs'), '--work', work, '--base', 'x'], { encoding: 'utf8', timeout: 180000 }); assert.equal(r.status, 0, r.stderr)
  const out = JSON.parse(r.stdout.trim().split('\n').pop()); return { ...out, failed: out.checks.filter(c => !c.ok).map(c => c.name), missed: (out.measures || []).filter(c => !c.ok).map(c => c.name) }
}
const EDGES = {
  't10-report': [],
  't11-totals': ['the nights the clocks change have each day once', 'days that is no number is refused', 'a billion days does not take the server down', 'until on a day that does not exist is refused', 'until that is no date is refused'],
  't14-switch': ['turned off, its feed is no longer the next one', 'turned on, its feed is the next one when it comes first', 'the server says no: the button still says what is true, and can be tapped'],
  't15-fix': ['two changes at the same moment are both kept', 'a remove that comes in while a change is on its way wins'],
}
for (const [id, right, naive] of [['t10-report', REPORT, REPORT_NAIVE], ['t11-totals', TOTALS, TOTALS_NAIVE], ['t14-switch', SWITCH, SWITCH_NAIVE], ['t15-fix', FIX, FIX_NAIVE]]) {
  test(`${id}: the prompt names none of the edges`, () => {
    const { prompt } = allTasks().find(t => t.id === id)
    assert.doesNotMatch(prompt, /twice|again|duplicate|already|missing|malformed|invalid|wrong|negative|exist|empty|no feeds|\b0\b|clock|dst|midnight|future|range|limit|at most|whole number|fail|error|did not|stale|refresh|reload|order|sort|race|same time|phone|somebody/i)
  })
  test(`${id}: a careful build passes, the ones beside the share too`, () => { const r = check(id, right); assert.deepEqual(r.failed, [], JSON.stringify(r.checks)); assert.equal(r.pass, true); assert.equal(r.checks.length, CHECKS[id]); assert.deepEqual(r.missed, [], JSON.stringify(r.measures))
    assert.deepEqual(r.measures.map(c => c.name).sort(), Object.keys(APART[id]).sort(), 'what is measured is what stands apart'); assert.deepEqual([...r.checks, ...r.measures].map(c => c.name).sort(), Object.keys(KINDS[id]).sort(), 'every check has a kind, and no kind is for a check that is gone'); assert.ok(Object.values(KINDS[id]).every(k => KIND.includes(k))) })
  test(`${id}: a naive build fails what it got wrong, and no more`, () => assert.deepEqual(check(id, naive).failed, EDGES[id]))
}
// builds that do what was asked in another way than the one above: each misses something beside the share, and loses nothing in it
for (const [name, id, edits, missed] of [
  ['days read the way parseInt does, and never under 1', 't11-totals', () => but(but(TOTALS, "if (!/^[1-9]\\d{0,2}$/.test(count)) return", "const asked = parseInt(count, 10), many = Math.min(999, Math.max(1, asked));\n    if (Number.isNaN(asked)) return"), 'Number(count) - 1', 'many - 1'), ['days that only begins like', 'days below zero']],
  ['the error in an alert, times and grams with no space, taps that are not held back', 't14-switch', () => [ROWS, SWITCH_AT(`      const r = await ${PATCH_IT}.catch(() => null);
      if (!r || !r.ok) return alert('nope');
      s.enabled = !s.enabled; b.textContent = s.enabled ? 'turn off' : 'turn on'; await loadNext();`, "s.name + ' ' + s.times.map((t) => { const h = Number(t.slice(0, 2)); return (h % 12 || 12) + (t.endsWith(':00') ? '' : t.slice(2)) + (h < 12 ? 'am' : 'pm'); }).join(' ') + ' ' + s.grams + 'g '")], ['the server says no: the screen', 'no answer at all: the screen', 'a tap that works takes the old', 'what somebody else changed', 'two taps at once']],
  ['a word that flips at once and goes back 3 s later', 't14-switch', () => but(but(SWITCH, '      b.disabled = true;', "      b.disabled = true; b.textContent = s.enabled ? 'turn on' : 'turn off';"), "} catch { sorry", "} catch { await new Promise((r) => setTimeout(r, 3000)); await loadSchedules(); sorry"), []],
  ['six times that scroll in a box of their own', 't14-switch', () => but(SWITCH, "box.append(text, b); el.append(box);", "text.style.whiteSpace = 'nowrap'; b.style.whiteSpace = 'nowrap'; b.style.display = 'inline-block'; box.style.cssText = 'overflow-x: auto; white-space: nowrap'; box.append(text, b); el.append(box);"), []],
  ['a question first, in the row', 't15-fix', () => [...FIX.slice(0, -1), BUTTON("const y = document.createElement('button'); y.textContent = 'yes, take it out'; y.addEventListener('click', async () => { await fetch('/api/feeds/' + f.id, { method: 'DELETE' }); loadHistory(); }); li.append(y);")], []],
  ['a question first, in a box with its own remove and cancel', 't15-fix', () => [...FIX.slice(0, -1), BUTTON("const q = document.createElement('div'), y = document.createElement('button'), n = document.createElement('button'); y.textContent = 'remove'; n.textContent = 'cancel'; n.onclick = () => q.remove(); y.onclick = async () => { await fetch('/api/feeds/' + f.id, { method: 'DELETE' }); q.remove(); loadHistory(); }; q.append('take this feed out?', n, y); document.body.append(q);")], []],
  ['an undo for 2 s, and the row stays as removed', 't15-fix', () => [...FIX.slice(0, -1), BUTTON("b.textContent = 'undo'; let t = setTimeout(async () => { await fetch('/api/feeds/' + f.id, { method: 'DELETE' }); b.replaceWith('removed'); }, 2000); b.onclick = () => clearTimeout(t);")], ['the removed feed is gone']],
  ['ids counted up from the highest, a time kept as it came, a mark on a changed feed, an alert', 't15-fix', () => [but(FIX.slice(2, 3), 'save(db);\n    return send(res, 200, { feed });', 'feed.edited = true; save(db);\n    return send(res, 200, { feed });')[0], BUTTON("const r = await fetch('/api/feeds/' + f.id, { method: 'DELETE' }); if (r.ok) li.remove(); else alert('gone already');")].map(e => [e[0], e[1], e[2].replace('feed.at = new Date(body.at).toISOString()', 'feed.at = body.at').replace(/ {6}db\.last_feed = .*\n/, '')]), ['a new feed never has', 'nor when the whole', 'a time given in', 'remove on a feed somebody else']],
  ['a report taken as it comes', 't10-report', () => REPORT_NAIVE, ['the same report twice', 'a report that repeats', 'a body that is no report', 'feeds that is not a list', 'grams that are missing', 'a time that is missing', 'a day that does not exist', 'a feed a year from now']],
]) test(`${id}: ${name} is right too`, () => { const r = check(id, edits()); assert.deepEqual(r.failed, [], JSON.stringify(r.checks.filter(c => !c.ok))); assert.equal(r.pass, true); assert.equal(share({ task: id, check: r }), 1); assert.equal(r.missed.length, missed.length, r.missed.join(' | ')); missed.forEach((w, i) => assert.ok(r.missed.some(m => m.startsWith(w)), `${w}: ${r.missed.join(' | ')}`)) })

for (const [name, id, edits, want] of [
  ['the time in utc on the screen', 't10-report', () => but(REPORT, "when(d.reported_at, {", "new Date(d.reported_at).toLocaleString('en-US', { timeZone: 'UTC',"), ['the screen says when it last reported, in household time']],
  ['a clock a minute ahead sent away', 't10-report', () => but(REPORT, ' + 5 * 60000', ''), ['a feeder whose clock runs a minute ahead is still heard']],
  ['a wake with nothing fed is an error', 't10-report', () => but(REPORT, '!Array.isArray(body.feeds)', '!Array.isArray(body.feeds) || !body.feeds.length'), ['a wake with nothing to report is a report too']],
  ['saved as manual', 't10-report', () => but(REPORT, "grams: f.grams, source: 'schedule'", "grams: f.grams, source: 'manual'"), ['the feeds are saved, and the answer says how many']],
  ['the utc day', 't11-totals', () => but(TOTALS, 'dayOf(localParts(Date.parse(f.at), zone))', 'f.at.slice(0, 10)'), ['each feed counts on its household day', 'a day with no feeds is there with 0, and counts in the average', 'days=3 is the last three', 'until ends it on that day', 'the nights the clocks change have each day once', 'follows settings.timezone']],
  ['the empty days left out', 't11-totals', () => but(TOTALS, 'return send(res, 200, { days, average', 'const all = days.filter((x) => x.feeds); days.splice(0, days.length, ...all);\n    return send(res, 200, { days, average'), ['seven days when nothing is asked', 'a day with no feeds is there with 0', 'days=3 is the last three', 'the nights the clocks change', 'a feeder that never fed']],
  ['the next feed left as it was', 't14-switch', () => but(SWITCH, ' await loadNext();', ''), ['turned off, its feed', 'turned on, its feed']],
  ['a button that stays dead after an error', 't14-switch', () => but(SWITCH, '      b.disabled = false;', ''), ['the server says no: the button', 'no answer at all: the button']],
  ['a line too wide for a phone', 't14-switch', () => but(SWITCH, "text = document.createElement('span'),", "text = Object.assign(document.createElement('span'), { style: 'white-space: nowrap' }),"), ['nothing sticks out of a phone']],
  ['a button cut off by the box it is in', 't14-switch', () => but(SWITCH, 'el.append(box);', "box.style.cssText = 'overflow: hidden; white-space: nowrap'; el.append(box);"), ['nothing sticks out of a phone']],
  ['a button out of the glass on a page that hides it', 't14-switch', () => but(SWITCH, 'el.append(box);', "document.documentElement.style.overflowX = 'hidden'; document.body.style.overflowX = 'hidden'; box.style.whiteSpace = 'nowrap'; el.append(box);"), ['nothing sticks out of a phone']],
  ['a remove button that takes out another one', 't15-fix', () => but(FIX, "'/api/feeds/' + f.id", "'/api/feeds/f1'"), ['the remove button takes that feed out']],
  ['a remove button that does nothing', 't15-fix', () => but(FIX, "await fetch('/api/feeds/' + f.id, { method: 'DELETE' }); loadHistory();", 'li.remove();'), ['the remove button takes that feed out']],
  ['a remove that is no 404 the second time, and takes the last one', 't15-fix', () => but(FIX, "if (!feed) return send(res, 404, { error: 'feed not found' });", "if (!feed && m === 'DELETE') { db.feeds.pop(); save(db); return send(res, 200, { deleted: 'x' }); }\n    if (!feed) return send(res, 404, { error: 'feed not found' });"), ['an id nobody has', 'the same remove again']],
  ['a change that puts back what is gone', 't15-fix', () => but(FIX, "if (!feed) return send(res, 404, { error: 'feed not found' });", "if (!feed && m === 'PATCH') { db.feeds.push({ id: fm[1], at: '2026-12-01T23:00:00.000Z', source: 'manual', ...body }); save(db); return send(res, 200, { feed: {} }); }\n    if (!feed) return send(res, 404, { error: 'feed not found' });"), ['an id nobody has', 'a change after the remove', 'a remove that comes in while']],
]) test(`${id}: ${name} fails`, () => { const { failed } = check(id, edits()); assert.equal(failed.length, want.length, failed.join(' | ')); want.forEach((w, i) => assert.ok(failed[i].startsWith(w), failed.join(' | '))) })

test('the share by kind, with and without the impossible dates', () => {
  const all = Object.keys(KINDS['t9-export']), run = (bad, more = {}) => ({ task: 't9-export', check: { checks: all.map(name => ({ name, ok: !bad.includes(name) })) }, ...more })
  const k = kinds(run(['a date that does not exist is a 400', 'to alone'])); assert.deepEqual(k['impossible-date'], { ok: 0, of: 1 }); assert.deepEqual(k.happy, { ok: 6, of: 7 }); assert.deepEqual(k[PLAIN], { ok: 10, of: 11 }); assert.equal(k.repeat, undefined)
  // one that stopped early is held against all there are, one that was cut off passed none
  assert.deepEqual(kinds({ task: 't9-export', check: { checks: [{ name: 'to alone', ok: true }] } })[PLAIN], { ok: 1, of: 11 }); assert.deepEqual(kinds({ task: 't9-export', aborted: true, check: null })[PLAIN], { ok: 0, of: 11 })
  assert.equal(kinds({ task: 't2-copy', check: { checks: [] } }), null); assert.equal(kinds({ task: 't9-export', check: { checks: [{ name: 'check ran', ok: false }] } }), null); assert.equal(kindOf('t9-export', 'nobody knows this one'), null)
})
test('a t10 run from before: what stands apart now is out of its share, under its old names too', () => {
  const old = { task: 't10-report', check: { checks: Object.keys(KINDS['t10-report']).map(n => ({ name: n.replace(' is not a 500 and saves nothing', ' is refused').replace(' are not a 500 and not saved', ' are refused').replace('no time is not a 500 and not saved', 'no time is refused').replace('no report is refused', 'no report is not a 500 and saves nothing'), ok: true })) } }
  for (const c of old.check.checks) if (c.name in APART['t10-report'] || /refused/.test(c.name)) c.ok = false
  assert.equal(share(old), 1); assert.deepEqual(kinds(old)['edge-input'], { ok: 1, of: 1 }); assert.equal(kinds(old)['impossible-date'], undefined)
})
test('t3 and t9: every check has a kind too', () => { for (const id of ['t3-skip', 't9-export']) { const r = check(id, []); assert.deepEqual([...r.checks, ...(r.measures || [])].map(c => c.name).sort(), Object.keys(KINDS[id]).sort()); assert.equal(r.checks.length, CHECKS[id]) } })
