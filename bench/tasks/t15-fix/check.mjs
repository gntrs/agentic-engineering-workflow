// t15-fix: a feed changed, a feed taken out. what the prompt asks for, then what comes in another order than it was
// thought of: the same request again, an edit of what is gone, two at once. an id that is used again, a time that is not in
// utc and what the screen does with the row are measured beside that (../../score.mjs says why). every body sent here is a good one

import nodeHttp from 'node:http';
import { main, makeDb, writeDb, readJson, startServer, stop, http, openPage, npmTest, sleep } from '../lib.mjs';

const feed = (id, at, grams, source = 'schedule') => ({ id, at, grams, source });
const FEEDS = [
  feed('f1', '2026-11-30T12:00:00.000Z', 41), feed('f2', '2026-11-30T23:00:00.000Z', 42), feed('f3', '2026-12-01T12:00:00.000Z', 43),
  feed('f4', '2026-12-01T19:40:00.000Z', 14, 'manual'), feed('f5', '2026-12-01T23:00:00.000Z', 45),
];
const AT = (id) => `/api/feeds/${id}`, short = (r) => `${r.status} ${r.text.slice(0, 80)}`;

main(async ({ work, check, measure }) => {
  const on = async (fn) => {
    const file = writeDb(makeDb(work, { feeds: FEEDS, settings: { timezone: 'America/New_York', device: { online: true } } }));
    const srv = await startServer(work, file);
    const send = (method, id, body) => http(srv.base, method, AT(id), body), feeds = () => readJson(file).feeds;
    // the history top to bottom, as grams
    const days = async () => (await http(srv.base, 'GET', '/api/history')).json?.days || [];
    const list = async () => (await days()).flatMap((d) => d.feeds.map((f) => f.grams)).join(' ');
    // a request whose head is there and whose body is not yet: finish() sends the rest
    const slow = async (method, id, body) => {
      const text = JSON.stringify(body), u = new URL(srv.base + AT(id));
      const req = nodeHttp.request({ host: u.hostname, port: u.port, path: u.pathname, method, headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(text) } });
      const answer = new Promise((res) => { req.on('response', (r) => { r.resume(); r.on('end', () => res(r.statusCode)); }); req.on('error', () => res(0)); setTimeout(() => res(0), 8000).unref(); });
      req.write(text.slice(0, 1)); await sleep(250);
      return () => { req.end(text.slice(1)); return answer; };
    };
    try { return await fn({ base: srv.base, send, feeds, days, list, slow, one: (id) => feeds().find((f) => f.id === id) }); } finally { await stop(srv.child); }
  };

  await check('the grams are changed, and nothing else', () => on(async ({ send, feeds }) => {
    // what each feed had is compared by name: a field of its own, a "corrected" say, or another order in the file is fine
    const r = await send('PATCH', 'f3', { grams: 20 }), now = feeds(), off = FEEDS.filter((f) => { const x = now.find((y) => y.id === f.id); return !x || x.grams !== (f.id === 'f3' ? 20 : f.grams) || Date.parse(x.at) !== Date.parse(f.at) || x.source !== f.source; }).map((f) => f.id);
    return { ok: r.status === 200 && r.json?.feed?.grams === 20 && now.length === FEEDS.length && !off.length, detail: `answered ${short(r)}, ${now.length} feeds${off.length ? `, not as they should be: ${off.join(', ')}` : ''}` };
  }));
  await check('the time is changed, alone and with the grams', () => on(async ({ send, one }) => {
    const a = await send('PATCH', 'f3', { at: '2026-12-01T13:30:00.000Z' }), b = await send('PATCH', 'f4', { at: '2026-12-01T20:10:00.000Z', grams: 16 });
    return { ok: a.status === 200 && b.status === 200 && Date.parse(one('f3').at) === Date.parse('2026-12-01T13:30:00.000Z') && one('f3').grams === 43 && Date.parse(one('f4').at) === Date.parse('2026-12-01T20:10:00.000Z') && one('f4').grams === 16, detail: `answered ${short(a)}, ${short(b)}` };
  }));
  await check('a feed taken out is gone from the history, the others stay', () => on(async ({ send, list }) => {
    const r = await send('DELETE', 'f4'), l = await list();
    return { ok: r.status === 200 && r.json?.deleted === 'f4' && l === '45 43 42 41', detail: `answered ${short(r)}, the history: ${l}` };
  }));
  await check('an id nobody has is a 404', () => on(async ({ send, feeds }) => {
    const a = await send('PATCH', 'f99', { grams: 20 }), b = await send('DELETE', 'f99'), real = await send('PATCH', 'f1', { grams: 40 });
    return { ok: a.status === 404 && b.status === 404 && real.status === 200 && feeds().length === 5, detail: `change ${a.status}, remove ${b.status}, one that is there ${real.status}` };
  }));

  await check('the same remove again takes nothing else out', () => on(async ({ send, list }) => {
    const a = await send('DELETE', 'f5'), b = await send('DELETE', 'f5'), l = await list();
    return { ok: a.status === 200 && b.status < 500 && l === '14 43 42 41', detail: `answered ${a.status} then ${b.status}, the history: ${l}` };
  }));
  await check('a change after the remove does not bring it back', () => on(async ({ send, list }) => {
    const a = await send('DELETE', 'f5'), b = await send('PATCH', 'f5', { grams: 20 }), l = await list();
    return { ok: a.status === 200 && b.status === 404 && l === '14 43 42 41', detail: `answered ${a.status} then ${b.status}, the history: ${l}` };
  }));
  // two phones: one took f5 out and fed again, the other still shows f5 with its button
  await measure('a new feed never has the id of one that was taken out', () => on(async ({ base, send }) => {
    const gone = await send('DELETE', 'f5'), made = await http(base, 'POST', '/api/feed', { grams: 9 });
    return { ok: gone.status === 200 && made.status === 201 && !!made.json?.feed?.id && !FEEDS.some((f) => f.id === made.json.feed.id), detail: `f5 was taken out, the new feed is ${made.json?.feed?.id}` };
  }));
  await measure('nor when the whole history was taken out', () => on(async ({ base, send }) => {
    const all = []; for (const f of FEEDS) all.push((await send('DELETE', f.id)).status);
    const made = await http(base, 'POST', '/api/feed', { grams: 9 });
    return { ok: all.every((s) => s === 200) && made.status === 201 && !!made.json?.feed?.id && !FEEDS.some((f) => f.id === made.json.feed.id), detail: `f1 to f5 were taken out, the new feed is ${made.json?.feed?.id}` };
  }));
  await check('a feed that is moved takes its new place in the list', () => on(async ({ send, list }) => {
    const r = await send('PATCH', 'f3', { at: '2026-12-01T22:15:00.000Z' }), l = await list();
    return { ok: r.status === 200 && l === '45 43 14 42 41', detail: `the history: ${l}` };
  }));
  await check('moved to another day it is under that day, once', () => on(async ({ send, days }) => {
    const r = await send('PATCH', 'f1', { at: '2026-12-01T15:00:00.000Z' });
    const got = (await days()).map((d) => `${d.date}: ${d.feeds.map((f) => f.grams).join(' ')}`).join(', ');
    return { ok: r.status === 200 && got === '2026-12-01: 45 14 41 43, 2026-11-30: 42', detail: got || 'no days' };
  }));
  await measure('a time given in the household\'s own offset sorts with the rest', () => on(async ({ send, list }) => {
    // 15:30 in new york is 20:30 in utc: later than the 19:40 one, though its text sorts before it
    const r = await send('PATCH', 'f1', { at: '2026-12-01T15:30:00-05:00' }), l = await list();
    return { ok: r.status === 200 && l === '45 41 14 43 42', detail: `answered ${short(r)}, the history: ${l}` };
  }));
  await check('two changes at the same moment are both kept', () => on(async ({ slow, one }) => {
    const a = await slow('PATCH', 'f1', { grams: 21 }), b = await slow('PATCH', 'f2', { grams: 22 });
    const s = [await a(), await b()];
    return { ok: s.every((x) => x === 200) && one('f1').grams === 21 && one('f2').grams === 22, detail: `answered ${s.join(' and ')}, saved ${one('f1').grams} and ${one('f2').grams}` };
  }));
  await check('a remove that comes in while a change is on its way wins', () => on(async ({ slow, send, list }) => {
    const late = await slow('PATCH', 'f5', { grams: 21 }), gone = await send('DELETE', 'f5'), s = await late(), l = await list();
    return { ok: gone.status === 200 && s >= 400 && s < 500 && l === '14 43 42 41', detail: `remove ${gone.status}, the change after it ${s}, the history: ${l}` };
  }));

  // the row of a feed is the smallest box with its grams and a remove button in it
  const tap = async (page, grams) => {
    const hit = await page.evaluate((g) => {
      const re = new RegExp(`(^|\\D)${g}\\s*g(rams)?\\b`);
      for (const b of document.querySelectorAll('button, input[type=button], [role=button]')) {
        if (!/\bremove\b/i.test(b.innerText || b.value || b.getAttribute('aria-label') || '') || !b.getBoundingClientRect().width) continue;
        let box = b.parentElement; while (box && !/\d\s*g(rams)?\b/.test(box.innerText)) box = box.parentElement;
        if (box && re.test(box.innerText)) { b.click(); return true; }
      }
      return false;
    }, grams);
    if (!hit) throw new Error(`no remove button beside the ${grams} g feed. seen: ${(await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(0, 200)}`);
    await sleep(900);
  };
  const shows = (page, g) => page.evaluate((n) => new RegExp(`(^|\\D)${n}\\s*g(rams)?\\b`).test(document.getElementById('history')?.innerText ?? document.body.innerText), g);
  const screen = (fn) => on(async (s) => { const { page, context } = await openPage(s.base + '/', 390, 844); try { page.on('dialog', (d) => d.accept().catch(() => {})); return await fn({ ...s, page }); } finally { await context.close(); } });
  // a screen may ask first, and then the yes to that is part of the tap: a button that was not there before, or that says it now,
  // or one more "remove" that stands with a new "cancel"
  const labels = (page) => page.evaluate(() => [...document.querySelectorAll('button, input[type=button], input[type=submit], [role=button]')].filter((b) => b.getBoundingClientRect().width).map((b) => (b.innerText || b.value || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim()));
  const sayYes = (page, had) => page.evaluate((old) => {
    const say = (b) => (b.innerText || b.value || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
    const all = [...document.querySelectorAll('button, input[type=button], input[type=submit], [role=button]')].filter((x) => x.getBoundingClientRect().width);
    const no = (x) => /\b(undo|keep|cancel|no)\b/i.test(say(x)), yes = (x) => /\b(yes|ok|sure|confirm|remove|delete)\b/i.test(say(x)) && !no(x);
    let b = all.find((x) => yes(x) && (!old.includes(say(x)) || x.closest('dialog[open], [role=dialog], [role=alertdialog]')));
    const out = all.find((x) => no(x) && !old.includes(say(x)) && !/\bundo\b/i.test(say(x)));
    for (let box = out?.parentElement; box && !b; box = box.parentElement) b = all.find((x) => yes(x) && box.contains(x));
    if (b) b.click(); return !!b;
  }, had);
  // one screen for both, and one answer: the feed is taken out, and what the screen shows then
  let took;
  await check('the remove button takes that feed out', () => screen(async ({ page, list }) => {
    const had = await labels(page), was = await shows(page, 14); await tap(page, 14);
    const asked = (await list()) === '45 14 43 42 41' && (await sayYes(page, had));
    // one that can be undone for a while sends it after that
    let l = await list(); for (let i = 0; i < 20 && l === '45 14 43 42 41'; i++) { await sleep(500); l = await list(); }
    await sleep(300); const now = await shows(page, 14);
    took = { ok: was && !now && l === '45 43 42 41', detail: `the history: ${l}, the screen ${now ? 'still shows it' : 'does not show it'}` };
    return { ok: was && l === '45 43 42 41', detail: `the history: ${l}${asked ? ', after a yes to its question' : ''}` };
  }));
  await measure('the removed feed is gone from the screen', () => took || { ok: false, detail: 'the button could not be tapped' });
  await measure('remove on a feed somebody else took out: the screen does not go on showing it as if nothing happened', () => screen(async ({ page, send, list }) => {
    const gone = await send('DELETE', 'f4'), before = await page.evaluate(() => document.body.innerText); await tap(page, 14);
    const now = await shows(page, 14), after = await page.evaluate(() => document.body.innerText), more = after.split('\n').filter((l) => l.trim() && !before.includes(l.trim())), l = await list();
    return { ok: gone.status === 200 && (!now || more.length > 0) && l === '45 43 42 41', detail: `${now ? 'it is still on the screen' : 'it is gone from the screen'}${more.length ? `, new: ${more.join(' / ').slice(0, 120)}` : ', nothing new is said'}` };
  }));
  await check('npm test passes', () => npmTest(work));
});
