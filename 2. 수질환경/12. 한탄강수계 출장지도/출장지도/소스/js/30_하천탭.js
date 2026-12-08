/* 30_하천탭.js — 하천 묶음 칩
   전체 구조: 문서/부품설계도.md */
/* ───────────── 하천 탭 ───────────── */
function renderRivbar() {
  const n = t => DATA.points.filter(p => p.tab === t).length;
  $('#rivbar').innerHTML = '<button data-tab=""' + (!S.tab ? ' class="active"' : '') + '>전체 <span>' + DATA.points.length + '</span></button>' +
    TABS.map(t => '<button data-tab="' + esc(t) + '"' + (S.tab === t ? ' class="active"' : '') + ' style="--c:' + tabColor(t) + '"><i></i>' + esc(t) + ' <span>' + n(t) + '</span></button>').join('');
  const bs = [...$('#rivbar').querySelectorAll('button')];
  bs.forEach(b => b.onclick = () => selectTab(b.dataset.tab));
  // 칩 크기를 글자 수대로 두지 않고, 가장 긴 칩에 맞춰 모두 같은 너비로
  bs.forEach(b => b.style.width = '');
  const w = Math.max(...bs.map(b => b.getBoundingClientRect().width));
  if (w > 0) bs.forEach(b => b.style.width = Math.ceil(w) + 'px');
}
function selectTab(t) {
  S.tab = t; store.set('tab', t);
  if (t) { S.open = {[t]: true}; store.set('open', S.open); }
  renderRivbar(); applyDim(); renderPoints();
  const ll = DATA.points.filter(p => p.lat != null && (!t || p.tab === t)).map(p => [p.lat, p.lon]);
  const f = DATA.flows.filter(x => !t || x.tab === t).flatMap(x => x.l);
  if (ll.length) map.fitBounds(ll.concat(f), {padding: [40, 40], maxZoom: 14});
  showTab('pts');
}
