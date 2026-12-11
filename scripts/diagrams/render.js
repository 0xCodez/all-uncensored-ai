// Renders the README diagrams to assets/diagram-<name>-<theme>.png at 2x.
// Usage: node scripts/diagrams/render.js [name ...]   (default: every diagram)
const path = require("path");
const { chromium } = require("playwright");

const here = __dirname;
const outDir = path.join(here, "..", "..", "assets");
const diagrams = { flow: "flow.html", "4k-trap": "context.html" };

(async () => {
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(diagrams);
  let browser;
  try {
    browser = await chromium.launch();
  } catch (e) {
    // Fall back to an installed Chrome when Playwright's own Chromium is missing.
    const fs = require("fs");
    const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "C:/Program Files/Google/Chrome/Application/chrome.exe",
                 "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((p) => fs.existsSync(p));
    if (!exe) throw e;
    browser = await chromium.launch({ executablePath: exe });
  }
  const page = await browser.newPage({ viewport: { width: 1000, height: 800 }, deviceScaleFactor: 2 });
  for (const name of names) {
    for (const theme of ["dark", "light"]) {
      await page.goto(`file://${path.join(here, diagrams[name])}?theme=${theme}`);
      await page.evaluate(() => document.fonts.ready);
      const ok = await page.evaluate(() => document.fonts.check('600 20px "Plus Jakarta Sans"'));
      if (!ok) throw new Error("Plus Jakarta Sans did not load");
      const file = path.join(outDir, `diagram-${name}-${theme}.png`);
      await page.locator(".canvas").screenshot({ path: file });
      console.log("wrote", file);
    }
  }
  await browser.close();
})();
