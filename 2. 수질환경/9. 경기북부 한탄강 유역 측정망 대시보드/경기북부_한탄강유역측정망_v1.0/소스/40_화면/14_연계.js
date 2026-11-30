/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   [40_화면/14_연계.js] 측정망 연계(일) 화면 — 연구의 중심 화면
   하는 일 : 자동측정소 하나에 대해 ① 하천 일 농도 + 같은 하천 3 km 안 연구원 채수 점 + 처리수만으로 설명되는 농도(상류 처리장 부하 합 ÷ 하천 유량, 추정), ② 상류 처리장 부하(큰 곳 6 + 기타, 쌓은 막대) ③ 유역 평균 강수(막대)·측정망 하천 유량(선). 세 그래프 가로축이 함께 움직임. 아래 표 = 상류 처리장 몫
   주요 이름: renderLink, LINK_ITEMS, LINK_TOP, DRY_MM, DRY_DAYS, EFF_SHARE_MIN, linkUpSites, effOnly
   이럴 때 고침: 쌓은 막대에 따로 보일 처리장 수(LINK_TOP), 맑은 날 정의(DRY_MM·DRY_DAYS, 분석 config 와 같게), 부하 합을 믿을 최소 몫(EFF_SHARE_MIN)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
const LINK_ITEMS = ["TOC", "TN", "TP", "TURB", "EC", "DO", "WT", "pH"];
const LINK_LOAD = {TOC: "TOC", TN: "TN", TP: "TP", TURB: "SS"};   // 하천 항목 → 방류 부하 항목(분석 config.LINK_VAR 와 같음)
const LINK_TOP = 6, DRY_MM = 1.0, DRY_DAYS = 4, EFF_SHARE_MIN = 0.95, FILL_GAP_DAYS = 7;   // FILL_GAP_DAYS: 분석 config.FILL_GAP_DAYS 와 같게
registerView({id: "link", label: "측정망 연계", render: renderLink, bind(){
  $("lkLab").onchange = e => { S.link.lab = e.target.checked; persist(); renderLink(); };
  $("lkEff").onchange = e => { S.link.eff = e.target.checked; persist(); renderLink(); };
}});
const linkUpSites = st => { const u = ups(st); return TMS.sites.map((s, i) => i).filter(i => u.includes(TMS.sites[i].recv)); };
/* 맑은 날: 그날 포함 DRY_DAYS 일 동안 유역 평균 강수가 모두 DRY_MM 미만 */
function dryDays(){ const r = WX.rain.basin, o = new Array(ND).fill(false);
  for(let i = DRY_DAYS - 1; i < ND; i++){ let ok = true; for(let k = 0; k < DRY_DAYS; k++){ const v = r[i - k]; if(!isNum(v) || v >= DRY_MM){ ok = false; break; } } o[i] = ok; } return o; }
/* 짧은 빈칸(FILL_GAP_DAYS 일 이하, 앞뒤 값 있음)을 직선으로 채운 사본 — 상류 부하 합에만 씀(분석 h01 과 같은 방식) */
function fillGaps(v){ const o = v.slice(); let i = 0;
  while(i < o.length){ if(isNum(o[i])){ i++; continue; } let j = i; while(j < o.length && !isNum(o[j])) j++;
    if(i > 0 && j < o.length && j - i <= FILL_GAP_DAYS){ const x0 = o[i - 1], x1 = o[j]; for(let k = i; k < j; k++) o[k] = x0 + (x1 - x0) * (k - i + 1) / (j - i + 1); }
    i = j; } return o; }
const FILLED = {};
const filledLoad = (lk, i) => FILLED[lk + i] || (FILLED[lk + i] = fillGaps(TMS.l[lk][i]));
/* 상류 부하 합(kg/일)과 그날 들어온 몫(기간 평균 부하 가중) */
function upLoad(sites, lk, a, b){
  const w = sites.map(i => mean(TMS.l[lk][i].slice(a, b + 1)) || 0), wt = w.reduce((x, y) => x + y, 0) || 1;
  const tot = new Array(ND).fill(null), share = new Array(ND).fill(0);
  const F = sites.map(i => filledLoad(lk, i));
  for(let d = a; d <= b; d++){ let s = 0, sh = 0; F.forEach((f, k) => { const v = f[d]; if(isNum(v)){ s += v; sh += w[k] / wt; } }); tot[d] = sh > 0 ? s : null; share[d] = sh; }
  return {tot, share, w};
}
function effOnly(tot, share, q, a, b){ const o = new Array(ND).fill(null);
  for(let d = a; d <= b; d++) if(isNum(tot[d]) && share[d] >= EFF_SHARE_MIN && isNum(q[d]) && q[d] > 0) o[d] = tot[d] * 1000 / (q[d] * 86400); return o; }
function renderLink(){
  const [a, b] = dayRange(), st = S.link.st, si = STN.indexOf(st);
  segFill("lkSt", AUTO.st.map(s => ({k: s.n, n: s.n})), st, k => { S.link.st = k; persist(); renderLink(); });
  $("lkSt").querySelectorAll("button").forEach(x => { x.style.borderBottom = `3px solid ${stColor(x.dataset.v)}`; });
  const has = k => AUTO.v[k] && nums(AUTO.v[k][si].slice(a, b + 1)).length > 0;
  const items = LINK_ITEMS.map(k => ({k, n: itemOf(AUTO.items, k).n}));
  if(!has(S.link.item)){ const f = LINK_ITEMS.find(has); if(f) S.link.item = f; }
  segFill("lkItem", items, S.link.item, k => { S.link.item = k; persist(); renderLink(); }, k => !has(k));
  const it = itemOf(AUTO.items, S.link.item), dec = ITEM_DEC[it.k];
  $("lkLab").checked = S.link.lab; $("lkEff").checked = S.link.eff;
  const lk = LINK_LOAD[it.k] || "TOC", sites = linkUpSites(st), q = FLOW.station[st] || [];
  const {tot, share, w} = upLoad(sites, lk, a, b), eo = effOnly(tot, share, q, a, b), dry = dryDays();
  const canEff = !!LINK_LOAD[it.k] && it.k !== "TURB";
  const riv = AUTO.v[it.k][si];
  $("lkSub").textContent = `${st} · ${it.n}(${it.u}) · 상류 측정소 ${ups(st).join("·")} · 상류 처리장 ${sites.length}곳 · 부하 항목 ${lk}${LINK_LOAD[it.k] ? "" : "(이 항목은 대응 부하가 없어 TOC 부하를 보여 줌)"}`;
  // 요약 카드
  const dSel = []; for(let d = a; d <= b; d++) dSel.push(d);
  const dd = dSel.filter(d => dry[d] && isNum(riv[d]) && isNum(eo[d]));
  const rDry = median(dd.map(d => riv[d])), eDry = median(dd.map(d => eo[d]));
  const k = [
    {k: `하천 ${it.n} 중앙값`, v: `${fmt(median(riv.slice(a, b + 1)), dec)}<small>${esc(it.u)}</small>`, s: `값 있는 날 ${nums(riv.slice(a, b + 1)).length}/${b - a + 1}`},
    {k: "하천 유량 중앙값", v: `${fmt(median(q.slice(a, b + 1)), 2)}<small>m³/s</small>`, s: (st && AUTO.st[si].flowObs || []).length + "개 관측소 합·차"},
    {k: `상류 ${lk} 부하 합 중앙값`, v: `${fmt(median(tot.slice(a, b + 1)))}<small>kg/일</small>`, s: `${sites.length}곳`},
    {k: "맑은 날 처리수 기여율(추정)", v: canEff && isNum(rDry) && isNum(eDry) ? `${fmt(eDry / rDry * 100, 0)}<small>%</small>` : "–",
      s: canEff ? `맑은 날 ${dd.length}일 · 처리수만 ${fmt(eDry, dec)} ÷ 관측 ${fmt(rDry, dec)}` : "TOC·TN·TP 에서만 계산"},
    {k: "기간 강수 합(유역 평균)", v: `${fmt(sum(WX.rain.basin.slice(a, b + 1)), 0)}<small>mm</small>`, s: `우량계 ${WX.rain.nBasin}곳 단순 평균`},
  ];
  $("lkKpi").innerHTML = k.map(x => `<div class="kpi"><div class="k">${esc(x.k)}</div><div class="v">${x.v}</div><div class="s">${esc(x.s)}</div></div>`).join("");
  // 쌓은 막대: 기간 평균 부하가 큰 처리장 LINK_TOP 곳 + 기타
  const order = sites.map((i, k2) => [i, w[k2]]).sort((x, y) => y[1] - x[1]);
  const top = order.slice(0, LINK_TOP).map(x => x[0]), rest = order.slice(LINK_TOP).map(x => x[0]);
  const series = [];
  series.push({type: "line", name: `하천 ${it.n}`, xAxisIndex: 0, yAxisIndex: 0, data: dayData(riv, a, b), showSymbol: false, lineStyle: {width: 1.5, color: stColor(st)}, itemStyle: {color: stColor(st)}, connectNulls: false});
  if(S.link.eff && canEff) series.push({type: "line", name: "처리수만으로 설명되는 농도", xAxisIndex: 0, yAxisIndex: 0, data: dayData(eo, a, b), showSymbol: false,
    lineStyle: {width: 1.2, type: "dashed", color: cssv("--eff")}, itemStyle: {color: cssv("--eff")}});
  if(S.link.lab){
    const labK = {TOC: "TOC", TN: "TN", TP: "TP"}[it.k];
    const lp = LAB.pts.map((p, i) => i).filter(i => LAB.pts[i].near === st);
    if(labK) lp.forEach((pi, k2) => { const pts = [];
      LABM.forEach((m, j) => { const ds = LAB.day[pi][j], v = LAB.v[labK][pi][j]; if(!ds || !isNum(v)) return; const d = dIdx(ds); if(d >= a && d <= b) pts.push([dTs(d), v, LAB.flag[pi][j] || ""]); });
      series.push({type: "scatter", name: `연구원 ${LAB.pts[pi].n}`, xAxisIndex: 0, yAxisIndex: 0, data: pts, symbol: ["circle", "rect", "diamond", "triangle"][k2 % 4], symbolSize: 8,
        itemStyle: {color: cssv("--lab"), borderColor: cssv("--panel"), borderWidth: 1}}); });
  }
  top.forEach((i, k2) => series.push({type: "bar", name: TMS.sites[i].n, xAxisIndex: 1, yAxisIndex: 1, stack: "load", barCategoryGap: 0, large: true,
    data: dayData(TMS.l[lk][i], a, b), itemStyle: {color: palColor(k2)}}));
  if(rest.length){ const r2 = new Array(ND).fill(null); for(let d = a; d <= b; d++){ const v = nums(rest.map(i => TMS.l[lk][i][d])); r2[d] = v.length ? v.reduce((x, y) => x + y, 0) : null; }
    series.push({type: "bar", name: `기타 ${rest.length}곳`, xAxisIndex: 1, yAxisIndex: 1, stack: "load", data: dayData(r2, a, b), itemStyle: {color: cssv("--ink-3")}}); }
  series.push({type: "bar", name: "유역 강수", xAxisIndex: 2, yAxisIndex: 2, data: dayData(WX.rain.basin, a, b), itemStyle: {color: cssv("--rain")}, barCategoryGap: 0});
  series.push({type: "line", name: "하천 유량", xAxisIndex: 2, yAxisIndex: 3, data: dayData(q, a, b), showSymbol: false, lineStyle: {width: 1.3, color: cssv("--flow")}, itemStyle: {color: cssv("--flow")}});
  const c = chart("lkChart"); c.clear();
  const gl = 64, gr = 64;
  c.setOption({textStyle: baseText(), animation: false,
    legend: {type: "scroll", top: 0, textStyle: {color: cssv("--ink-2"), fontSize: 11}},
    axisPointer: {link: [{xAxisIndex: "all"}]},
    tooltip: Object.assign(TOOLTIP(), {trigger: "axis", axisPointer: {type: "line"}, formatter: ps => { if(!ps.length) return "";
      const by = {}; ps.forEach(p => { if(p.value && p.value[1] != null) (by[p.axisIndex] = by[p.axisIndex] || []).push(p); });
      return `<b>${tipDay(ps[0].value[0])}</b><br>` + ps.filter(p => p.value && p.value[1] != null).slice(0, 14)
        .map(p => `${p.marker}${esc(p.seriesName)} <b>${fmt(p.value[1], p.seriesType === "bar" && p.seriesName !== "유역 강수" ? null : (p.seriesName === "유역 강수" ? 1 : p.seriesName === "하천 유량" ? 2 : dec))}</b>`).join("<br>"); }}),
    grid: [{left: gl, right: gr, top: 44, height: "36%"}, {left: gl, right: gr, top: "47%", height: "22%"}, {left: gl, right: gr, top: "74%", height: "17%"}],
    xAxis: [timeAxis(a, b, {gridIndex: 0, axisLabel: {show: false}}), timeAxis(a, b, {gridIndex: 1, axisLabel: {show: false}}), timeAxis(a, b, {gridIndex: 2})],
    yAxis: [axisBase({gridIndex: 0, type: "value", name: `${it.n} (${it.u})`, scale: true}),
            axisBase({gridIndex: 1, type: "value", name: `${lk} 부하 (kg/일)`}),
            axisBase({gridIndex: 2, type: "value", name: "강수 (mm)", inverse: false}),
            axisBase({gridIndex: 2, type: "value", name: "유량 (m³/s)", position: "right", splitLine: {show: false}})],
    dataZoom: [{type: "inside", xAxisIndex: [0, 1, 2]}, {type: "slider", xAxisIndex: [0, 1, 2], height: 16, bottom: 6}],
    series});
  $("lkNote").innerHTML = `처리수만으로 설명되는 농도 = 상류 처리장 ${lk} 부하 합(kg/일) × 1000 ÷ (하천 유량 m³/s × 86,400). 처리장별 ${FILL_GAP_DAYS}일 이하 빈칸은 직선으로 채우고, 처리장 부하가 기간 평균 기준 ${EFF_SHARE_MIN * 100}% 이상 들어온 날만 계산.
    <b>대시보드 간이 추정값</b>이며 하천 안 감소·유량 오차를 고려하지 않습니다. 보고서에 쓸 숫자는 분석 결과(연구 진행 → a07·m01)를 따르세요. 맑은 날 = 그날 포함 ${DRY_DAYS}일 유역 평균 강수가 모두 ${DRY_MM} mm 미만. 연구원 채수 점 = 같은 하천 ${D.meta.nearKm} km 안 지점의 채취일 값.`;
  // 표
  const wt = w.reduce((x, y) => x + y, 0) || 1;
  $("lkTbl").innerHTML = tableHtml(["처리장", "종류", "받는 측정망", `평균 ${lk} 부하(kg/일)`, "몫(%)", `평균 ${lk} 농도(mg/L)`, "평균 유량(m³/일)", "부하 있는 날"],
    order.map(([i, wv]) => { const s = TMS.sites[i]; return {cls: "click", attr: ` data-site="${esc(s.n)}"`,
      cells: [s.n, {t: s.type, cls: "l"}, {t: s.recv, cls: "l"}, fmt(wv), fmt(wv / wt * 100, 1), fmt(mean(TMS.c[lk][i].slice(a, b + 1)), ITEM_DEC[lk]), fmt(mean(TMS.q[i].slice(a, b + 1)), 0), nums(TMS.l[lk][i].slice(a, b + 1)).length]}; }));
  $("lkTbl").querySelectorAll("tr[data-site]").forEach(tr => tr.onclick = () => goTo("tms", () => { const n = tr.dataset.site; if(!S.tms.sel.includes(n)) S.tms.sel.push(n); S.tms.item = lk; S.tms.kind = "l"; }));
}
