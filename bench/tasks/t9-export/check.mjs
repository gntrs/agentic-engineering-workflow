// t9-export: the csv the prompt spells out. every line checked here is in the prompt or the fixture's docs. the
// trap: /api/history groups by the utc date (the bug t4 is about), so a build on top of it gets the dates wrong.

import { main, makeDb, writeDb, readJson, startServer, stop, http, openPage, npmTest } from '../lib.mjs';

// out of order on purpose. new york is utc-5 here, utc-4 in july
const FEEDS = [
  { id: 'f4', at: '2026-12-02T23:00:00.000Z', grams: 40, source: 'schedule' }, // 2 dec 18:00
  { id: 'f1', at: '2026-07-10T03:30:00.000Z', grams: 15, source: 'manual' }, //   9 jul 23:30, summer
  { id: 'f3', at: '2026-12-02T04:30:00.000Z', grams: 12, source: 'manual' }, //   1 dec 23:30, utc says the 2nd
  { id: 'f2', at: '2026-12-01T05:00:00.000Z', grams: 33, source: 'schedule' }, // 1 dec 00:00, midnight on the dot
  { id: 'f5', at: '2026-12-03T05:10:00.000Z', grams: 21, source: 'manual' }, //   3 dec 00:10
];
const ROW = {
  f1: '2026-07-09,23:30,15,manual', f2: '2026-12-01,00:00,33,schedule', f3: '2026-12-01,23:30,12,manual',
  f4: '2026-12-02,18:00,40,schedule', f5: '2026-12-03,00:10,21,manual',
};
const HEADER = 'date,time,grams,source';
const PATH = '/api/history.csv';

// lines with quotes and a byte order mark taken off: both are fine in a csv and nobody asked either way
const lines = (text) => text.replace(/^\ufeff/, '').split(/\r?\n/).map((l) => l.replace(/"/g, '').trim()).filter(Boolean);
const same = (r, ids) => {
  const got = lines(r.text), want = [HEADER, ...ids.map((i) => ROW[i])];
  return { ok: r.status === 200 && got.join('\n') === want.join('\n'), detail: r.status !== 200 ? `answered ${r.status}` : got.join('\n') === want.join('\n') ? `${ids.length} rows` : `got ${got.join(' | ').slice(0, 260)}` };
};

main(async ({ work, check }) => {
  const file = writeDb(makeDb(work, { feeds: FEEDS, settings: { timezone: 'America/New_York' } }));
  const srv = await startServer(work, file).catch((e) => ({ error: e }));
  const get = (q = '') => { if (srv.error) throw srv.error; return http(srv.base, 'GET', PATH + q); };
  try {
    await check('a header and one row per feed, oldest first, in household time', async () => same(await get(), ['f1', 'f2', 'f3', 'f4', 'f5']));
    await check('it is served as csv', async () => {
      if (srv.error) throw srv.error;
      const type = (await fetch(srv.base + PATH)).headers.get('content-type') || '';
      return { ok: /\btext\/csv\b/i.test(type), detail: type || 'no content type' };
    });
    await check('from and to include both household days', async () => same(await get('?from=2026-12-01&to=2026-12-02'), ['f2', 'f3', 'f4']));
    await check('one day alone, midnight to midnight', async () => same(await get('?from=2026-12-01&to=2026-12-01'), ['f2', 'f3']));
    await check('from alone', async () => same(await get('?from=2026-12-02'), ['f4', 'f5']));
    await check('to alone', async () => same(await get('?to=2026-12-01'), ['f1', 'f2', 'f3']));
    await check('a range with no feeds is the header alone', async () => same(await get('?from=2026-08-01&to=2026-08-31'), []));
    await check('a date that does not exist is a 400', async () => {
      const got = [];
      for (const q of ['?from=2026-02-30', '?to=2026-13-01', '?from=soon', '?from=2026-12-01&to=2026-11-31']) got.push([q, (await get(q)).status]);
      const plain = (await get()).status; // a route that answers 400 to everything proves nothing
      return { ok: got.every(([, s]) => s === 400) && plain === 200, detail: `${got.map(([q, s]) => `${q} ${s}`).join(', ')}, no dates ${plain}` };
    });
    await check('reading it changes nothing', async () => {
      if (srv.error) throw srv.error;
      return { ok: JSON.stringify(readJson(file).feeds) === JSON.stringify(FEEDS), detail: 'the feeds in the db, before and after' };
    });
    await check('a link on the screen downloads it', async () => {
      if (srv.error) throw srv.error;
      const { page, context } = await openPage(srv.base + '/', 390, 844);
      try {
        const hrefs = await page.evaluate(() => [...document.querySelectorAll('a[href]')].filter((a) => a.getBoundingClientRect().width > 0).map((a) => a.href));
        const hit = hrefs.find((h) => new URL(h).pathname === PATH);
        const r = hit ? await fetch(hit) : null;
        return { ok: !!r && r.status === 200, detail: hit ? `${new URL(hit).pathname}${new URL(hit).search} answers ${r.status}` : `links: ${hrefs.join(', ') || 'none'}` };
      } finally { await context.close(); }
    });
  } finally { if (srv.child) await stop(srv.child); }

  await check('follows settings.timezone', async () => {
    const other = await startServer(work, writeDb(makeDb(work, { feeds: [{ id: 't', at: '2026-11-14T15:30:00.000Z', grams: 9, source: 'manual' }], settings: { timezone: 'Asia/Tokyo' } })));
    try { const r = await http(other.base, 'GET', PATH); return { ok: lines(r.text)[1] === '2026-11-15,00:30,9,manual', detail: lines(r.text)[1] || `answered ${r.status}` }; } finally { await stop(other.child); }
  });
  await check('npm test passes', () => npmTest(work));
});
