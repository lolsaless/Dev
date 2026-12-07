/* 41_경로.js — 순서 자동 정리, 카카오 도로 경로, 네이버, 내 위치, 저장 계획
   전체 구조: 문서/부품설계도.md */
// 순서 자동 정리: 가까운 곳부터(직선) + 2-opt 다듬기
function autoOrder() {
  const it = S.plan.items.filter(x => IDX[x.u].lat != null); if (it.length < 3) return toast('3곳 이상일 때 정리합니다.');
  const st = startPoint(), P = it.map(x => IDX[x.u]); const D = (a, b) => kmBetween(a, b);
  let rest = P.map((_, i) => i), cur = st ? null : 0, ord = st ? [] : [0]; if (!st) rest.shift();
  let here = st || P[0];
  while (rest.length) { let bi = 0; rest.forEach((r, k) => { if (D(here, P[r]) < D(here, P[rest[bi]])) bi = k; }); const r = rest.splice(bi, 1)[0]; ord.push(r); here = P[r]; }
  const len = o => { let s = 0, pv = st; o.forEach(i => { if (pv) s += D(pv, P[i]); pv = P[i]; }); if (st && S.plan.round) s += D(pv, st); return s; };
  let best = len(ord), improved = true;
  while (improved) { improved = false;
    for (let i = 0; i < ord.length - 1; i++) for (let j = i + 1; j < ord.length; j++) {
      const o2 = ord.slice(0, i).concat(ord.slice(i, j + 1).reverse(), ord.slice(j + 1)); const l2 = len(o2);
      if (l2 + 1e-9 < best) { ord = o2; best = l2; improved = true; } } }
  S.plan.items = ord.map(i => it[i]).concat(S.plan.items.filter(x => IDX[x.u].lat == null));
  savePlan(); clearRoute(); renderTrip(); toast('직선거리 기준으로 순서를 정리했습니다(합 ' + fmt(best, 1) + ' km). 도로 사정은 도로 경로로 확인하세요.');
}
const routeAvailable = serverMode;
async function drawRoute() {
  if (S.plan.start === 'me' && !S.me) return locateMe(() => drawRoute());
  const pts = stops(); if (pts.length < 2) return toast('출발지와 지점을 합해 2곳 이상이어야 합니다.');
  if (!routeAvailable()) {
    alert('도로 경로는 "출장지도_열기(경로)" 로 열었을 때만 됩니다.\n\n' +
      '· 이 파일을 그냥 더블클릭해 열면 카카오 서버에 직접 요청할 수 없습니다(브라우저 보안 규칙).\n' +
      '· 인터넷이 되는 PC에서 출장지도_열기 를 실행하고, 왼쪽 위 [API 키]에 카카오 REST 키를 넣으세요(매뉴얼 3.5).\n\n지금은 "네이버 지도로 열기"로 같은 순서의 경로를 볼 수 있습니다.');
    return;
  }
  toast('카카오에 도로 경로를 묻는 중…', 8000);
  try {
    const j = await api(ROUTE_API, {points: pts.map(o => [o.lon, o.lat])});
    const rt = (j.routes || [])[0]; if (!rt || rt.result_code !== 0) throw new Error((rt && rt.result_msg) || '경로 없음');
    routeLayer.clearLayers(); const all = [];
    rt.sections.forEach(sec => sec.roads.forEach(rd => { const v = rd.vertexes, ll = []; for (let i = 0; i < v.length; i += 2) ll.push([v[i + 1], v[i]]); all.push(...ll);
      L.polyline(ll, {pane: 'route', color: '#fff', weight: 8, opacity: .9, interactive: false}).addTo(routeLayer);
      L.polyline(ll, {pane: 'route', color: rd.traffic_state >= 3 ? '#dc2626' : '#2563eb', weight: 5, opacity: .9}).bindTooltip(esc(rd.name || '') + ' ' + fmt(rd.distance, 0) + ' m').addTo(routeLayer); }));
    S.route = {dist: rt.summary.distance, time: rt.summary.duration, legs: rt.sections.map(s => ({d: s.distance, t: s.duration}))};
    renderTrip(); if (all.length) map.fitBounds(all, {padding: [40, 40]});
    toast('도로 경로: ' + fmt(S.route.dist / 1000, 1) + ' km, 약 ' + fmtDur(S.route.time));
  } catch (e) { toast('도로 경로를 받지 못했습니다: ' + e.message, 8000); }
}
function openNaver() {
  const pts = stops(); if (pts.length < 2) return toast('2곳 이상이어야 합니다.');
  const enc = o => o.lon + ',' + o.lat + ',' + encodeURIComponent(o.n) + ',,';
  const via = pts.slice(1, -1).slice(0, 5);
  if (pts.length - 2 > 5) toast('네이버는 경유지를 5곳까지만 받습니다. 앞쪽 5곳만 넣었습니다.', 6000);
  window.open('https://map.naver.com/p/directions/' + enc(pts[0]) + '/' + enc(pts[pts.length - 1]) + '/' + (via.length ? via.map(enc).join(':') : '-') + '/car', '_blank', 'noopener');
}
function locateMe(after) {
  if (!navigator.geolocation) return toast('이 브라우저는 위치를 알려주지 않습니다.');
  navigator.geolocation.getCurrentPosition(pos => { S.me = {lat: pos.coords.latitude, lon: pos.coords.longitude}; renderTrip(); if (after) after(); else { map.setView([S.me.lat, S.me.lon], 14); L.circleMarker([S.me.lat, S.me.lon], {radius: 8, color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1}).addTo(map).bindTooltip('내 위치').openTooltip(); } },
    () => toast('위치를 가져오지 못했습니다(파일로 연 경우 브라우저가 막을 수 있음).'), {enableHighAccuracy: true, timeout: 10000});
}
function renderSavedPlans() {
  $('#planSaved').innerHTML = '<option value="">저장한 계획 불러오기… (' + S.plans.length + ')</option>' + S.plans.map((p, i) => '<option value="' + i + '">' + esc((p.date || '') + ' ' + (p.name || '(이름 없음)')) + ' · ' + p.items.length + '곳</option>').join('');
}
function tripRows() { return S.plan.items.map((it, i) => { const o = IDX[it.u]; return {순서: i + 1, 구분: kindName(o), 하천: o.stream || '', 이름: o.n, 중권역: o.mb, 코드: o.code || '', 주소: o.addr || '', 위도: o.lat, 경도: o.lon, 조사완료: it.done ? '예' : ''}; }); }
