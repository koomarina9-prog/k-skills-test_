// 최근 7일 박스오피스: KOBIS 일별 TOP10 + TMDB 포스터(제목·개봉연도가 모두 일치할 때만).
// 키는 .env 에서만 읽고 브라우저로는 내보내지 않는다.
const fs = require("fs"), path = require("path");
const env = require("./env");
const KOBIS = env.KOBIS_API_KEY, TMDB = env.TMDB_API_KEY;
const POSTERS = path.join(__dirname, "data", "bo-posters.json");
const posters = fs.existsSync(POSTERS) ? JSON.parse(fs.readFileSync(POSTERS, "utf8")) : {};

const ymd = d => d.toISOString().slice(0, 10).replace(/-/g, "");
function lastSevenDates() {                       // 한국 날짜 기준 어제부터 7일 (KOBIS는 전날까지 제공)
  const kst = new Date(Date.now() + 9 * 3600e3), out = [];
  for (let i = 7; i >= 1; i--) { const d = new Date(kst); d.setUTCDate(d.getUTCDate() - i); out.push(ymd(d)); }
  return out;
}
async function kobisDay(t) {
  const r = await fetch(`http://www.kobis.or.kr/kobisopenapi/webservice/rest/boxoffice/searchDailyBoxOfficeList.json?key=${KOBIS}&targetDt=${t}`);
  const j = await r.json();
  if (j.faultInfo) throw new Error("KOBIS: " + j.faultInfo.message);
  return j.boxOfficeResult.dailyBoxOfficeList.map(m => ({
    rank: +m.rank, inten: +m.rankInten, isNew: m.rankOldAndNew === "NEW", cd: m.movieCd, title: m.movieNm, open: m.openDt || null,
    audi: +m.audiCnt, audiAcc: +m.audiAcc, sales: +m.salesAmt, salesAcc: +m.salesAcc }));
}
const norm = s => String(s || "").toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}]/gu, "");
async function findPoster(title, open) {
  const year = open ? open.slice(0, 4) : null;
  if (!TMDB || !year) return { poster: null, why: !year ? "개봉연도 없음" : "TMDB 키 없음" };
  const u = new URL("https://api.themoviedb.org/3/search/movie");
  u.search = new URLSearchParams({ api_key: TMDB, query: title, language: "ko-KR", include_adult: "false" });
  const r = await fetch(u); if (!r.ok) throw new Error("TMDB " + r.status);
  const results = (await r.json()).results || [];
  const hit = results.find(x => x.poster_path && (x.release_date || "").slice(0, 4) === year && (norm(x.title) === norm(title) || norm(x.original_title) === norm(title)));
  return hit ? { poster: "https://image.tmdb.org/t/p/w185" + hit.poster_path, matched: `${hit.title} (${year})` } : { poster: null, why: "제목·연도 불일치" };
}
async function attachPosters(days) {
  const all = new Map();
  Object.values(days).flat().forEach(m => all.set(m.cd, m));
  const todo = [...all.values()].filter(m => !(m.cd in posters));
  for (let i = 0; i < todo.length; i += 4)
    await Promise.all(todo.slice(i, i + 4).map(async m => { try { posters[m.cd] = await findPoster(m.title, m.open); } catch (e) { /* 일시 오류는 저장하지 않고 다음에 다시 시도 */ } }));
  if (todo.length) fs.writeFile(POSTERS, JSON.stringify(posters), () => {});
  Object.values(days).flat().forEach(m => { m.poster = (posters[m.cd] || {}).poster || null; });
}
let cache = null;
async function load() {
  if (!KOBIS) throw new Error("KOBIS_API_KEY 없음");
  if (cache && Date.now() - cache.at < 10 * 60e3) return cache.data;
  const dates = lastSevenDates(), days = {};
  await Promise.all(dates.map(async t => { days[t] = await kobisDay(t); }));
  await attachPosters(days);
  const data = { dates, days };
  cache = { at: Date.now(), data }; return data;
}

// 예고편: TMDB에서 제목·개봉연도가 모두 같은 영화를 찾고, 그 영화에 등록된 YouTube 예고편 영상만 쓴다.
const TRAILERS = path.join(__dirname, "data", "trailers.json");
const trailers = fs.existsSync(TRAILERS) ? JSON.parse(fs.readFileSync(TRAILERS, "utf8")) : {};
async function tmdb(p, params) {
  const u = new URL("https://api.themoviedb.org/3" + p);
  u.search = new URLSearchParams({ api_key: TMDB, ...params });
  const r = await fetch(u); if (!r.ok) throw new Error("TMDB " + r.status);
  return r.json();
}
async function findTrailer(cd, title, year) {
  if (cd in trailers) return trailers[cd];
  if (!TMDB || !year) return { key: null, why: !year ? "개봉연도 없음" : "TMDB 키 없음" };
  const hit = ((await tmdb("/search/movie", { query: title, language: "ko-KR", include_adult: "false" })).results || [])
    .find(x => (x.release_date || "").slice(0, 4) === year && (norm(x.title) === norm(title) || norm(x.original_title) === norm(title)));
  let out = { key: null, why: hit ? "등록된 예고편 없음" : "제목·연도 불일치" };
  if (hit) for (const language of ["ko-KR", "en-US"]) {
    const v = ((await tmdb(`/movie/${hit.id}/videos`, { language })).results || []).filter(x => x.site === "YouTube" && x.type === "Trailer" && /^[\w-]{11}$/.test(x.key));
    const best = v.find(x => x.official) || v[0];
    if (best) { out = { key: best.key, name: best.name, lang: language.slice(0, 2) }; break; }
  }
  trailers[cd] = out; fs.writeFile(TRAILERS, JSON.stringify(trailers), () => {});
  return out;
}
module.exports = { load, findTrailer };
