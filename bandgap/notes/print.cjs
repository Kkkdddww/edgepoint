// node print.cjs <in.html> <out.pdf> [preview_dir]  — HTML → 16:9 PDF (+ page PNGs)
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const [html, pdf, previews] = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
  await page.goto('file://' + path.resolve(html));
  await page.waitForFunction(() => window.__mathDone === true, null, { timeout: 20000 });
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(() => [...document.querySelectorAll('.page')]
    .map((p, i) => (p.scrollHeight > p.clientHeight + 1 ? i + 1 : 0)).filter(Boolean));
  if (overflow.length) console.warn('WARN overflowing pages:', overflow.join(', '));
  await page.pdf({ path: pdf, width: '1280px', height: '720px', printBackground: true });
  if (previews) {
    const pages = await page.$$('.page');
    for (let i = 0; i < pages.length; i++)
      await pages[i].screenshot({ path: path.join(previews, `p${String(i + 1).padStart(2, '0')}.png`) });
  }
  await browser.close();
})();
