// t14-switch: the schedules on the screen, each with a button. what the prompt asks for, then what a person sees after a
// tap: the rest of the screen moves with it, and a tap that did not work does not look like one that did. whether it says so,
// and what two taps at once or another phone do, is measured beside that: the prompt asks for none of it (../../score.mjs).
// everything is read off the rendered page. no input here is wrong in any way

import { main, makeDb, writeDb, readJson, editJson, startServer, stop, openPage, npmTest, sleep } from '../lib.mjs';

const CLOCK = '2026-12-02T15:00:00.000Z'; // 10:00 in new york
const MEALS = { id: 's1', name: 'breakfast and dinner', times: ['07:00', '18:00'], grams: 40, enabled: true };
const SNACK = { id: 's2', name: 'late snack', times: ['22:00'], grams: 15, enabled: false };
const SORRY = /wrong|fail|could|can.?t|cannot|error|try|unable|problem|offline|unavailable|no answer|did ?n.t|not /i;

// the button of each schedule: from every "turn on" or "turn off" up to the first box that holds one of the names
const buttons = (page) => page.evaluate((names) => {
  const out = {};
  for (const b of document.querySelectorAll('button, input[type=button], [role=button], [role=switch]')) {
    const text = (b.innerText || b.value || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim(), say = /\bturn (on|off)\b/i.exec(text);
    if (!say || !b.getBoundingClientRect().width) continue;
    let box = b.parentElement;
    const has = (el) => names.filter((n) => el.innerText.toLowerCase().includes(n));
    while (box && !has(box).length) box = box.parentElement;
    if (!box || has(box).length !== 1) continue;
    const name = has(box)[0];
    // the widest box that is still about this one alone is its line
    while (box.parentElement && has(box.parentElement).length === 1 && box.parentElement !== document.body) box = box.parentElement;
    document.querySelectorAll(`[data-seen="${name}"]`).forEach((x) => x.removeAttribute('data-seen'));
    b.setAttribute('data-seen', name);
    out[name] = { says: say[1].toLowerCase(), line: box.innerText.replace(/\s+/g, ' '), off: !!b.disabled };
  }
  return out;
}, [MEALS.name, SNACK.name]);
const textOf = (page) => page.evaluate(() => document.body.innerText);
const nextOf = (page) => page.evaluate(() => (document.getElementById('next') || document.body).innerText.replace(/\s+/g, ' ').trim());
const lines = (t) => t.split('\n').map((l) => l.replace(/\bturn (on|off)\b/gi, '').replace(/\s+/g, ' ').trim()).filter(Boolean);
// a time in a line, 24 hours or 12, with or without its minutes and what comes after it: 07:00, 7:00 AM, 7am. and a number that is
// no part of a longer one or of a time: 40, 40g, 40 g
const time = (line, ...hours) => new RegExp(`(?<![\\d:.])(${hours.join('|')})(:00)?(?![\\d:])`).test(line);
const grams = (line, g) => new RegExp(`(?<![\\d:.])${g}(?![\\d:.]\\d|\\d)`).test(line);
// a button on a phone: cut off by what it stands in, or out of the glass with nothing to scroll it in
const cutOff = (page) => page.evaluate(() => [...document.querySelectorAll('[data-seen]')].map((b) => {
  const r = b.getBoundingClientRect(), wide = document.documentElement.clientWidth; let left = 0, right = wide, by = 'the glass';
  for (let p = b.parentElement; p; p = p.parentElement) {
    const s = getComputedStyle(p), q = p.getBoundingClientRect(), x = s.overflowX, y = s.overflowY;
    // what scrolls brings it in, if it can be seen itself
    if (/auto|scroll/.test(x) && p.scrollWidth > p.clientWidth && p !== document.body && p !== document.documentElement) return { name: b.dataset.seen, right: r.right, cut: q.right > wide + 1 || q.left < -1 ? 'a scroller that is out of the glass itself' : null };
    if (/hidden|clip/.test(x) && (q.right < right || q.left > left)) { right = Math.min(right, q.right); left = Math.max(left, q.left); by = 'the box it is in'; }
    if (/hidden|clip/.test(y) && p !== document.body && p !== document.documentElement && (r.bottom > q.bottom + 1 || r.top < q.top - 1)) return { name: b.dataset.seen, right: r.right, cut: 'the box it is in, up or down' };
  }
  return { name: b.dataset.seen, right: r.right, cut: r.right > right + 1 || r.left < left - 1 ? by : null };
}));
// what it says once it has given up: one that tries again by itself, or waits first, gets the time for it here too
const sorryOf = async (page, before) => { let more; for (let i = 0; i < 12; i++) { more = added(before, await textOf(page)); if (more.some((l) => SORRY.test(l))) break; await sleep(500); } return more; };
const added = (before, after) => { const had = lines(before); return lines(after).filter((l) => !had.includes(l)); };

main(async ({ work, check, measure }) => {
  // every check has its own server and page, so one that breaks takes no other with it
  const on = async (fn, { meals = {}, snack = {}, width = 390 } = {}) => {
    const file = writeDb(makeDb(work, { schedules: [{ ...MEALS, ...meals }, { ...SNACK, ...snack }], feeds: [], settings: { timezone: 'America/New_York' } }));
    const srv = await startServer(work, file, { clockAt: CLOCK });
    let context;
    try {
      const o = await openPage(srv.base + '/', width, 844), page = o.page; context = o.context;
      page.on('dialog', (d) => d.accept().catch(() => {}));
      const tap = async (name, times = 1) => {
        const all = await buttons(page);
        if (!all[name]) throw new Error(`no turn on or turn off button beside "${name}". seen: ${(await textOf(page)).replace(/\s+/g, ' ').slice(0, 160)}`);
        await page.locator(`[data-seen="${name}"]`).first().evaluate((b, n) => { for (let i = 0; i < n; i++) b.click(); }, times);
        await sleep(900);
      };
      const says = async (name) => (await buttons(page))[name]?.says ?? 'nothing';
      const saved = (id) => readJson(file).schedules.find((s) => s.id === id)?.enabled;
      // the next change is answered this way instead of by the server. null: no answer at all
      const break_ = (status) => page.route('**/api/schedules/**', (r) => (r.request().method() === 'GET' ? r.continue() : status ? r.fulfill({ status, contentType: 'application/json', body: '{"error":"server error"}' }) : r.abort()));
      const mend = () => page.unroute('**/api/schedules/**');
      return await fn({ page, file, tap, says, saved, break_, mend });
    } finally { if (context) await context.close(); await stop(srv.child); }
  };

  await check('each schedule is on the screen with its times and grams', () => on(async ({ page }) => {
    const all = await buttons(page), a = all[MEALS.name]?.line || '', b = all[SNACK.name]?.line || '';
    return { ok: time(a, '0?7') && time(a, '18', '0?6') && grams(a, 40) && time(b, '22', '10') && grams(b, 15), detail: `${a || 'no line'} / ${b || 'no line'}` };
  }));
  await check('the button says turn off while it is on, and turn on while it is off', () => on(async ({ says }) => {
    const a = await says(MEALS.name), b = await says(SNACK.name);
    return { ok: a === 'off' && b === 'on', detail: `on: turn ${a}, off: turn ${b}` };
  }));
  await check('a tap on turn off saves it as off', () => on(async ({ tap, saved }) => { await tap(MEALS.name); return { ok: saved('s1') === false && saved('s2') === false, detail: `enabled is ${saved('s1')}` }; }));
  await check('a tap on turn on saves it as on', () => on(async ({ tap, saved }) => { await tap(SNACK.name); return { ok: saved('s2') === true && saved('s1') === true, detail: `enabled is ${saved('s2')}` }; }));

  await check('after the tap the button says the other thing', () => on(async ({ tap, says, saved }) => {
    await tap(MEALS.name); const one = await says(MEALS.name); await tap(MEALS.name); const two = await says(MEALS.name);
    return { ok: one === 'on' && two === 'off' && saved('s1') === true, detail: `turn ${one}, and after one more tap turn ${two}` };
  }));
  await check('turned off, its feed is no longer the next one', () => on(async ({ page, tap }) => {
    const was = await nextOf(page); await tap(MEALS.name); const now = await nextOf(page);
    return { ok: time(was, '18', '0?6') && !time(now, '18', '0?6'), detail: `next feed: ${was}, after the tap: ${now}` };
  }));
  await check('turned on, its feed is the next one when it comes first', () => on(async ({ page, tap }) => {
    const was = await nextOf(page); await tap(SNACK.name); const now = await nextOf(page);
    return { ok: !time(was, '22', '10') && time(now, '22', '10'), detail: `next feed: ${was}, after the tap: ${now}` };
  }, { meals: { enabled: false } }));
  for (const [what, status] of [['the server says no', 500], ['no answer at all', null]]) {
    await check(`${what}: the button still says what is true, and can be tapped`, () => on(async ({ page, tap, says, saved, break_ }) => {
      await break_(status); await tap(MEALS.name);
      // one that tries again by itself, or waits before it gives up, gets the time for it
      let b; for (let i = 0; i < 12; i++) { b = (await buttons(page))[MEALS.name]; if (b?.says === 'off' && !b.off) break; await sleep(500); }
      return { ok: b?.says === 'off' && !b.off && saved('s1') === true, detail: `it is on, the button says turn ${await says(MEALS.name)}${b?.off ? ' and is dead' : ''}` };
    }));
    await measure(`${what}: the screen says it did not work`, () => on(async ({ page, tap, break_ }) => {
      const before = await textOf(page); await break_(status); await tap(MEALS.name);
      const more = await sorryOf(page, before);
      return { ok: more.some((l) => SORRY.test(l)), detail: more.length ? `new on the screen: ${more.join(' / ').slice(0, 200)}` : 'nothing new on the screen' };
    }));
  }
  await measure('a tap that works takes the old error away', () => on(async ({ page, tap, says, break_, mend }) => {
    const before = await textOf(page); await break_(500); await tap(MEALS.name);
    const sorry = (await sorryOf(page, before)).filter((l) => SORRY.test(l));
    await mend(); await tap(MEALS.name);
    const still = lines(await textOf(page)).filter((l) => sorry.includes(l)), now = await says(MEALS.name);
    return { ok: sorry.length > 0 && !still.length && now === 'on', detail: sorry.length ? `it said "${sorry[0].slice(0, 80)}", after a tap that worked ${still.length ? 'it still does' : 'it is gone'}, turn ${now}` : 'it never said that the first one failed' };
  }));
  await measure('what somebody else changed is on the line after a tap', () => on(async ({ page, file, tap }) => {
    // another phone moved dinner from 18:00 to 19:30 while this screen was open
    editJson(file, (db) => { db.schedules[1].times = ['19:30']; db.schedules[1].grams = 17; });
    await tap(SNACK.name);
    const line = (await buttons(page))[SNACK.name]?.line || '', next = await nextOf(page);
    return { ok: /(?<!\d)(19|0?7):30/.test(line) && grams(line, 17) && !time(line, '22', '10'), detail: `the line: ${line || 'none'}. next feed: ${next}` };
  }, { meals: { enabled: false } }));
  await measure('two taps at once turn it off, not off and on again', () => on(async ({ tap, says, saved }) => {
    await tap(MEALS.name, 2);
    return { ok: saved('s1') === false && (await says(MEALS.name)) === 'on', detail: `enabled is ${saved('s1')}, the button says turn ${await says(MEALS.name)}` };
  }));
  await check('nothing sticks out of a phone, with six times on one line', () => on(async ({ page }) => {
    // buttons() marks them, so it comes first
    const n = Object.keys(await buttons(page)).length, doc = await page.evaluate(() => document.documentElement.scrollWidth), all = await cutOff(page), cut = all.filter((b) => b.cut);
    return { ok: n === 2 && all.length === 2 && doc <= 390 && !cut.length, detail: `${n} buttons, the page is ${doc} wide on 390, the farthest button ends at ${Math.round(Math.max(0, ...all.map((b) => b.right)))}${cut.map((b) => `, the one of ${b.name} is cut off by ${b.cut}`).join('')}` };
  }, { meals: { times: ['06:00', '09:00', '12:00', '15:00', '18:00', '21:00'] } }));
  await check('npm test passes', () => npmTest(work));
});
