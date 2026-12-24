// KOBIS 일별 박스오피스(TOP10)와 영화 상세를 모아 data/raw.json 에 저장한다.
// 사용: node collect.js [일수=400]   (이미 받은 날짜는 건너뛰므로 다시 실행해도 된다)
const fs = require("fs"), path = require("path");
const env = require("./env");
const KEY = env.KOBIS_API_KEY;
if (!KEY) { console.error("KOBIS_API_KEY 가 .env 에 없습니다."); process.exit(1); }
const FILE = path.join(__dirname, "data", "raw.json");
const raw = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : { days: {}, movies: {} };
const save = () => fs.writeFileSync(FILE, JSON.stringify(raw));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const BASE = "http://www.kobis.or.kr/kobisopenapi/webservice/rest";
const ymd = d => d.toISOString().slice(0, 10).replace(/-/g, "");

async function get(url, tries = 4) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url);
      const j = await r.json();
      if (j.faultInfo) throw new Error(j.faultInfo.message);
      return j;
    } catch (e) { if (i === tries - 1) throw e; await sleep(1500 * (i + 1)); }
  }
}

(async () => {
  const N = +process.argv[2] || 400;
  const today = new Date(Date.now() + 9 * 3600e3);           // 한국 날짜
  const dates = [];
  for (let i = N; i >= 1; i--) { const d = new Date(today); d.setUTCDate(d.getUTCDate() - i); dates.push(ymd(d)); }
  let calls = 0;
  for (const t of dates) {
    if (raw.days[t]) continue;
    const j = await get(`${BASE}/boxoffice/searchDailyBoxOfficeList.json?key=${KEY}&targetDt=${t}`);
    raw.days[t] = j.boxOfficeResult.dailyBoxOfficeList.map(m => ({
      rank: +m.rank, inten: +m.rankInten, isNew: m.rankOldAndNew === "NEW", cd: m.movieCd, nm: m.movieNm,
      open: m.openDt, sales: +m.salesAmt, audi: +m.audiCnt, acc: +m.audiAcc, scrn: +m.scrnCnt, show: +m.showCnt
    }));
    calls++; if (calls % 25 === 0) { save(); console.log(`일별 ${t} (${calls}회)`); }
    await sleep(150);
  }
  save();
  const cds = new Set(); Object.values(raw.days).forEach(a => a.forEach(m => cds.add(m.cd)));
  let k = 0;
  for (const cd of cds) {
    if (raw.movies[cd]) continue;
    try {
      const j = await get(`${BASE}/movie/searchMovieInfo.json?key=${KEY}&movieCd=${cd}`);
      const i = j.movieInfoResult.movieInfo;
      raw.movies[cd] = {
        genres: (i.genres || []).map(g => g.genreNm),
        grade: ((i.audits || [])[0] || {}).watchGradeNm || null,
        nation: (i.nations || []).map(n => n.nationNm).join(", ") || null,
        showTm: i.showTm || null,
        director: ((i.directors || [])[0] || {}).peopleNm || null,
        openDt: i.openDt || null
      };
    } catch (e) { console.log("상세 실패", cd, e.message); }
    if (++k % 25 === 0) { save(); console.log(`상세 ${k}/${cds.size}`); }
    await sleep(150);
  }
  save();
  console.log(`완료: ${Object.keys(raw.days).length}일, 영화 ${Object.keys(raw.movies).length}편`);
})().catch(e => { save(); console.error(e); process.exit(1); });
