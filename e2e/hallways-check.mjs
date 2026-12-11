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
await page.addInitScript(() => window.addEventListener('unhandledrejection', (e) => console.error(`unhandled: ${e.reason?.stack ?? e.reason}`)));
page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));

await page.goto(`${url}?variant=hallways`);
await page.waitForSelector('.title-screen');
await page.evaluate(() => localStorage.removeItem('hallways:save'));
await page.click('.menu-btn:has-text("New Game")');
await page.waitForSelector('.h-setup');
await page.click('.h-setup button:has-text("humor")');
await page.screenshot({ path: `${out}/hallways-1-setup.png` });
await page.click('button:has-text("Start the semester")');

/**
 * Walk to a spot on the yard by clicking it, then wait until you've stopped (nothing else on the yard
 * moves, so the picture stops changing) and Space would talk. The hint can light up on the way past
 * another group, and a busy machine slows the walk down, so waiting to arrive matters.
 */
async function walkTo([x, y]) {
  const box = await page.locator('.y-canvas').boundingBox();
  await page.mouse.click(box.x + (x / 900) * box.width, box.y + (y / 560) * box.height);
  const picture = () => page.$eval('.y-canvas', (c) => c.toDataURL());
  let before = '';
  for (let tries = 0; tries < 60; tries++) {
    await page.waitForTimeout(250);
    const now = await picture();
    if (now === before) break;
    before = now;
  }
  await page.waitForSelector('.y-hint.ready', { timeout: 8000 });
}

let shot = false;
let cardShot = false;
for (let period = 0; period < 15; period++) {
  await page.waitForSelector('.y-canvas, .h-summary');
  if (await page.$('.h-summary')) break;
  if (period === 0) {
    // Arrow keys move you too.
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(300);
    await page.keyboard.up('ArrowUp');
    await page.screenshot({ path: `${out}/hallways-2-yard.png` });
    // From the start, every group is too far away to make out.
    if (await page.$('.y-cluster')) errors.push('group details shown from a distance');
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
  await page.waitForSelector('.b-battle', { timeout: 5000 }).catch(async (e) => {
    await page.screenshot({ path: `${out}/hallways-stuck.png` });
    const hint = await page.textContent('.y-hint');
    await page.keyboard.press('Space');
    const second = await page.waitForSelector('.b-battle', { timeout: 3000 }).then(() => 'a second Space worked', () => 'a second Space failed too');
    errors.push(`hint: ${hint}; ${second}; focus: ${await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80))}`);
    throw new Error(`period ${period}: Space didn't start a conversation. ${errors.join('; ')}`);
  });
  for (let round = 0; round < 12; round++) {
    if (await page.$('button:has-text("Back to the hallway")')) break;
    if (round === 10) {
      await page.click('.b-act:has-text("Leave")');
      await page.waitForSelector('.b-battle:not(.busy)');
      continue;
    }
    // Number keys pick moves; 1 is the answer to whatever just happened, or a chat.
    await page.keyboard.press('1');
    if (!shot && round === 1) {
      // Mid-move: your character steps forward and the bars slide.
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${out}/hallways-4-battle-move.png` });
    }
    await page.waitForSelector('.b-battle:not(.busy)');
    if (!shot && round === 1) {
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${out}/hallways-4-battle.png` });
      shot = true;
    }
  }
  await page.waitForSelector('button:has-text("Back to the hallway")', { timeout: 5000 });
  await page.keyboard.press('Space');
  // Groups only show once you've seen two members together, so open the first card as soon as one shows.
  await page.waitForSelector('.y-canvas, .h-summary');
  if (!cardShot && (await page.$('.k-group'))) {
    await page.click('.k-group .k-head');
    await page.click('.k-group.open .k-member');
    await page.waitForSelector('.k-detail');
    await page.screenshot({ path: `${out}/hallways-5-know.png` });
    cardShot = true;
  }
}
await page.waitForSelector('.h-summary', { timeout: 10000 });
if (!cardShot) errors.push('a whole week without learning any group');
await page.screenshot({ path: `${out}/hallways-6-week.png`, fullPage: true });
console.log('week summary reached');
console.log(errors.length ? errors.join('\n') : 'no errors');
await browser.close();
if (errors.length) process.exit(1);
