// 아이콘 8종을 Remotion으로 렌더링해 ../icons/ 에 APNG(움직이는 아이콘)와 PNG(정지 이미지)로 저장한다.
// 사용: node render-icons.js   (Chrome이 없으면 Remotion이 헤드리스 Chrome을 내려받는다)
const path = require("path"), fs = require("fs");
const { bundle } = require("@remotion/bundler");
const { renderFrames, selectComposition, openBrowser, ensureBrowser } = require("@remotion/renderer");

const OUT = path.join(__dirname, "..", "icons");
const TMP = path.join(__dirname, ".frames");
const STILL_FRAME = 30;   // 렌더한 프레임 번호(원본 60프레임째)   // 정지 이미지(움직임 줄이기 설정, favicon)에 쓸 프레임

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const exe = process.env.REMOTION_BROWSER || undefined;
  if (!exe) await ensureBrowser();
  const serveUrl = await bundle({ entryPoint: path.join(__dirname, "src", "index.jsx") });
  const browser = await openBrowser("chrome", { browserExecutable: exe, chromiumOptions: { gl: "swangle" } });
  const ids = (process.argv[2] ? process.argv[2].split(",") : ["logo", "early", "viral", "long", "home", "movie", "compare", "factors"]);
  for (const id of ids) {
    const composition = await selectComposition({ serveUrl, id, puppeteerInstance: browser });
    const dir = path.join(TMP, id); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    await renderFrames({ composition, serveUrl, outputDir: dir, imageFormat: "png", scale: 0.5, everyNthFrame: 2, puppeteerInstance: browser, onStart: () => {}, onFrameUpdate: () => {}, concurrency: 2 });
    const files = fs.readdirSync(dir).filter(f => f.endsWith(".png")).sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/)));
    files.forEach((f, i) => fs.renameSync(path.join(dir, f), path.join(dir, `f${String(i).padStart(3, "0")}.png`)));
    fs.writeFileSync(path.join(OUT, `${id}.apng`), require("./apng")(files.map((_, i) => fs.readFileSync(path.join(dir, `f${String(i).padStart(3, "0")}.png`))), 15));
    fs.copyFileSync(path.join(dir, `f${String(STILL_FRAME).padStart(3, "0")}.png`), path.join(OUT, `${id}.png`));
    console.log("완료:", id, files.length + "프레임");
  }
  await browser.close({ silent: true });
  fs.rmSync(TMP, { recursive: true, force: true });
})().catch(e => { console.error(e); process.exit(1); });
