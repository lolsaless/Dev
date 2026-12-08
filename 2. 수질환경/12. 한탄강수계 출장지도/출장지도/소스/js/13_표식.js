/* 13_표식.js — 조사지점·자동측정소·처리시설 표식, 이름표, 흐림
   전체 구조: 문서/부품설계도.md */
/* 조사지점·자동측정소·처리시설 표식 */
const ptMk = {}, plantMk = {};
function drawPoints() {
  LY.pts.clearLayers(); LY.tms.clearLayers();
  DATA.tms.forEach(t => { if (t.survey) return;
    const m = L.marker([t.lat, t.lon], {pane: 'pts', icon: iconFor(t), zIndexOffset: 500}).addTo(LY.tms);
    m.bindTooltip(esc(t.n) + ' 자동측정소', {direction: 'right', offset: [10, 0], className: 'stlab'}); m.bindPopup(() => tmsPopup(t), {maxWidth: 340, minWidth: 270}); ptMk[t.uid] = m; });
  DATA.points.forEach(p => { if (p.lat == null) return;
    const m = L.marker([p.lat, p.lon], {pane: 'pts', icon: iconFor(p, pointFill(p)), zIndexOffset: p.kind === '하천TMS' ? 1000 : 800, draggable: !!S.dragEdit}).addTo(LY.pts);
    if (S.dragEdit) m.on('dragend', e => { const ll = e.target.getLatLng(); setLoc(p.uid, {lat: r5(ll.lat), lon: r5(ll.lng)}); toast(p.n + ' 위치를 옮겼습니다. (위치·이름 창에서 되돌릴 수 있음)'); });
    m.bindTooltip(esc(p.n), {direction: 'right', offset: [symFor(p).size / 2 + 2, 0], className: 'stlab'});
    m.bindPopup(() => p.kind === '하천TMS' ? tmsPopup(p) : wqPopup(p), {maxWidth: 360, minWidth: 280}); ptMk[p.uid] = m; });
  updateLabels(); applyDim();
}
function drawPlants() {
  LY.plants.clearLayers();
  DATA.plants.forEach(p => {
    const m = L.marker([p.lat, p.lon], {pane: 'plants', icon: iconFor(p)}).addTo(LY.plants);
    m.bindTooltip(esc(p.n) + (p.check ? ' · 중권역 확인 필요' : '')); m.bindPopup(() => plantPopup(p), {maxWidth: 340, minWidth: 270}); plantMk[p.uid] = m;
  });
}
function updateLabels() {
  document.documentElement.style.setProperty('--label-size', SYM.label + 'px');
  const want = store.get('labels', true) && map.getZoom() >= LABEL_ZOOM;
  Object.values(ptMk).forEach(m => { const t = m.getTooltip(); if (!t || t.options.permanent === want) return; m.unbindTooltip(); m.bindTooltip(t._content, Object.assign({}, t.options, {permanent: want})); });
}
map.on('zoomend', updateLabels);
function applyDim() {
  Object.entries(ptMk).forEach(([u, m]) => { const o = IDX[u]; m.setOpacity(!S.tab || o.tab === S.tab ? 1 : DIM); });
  flowLines.forEach(x => { const on = !S.tab || x.f.tab === S.tab; x.parts.forEach(l => l.setStyle({opacity: on ? .95 : DIM})); x.arrows.forEach(a => a.setOpacity(on ? 1 : DIM)); });
}
