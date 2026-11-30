// Builds public/'s images and download from the extension and its demo kit:
//   img/s1..s7.webp  the demo sunset's seven strips, in picture order (from ../demo, made by demo/make.mjs)
//   img/before.webp, after.webp, hover.webp  real x.com captures (../store/raw)
//   icon-32.png, photo-preview-for-x.zip, og.jpg
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, execSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUB = path.join(HERE, 'public');
const DEMO = path.join(HERE, '..', 'demo');
const RAW = path.join(HERE, '..', 'store', 'raw');
const webp = (src, out, extra = []) => execFileSync('cwebp', ['-quiet', '-q', '84', ...extra, src, '-o', path.join(PUB, 'img', out)]);

// the demo kit's files attach scrambled: file k holds strip SCRAMBLE[k]
const SCRAMBLE = [4, 1, 6, 3, 7, 2, 5];
SCRAMBLE.forEach((strip, k) => webp(path.join(DEMO, 'strips', `${k + 1}.png`), `s${strip}.webp`));
webp(path.join(RAW, 'xview.png'), 'before.webp', ['-crop', '0', '0', '1120', '1066']);
webp(path.join(RAW, 'sorted.png'), 'after.webp');
webp(path.join(RAW, 'hover.png'), 'hover.webp', ['-crop', '100', '286', '760', '840']); // just the row, the hovered photo's buttons in it
fs.copyFileSync(path.join(HERE, '..', 'icons', '32.png'), path.join(PUB, 'icon-32.png'));
fs.copyFileSync(path.join(HERE, '..', 'src', 'carousel.js'), path.join(PUB, 'carousel.js'));
const manifest = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'manifest.json'), 'utf8'));
fs.copyFileSync(path.join(HERE, '..', `photo-preview-for-x-${manifest.version}.zip`), path.join(PUB, 'photo-preview-for-x.zip'));

// og.jpg: the headline beside the sorted sunset in X's row
const { chromium } = await import(pathToFileURL(path.join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'playwright/index.mjs')).href);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const strips = Array.from({ length: 7 }, (_, k) => `<div class="c"><img src="${pathToFileURL(path.join(PUB, 'img', `s${k + 1}.webp`)).href}"></div>`).join('');
const og = path.join(HERE, '.og.html');
fs.writeFileSync(og, `<!doctype html><style>
  body{margin:0;width:1200px;height:630px;background:#000;color:#e7e9ea;display:flex;align-items:center;gap:64px;padding:0 80px;box-sizing:border-box;font-family:-apple-system,"Helvetica Neue",Arial,sans-serif;-webkit-font-smoothing:antialiased}
  .t{flex:1}h1{margin:0;font-size:64px;line-height:1.04;letter-spacing:-.045em;font-weight:700;text-wrap:balance}p{margin:24px 0 0;font-size:26px;line-height:1.35;color:#a3a9ae}
  .row{display:flex;gap:4px;height:520px}.c{aspect-ratio:214/2046;height:100%;border:1px solid #2f3336;border-radius:8px;overflow:hidden;box-sizing:border-box}.c img{width:100%;height:100%;object-fit:cover;display:block}
</style><div class="t"><h1>See the post before you post</h1><p>Photo Preview for X, a free Chrome extension</p></div><div class="row">${strips}</div>`);
await page.goto(pathToFileURL(og).href);
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(PUB, 'og.jpg'), type: 'jpeg', quality: 88 });
fs.rmSync(og);
await browser.close();
console.log('built', fs.readdirSync(path.join(PUB, 'img')).join(' '));
