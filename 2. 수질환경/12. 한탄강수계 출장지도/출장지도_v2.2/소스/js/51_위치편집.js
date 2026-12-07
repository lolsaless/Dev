/* 51_위치편집.js — 조사지점 이름·위도·경도 고치기
   전체 구조: 문서/부품설계도.md

   흐름
   ① 창에서 숫자를 고치거나, [지도에서 찍기], 또는 '끌어서 옮기기'를 켜고 지도 위 지점을 끈다
   ② 고친 값은 이 브라우저(LOC)에 바로 저장되고 지도·목록에 곧바로 보인다
   ③ [설정에 저장·지도 다시 만들기]: 출장지도_열기 로 연 경우 설정/지점_위치수정.csv 에 쓰고 지도를 다시 만든다
      (흐름선도 새 위치로 다시 그려짐). 파일로 연 경우에는 [CSV 내려받기] → 설정 폴더에 넣고 지도_다시만들기
   측정망 원본 자료는 고치지 않는다. 원래 값: p.n0(이름), p.latO/lonO(설정 파일로 옮기기 전 측정망 좌표) */

function saveLoc() { store.set('loc', LOC); }
const origLat = p => p.latO !== undefined ? p.latO : p.latB;   // 측정망 원래 좌표
const origLon = p => p.lonO !== undefined ? p.lonO : p.lonB;

// patch: {n} 또는 {lat, lon}. 빌드 값과 같아지면 브라우저 수정 기록을 지운다.
function setLoc(uid, patch, keepBody) {
  const p = IDX[uid]; if (!p) return false;
  if ('lat' in patch || 'lon' in patch) {
    const la = patch.lat, lo = patch.lon;
    if (la == null || lo == null || isNaN(la) || isNaN(lo)) { toast('위도와 경도를 둘 다 숫자로 넣으세요.'); return false; }
    if (la < KOREA.lat[0] || la > KOREA.lat[1] || lo < KOREA.lon[0] || lo > KOREA.lon[1]) { toast('한국 범위 밖 좌표입니다. 위도 ' + KOREA.lat.join('~') + ', 경도 ' + KOREA.lon.join('~')); return false; }
  }
  if ('n' in patch && !String(patch.n).trim()) { toast('이름을 비울 수 없습니다.'); return false; }
  const e = Object.assign({}, LOC[uid] || {}, patch);
  if (e.n !== undefined) e.n = String(e.n).trim();
  if (e.n === p.nB) delete e.n;
  if (e.lat === p.latB && e.lon === p.lonB) { delete e.lat; delete e.lon; }
  if (Object.keys(e).length) LOC[uid] = e; else delete LOC[uid];
  saveLoc(); applyLoc(p); locChanged(keepBody);
  return true;
}
function resetLoc(uid) {   // 브라우저 수정만 지움(설정 파일 수정은 남음)
  delete LOC[uid]; saveLoc(); applyLoc(IDX[uid]); locChanged();
}
function locChanged(keepBody) {
  clearRoute(); drawPoints(); renderPoints(); renderTrip();
  if (!keepBody && !$('#locModal').hidden) renderLocBody();
  locState();
}
function locState() {
  const n = Object.keys(LOC).length;
  $('#locState').textContent = n ? '이 브라우저에서 고친 지점 ' + n + '곳 (아직 설정 파일에는 없음)' : '고친 내용은 바로 지도에 보이고 이 브라우저에 저장됩니다.';
}

/* 창 그리기 */
function renderLocBody(focusUid) {
  const q = (($('#locQ') || {}).value || '').trim();
  const pts = DATA.points.filter(p => !q || (p.n + ' ' + p.n0 + ' ' + (p.stream || '')).includes(q))
    .sort((a, b) => ORDER[a.uid] - ORDER[b.uid]);
  let h = (serverMode() ? '' : '<div class="notice warn">파일로 연 상태입니다. 고친 값은 이 브라우저에만 남습니다. 다른 PC·동료와 같이 쓰려면 <b>CSV 내려받기</b> → <b>설정/지점_위치수정.csv</b> 로 저장 → <b>지도_다시만들기</b>.</div>') +
    '<div class="loc-tools"><input type="search" id="locQ" placeholder="지점 찾기" value="' + esc(q) + '">' +
    '<label class="chip-btn"><input type="checkbox" id="locDrag"' + (S.dragEdit ? ' checked' : '') + '> 지도에서 끌어서 옮기기</label></div>' +
    '<div class="loc-head"><span>이름</span><span>위도</span><span>경도</span><span></span></div>';
  let lastTab = null;
  pts.forEach(p => {
    if (p.tab !== lastTab) { h += '<h4><i class="dot" style="display:inline-block;width:9px;height:9px;border-radius:50%;background:' + tabColor(p.tab) + '"></i> ' + esc(p.tab) + '</h4>'; lastTab = p.tab; }
    const l = LOC[p.uid] || {};
    const sub = [p.n !== p.n0 ? '원래 이름 ' + p.n0 : '', origLat(p) != null ? '측정망 좌표 ' + origLat(p) + ', ' + origLon(p) : '측정망에 위치 없음',
      p.fileEdit ? '설정 파일에서 고침' + (p.fileEdit.at ? '(' + p.fileEdit.at + ')' : '') : '', LOC[p.uid] ? '이 브라우저에서 고침' : ''].filter(Boolean).join(' · ');
    h += '<div class="loc-row' + (p.lat == null ? ' nopos' : '') + '" data-uid="' + esc(p.uid) + '">' +
      '<input data-f="n" value="' + esc(p.n) + '"' + (l.n ? ' class="changed"' : '') + '>' +
      '<input data-f="lat" inputmode="decimal" placeholder="위도" value="' + (p.lat == null ? '' : p.lat) + '"' + (l.lat != null ? ' class="changed"' : '') + '>' +
      '<input data-f="lon" inputmode="decimal" placeholder="경도" value="' + (p.lon == null ? '' : p.lon) + '"' + (l.lon != null ? ' class="changed"' : '') + '>' +
      '<span class="acts"><button data-pick title="지도에서 새 위치를 누름">지도에서 찍기</button>' + (LOC[p.uid] ? '<button data-reset title="이 브라우저에서 고친 것을 지움">되돌리기</button>' : '') + '</span>' +
      '<div class="sub">' + esc(sub) + '</div></div>';
  });
  $('#locBody').innerHTML = h || '<div class="hint">찾는 지점이 없습니다.</div>';
  $('#locQ').oninput = () => { const pos = $('#locQ').selectionStart; renderLocBody(); const i = $('#locQ'); i.focus(); i.setSelectionRange(pos, pos); };
  $('#locDrag').onchange = e => { S.dragEdit = e.target.checked; drawPoints(); if (S.dragEdit) toast('지도에서 지점을 끌어 옮길 수 있습니다. 다 했으면 이 칸을 끄세요.', 5000); };
  $('#locBody').querySelectorAll('.loc-row').forEach(row => {
    const uid = row.dataset.uid, inp = f => row.querySelector('[data-f="' + f + '"]');
    inp('n').onchange = () => { if (setLoc(uid, {n: inp('n').value}, true)) inp('n').classList.toggle('changed', !!(LOC[uid] || {}).n); else inp('n').value = IDX[uid].n; };
    const pos = () => { const la = parseFloat(inp('lat').value), lo = parseFloat(inp('lon').value);
      if (inp('lat').value.trim() === '' || inp('lon').value.trim() === '') return;      // 둘 다 넣을 때까지 기다림
      if (setLoc(uid, {lat: r5(la), lon: r5(lo)}, true)) { ['lat', 'lon'].forEach(f => inp(f).classList.toggle('changed', (LOC[uid] || {})[f] != null)); row.classList.remove('nopos'); }
      else { inp('lat').value = IDX[uid].lat == null ? '' : IDX[uid].lat; inp('lon').value = IDX[uid].lon == null ? '' : IDX[uid].lon; } };
    inp('lat').onchange = pos; inp('lon').onchange = pos;
    row.querySelector('[data-pick]').onclick = () => startPick(uid);
    const rs = row.querySelector('[data-reset]'); if (rs) rs.onclick = () => resetLoc(uid);
  });
  if (focusUid) { const r = $('#locBody').querySelector('.loc-row[data-uid="' + CSS.escape(focusUid) + '"]'); if (r) { r.scrollIntoView({block: 'center'}); r.classList.add('flash'); } }
  locState();
}
function openLoc(uid) { map.closePopup(); $('#locModal').hidden = false; renderLocBody(uid); }

/* 지도에서 찍기 */
let pickFn = null;
function startPick(uid) {
  const p = IDX[uid]; $('#locModal').hidden = true;
  $('#pickMsg').textContent = '‘' + p.n + '’ 의 새 위치를 지도에서 누르세요';
  $('#pickbar').hidden = false; document.body.classList.add('picking');
  if (innerWidth <= 820) $('#side').classList.remove('open');
  if (p.lat != null) map.setView([p.lat, p.lon], Math.max(map.getZoom(), 15));
  else { const sib = DATA.points.filter(o => o.stream === p.stream && o.lat != null); if (sib.length) map.fitBounds(sib.map(o => [o.lat, o.lon]), {padding: [60, 60]}); }
  pickFn = ev => { endPick(); if (setLoc(uid, {lat: r5(ev.latlng.lat), lon: r5(ev.latlng.lng)})) toast(p.n + ': ' + r5(ev.latlng.lat) + ', ' + r5(ev.latlng.lng)); openLoc(uid); };
  map.once('click', pickFn);
}
function endPick() { if (pickFn) map.off('click', pickFn); pickFn = null; $('#pickbar').hidden = true; document.body.classList.remove('picking'); }

/* 저장: 설정/지점_위치수정.csv 형식 (열 이름은 tools/loc_edit.py 와 같아야 함) */
function locRows() {
  return DATA.points.filter(p => p.n !== p.n0 || p.lat !== origLat(p) || p.lon !== origLon(p)).map(p => {
    const moved = p.lat !== origLat(p) || p.lon !== origLon(p);
    return {'원래 지점명': p.n0, '구분': p.kind, '새 지점명': p.n !== p.n0 ? p.n : '', '위도': moved && p.lat != null ? p.lat : '', '경도': moved && p.lon != null ? p.lon : '',
      '수정일': LOC[p.uid] ? today() : ((p.fileEdit || {}).at || today()), '메모': LOC[p.uid] ? '화면에서 수정' : ((p.fileEdit || {}).memo || '')};
  });
}
function locCsv() {
  const rows = locRows(), k = ['원래 지점명', '구분', '새 지점명', '위도', '경도', '수정일', '메모'];
  return '﻿' + [k.join(',')].concat(rows.map(r => k.map(x => '"' + String(r[x] == null ? '' : r[x]).replace(/"/g, '""') + '"').join(','))).join('\r\n');
}
async function saveLocToServer() {
  if (!serverMode()) {
    download('지점_위치수정.csv', locCsv(), 'text/csv');
    alert('파일로 연 상태라 설정 폴더에 바로 쓸 수 없어 CSV 로 내려받았습니다.\n\n① 내려받은 지점_위치수정.csv 를 출장지도 폴더의 "설정" 폴더에 넣고(같은 이름이 있으면 바꾸기)\n② 지도_다시만들기 를 실행하면 모든 사람의 지도에 반영됩니다.');
    return;
  }
  const rows = locRows();
  if (!confirm('고친 지점 ' + rows.length + '곳을 설정/지점_위치수정.csv 에 저장하고 지도를 다시 만들까요?\n(이전 파일은 설정/_백업 에 남습니다. 1~2분 걸릴 수 있습니다)')) return;
  $('#locSave').disabled = true; $('#locSave').textContent = '지도 다시 만드는 중…';
  try {
    await api('/api/locations', {rows});
    LOC = {}; saveLoc();
    alert('저장했습니다. 새 지도를 다시 불러옵니다.'); location.reload();
  } catch (e) {
    alert('저장하지 못했습니다: ' + e.message + (e.data && e.data.log ? '\n\n' + e.data.log.slice(-600) : ''));
  } finally { $('#locSave').disabled = false; $('#locSave').textContent = '설정에 저장·지도 다시 만들기'; }
}
