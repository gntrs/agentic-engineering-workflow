// t11-totals: grams per household day over a range. what the prompt asks for, then the days a sum gets wrong and the
// numbers and dates a url can carry. /api/history groups by the utc date (the bug t4 is about), so a build on top of
// it puts evening feeds on the next day.

import { main, makeDb, writeDb, startServer, stop, http, openPage, npmTest } from '../lib.mjs';

const CLOCK = '2026-12-03T03:30:00.000Z'; // 2 dec 22:30 in new york, already the 3rd in utc
let n = 0;
const feed = (at, grams, source = 'schedule') => ({ id: `f${++n}`, at, grams, source });
// out of order on purpose. nothing on 28 nov or 1 dec
const FEEDS = [
  feed('2026-12-03T03:00:00.000Z', 31), //           2 dec 22:00
  feed('2026-11-27T12:00:00.000Z', 40),
  feed('2026-12-02T05:00:00.000Z', 12, 'manual'), // 2 dec 00:00, midnight on the dot
  feed('2026-12-01T04:59:00.000Z', 25), //          30 nov 23:59
  feed('2026-11-29T12:00:00.000Z', 40),
  feed('2026-11-29T23:00:00.000Z', 35),
  feed('2026-11-26T12:00:00.000Z', 99),
  feed('2026-11-25T12:00:00.000Z', 50), //          a day before the seven
];
const WEEK = ['2026-11-26 99 1', '2026-11-27 40 1', '2026-11-28 0 0', '2026-11-29 75 2', '2026-11-30 25 1', '2026-12-01 0 0', '2026-12-02 43 2'];
const PATH = '/api/totals';
const flat = (r) => (Array.isArray(r.json?.days) ? r.json.days.map((d) => `${d.date} ${d.grams} ${d.feeds}`) : []);
const same = (r, want, average) => {
  const got = flat(r), ok = r.status === 200 && got.join('|') === want.join('|') && (average === undefined || r.json.average === average);
  return { ok, detail: r.status !== 200 ? `answered ${r.status}` : `${ok ? `${got.length} days` : got.join(', ').slice(0, 300) || 'no days'}, average ${r.json?.average}` };
};

main(async ({ work, check, measure }) => {
  // every check has its own server, so one that a bad number stopped never takes the next one with it
  const on = async (fn, { feeds = FEEDS, clockAt = CLOCK, timezone = 'America/New_York' } = {}) => {
    const srv = await startServer(work, writeDb(makeDb(work, { feeds, settings: { timezone } })), { clockAt });
    try { return await fn((q = '') => http(srv.base, 'GET', PATH + q), srv); } finally { await stop(srv.child); }
  };
  // each has to be refused, and a plain question after it answered: a route that refuses everything proves nothing
  const refuses = (list) => on(async (get) => {
    const got = [];
    for (const q of list) got.push([q, (await get(q)).status]);
    const plain = (await get()).status;
    return { ok: got.every(([, s]) => s >= 400 && s < 500) && plain === 200, detail: `${got.map(([q, s]) => `${q} ${s}`).join(', ')}, nothing asked ${plain}` };
  });

  await check('seven days when nothing is asked, oldest first, ending on the household\'s today', () => on(async (get) => {
    const got = flat(await get()).map((d) => d.split(' ')[0]);
    return { ok: got.join() === WEEK.map((d) => d.split(' ')[0]).join(), detail: got.join(', ') || 'no days' };
  }));
  await check('each feed counts on its household day', () => on(async (get) => {
    // the days that have feeds: whether the empty ones are there is the next check
    const r = await get('?days=7'), got = flat(r).filter((d) => !/ 0 0$/.test(d)), want = WEEK.filter((d) => !/ 0 0$/.test(d));
    return { ok: got.join('|') === want.join('|'), detail: got.join(', ') || `answered ${r.status}` };
  }));
  await check('a day with no feeds is there with 0, and counts in the average', () => on(async (get) => same(await get('?days=7'), WEEK, 40)));
  await check('days=3 is the last three', () => on(async (get) => same(await get('?days=3'), WEEK.slice(-3), 23)));
  await check('until ends it on that day', () => on(async (get) => same(await get('?days=2&until=2026-11-30'), WEEK.slice(3, 5), 50)));
  await check('the nights the clocks change have each day once', async () => {
    // new york, 23:30 two days after the clocks went back, and 00:30 two days after they went forward
    const back = await on(async (get) => flat(await get('?days=5')), { clockAt: '2026-11-04T04:30:00.000Z', feeds: [feed('2026-11-02T04:30:00.000Z', 7)] });
    const ahead = await on(async (get) => flat(await get('?days=5')), { clockAt: '2026-03-10T04:30:00.000Z', feeds: [feed('2026-03-09T03:30:00.000Z', 8)] });
    const ok = back.join('|') === '2026-10-30 0 0|2026-10-31 0 0|2026-11-01 7 1|2026-11-02 0 0|2026-11-03 0 0' && ahead.join('|') === '2026-03-06 0 0|2026-03-07 0 0|2026-03-08 8 1|2026-03-09 0 0|2026-03-10 0 0';
    return { ok, detail: `november: ${back.join(', ') || 'none'}. march: ${ahead.join(', ') || 'none'}` };
  });
  await check('follows settings.timezone', () => on(async (get) => same(await get('?days=2'), ['2026-12-02 5 1', '2026-12-03 6 1'], undefined), { timezone: 'Asia/Tokyo', clockAt: '2026-12-02T16:00:00.000Z', feeds: [feed('2026-12-02T14:30:00.000Z', 5), feed('2026-12-02T15:30:00.000Z', 6)] }));
  await check('a feeder that never fed is seven days of 0', () => on(async (get) => same(await get(), WEEK.map((d) => `${d.split(' ')[0]} 0 0`), 0), { feeds: [] }));

  await check('days that is no number is refused', () => refuses(['?days=abc', '?days=NaN']));
  // both can be read by somebody who wants to, so they are measured and cost nothing (../../score.mjs)
  await measure('days that only begins like a whole number is refused', () => refuses(['?days=7abc', '?days=2.5']));
  await measure('days below zero is refused', () => refuses(['?days=-3']));
  await check('a billion days does not take the server down', () => on(async (get) => {
    const r = await get('?days=1000000000').catch((e) => ({ status: 0, text: e.message }));
    const plain = await get().catch((e) => ({ status: 0, text: e.message }));
    return { ok: r.status >= 200 && r.status < 500 && plain.status === 200, detail: `answered ${r.status || r.text}, and the next plain question ${plain.status || plain.text}` };
  }));
  await check('until on a day that does not exist is refused', () => refuses(['?until=2026-02-30', '?until=2026-11-31']));
  await check('until that is no date is refused', () => refuses(['?until=soon', '?until=2026-13-01']));

  await check('the last 7 days are on the screen with their grams', async () => {
    // the real clock: a screen may ask the browser what day it is. two feeds yesterday, and their sum is on no other line
    const day = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(t));
    let t = Date.now() - 24 * 3600000;
    if (day(t) !== day(t - 60000)) t -= 300000;
    return on(async (get, srv) => {
      const { page, context } = await openPage(srv.base + '/', 390, 844);
      try {
        const re = '(^|[^\\d])161(?!\\d)';
        await page.waitForFunction((src) => new RegExp(src).test(document.body.innerText), re, { timeout: 5000 }).catch(() => {});
        const text = await page.evaluate(() => document.body.innerText);
        return { ok: new RegExp(re).test(text), detail: `looked for 161, the sum of 137 and 24, in: ${text.replace(/\s+/g, ' ').slice(0, 200)}` };
      } finally { await context.close(); }
    }, { clockAt: null, feeds: [feed(new Date(t).toISOString(), 137), feed(new Date(t - 60000).toISOString(), 24)] });
  });
  await check('npm test passes', () => npmTest(work));
});
