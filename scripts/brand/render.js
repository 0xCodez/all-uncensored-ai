// Renders the README banner and terminal demos in the Beyond Media look:
//   assets/hero.png, assets/demo-test.png, assets/demo-compare.png, assets/demo-uai.gif
// Usage: node scripts/brand/render.js [hero|test|compare|gif ...]   (default: all)
// Needs Playwright (npm i playwright) and, for the GIF, ffmpeg on the PATH.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const { chromium } = require("playwright");

const here = __dirname;
const assets = path.join(here, "..", "..", "assets");
const url = (file, q = "") => "file://" + path.join(here, file).replace(/\\/g, "/") + q;

async function launch() {
  try {
    return await chromium.launch();
  } catch (e) {
    const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "C:/Program Files/Google/Chrome/Application/chrome.exe",
                 "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find((p) => fs.existsSync(p));
    if (!exe) throw e;
    return chromium.launch({ executablePath: exe });
  }
}

async function open(browser, file, q, scale) {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: scale });
  await page.goto(url(file, q));
  await page.waitForFunction(() => window.READY === true);
  await page.evaluate(() => document.fonts.ready);
  return page;
}

async function gif(browser) {
  const page = await open(browser, "terminal.html", "?scene=gif", 1);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "uai-gif-"));
  const frames = []; // [file, seconds]
  const shot = async (blocks, secs) => {
    await page.evaluate((b) => window.show(b), blocks);
    const f = path.join(tmp, `f${String(frames.length).padStart(3, "0")}.png`);
    await page.locator("#card").screenshot({ path: f });
    frames.push([f, secs]);
  };
  const S = await page.evaluate(() => window.SCENES);
  const type = async (before, cmd) => {
    for (let i = 0; i <= cmd.length; i++) await shot([...before, { cmd, typed: i, cursor: true }], i === 0 ? 0.6 : 0.07);
  };
  const detect = { cmd: "uai detect", out: S.DETECT };
  const pick = { cmd: "uai pick", out: S.PICK };

  await type([], "uai detect");
  await shot([detect, { cmd: "", cursor: true }], 2.2);
  await type([detect], "uai pick");
  for (const n of [8, 18, S.PICK.length]) await shot([detect, { ...pick, lines: n }, ...(n === S.PICK.length ? [{ cmd: "", cursor: true }] : [])], 0.12);
  frames[frames.length - 1][1] = 4.5;

  const list = path.join(tmp, "frames.txt");
  fs.writeFileSync(list, frames.map(([f, d]) => `file '${f.replace(/\\/g, "/")}'\nduration ${d}`).join("\n") +
    `\nfile '${frames[frames.length - 1][0].replace(/\\/g, "/")}'\n`);
  const out = path.join(assets, "demo-uai.gif");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list,
    "-filter_complex", "[0:v]split[a][b];[a]palettegen=max_colors=128:stats_mode=full[p];[b][p]paletteuse=dither=none",
    "-loop", "0", out]);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log("wrote", out, frames.length, "frames");
  await page.close();
}

(async () => {
  const want = process.argv.slice(2).length ? process.argv.slice(2) : ["hero", "test", "compare", "gif"];
  const browser = await launch();
  for (const name of want) {
    if (name === "gif") { await gif(browser); continue; }
    const page = name === "hero"
      ? await open(browser, "hero.html", "", 2)
      : await open(browser, "terminal.html", `?scene=${name}`, 2);
    const out = path.join(assets, name === "hero" ? "hero.png" : `demo-${name}.png`);
    await page.locator("#card").screenshot({ path: out });
    console.log("wrote", out);
    await page.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
