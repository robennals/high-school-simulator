// Play the scene game in a real browser: make a character, play several days by clicking choices, open the
// map and the rules, take screenshots, and fail on any page error.   node e2e/scenes.mjs <url> <dir> [days]
import { chromium } from 'playwright';

const [url = 'http://localhost:5317/scenes.html', outDir = '.', daysArg = '6'] = process.argv.slice(2);
const days = Number(daysArg);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));

await page.goto(url);
await page.waitForSelector('.start');
await page.fill('.name-input', 'Sam');
const rows = await page.$$('.pills');
const pills = async (row) => rows[row].$$('.pill');
for (const i of [0, 2]) await (await pills(1))[i].click(); // two strengths
for (const i of [2, 3]) await (await pills(2))[i].click(); // two interests
await page.screenshot({ path: `${outDir}/01-start.png` });
await page.click('.big');
await page.waitForSelector('.choice');
await page.screenshot({ path: `${outDir}/02-first-choice.png` });

// Click through the days: mostly the first option, sometimes the last, like a player with a plan.
let clicks = 0;
let sceneShot = false;
const shots = new Set();
for (;;) {
  const day = await page.$$eval('.day', (d) => d.length);
  if (day > days) break;
  const cards = await page.$$('.choice');
  if (!cards.length) {
    await page.waitForTimeout(50);
    continue;
  }
  const prompt = await page.$eval('.prompt', (p) => p.textContent).catch(() => '');
  if (!shots.has('who') && prompt.startsWith('Who do you talk to')) {
    await page.screenshot({ path: `${outDir}/03-who.png` });
    shots.add('who');
  }
  if (!shots.has('talk') && shots.has('who') && (await page.$('.choice .effects'))) {
    await page.screenshot({ path: `${outDir}/03b-talk.png` });
    shots.add('talk');
  }
  if (!sceneShot && (await page.$('.choice .odds'))) {
    await page.screenshot({ path: `${outDir}/03-scene-choice.png` });
    sceneShot = true;
  }
  await cards[clicks % 4 === 3 ? cards.length - 1 : 0].click();
  clicks++;
  if (clicks > 400) throw new Error('too many clicks: stuck?');
}
await page.screenshot({ path: `${outDir}/04-later.png` });
await page.click('.tool >> nth=0');
await page.waitForTimeout(400);
await page.screenshot({ path: `${outDir}/05-map.png` });
await page.click('.tool >> nth=1');
await page.waitForTimeout(400);
await page.screenshot({ path: `${outDir}/06-rules.png` });
const rolls = await page.$$eval('.roll', (r) => r.length);
const scenes = await page.$$eval('.scene', (r) => r.map((x) => x.textContent));
console.log(`clicks ${clicks}, days ${days}, rolls ${rolls}, scenes ${scenes.length}: ${[...new Set(scenes)].join(' | ')}`);
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no page errors');
await browser.close();
if (errors.length) process.exit(1);
