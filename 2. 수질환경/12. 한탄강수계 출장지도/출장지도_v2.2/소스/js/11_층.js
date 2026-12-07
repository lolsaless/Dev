/* 11_층.js — 보이는 층 목록과 바탕 도형(시군·하천면·집수구역)
   전체 구조: 문서/부품설계도.md */
/* 층 */
const LY = {sgg: L.layerGroup(), areas: L.layerGroup(), riv: L.layerGroup(), sriv: L.layerGroup(), area: L.layerGroup(),
  flow: L.layerGroup(), plants: L.layerGroup(), tms: L.layerGroup(), pts: L.layerGroup()};
const LAYER_DEF = [
  ['pts', '조사지점', '#1d5ba3', true], ['flow', '하천 흐름선(상류→하류)', '#0f766e', true], ['tms', '참고: 다른 하천 자동측정소', '#7c3aed', true],
  ['plants', '하수·폐수 처리시설(TMS)', '#64748b', false], ['areas', '중권역 경계(KRF 집수구역 합침)', '#c084fc', true],
  ['riv', '실폭하천 면', '#6fa8e8', true], ['sriv', '소하천 선', '#60a5fa', false], ['sgg', '시군 경계', '#94a3b8', true],
  ['area', '하천 면 자료 범위', '#f43f5e', false],
];
function buildLayerBox() {
  const on = Object.assign(Object.fromEntries(LAYER_DEF.map(d => [d[0], d[3]])), S.layers || {});
  $('#layerChecks').innerHTML = LAYER_DEF.map(d => '<label><input type="checkbox" data-l="' + d[0] + '"' + (on[d[0]] ? ' checked' : '') + '><i class="sw" style="background:' + d[2] + '"></i>' + d[1] + '</label>').join('') +
    '<label><input type="checkbox" id="chkLabels"' + (store.get('labels', true) ? ' checked' : '') + '>지점 이름 늘 표시(확대 ' + LABEL_ZOOM + ' 이상)</label>';
  $('#layerChecks').querySelectorAll('input[data-l]').forEach(c => { const k = c.dataset.l; if (c.checked) LY[k].addTo(map); c.onchange = () => { c.checked ? LY[k].addTo(map) : map.removeLayer(LY[k]); saveLayers(); }; });
  $('#chkLabels').onchange = e => { store.set('labels', e.target.checked); updateLabels(); };
}
function saveLayers() { const o = {}; $('#layerChecks').querySelectorAll('input[data-l]').forEach(c => o[c.dataset.l] = c.checked); S.layers = o; store.set('layers', o); }

/* 바탕 도형 */
function drawStatic() {
  DATA.sigungu.forEach(s => L.polygon(s.r, {pane: 'sgg', color: '#64748b', weight: 1, dashArray: '4 3', fill: false, interactive: false}).addTo(LY.sgg));
  DATA.sigungu.forEach(s => { const b = L.polygon(s.r).getBounds().getCenter(); L.marker(b, {pane: 'sgg', interactive: false, icon: L.divIcon({className: '', html: '<div class="sgglab">' + esc(s.n) + '</div>'})}).addTo(LY.sgg); });
  DATA.rivers.forEach(rg => L.polygon(rg, {pane: 'rivpoly', weight: .4, color: '#4f8fd8', fillColor: '#6fa8e8', fillOpacity: .6, interactive: false}).addTo(LY.riv));
  DATA.sriver.forEach(r => r.l.forEach(l => L.polyline(l, {pane: 'sriv', color: '#60a5fa', weight: 1, opacity: .8}).bindTooltip(r.n || '(이름 없는 소하천)', {sticky: true}).addTo(LY.sriv)));
  DATA.areas.forEach(a => {
    const pg = L.polygon(a.r, {pane: 'areas', color: mbColor(a.mb), weight: 2, dashArray: '8 5', fillColor: mbColor(a.mb), fillOpacity: .06}).addTo(LY.areas);
    pg.bindTooltip(esc(a.mb) + ' 중권역 (KRF 집수구역 ' + a.n + '개 합침)', {sticky: true});
    L.marker(pg.getBounds().getCenter(), {pane: 'areas', interactive: false, icon: L.divIcon({className: '', html: '<div class="mblab" style="color:' + mbColor(a.mb) + '">' + esc(a.mb) + '</div>'})}).addTo(LY.areas);
  });
  if (DATA.riverArea) L.geoJSON(DATA.riverArea, {style: {color: '#f43f5e', weight: 1.2, dashArray: '6 4', fill: false}, onEachFeature: (f, l) => l.bindTooltip('하천 면 자료 범위: ' + f.properties.중권역)}).addTo(LY.area);
}
