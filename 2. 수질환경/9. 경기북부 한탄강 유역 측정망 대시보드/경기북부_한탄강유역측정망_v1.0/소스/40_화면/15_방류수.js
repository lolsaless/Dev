/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   [40_화면/15_방류수.js] 방류수 TMS 화면
   하는 일 : 받는 측정망별 처리장 고르기, 일 농도·부하·유량 선(7일 이동평균·로그 눈금), 요일별 평균 막대, 30곳 요약표(누르면 고르기), 연구원 방류수 색도 그래프
   주요 이름: renderTms, roll7, TMS_KIND, TMS_MAX_LINES
   이럴 때 고침: 한 번에 그릴 처리장 수(TMS_MAX_LINES), 요약표 열, 이동평균 일수(roll7)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
const TMS_MAX_LINES = 12;
const TMS_KIND = {c: {n: "농도", u: "mg/L"}, l: {n: "부하", u: "kg/일"}, q: {n: "유량", u: "m³/일"}};
registerView({id: "tms", label: "방류수 TMS", render: renderTms, bind(){
  $("tmKind").querySelectorAll("button").forEach(b => b.onclick = () => { S.tms.kind = b.dataset.v; persist(); renderTms(); });
  $("tmRoll").onchange = e => { S.tms.roll = e.target.checked; persist(); renderTms(); };
  $("tmLog").onchange = e => { S.tms.log = e.target.checked; persist(); renderTms(); };
  $("tmColorAll").onchange = e => { S.tms.colorAll = e.target.checked; persist(); renderTms(); };
}});
/* 7일 이동평균(그날 포함 앞 6일, 값이 4일 이상일 때만) */
function roll7(a){ const o = new Array(a.length).fill(null);
  for(let i = 0; i < a.length; i++){ let s = 0, n = 0; for(let k = 0; k < 7 && i - k >= 0; k++){ const v = a[i - k]; if(isNum(v)){ s += v; n++; } } if(n >= 4) o[i] = s / n; } return o; }
const tmsSeries = (i, item, kind) => kind === "q" ? TMS.q[i] : TMS[kind][item][i];
function renderTms(){
  const [a, b] = dayRange(), it = itemOf(TMS.items, S.tms.item), kind = S.tms.kind, K = TMS_KIND[kind];
  const dec = kind === "c" ? ITEM_DEC[it.k] : kind === "q" ? 0 : null;
  segFill("tmItem", TMS.items, it.k, k => { S.tms.item = k; persist(); renderTms(); });
  segMark("tmKind", kind); $("tmRoll").checked = S.tms.roll; $("tmLog").checked = S.tms.log;
  $("tmItem").querySelectorAll("button").forEach(x => x.disabled = kind === "q");
  const sel = new Set(S.tms.sel), color = n => { const k = S.tms.sel.indexOf(n); return k < 0 ? null : palColor(k); };
  const groups = STN.concat([...new Set(TMS.sites.map(s => s.recv))].filter(r => !STN.includes(r))).map(r => ({name: `→ ${r}`, items: TMS.sites.filter(s => s.recv === r).map(s => ({key: s.n, label: s.n, x: s.type}))})).filter(g => g.items.length);
  pickList($("tmPick"), groups, sel, S.tms.closed, color, () => {
    S.tms.sel = S.tms.sel.filter(n => sel.has(n)).concat([...sel].filter(n => !S.tms.sel.includes(n))); persist(); renderTms(); },
    [{label: "모두 끄기", fn: () => sel.clear()}, {label: "하수처리장만", fn: () => { sel.clear(); TMS.sites.filter(s => s.type === "하수").forEach(s => sel.add(s.n)); }}]);
  const names = S.tms.sel.slice(0, TMS_MAX_LINES);
  $("tmSub").textContent = `${kind === "q" ? "" : it.n + " "}${K.n}(${K.u}) · ${names.length}곳` + (S.tms.sel.length > TMS_MAX_LINES ? ` — ${TMS_MAX_LINES}곳까지만 그림` : "") + " · 유량 = 배출량 ÷ 농도로 역산";
  const c = chart("tmChart"); c.clear();
  const series = names.map((n, k) => { const i = TMSI[n]; let v = tmsSeries(i, it.k, kind); if(S.tms.roll) v = roll7(v);
    if(S.tms.log) v = v.map(x => isNum(x) && x > 0 ? x : null);
    return {type: "line", name: n, data: dayData(v, a, b), showSymbol: false, lineStyle: {width: S.tms.roll ? 1.8 : 1.1}, itemStyle: {color: palColor(k)}, connectNulls: false}; });
  c.setOption({textStyle: baseText(), animation: false, legend: {type: "scroll", top: 0, textStyle: {color: cssv("--ink-2")}},
    grid: {left: 64, right: 24, top: 34, bottom: 54},
    tooltip: Object.assign(TOOLTIP(), {trigger: "axis", formatter: ps => `<b>${tipDay(ps[0].value[0])}</b><br>` + ps.map(p => `${p.marker}${esc(p.seriesName)} <b>${fmt(p.value[1], dec)}</b>`).join("<br>")}),
    xAxis: timeAxis(a, b), yAxis: axisBase({type: S.tms.log ? "log" : "value", name: `${kind === "q" ? "" : it.n + " "}${K.n} (${K.u})`}),
    dataZoom: [{type: "inside"}, {type: "slider", height: 16, bottom: 6}], series});
  // 요일 리듬
  const w = chart("tmWeek"); w.clear();
  const wk = [1, 2, 3, 4, 5, 6, 0];
  w.setOption({textStyle: baseText(), legend: {show: false}, grid: {left: 64, right: 24, top: 34, bottom: 26},
    title: {text: `요일별 평균(${K.u})`, left: "center", top: 4, textStyle: {fontSize: 12, color: cssv("--ink-2"), fontWeight: 600}},
    tooltip: Object.assign(TOOLTIP(), {trigger: "axis"}),
    xAxis: axisBase({type: "category", data: wk.map(d => WEEK[d])}), yAxis: axisBase({type: "value"}),
    series: names.map((n, k) => { const i = TMSI[n], v = tmsSeries(i, it.k, kind);
      return {type: "bar", name: n, itemStyle: {color: palColor(k)}, data: wk.map(dw => { const o = []; for(let d = a; d <= b; d++) if(dWeek(d) === dw) o.push(v[d]); const m = mean(o); return m == null ? null : +m.toFixed(dec ?? 3); })}; })});
  // 요약표
  $("tmTbl").innerHTML = tableHtml(["처리장", "받는 측정망", "종류", "시설용량(m³/일)", "공정", `${it.n} 농도 있는 날`, "무방류일", `평균 ${it.n}(mg/L)`, `중앙 ${it.n}`, `최대 ${it.n}`, `평균 ${it.n} 부하(kg/일)`, "평균 유량(m³/일)", "가동률"],
    TMS.sites.map((s, i) => { const cv = TMS.c[it.k][i].slice(a, b + 1), qv = mean(TMS.q[i].slice(a, b + 1)), nod = TMS.nod[i].filter(d => d >= a && d <= b).length, u = s.cap && qv != null ? qv / s.cap * 100 : null;
      return {cls: "click" + (sel.has(s.n) ? " grp" : ""), attr: ` data-site="${esc(s.n)}"`, cells: [{html: (sel.has(s.n) ? `<span class="dot" style="background:${color(s.n)}"></span>` : "") + esc(s.n)}, {t: s.recv, cls: "l"}, {t: s.type, cls: "l"},
        fmt(s.cap, 0), {t: s.proc || "", cls: "l"}, nums(cv).length, {t: nod, cls: nod ? "dup" : ""}, fmt(mean(cv), ITEM_DEC[it.k]), fmt(median(cv), ITEM_DEC[it.k]), fmt(nums(cv).length ? Math.max(...nums(cv)) : null, ITEM_DEC[it.k]),
        fmt(mean(TMS.l[it.k][i].slice(a, b + 1))), fmt(qv, 0), {t: u == null ? "–" : fmt(u, 0) + "%", cls: u != null && u > 100 ? "warn" : ""}]}; }));
  $("tmTbl").querySelectorAll("tr[data-site]").forEach(tr => tr.onclick = () => { const n = tr.dataset.site, k = S.tms.sel.indexOf(n); k < 0 ? S.tms.sel.push(n) : S.tms.sel.splice(k, 1); persist(); renderTms(); });
  // 연구원 방류수 색도
  const col = LAB.color, cc = chart("tmColor"); cc.clear();
  const t0 = S.tms.colorAll ? null : dTs(a), t1 = S.tms.colorAll ? null : dTs(b);
  const cs = col.sites.map((n, k) => ({type: "line", name: n, symbolSize: 5, itemStyle: {color: palColor(k)}, lineStyle: {width: 1.3},
    data: col.rows.filter(r => r[0] === k).map(r => [Date.parse(r[1] + "T00:00:00Z"), r[2]]).filter(p => t0 == null || (p[0] >= t0 && p[0] <= t1)).sort((x, y) => x[0] - y[0])}));
  $("tmColorSub").textContent = `${col.rows.length}건 · 연구원_처리장색도.csv` + (S.tms.colorAll ? " · 전체 기간" : " · 위 기간만");
  cc.setOption({textStyle: baseText(), legend: {type: "scroll", top: 0, textStyle: {color: cssv("--ink-2")}}, grid: {left: 54, right: 24, top: 34, bottom: 30},
    tooltip: Object.assign(TOOLTIP(), {trigger: "item", formatter: p => `${p.marker}${esc(p.seriesName)}<br>${tipDay(p.value[0])} <b>${fmt(p.value[1], 0)}</b> 도`}),
    xAxis: axisBase({type: "time", axisLabel: {color: cssv("--ink-2"), fontSize: 11, hideOverlap: true, formatter: {year: "{yyyy}년", month: "{yy}년 {M}월", day: "{M}.{d}"}}, splitLine: {show: false}}),
    yAxis: axisBase({type: "value", name: "색도(도)"}), series: cs});
}
