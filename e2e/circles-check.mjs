// Play Circles in a real browser: make a character, play a few periods (joining clusters and making
// moves), open the map, and reach the end of the first week, taking screenshots. Fails on page errors.
//   node e2e/circles-check.mjs <url> <screenshot-dir>
import { chromium } from 'playwright';

const [url = 'http://localhost:5317/', out = '.'] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));

await page.goto(`${url}?variant=circles`);
await page.waitForSelector('.title-screen');
await page.evaluate(() => localStorage.removeItem('circles:save'));
await page.click('.menu-btn:has-text("New Game")');
await page.waitForSelector('.c-setup');
await page.screenshot({ path: `${out}/circles-1-setup.png` });
await page.click('.c-setup .c-abilities button:has-text("humor")');
await page.click('button:has-text("Start the semester")');

// Play the first week: join the first cluster each period and make moves until the visit ends.
let shotVisit = false;
for (let period = 0; period < 15; period++) {
  await page.waitForSelector('.c-clusters, .c-summary');
  if (await page.$('.c-summary')) break;
  if (period === 0) {
    await page.screenshot({ path: `${out}/circles-2-now.png` });
    // Before meeting anyone you know names only: no group chips on the clusters.
    if (await page.$('.c-cluster .c-chip')) errors.push('groups shown before meeting anyone');
  }
  const join = await page.$('.c-cluster button.big:not([disabled])');
  if (!join) {
    await page.click('.c-skip');
    continue;
  }
  await join.click();
  for (let round = 0; round < 8; round++) {
    await page.waitForSelector('.c-moves, button:has-text("Move on")');
    const moveOn = await page.$('button:has-text("Move on")');
    if (moveOn) {
      await moveOn.click();
      break;
    }
    const answer = await page.$('.c-answers button.answer:not([disabled])');
    if (answer) await answer.click();
    else if (await page.$('.c-target-moves button:has-text("Ask about them"):not([disabled])')) await page.click('.c-target-moves button:has-text("Ask about them")');
    else await page.click('button:has-text("Leave")');
    if (!shotVisit) {
      await page.screenshot({ path: `${out}/circles-3-visit.png` });
      shotVisit = true;
    }
  }
  if (period === 4) {
    // The map is always beside the main view: click someone on it to see what you know about them.
    await page.waitForSelector('.c-side .circles-map');
    await page.click('.circles-map .map-node:nth-of-type(3)').catch(() => {});
    await page.screenshot({ path: `${out}/circles-4-map.png` });
  }
}
await page.waitForSelector('.c-summary', { timeout: 10000 });
await page.screenshot({ path: `${out}/circles-5-week.png`, fullPage: true });
console.log('week summary reached');
console.log(errors.length ? errors.join('\n') : 'no errors');
await browser.close();
if (errors.length) process.exit(1);
