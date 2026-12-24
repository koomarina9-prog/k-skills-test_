// data/raw.json(KOBIS 원본)을 읽어 화면에서 쓸 지표를 계산해 data/movies.json 에 저장한다.
const fs = require("fs"), path = require("path");
const RAW = path.join(__dirname, "data", "raw.json");
const OUT = path.join(__dirname, "data", "movies.json");

// 흥행 유형 기준: 2주차 유지율 = 2주차 관객 ÷ 1주차 관객
const VIRAL = 0.8;   // 이상이면 입소문형 (거의 줄지 않거나 증가)
const LONG = 0.5;    // 이상이면 장기 흥행형 (천천히 감소), 미만이면 초반 집중형
const TYPES = { early: "초반 집중형", viral: "입소문형", long: "장기 흥행형" };

function build() {
  const raw = JSON.parse(fs.readFileSync(RAW, "utf8"));
  const dates = Object.keys(raw.days).sort();
  if (!dates.length) throw new Error("raw.json 에 일별 데이터가 없습니다. 먼저 node collect.js 를 실행하세요.");
  const first = dates[0], last = dates[dates.length - 1];
  const iso = t => `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}`;
  const U = s => Date.parse(s + "T00:00:00Z");
  const dayDiff = (a, b) => Math.round((U(b) - U(a)) / 864e5);
  const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
  const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

  // 1) 영화별 일별 기록
  const byMovie = {};
  const pts = []; // 상영 횟수-관객 산점도용
  for (const t of dates) {
    const list = raw.days[t], totShow = list.reduce((s, m) => s + m.show, 0);
    for (const m of list) {
      const e = (byMovie[m.cd] ||= { cd: m.cd, nm: m.nm, open: m.open && m.open.trim() ? m.open : null, rows: [] });
      e.rows.push({ date: iso(t), audi: m.audi, acc: m.acc, show: m.show, scrn: m.scrn, rank: m.rank,
        perShow: m.show ? m.audi / m.show : null, share: totShow ? m.show / totShow : null });
      if (m.show > 0 && m.audi > 0) pts.push([m.show, m.audi]);
    }
  }

  const movies = {};
  for (const e of Object.values(byMovie)) {
    const info = raw.movies[e.cd] || {};
    const open = e.open || info.openDt || null;
    const rows = e.rows;
    if (rows.length < 3) continue;                     // 너무 짧게 보인 영화는 목록에서 제외
    for (const r of rows) r.d = open ? dayDiff(open, r.date) : dayDiff(rows[0].date, r.date);   // 개봉일이 없으면 첫 등장일 기준
    const m = {
      cd: e.cd, nm: e.nm, open, genres: info.genres || [], grade: info.grade || null, nation: info.nation || null,
      showTm: info.showTm || null, director: info.director || null,
      firstSeen: rows[0].date, lastSeen: rows[rows.length - 1].date, topDays: rows.length,
      stillIn: rows[rows.length - 1].date === iso(last),
      series: { d: rows.map(r => r.d), date: rows.map(r => r.date), audi: rows.map(r => r.audi), acc: rows.map(r => r.acc),
        show: rows.map(r => r.show), scrn: rows.map(r => r.scrn), rank: rows.map(r => r.rank),
        perShow: rows.map(r => r.perShow == null ? null : +r.perShow.toFixed(2)), share: rows.map(r => r.share == null ? null : +r.share.toFixed(4)) },
      w: [], ret2: null, type: null, reason: null
    };
    // 주차별 합계 (개봉일부터 7일 단위, 7일이 모두 TOP10 안에 있으면 '완전한 주')
    if (open) {
      const wk = {};
      for (const r of rows) { if (r.d < 0) continue; const n = Math.floor(r.d / 7) + 1; (wk[n] ||= { n, audi: 0, days: 0 }); wk[n].audi += r.audi; wk[n].days++; }
      m.w = Object.values(wk).sort((a, b) => a.n - b.n).map(x => ({ n: x.n, audi: x.audi, days: x.days, complete: x.days === 7 }));
    }
    const w1 = m.w.find(x => x.n === 1), w2 = m.w.find(x => x.n === 2), w3 = m.w.find(x => x.n === 3);
    m.w1 = w1 && w1.complete ? w1.audi : null;
    m.weekChange = m.w.map((x, i) => { const p = m.w[i - 1]; return p && p.complete && x.complete && x.n === p.n + 1 ? +(x.audi / p.audi - 1).toFixed(3) : null; });
    if (w1 && w1.complete && w2 && w2.complete) m.ret2 = +(w2.audi / w1.audi).toFixed(3);
    if (w2 && w2.complete && w3 && w3.complete) m.ret3 = +(w3.audi / w2.audi).toFixed(3);

    // 분류
    if (!open) m.reason = "개봉일 정보가 없어요";
    else if (rows[0].d > 6 && dayDiff(open, iso(first)) >= 0 && rows[0].date !== iso(first)) m.reason = "개봉 1주가 지난 뒤 TOP10에 들어와 1주차 관객을 알 수 없어요 (순위 밖에서 올라온 역주행이거나 재개봉일 수 있어요)";
    else if (dayDiff(open, iso(first)) > 0) m.reason = "수집 기간 이전에 개봉해 1주차 관객을 알 수 없어요";
    else if (!(w1 && w1.complete)) m.reason = "개봉 첫 주 동안 TOP10 밖이었던 날이 있어 1주차 관객을 알 수 없어요";
    else if (m.ret2 == null) m.reason = dayDiff(open, iso(last)) < 14 ? "아직 2주차가 끝나지 않았어요" : "2주차에 TOP10 밖으로 밀려난 날이 있어 2주차 관객을 알 수 없어요";
    else {
      m.type = m.ret2 >= VIRAL ? "viral" : m.ret2 >= LONG ? "long" : "early";
    }
    movies[e.cd] = m;
  }

  // 2) 최근 집계일 TOP10
  const L = raw.days[last].slice().sort((a, b) => a.rank - b.rank);
  const withPer = L.map(m => ({ ...m, perShow: m.show ? m.audi / m.show : 0 }));
  const perRank = [...withPer].sort((a, b) => b.perShow - a.perShow).map(m => m.cd);
  const totShowL = L.reduce((s, m) => s + m.show, 0);
  const top10 = withPer.map(m => {
    const mv = movies[m.cd];
    const idx = mv ? mv.series.date.length - 1 : -1;
    return { cd: m.cd, nm: m.nm, rank: m.rank, inten: m.inten, isNew: m.isNew, audi: m.audi, acc: m.acc, scrn: m.scrn, show: m.show,
      perShow: +m.perShow.toFixed(1), perShowRank: perRank.indexOf(m.cd) + 1, share: +(m.show / totShowL).toFixed(4),
      open: m.open, type: mv ? mv.type : null, spark: mv ? mv.series.audi.slice(-14) : [], sparkD: mv ? mv.series.date.slice(-14) : [] };
  });

  // 3) 오늘의 핵심 한 줄: 최근 7일 vs 직전 7일 관객 변화
  const lastIdx = dates.length - 1, cand = [];
  if (lastIdx >= 13) {
    for (const t of top10) {
      const mv = movies[t.cd]; if (!mv || !mv.open) continue;
      const sum = (from, to) => { let s = 0, c = 0; for (let i = from; i <= to; i++) { const r = raw.days[dates[i]].find(x => x.cd === t.cd); if (r) { s += r.audi; c++; } } return { s, c }; };
      const a = sum(lastIdx - 6, lastIdx), b = sum(lastIdx - 13, lastIdx - 7);
      if (a.c === 7 && b.c === 7 && dayDiff(mv.open, iso(last)) >= 13) cand.push({ cd: t.cd, nm: t.nm, change: a.s / b.s - 1, week: Math.floor(dayDiff(mv.open, iso(last)) / 7) + 1 });
    }
  }
  cand.sort((x, y) => y.change - x.change);
  const pick = cand[0] || null;
  const headline = pick ? { cd: pick.cd, nm: pick.nm, week: pick.week, change: +pick.change.toFixed(3),
    text: pick.change >= 0 ? `${pick.nm}, 개봉 ${pick.week}주차에 관객 ${Math.round(pick.change * 100)}% 증가` : `${pick.nm}, 개봉 ${pick.week}주차에 TOP10 중 관객이 가장 덜 줄었어요` }
    : (top10[0] ? { cd: top10[0].cd, nm: top10[0].nm, text: `${top10[0].nm}, 최근 집계일 관객 1위` } : null);

  // 4) 흥행 요인 (2주차 유지율까지 계산된 영화만)
  const done = Object.values(movies).filter(m => m.type);
  const group = (keyFn, minN = 3) => {
    const g = {};
    for (const m of done) { const k = keyFn(m); if (k == null) continue; (g[k] ||= []).push(m); }
    return Object.entries(g).map(([k, a]) => ({ key: k, n: a.length, ret2: +mean(a.map(m => m.ret2)).toFixed(3), w1: Math.round(median(a.map(m => m.w1))),
      early: a.filter(m => m.type === "early").length, viral: a.filter(m => m.type === "viral").length, long: a.filter(m => m.type === "long").length }))
      .filter(x => x.n >= minN);
  };
  const genre = group(m => m.genres[0] || null).sort((a, b) => b.n - a.n);
  const month = group(m => +m.open.slice(5, 7), 2).sort((a, b) => +a.key - +b.key);
  const grade = group(m => m.grade).sort((a, b) => b.n - a.n);
  const logs = pts.map(([s, a]) => [Math.log10(s), Math.log10(a)]);
  const pearson = (xs, ys) => { const mx = mean(xs), my = mean(ys); let n = 0, dx = 0, dy = 0; xs.forEach((x, i) => { n += (x - mx) * (ys[i] - my); dx += (x - mx) ** 2; dy += (ys[i] - my) ** 2; }); return n / Math.sqrt(dx * dy); };
  const rAudi = pearson(logs.map(p => p[0]), logs.map(p => p[1]));
  const per = pts.map(([s, a]) => [Math.log10(s), Math.log10(a / s)]);
  const rPer = pearson(per.map(p => p[0]), per.map(p => p[1]));
  const factors = { n: done.length, genre, month, grade,
    scatter: pts.map(([s, a]) => [s, a, +(a / s).toFixed(1)]), rAudi: +rAudi.toFixed(3), rPer: +rPer.toFixed(3) };

  const counts = { early: 0, viral: 0, long: 0, none: 0 };
  Object.values(movies).forEach(m => counts[m.type || "none"]++);

  const out = { meta: { first: iso(first), last: iso(last), days: dates.length, movieCount: Object.keys(movies).length, classified: done.length,
      thresholds: { viral: VIRAL, long: LONG }, types: TYPES, counts, generatedAt: new Date().toISOString() },
    latest: { date: iso(last), top10, headline }, movies, factors };
  fs.writeFileSync(OUT, JSON.stringify(out));
  return out;
}
module.exports = build;
if (require.main === module) {
  const o = build();
  console.log(`영화 ${o.meta.movieCount}편 (유형 분류 ${o.meta.classified}편)`, o.meta.counts);
  console.log("핵심 한 줄:", o.latest.headline && o.latest.headline.text);
  console.log("요인 표본:", o.factors.genre.length, "장르", "r(상영-관객)=", o.factors.rAudi, "r(상영-상영당)=", o.factors.rPer);
}
