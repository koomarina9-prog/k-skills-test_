import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, Easing } from "remotion";

const GOLD = "#7BE6F0", WARM = "#F2C879", ICE = "#C9D6FF", EARLY = "#FF7A59", VIRAL = "#5EE0D4", LONG = "#B7A3FF";
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = Easing.bezier(0.3, 0.6, 0.2, 1);
const smooth = (u) => u * u * (3 - 2 * u);

// 3초 루프: 처음에 서서히 나타나고 끝에서 사라져 다시 시작해도 끊겨 보이지 않는다.
const useEnv = () => { const f = useCurrentFrame(); return interpolate(f, [0, 8, 76, 90], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }); };
const useT = () => useCurrentFrame() / 90;

// x 30~170 구간에 h(u)(0~1) 모양의 곡선을 그린다.
const curve = (h, n = 56) => {
  const pt = (u) => [30 + u * 140, 168 - h(u) * 122];
  const d = Array.from({ length: n + 1 }, (_, i) => pt(i / n)).map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
  return { d, pt };
};
const draw = (p) => ({ strokeDasharray: 1, strokeDashoffset: 1 - clamp(p) });

const Glow = ({ id, std = 4 }) => (
  <filter id={id} x="-40%" y="-40%" width="180%" height="180%">
    <feGaussianBlur stdDeviation={std} result="b" />
    <feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
  </filter>
);
const Frame = ({ children }) => (
  <AbsoluteFill><svg viewBox="0 0 200 200" width="100%" height="100%" fill="none" strokeLinecap="round" strokeLinejoin="round">{children}</svg></AbsoluteFill>
);
const Spark = ({ x, y, r = 3, color, o = 1 }) => (
  <g opacity={o}><circle cx={x} cy={y} r={r * 2.6} fill={color} opacity={0.22} /><circle cx={x} cy={y} r={r} fill={color} /></g>
);

/* 1. 로고: 필름 프레임 안에서 곡선이 그려지고 빛이 지나간다 */
export const IconLogo = () => {
  const t = useT(), env = useEnv(), c = curve((u) => 0.12 + 0.78 * smooth(u) * (0.9 + 0.1 * Math.sin(u * 9)));
  const p = ease(clamp(t / 0.55)), sp = clamp((t - 0.1) / 0.6), [sx, sy] = c.pt(clamp(sp));
  return (
    <Frame>
      <defs><Glow id="g1" /></defs>
      <g opacity={env}>
        <rect x="22" y="30" width="156" height="140" rx="14" stroke={GOLD} strokeWidth="5" opacity={0.85 + 0.15 * Math.sin(t * TAU)} filter="url(#g1)" />
        {[0, 1, 2, 3].map((i) => <rect key={i} x="12" y={44 + i * 30} width="6" height="12" rx="2" fill={GOLD} opacity={0.35 + 0.35 * Math.sin(t * TAU + i * 1.2) ** 2} />)}
        {[0, 1, 2, 3].map((i) => <rect key={i} x="182" y={44 + i * 30} width="6" height="12" rx="2" fill={GOLD} opacity={0.35 + 0.35 * Math.cos(t * TAU + i * 1.2) ** 2} />)}
        <path d={c.d} pathLength="1" stroke={ICE} strokeWidth="6" filter="url(#g1)" {...draw(p)} />
        {sp > 0 && sp < 1 && <Spark x={sx} y={sy} r={4} color="#fff" />}
      </g>
    </Frame>
  );
};

/* 2. 초반 집중형: 가파르게 치솟았다가 식는다 */
export const IconEarly = () => {
  const f = useCurrentFrame(), t = useT(), env = useEnv();
  const c = curve((u) => (u < 0.14 ? smooth(u / 0.14) : Math.exp(-(u - 0.14) * 4.4)));
  const p = ease(clamp(t / 0.5)), [px, py] = c.pt(0.14);
  const burst = clamp((f - 12) / 26);
  return (
    <Frame>
      <defs><Glow id="g2" /></defs>
      <g opacity={env}>
        <path d={c.d} pathLength="1" stroke={EARLY} strokeWidth="7" filter="url(#g2)" {...draw(p)} />
        {burst > 0 && burst < 1 && [0, 1, 2, 3, 4, 5, 6].map((i) => {
          const a = -Math.PI / 2 + (i - 3) * 0.42, r0 = 12 + burst * 8, r1 = 18 + burst * 26;
          return <line key={i} x1={px + Math.cos(a) * r0} y1={py + Math.sin(a) * r0} x2={px + Math.cos(a) * r1} y2={py + Math.sin(a) * r1} stroke="#FFD2B8" strokeWidth="4" opacity={1 - burst} />;
        })}
        {[0, 1, 2, 3, 4].map((i) => {
          const q = clamp((f - 20 - i * 7) / 40); if (q <= 0 || q >= 1) return null;
          return <Spark key={i} x={px + 8 + i * 9 + Math.sin(q * 6 + i) * 4} y={py + 10 + q * (70 - i * 6)} r={2.2} color="#FFB08F" o={1 - q} />;
        })}
        <line x1="30" y1="176" x2="170" y2="176" stroke={EARLY} strokeWidth="2" opacity="0.25" />
      </g>
    </Frame>
  );
};

/* 3. 입소문형: 천천히 오르며 파문이 번진다 */
export const IconViral = () => {
  const t = useT(), env = useEnv(), c = curve((u) => 0.1 + 0.85 * smooth(u));
  const p = ease(clamp(t / 0.6)), [ex, ey] = c.pt(1);
  return (
    <Frame>
      <defs><Glow id="g3" /></defs>
      <g opacity={env}>
        <path d={c.d} pathLength="1" stroke={VIRAL} strokeWidth="7" filter="url(#g3)" {...draw(p)} />
        {[0, 1, 2].map((i) => {
          const q = (t * 1.5 + i / 3) % 1;     // 1.5바퀴를 돌아도 3개 링이 같은 간격이라 루프가 이어진다
          return <circle key={i} cx={ex} cy={ey} r={6 + q * 36} stroke={VIRAL} strokeWidth="3" opacity={(1 - q) * 0.8 * clamp((t - 0.35) / 0.1)} />;
        })}
        <Spark x={ex} y={ey} r={5} color="#E8FFFC" o={clamp((t - 0.55) / 0.08)} />
      </g>
    </Frame>
  );
};

/* 4. 장기 흥행형: 길게 이어지는 꼬리를 따라 빛이 천천히 흐른다 */
export const IconLong = () => {
  const t = useT(), env = useEnv(), c = curve((u) => 0.82 - 0.52 * u + 0.03 * Math.sin(u * 12));
  const u = clamp((t - 0.05) / 0.85), [ox, oy] = c.pt(u);
  return (
    <Frame>
      <defs><Glow id="g4" /></defs>
      <g opacity={env}>
        <path d={c.d} pathLength="1" stroke={LONG} strokeWidth="7" filter="url(#g4)" {...draw(ease(clamp(t / 0.45)))} />
        {[0.12, 0.09, 0.06, 0.03].map((lag, i) => { const [x, y] = c.pt(clamp(u - lag)); return <circle key={i} cx={x} cy={y} r={5 - i} fill="#E6DEFF" opacity={0.18 + i * 0.1} />; })}
        <Spark x={ox} y={oy} r={5} color="#F3EEFF" o={u > 0 && u < 1 ? 1 : 0} />
        {[[46, 52], [98, 34], [150, 62], [70, 98]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.8} fill="#E6DEFF" opacity={0.25 + 0.6 * Math.sin(t * TAU + i * 1.7) ** 2} />)}
      </g>
    </Frame>
  );
};

/* 5. 홈: 영사기 빛줄기와 먼지 */
export const IconHome = () => {
  const f = useCurrentFrame(), t = useT(), env = useEnv();
  const flick = 0.82 + 0.18 * Math.sin(f * 1.9) * Math.sin(f * 0.37);
  return (
    <Frame>
      <defs><Glow id="g5" std={3} /><linearGradient id="beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={GOLD} stopOpacity="0.85" /><stop offset="1" stopColor={GOLD} stopOpacity="0.05" /></linearGradient></defs>
      <g opacity={env}>
        <path d="M60 92 L172 40 L172 160 Z" fill="url(#beam)" opacity={0.5 * flick} />
        <rect x="26" y="74" width="46" height="38" rx="8" stroke={GOLD} strokeWidth="6" filter="url(#g5)" />
        <circle cx="64" cy="93" r="8" stroke={GOLD} strokeWidth="5" />
        <circle cx="40" cy="64" r="8" stroke={GOLD} strokeWidth="5" /><circle cx="58" cy="64" r="8" stroke={GOLD} strokeWidth="5" />
        <rect x="172" y="34" width="8" height="132" rx="3" fill={GOLD} opacity="0.5" />
        {[0, 1, 2, 3, 4, 5].map((i) => { const q = (t * 1 + i / 6) % 1; return <circle key={i} cx={78 + q * 88} cy={92 + (i - 2.5) * 9 * q + Math.sin(q * TAU + i) * 3} r={1.8} fill="#EFFFFF" opacity={Math.sin(q * Math.PI) * 0.9} />; })}
      </g>
    </Frame>
  );
};

/* 6. 영화 상세: 천천히 도는 필름 릴 */
export const IconMovie = () => {
  const t = useT(), env = useEnv(), rot = t * 72;     // 5칸 대칭이라 72도 회전하면 정확히 한 바퀴 루프
  return (
    <Frame>
      <defs><Glow id="g6" std={3} /></defs>
      <g opacity={env}>
        <g transform={`rotate(${rot} 100 100)`}>
          <circle cx="100" cy="100" r="66" stroke={ICE} strokeWidth="6" filter="url(#g6)" />
          {[0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * TAU - Math.PI / 2; return <circle key={i} cx={100 + Math.cos(a) * 38} cy={100 + Math.sin(a) * 38} r="14" stroke={ICE} strokeWidth="5" opacity="0.9" />; })}
        </g>
        <circle cx="100" cy="100" r="9" fill={GOLD} /><circle cx="100" cy="100" r="22" fill={GOLD} opacity={0.12 + 0.1 * Math.sin(t * TAU)} />
      </g>
    </Frame>
  );
};

/* 7. 영화 비교: 두 곡선과 훑고 지나가는 기준선 */
export const IconCompare = () => {
  const t = useT(), env = useEnv();
  const a = curve((u) => (u < 0.16 ? smooth(u / 0.16) * 0.9 : 0.9 * Math.exp(-(u - 0.16) * 3.6)) + 0.04), b = curve((u) => 0.15 + 0.7 * smooth(u) * (1 - 0.35 * u));
  const x = 30 + clamp((t - 0.1) / 0.8) * 140, show = t > 0.1 && t < 0.9;
  return (
    <Frame>
      <defs><Glow id="g7" std={3} /></defs>
      <g opacity={env}>
        <path d={a.d} pathLength="1" stroke={WARM} strokeWidth="6" filter="url(#g7)" {...draw(ease(clamp(t / 0.4)))} />
        <path d={b.d} pathLength="1" stroke={ICE} strokeWidth="6" strokeDasharray="1" filter="url(#g7)" style={{ strokeDasharray: 1, strokeDashoffset: 1 - ease(clamp((t - 0.08) / 0.4)) }} />
        {show && <line x1={x} y1="30" x2={x} y2="172" stroke="#fff" strokeWidth="2" opacity="0.55" />}
      </g>
    </Frame>
  );
};

/* 8. 흥행 요인: 프리즘이 빛을 나눈다 */
export const IconFactors = () => {
  const t = useT(), env = useEnv(), pulse = 0.65 + 0.35 * Math.sin(t * TAU);
  return (
    <Frame>
      <defs><Glow id="g8" std={3} /></defs>
      <g opacity={env}>
        <line x1="14" y1="112" x2="84" y2="100" stroke="#EFFFFF" strokeWidth="5" opacity={0.5 + 0.4 * pulse} />
        <path d="M100 38 L148 128 L52 128 Z" stroke={ICE} strokeWidth="6" filter="url(#g8)" />
        <path d="M100 38 L148 128 L52 128 Z" fill={ICE} opacity={0.06 + 0.08 * pulse} />
        {[[WARM, 112, 0], [VIRAL, 136, 1], [LONG, 160, 2]].map(([c, y, i]) => <line key={i} x1="118" y1="108" x2={186} y2={y} stroke={c} strokeWidth="5" opacity={0.35 + 0.6 * Math.sin(t * TAU + i * 1.1) ** 2} />)}
      </g>
    </Frame>
  );
};

export const ICONS = { logo: IconLogo, early: IconEarly, viral: IconViral, long: IconLong, home: IconHome, movie: IconMovie, compare: IconCompare, factors: IconFactors };
