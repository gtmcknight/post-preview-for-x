// The demo picture for Photo Preview for X: one sunset scene cut into 7 tall strips (214x2046, the size that fills
// X's tallest row without a swipe). The files are named so they attach out of order; dragging them into order in
// the post box puts the picture back together.
//   node demo/make.mjs   writes whole.png, strips/1.png..7.png (scrambled) and order.txt next to this file
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const N = 7, SW = 214, H = 2046, W = N * SW;
const SCRAMBLE = [4, 1, 6, 3, 7, 2, 5]; // file k+1 holds strip SCRAMBLE[k]
const { chromium } = await import(pathToFileURL(path.join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'playwright/index.mjs')).href);

// a ridge line across the whole width: smooth sums of sines, then a closed shape down to y0
const ridge = (seed, base, amp, y0) => {
  let d = `M0 ${y0} `;
  for (let x = 0; x <= W; x += 6) {
    const y = base + amp * (0.55 * Math.sin(x / 210 + seed) + 0.3 * Math.sin(x / 97 + seed * 2.1) + 0.15 * Math.sin(x / 41 + seed * 3.7));
    d += `L${x} ${y.toFixed(1)} `;
  }
  return d + `L${W} ${y0} Z`;
};
const stars = Array.from({ length: 90 }, (_, k) => {
  const x = (k * 733) % W, y = (k * 397) % 620, r = 1.6 + ((k * 13) % 5) * 0.55;
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="${(0.35 + ((k * 7) % 6) / 10).toFixed(2)}"/>`;
}).join('');
const HZ = 1300; // the lake's edge
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#0a1633"/><stop offset=".38" stop-color="#3a2a6e"/><stop offset=".62" stop-color="#c2456b"/><stop offset=".78" stop-color="#ff8a4c"/><stop offset="1" stop-color="#ffcf7a"/>
  </linearGradient>
  <radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe6a8" stop-opacity=".95"/><stop offset=".35" stop-color="#ffb35c" stop-opacity=".55"/><stop offset="1" stop-color="#ff8a4c" stop-opacity="0"/></radialGradient>
  <linearGradient id="lake" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9a5a"/><stop offset=".25" stop-color="#9c3f6e"/><stop offset="1" stop-color="#140f2e"/></linearGradient>
  <clipPath id="above"><rect x="0" y="0" width="${W}" height="${HZ}"/></clipPath>
</defs>
<rect width="${W}" height="${HZ}" fill="url(#sky)"/>
${stars}
<path d="M${W * 0.08} 210 L${W * 0.9} 470" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".9"/>
<circle cx="${W * 0.9}" cy="470" r="13" fill="#fff"/>
<g clip-path="url(#above)">
  <circle cx="${W * 0.52}" cy="${HZ - 440}" r="620" fill="url(#glow)"/>
  <circle cx="${W * 0.52}" cy="${HZ - 440}" r="270" fill="#ffd98a"/>
  <path d="${ridge(0.4, 980, 150, HZ)}" fill="#7a3f78" opacity=".9"/>
  <path d="${ridge(2.2, 1110, 120, HZ)}" fill="#4b2a62"/>
  <path d="${ridge(4.1, 1220, 70, HZ)}" fill="#231a3f"/>
</g>
<rect y="${HZ}" width="${W}" height="${H - HZ}" fill="url(#lake)"/>
<g transform="translate(0 ${2 * HZ}) scale(1 -1)" opacity=".38">
  <path d="${ridge(4.1, 1220, 70, HZ)}" fill="#231a3f"/>
</g>
${Array.from({ length: 9 }, (_, k) => { const w = 520 - k * 52, y = HZ + 40 + k * 46; return `<rect x="${W * 0.52 - w / 2}" y="${y}" width="${w}" height="10" rx="5" fill="#ffd98a" opacity="${(0.9 - k * 0.08).toFixed(2)}"/>`; }).join('')}
<g fill="none" stroke="#1d1433" stroke-width="7" stroke-linecap="round">
  <path d="M${W * 0.22} 760 q22 -20 44 0 q22 -20 44 0"/><path d="M${W * 0.3} 700 q16 -15 32 0 q16 -15 32 0"/><path d="M${W * 0.72} 820 q18 -17 36 0 q18 -17 36 0"/>
</g>
</svg>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.setContent(`<html><body style="margin:0">${svg}</body></html>`);
fs.mkdirSync(path.join(HERE, 'strips'), { recursive: true });
await page.screenshot({ path: path.join(HERE, 'whole.png'), clip: { x: 0, y: 0, width: W, height: H } });
for (let k = 0; k < N; k++) {
  const strip = SCRAMBLE[k] - 1;
  await page.screenshot({ path: path.join(HERE, 'strips', `${k + 1}.png`), clip: { x: strip * SW, y: 0, width: SW, height: H } });
}
await browser.close();
fs.writeFileSync(path.join(HERE, 'order.txt'), `Attach strips/1.png to 7.png together; they land in this order of the picture: ${SCRAMBLE.join(' ')}.\nDrag them so the picture reads 1 to 7, left to right: file ${SCRAMBLE.map((s, k) => [s, k + 1]).sort((a, b) => a[0] - b[0]).map(([, f]) => f).join(', ')}.\n`);
console.log('wrote', HERE);
