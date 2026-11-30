/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   [40_화면/10_지도.js] 개요·지도 화면
   하는 일 : 요약 카드, 시군 경계 지도 위에 연구원 채수 지점(농도 색·크기), 같은 하천 지점 잇는 선, 자동측정소(네모), 처리장(세모, 크기=평균 부하), 유량 관측소(마름모), 우량계(점). 누르면 오른쪽에 정보·작은 그래프
   주요 이름: renderMap, renderKpis, initMap, drawMap, showInfo, LAB_TO_TMS, VW_KEY, MAP_CENTER
   이럴 때 고침: 지도 처음 위치(MAP_CENTER), 표시 크기, 요약 카드 내용, 채수 항목 → 처리장 부하 항목 대응(LAB_TO_TMS)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
const MAP_CENTER = [38.0, 127.12], MAP_ZOOM = 10;
const LAB_TO_TMS = {TOC: "TOC", BOD: "TOC", COD: "TOC", SS: "SS", TN: "TN", TP: "TP", "색도": "TOC"};
const VW_KEY = "hantanBasin.vworld";
let MAP = null, MAPL = {}, mapInfo = null, mapFitted = false;
registerView({id: "map", label: "개요·지도", render: renderMap, bind(){
  $("mpMode").querySelectorAll("button").forEach(b => b.onclick = () => { S.map.mode = b.dataset.v; persist(); renderMap(); });
  $("mpMonth").onchange = e => { S.map.month = e.target.value; S.map.mode = "month"; persist(); renderMap(); };
  $("mpNow").onchange = e => { S.map.now = e.target.checked; persist(); renderMap(); };
  $("mpLabels").onchange = e => { S.map.labels = e.target.checked; persist(); renderMap(); };
  $("mpKey").onclick = () => {
    let k = ""; try{ k = localStorage.getItem(VW_KEY) || ""; }catch(e){}
    const v = window.prompt("V월드 인증키(배경지도). 비우면 시군 경계만 표시합니다. 이 브라우저에만 저장됩니다.", k);
    if(v == null) return;
    try{ v.trim() ? localStorage.setItem(VW_KEY, v.trim()) : localStorage.removeItem(VW_KEY); }catch(e){}
    setTilesMap(); toast(v.trim() ? "배경지도 키를 저장했습니다" : "배경지도를 껐습니다");
  };
}});

/* 연구원 지점 하나의 기간 평균(또는 한 달 값) */
function labPeriodVal(pi, item){
  const v = LAB.v[item][pi];
  if(S.map.mode === "month"){ const j = LABM.indexOf(S.map.month); return j < 0 ? null : v[j]; }
  return mean(monthRange().map(j => v[j]));
}
function tmsMeanLoad(si, item){ const [a, b] = dayRange(); return mean(TMS.l[item][si].slice(a, b + 1)); }

function renderKpis(){
  const [a, b] = dayRange(), now = LAB.pts.filter(p => p.now).length;
  const lastTms = TMS.sites.map(s => TMS.last[s.n]).filter(Boolean).sort();
  const autoLast = Object.values(AUTO.last).filter(Boolean).sort();
  const rainLast = Object.values(WX.last).filter(Boolean).sort();
  const k = [
    {k: "연구원 월 채수", v: `${LAB.pts.length}<small>지점</small>`, s: `현행 ${now}곳 · ${mLabel(LABM[0])} ~ ${mLabel(LABM[LABM.length - 1])}`, go: "lab"},
    {k: "수질자동측정망(일)", v: `${AUTO.st.length}<small>곳</small>`, s: `${STN.join("·")} · ~${autoLast[autoLast.length - 1] || "–"}`, go: "link"},
    {k: "방류수 TMS(일)", v: `${TMS.sites.length}<small>곳</small>`, s: `받는 측정망 ${new Set(TMS.sites.map(s => s.recv)).size}곳 · ~${lastTms[lastTms.length - 1] || "–"}`, go: "tms"},
    {k: "기상·유량(일)", v: `${WX.rain.st.length}<small>우량</small> ${FLOW.st.length}<small>유량</small>`, s: `~${rainLast[rainLast.length - 1] || "–"}`, go: "wx"},
    {k: "분석 기간(연구사업)", v: `${(D.meta.anaEnd || "").slice(0, 7) || "–"}<small>까지</small>`, s: `${D.meta.anaStart} ~ ${D.meta.anaEnd} · 단계 ${RES.steps.length}개`, go: "res"},
  ];
  $("kpis").innerHTML = k.map(x => `<div class="kpi click" data-go="${x.go}"><div class="k">${esc(x.k)}</div><div class="v">${x.v}</div><div class="s">${esc(x.s)}</div></div>`).join("");
  $("kpis").querySelectorAll("[data-go]").forEach(el => el.onclick = () => setView(el.dataset.go));
  void a; void b;
}

function setTilesMap(){
  if(!MAP) return;
  if(MAPL.tile){ MAP.removeLayer(MAPL.tile); MAPL.tile = null; }
  let key = ""; try{ key = localStorage.getItem(VW_KEY) || D.meta.vworldKey || ""; }catch(e){ key = D.meta.vworldKey || ""; }
  if(key){
    const lay = S.theme === "dark" ? "midnight" : "Base";
    MAPL.tile = L.tileLayer(`https://api.vworld.kr/req/wmts/1.0.0/${encodeURIComponent(key)}/${lay}/{z}/{y}/{x}.png`,
      {minZoom: 6, maxZoom: 18, attribution: "© V월드(국토교통부)"}).addTo(MAP);
    MAPL.tile.bringToBack();
  }
  if(MAPL.geo) MAPL.geo.setStyle(geoStyleMap);
}
const geoStyleMap = f => ({color: cssv("--map-stroke"), weight: 1, dashArray: "3 3",
  fillColor: cssv("--map-fill"), fillOpacity: MAPL.tile ? 0 : (["양주시","동두천시","포천시","연천군"].includes(f.properties.name) ? .75 : .3)});
function initMap(){
  if(MAP) return;
  MAP = L.map("map", {zoomControl: true, attributionControl: true}).setView(MAP_CENTER, MAP_ZOOM);
  if(window.GEO_SIGUNGU){
    MAPL.geo = L.geoJSON(window.GEO_SIGUNGU, {style: geoStyleMap, interactive: false}).addTo(MAP);
    MAPL.sgLab = L.layerGroup().addTo(MAP);
  }
  ["line", "rain", "flow", "tms", "lab", "auto"].forEach(k => MAPL[k] = L.layerGroup().addTo(MAP));
  if(window.ResizeObserver) new ResizeObserver(() => MAP.invalidateSize()).observe($("map"));
  setTilesMap();
}
const LAYER_TXT = {lab: "연구원 채수 지점(원)", line: "같은 하천 잇기", auto: "자동측정소(네모)", tms: "처리장(세모)", flow: "유량 관측소(마름모)", rain: "우량계(점)"};
function renderMap(){
  renderKpis();
  segFill("mpItem", LAB.items, S.map.item, k => { S.map.item = k; persist(); renderMap(); });
  segMark("mpMode", S.map.mode);
  const mr = monthRange();
  $("mpMonth").innerHTML = LABM.map(m => `<option value="${m}"${m === S.map.month ? " selected" : ""}>${mLabel(m)}</option>`).join("");
  $("mpMonth").disabled = S.map.mode !== "month";
  $("mpNow").checked = S.map.now; $("mpLabels").checked = S.map.labels;
  $("mpLayers").innerHTML = '<span class="lbl">보이기</span>' + Object.keys(LAYER_TXT).map(k => `<label><input type="checkbox" data-l="${k}"${S.map.layers[k] ? " checked" : ""}> ${LAYER_TXT[k]}</label>`).join("");
  $("mpLayers").querySelectorAll("input").forEach(cb => cb.onchange = () => { S.map.layers[cb.dataset.l] = cb.checked ? 1 : 0; persist(); drawMap(); });
  $("mpSub").textContent = S.map.mode === "month" ? `${mLabel(S.map.month)} 채수값` : `기간 평균(${mr.length}개월)`;
  initMap();
  setTimeout(() => { MAP.invalidateSize(); drawMap(); }, 0);
}
function drawMap(){
  Object.keys(LAYER_TXT).forEach(k => { MAPL[k].clearLayers(); });
  if(MAPL.geo) MAPL.geo.setStyle(geoStyleMap);   // 테마가 바뀌었을 때 경계 색 다시
  const it = itemOf(LAB.items, S.map.item), dec = ITEM_DEC[it.k], ly = S.map.layers;
  const pts = LAB.pts.map((p, i) => ({p, i, v: labPeriodVal(i, it.k)})).filter(o => o.p.lat != null && (!S.map.now || o.p.now));
  const {lo, hi} = concRange(pts.map(o => o.v));
  const bounds = [];
  if(ly.line){
    LAB.rivers.forEach(r => { const ll = r.pts.map(i => LAB.pts[i]).filter(p => p.lat != null && (!S.map.now || p.now)).map(p => [p.lat, p.lon]);
      if(ll.length >= 2) L.polyline(ll, {color: cssv("--map-river"), weight: 2.5, opacity: .55, interactive: false}).addTo(MAPL.line); });
  }
  if(ly.lab) pts.forEach(o => {
    const t = concT(o.v, lo, hi), r = o.v == null ? 4 : 5 + 9 * t;
    const m = L.circleMarker([o.p.lat, o.p.lon], {radius: r, color: o.p.now ? cssv("--ink") : cssv("--ink-3"), weight: o.p.now ? 1 : 1, dashArray: o.p.now ? null : "2 2",
      fillColor: o.v == null ? cssv("--panel") : concColor(t), fillOpacity: .95}).addTo(MAPL.lab);
    m.bindTooltip(`<b>${esc(o.p.n)}</b> (${esc(o.p.r)})<br>${esc(it.n)} ${fmt(o.v, dec)} ${esc(it.u)}`, {className: "tip"});
    if(S.map.labels && o.v != null) L.tooltip({permanent: true, direction: "right", offset: [r, 0], className: "vlab"}).setLatLng([o.p.lat, o.p.lon]).setContent(fmt(o.v, dec)).addTo(MAPL.lab);
    m.on("click", () => showInfo("lab", o.i));
    bounds.push([o.p.lat, o.p.lon]);
  });
  if(ly.auto) AUTO.st.forEach((s, i) => { if(s.lat == null) return;
    const m = L.marker([s.lat, s.lon], {icon: L.divIcon({className: "", html: `<div class="mk-auto" style="background:${stColor(s.n)}"></div>`, iconSize: [18, 18], iconAnchor: [9, 9]}), zIndexOffset: 1000}).addTo(MAPL.auto);
    m.bindTooltip(`<b>${esc(s.n)}</b>`, {className: "tip", permanent: true, direction: "top", offset: [0, -10]});
    m.on("click", () => showInfo("auto", i)); bounds.push([s.lat, s.lon]); });   // 처음 맞춤은 채수 지점·측정소 기준(처리장·관측소는 넓게 퍼져 있음)
  if(ly.tms){
    const tk = LAB_TO_TMS[it.k] || "TOC", lv = TMS.sites.map((s, i) => tmsMeanLoad(i, tk)), mx = Math.max(1e-9, ...nums(lv));
    TMS.sites.forEach((s, i) => { if(s.lat == null) return;
      const w = Math.round(4 + 7 * Math.sqrt((lv[i] || 0) / mx));
      const m = L.marker([s.lat, s.lon], {icon: L.divIcon({className: "", html: `<div class="mk-tms" style="border-left-width:${w}px;border-right-width:${w}px;border-bottom-width:${Math.round(w * 1.7)}px"></div>`, iconSize: [w * 2, w * 1.7], iconAnchor: [w, w * 1.2]}), zIndexOffset: 500}).addTo(MAPL.tms);
      m.setOpacity(.85);
      m.bindTooltip(`<b>${esc(s.n)}</b> → ${esc(s.recv)}<br>평균 ${tk} 부하 ${fmt(lv[i])} kg/일`, {className: "tip"});
      m.on("click", () => showInfo("tms", i)); });
  }
  if(ly.flow) FLOW.st.forEach((s, i) => { if(s.lat == null) return;
    const m = L.marker([s.lat, s.lon], {icon: L.divIcon({className: "", html: `<div class="mk-flow${s.zero ? " zero" : ""}"></div>`, iconSize: [12, 12], iconAnchor: [6, 6]})}).addTo(MAPL.flow);
    m.bindTooltip(`<b>${esc(s.n)}</b> 유량${s.zero ? "(0만 기록)" : ""}${s.use ? " · 분석에 사용" : ""}`, {className: "tip"});
    m.on("click", () => showInfo("flow", i)); });
  if(ly.rain) WX.rain.st.forEach((s, i) => { if(s.lat == null) return;
    const m = L.marker([s.lat, s.lon], {icon: L.divIcon({className: "", html: `<div class="mk-rain"></div>`, iconSize: [10, 10], iconAnchor: [5, 5]})}).addTo(MAPL.rain);
    m.bindTooltip(`<b>${esc(s.n)}</b> ${esc(s.src)}`, {className: "tip"});
    m.on("click", () => showInfo("rain", i)); });
  if(!mapFitted && bounds.length){ MAP.fitBounds(bounds, {padding: [20, 20]}); mapFitted = true; }
  $("mpLegend").innerHTML = `<b>${esc(it.n)}</b> ${S.map.mode === "month" ? mLabel(S.map.month) : "기간 평균"}${concLegend(lo, hi, dec, it.u)}
    <div class="row"><span class="mk-auto" style="width:12px;height:12px;background:${stColor(STN[0])}"></span> 자동측정소 <span class="mk-tms" style="border-left-width:6px;border-right-width:6px;border-bottom-width:10px"></span> 처리장(크기=평균 ${LAB_TO_TMS[it.k]} 부하)</div>
    <div class="row">점선 원 = 채수 중단 지점</div>`;
  if(!mapInfo) showInfo("auto", 0); else showInfo(mapInfo[0], mapInfo[1]);
}
/* 오른쪽 정보 패널 + 작은 그래프 */
function showInfo(kind, i){
  mapInfo = [kind, i];
  const el = $("mpInfo"), [a, b] = dayRange(), it = itemOf(LAB.items, S.map.item);
  let h = "", mini = null;
  if(kind === "lab"){
    const p = LAB.pts[i], mr = monthRange();
    h = `<h4>${esc(p.n)}</h4><div class="meta">연구원 월 채수 · ${esc(p.r)} · ${p.now ? "현행" : "중단"}</div>
      <div class="kv"><span>지점코드</span><span>${esc(p.c || "없음")}</span><span>주소</span><span>${esc(p.addr || "–")}</span>
      <span>시군</span><span>${esc(p.sg || "–")}</span><span>마지막 채수</span><span>${p.last ? mLabel(p.last) : "–"}</span>
      <span>가까운 자동측정소</span><span>${p.near ? esc(p.near) + ` (${p.nearKm} km)` : "없음"}</span>
      ${LAB.items.map(x => `<span>${esc(x.n)} 평균</span><span class="num">${fmt(mean(mr.map(j => LAB.v[x.k][i][j])), ITEM_DEC[x.k])} ${esc(x.u)}</span>`).join("")}</div>
      <div id="mpMini" class="chart sm" style="height:200px"></div>
      <div class="btnrow"><button class="btn sm" id="mpGoLab">채수 추이</button><button class="btn sm ghost" id="mpGoProf">${esc(p.r)} 종단</button>${p.near ? `<button class="btn sm ghost" id="mpGoLink">${esc(p.near)} 연계</button>` : ""}</div>`;
    mini = {cat: mr.map(j => mLabel(LABM[j])), val: mr.map(j => LAB.v[it.k][i][j]), name: it.n, u: it.u};
  } else if(kind === "auto"){
    const s = AUTO.st[i], up = ups(s.n), sites = TMS.sites.filter(x => up.includes(x.recv));
    h = `<h4>자동측정소 ${esc(s.n)}</h4><div class="meta">수질자동측정망 일평균 · 아래 측정소: ${esc(s.down || "없음(최하류)")}</div>
      <div class="kv"><span>주소</span><span>${esc(s.addr || "–")}</span><span>마지막 자료</span><span>${esc(AUTO.last[s.n] || "–")}</span>
      <span>유량 계산</span><span>${esc((s.flowObs || []).map(c => (c[0] === "-" ? "−" : "+") + ((FLOW.st.find(f => f.c === c.replace("-", "")) || {}).n || c)).join(" ") || "–")}</span>
      <span>상류 처리장</span><span>${sites.length}곳</span>
      ${["TOC", "TN", "TP", "TURB", "EC"].map(k => { const x = itemOf(AUTO.items, k); return `<span>${esc(x.n)} 중앙값</span><span class="num">${fmt(median(AUTO.v[k][i].slice(a, b + 1)), ITEM_DEC[k])} ${esc(x.u)}</span>`; }).join("")}</div>
      <div id="mpMini" class="chart sm" style="height:200px"></div>
      <div class="btnrow"><button class="btn sm" id="mpGoLink">연계 화면</button></div>`;
    mini = {day: AUTO.v.TOC[i], name: "TOC", u: "mg/L", color: stColor(s.n)};
  } else if(kind === "tms"){
    const s = TMS.sites[i];
    h = `<h4>${esc(s.n)}</h4><div class="meta">방류수 TMS · ${esc(s.type)} · 받는 측정망 ${esc(s.recv)}</div>
      <div class="kv"><span>시설용량</span><span>${s.cap ? fmt(s.cap, 0) + " m³/일" : "–"}</span><span>공정</span><span>${esc(s.proc || "–")}</span>
      <span>평균 유량</span><span class="num">${fmt(mean(TMS.q[i].slice(a, b + 1)), 0)} m³/일</span>
      ${TMS.items.map(x => `<span>${esc(x.n)} 평균</span><span class="num">${fmt(mean(TMS.c[x.k][i].slice(a, b + 1)), ITEM_DEC[x.k])} mg/L · ${fmt(mean(TMS.l[x.k][i].slice(a, b + 1)))} kg/일</span>`).join("")}
      <span>무방류일</span><span>${TMS.nod[i].filter(d => d >= a && d <= b).length}일</span></div>
      <div id="mpMini" class="chart sm" style="height:200px"></div>
      <div class="btnrow"><button class="btn sm" id="mpGoTms">방류수 화면</button><button class="btn sm ghost" id="mpGoLink">${esc(s.recv)} 연계</button></div>`;
    mini = {day: TMS.l.TOC[i], name: "TOC 부하", u: "kg/일", color: cssv("--eff")};
  } else if(kind === "flow"){
    const s = FLOW.st[i];
    h = `<h4>${esc(s.n)}</h4><div class="meta">홍수통제소 유량 관측소 ${esc(s.c)}${s.use ? " · 분석에 사용" : ""}</div>
      <div class="kv"><span>중앙값</span><span class="num">${fmt(median(FLOW.v[i].slice(a, b + 1)), 2)} m³/s</span><span>마지막 자료</span><span>${esc(FLOW.last[s.c] || "–")}</span></div>
      ${s.zero ? '<div class="notice">이 관측소는 유량이 0 으로만 기록되어 있습니다(수위만 있는 관측소일 수 있음).</div>' : ""}
      <div id="mpMini" class="chart sm" style="height:200px"></div><div class="btnrow"><button class="btn sm" id="mpGoWx">기상·유량 화면</button></div>`;
    mini = {day: FLOW.v[i], name: "유량", u: "m³/s", color: cssv("--flow")};
  } else if(kind === "rain"){
    const s = WX.rain.st[i];
    h = `<h4>${esc(s.n)}</h4><div class="meta">${esc(s.src)} 강수 ${esc(s.c)}</div>
      <div class="kv"><span>기간 합</span><span class="num">${fmt(sum(WX.rain.v[i].slice(a, b + 1)), 0)} mm</span><span>마지막 자료</span><span>${esc(WX.last[s.c] || "–")}</span></div>
      <div id="mpMini" class="chart sm" style="height:200px"></div><div class="btnrow"><button class="btn sm" id="mpGoWx">기상·유량 화면</button></div>`;
    mini = {day: WX.rain.v[i], name: "강수", u: "mm", bar: true, color: cssv("--rain")};
  }
  el.innerHTML = h;
  const bindGo = (id, fn) => { const x = $(id); if(x) x.onclick = fn; };
  if(kind === "lab"){ const p = LAB.pts[i];
    bindGo("mpGoLab", () => goTo("lab", () => { if(!S.lab.sel.includes(p.n)) S.lab.sel.push(p.n); S.lab.item = S.map.item; }));
    bindGo("mpGoProf", () => goTo("prof", () => { S.prof.river = p.r; S.prof.item = S.map.item; }));
    bindGo("mpGoLink", () => goTo("link", () => { S.link.st = p.near; })); }
  if(kind === "auto") bindGo("mpGoLink", () => goTo("link", () => { S.link.st = AUTO.st[i].n; }));
  if(kind === "tms"){ const s = TMS.sites[i];
    bindGo("mpGoTms", () => goTo("tms", () => { if(!S.tms.sel.includes(s.n)) S.tms.sel.push(s.n); }));
    bindGo("mpGoLink", () => goTo("link", () => { if(STN.includes(s.recv)) S.link.st = s.recv; })); }
  bindGo("mpGoWx", () => goTo("wx", () => { if(kind === "flow" && !S.wx.flow.includes(FLOW.st[i].c)) S.wx.flow.push(FLOW.st[i].c); if(kind === "rain") S.wx.rain = WX.rain.st[i].c; }));
  if(mini && $("mpMini")){
    const c = chart("mpMini"); c.clear();
    const base = {textStyle: baseText(), grid: {left: 44, right: 10, top: 18, bottom: 26}, tooltip: Object.assign(TOOLTIP(), {trigger: "axis"})};
    if(mini.cat) c.setOption(Object.assign(base, {xAxis: axisBase({type: "category", data: mini.cat}), yAxis: axisBase({type: "value", name: mini.u, scale: true}),
      series: [{type: "line", data: mini.val, name: mini.name, symbolSize: 5, lineStyle: {width: 1.6}, itemStyle: {color: cssv("--accent")}}]}));
    else c.setOption(Object.assign(base, {xAxis: timeAxis(a, b), yAxis: axisBase({type: "value", name: mini.u, scale: !mini.bar}),
      series: [{type: mini.bar ? "bar" : "line", data: dayData(mini.day, a, b), name: mini.name, showSymbol: false, lineStyle: {width: 1.2}, itemStyle: {color: mini.color}}]}));
  }
}
