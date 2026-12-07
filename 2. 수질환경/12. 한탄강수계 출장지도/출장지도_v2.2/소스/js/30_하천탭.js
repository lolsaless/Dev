/* 30_하천탭.js — 하천 묶음 칩
   전체 구조: 문서/부품설계도.md */
/* ───────────── 하천 탭 ───────────── */
function renderRivbar() {
  const n = t => DATA.points.filter(p => p.tab === t).length;
  $('#rivbar').innerHTML = '<button data-tab=""' + (!S.tab ? ' class="active"' : '') + '>전체 <span>' + DATA.points.length + '</span></button>' +
    TABS.map(t => '<button data-tab="' + esc(t) + '"' + (S.tab === t ? ' class="active"' : '') + ' style="--c:' + tabColor(t) + '"><i></i>' + esc(t) + ' <span>' + n(t) + '</span></button>').join('');
  $('#rivbar').querySelectorAll('button').forEach(b => b.onclick = () => selectTab(b.dataset.tab));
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
