// 무료 의존성 없는 서버: index.html + /api/data + /api/poster
// API 키는 .env 에서만 읽고, 브라우저로는 내보내지 않는다.
const http = require("http"), fs = require("fs"), path = require("path");
const env = require("./env");
const boxoffice = require("./boxoffice");
const PORT = +env.PORT || 3000;
const DATA = path.join(__dirname, "data", "movies.json");
const POSTERS = path.join(__dirname, "data", "posters.json");
const TMDB = env.TMDB_API_KEY;

if (!fs.existsSync(DATA)) {
  if (!fs.existsSync(path.join(__dirname, "data", "raw.json"))) { console.error("데이터가 없어요. 먼저 `node collect.js` 를 실행하세요."); process.exit(1); }
  require("./analyze")();
}
const posters = fs.existsSync(POSTERS) ? JSON.parse(fs.readFileSync(POSTERS, "utf8")) : {};
const savePosters = () => fs.writeFile(POSTERS, JSON.stringify(posters), () => {});
let dataCache = null, dataTime = 0;
const readData = () => { const t = fs.statSync(DATA).mtimeMs; if (t !== dataTime) { dataCache = fs.readFileSync(DATA); dataTime = t; } return dataCache; };

async function findPoster(title, year) {
  if (!TMDB) return { poster: null, backdrop: null };
  const q = async y => {
    const u = new URL("https://api.themoviedb.org/3/search/movie");
    u.search = new URLSearchParams({ api_key: TMDB, query: title, language: "ko-KR", ...(y ? { year: y } : {}) });
    const r = await fetch(u); if (!r.ok) throw new Error("TMDB " + r.status);
    return (await r.json()).results || [];
  };
  let res = await q(year);
  if (!res.length && year) res = await q(+year - 1);
  if (!res.length) res = await q(null);
  const hit = res.find(x => x.poster_path) || null;
  return hit ? { poster: "https://image.tmdb.org/t/p/w342" + hit.poster_path, backdrop: hit.backdrop_path ? "https://image.tmdb.org/t/p/w1280" + hit.backdrop_path : null, overview: hit.overview || null }
             : { poster: null, backdrop: null };
}

const send = (res, code, type, body, extra = {}) => { res.writeHead(code, { "Content-Type": type, "X-Content-Type-Options": "nosniff", ...extra }); res.end(body); };

http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://localhost");
  try {
    if (u.pathname === "/" || u.pathname === "/index.html") return send(res, 200, "text/html; charset=utf-8", fs.readFileSync(path.join(__dirname, "index.html")));
    const ic = u.pathname.match(/^\/icons\/([a-z]+)\.(apng|png)$/);   // 허용한 이름과 확장자만 내보낸다
    if (ic) { const f = path.join(__dirname, "icons", ic[1] + "." + ic[2]); if (fs.existsSync(f)) return send(res, 200, "image/" + (ic[2] === "apng" ? "apng" : "png"), fs.readFileSync(f), { "Cache-Control": "public, max-age=86400" }); }
    if (u.pathname === "/vendor/echarts.min.js") return send(res, 200, "application/javascript; charset=utf-8", fs.readFileSync(path.join(__dirname, "node_modules", "echarts", "dist", "echarts.min.js")), { "Cache-Control": "public, max-age=86400" });
    if (u.pathname === "/api/data") return send(res, 200, "application/json; charset=utf-8", readData(), { "Cache-Control": "no-cache" });
    if (u.pathname === "/api/boxoffice") {
      try { return send(res, 200, "application/json; charset=utf-8", JSON.stringify(await boxoffice.load()), { "Cache-Control": "no-cache" }); }
      catch (e) { console.error(e.message); return send(res, 502, "application/json; charset=utf-8", JSON.stringify({ error: "박스오피스 데이터를 가져오지 못했어요." })); }
    }
    if (u.pathname === "/api/trailer") {
      const cd = (u.searchParams.get("cd") || "").replace(/\D/g, ""), title = (u.searchParams.get("title") || "").slice(0, 100), year = (u.searchParams.get("year") || "").replace(/\D/g, "").slice(0, 4);
      if (!cd || !title) return send(res, 400, "application/json", "{}");
      try { return send(res, 200, "application/json; charset=utf-8", JSON.stringify(await boxoffice.findTrailer(cd, title, year)), { "Cache-Control": "public, max-age=3600" }); }
      catch (e) { console.error(e.message); return send(res, 200, "application/json; charset=utf-8", JSON.stringify({ key: null, error: true })); }
    }
    if (u.pathname === "/api/poster") {
      const cd = (u.searchParams.get("cd") || "").replace(/\D/g, ""), title = (u.searchParams.get("title") || "").slice(0, 100), year = (u.searchParams.get("year") || "").slice(0, 4);
      if (!cd || !title) return send(res, 400, "application/json", "{}");
      if (!(cd in posters)) { try { posters[cd] = await findPoster(title, year); savePosters(); } catch (e) { return send(res, 200, "application/json", JSON.stringify({ poster: null, backdrop: null, error: true })); } }
      return send(res, 200, "application/json; charset=utf-8", JSON.stringify(posters[cd]), { "Cache-Control": "public, max-age=86400" });
    }
    send(res, 404, "text/plain; charset=utf-8", "Not found");
  } catch (e) { console.error(e); send(res, 500, "text/plain", "Server error"); }
}).listen(PORT, "127.0.0.1", () => console.log(`영화 흥행 연구소: http://localhost:${PORT}`));
