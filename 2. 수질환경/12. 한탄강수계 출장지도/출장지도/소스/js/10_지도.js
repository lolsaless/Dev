/* 10_지도.js — 지도 만들기와 배경지도
   전체 구조: 문서/부품설계도.md */
/* ───────────── 지도 ───────────── */
const map = L.map('map', {zoomControl: false}).setView(START_VIEW.slice(0, 2), START_VIEW[2]);
L.control.zoom({position: 'topright', zoomInTitle: '확대', zoomOutTitle: '축소'}).addTo(map);
L.control.scale({imperial: false, position: 'bottomright'}).addTo(map);
[['sgg', 300], ['areas', 330], ['rivpoly', 360], ['sriv', 380], ['flow', 420], ['route', 440], ['plants', 600], ['pts', 650], ['photos', 660]]
  .forEach(([n, z]) => { map.createPane(n); map.getPane(n).style.zIndex = z; });
map.getPane('sgg').style.pointerEvents = 'none'; map.getPane('rivpoly').style.pointerEvents = 'none';
map.getPane('areas').style.pointerEvents = 'none';   // 중권역 면: 마우스 글상자·테두리 상자가 뜨지 않게

/* 배경지도 */
let base = null, tileFails = 0;
function vwKey() { return DATA.meta.vworldKey || store.get('vworldKey', ''); }
function makeBase(kind) {
  if (kind === 'auto') kind = vwKey() ? DEFAULT_BASE : 'osm';
  if (kind.startsWith('vw_')) {
    let k = vwKey();
    if (!k) { toast('V월드 지도는 키가 필요합니다. 왼쪽 위 [API 키]에서 넣으세요. 지금은 OSM 으로 보여 줍니다.', 6000); return makeBase('osm'); }
    const lay = {vw_white: ['white', 'png'], vw_base: ['Base', 'png'], vw_sat: ['Satellite', 'jpeg']}[kind];
    return L.tileLayer('https://api.vworld.kr/req/wmts/1.0.0/' + k + '/' + lay[0] + '/{z}/{y}/{x}.' + lay[1], {maxZoom: 19, minZoom: 6, attribution: '&copy; VWorld'});
  }
  if (kind === 'osm') return L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 19, attribution: '&copy; OpenStreetMap'});
  return null;
}
function setBase(kind) {
  if (base) map.removeLayer(base);
  tileFails = 0; base = makeBase(kind); S.base = kind; store.set('base', kind);
  const shown = kind === 'auto' ? (vwKey() ? DEFAULT_BASE : 'osm') : kind;
  document.querySelectorAll('#baseBox button').forEach(b => b.classList.toggle('active', b.dataset.base === (base ? shown : 'none')));
  if (base) {
    base.on('tileerror', () => { if (++tileFails === 4) { setBase('none'); toast('배경지도를 불러오지 못해 "배경 없음"으로 바꿨습니다. (행정망·오프라인이면 정상) 하천 면·시군 경계는 그대로 보입니다.', 6000); } });
    base.addTo(map); base.bringToBack();
  }
  map.getContainer().style.background = base ? '#eef3f8' : '#f7f9fb';
}
