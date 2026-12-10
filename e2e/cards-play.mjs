// Play the card-rules game in a real browser: create a character, then play days, choosing whatever is
// on screen (a thread line first when there is one), taking screenshots and recording errors.
//   node e2e/cards-play.mjs <url> <screenshot-dir> [days] [tutorial]
import { chromium } from 'playwright';

const [url = 'http://localhost:5318/', outDir = '.', daysArg = '8', mode = ''] = process.argv.slice(2);
/** Start from the Tutorial button, and screenshot each coach tip before closing it. */
const tutorial = mode === 'tutorial';
const days = Number(daysArg);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
const shots = new Set();
const once = async (name) => {
  if (shots.has(name)) return;
  shots.add(name);
  await page.screenshot({ path: `${outDir}/${name}.png` });
};
const log = [];
const text = async (el) => ((await el.textContent()) ?? '').replace(/\s+/g, ' ').trim();

await page.goto(url);
await page.waitForSelector('.title-screen');
if (tutorial) {
  // The welcome pages, then the profile with the coach's first tip.
  await page.click('.title-screen button:has-text("Tutorial")');
  for (let i = 0; await page.$('.coach-welcome'); i++) {
    await once(`00-welcome-${i}`);
    await page.click('.coach-welcome .menu-btn.primary');
  }
} else await page.click('.title-screen .menu-btn.primary');
await page.waitForSelector('.create');
await once('01-create');
if (tutorial) {
  log.push(`COACH: ${await text(await page.$('.coach'))}`);
  await page.click('.coach-ok');
}
// Choose random starting cards: each section's cards, until its counter says it's done.
for (const section of await page.$$('.create section')) {
  for (let i = 0; i < 20 && (await section.$('.count:not(.done)')); i++) {
    const cards = await section.$$('.card.pick:not(.on):not([disabled])');
    if (!cards.length) break;
    const card = cards[Math.floor(Math.random() * cards.length)];
    const way = await card.$$('.chip');
    await (way.length ? way[Math.floor(Math.random() * way.length)] : card).click();
  }
}
await once('01-create-chosen');
await page.click('.create-actions button.big');

let lastDay = '';
let dayCount = 0;
let steps = 0;
let threadLines = 0;
let listened = 0;
let picked = 0;
let said = 0;
while (dayCount <= days && steps < 4000) {
  steps++;
  await page.waitForTimeout(30);
  const day = (await page.textContent('.hud-day').catch(() => '')) ?? '';
  if (day && day !== lastDay) {
    lastDay = day;
    dayCount++;
    log.push(`--- ${day}`);
  }
  const coach = await page.$('.coach:not(.hidden)');
  if (coach) {
    const title = await text(await page.$('.coach-title'));
    await once(`tip-${title.replace(/\W+/g, '-')}`);
    log.push(`COACH: ${await text(coach)}`);
    await page.click('.coach-ok');
    continue;
  }
  if (await page.$('.modal:not(.hidden) .modal-card')) {
    await once(`recap-${dayCount}`);
    log.push(`RECAP: ${(await text(await page.$('.modal-card'))).slice(0, 400)}`);
    await page.click('.modal-card button.big');
    continue;
  }
  const title = (await page.textContent('.panel-title').catch(() => '')) ?? '';
  const thread = await page.$$('.reply');
  if (thread.length) {
    threadLines++;
    await once(`thread-${threadLines <= 3 ? threadLines : 'n'}`);
    const choice = thread[Math.floor(Math.random() * thread.length)];
    log.push(`[thread] ${(await text(choice)).slice(0, 160)}`);
    await choice.click();
    continue;
  }
  if (await page.$('.listening')) {
    listened++;
    if (listened === 1) await once('listening');
    await page.click('.panel button.big');
    continue;
  }
  const topics = await page.$$('.chip.topic');
  if (topics.length) {
    // Let go of topics until there are few enough.
    for (const t of topics) {
      if (await page.$('.panel button.big:not([disabled])')) break;
      await t.click();
    }
    await once('topics');
    log.push(`TOPICS: ${await text(await page.$('.panel'))}`);
    await page.click('.panel button.big');
    continue;
  }
  const options = await page.$$('.option-list .option');
  if (options.length) {
    await once(`pick-${title.replace(/\W+/g, '-')}-${dayCount}`);
    await options[Math.floor(Math.random() * options.length)].click();
    continue;
  }
  const cards = await page.$$('.panel .hand .card:not([disabled])');
  // Once some days in, open what you know about someone at the table.
  if (cards.length && dayCount >= 3 && !shots.has('known') && (await page.$('.panel .people-cards .person-card:has(.personality) .person-more'))) {
    await page.click('.panel .people-cards .person-card:has(.personality) .person-more');
    await page.waitForSelector('.modal:not(.hidden) .modal-card');
    await once('known');
    log.push(`KNOWN: ${await text(await page.$('.modal-card'))}`);
    await page.click('.modal-card button.big');
    continue;
  }
  if (cards.length && !shots.has('card-back') && (await page.$('.panel .card-flip'))) {
    // Turn a card over once, to see its explanation.
    await page.click('.panel .card-flip');
    await once('card-back');
    await page.click('.panel .card-flip');
    continue;
  }
  if (cards.length) {
    if (title === 'Lunch') await once('lunch-talk');
    const quiet = await page.$('button:has-text("Stay quiet")');
    if (quiet && Math.random() < 0.2) await quiet.click();
    else {
      // Sometimes talk to someone else: pick them at the top, and the cards change to suit them.
      const others = await page.$$('.panel .people-cards .person-card:not(.selected)');
      if (others.length && Math.random() < 0.3) {
        await others[0].click();
        await once(`talk-to-${dayCount}`);
        continue;
      }
      const choice = cards[Math.floor(Math.random() * cards.length)];
      log.push(`[${title}] ${(await text(choice)).slice(0, 160)}`);
      picked++;
      await choice.click();
    }
    continue;
  }
  const big = await page.$('.panel button.big');
  if (big) {
    // Who's at a table or in a group, before joining them.
    if (await page.$('.panel .people-cards') && !(await page.$('.transcript'))) await once(`who-${title.replace(/\W+/g, '-')}-${dayCount}`);
    else if (title === 'Lunch' || title === 'Before school') {
      await once(`end-${title.replace(/\W+/g, '-')}`);
      const t = await page.$('.transcript');
      if (t) {
        const all = (await t.innerText()).trim();
        said += all.split('\n').filter((l) => l.startsWith('You')).length;
        log.push(`TRANSCRIPT ${title}:\n${all}`);
      }
    }
    await big.click();
    continue;
  }
  const small = await page.$('.panel .small-btn');
  if (small) await small.click();
}
await once('99-last');
console.log(log.join('\n'));
console.log(`\nsteps ${steps}, days ${dayCount}, thread choices ${threadLines}, listened ${listened}, cards picked ${picked}, your lines in school transcripts ${said}`);
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no errors');
await browser.close();
