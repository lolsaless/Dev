/* 03_심볼.js — 심볼 기본값·저장·모양 그리기
   전체 구조: 문서/부품설계도.md */
/* ───────────── 심볼 설정 ───────────── */
function defaultSym() {
  const D = SYM_DEFAULT, o = {cat: {}, over: {}, flow: Object.assign({}, D.flow), label: D.label};
  TABS.forEach(t => o.cat['tab:' + t] = {shape: D.point.shape, color: tabColor(t), size: D.pointSize[t] || D.point.size});
  o.cat.tms = Object.assign({}, D.tms);               // 자동측정소 하나로. 색 '' = 조사지점은 하천 묶음 색, 그 밖의 측정소는 흰색
  o.cat.plant = Object.assign({}, D.plant);
  return o;
}
let SYM = (() => { const d = defaultSym(), s = store.get('sym', null); if (!s) return d;
  if (s.cat && !s.cat.tms && s.cat.tmsSurvey) s.cat.tms = s.cat.tmsSurvey;   // v2.2 이전 설정(자동측정소 두 갈래) 옮기기
  Object.keys(d.cat).forEach(k => d.cat[k] = Object.assign(d.cat[k], (s.cat || {})[k] || {}));
  return Object.assign(d, {over: s.over || {}, flow: Object.assign(d.flow, s.flow || {}), label: s.label || d.label}); })();
const saveSym = () => store.set('sym', SYM);
function symFor(o) {
  let base;
  if (o.uid.startsWith('pl:')) base = SYM.cat.plant;
  else if (o.uid.startsWith('tms:')) base = Object.assign({}, SYM.cat.tms, {color: SYM.cat.tms.color || '#ffffff'});
  else if (o.kind === '하천TMS') base = Object.assign({}, SYM.cat.tms, {color: SYM.cat.tms.color || (SYM.cat['tab:' + o.tab] || {}).color || tabColor(o.tab)});
  else base = SYM.cat['tab:' + o.tab] || {shape: 'circle', color: '#94a3b8', size: 14};
  return Object.assign({}, base, SYM.over[o.uid] || {});
}
function shapeSvg(shape, color, size, ring) {
  const z = size, st = ring || (color.toLowerCase() === '#ffffff' ? '#334155' : '#ffffff'), sw = 2.2;
  const box = 'viewBox="0 0 24 24" width="' + z + '" height="' + z + '"';
  const a = 'fill="' + color + '" stroke="' + st + '" stroke-width="' + sw + '" stroke-linejoin="round"';
  const g = {
    circle: '<circle cx="12" cy="12" r="9.6" ' + a + '/>',
    square: '<rect x="3" y="3" width="18" height="18" rx="2.5" ' + a + '/>',
    triangle: '<polygon points="12,2.2 22.2,20.6 1.8,20.6" ' + a + '/>',
    diamond: '<polygon points="12,1.5 22.5,12 12,22.5 1.5,12" ' + a + '/>',
    star: '<polygon points="12,1.5 15,8.6 22.5,9.3 16.8,14.3 18.6,21.7 12,17.8 5.4,21.7 7.2,14.3 1.5,9.3 9,8.6" ' + a + '/>',
    hexagon: '<polygon points="12,1.6 21.2,6.8 21.2,17.2 12,22.4 2.8,17.2 2.8,6.8" ' + a + '/>',
    pin: '<path d="M12 22.6s-7.6-7.3-7.6-12.6a7.6 7.6 0 0 1 15.2 0c0 5.3-7.6 12.6-7.6 12.6z" ' + a + '/><circle cx="12" cy="10" r="2.8" fill="' + st + '"/>',
  }[shape] || '';
  return '<svg ' + box + ' class="sym">' + g + '</svg>';
}
function iconFor(o, color) {
  const s = symFor(o), c = color || s.color, z = +s.size;
  return L.divIcon({className: 'symicon', iconSize: [z, z], iconAnchor: [z / 2, s.shape === 'pin' ? z * .95 : z / 2], html: shapeSvg(s.shape, c, z)});
}
