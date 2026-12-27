// node mockups/osc-flagship/render.cjs a b c   (dev only: renders the three directions to PNG)
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch(); for (const v of process.argv.slice(2)) { const p = await b.newPage({ viewport: { width: 1600, height: 872 }, deviceScaleFactor: 2 });
  p.on('pageerror', (e) => console.log(v, e.message)); await p.goto('file://' + path.join(__dirname, 'mock.html') + '?v=' + v); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  await p.locator('.synth').screenshot({ path: path.join(__dirname, ({ a: "1-graphite", b: "2-blackout", c: "3-faceplate" })[v] + ".png") });
  console.log(v, JSON.stringify(await p.evaluate(() => { const s = document.querySelector('.synth').getBoundingClientRect(), o = []; for (const e of document.querySelectorAll('.m,.row,.bar>div,.kb,.keys,header,.menu,.kv,.kl')) if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) o.push([e.className, e.textContent.slice(0, 30), e.scrollWidth, e.clientWidth]); return { size: [s.width, s.height], overflow: o }; }))); await p.close(); } await b.close(); })();
