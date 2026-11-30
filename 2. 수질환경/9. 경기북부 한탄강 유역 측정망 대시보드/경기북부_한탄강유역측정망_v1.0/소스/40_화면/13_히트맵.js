/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   [40_화면/13_히트맵.js] 지점 × 월 히트맵 화면
   하는 일 : 연구원 채수 지점(하천별, 상류→하류)을 세로, 월을 가로로 놓고 측정값 또는 지점 평균 대비 %로 색칠. 칸을 누르면 채수 추이로 이동
   주요 이름: renderHeat, HEAT_ROW, HEAT_REL
   이럴 때 고침: 칸 높이(HEAT_ROW), 평균 대비 색 범위(HEAT_REL)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
const HEAT_ROW = 17, HEAT_REL = [50, 150];
registerView({id: "heat", label: "히트맵", render: renderHeat, bind(){
  $("hmRiver").onchange = e => { S.heat.river = e.target.value; persist(); renderHeat(); };
  $("hmMode").querySelectorAll("button").forEach(b => b.onclick = () => { S.heat.mode = b.dataset.v; persist(); renderHeat(); });
}});
function renderHeat(){
  const it = itemOf(LAB.items, S.heat.item), dec = ITEM_DEC[it.k], mr = monthRange(), rel = S.heat.mode === "rel";
  $("hmRiver").innerHTML = ['<option value="전체">전체(하천별)</option>'].concat(LAB.rivers.map(r => `<option value="${esc(r.n)}"${r.n === S.heat.river ? " selected" : ""}>${esc(r.n)} (${r.pts.length})</option>`)).join("");
  if(S.heat.river === "전체") $("hmRiver").value = "전체";
  segFill("hmItem", LAB.items, it.k, k => { S.heat.item = k; persist(); renderHeat(); });
  segMark("hmMode", S.heat.mode);
  const rivs = S.heat.river === "전체" ? LAB.rivers : LAB.rivers.filter(r => r.n === S.heat.river);
  const rows = []; rivs.forEach(r => profPts(r.n).forEach(i => rows.push(i)));
  const yl = rows.map(i => `${LAB.pts[i].n}`), xl = mr.map(j => mLabel(LABM[j]));
  const data = [], all = [];
  rows.forEach((pi, y) => { const pm = mean(mr.map(j => LAB.v[it.k][pi][j]));
    mr.forEach((j, x) => { const v = LAB.v[it.k][pi][j]; if(!isNum(v)) return; const val = rel ? (pm ? v / pm * 100 : null) : v; all.push(val); data.push([x, y, val, v]); }); });
  const rg = rel ? {lo: HEAT_REL[0], hi: HEAT_REL[1]} : concRange(all);
  $("hmSub").textContent = `${it.n}(${it.u}) · ${rows.length}지점 × ${mr.length}개월 · 색 ${rel ? "지점 평균 대비 50%(파랑)~150%(빨강)" : `${fmt(rg.lo, dec)} ~ ${fmt(rg.hi, dec)}+(상위 5% 넘으면 같은 빨강)`}`;
  $("hmChart").style.height = Math.max(320, rows.length * HEAT_ROW + 110) + "px";
  const c = chart("hmChart"); c.clear(); c.resize();
  const rivOf = i => LAB.pts[i].r;
  c.setOption({textStyle: baseText(), grid: {left: 120, right: 30, top: 10, bottom: 80},
    tooltip: Object.assign(TOOLTIP(), {formatter: p => { const [x, y, val, v] = p.data, pi = rows[y], j = mr[x];
      return `<b>${esc(LAB.pts[pi].n)}</b> (${esc(rivOf(pi))})<br>${mLabel(LABM[j])} ${LAB.day[pi][j] || ""}<br>${esc(it.n)} <b>${fmt(v, dec)}</b> ${esc(it.u)}${rel ? ` · 평균 대비 ${fmt(val, 0)}%` : ""}${LAB.flag[pi][j] ? `<br>⚑ ${esc(LAB.flag[pi][j])}` : ""}`; }}),
    xAxis: axisBase({type: "category", data: xl, splitArea: {show: false}, axisLabel: {color: cssv("--ink-2"), fontSize: 10, rotate: 45, interval: xl.length > 24 ? 1 : 0}}),
    yAxis: axisBase({type: "category", data: yl, inverse: true, axisLabel: {color: cssv("--ink-2"), fontSize: 10.5, interval: 0,
      formatter: (v, k) => (k === 0 || rivOf(rows[k]) !== rivOf(rows[k - 1])) && S.heat.river === "전체" ? `{r|${rivOf(rows[k])}} ${v}` : v,
      rich: {r: {color: cssv("--accent"), fontWeight: "bold", fontSize: 10}}}}),
    visualMap: {min: rg.lo, max: rg.hi, calculable: false, orient: "horizontal", left: "center", bottom: 4, itemHeight: 220, itemWidth: 10,
      text: [rel ? "150%" : fmt(rg.hi, dec) + "+", rel ? "50%" : fmt(rg.lo, dec)], textStyle: {color: cssv("--ink-2")},
      inRange: {color: rel ? ["#2a6bc9", "#9fc2ee", "#f0efec", "#f0a080", "#c2412d"] : CONC_STOPS}, dimension: 2},
    series: [{type: "heatmap", data, itemStyle: {borderColor: cssv("--panel"), borderWidth: 1}, emphasis: {itemStyle: {borderColor: cssv("--ink"), borderWidth: 1.5}}}]});
  c.off("click");
  c.on("click", p => { const pi = rows[p.data[1]], n = LAB.pts[pi].n; goTo("lab", () => { if(!S.lab.sel.includes(n)) S.lab.sel.push(n); S.lab.item = it.k; }); });
}
