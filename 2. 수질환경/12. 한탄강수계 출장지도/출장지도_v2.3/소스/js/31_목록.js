/* 31_목록.js — 조사지점·처리시설 목록
   전체 구조: 문서/부품설계도.md */
/* ───────────── 조사지점 목록(접고 펴기) ───────────── */
function symMini(o, color) { const s = symFor(o); return '<span class="mini">' + shapeSvg(s.shape, color || s.color, 15) + '</span>'; }
function renderPoints() {
  const q = ($('#q').value || '').trim();
  const match = o => !q || (o.n + ' ' + (o.addr || '') + ' ' + (o.mb || '') + ' ' + (o.code || '') + ' ' + (o.stream || '')).includes(q);
  let h = '';
  const groups = TABS.map(t => ({t, ps: DATA.points.filter(p => p.tab === t && match(p)).sort((a, b) => ORDER[a.uid] - ORDER[b.uid])}));
  groups.forEach(({t, ps}) => {
    if (!ps.length) return;
    const open = q ? true : !!S.open[t], nIn = ps.filter(p => inPlan(p.uid)).length;
    const streams = [...new Set(ps.map(p => p.stream))].join('·'), mbs = [...new Set(ps.map(p => p.mb))].join('·');
    h += '<div class="grp' + (open ? ' open' : '') + (S.tab && S.tab !== t ? ' dim' : '') + '"><div class="grp-h" data-grp="' + esc(t) + '"><span class="caret">▸</span><i class="dot" style="background:' + tabColor(t) + '"></i>' + esc(t) +
      '<span class="sys">' + esc(mbs) + '</span><span class="n">' + (nIn ? '<b>' + nIn + '</b>/' : '') + ps.length + '지점</span>' +
      '<button class="grp-add" data-addall="' + esc(t) + '" title="이 하천 지점을 모두 출장 계획에 담기">전체 담기</button></div><div class="grp-b">';
    ps.forEach(p => h += rowHtml(p, (p.kind === '하천TMS' ? '<span class="tag tms">자동측정소</span>' : '') + (p.check ? '<span class="tag chk">확인 필요</span>' : '') + (p.edited ? '<span class="tag edit">고침</span>' : ''),
      p.lat == null ? '위치 없음 · ' + p.note : [p.code, lastDate(p) ? '최근 ' + lastDate(p) : '', p.addr].filter(Boolean).join(' · ')));
    h += '</div></div>';
  });
  const ref = DATA.tms.filter(t => !t.survey && match(t));
  if (ref.length) {
    const open = q ? true : !!S.open._ref;
    h += '<div class="grp' + (open ? ' open' : '') + '"><div class="grp-h" data-grp="_ref"><span class="caret">▸</span><span class="mini">' + shapeSvg(SYM.cat.tms.shape, SYM.cat.tms.color || '#ffffff', 14) + '</span>참고: 다른 하천 자동측정소<span class="n">' + ref.length + '곳</span></div><div class="grp-b">';
    ref.forEach(t => h += rowHtml(t, '', t.mb + ' · ' + (t.addr || '')));
    h += '</div></div>';
  }
  $('#ptList').innerHTML = h || '<div class="hint">찾는 지점이 없습니다.</div>';
  $('#ptList').querySelectorAll('.grp-h').forEach(g => g.onclick = e => {
    if (e.target.dataset.addall) { addAll(e.target.dataset.addall); return; }
    const k = g.dataset.grp; S.open[k] = !S.open[k]; store.set('open', S.open); g.parentNode.classList.toggle('open', S.open[k]);
  });
  bindRows('#ptList');
  $('#gradeHint').innerHTML = S.color === 'sym' ? '하천 이름을 누르면 펼쳐집니다. 지점은 <b>상류 → 하류</b> 순서입니다.'
    : S.color + ' 최근 12개월 평균 등급: ' + GRADE.names.map((n, i) => '<span style="color:' + GRADE.colors[i] + '">●</span>' + n.split(' ')[0]).join(' ') + ' <span style="color:#cbd5e1">●</span>자료 없음';
}
function rowHtml(o, tags, sub) {
  const on = inPlan(o.uid);
  return '<div class="row' + (o.check ? ' chk' : '') + (on ? ' inplan' : '') + '" data-uid="' + o.uid + '">' + symMini(o, o.kind === '물환경' ? pointFill(o) : null) + '<div class="txt"><div class="nm">' + esc(o.n) + tags + '</div><div class="sub">' + esc(sub || '') + '</div></div>' +
    (o.lat != null ? '<button class="add' + (on ? ' on' : '') + '" data-add="' + o.uid + '" title="출장 계획에 담기/빼기">' + (on ? '✓' : '＋') + '</button>' : '') + '</div>';
}
function bindRows(sel) {
  document.querySelectorAll(sel + ' .row').forEach(r => r.onclick = e => { if (e.target.dataset.add) { toggleTrip(e.target.dataset.add); return; } focusOn(r.dataset.uid); });
}
function focusOn(uid) {
  const o = IDX[uid]; if (!o || o.lat == null) { toast('지도 위치가 없는 지점입니다.'); return; }
  const mk = ptMk[uid] || plantMk[uid];
  if (uid.startsWith('pl:') && !map.hasLayer(LY.plants)) LY.plants.addTo(map);
  if (uid.startsWith('tms:') && !map.hasLayer(LY.tms)) LY.tms.addTo(map);
  if (uid.startsWith('pt:') && !map.hasLayer(LY.pts)) LY.pts.addTo(map);
  map.setView([o.lat, o.lon], Math.max(map.getZoom(), 13));
  if (mk) setTimeout(() => mk.openPopup(), 250);
  if (innerWidth <= 820) $('#side').classList.remove('open');
  else if ($('#app').classList.contains('fold')) toggleFold(false);
}
function renderPlants() {
  const q = ($('#q').value || '').trim(), f = $('#mbSel').value;   // 검색어는 위 검색 상자 하나를 함께 쓴다
  const rows = DATA.plants.filter(p => (!f || p.mb === f) && (!q || (p.n + p.sg + p.addr).includes(q)))
    .sort((a, b) => (DATA.mbs.findIndex(m => m.이름 === a.mb) - DATA.mbs.findIndex(m => m.이름 === b.mb)) || a.n.localeCompare(b.n, 'ko'));
  $('#plantHint').innerHTML = rows.length + '곳 · 지도에 보려면 <b>지도 층</b> 탭에서 처리시설을 켭니다.' + (rows.some(r => r.check) ? ' 노란 행 = 중권역 확인 필요' : '');
  $('#plantList').innerHTML = rows.map(p => rowHtml(p, '', p.t + ' · ' + p.sg + ' · ' + p.mb + (p.cap ? ' · ' + fmt(p.cap, 0) + ' m³/일' : ''))).join('') || '<div class="hint">없습니다.</div>';
  bindRows('#plantList');
}
