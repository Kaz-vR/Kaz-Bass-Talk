// DEV ONLY: the pictures of the website's "How To Ruin-1" steps, one per tab: flat, straight-on shots of the real synth, 2880 px wide,
// the page with its wooden sides, a note held so every display is alive. Each page from the ▸ Demo sound named after it
// (owner's call, 17 Dec: OSC, LFO + FX, RUIN), the presets page with Low Haze Drone picked.
//   node tools/site-feature-shots.mjs     (builds the synth, serves it, writes website/assets/steps/<page>.jpg)
import { spawn, execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT ?? 'playwright');
const PORT = 4181, OUT = 'website/assets/steps';
const exe = process.env.CHROMIUM ?? (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
const PAGES = [['osc', 'OSC', '▸ Demo', 'OSC'], ['lfo', 'LFO', '▸ Demo', 'LFO + FX'], ['ruin', 'RUIN', '▸ Demo', 'RUIN'], ['fx', 'FX', '▸ Demo', 'LFO + FX'], ['presets', 'PRESETS', 'Long Basses', 'Low Haze Drone']];

mkdirSync(OUT, { recursive: true });
if (!process.env.NOBUILD) execSync('npx vite build', { stdio: 'inherit' });
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' });
try {
  for (let i = 0; i < 50; i++) {
    try { await fetch(`http://localhost:${PORT}/`); break; } catch { await new Promise((r) => setTimeout(r, 200)); }
  }
  const b = await chromium.launch(exe ? { executablePath: exe } : {});
  const p = await b.newPage({ viewport: { width: 1800, height: 1000 }, deviceScaleFactor: 1.6 });
  await p.goto(`http://localhost:${PORT}/`);
  await p.click('#start button').catch(() => {});
  await p.waitForTimeout(700);
  for (const [key, tab, shelf, sound] of PAGES) {
    await p.keyboard.up('a');
    await p.locator('.v2-top-right').getByText('PRESETS', { exact: true }).click();
    await p.waitForTimeout(400);
    await p.locator('.pp-shelf', { hasText: shelf }).first().click();
    await p.waitForTimeout(300);
    const item = p.locator('.pp-presets .pp-row').getByText(sound, { exact: true }).first();
    await item.scrollIntoViewIfNeeded();
    await item.click();
    await p.waitForTimeout(300);
    await p.locator('.v2-top-right').getByText(tab, { exact: true }).click();
    await p.waitForTimeout(400);
    await p.keyboard.down('a');
    await p.waitForTimeout(1500);
    const l = await p.locator('.wood-l').boundingBox(), r = await p.locator('.wood-r').boundingBox();
    // (the synth fills the window, its right cheek a few px past the edge: the shot stops at the window)
    const vw = p.viewportSize().width, right = Math.min(r.x + r.width, vw);
    const clip = { x: Math.floor(l.x), y: Math.floor(l.y), width: Math.floor(right - l.x), height: Math.ceil(l.height) };
    await p.screenshot({ path: `${OUT}/${key}.jpg`, clip, type: 'jpeg', quality: 88 });
    console.log(`wrote ${OUT}/${key}.jpg`, JSON.stringify({ W: clip.width, H: clip.height, woodL: [0, Math.round(l.width)], woodR: [Math.round(r.x - l.x), Math.round(right - r.x)] }));
  }
  await p.keyboard.up('a');
  await b.close();
} finally {
  server.kill();
}
