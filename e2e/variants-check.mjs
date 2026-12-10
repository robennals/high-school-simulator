// Check the title screen's variant picker: it shows each variant, switches, and remembers the choice.
//   node e2e/variants-check.mjs <url> <screenshot-dir>
import { chromium } from 'playwright';
const [url, out] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(url);
await page.waitForSelector('.title-screen .variant-pick');
await page.screenshot({ path: `${out}/title-fog.png` });
await page.click('.variant-pick .chip:not(.on)');
await page.waitForSelector('.variant-pick .chip.on:has-text("Dice")');
await page.screenshot({ path: `${out}/title-dice.png` });
await page.reload();
await page.waitForSelector('.variant-pick .chip.on');
console.log('after reload, chosen:', await page.textContent('.variant-pick .chip.on'));
console.log(errors.length ? errors.join('\n') : 'no errors');
await browser.close();
