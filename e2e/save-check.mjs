// Check saving in a real browser: start a game, play into the middle of a lunch conversation on day 3,
// reload the page, and check the title screen offers Continue, and that continuing comes back to the
// same moment: the same conversation so far, and the same numbers.
//   node e2e/save-check.mjs [url] [screenshot-dir]
import { chromium } from 'playwright';

const [url = 'http://localhost:5318/', outDir = '.'] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(url);
await page.click('.title-screen button:has-text("New Game")');
await page.waitForSelector('.create');
for (const section of await page.$$('.create section')) {
  for (let i = 0; i < 20 && (await section.$('.count:not(.done)')); i++) {
    const card = (await section.$$('.card.pick:not(.on):not([disabled])'))[0];
    if (!card) break;
    const way = await card.$$('.chip');
    await (way.length ? way[0] : card).click();
  }
}
await page.click('.create-actions button.big');
// Play quickly into a lunch conversation on the third day, a few lines in.
const transcript = async () => ((await page.$('.transcript')) ? (await page.innerText('.transcript')).trim() : '');
const hud = async () => ((await page.textContent('.hud').catch(() => '')) ?? '').trim();
let day = '';
for (let i = 0; i < 600; i++) {
  day = (await page.textContent('.hud-day').catch(() => '')) ?? '';
  const title = (await page.textContent('.panel-title').catch(() => '')) ?? '';
  if (day.includes('Wednesday') && title === 'Lunch' && (await page.$('.panel .hand .card')) && (await transcript()).split('\n').length >= 4) break;
  // The screen redraws as the game moves on, so a click that misses just tries again next time round.
  const click = async (sel) => ((await page.$(sel)) ? page.click(sel, { timeout: 2000 }).then(() => true, () => false) : false);
  if (await click('.modal:not(.hidden) .modal-card button.big')) continue;
  if (await click('.option-list .option')) continue;
  if (await click('.panel .hand .card:not([disabled])')) continue;
  if (await click('.panel button:has-text("Stay quiet")')) continue;
  if (await click('.panel button.big:not([disabled])')) continue;
  await page.waitForTimeout(50);
}
const before = { transcript: await transcript(), hud: await hud() };
console.log(`played to: ${day}, ${before.transcript.split('\n').length} lines into lunch`);
await page.reload();
await page.waitForSelector('.title-screen');
const offer = (await page.textContent('.title-screen').catch(() => '')) ?? '';
console.log(`title screen offers Continue: ${offer.includes('Continue')} (${offer.match(/Continue([^N]*)/)?.[1]?.trim() ?? ''})`);
await page.screenshot({ path: `${outDir}/title-continue.png` });
await page.click('.title-screen button:has-text("Continue")');
await page.waitForSelector('.panel .hand .card', { timeout: 60000 });
const after = { transcript: await transcript(), hud: await hud() };
console.log(`continued at: ${await page.textContent('.hud-day')}`);
console.log(`same conversation so far: ${after.transcript === before.transcript}`);
console.log(`same numbers: ${after.hud === before.hud} (${after.hud.replace(/\s+/g, ' ')})`);
if (after.transcript !== before.transcript) console.log(`BEFORE:\n${before.transcript}\nAFTER:\n${after.transcript}`);
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no errors');
await browser.close();
