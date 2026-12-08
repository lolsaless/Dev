/* 40_출장.js — 출장 계획: 담기, 순서, 출발지, 번호 표식
   전체 구조: 문서/부품설계도.md */
/* ───────────── 출장 계획 ───────────── */
function savePlan() { store.set('plan', S.plan); }
function clearRoute() { S.route = null; routeLayer.clearLayers(); }
function toggleTrip(uid) {
  if (uid.startsWith('sr:')) keepPlace(uid);   // 검색 장소는 새로고침해도 남도록 저장
  const i = S.plan.items.findIndex(it => it.u === uid);
  if (i >= 0) S.plan.items.splice(i, 1); else S.plan.items.push({u: uid, done: false});
  if (uid.startsWith('pl:')) {   // 뺀 처리장은 자동으로 다시 넣지 않는다
    const off = new Set(S.plan.plOff || []); if (i >= 0) off.add(uid); else off.delete(uid); S.plan.plOff = [...off];
  }
  savePlan(); clearRoute(); refreshAll();
}
function addAll(t) {
  const ps = DATA.points.filter(p => p.tab === t && p.lat != null).sort((a, b) => ORDER[a.uid] - ORDER[b.uid]);
  let n = 0; ps.forEach(p => { if (!inPlan(p.uid)) { S.plan.items.push({u: p.uid, done: false}); n++; } });
  savePlan(); clearRoute(); refreshAll(); toast(t + ' ' + n + '곳을 출장 계획에 담았습니다.');
}
function refreshAll() { renderTrip(); renderPoints(); renderPlants(); }
function kindName(o) { return o.uid.startsWith('sr:') ? '검색 장소' : o.uid.startsWith('pl:') ? '처리시설' : o.uid.startsWith('tms:') || o.kind === '하천TMS' ? '자동측정소' : '물환경'; }
function startPoint(ask) {
  const st = S.plan.start;
  if (st === 'cfg' && DATA.meta.start && DATA.meta.start.위도) return {n: DATA.meta.start.이름 || '출발지', lat: DATA.meta.start.위도, lon: DATA.meta.start.경도};
  if (st === 'pick' && S.pick) return {n: '지정한 출발지', lat: S.pick.lat, lon: S.pick.lon};
  if (st === 'me' && S.me) return {n: '내 위치', lat: S.me.lat, lon: S.me.lon};
  return null;
}
function renderStartSel() {
  const o = [['none', '출발지 없음(첫 지점부터)']];
  if (DATA.meta.start && DATA.meta.start.위도) o.push(['cfg', DATA.meta.start.이름 || '설정 출발지']);
  o.push(['me', '내 위치']); o.push(['pick', S.pick ? '지도에서 지정한 곳' : '지도에서 지정…']);
  $('#startSel').innerHTML = o.map(x => '<option value="' + x[0] + '"' + (S.plan.start === x[0] ? ' selected' : '') + '>' + esc(x[1]) + '</option>').join('');
  $('#roundTrip').checked = !!S.plan.round;
}
function stops() {
  const st = startPoint(), arr = S.plan.items.map(it => IDX[it.u]).filter(o => o && o.lat != null);
  const out = st ? [Object.assign({start: true}, st)].concat(arr) : arr.slice();
  if (st && S.plan.round && arr.length) out.push(Object.assign({start: true, back: true}, st));
  return out;
}
function renderTrip() {
  syncAutoPlants();
  $('#tripCnt').textContent = S.plan.items.length;
  renderStartSel();
  const st = startPoint(); let prev = st, tot = 0;
  const legs = S.route ? S.route.legs : null; const off = st ? 1 : 0;
  let h = st ? '<div class="trip-start">출발 · ' + esc(st.n) + '</div>' : '';
  h += S.plan.items.map((it, i) => { const o = IDX[it.u]; const d = prev ? kmBetween(prev, o) : null; if (d) tot += d; prev = o;
    const lg = legs && i + off - 1 >= 0 ? legs[i + off - 1] : null;
    const legTxt = lg ? '도로 ' + fmt(lg.d / 1000, 1) + ' km · ' + Math.round(lg.t / 60) + '분' : d != null ? '직선 ' + fmt(d, 1) + ' km' : '';
    return '<div class="trip-item' + (it.done ? ' done' : '') + '"><div class="no" style="background:' + (o.tab ? tabColor(o.tab) : '#475569') + '">' + (i + 1) + '</div><div class="ti-main">' +
      '<div class="nm" data-go="' + it.u + '">' + esc(o.n) + ' <span class="tag gray">' + kindName(o) + '</span>' + (it.auto ? '<span class="tag gray">주변</span>' : '') + (o.tab ? '<span class="tag" style="background:' + tabColor(o.tab) + ';color:#fff">' + esc(o.tab) + '</span>' : '') + '</div>' +
      '<div class="leg">' + (legTxt ? '앞에서 ' + legTxt + ' · ' : '') + esc(addrOf(o)) + '</div>' +
      '<div class="ti-act"><label><input type="checkbox" data-done="' + i + '"' + (it.done ? ' checked' : '') + '> 조사 완료</label><a href="https://map.kakao.com/link/to/' + encodeURIComponent(o.n) + ',' + o.lat + ',' + o.lon + '" target="_blank" rel="noopener">카카오 길찾기</a></div></div>' +
      '<div class="ctl"><button data-up="' + i + '" title="위로">▲</button><button data-dn="' + i + '" title="아래로">▼</button><button data-rm="' + i + '" title="빼기">✕</button></div></div>'; }).join('');
  if (st && S.plan.round && S.plan.items.length) { const d = kmBetween(prev, st); tot += d; h += '<div class="trip-start">도착 · ' + esc(st.n) + ' (직선 ' + fmt(d, 1) + ' km)</div>'; }
  $('#tripList').innerHTML = S.plan.items.length ? h : '<div class="empty-plan"><b>출장 계획이 비어 있습니다.</b><br>① 위쪽 하천 탭이나 조사지점 목록에서 <b>＋</b> 또는 <b>전체 담기</b><br>② 여기서 순서를 정리하고 <b>카카오 경로</b><br>③ 현장에서 <b>조사 완료</b>를 표시</div>';
  const done = S.plan.items.filter(it => it.done).length;
  const nPl = S.plan.items.filter(it => it.u.startsWith('pl:')).length;
  $('#tripSum').innerHTML = S.plan.items.length ? '<b>' + S.plan.items.length + '곳</b>' + (nPl ? ' (처리장 ' + nPl + ')' : '') + (done ? ' (완료 ' + done + ')' : '') + ' · ' +
    (S.route ? '도로 <b>' + fmt(S.route.dist / 1000, 1) + ' km</b> · 약 <b>' + fmtDur(S.route.time) + '</b> (카카오)' : '직선 합 ' + fmt(tot, 1) + ' km') : '';
  const L_ = $('#tripList');
  L_.querySelectorAll('[data-go]').forEach(b => b.onclick = () => focusOn(b.dataset.go));
  const mv = (i, j) => { const a = S.plan.items; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; savePlan(); clearRoute(); renderTrip(); };
  L_.querySelectorAll('[data-up]').forEach(b => b.onclick = () => mv(+b.dataset.up, +b.dataset.up - 1));
  L_.querySelectorAll('[data-dn]').forEach(b => b.onclick = () => mv(+b.dataset.dn, +b.dataset.dn + 1));
  L_.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => toggleTrip(S.plan.items[+b.dataset.rm].u));
  L_.querySelectorAll('[data-done]').forEach(b => b.onchange = () => { S.plan.items[+b.dataset.done].done = b.checked; savePlan(); renderTrip(); });
  drawTripMarks(); drawPlaces(); renderNearPlants();
}
const fmtDur = s => { const m = Math.round(s / 60); return m >= 60 ? Math.floor(m / 60) + '시간 ' + (m % 60) + '분' : m + '분'; };
const tripNums = L.layerGroup().addTo(map), routeLayer = L.layerGroup().addTo(map);
let tripLine = null, startMk = null;
function drawTripMarks() {
  if (tripLine) map.removeLayer(tripLine); tripLine = null; tripNums.clearLayers(); if (startMk) map.removeLayer(startMk); startMk = null;
  const st = startPoint(), items = S.plan.items.map(it => IDX[it.u]).filter(o => o && o.lat != null);
  const ll = stops().map(o => [o.lat, o.lon]);
  if (!S.route && ll.length > 1) tripLine = L.polyline(ll, {pane: 'route', color: '#0f3a6d', weight: 2.5, dashArray: '6 6', opacity: .85, interactive: false}).addTo(map);
  items.forEach((o, i) => L.marker([o.lat, o.lon], {interactive: false, zIndexOffset: 2000, icon: L.divIcon({className: '', iconSize: [20, 20], iconAnchor: [-3, 24],
    html: '<div class="tripno' + (S.plan.items[i] && S.plan.items[i].done ? ' done' : '') + '">' + (i + 1) + '</div>'})}).addTo(tripNums));
  if (st) startMk = L.marker([st.lat, st.lon], {zIndexOffset: 2100, icon: L.divIcon({className: '', iconSize: [26, 26], iconAnchor: [13, 13], html: '<div class="startmk">출발</div>'})}).bindTooltip(esc(st.n)).addTo(map);
}
