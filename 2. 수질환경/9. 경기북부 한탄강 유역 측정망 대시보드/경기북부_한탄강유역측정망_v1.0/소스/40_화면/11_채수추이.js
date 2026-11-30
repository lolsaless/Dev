/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   [40_화면/11_채수추이.js] 연구원 월 채수 추이 화면
   하는 일 : 하천별 지점 고르기 목록, 고른 지점의 월별 선 그래프(등급선·로그 눈금), 지점별 통계(평균·등급·Mann-Kendall), 월×지점 값 표(원자료 표시 칸 노랑)
   주요 이름: renderLab, labColor, LAB_MAX_LINES
   이럴 때 고침: 한 번에 그릴 지점 수(LAB_MAX_LINES), 통계표 열, 값 표 모양
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
const LAB_MAX_LINES = 16;
registerView({id: "lab", label: "채수 추이", render: renderLab, bind(){
  $("lbGrade").onchange = e => { S.lab.grade = e.target.checked; persist(); renderLab(); };
  $("lbLog").onchange = e => { S.lab.log = e.target.checked; persist(); renderLab(); };
  $("lbCopy").onclick = () => copyTable("lbTbl");
}});
const labColor = n => { const k = S.lab.sel.indexOf(n); return k < 0 ? null : palColor(k); };
function renderLab(){
  const it = itemOf(LAB.items, S.lab.item), dec = ITEM_DEC[it.k], mr = monthRange();
  segFill("lbItem", LAB.items, it.k, k => { S.lab.item = k; persist(); renderLab(); });
  $("lbGrade").checked = S.lab.grade; $("lbLog").checked = S.lab.log;
  $("lbGrade").disabled = !D.grades.v[it.k];
  // 고르기 목록
  const sel = new Set(S.lab.sel);
  const groups = LAB.rivers.map(r => ({name: r.n, items: r.pts.map(i => { const p = LAB.pts[i];
    return {key: p.n, label: p.n, x: (p.near ? "▲" + p.near + " " : "") + (p.now ? "" : "중단"), off: !p.now}; })}));
  pickList($("lbPick"), groups, sel, S.lab.closed, labColor, () => {
    S.lab.sel = S.lab.sel.filter(n => sel.has(n)).concat([...sel].filter(n => !S.lab.sel.includes(n))); persist(); renderLab(); },
    [{label: "모두 끄기", fn: () => sel.clear()},
     {label: "자동측정소 근처", fn: () => { sel.clear(); LAB.pts.filter(p => p.near).forEach(p => sel.add(p.n)); }},
     {label: "묶음 접기", fn: () => LAB.rivers.forEach(r => S.lab.closed[r.n] = true)},
     {label: "펼치기", fn: () => LAB.rivers.forEach(r => S.lab.closed[r.n] = false)}]);
  const names = S.lab.sel.slice(0, LAB_MAX_LINES);
  $("lbSub").textContent = `${it.n}(${it.u}) · ${names.length}지점 · ${mr.length}개월` + (S.lab.sel.length > LAB_MAX_LINES ? ` — ${LAB_MAX_LINES}지점까지만 그림` : "") + " · 묶음 이름을 Shift+클릭 = 묶음 전체 켜기/끄기";
  const c = chart("lbChart"); c.clear();
  if(!names.length || !mr.length){ c.setOption({title: {text: "왼쪽에서 지점을 고르세요", left: "center", top: "middle", textStyle: {color: cssv("--ink-3"), fontSize: 14}}}); $("lbStat").innerHTML = ""; $("lbTbl").innerHTML = ""; return; }
  const cats = mr.map(j => LABM[j]);
  const series = names.map((n, k) => { const pi = LABP[n];
    return {type: "line", name: n, connectNulls: false, symbol: "circle", symbolSize: 6, lineStyle: {width: 1.8}, itemStyle: {color: palColor(k)},
      data: mr.map(j => { const v = LAB.v[it.k][pi][j]; return {value: S.lab.log && isNum(v) && v <= 0 ? null : v, f: LAB.flag[pi][j], d: LAB.day[pi][j]}; })}; });
  if(S.lab.grade && D.grades.v[it.k]) series[0].markLine = gradeLines(it.k);
  c.setOption({textStyle: baseText(), color: names.map((n, k) => palColor(k)),
    legend: {type: "scroll", top: 0, textStyle: {color: cssv("--ink-2")}},
    grid: {left: 56, right: 24, top: 36, bottom: 56},
    tooltip: Object.assign(TOOLTIP(), {trigger: "axis", formatter: ps => `<b>${mLabel(cats[ps[0].dataIndex])}</b><br>` + ps.map(p => {
      const d = p.data || {}; return `${p.marker}${esc(p.seriesName)} <b>${fmt(d.value, dec)}</b>${d.d ? ` <small>${d.d}</small>` : ""}${d.f ? ` <span style="color:${cssv("--warn")}">⚑${esc(d.f)}</span>` : ""}`; }).join("<br>")}),
    xAxis: axisBase({type: "category", data: cats.map(mLabel), boundaryGap: false}),
    yAxis: axisBase({type: S.lab.log ? "log" : "value", name: `${it.n} (${it.u})`, scale: !S.lab.log}),
    dataZoom: [{type: "inside"}, {type: "slider", height: 18, bottom: 8}], series});
  // 통계표
  $("lbStat").innerHTML = tableHtml(["지점", "하천", "n", "평균", "중앙", "최소", "최대", "최근", "평균 등급", "경향(Mann-Kendall)", "Sen 기울기/년"],
    names.map((n, k) => { const pi = LABP[n], v = mr.map(j => LAB.v[it.k][pi][j]), m = mean(v), g = gradeOf(it.k, m), mk = mannKendall(v, cats);
      let lastJ = -1; v.forEach((x, j) => { if(isNum(x)) lastJ = j; });
      return {cells: [{html: `<span class="dot" style="background:${palColor(k)}"></span>${esc(n)}`}, {t: LAB.pts[pi].r, cls: "l"}, nums(v).length, fmt(m, dec), fmt(median(v), dec),
        fmt(Math.min(...nums(v)), dec), fmt(Math.max(...nums(v)), dec), lastJ >= 0 ? `${fmt(v[lastJ], dec)} (${mLabel(cats[lastJ])})` : "–",
        g == null ? "–" : GRADE_TXT[g], {t: trendTxt(mk), cls: mk.ok && mk.p < 0.05 ? (mk.slopeYr > 0 ? "warn" : "ok") : ""}, mk.ok ? fmt(mk.slopeYr, dec + 1) : "–"]}; }));
  // 값 표
  $("lbTbl").innerHTML = tableHtml(["월"].concat(names), cats.map((m, r) => ({cells: [mLabel(m)].concat(names.map(n => { const pi = LABP[n], j = mr[r], v = LAB.v[it.k][pi][j], f = LAB.flag[pi][j];
    return {t: fmt(v, dec), cls: f ? "warn" : "", title: (LAB.day[pi][j] || "") + (f ? " · " + f : "")}; }))})));
}
