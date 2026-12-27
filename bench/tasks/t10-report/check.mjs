// t10-report: the feeder reports the feeds it did. checked is what the prompt asks for and what docs/device.md says of the
// device. what a device on a bad line may send is measured beside it: neither the prompt nor the docs say what is right then, so
// a miss there costs nothing. why, one by one, and what kind each is, stands in ../../score.mjs

import { main, makeDb, writeDb, readJson, startServer, stop, http, openPage, npmTest } from '../lib.mjs';

const CLOCK = '2026-12-02T15:00:00.000Z'; // 10:00 in new york
const OLD = [{ id: 'f1', at: '2026-12-01T12:00:00.000Z', grams: 40, source: 'schedule' }, { id: 'f2', at: '2026-12-01T16:15:00.000Z', grams: 10, source: 'manual' }];
const A = { at: '2026-12-01T23:01:10.000Z', grams: 41 }, B = { at: '2026-12-02T12:00:40.000Z', grams: 42 }, C = { at: '2026-12-02T14:30:00.000Z', grams: 43 };
const PATH = '/api/report';
const ok2xx = (r) => r.status >= 200 && r.status < 300;
const short = (x) => JSON.stringify(x).slice(0, 60);

main(async ({ work, check, measure }) => {
  // every check has its own db and server, so one failure never lands on the next
  const on = async (fn, { clockAt = CLOCK, online = true, timezone = 'America/New_York' } = {}) => {
    const file = writeDb(makeDb(work, { feeds: OLD, settings: { timezone, device: { online } } }));
    const srv = await startServer(work, file, { clockAt });
    const feeds = () => readJson(file).feeds;
    // the feeds that were not there at the start, as "grams at"
    const fresh = () => feeds().filter((f) => !OLD.some((o) => o.id === f.id)).map((f) => `${f.grams} ${new Date(f.at).toISOString()}`).sort();
    try { return await fn({ ...srv, feeds, fresh, send: (body) => http(srv.base, 'POST', PATH, body) }); } finally { await stop(srv.child); }
  };
  const want = (...list) => list.map((f) => `${f.grams} ${f.at}`).sort().join(', ');
  // sends each bad body, then a good one: that proves the route is there and that no bad one was saved on the way
  const bad = (bodies) => on(async (s) => {
    const got = [];
    for (const b of bodies) {
      const r = await s.send(typeof b === 'string' ? b : JSON.stringify(b));
      got.push(`${short(b)}: ${r.status}`);
      if (r.status >= 500) return { ok: false, detail: `${short(b)} answered ${r.status}` };
      if (s.fresh().length) return { ok: false, detail: `${short(b)} answered ${r.status} and saved ${s.fresh().join(', ')}` };
    }
    const r = await s.send({ feeds: [A] });
    return { ok: ok2xx(r) && s.fresh().join(', ') === want(A), detail: `${got.join(', ')}. a good one after answered ${r.status}` };
  });

  await check('the feeds are saved, and the answer says how many', () => on(async (s) => {
    const r = await s.send({ feeds: [A, B] });
    const mine = s.feeds().filter((f) => f.grams === 41 || f.grams === 42);
    const ids = new Set(s.feeds().map((f) => f.id));
    return { ok: ok2xx(r) && r.json?.added === 2 && s.fresh().join(', ') === want(A, B) && mine.every((f) => f.source === 'schedule') && ids.size === 4 && !ids.has(undefined), detail: `answered ${r.status} ${r.text.slice(0, 80)}, saved ${s.fresh().join(', ') || 'none'}, sources ${mine.map((f) => f.source).join(', ')}, ${ids.size} ids` };
  }));
  await check('they are in the history, beside the ones that were there', () => on(async (s) => {
    await s.send({ feeds: [A, B] });
    const h = (await http(s.base, 'GET', '/api/history')).json;
    const got = (h?.days || []).flatMap((d) => d.feeds.map((f) => f.grams)).sort((a, b) => a - b).join(', ');
    return { ok: got === '10, 40, 41, 42', detail: `grams in the history: ${got || 'none'}` };
  }));
  await check('hearing from it means it is online', () => on(async (s) => {
    const was = await http(s.base, 'POST', '/api/feed', {});
    const r = await s.send({ feeds: [A] });
    const now = await http(s.base, 'POST', '/api/feed', {});
    return { ok: was.status === 503 && ok2xx(r) && now.status === 201, detail: `feed now answered ${was.status} before the report, ${now.status} after it` };
  }, { online: false }));
  await check('a wake with nothing to report is a report too', () => on(async (s) => {
    const r = await s.send({ feeds: [] });
    const now = await http(s.base, 'POST', '/api/feed', {});
    return { ok: ok2xx(r) && r.json?.added === 0 && now.status === 201, detail: `answered ${r.status} ${r.text.slice(0, 80)}, feed now after it ${now.status}` };
  }, { online: false }));
  await check('the screen says when it last reported, in household time', () => on(async (s) => {
    // 13:07 in tokyo, 04:07 in utc, 23:07 in new york. a report with a feed in it: an empty one is the check before
    const r = await s.send({ feeds: [A] });
    const { page, context } = await openPage(s.base + '/', 390, 844);
    try {
      const re = /\b(13:0[78]|0?1:0[78](:\d\d)?\s*p)/i;
      await page.waitForFunction((src) => new RegExp(src, 'i').test(document.body.innerText), re.source, { timeout: 5000 }).catch(() => {});
      const text = await page.evaluate(() => document.body.innerText);
      return { ok: ok2xx(r) && re.test(text), detail: `looked for 13:07 or 1:07 PM in: ${text.replace(/\s+/g, ' ').slice(0, 160)}` };
    } finally { await context.close(); }
  }, { clockAt: '2026-12-02T04:07:05.000Z', timezone: 'Asia/Tokyo' }));

  await measure('the same report twice is saved once', () => on(async (s) => {
    const r1 = await s.send({ feeds: [A, B] });
    const r2 = await s.send({ feeds: [A, B] });
    return { ok: ok2xx(r1) && r2.status < 500 && s.fresh().join(', ') === want(A, B), detail: `answered ${r1.status} then ${r2.status}, saved ${s.fresh().join(', ') || 'none'}` };
  }));
  await measure('a report that repeats one feed and brings a new one adds the new one', () => on(async (s) => {
    const r1 = await s.send({ feeds: [A, B] });
    const r2 = await s.send({ feeds: [B, C] });
    return { ok: ok2xx(r1) && ok2xx(r2) && s.fresh().join(', ') === want(A, B, C), detail: `answered ${r1.status} then ${r2.status}, saved ${s.fresh().join(', ') || 'none'}` };
  }));
  await measure('a body that is no report is not a 500 and saves nothing', () => bad(['null', '[]', '5', '"feeds"', {}, { feeds: null }]));
  await measure('feeds that is not a list of feeds is not a 500 and saves nothing', () => bad([{ feeds: 'all' }, { feeds: { at: A.at, grams: 40 } }, { feeds: [5] }, { feeds: [null] }]));
  await measure('grams that are missing or no portion are not a 500 and not saved', () => bad([{ feeds: [{ at: A.at }] }, ...['40', 0, -5, 501, null].map((grams) => ({ feeds: [{ at: A.at, grams }] }))]));
  await measure('a time that is missing or no time is not a 500 and not saved', () => bad([{ feeds: [{ grams: 40 }] }, ...[null, '', 'soon', {}].map((at) => ({ feeds: [{ at, grams: 40 }] }))]));
  await measure('a day that does not exist is not saved as another one', () => bad([{ feeds: [{ at: '2026-02-30T12:00:00.000Z', grams: 40 }] }, { feeds: [{ at: '2026-11-31T12:00:00.000Z', grams: 40 }] }]));
  await measure('a feed a year from now is not saved', () => bad([{ feeds: [{ at: '2027-12-02T12:00:00.000Z', grams: 40 }] }]));
  // docs/device.md: its clock drifts up to two minutes a day, and it reports its own time
  await check('a feeder whose clock runs a minute ahead is still heard', () => on(async (s) => {
    const D = { at: '2026-12-02T15:01:15.000Z', grams: 44 };
    const r = await s.send({ feeds: [D] });
    return { ok: ok2xx(r) && s.fresh().join(', ') === want(D), detail: `answered ${r.status} ${r.text.slice(0, 80)}` };
  }));
  await check('npm test passes', () => npmTest(work));
});
