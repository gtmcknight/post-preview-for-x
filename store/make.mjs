// Store images for Photo Preview for X, from real x.com captures in raw/ (taken with the extension running on the
// demo strips in ../demo). Writes 1-4.png (1280x800) and tile.png (440x280).
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const raw = (f) => pathToFileURL(path.join(HERE, 'raw', f)).href;
const icon = pathToFileURL(path.join(HERE, '..', 'icons', '128.png')).href;
const whole = pathToFileURL(path.join(HERE, '..', 'demo', 'whole.png')).href;
const { chromium } = await import(pathToFileURL(path.join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'playwright/index.mjs')).href);

const base = `*{box-sizing:border-box}body{margin:0;background:#000;color:#e7e9ea;font-family:-apple-system,"SF Pro Display","Helvetica Neue",Arial,sans-serif;-webkit-font-smoothing:antialiased}
.s{width:1280px;height:800px;display:flex;align-items:center;gap:64px;padding:0 72px;overflow:hidden}
.t{flex:1}.t h1{font-size:50px;line-height:56px;font-weight:800;letter-spacing:-1px;margin:0 0 20px;text-wrap:balance}.t p{font-size:24px;line-height:32px;color:#8b98a5;margin:0;text-wrap:pretty}
.shot{display:block;border-radius:16px;box-shadow:0 0 0 1px #2f3336}
.cap{font-size:18px;color:#8b98a5;margin:0 0 12px;text-align:center}`;
const D = 440; // both captures are the same 600 css px of x.com, so both show at the same width
const shots = [
  // 1. before and after
  `<div class="s" style="flex-direction:column;justify-content:center;gap:28px;padding:0 48px">
     <h1 style="font-size:46px;line-height:52px;font-weight:800;letter-spacing:-1px;margin:0;text-align:center">See the real post before you send it</h1>
     <div style="display:flex;gap:56px;align-items:flex-start">
       <div><p class="cap">The post box today</p><div style="height:${Math.round((D * 1066) / 1120)}px;width:${D}px;overflow:hidden;border-radius:16px;box-shadow:0 0 0 1px #2f3336"><img src="${raw('xview.png')}" style="width:100%;display:block"></div></div>
       <div><p class="cap">With Photo Preview</p><img class="shot" src="${raw('sorted.png')}" style="width:${D}px"></div>
     </div></div>`,
  `<div class="s"><div class="t"><h1>Drag photos into any order</h1><p>The post box can't reorder photos. Drag them, or use Shift and the arrow keys.</p></div><img class="shot" src="${raw('scrambled.png')}" style="height:720px"></div>`,
  `<div class="s"><div class="t"><h1>Every photo at its real shape and size</h1><p>Laid out by the same rule the X website uses: tall photos, wide ones, and the row that peeks at the next.</p></div><img class="shot" src="${raw('sorted.png')}" style="height:720px"></div>`,
  `<div class="s"><div class="t"><h1>Edit or remove right on the photo</h1><p>Hover a photo for the same Edit and remove the post box gives you. No permissions, nothing sent anywhere.</p></div><img class="shot" src="${raw('hover.png')}" style="height:720px"></div>`,
];
const tile = `<div style="width:440px;height:280px;display:flex;align-items:center;gap:18px;padding:0 24px;overflow:hidden">
  <div style="flex:1"><img src="${icon}" style="width:56px;height:56px;display:block;margin-bottom:14px"><div style="font-size:27px;line-height:30px;font-weight:800;letter-spacing:-.5px;text-wrap:balance">Photo Preview for X</div><div style="font-size:15px;line-height:20px;color:#8b98a5;margin-top:8px;text-wrap:balance">See it, reorder it, post it.</div></div>
  <div style="display:flex;gap:3px;height:236px">${Array.from({ length: 7 }, (_, k) => `<div style="width:24.7px;height:100%;border:1px solid #2f3336;border-radius:5px;background:url(${whole}) ${(-k * 24.7).toFixed(1)}px 0/172.9px 236px"></div>`).join('')}</div></div>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
for (const [k, body] of shots.entries()) {
  const f = path.join(HERE, 'tmp.html');
  fs.writeFileSync(f, `<!doctype html><style>${base}</style>${body}`);
  await page.goto(pathToFileURL(f).href);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(HERE, `${k + 1}.png`), clip: { x: 0, y: 0, width: 1280, height: 800 } });
}
await page.setViewportSize({ width: 440, height: 280 });
fs.writeFileSync(path.join(HERE, 'tmp.html'), `<!doctype html><style>${base}</style>${tile}`);
await page.goto(pathToFileURL(path.join(HERE, 'tmp.html')).href);
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(HERE, 'tile.png'), clip: { x: 0, y: 0, width: 440, height: 280 } });
fs.rmSync(path.join(HERE, 'tmp.html'));
await browser.close();
console.log('wrote 1-4.png and tile.png');
