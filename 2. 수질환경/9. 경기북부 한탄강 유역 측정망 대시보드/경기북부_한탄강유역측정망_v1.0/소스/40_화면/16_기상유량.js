/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   [40_화면/16_기상유량.js] 기상·유량 화면
   하는 일 : 유역 평균 강수(막대)·고른 우량계·기온(선), 연도×월 강수 합 표, 유량 관측소 고르기와 일 유량 선(로그 눈금)
   주요 이름: renderWx, flowGroups
   이럴 때 고침: 강수 표 형식, 유량 관측소 묶음 방식(flowGroups)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
registerView({id: "wx", label: "기상·유량", render: renderWx, bind(){
  $("wxRain").onchange = e => { S.wx.rain = e.target.value; persist(); renderWx(); };
  $("flLog").onchange = e => { S.wx.log = e.target.checked; persist(); renderWx(); };
}});
function flowGroups(){
  const use = FLOW.st.filter(s => s.use), zero = FLOW.st.filter(s => s.zero && !s.use), rest = FLOW.st.filter(s => !s.use && !s.zero);
  const it = s => ({key: s.c, label: s.n, x: s.c});
  return [{name: "분석에 쓰는 관측소", items: use.map(it)}, {name: "그 밖(유역 범위 안)", items: rest.map(it)}, {name: "0 만 기록", items: zero.map(it)}].filter(g => g.items.length);
}
function renderWx(){
  const [a, b] = dayRange();
  $("wxRain").innerHTML = '<option value="">(유역 평균만)</option>' + WX.rain.st.map(s => `<option value="${esc(s.c)}"${s.c === S.wx.rain ? " selected" : ""}>${esc(s.n)} (${esc(s.src)})</option>`).join("");
  $("wxSub").textContent = `유역 평균 = 우량계 ${WX.rain.nBasin}곳 단순 평균 · 기온 = ${WX.ta.st.map(s => s.n).join("·")} 평균 · 기간 강수 합 ${fmt(sum(WX.rain.basin.slice(a, b + 1)), 0)} mm`;
  const ri = WX.rain.st.findIndex(s => s.c === S.wx.rain);
  const series = [{type: "bar", name: "유역 평균 강수", data: dayData(WX.rain.basin, a, b), itemStyle: {color: cssv("--rain")}, barCategoryGap: 0}];
  if(ri >= 0) series.push({type: "line", name: WX.rain.st[ri].n + " 강수", data: dayData(WX.rain.v[ri], a, b), showSymbol: false, step: "middle", lineStyle: {width: 1, color: cssv("--s7")}, itemStyle: {color: cssv("--s7")}});
  series.push({type: "line", name: "기온(평균)", yAxisIndex: 1, data: dayData(WX.ta.mean, a, b), showSymbol: false, lineStyle: {width: 1.2, color: cssv("--s2")}, itemStyle: {color: cssv("--s2")}});
  const c = chart("wxChart"); c.clear();
  c.setOption({textStyle: baseText(), animation: false, legend: {top: 0, textStyle: {color: cssv("--ink-2")}}, grid: {left: 56, right: 56, top: 34, bottom: 54},
    tooltip: Object.assign(TOOLTIP(), {trigger: "axis", formatter: ps => `<b>${tipDay(ps[0].value[0])}</b><br>` + ps.map(p => `${p.marker}${esc(p.seriesName)} <b>${fmt(p.value[1], 1)}</b>`).join("<br>")}),
    xAxis: timeAxis(a, b), yAxis: [axisBase({type: "value", name: "강수 (mm)"}), axisBase({type: "value", name: "기온 (℃)", position: "right", splitLine: {show: false}})],
    dataZoom: [{type: "inside"}, {type: "slider", height: 16, bottom: 6}], series});
  // 연도×월 강수 합
  const byYm = {};
  for(let d = 0; d < ND; d++){ const m = dStr(d).slice(0, 7); const o = byYm[m] = byYm[m] || {s: 0, n: 0, miss: 0}; const v = WX.rain.basin[d]; if(isNum(v)){ o.s += v; o.n++; } else o.miss++; }
  const yrs = [...new Set(Object.keys(byYm).map(m => m.slice(0, 4)))];
  $("wxTbl").innerHTML = tableHtml(["연도"].concat([...Array(12)].map((_, k) => (k + 1) + "월"), ["합계"]), yrs.map(y => { let t = 0, any = false;
    const cells = [...Array(12)].map((_, k) => { const o = byYm[`${y}-${String(k + 1).padStart(2, "0")}`]; if(!o) return "";
      const dim = new Date(Date.UTC(+y, k + 1, 0)).getUTCDate(), short = dim - o.n - o.miss;   // short = 자료 끝 뒤라 아직 없는 날
      t += o.s; any = true; return {t: fmt(o.s, 0), cls: o.miss || short ? "warn" : "", title: o.miss ? `빠진 날 ${o.miss}일` : short ? `자료 끝(${dStr(ND - 1)})까지만 합` : ""}; });
    return {cells: [y + "년"].concat(cells, [any ? fmt(t, 0) : ""])}; }));
  // 유량
  const sel = new Set(S.wx.flow), color = cd => { const k = S.wx.flow.indexOf(cd); return k < 0 ? null : palColor(k); };
  S.wx.closed = S.wx.closed || {};
  pickList($("flPick"), flowGroups(), sel, S.wx.closed, color, () => { S.wx.flow = S.wx.flow.filter(x => sel.has(x)).concat([...sel].filter(x => !S.wx.flow.includes(x))); persist(); renderWx(); },
    [{label: "모두 끄기", fn: () => sel.clear()}, {label: "분석용만", fn: () => { sel.clear(); FLOW.st.filter(s => s.use).forEach(s => sel.add(s.c)); }}]);
  $("flLog").checked = !!S.wx.log;
  const fc = chart("flChart"); fc.clear();
  fc.setOption({textStyle: baseText(), animation: false, legend: {type: "scroll", top: 0, textStyle: {color: cssv("--ink-2")}}, grid: {left: 60, right: 24, top: 34, bottom: 54},
    tooltip: Object.assign(TOOLTIP(), {trigger: "axis", formatter: ps => `<b>${tipDay(ps[0].value[0])}</b><br>` + ps.map(p => `${p.marker}${esc(p.seriesName)} <b>${fmt(p.value[1], 2)}</b>`).join("<br>")}),
    xAxis: timeAxis(a, b), yAxis: axisBase({type: S.wx.log ? "log" : "value", name: "유량 (m³/s)"}),
    dataZoom: [{type: "inside"}, {type: "slider", height: 16, bottom: 6}],
    series: S.wx.flow.map((cd, k) => { const i = FLOW.st.findIndex(s => s.c === cd); if(i < 0) return null; let v = FLOW.v[i]; if(S.wx.log) v = v.map(x => isNum(x) && x > 0 ? x : null);
      return {type: "line", name: (FLOW.st[i].use ? "● " : "") + FLOW.st[i].n, data: dayData(v, a, b), showSymbol: false, lineStyle: {width: 1.2}, itemStyle: {color: palColor(k)}}; }).filter(Boolean)});
}
