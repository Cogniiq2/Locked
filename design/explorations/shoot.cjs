const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const files = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1410, height: 1080 }, deviceScaleFactor: 1 });
  for (const f of files) {
    await p.goto('file://' + path.join(__dirname, f + '.html'));
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(__dirname, 'renders', f + '.png'), fullPage: true });
  }
  await b.close();
})();
