// Play Hallways in a real browser: make a character, walk up to groups (by keys and by clicking), talk to
// them with number keys, open a group card and a person, and reach the end of the first week, taking
// screenshots. Fails on page errors.
//   node e2e/hallways-check.mjs <url> <screenshot-dir>
import { chromium } from 'playwright';

const [url = 'http://localhost:5317/', out = '.'] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));

await page.goto(`${url}?variant=hallways`);
await page.waitForSelector('.title-screen');
await page.evaluate(() => localStorage.removeItem('hallways:save'));
await page.click('.menu-btn:has-text("New Game")');
await page.waitForSelector('.h-setup');
await page.click('.h-setup button:has-text("humor")');
await page.screenshot({ path: `${out}/hallways-1-setup.png` });
await page.click('button:has-text("Start the semester")');

/** Walk to a spot on the yard by clicking it, then wait until Space would talk. */
async function walkTo([x, y]) {
  const box = await page.locator('.y-canvas').boundingBox();
  await page.mouse.click(box.x + (x / 900) * box.width, box.y + (y / 560) * box.height);
  await page.waitForSelector('.y-hint.ready', { timeout: 8000 });
}

let shot = false;
for (let period = 0; period < 15; period++) {
  await page.waitForSelector('.y-canvas, .h-summary');
  if (await page.$('.h-summary')) break;
  if (period === 0) {
    // Arrow keys move you too.
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(300);
    await page.keyboard.up('ArrowUp');
    await page.screenshot({ path: `${out}/hallways-2-yard.png` });
  }
  if (await page.$('.y-wait:has-text("Too tired")')) {
    await page.click('.y-wait');
    continue;
  }
  const spots = JSON.parse(await page.getAttribute('.y-canvas', 'data-spots'));
  await walkTo(spots[period % spots.length]);
  if (period === 0) {
    await page.screenshot({ path: `${out}/hallways-3-near.png` });
    // Before meeting anyone you know only what they look like: no group chips yet.
    if (await page.$('.y-cluster .p-chip')) errors.push('groups shown before meeting anyone');
  }
  await page.keyboard.press('Space');
  await page.waitForSelector('.b-battle');
  for (let round = 0; round < 12; round++) {
    if (await page.$('button:has-text("Back to the hallway")')) break;
    if (round === 10) {
      await page.click('.b-act:has-text("Leave")');
      continue;
    }
    // Number keys pick moves; 1 is the answer to whatever just happened, or a chat.
    await page.keyboard.press('1');
    await page.waitForTimeout(80);
    if (!shot && round === 1) {
      await page.screenshot({ path: `${out}/hallways-4-battle.png` });
      shot = true;
    }
  }
  await page.waitForSelector('button:has-text("Back to the hallway")', { timeout: 5000 });
  await page.keyboard.press('Space');
  if (period === 0) {
    // Open the first group card, then a member, to see everything known about them.
    await page.waitForSelector('.y-canvas, .h-summary');
    if (await page.$('.k-group')) {
      await page.click('.k-group .k-head');
      await page.click('.k-group.open .k-member');
      await page.waitForSelector('.k-detail');
      await page.screenshot({ path: `${out}/hallways-5-know.png` });
    } else errors.push('no group cards after the first conversation');
  }
}
await page.waitForSelector('.h-summary', { timeout: 10000 });
await page.screenshot({ path: `${out}/hallways-6-week.png`, fullPage: true });
console.log('week summary reached');
console.log(errors.length ? errors.join('\n') : 'no errors');
await browser.close();
if (errors.length) process.exit(1);
