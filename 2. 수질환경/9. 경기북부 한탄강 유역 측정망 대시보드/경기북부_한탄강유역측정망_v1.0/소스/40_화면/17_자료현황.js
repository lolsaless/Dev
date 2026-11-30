/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   [40_화면/17_자료현황.js] 자료 현황 화면
   하는 일 : 자료별 첫날·마지막 날·지점 수 표, 월별 채움률 히트맵(자동측정망 항목·처리장·유량·연구원 하천별), 확인 필요 목록(연구원 원자료 표시·방류수 0 값·무방류일·범위 밖), 빌드 경고
   주요 이름: renderQc, coverRows, QC_ITEMS
   이럴 때 고침: 채움률에 넣을 자동측정망 항목(QC_ITEMS), 표 열
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
const QC_ITEMS = ["TOC", "TN", "TP", "TURB", "EC", "DO", "WT"];
registerView({id: "qc", label: "자료 현황", render: renderQc,
  badge: () => { const n = (D.meta.warns || []).length + (D.qc.lab_flag_rows || []).length; return n ? `<span class="cnt">${n}</span>` : ""; },
  bind(){ $("qcSet").querySelectorAll("button").forEach(b => b.onclick = () => { S.qc.set = b.dataset.v; persist(); renderQc(); }); }});
const firstLast = arrs => { let f = null, l = null; arrs.forEach(a => a.forEach((v, i) => { if(isNum(v)){ if(f == null || i < f) f = i; if(l == null || i > l) l = i; } })); return [f, l]; };
function coverRows(set){
  const months = []; for(let d = 0; d < ND; d++){ const m = dStr(d).slice(0, 7); if(!months.length || months[months.length - 1].m !== m) months.push({m, a: d, b: d}); else months[months.length - 1].b = d; }
  const pct = arr => months.map(o => { let n = 0; for(let d = o.a; d <= o.b; d++) if(isNum(arr[d])) n++; return n / (o.b - o.a + 1) * 100; });
  const rows = [];
  if(set === "auto") AUTO.st.forEach((s, i) => QC_ITEMS.forEach(k => rows.push({n: `${s.n} ${itemOf(AUTO.items, k).n}`, v: pct(AUTO.v[k][i])})));
  if(set === "tms") TMS.sites.forEach((s, i) => rows.push({n: `${s.n}`, v: pct(TMS.l.TOC[i])}));
  if(set === "flow") FLOW.st.forEach((s, i) => rows.push({n: `${s.use ? "● " : ""}${s.n}`, v: pct(FLOW.v[i])}));
  if(set === "lab"){
    const lm = LABM;
    LAB.rivers.forEach(r => rows.push({n: `${r.n}(${r.pts.length})`, v: lm.map((m, j) => r.pts.filter(pi => LAB.pts[pi].now || true).filter(pi => isNum(LAB.v.TOC[pi][j])).length / r.pts.length * 100)}));
    return {rows, xs: lm};
  }
  return {rows, xs: months.map(o => o.m)};
}
function renderQc(){
  segMark("qcSet", S.qc.set);
  // 자료별 범위
  const at = firstLast(Object.values(AUTO.v).flat()), tl = firstLast(TMS.l.TOC), rl = firstLast(WX.rain.v), fl = firstLast(FLOW.v);
  const ds = i => i == null ? "–" : dStr(i);
  const tmsLast = Object.values(TMS.last).filter(Boolean).sort();
  $("qcLast").innerHTML = tableHtml(["자료", "원자료 파일(연구사업/…)", "지점·계열", "첫날", "마지막 날", "비고"], [
    {cells: ["연구원 월 채수", {t: "data_연구원/연구원_하천수질.csv", cls: "l"}, `${LAB.pts.length}지점(현행 ${LAB.pts.filter(p => p.now).length})`, mLabel(LABM[0]), mLabel(LABM[LABM.length - 1]), {t: `TOC·BOD·COD·SS·T-N·T-P·색도, 좌표 없는 지점 ${LAB.pts.filter(p => p.lat == null).length}곳`, cls: "l"}]},
    {cells: ["연구원 방류수 색도", {t: "data_연구원/연구원_처리장색도.csv", cls: "l"}, `${LAB.color.sites.length}곳`, LAB.color.rows.map(r => r[1]).sort()[0] || "–", LAB.color.rows.map(r => r[1]).sort().pop() || "–", ""]},
    {cells: ["수질자동측정망", {t: "data_tms/수질자동측정망_data.csv", cls: "l"}, `${AUTO.st.length}곳`, ds(at[0]), ds(at[1]), {t: STN.map(s => `${s} ~${AUTO.last[s]}`).join(", "), cls: "l"}]},
    {cells: ["방류수 TMS", {t: "data_tms/하수폐수측정망_data.csv", cls: "l"}, `${TMS.sites.length}곳(${D.qc.tms_scope || ""})`, ds(tl[0]), ds(tl[1]), {t: `가장 이른 마지막 날 ${tmsLast[0] || "–"}`, cls: tmsLast[0] && tmsLast[0] < (tmsLast[tmsLast.length - 1] || "") ? "l warn" : "l"}]},
    {cells: ["강수·기온", {t: "data_weather/weather_daily.csv", cls: "l"}, `우량계 ${WX.rain.st.length}곳`, ds(rl[0]), ds(rl[1]), {t: "유역 범위(BBOX) 안 HRFCO·ASOS", cls: "l"}]},
    {cells: ["하천 유량", {t: "data_weather/flow_daily.csv", cls: "l"}, `${FLOW.st.length}곳(분석용 ${FLOW.st.filter(s => s.use).length})`, ds(fl[0]), ds(fl[1]), {t: `0 만 기록: ${FLOW.st.filter(s => s.zero).map(s => s.n).join(", ") || "없음"}`, cls: "l"}]},
    {cells: ["분석 설정", {t: D.meta.cfgSrc, cls: "l"}, "", D.meta.anaStart, D.meta.anaEnd, {t: `시군 ${D.meta.sigun.join("·")}`, cls: "l"}]},
  ]);
  // 채움률
  const {rows, xs} = coverRows(S.qc.set);
  const data = []; rows.forEach((r, y) => r.v.forEach((v, x) => data.push([x, y, Math.round(v)])));
  $("qcCover").style.height = Math.max(300, rows.length * 15 + 110) + "px";
  const c = chart("qcCover"); c.clear(); c.resize();
  c.setOption({textStyle: baseText(), grid: {left: 170, right: 20, top: 10, bottom: 70},
    tooltip: Object.assign(TOOLTIP(), {formatter: p => `${esc(rows[p.data[1]].n)}<br>${mLabel(xs[p.data[0]])} <b>${p.data[2]}%</b>`}),
    xAxis: axisBase({type: "category", data: xs.map(mLabel), axisLabel: {color: cssv("--ink-2"), fontSize: 10, rotate: 45}}),
    yAxis: axisBase({type: "category", data: rows.map(r => r.n), inverse: true, axisLabel: {color: cssv("--ink-2"), fontSize: 10, interval: 0}}),
    visualMap: {min: 0, max: 100, orient: "horizontal", left: "center", bottom: 2, itemHeight: 200, itemWidth: 10, text: ["100%", "0%"], textStyle: {color: cssv("--ink-2")},
      inRange: {color: ["#f3d2d2", "#f3dc8c", "#cfe8d6", "#1d8a4a"]}},
    series: [{type: "heatmap", data, itemStyle: {borderColor: cssv("--panel"), borderWidth: 1}}]});
  // 확인 필요 목록
  const fr = D.qc.lab_flag_rows || [], t = D.qc.tms || {};
  const rowsF = fr.map(r => ({cells: ["연구원 채수", {t: r.n, cls: "l"}, mLabel(r.m), r.d || "–", {t: r.f, cls: "l warn"}, {t: flagHelp(r.f), cls: "wrap"}]}));
  rowsF.push({cells: ["방류수 TMS", "30곳 합", "", "", {t: `농도 0 값 ${t.zero || 0}건`, cls: "l"}, {t: "0 은 결측으로 봄(분석 ZERO_RULE='nan'과 같음)", cls: "wrap"}]});
  rowsF.push({cells: ["방류수 TMS", "30곳 합", "", "", {t: `무방류일 ${t.nodischarge || 0}건`, cls: "l dup"}, {t: "네 항목 농도·배출량 모두 0 → 부하·유량 0(분석 NODISCHARGE_AS_ZERO 와 같음)", cls: "wrap"}]});
  rowsF.push({cells: ["방류수 TMS", "30곳 합", "", "", {t: `기준 넘는 값 ${t.range || 0}건`, cls: "l" + (t.range ? " bad" : "")}, {t: "EFF_CAP 초과 = 입력 오류로 보고 그래프에서 뺌", cls: "wrap"}]});
  Object.entries(D.qc.auto_range || {}).forEach(([k, n]) => rowsF.push({cells: ["자동측정망", k, "", "", {t: `범위 밖 ${n}건`, cls: "l bad"}, {t: "RIVER_RANGE 밖 값은 그래프에서 뺌", cls: "wrap"}]}));
  $("qcFlags").innerHTML = tableHtml(["자료", "지점", "월", "채취일", "표시", "뜻·처리"], rowsF);
  $("qcWarn").innerHTML = (D.meta.warns || []).length ? "<b>빌드 경고</b> " + D.meta.warns.map(w => `<span class="pill warn">${esc(w)}</span>`).join(" ") : "빌드 경고 없음";
}
function flagHelp(f){
  if(/불일치/.test(f)) return "채취일 연월이 시트 연월과 다름 — 원본 연도 오타 가능성. 값은 시트 월에 넣음";
  if(/코드없음/.test(f)) return "좌표 목록에 없는 지점 이름 — 지도에 안 보임(지점별_위도경도_목록에 추가하면 연결)";
  if(/범위밖/.test(f)) return "값이 설정 범위 밖 — 원본 확인 필요(값은 그대로 둠)";
  if(/채수안함|날짜없음/.test(f)) return "채수하지 않은 달";
  return "원본 확인 필요";
}
