/* 99_시작.js — 시작: 단추 연결, 처음 그리기
   전체 구조: 문서/부품설계도.md */
/* 패널 탭·접기 */
function activeTab() { const b = document.querySelector('#tabs button.active'); return b ? b.dataset.t : 'pts'; }
function showTab(t) {
  document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('active', x.dataset.t === t));
  document.querySelectorAll('.pane').forEach(p => p.classList.toggle('active', p.id === 'pane-' + t));
  $('#side').classList.add('open');
}
function toggleFold(on) {
  const a = $('#app'); a.classList.toggle('fold', on); $('#sideFold').textContent = a.classList.contains('fold') ? '▶' : '◀';
  setTimeout(() => map.invalidateSize(), 220);
}

/* ───────────── 시작 ───────────── */
(function init() {
  $('#appTitle').textContent = DATA.meta.title || document.title; document.title = DATA.meta.title || document.title;
  $('#mbSel').innerHTML += DATA.mbs.map(m => '<option value="' + esc(m.이름) + '">' + esc(m.이름) + '</option>').join('');
  $('#colorSel').value = S.color;
  $('#colorSel').onchange = e => { S.color = e.target.value; store.set('color', S.color); drawPoints(); renderPoints(); renderLegend(); };
  document.querySelectorAll('#baseBox button').forEach(b => b.onclick = () => setBase(b.dataset.base));
  // 검색 상자 하나로 조사지점·처리시설을 함께 찾는다. 다른 탭에 있으면 조사지점 탭으로 옮김
  $('#q').oninput = () => { const t = activeTab(); if (t !== 'pts' && t !== 'plants') showTab('pts'); renderPoints(); renderPlants(); };
  $('#mbSel').onchange = renderPlants;
  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => showTab(b.dataset.t));
  $('#btnSide').onclick = () => $('#side').classList.toggle('open');
  $('#sideGrab').onclick = () => $('#side').classList.toggle('open');
  $('#sideFold').onclick = () => toggleFold();
  $('#btnLoc').onclick = () => openLoc();
  $('#btnKey').onclick = () => openKey();
  $('#locClose').onclick = () => { $('#locModal').hidden = true; };
  $('#locCsv').onclick = () => { if (!locRows().length) return toast('고친 지점이 없습니다.'); download('지점_위치수정.csv', locCsv(), 'text/csv'); };
  $('#locSave').onclick = () => { if (!locRows().length) return toast('고친 지점이 없습니다.'); saveLocToServer(); };
  $('#keyClose').onclick = $('#keyDone').onclick = () => { $('#keyModal').hidden = true; };
  $('#pickCancel').onclick = () => { endPick(); $('#locModal').hidden = false; };
  ['#locModal', '#keyModal'].forEach(id => $(id).onclick = e => { if (e.target === $(id)) $(id).hidden = true; });
  $('#btnLocate').onclick = () => locateMe();
  // 출장 계획
  $('#planName').oninput = e => { S.plan.name = e.target.value; savePlan(); };
  $('#planDate').onchange = e => { S.plan.date = e.target.value; savePlan(); };
  $('#startSel').onchange = e => { const v = e.target.value;
    if (v === 'pick') { toast('지도에서 출발지를 한 번 누르세요.', 6000); map.once('click', ev => { S.pick = {lat: +ev.latlng.lat.toFixed(5), lon: +ev.latlng.lng.toFixed(5)}; store.set('pickStart', S.pick); S.plan.start = 'pick'; savePlan(); clearRoute(); renderTrip(); toast('출발지를 정했습니다.'); }); }
    S.plan.start = v; savePlan(); clearRoute(); if (v === 'me') locateMe(() => {}); renderTrip(); };
  $('#roundTrip').onchange = e => { S.plan.round = e.target.checked; savePlan(); clearRoute(); renderTrip(); };
  $('#planSave').onclick = () => { if (!S.plan.items.length) return toast('담은 지점이 없습니다.');
    const i = S.plans.findIndex(p => p.name === S.plan.name && p.date === S.plan.date); const copy = JSON.parse(JSON.stringify(S.plan));
    if (i >= 0) S.plans[i] = copy; else S.plans.unshift(copy); store.set('plans', S.plans); renderSavedPlans(); toast('출장 계획을 저장했습니다(이 브라우저).'); };
  $('#planNew').onclick = () => { if (S.plan.items.length && !confirm('지금 계획을 비우고 새로 시작할까요? (저장하지 않은 내용은 사라집니다)')) return; S.plan = newPlan(); savePlan(); clearRoute(); refreshAll(); };
  $('#planSaved').onchange = e => { const i = e.target.value; if (i === '') return;
    const act = confirm('이 계획을 불러올까요?\n[취소]를 누르면 삭제할지 묻습니다.');
    if (act) { S.plan = JSON.parse(JSON.stringify(S.plans[+i])); S.plan.items = S.plan.items.filter(it => IDX[it.u]); savePlan(); clearRoute(); refreshAll(); }
    else if (confirm('저장한 계획을 지울까요?')) { S.plans.splice(+i, 1); store.set('plans', S.plans); renderSavedPlans(); }
    e.target.value = ''; };
  $('#tripOrder').onclick = autoOrder; $('#tripRoute').onclick = drawRoute; $('#tripNaver').onclick = openNaver;
  $('#tripCopy').onclick = () => { if (!S.plan.items.length) return toast('출장 계획이 비어 있습니다.');
    copyText((S.plan.date || '') + ' ' + (S.plan.name || '출장') + '\n' + tripRows().map(r => r.순서 + '. ' + r.이름 + ' (' + r.구분 + ', ' + r.하천 + ') ' + r.주소 + ' [' + r.위도 + ', ' + r.경도 + ']' + (r.조사완료 ? ' ✓' : '')).join('\n')); };
  $('#tripCsv').onclick = () => { if (!S.plan.items.length) return toast('출장 계획이 비어 있습니다.'); const rows = tripRows(), k = Object.keys(rows[0]);
    const csv = '﻿' + [k.join(',')].concat(rows.map(r => k.map(x => '"' + String(r[x] == null ? '' : r[x]).replace(/"/g, '""') + '"').join(','))).join('\r\n');
    download('출장계획_' + (S.plan.date || today()) + (S.plan.name ? '_' + S.plan.name.replace(/[\\/:*?"<>|]/g, '') : '') + '.csv', csv, 'text/csv'); };
  $('#tripClear').onclick = () => { if (S.plan.items.length && confirm('출장 계획의 지점을 모두 뺄까요?')) { S.plan.items = []; savePlan(); clearRoute(); refreshAll(); } };
  // 심볼 편집
  $('#btnSym').onclick = () => openSym();
  $('#symClose').onclick = $('#symDone').onclick = () => $('#symModal').hidden = true;
  $('#symModal').onclick = e => { if (e.target.id === 'symModal') $('#symModal').hidden = true; };
  $('#symReset').onclick = () => { if (!confirm('심볼을 모두 기본값으로 되돌릴까요? (지점별 설정도 지워집니다)')) return; SYM = defaultSym(); symChanged(); renderSymBody(); };
  $('#symExport').onclick = () => download('출장지도_심볼설정_' + today() + '.json', JSON.stringify(SYM, null, 1), 'application/json');
  $('#symImport').onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { const o = JSON.parse(t); if (!o.cat) throw 0;
    const d = defaultSym(); Object.keys(d.cat).forEach(k => d.cat[k] = Object.assign(d.cat[k], o.cat[k] || {})); SYM = Object.assign(d, {over: o.over || {}, flow: Object.assign(d.flow, o.flow || {}), label: o.label || d.label});
    symChanged(); renderSymBody(); toast('심볼 설정을 가져왔습니다.'); } catch (x) { toast('심볼 설정 파일이 아닙니다.'); } }); e.target.value = ''; };
  addEventListener('keydown', e => { if (e.key === 'Escape') { ['#symModal', '#locModal', '#keyModal'].forEach(id => $(id).hidden = true); if (pickFn) endPick(); } });

  buildLayerBox(); drawStatic(); drawFlows(); drawPlants(); drawPoints();
  renderRivbar(); renderPoints(); renderPlants(); renderTrip(); renderLegend(); renderInfo();
  setBase(S.base);
  const ll = DATA.points.filter(p => p.lat != null && (!S.tab || p.tab === S.tab)).map(p => [p.lat, p.lon]); if (ll.length) map.fitBounds(ll, {padding: [30, 30]});
  setTimeout(() => map.invalidateSize(), 200); addEventListener('resize', () => map.invalidateSize());
  if (!routeAvailable()) $('#tripRoute').title = '출장지도_열기로 열었을 때 사용(인터넷·카카오 키 필요)';
  if (innerWidth > 820) $('#side').classList.add('open');
})();
