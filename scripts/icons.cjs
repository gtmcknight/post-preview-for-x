// Renders the toolbar icons: a row of three tall photo cards, white on X's near-black circle.
const path = require('path');
const { chromium } = require(process.env.PW || 'playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--mute-audio'] });
  const page = await browser.newPage();
  for (const size of [16, 32, 48, 128]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<html><body style="margin:0;background:transparent">
      <svg width="${size}" height="${size}" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="#0f1419"/>
      <g fill="#fff"><rect x="5.2" y="6" width="3.6" height="12" rx="1.1"/><rect x="10.2" y="6" width="3.6" height="12" rx="1.1"/>
      <rect x="15.2" y="6" width="3.6" height="12" rx="1.1" opacity=".5"/></g></svg></body></html>`);
    await page.screenshot({ path: path.join(__dirname, '..', 'icons', `${size}.png`), omitBackground: true });
  }
  await browser.close();
})();
