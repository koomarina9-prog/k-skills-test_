// GitHub Pages용 정적 버전 만들기: node build-static.js  (먼저 node server.js 로 서버를 켜 두세요)
// 서버가 주던 API 응답(영화 데이터, 7일 박스오피스, 포스터, 예고편)을 파일로 저장해 site/ 에 담는다.
// API 키는 어디에도 저장하지 않는다 (포스터·예고편은 공개 주소와 영상 ID만 담긴다).
const fs = require("fs"), path = require("path");
const BASE = process.env.BASE || "http://localhost:3000", OUT = path.join(__dirname, "site");
const get = async p => { const r = await fetch(BASE + p); if (!r.ok) throw new Error(p + " " + r.status); return r.json(); };
const put = (f, d) => { fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true }); fs.writeFileSync(path.join(OUT, f), typeof d === "string" || Buffer.isBuffer(d) ? d : JSON.stringify(d)); };
(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  const data = await get("/api/data"), bo = await get("/api/boxoffice");
  put("api/data.json", data); put("api/boxoffice.json", { ...bo, builtAt: new Date().toISOString() });
  const list = new Map();
  Object.values(data.movies).forEach(m => list.set(m.cd, { cd: m.cd, nm: m.nm, open: m.open }));
  data.latest.top10.forEach(t => list.set(t.cd, list.get(t.cd) || { cd: t.cd, nm: t.nm, open: t.open }));
  const items = [...list.values()], posters = {}, trailers = {};
  for (let i = 0; i < items.length; i += 5) {
    await Promise.all(items.slice(i, i + 5).map(async m => {
      const y = (m.open || "").replace(/\D/g, "").slice(0, 4), q = new URLSearchParams({ cd: m.cd, title: m.nm, year: y });
      try { const p = await get("/api/poster?" + q); posters[m.cd] = { poster: p.poster || null }; } catch (e) {}
      try { const t = await get("/api/trailer?" + q); if (!t.error) trailers[m.cd] = { key: t.key || null, lang: t.lang || null }; } catch (e) {}
    }));
    process.stdout.write(`\r${Math.min(i + 5, items.length)}/${items.length}`);
  }
  put("api/posters.json", posters); put("api/trailers.json", trailers);
  console.log(`\n포스터 ${Object.values(posters).filter(p => p.poster).length}, 예고편 ${Object.values(trailers).filter(t => t.key).length} / ${items.length}편`);

  // 페이지: 서버 주소(/api, /icons)를 정적 파일 경로로 바꾼다
  let h = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
  const sub = (a, b) => { if (!h.includes(a)) throw new Error("못 찾음: " + a.slice(0, 40)); h = h.split(a).join(b); };
  sub('href="/icons/', 'href="icons/'); sub('src="/icons/', 'src="icons/'); sub('src="/vendor/', 'src="vendor/'); sub('"/icons/logo.png"', '"icons/logo.png"');
  sub('fetch("/api/data")', 'fetch("api/data.json")');
  sub('fetch("/api/boxoffice")', 'fetch("api/boxoffice.json")');
  sub('posterCache[m.cd] = fetch(`/api/poster?cd=${m.cd}&title=${encodeURIComponent(m.nm)}&year=${(m.open || "").slice(0, 4)}`).then(r => r.json()).catch(() => ({}));',
      'posterCache[m.cd] = (window.__P = window.__P || fetch("api/posters.json").then(r => r.json()).catch(() => ({}))).then(P => P[m.cd] || {});');
  sub('fetch(`/api/trailer?cd=${m.cd}&title=${encodeURIComponent(m.nm)}&year=${(m.open || "").replace(/\\D/g, "").slice(0, 4)}`).then(r => r.json())',
      '(window.__T = window.__T || fetch("api/trailers.json").then(r => r.json()).catch(() => ({}))).then(T => T[m.cd] || { key: null })');
  sub('KOBIS는 전날 집계까지만 제공해요.', 'KOBIS는 전날 집계까지만 제공해요. 이 배포본은 ${boFull(BO.dates[BO.dates.length - 1])}까지의 데이터를 미리 저장한 것이라 날짜가 자동으로 바뀌지 않아요.');
  if (/["'`]\/(api|icons|vendor)\//.test(h)) throw new Error("서버 경로가 남아 있어요");
  put("index.html", h);
  fs.cpSync(path.join(__dirname, "icons"), path.join(OUT, "icons"), { recursive: true });
  put("vendor/echarts.min.js", fs.readFileSync(path.join(__dirname, "node_modules/echarts/dist/echarts.min.js")));
  console.log("site/ 완성");
})().catch(e => { console.error(e.message); process.exit(1); });
