/* 42_인쇄.js — 경로 주변 하폐수처리장 고르기 + A4 한 장 출력(수계지도 + 타임시트)
   전체 구조: 문서/부품설계도.md
   · 주변 처리장: 담은 지점의 흐름선(첫~끝 담은 지점 사이) 또는 지점에서 PLANT_NEAR_KM 안
   · 지도: 인터넷 없이 그릴 수 있게 DATA(하천 면·소하천·흐름선·시군 경계)로 SVG 를 직접 그림 */

/* ───────────── 경로 주변 하폐수처리장 ───────────── */
// 거리(km): 점 q 에서 선분 a-b 까지(좁은 범위라 평면으로 계산)
function kmToSeg(q, a, b) {
  const k = Math.cos(q.lat * Math.PI / 180), X = o => o.lon * 111.32 * k, Y = o => o.lat * 110.57;
  const ax = X(a), ay = Y(a), bx = X(b), by = Y(b), qx = X(q), qy = Y(q), dx = bx - ax, dy = by - ay;
  const t = dx || dy ? Math.max(0, Math.min(1, ((qx - ax) * dx + (qy - ay) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(qx - ax - t * dx, qy - ay - t * dy);
}
// 담은 지점이 있는 흐름선에서 "첫 담은 지점 ~ 끝 담은 지점" 사이 구간만 잘라 냄
function planFlowParts() {
  const inP = S.plan.items.map(it => IDX[it.u]).filter(o => o && o.id && o.lat != null);
  const out = [];
  DATA.flows.forEach(f => {
    const mine = inP.filter(o => f.pts.includes(o.id)); if (!mine.length || !f.l.length) return;
    const near = o => { let bi = 0, bd = 1e9; f.l.forEach((v, i) => { const d = (v[0] - o.lat) ** 2 + (v[1] - o.lon) ** 2; if (d < bd) { bd = d; bi = i; } }); return bi; };
    const ix = mine.map(near), a = Math.min(...ix), b = Math.max(...ix);
    out.push({f, l: f.l.slice(a, b + 1)});
  });
  return out;
}
function nearPlants() {
  const pts = S.plan.items.map(it => IDX[it.u]).filter(o => o && o.lat != null && isSurveyStop(o));
  if (!pts.length) return [];
  const parts = planFlowParts(), manual = new Set(S.plan.items.filter(it => !it.auto).map(it => it.u));   // 직접 담은 처리장은 제외
  return DATA.plants.filter(p => p.lat != null && PRINT_PLANT_TYPES.includes(p.t) && !manual.has(p.uid)).map(p => {
    let d = Math.min(...pts.map(o => kmBetween(o, p)));
    parts.forEach(pt => { for (let i = 1; i < pt.l.length; i++) d = Math.min(d, kmToSeg(p, {lat: pt.l[i - 1][0], lon: pt.l[i - 1][1]}, {lat: pt.l[i][0], lon: pt.l[i][1]})); });
    return {p, d};
  }).filter(x => x.d <= PLANT_NEAR_KM).sort((a, b) => a.d - b.d);
}
const isSurveyStop = o => !o.uid.startsWith('pl:') && !o.uid.startsWith('sr:');   // 주변 처리장을 따지는 기준(조사지점·측정소)
/* 주변 처리장을 출장 계획 목록에 맞춰 넣고 뺀다. 이미 있는 줄의 순서는 건드리지 않는다.
   자동으로 넣은 줄은 auto: true. 사용자가 뺀 처리장은 S.plan.plOff 에 남아 다시 들어오지 않는다 */
function syncAutoPlants() {
  const off = new Set(S.plan.plOff || []), near = nearPlants();
  const want = new Set(near.filter(x => !off.has(x.p.uid)).map(x => x.p.uid));
  const items = S.plan.items.filter(it => !it.auto || want.has(it.u));
  let changed = items.length !== S.plan.items.length;
  near.forEach(({p}) => {                         // 가까운 것부터
    if (!want.has(p.uid) || items.some(it => it.u === p.uid)) return;
    let at = -1, bd = 1e9;                        // 가장 가까운 조사지점 바로 뒤에
    items.forEach((it, i) => { const o = IDX[it.u]; if (o.lat == null || !isSurveyStop(o)) return; const d = kmBetween(o, p); if (d < bd) { bd = d; at = i; } });
    if (at < 0) return;
    let j = at + 1; while (j < items.length && items[j].auto && kmBetween(IDX[items[at].u], IDX[items[j].u]) <= bd) j++;
    items.splice(j, 0, {u: p.uid, done: false, auto: true}); changed = true;
  });
  if (changed) { S.plan.items = items; savePlan(); clearRoute(); }
}
function renderNearPlants() {
  const box = $('#nearPl'); if (!box) return;
  const L_ = nearPlants(), off = new Set(S.plan.plOff || []);
  if (!S.plan.items.length) { box.innerHTML = ''; return; }
  box.innerHTML = '<div class="np-head">경로 주변 하폐수처리장 <span>(흐름선·지점에서 ' + PLANT_NEAR_KM + ' km 안 · ' + L_.length + '곳)</span></div>' +
    (L_.length ? L_.map(x => '<label class="np-row"><input type="checkbox" data-np="' + esc(x.p.uid) + '"' + (off.has(x.p.uid) ? '' : ' checked') + '>' +
      '<b data-go="' + esc(x.p.uid) + '">' + esc(x.p.n) + '</b><span class="tag gray">' + esc(x.p.t) + '</span><span class="np-d">' + fmt(x.d, 1) + ' km</span></label>').join('')
      : '<div class="np-none">이 범위에 하폐수처리장이 없습니다.</div>') +
    '<div class="np-tip">체크한 처리장은 위 출장 순서에 자동으로 들어갑니다. ▲▼로 순서를 바꾸세요.</div>';
  box.querySelectorAll('[data-np]').forEach(c => c.onchange = () => {
    const s = new Set(S.plan.plOff || []); if (c.checked) s.delete(c.dataset.np); else s.add(c.dataset.np);
    S.plan.plOff = [...s]; savePlan(); clearRoute(); refreshAll();
  });
  box.querySelectorAll('[data-go]').forEach(b => b.onclick = e => { e.preventDefault(); focusOn(b.dataset.go); });
}

/* ───────────── 방문 순서표: 출장 계획 목록의 순서 그대로 ───────────── */
function printRows() {
  const dist = {}; nearPlants().forEach(x => dist[x.p.uid] = x.d);
  return S.plan.items.filter(it => IDX[it.u]).map((it, i) => { const o = IDX[it.u];
    return {o, plant: o.uid.startsWith('pl:'), near: !!it.auto, f: dist[o.uid] || 0, no: i + 1}; });
}
function rowKind(r) { return r.plant ? (r.o.t || '처리시설') + (r.o.t === '하수' || r.o.t === '공공폐수' ? '처리장' : '') : kindName(r.o); }

/* ───────────── SVG 수계지도 ───────────── */
function printMapSvg(rows, W, H) {
  const pts = rows.filter(r => r.o.lat != null).map(r => r.o);
  if (!pts.length) return '<div class="ps-nomap">위치가 있는 지점이 없어 지도를 그릴 수 없습니다.</div>';
  let la0 = Math.min(...pts.map(o => o.lat)), la1 = Math.max(...pts.map(o => o.lat)), lo0 = Math.min(...pts.map(o => o.lon)), lo1 = Math.max(...pts.map(o => o.lon));
  const k = Math.cos((la0 + la1) / 2 * Math.PI / 180);
  // 여백 15% + 최소 폭 3 km, 종이 비율(W:H)에 맞게 넓힘
  let w = Math.max((lo1 - lo0) * k, 0.03), h = Math.max(la1 - la0, 0.027); w *= 1.3; h *= 1.3;
  if (w / h > W / H) h = w * H / W; else w = h * W / H;
  const cx = (lo0 + lo1) / 2, cy = (la0 + la1) / 2; lo0 = cx - w / k / 2; lo1 = cx + w / k / 2; la0 = cy - h / 2; la1 = cy + h / 2;
  const sx = W / (lo1 - lo0), sy = H / (la1 - la0);
  const X = lon => ((lon - lo0) * sx).toFixed(1), Y = lat => ((la1 - lat) * sy).toFixed(1);
  const inBox = ring => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; ring.forEach(v => { a = Math.min(a, v[0]); b = Math.max(b, v[0]); c = Math.min(c, v[1]); d = Math.max(d, v[1]); }); return b >= la0 && a <= la1 && d >= lo0 && c <= lo1; };
  const path = (ring, close) => 'M' + ring.map(v => X(v[1]) + ' ' + Y(v[0])).join('L') + (close ? 'Z' : '');
  let g = '';
  // 시군 경계
  DATA.sigungu.forEach(s => s.r.forEach(poly => poly.forEach(ring => { if (inBox(ring)) g += '<path d="' + path(ring, true) + '" class="pm-sgg"/>'; })));
  // 하천 면(실폭하천)
  DATA.rivers.forEach(rg => { const ok = rg.some(inBox); if (ok) g += '<path d="' + rg.map(r => path(r, true)).join('') + '" class="pm-riv"/>'; });
  // 소하천 선
  DATA.sriver.forEach(r => r.l.forEach(l => { if (inBox(l)) g += '<path d="' + path(l) + '" class="pm-sriv"/>'; }));
  // 흐름선(담은 하천 전체를 옅게, 조사 구간을 진하게)
  const streams = new Set(pts.map(o => o.stream).filter(Boolean));
  DATA.flows.forEach(f => { if (streams.has(f.s) && f.l.length > 1) g += '<path d="' + path(f.l) + '" class="pm-flow" style="stroke:' + tabColor(f.tab || f.s) + '"/>'; });
  // 이동 순서(점선)
  const seq = rows.filter(r => r.o.lat != null);
  if (seq.length > 1) g += '<path d="' + path(seq.map(r => [r.o.lat, r.o.lon])) + '" class="pm-seq"/>';
  // 시군 이름
  DATA.sigungu.forEach(s => { const ring = s.r[0][0], c = [ring.reduce((a, v) => a + v[0], 0) / ring.length, ring.reduce((a, v) => a + v[1], 0) / ring.length];
    if (c[0] > la0 && c[0] < la1 && c[1] > lo0 && c[1] < lo1) g += '<text x="' + X(c[1]) + '" y="' + Y(c[0]) + '" class="pm-sggt">' + esc(s.n) + '</text>'; });
  // 표식 + 이름: 처리장이 지점과 겹치면 표식을 살짝 옮기고 가는 선으로 실제 위치를 잇는다. 이름은 겹치지 않는 쪽(오른·왼·위·아래)에
  const boxes = [], hit = b => boxes.some(o => b.x < o.x + o.w && b.x + b.w > o.x && b.y < o.y + o.h && b.y + b.h > o.y);
  const pos = rows.filter(r => r.o.lat != null).map(r => ({r, x: +X(r.o.lon), y: +Y(r.o.lat)}));
  pos.forEach(m => { m.mx = m.x; m.my = m.y; });
  pos.filter(m => m.r.plant).forEach(m => {
    const near = pos.filter(o => o !== m && Math.hypot(o.mx - m.mx, o.my - m.my) < 5.5);
    if (!near.length) return;
    const c = near[0], dx = m.x - c.mx, dy = m.y - c.my, L0 = Math.hypot(dx, dy) || 1, ux = L0 > .3 ? dx / L0 : .7, uy = L0 > .3 ? dy / L0 : -.7;
    m.mx = c.mx + ux * 6.5; m.my = c.my + uy * 6.5; m.lead = true;
  });
  pos.forEach(m => boxes.push({x: m.mx - 2.8, y: m.my - 2.8, w: 5.6, h: 5.6}));
  let marks = '', labs = '';
  pos.forEach(m => { const r = m.r, o = r.o, x = m.mx, y = m.my;
    if (m.lead) marks += '<path d="M' + m.x + ' ' + m.y + 'L' + x.toFixed(1) + ' ' + y.toFixed(1) + '" class="pm-lead"/><circle cx="' + m.x + '" cy="' + m.y + '" r=".6" class="pm-dot"/>';
    marks += r.plant
      ? '<rect x="' + (x - 2.3).toFixed(1) + '" y="' + (y - 2.3).toFixed(1) + '" width="4.6" height="4.6" rx=".6" class="pm-pl"/>'
      : '<circle cx="' + x + '" cy="' + y + '" r="2.6" class="pm-pt" style="fill:' + (o.tab ? tabColor(o.tab) : '#334155') + '"/>';
    marks += '<text x="' + x.toFixed(1) + '" y="' + (y + 0.95).toFixed(1) + '" class="pm-no">' + r.no + '</text>';
    const fs = r.plant ? 2.6 : 2.9, tw = [...o.n].length * fs * .95, th = fs * 1.2;
    const cand = [[x + 3.6, y - th / 2, 'start'], [x - 3.6 - tw, y - th / 2, 'end'], [x - tw / 2, y - 3.4 - th, 'middle'], [x - tw / 2, y + 3.4, 'middle'],
      [x + 3.6, y - th - 2, 'start'], [x + 3.6, y + 2, 'start'], [x - 3.6 - tw, y - th - 2, 'end'], [x - 3.6 - tw, y + 2, 'end']];
    const ok = cand.find(c => c[0] > 0 && c[0] + tw < W && c[1] > 0 && c[1] + th < H && !hit({x: c[0], y: c[1], w: tw, h: th})) || cand[0];
    boxes.push({x: ok[0], y: ok[1], w: tw, h: th});
    const tx = ok[2] === 'start' ? ok[0] : ok[2] === 'end' ? ok[0] + tw : ok[0] + tw / 2;
    labs += '<text x="' + tx.toFixed(1) + '" y="' + (ok[1] + th * .8).toFixed(1) + '" class="pm-lab' + (r.plant ? ' pl' : '') + '" text-anchor="' + ok[2] + '">' + esc(o.n) + '</text>';
  });
  g += marks + labs;
  // 축척 막대
  const kmW = (lo1 - lo0) * 111.32 * k, nice = [0.5, 1, 2, 3, 5, 10, 20].find(v => v >= kmW / 6) || 20, bw = nice / kmW * W;
  g += '<g transform="translate(4,' + (H - 5) + ')"><rect x="0" y="-1.6" width="' + bw.toFixed(1) + '" height="1.6" class="pm-bar"/><text x="' + (bw + 1.5).toFixed(1) + '" y="0" class="pm-small">' + nice + ' km</text></g>';
  // 방위
  g += '<g transform="translate(' + (W - 7) + ',8)"><path d="M0 -5 L2.6 2.5 L0 1 L-2.6 2.5Z" class="pm-n"/><text x="0" y="6.5" class="pm-small" text-anchor="middle">N</text></g>';
  // 범례
  g += '<g transform="translate(' + (W - 58) + ',' + (H - 6) + ')" class="pm-leg"><rect x="-2" y="-4" width="58" height="6" rx="1"/>' +
    '<circle cx="1.5" cy="-1" r="1.6" style="fill:#2a73e8"/><text x="4" y="0" class="pm-small">조사지점</text>' +
    '<rect x="17" y="-2.6" width="3.2" height="3.2" class="pm-pl"/><text x="21.5" y="0" class="pm-small">하폐수처리장</text>' +
    '<path d="M40 -1 H46" class="pm-flow" style="stroke:#2a73e8"/><text x="47" y="0" class="pm-small">흐름선</text></g>';
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + 'mm" height="' + H + 'mm" class="pm" xmlns="http://www.w3.org/2000/svg">' +
    '<defs><clipPath id="pmClip"><rect width="' + W + '" height="' + H + '"/></clipPath></defs><rect width="' + W + '" height="' + H + '" class="pm-bg"/><g clip-path="url(#pmClip)">' + g + '</g></svg>';
}

/* ───────────── A4 한 장 ───────────── */
function addrCell(r) {
  const o = r.o, ex = exactAddr(o), main = ex || o.addr || '';
  const subs = [ex && o.addr ? '측정망: ' + o.addr.replace(/^경기도 /, '') : '', r.near ? '하천 경로에서 ' + fmt(r.f, 1) + ' km' : ''].filter(Boolean);
  // 조사지점·측정소인데 좌표로 찾은 주소가 없으면 읍·면·리까지만일 수 있으므로 표시
  const need = !main || (!ex && !r.plant);
  return (main ? esc(main) : '') + (need ? ' <span class="ck">주소 확인 필요</span>' : ex && o.ax.x ? ' <span class="ck">측정망 지명과 다름 · 확인</span>' : '') + (subs.length ? '<div class="sub">' + esc(subs.join(' · ')) + '</div>' : '');
}
function buildPrintSheet(mapH0) {
  const rows = printRows();
  const mapH = mapH0 || Math.max(75, Math.min(150, 277 - 22 - 8 - rows.length * 9));
  const tabs = [...new Set(rows.filter(r => !r.plant).map(r => r.o.tab).filter(Boolean))];
  const nPl = rows.filter(r => r.plant).length, dist = S.route ? '도로 ' + fmt(S.route.dist / 1000, 1) + ' km · 약 ' + fmtDur(S.route.time) : '';
  const tbl = '<table class="ps-tbl"><colgroup><col style="width:8mm"><col style="width:13mm"><col style="width:22mm"><col style="width:26mm"><col><col style="width:31mm"><col style="width:18mm"></colgroup>' +
    '<thead><tr><th>순서</th><th>도착</th><th>구분</th><th>이름</th><th>주소</th><th>위도, 경도</th><th>비고</th></tr></thead><tbody>' +
    rows.map(r => '<tr class="' + (r.plant ? 'pl' : '') + '"><td class="c">' + r.no + '</td><td></td><td>' + esc(rowKind(r)) + '</td><td><b>' + esc(r.o.n) + '</b></td>' +
      '<td>' + addrCell(r) + '</td>' +
      '<td class="c">' + (r.o.lat != null ? r.o.lat.toFixed(5) + ', ' + r.o.lon.toFixed(5) : '<span class="ck">위치 없음</span>') + '</td><td></td></tr>').join('') + '</tbody></table>';
  $('#printSheet').innerHTML =
    '<div class="ps-head"><div><div class="ps-title">' + esc(tabs.join('·') || '출장') + ' 조사 출장 — 경로 지도 · 타임시트</div>' +
    '<div class="ps-sub">조사지점 ' + (rows.length - nPl) + '곳 · 주변 하폐수처리장 ' + nPl + '곳' + (dist ? ' · ' + dist : '') + ' · 출력 ' + today() + '</div></div>' +
    '<div class="ps-fill"><span>출장일 <i></i></span><span>출장자 <i></i></span></div></div>' +
    '<div class="ps-map" style="height:' + mapH + 'mm"></div>' + tbl +
    '<div class="ps-foot">' + esc(DATA.meta.title) + ' · 지점 좌표는 측정망·설정 파일 기준, 주소는 그 좌표로 카카오에서 찾은 것(현장 진입로와 다를 수 있음). 주변 처리장은 흐름선·지점에서 ' + PLANT_NEAR_KM + ' km 안(출장 계획 탭에서 고름).</div>';
  return rows;
}
/* ───────────── 출력용 일반 지도(배경 타일) ───────────── */
let printMap = null, printTimer = null;
function printKind() { return store.get('printMap', 'web'); }
function dropPrintMap() { clearTimeout(printTimer); if (printMap) { printMap.remove(); printMap = null; } }
function printReady(ok) { const b = $('#pwPrint'); b.disabled = !ok; b.textContent = ok ? '인쇄 / PDF 저장' : '지도 불러오는 중…'; }
function useSvgMap(box, rows, h, why) {
  dropPrintMap(); box.classList.remove('web');
  box.innerHTML = printMapSvg(rows, 190, h) + (why ? '<div class="ps-why">' + esc(why) + '</div>' : '');
  printReady(true);
}
function drawPrintMap(rows) {
  const box = $('#printSheet .ps-map'); if (!box) return;
  const h = parseFloat(box.style.height);
  dropPrintMap(); box.innerHTML = '';
  document.querySelectorAll('#pwMapKind button').forEach(b => b.classList.toggle('active', b.dataset.k === printKind()));
  const pts = rows.filter(r => r.o.lat != null);
  if (printKind() === 'svg' || !pts.length) return useSvgMap(box, rows, h, '');
  box.classList.add('web'); printReady(false);
  const m = printMap = L.map(box, {zoomControl: false, zoomSnap: 0.25, fadeAnimation: false, zoomAnimation: false, markerZoomAnimation: false,
    dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, touchZoom: false});
  m.attributionControl.setPrefix('');
  m.fitBounds(pts.map(r => [r.o.lat, r.o.lon]), {padding: [48, 48], maxZoom: 15});
  const tile = makeBase(vwKey() ? 'vw_base' : 'osm');
  let ok = 0, bad = 0, done = false;
  const fail = () => { if (done || printMap !== m) return; done = true; useSvgMap(box, rows, h, '일반 지도를 불러오지 못해(인터넷·행정망) 하천 지도를 넣었습니다.'); };
  tile.on('tileload', () => ok++); tile.on('tileerror', () => { if (++bad >= 4 && ok < bad) fail(); });
  tile.on('load', () => { if (done || printMap !== m) return; if (!ok) return fail(); done = true; clearTimeout(printTimer); printReady(true); });
  tile.addTo(m);
  printTimer = setTimeout(() => { if (!ok) fail(); else printReady(true); }, 9000);
  L.control.scale({imperial: false, position: 'bottomleft'}).addTo(m);
  // 담은 하천 흐름선 → 이동 경로(카카오 경로를 그렸으면 도로, 아니면 순서 점선)
  const streams = new Set(pts.map(r => r.o.stream).filter(Boolean));
  DATA.flows.forEach(f => { if (streams.has(f.s) && f.l.length > 1) L.polyline(f.l, {color: tabColor(f.tab || f.s), weight: 3, opacity: .75, interactive: false}).addTo(m); });
  if (S.route) routeLayer.eachLayer(l => { if (l.getLatLngs && l.options.color !== '#fff') L.polyline(l.getLatLngs(), {color: '#1d4ed8', weight: 4, opacity: .85, interactive: false}).addTo(m); });
  else { const seq = pts.map(r => [r.o.lat, r.o.lon]); if (seq.length > 1) L.polyline(seq, {color: '#0f3a6d', weight: 2, dashArray: '6 5', interactive: false}).addTo(m); }
  // 번호 표식과 이름: 겹치면 처리장 표식은 비켜 놓고, 이름은 빈 쪽에
  const size = m.getSize(), boxes = [], hit = b => boxes.some(o => b.x < o.x + o.w && b.x + b.w > o.x && b.y < o.y + o.h && b.y + b.h > o.y);
  const pos = pts.map(r => { const p = m.latLngToContainerPoint([r.o.lat, r.o.lon]); return {r, x: p.x, y: p.y, mx: p.x, my: p.y}; });
  pos.filter(a => a.r.plant).forEach(a => {
    const c = pos.find(o => o !== a && Math.hypot(o.mx - a.mx, o.my - a.my) < 21); if (!c) return;
    const dx = a.x - c.mx, dy = a.y - c.my, d = Math.hypot(dx, dy), ux = d > 1 ? dx / d : .7, uy = d > 1 ? dy / d : -.7;
    a.mx = c.mx + ux * 25; a.my = c.my + uy * 25;
    L.polyline([m.containerPointToLatLng([a.x, a.y]), m.containerPointToLatLng([a.mx, a.my])], {color: '#7f1d1d', weight: 1.2, interactive: false}).addTo(m);
  });
  pos.forEach(a => boxes.push({x: a.mx - 10, y: a.my - 10, w: 20, h: 20}));
  pos.forEach(a => {
    const r = a.r, o = r.o, tw = [...o.n].length * 11.5 + 8, th = 16, x = a.mx, y = a.my;
    L.marker(m.containerPointToLatLng([x, y]), {interactive: false, zIndexOffset: 1000, icon: L.divIcon({className: '', iconSize: [20, 20], iconAnchor: [10, 10],
      html: '<div class="pw-no' + (r.plant ? ' pl' : '') + '" style="' + (r.plant ? '' : 'background:' + (o.tab ? tabColor(o.tab) : '#334155')) + '">' + r.no + '</div>'})}).addTo(m);
    const cand = [[x + 12, y - th / 2], [x - 12 - tw, y - th / 2], [x - tw / 2, y - 12 - th], [x - tw / 2, y + 12], [x + 10, y - th - 8], [x + 10, y + 8], [x - 10 - tw, y - th - 8], [x - 10 - tw, y + 8]];
    const c = cand.find(c => c[0] > 0 && c[0] + tw < size.x && c[1] > 0 && c[1] + th < size.y && !hit({x: c[0], y: c[1], w: tw, h: th})) || cand[0];
    boxes.push({x: c[0], y: c[1], w: tw, h: th});
    L.marker(m.containerPointToLatLng([c[0], c[1]]), {interactive: false, icon: L.divIcon({className: '', iconSize: [tw, th], iconAnchor: [0, 0],
      html: '<div class="pw-lab' + (r.plant ? ' pl' : '') + '">' + esc(o.n) + '</div>'})}).addTo(m);
  });
}
function openPrint() {
  if (!S.plan.items.length) return toast('출장 계획에 지점을 먼저 담으세요.');
  $('#printWrap').hidden = false; let rows = buildPrintSheet();
  // 종이에 남는 공간만큼 지도를 키움(표가 길면 지도를 줄임). 화면에 보이는 상태에서 실제 높이를 재서 맞춘다
  const sh = $('#printSheet'), mm = sh.getBoundingClientRect().width / 210, box = sh.querySelector('.ps-map');
  if (box && mm) {
    const used = (sh.lastElementChild.getBoundingClientRect().bottom - sh.getBoundingClientRect().top) / mm + 10;
    const h0 = parseFloat(box.style.height), h1 = Math.max(60, Math.min(190, h0 + (295 - used)));
    if (Math.abs(h1 - h0) > 1) rows = buildPrintSheet(h1);
  }
  drawPrintMap(rows);
}
function closePrint() { dropPrintMap(); $('#printWrap').hidden = true; }
