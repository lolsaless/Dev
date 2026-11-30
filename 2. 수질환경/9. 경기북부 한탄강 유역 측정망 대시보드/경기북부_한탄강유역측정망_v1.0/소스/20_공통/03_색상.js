/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   [20_공통/03_색상.js] 선 색·측정소 색·농도 색
   하는 일 : CSS 색 변수 읽기, 선 16색 차례(PALVARS), 측정소 4색, 값이 낮으면 옅은 파랑 → 높으면 빨강(CONC_STOPS) 농도 색과 범례
   주요 이름: cssv, PALVARS, palColor, stColor, CONC_STOPS, concColor, concT, concRange, concLegend
   이럴 때 고침: 농도 색 단계(CONC_STOPS), 선 색 차례(PALVARS). 색 값 자체는 01_디자인/01_색상_글꼴.css
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
const cssv = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const PALVARS = ["--s1","--s2","--s3","--s4","--s5","--s6","--s7","--s8","--t1","--t2","--t3","--t4","--t5","--t6","--t7","--t8"];
const palColor = i => cssv(PALVARS[((i % PALVARS.length) + PALVARS.length) % PALVARS.length]);
const stColor = n => cssv("--st-" + n) || cssv("--accent");
/* 낮음 → 높음: 옅은 파랑 · 파랑 · 연노랑 · 주황 · 빨강 (한강권역 v4.1 과 같음) */
const CONC_STOPS = ["#dbeaf7", "#8fbfe6", "#f3dc8c", "#ee8a46", "#cf2a1e"];
function concColor(t){
  if(t == null || isNaN(t)) return cssv("--panel-2");
  t = Math.max(0, Math.min(1, t)); const s = CONC_STOPS, p = t * (s.length - 1), i = Math.min(s.length - 2, Math.floor(p)), f = p - i;
  const a = s[i].match(/\w\w/g).map(x => parseInt(x, 16)), b = s[i + 1].match(/\w\w/g).map(x => parseInt(x, 16));
  return "#" + a.map((x, k) => Math.round(x + (b[k] - x) * f).toString(16).padStart(2, "0")).join("");
}
const concT = (v, lo, hi) => v == null ? null : Math.max(0, Math.min(1, (v - lo) / ((hi - lo) || 1)));
/* 값 목록 → {lo, hi}: 최솟값 ~ 상위 95%(이상값 하나가 색을 다 차지하지 않게) */
function concRange(vals){ const v = nums(vals).sort((a, b) => a - b); return {lo: v[0] ?? 0, hi: v[Math.floor((v.length - 1) * .95)] ?? 1}; }
function concLegend(lo, hi, dec, unit){
  return `<div class="concbar" style="background:linear-gradient(90deg,${CONC_STOPS.join(",")})"></div>
    <div class="concends"><span>${fmt(lo, dec)}</span><span>${fmt(hi, dec)}+ ${esc(unit || "")}</span></div>`;
}
