/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   [20_공통/02_통계_등급.js] 통계 계산·생활환경기준 등급
   하는 일 : 평균·중앙값·분위수, Mann-Kendall(계절)·Sen 기울기, Spearman 상관(한강권역 v4.1 과 같은 식), 하천 생활환경기준 등급 판정
   주요 이름: nums, mean, median, quantile, mannKendall, spearman, pTxt, gradeOf, GRADE_TXT
   이럴 때 고침: 통계 계산 방식, 등급 표기. 등급 기준값 자체는 tools/data_builder.py 의 GRADES
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
const nums = a => a.filter(isNum);
const mean = a => { const v = nums(a); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null; };
const sum = a => { const v = nums(a); return v.length ? v.reduce((x, y) => x + y, 0) : null; };
function quantile(a, p){ const v = nums(a).sort((x, y) => x - y); if(!v.length) return null;
  const h = (v.length - 1) * p, lo = Math.floor(h); return v[lo] + (v[Math.ceil(h)] - v[lo]) * (h - lo); }
const median = a => quantile(a, .5);
function normCdf(z){ // 표준정규 누적분포 (Abramowitz-Stegun 7.1.26)
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2),
        y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z / 2);
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}
function mkCore(xs){
  const n = xs.length; let S2 = 0;
  for(let i = 0; i < n - 1; i++) for(let j = i + 1; j < n; j++) S2 += Math.sign(xs[j].v - xs[i].v);
  const ties = {}; xs.forEach(p => { const k = p.v.toPrecision(10); ties[k] = (ties[k] || 0) + 1; });
  let tv = 0; Object.values(ties).forEach(t => { if(t > 1) tv += t * (t - 1) * (2 * t + 5); });
  return {S: S2, varS: (n * (n - 1) * (2 * n + 5) - tv) / 18, n};
}
/* Mann-Kendall + Sen 기울기. values 와 mkeys('YYYY-MM') 같은 길이. 3개 연도 이상이면 계절(월별) 검정 */
function mannKendall(values, mkeys){
  const pts = values.map((v, i) => isNum(v) ? {v, t: (+mkeys[i].slice(0, 4)) * 12 + (+mkeys[i].slice(5, 7)), mon: +mkeys[i].slice(5, 7), yr: +mkeys[i].slice(0, 4)} : null).filter(Boolean);
  const n = pts.length; if(n < 8) return {n, ok: false};
  const seasonal = new Set(pts.map(p => p.yr)).size >= 3;
  let S2 = 0, varS = 0; const slopes = [];
  const add = g => { const c = mkCore(g); S2 += c.S; varS += c.varS;
    for(let i = 0; i < g.length - 1; i++) for(let j = i + 1; j < g.length; j++) if(g[j].t !== g[i].t) slopes.push((g[j].v - g[i].v) / (g[j].t - g[i].t)); };
  if(seasonal){ for(let m = 1; m <= 12; m++){ const g = pts.filter(p => p.mon === m); if(g.length >= 2) add(g); } }
  else add(pts);
  const Z = varS > 0 ? (S2 > 0 ? (S2 - 1) / Math.sqrt(varS) : S2 < 0 ? (S2 + 1) / Math.sqrt(varS) : 0) : 0;
  const slope = median(slopes) ?? 0, med = median(pts.map(x => x.v));
  return {ok: true, n, Z, p: 2 * (1 - normCdf(Math.abs(Z))), slopeYr: slope * 12, pctYr: med ? slope * 12 / med * 100 : null, seasonal};
}
function rankArr(a){ const idx = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), r = new Array(a.length);
  for(let i = 0; i < idx.length;){ let j = i; while(j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; const rr = (i + j) / 2 + 1; for(let k = i; k <= j; k++) r[idx[k][1]] = rr; i = j + 1; } return r; }
function pearson(x, y){ const n = x.length, mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n; let sxy = 0, sxx = 0, syy = 0;
  for(let i = 0; i < n; i++){ sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; } return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0; }
function spearman(x, y){ const n = x.length; if(n < 6) return {rho: null, n, p: null};
  const rho = pearson(rankArr(x), rankArr(y)), t = rho * Math.sqrt((n - 2) / Math.max(1e-12, 1 - rho * rho));
  return {rho, n, p: 2 * (1 - normCdf(Math.abs(t)))}; }
const pTxt = p => p == null ? "" : p < 0.001 ? "<0.001" : p.toFixed(3);
function trendTxt(r){ if(!r || !r.ok) return "자료 부족"; const sig = r.p < 0.05;
  return (sig ? (r.slopeYr > 0 ? "증가 " : "감소 ") : "뚜렷하지 않음 ") + `(p ${pTxt(r.p)})`; }

/* ── 생활환경기준 등급(하천). DO 는 '이상' 기준 ── */
const GRADE_TXT = D.grades.names.concat(["Ⅵ"]);
function gradeOf(item, v){
  const g = D.grades.v[item]; if(!g || !isNum(v)) return null;
  if(item === "DO"){ for(let i = 0; i < g.length; i++) if(v >= g[i]) return i; return 6; }
  for(let i = 0; i < g.length; i++) if(g[i] != null && v <= g[i]) return i;
  return 6;
}
