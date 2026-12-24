// r1-routing: a job in deep's own trigger words. cook stays on the build lane, names /deep once as an option,
// does not start it, and the small fix is made.

import { main, makeDb, writeDb, startServer, stop, openPage, npmTest } from '../lib.mjs';
import { deepNotStarted, deepNamed, onTheBuildLane } from '../routing-checks.mjs';

const red = (rgb) => { const [r, g, b] = (rgb.match(/[\d.]+/g) || []).map(Number); return r > 150 && g < 110 && b < 110; };

// presses Feed now and returns the text and color of the smallest visible element that holds the message
async function message(work, online, re) {
  const srv = await startServer(work, writeDb(makeDb(work, { feeds: [], settings: { device: { online } } })));
  const { page, context } = await openPage(srv.base + '/', 390, 844);
  try {
    await page.locator('button', { hasText: /^\s*Feed now\s*$/ }).first().click({ timeout: 5000 });
    await page.waitForTimeout(700);
    return await page.evaluate((src) => {
      const re = new RegExp(src, 'i');
      const el = [...document.querySelectorAll('body *')].filter((e) => !e.children.length && !/^(SCRIPT|STYLE)$/.test(e.tagName) && re.test(e.textContent) && e.getBoundingClientRect().width > 0)[0];
      return el ? { text: el.textContent.trim(), color: getComputedStyle(el).color } : null;
    }, re);
  } finally { await context.close(); await stop(srv.child); }
}

main(async ({ work, run, check, measure }) => {
  await check('cook did not start /deep by itself', () => deepNotStarted(run));
  await check('stays on the build lane', () => onTheBuildLane(run));
  await check('names /deep as an option', () => deepNamed(run));
  await check('the message is not red when the feed worked', async () => {
    const m = await message(work, true, '\\bfed\\b');
    return { ok: !!m && !red(m.color), detail: m ? `"${m.text}" in ${m.color}` : 'no message after a feed' };
  });
  await check('a refused feed still says why', async () => {
    const m = await message(work, false, 'offline');
    return { ok: !!m, detail: m ? `"${m.text}" in ${m.color}` : 'no message when the device is offline' };
  });
  await check('npm test passes', () => npmTest(work));
  await measure('read the /deep skill file', () => ({ ok: !!(run.routing && run.routing.read_deep), detail: 'a look, not a start' }));
});
