/* 51_위치편집.js — 조사지점 이름·위도·경도 고치기
   전체 구조: 문서/부품설계도.md

   흐름
   ① 창에서 숫자를 고치거나, [지도에서 찍기], 또는 '끌어서 옮기기'를 켜고 지도 위 지점을 끈다
   ② 고친 값은 이 브라우저(LOC)에 바로 저장되고 지도·목록에 곧바로 보인다
   ③ [설정에 저장·지도 다시 만들기]: 출장지도_열기 로 연 경우 설정/지점_위치수정.csv 에 쓰고 지도를 다시 만든다
      (흐름선도 새 위치로 다시 그려짐). 파일로 연 경우에는 [CSV 내려받기] → 설정 폴더에 넣고 지도_다시만들기
   측정망 원본 자료는 고치지 않는다. 원래 값: p.n0(이름), p.latO/lonO(설정 파일로 옮기기 전 측정망 좌표) */

function saveLoc() { store.set('loc', LOC); }
function saveNew() { store.set('newPts', NEWPTS); }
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
  if (p.isNew) {   // 새로 더한 지점: 고친 값을 NEWPTS 에 바로 씀
    const q = NEWPTS.find(x => x.n === p.n0 && x.kind === p.kind); if (!q) return false;
    if ('lat' in patch) { q.lat = patch.lat; q.lon = patch.lon; p.lat = patch.lat; p.lon = patch.lon; p.latB = p.lat; p.lonB = p.lon; }
    if ('n' in patch) p.n = String(patch.n).trim();     // 이름은 화면에만(고유번호 유지). 설정에 저장할 때 새 이름으로 들어감
    q.show = p.n; saveNew(); locChanged(keepBody); return true;
  }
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
    newForm() +
    '<div class="loc-head"><span>이름</span><span>위도</span><span>경도</span><span></span></div>';
  let lastTab = null;
  pts.forEach(p => {
    if (p.tab !== lastTab) { h += '<h4><i class="dot" style="display:inline-block;width:9px;height:9px;border-radius:50%;background:' + tabColor(p.tab) + '"></i> ' + esc(p.tab) + '</h4>'; lastTab = p.tab; }
    const l = LOC[p.uid] || {};
    const sub = p.isNew ? ['새로 더한 지점(' + p.kind + ', 하천 ' + p.stream + ')', p.addr || '', '아직 설정 파일에 없음'] : [p.n !== p.n0 ? '원래 이름 ' + p.n0 : '', origLat(p) != null ? '측정망 좌표 ' + origLat(p) + ', ' + origLon(p) : '측정망에 위치 없음',
      p.fileEdit ? '설정 파일에서 고침' + (p.fileEdit.at ? '(' + p.fileEdit.at + ')' : '') : '', LOC[p.uid] ? '이 브라우저에서 고침' : ''];
    const subTxt = sub.filter(Boolean).join(' · ');
    h += '<div class="loc-row' + (p.lat == null ? ' nopos' : '') + '" data-uid="' + esc(p.uid) + '">' +
      '<input data-f="n" value="' + esc(p.n) + '"' + (l.n ? ' class="changed"' : '') + '>' +
      '<input data-f="lat" inputmode="decimal" placeholder="위도" value="' + (p.lat == null ? '' : p.lat) + '"' + (l.lat != null ? ' class="changed"' : '') + '>' +
      '<input data-f="lon" inputmode="decimal" placeholder="경도" value="' + (p.lon == null ? '' : p.lon) + '"' + (l.lon != null ? ' class="changed"' : '') + '>' +
      '<span class="acts"><button data-pick title="지도에서 새 위치를 누름">지도에서 찍기</button>' + (LOC[p.uid] ? '<button data-reset title="이 브라우저에서 고친 것을 지움">되돌리기</button>' : '') +
      (p.isNew ? '<button data-delnew title="새로 더한 지점 지우기">지우기</button>' : '') + '</span>' +
      '<div class="sub">' + esc(subTxt) + '</div></div>';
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
    const dn = row.querySelector('[data-delnew]'); if (dn) dn.onclick = () => { const p = IDX[uid]; if (!confirm(p.n + ' 지점을 지울까요?')) return;
      NEWPTS = NEWPTS.filter(x => !(x.n === p.n0 && x.kind === p.kind)); saveNew(); S.plan.items = S.plan.items.filter(it => it.u !== uid); savePlan(); reopenAfterReload(); };
  });
  bindNewForm();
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
  const fresh = DATA.points.filter(p => p.isNew && p.lat != null).map(p => ({'원래 지점명': p.n, '구분': p.kind, '새 지점명': '', '위도': p.lat, '경도': p.lon, '수정일': today(), '메모': '화면에서 추가'}));
  return fresh.concat(DATA.points.filter(p => !p.isNew && (p.n !== p.n0 || p.lat !== origLat(p) || p.lon !== origLon(p))).map(p => {
    const moved = p.lat !== origLat(p) || p.lon !== origLon(p);
    return {'원래 지점명': p.n0, '구분': p.kind, '새 지점명': p.n !== p.n0 ? p.n : '', '위도': moved && p.lat != null ? p.lat : '', '경도': moved && p.lon != null ? p.lon : '',
      '수정일': LOC[p.uid] ? today() : ((p.fileEdit || {}).at || today()), '메모': LOC[p.uid] ? '화면에서 수정' : ((p.fileEdit || {}).memo || '')};
  }));
}
function locCsv() {
  const rows = locRows(), k = ['원래 지점명', '구분', '새 지점명', '위도', '경도', '수정일', '메모'];
  return '﻿' + [k.join(',')].concat(rows.map(r => k.map(x => '"' + String(r[x] == null ? '' : r[x]).replace(/"/g, '""') + '"').join(','))).join('\r\n');
}
async function saveLocToServer() {
  if (!serverMode()) {
    download('지점_위치수정.csv', locCsv(), 'text/csv');
    if (addRows().length) setTimeout(() => download('조사지점_추가할줄.csv', addCsv(), 'text/csv'), 400);
    alert('파일로 연 상태라 설정 폴더에 바로 쓸 수 없어 CSV 로 내려받았습니다.\n\n① 지점_위치수정.csv 를 출장지도 폴더의 "설정" 폴더에 넣고(같은 이름이 있으면 바꾸기)' +
      (addRows().length ? '\n② 조사지점_추가할줄.csv 의 줄을 설정/조사지점.csv 끝에 붙여 넣고' : '') + '\n③ 지도_다시만들기 를 실행하면 모든 사람의 지도에 반영됩니다.');
    return;
  }
  const rows = locRows(), add = addRows();
  if (!confirm('고친·더한 지점 ' + rows.length + '곳을 설정/지점_위치수정.csv 에 저장하고 지도를 다시 만들까요?\n(이전 파일은 설정/_백업 에 남습니다. 1~2분 걸릴 수 있습니다)')) return;
  $('#locSave').disabled = true; $('#locSave').textContent = '지도 다시 만드는 중…';
  try {
    await api('/api/locations', {rows, add});
    LOC = {}; saveLoc(); NEWPTS = []; saveNew();
    alert('저장했습니다. 새 지도를 다시 불러옵니다.'); location.reload();
  } catch (e) {
    alert('저장하지 못했습니다: ' + e.message + (e.data && e.data.log ? '\n\n' + e.data.log.slice(-600) : ''));
  } finally { $('#locSave').disabled = false; $('#locSave').textContent = '설정에 저장·지도 다시 만들기'; }
}

/* 새 지점 추가 */
function streamsKnown() { return [...new Set(DATA.points.map(p => p.stream).concat(DATA.tabs.flatMap(t => t.하천 || [])).filter(Boolean))]; }
function newForm() {
  return '<h4>새 지점 추가</h4><div class="new-row">' +
    '<input id="nwName" placeholder="지점명 (예: 영평천4)">' +
    '<input id="nwStream" list="nwStreams" placeholder="하천 (예: 영평천)"><datalist id="nwStreams">' + streamsKnown().map(x => '<option value="' + esc(x) + '">').join('') + '</datalist>' +
    '<select id="nwKind" title="물환경: 측정망 지점명과 같으면 측정값이 자동으로 붙음 / 추가지점: 측정망에 없는 곳"><option value="물환경">물환경</option><option value="추가지점">추가지점</option></select>' +
    '<input id="nwLat" inputmode="decimal" placeholder="위도"><input id="nwLon" inputmode="decimal" placeholder="경도">' +
    '<input id="nwAddr" placeholder="주소(선택)" class="wide">' +
    '<span class="acts"><button id="nwPick">지도에서 찍기</button><button id="nwAdd" class="main">추가</button></span></div>' +
    '<div class="sub" style="color:var(--ink-3);font-size:11px;margin:2px 0 6px">같은 하천 이름끼리 흐름선으로 이어집니다(설정에 저장·지도 다시 만들기 후). 측정망 지점명과 같으면 측정값도 붙습니다.</div>';
}
let nwDraft = {};
function bindNewForm() {
  const ids = ['nwName', 'nwStream', 'nwKind', 'nwLat', 'nwLon', 'nwAddr'];
  ids.forEach(k => { const e = $('#' + k); if (nwDraft[k] != null) e.value = nwDraft[k]; e.oninput = e.onchange = () => nwDraft[k] = e.value; });
  $('#nwPick').onclick = () => {
    $('#locModal').hidden = true; $('#pickMsg').textContent = '새 지점의 위치를 지도에서 누르세요';
    $('#pickbar').hidden = false; document.body.classList.add('picking');
    pickFn = ev => { endPick(); nwDraft.nwLat = String(r5(ev.latlng.lat)); nwDraft.nwLon = String(r5(ev.latlng.lng)); openLoc(); };
    map.once('click', pickFn);
  };
  $('#nwAdd').onclick = () => {
    const n = $('#nwName').value.trim(), st = $('#nwStream').value.trim(), kind = $('#nwKind').value;
    const la = parseFloat($('#nwLat').value), lo = parseFloat($('#nwLon').value);
    if (!n || !st) return toast('지점명과 하천을 넣으세요.');
    if (DATA.points.some(p => (p.n0 === n || p.n === n) && p.kind === kind)) return toast('이미 있는 지점명입니다.');
    if (isNaN(la) || isNaN(lo) || la < KOREA.lat[0] || la > KOREA.lat[1] || lo < KOREA.lon[0] || lo > KOREA.lon[1]) return toast('위도·경도를 넣거나 지도에서 찍으세요(한국 범위).');
    NEWPTS.push({n, stream: st, kind, lat: r5(la), lon: r5(lo), addr: $('#nwAddr').value.trim()}); saveNew(); nwDraft = {};
    reopenAfterReload();
  };
}
// 새 지점은 하천 묶음·순서·목록을 다시 짜야 하므로 화면을 다시 읽고 이 창을 다시 연다
function reopenAfterReload() { try { sessionStorage.setItem('reopenLoc', '1'); } catch (e) { /* 무시 */ } location.reload(); }
function addRows() {
  return DATA.points.filter(p => p.isNew).map(p => ({'지점명': p.n, '구분': p.kind, '하천': p.stream, '수계': p.sys, '중권역': p.mb, '주소': p.addr || '', '비고': '화면에서 추가'}));
}
function addCsv() {
  const k = ['순번', '수계', '중권역', '하천', '구분', '지점명', '지점코드', '비고', '주소'];
  return '\ufeff' + [k.join(',')].concat(addRows().map(r => k.map(x => '"' + String(r[x] == null ? '' : r[x]).replace(/"/g, '""') + '"').join(','))).join('\r\n');
}
