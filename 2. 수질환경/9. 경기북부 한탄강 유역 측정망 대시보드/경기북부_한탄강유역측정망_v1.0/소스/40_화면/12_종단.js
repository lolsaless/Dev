/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   [40_화면/12_종단.js] 상류 → 하류 종단 화면
   하는 일 : 한 하천의 채수 지점을 종단순서(설정/종단순서.csv)대로 놓고 기간 평균·최소~최대 띠 / 연도별 평균 / 고른 달 선을 그림. 합류하는 지류(종단순서.csv 의 합류하천·합류위치)는 ◆ 로 표시. 지점별 표(바로 위 지점 대비 변화)
   주요 이름: renderProf, profPts, PF_UP_PCT, PF_MONTHS_DEF
   이럴 때 고침: '크게 오름' 기준(PF_UP_PCT, 기본 30%), 고른 달 기본 개수(PF_MONTHS_DEF)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
const PF_UP_PCT = 30, PF_MONTHS_DEF = 4;
registerView({id: "prof", label: "종단", render: renderProf, bind(){
  $("pfRiver").onchange = e => { S.prof.river = e.target.value; persist(); renderProf(); };
  $("pfMode").querySelectorAll("button").forEach(b => b.onclick = () => { S.prof.mode = b.dataset.v; persist(); renderProf(); });
  $("pfGrade").onchange = e => { S.prof.grade = e.target.checked; persist(); renderProf(); };
}});
const profPts = rv => (LAB.rivers.find(r => r.n === rv) || {pts: []}).pts.slice().sort((a, b) => LAB.pts[a].ord - LAB.pts[b].ord);
function renderProf(){
  const it = itemOf(LAB.items, S.prof.item), dec = ITEM_DEC[it.k], mr = monthRange();
  const rivs = LAB.rivers.slice().sort((a, b) => b.pts.length - a.pts.length || a.n.localeCompare(b.n, "ko"));
  $("pfRiver").innerHTML = rivs.map(r => `<option value="${esc(r.n)}"${r.n === S.prof.river ? " selected" : ""}>${esc(r.n)} (${r.pts.length}지점)</option>`).join("");
  segFill("pfItem", LAB.items, it.k, k => { S.prof.item = k; persist(); renderProf(); });
  segMark("pfMode", S.prof.mode); $("pfGrade").checked = S.prof.grade;
  const P = profPts(S.prof.river), cats = P.map(i => LAB.pts[i].n);
  const tribs = LAB.rivers.filter(r => r.join === S.prof.river && r.joinAt != null);
  // 고른 달
  const avail = mr.map(j => LABM[j]);
  if(S.prof.mode === "month"){
    let ms = S.prof.months.filter(m => avail.includes(m)); if(!ms.length) ms = avail.slice(-PF_MONTHS_DEF); S.prof.months = ms;
    $("pfMonths").hidden = false;
    $("pfMonths").innerHTML = '<span class="lbl">달</span>' + avail.map(m => `<button class="chip${ms.includes(m) ? " on" : ""}" data-m="${m}">${mLabel(m)}</button>`).join("");
    $("pfMonths").querySelectorAll("[data-m]").forEach(b => b.onclick = () => { const m = b.dataset.m, k = S.prof.months.indexOf(m);
      k < 0 ? S.prof.months.push(m) : S.prof.months.splice(k, 1); S.prof.months.sort(); persist(); renderProf(); });
  } else $("pfMonths").hidden = true;
  $("pfSub").textContent = `${S.prof.river} · ${it.n}(${it.u}) · ${P.length}지점 · ${mr.length}개월` + (P.length < 2 ? " — 지점이 하나뿐이라 종단을 그릴 수 없습니다" : "");
  const vOf = (pi, js) => js.map(j => LAB.v[it.k][pi][j]);
  const series = [];
  const near = P.map(i => LAB.pts[i].near);
  const mpOf = vals => ({symbol: "triangle", symbolSize: 12, symbolOffset: [0, -16], itemStyle: {color: cssv("--ink-2")}, silent: true,
    label: {show: true, formatter: p => p.name, position: "top", fontSize: 10, color: cssv("--ink-2")},
    data: near.map((n, x) => n && isNum(vals[x]) ? {name: n, coord: [x, vals[x]]} : null).filter(Boolean)});
  if(S.prof.mode === "mean"){
    const mn = P.map(i => { const v = nums(vOf(i, mr)); return v.length ? Math.min(...v) : null; }), mx = P.map(i => { const v = nums(vOf(i, mr)); return v.length ? Math.max(...v) : null; });
    series.push({type: "line", name: "최소", data: mn, stack: "band", symbol: "none", lineStyle: {opacity: 0}, silent: true, tooltip: {show: false}});
    series.push({type: "line", name: "최소~최대", data: mx.map((x, k) => isNum(x) && isNum(mn[k]) ? x - mn[k] : null), stack: "band", symbol: "none", lineStyle: {opacity: 0},
      areaStyle: {color: cssv("--accent-soft"), opacity: .9}, silent: true, tooltip: {show: false}});
    const mv = P.map(i => mean(vOf(i, mr)));
    series.push({type: "line", name: "기간 평균", data: mv, symbolSize: 8, lineStyle: {width: 2.4}, itemStyle: {color: cssv("--accent")}, markPoint: mpOf(mv)});
    series.push({type: "line", name: "중앙값", data: P.map(i => median(vOf(i, mr))), symbolSize: 5, lineStyle: {width: 1.2, type: "dashed"}, itemStyle: {color: cssv("--ink-3")}});
  } else if(S.prof.mode === "year"){
    const yrs = [...new Set(mr.map(j => LABM[j].slice(0, 4)))];
    yrs.forEach((y, k) => { const js = mr.filter(j => LABM[j].startsWith(y));
      const yv = P.map(i => mean(vOf(i, js)));
      series.push({type: "line", name: `${y}년(${js.length}개월)`, data: yv, symbolSize: 7, lineStyle: {width: 2}, itemStyle: {color: palColor(k)}, markPoint: k === 0 ? mpOf(yv) : undefined}); });
  } else {
    S.prof.months.forEach((m, k) => { const j = LABM.indexOf(m);
      const ov = P.map(i => LAB.v[it.k][i][j]);
      series.push({type: "line", name: mLabel(m), data: ov, symbolSize: 7, lineStyle: {width: 2}, itemStyle: {color: palColor(k)}, connectNulls: false, markPoint: k === 0 ? mpOf(ov) : undefined}); });
  }
  tribs.forEach((r, k) => { const at = P.findIndex(i => LAB.pts[i].ord >= r.joinAt); const x = at < 0 ? P.length - 1 : at;
    const last = r.pts.slice().sort((a, b) => LAB.pts[b].ord - LAB.pts[a].ord)[0];
    series.push({type: "scatter", name: `지류 ${r.n}(${LAB.pts[last].n})`, symbol: "diamond", symbolSize: 12, itemStyle: {color: palColor(8 + k)},
      data: [[x, mean(vOf(last, mr))]], label: {show: true, formatter: r.n, position: "right", fontSize: 10}}); });
  if(S.prof.grade && D.grades.v[it.k] && series.length) series[series.length - 1].markLine = gradeLines(it.k);
  const c = chart("pfChart"); c.clear();
  c.setOption({textStyle: baseText(), legend: {top: 0, textStyle: {color: cssv("--ink-2")}, data: series.filter(s => s.name !== "최소").map(s => s.name)},
    grid: {left: 56, right: 30, top: 40, bottom: 70},
    tooltip: Object.assign(TOOLTIP(), {trigger: "axis", formatter: ps => `<b>${esc(cats[ps[0].dataIndex] || "")}</b><br>` + ps.filter(p => p.seriesName !== "최소" && p.seriesName !== "최소~최대")
      .map(p => `${p.marker}${esc(p.seriesName)} <b>${fmt(Array.isArray(p.value) ? p.value[1] : p.value, dec)}</b>`).join("<br>")}),
    xAxis: axisBase({type: "category", data: cats, axisLabel: {color: cssv("--ink-2"), fontSize: 11, rotate: cats.length > 8 ? 35 : 0, interval: 0}}),
    yAxis: axisBase({type: "value", name: `${it.n} (${it.u})`, scale: false}), series});
  // 표
  const rows = P.map((i, x) => { const p = LAB.pts[i], v = vOf(i, mr), m = mean(v);
    const prev = x > 0 ? mean(vOf(P[x - 1], mr)) : null, ch = isNum(prev) && prev && isNum(m) ? (m / prev - 1) * 100 : null;
    return {cells: [p.n, p.ord, p.c || "–", p.now ? "현행" : "중단", nums(v).length, fmt(m, dec), fmt(median(v), dec), fmt(nums(v).length ? Math.min(...nums(v)) : null, dec), fmt(nums(v).length ? Math.max(...nums(v)) : null, dec),
      {t: ch == null ? "–" : (ch > 0 ? "+" : "") + fmt(ch, 0) + "%", cls: ch != null && ch >= PF_UP_PCT ? "warn" : ""}, p.near ? `${p.near} (${p.nearKm} km)` : ""]}; });
  $("pfTbl").innerHTML = tableHtml(["지점", "순서", "지점코드", "구분", "n", "평균", "중앙", "최소", "최대", `바로 위 지점 대비(노랑 ≥ +${PF_UP_PCT}%)`, "가까운 자동측정소"], rows);
}
