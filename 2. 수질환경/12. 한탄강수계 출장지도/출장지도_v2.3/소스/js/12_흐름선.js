/* 12_흐름선.js — 하천 흐름선(상류→하류)과 화살표
   전체 구조: 문서/부품설계도.md */
/* 흐름선: 같은 하천 지점을 상류→하류로 이은 선 + 방향 화살표 */
const flowLines = [];
function bearing(a, b) { const p = Math.PI / 180, y = Math.sin((b[1] - a[1]) * p) * Math.cos(b[0] * p), x = Math.cos(a[0] * p) * Math.sin(b[0] * p) - Math.sin(a[0] * p) * Math.cos(b[0] * p) * Math.cos((b[1] - a[1]) * p); return Math.atan2(y, x) / p; }
function drawFlows() {
  LY.flow.clearLayers(); flowLines.length = 0;
  DATA.flows.forEach(f => {
    const c = (SYM.cat['tab:' + f.tab] || {}).color || tabColor(f.tab), w = +SYM.flow.width;
    const names = f.pts.map(id => (PID[id] || {}).n).join(' → ');
    const tip = '<b>' + esc(f.s) + '</b> 흐름(상류→하류)<br>' + esc(names) + '<br><span style="color:#64748b">' + (f.how === 'KRF' ? 'KRF 하천망을 따라 그림' : '실폭하천 면을 따라 찾은 길(KRF 없음, 확인 필요)') + '</span>';
    const halo = L.polyline(f.l, {pane: 'flow', color: '#fff', weight: w + 3, opacity: .9, interactive: false}).addTo(LY.flow);
    const ln = L.polyline(f.l, {pane: 'flow', color: c, weight: w, opacity: .95, lineCap: 'round'}).bindTooltip(tip, {sticky: true}).addTo(LY.flow);
    const ex = f.ext && f.ext.length > 1 ? L.polyline(f.ext, {pane: 'flow', color: c, weight: Math.max(1.5, w - 1), opacity: .8, dashArray: '2 7', lineCap: 'round'}).bindTooltip(esc(f.s) + ' 합류점까지', {sticky: true}).addTo(LY.flow) : null;
    const arrows = [];
    if (SYM.flow.arrows) {
      let acc = 0;
      for (let i = 1; i < f.l.length; i++) {
        const a = f.l[i - 1], b = f.l[i]; acc += kmBetween({lat: a[0], lon: a[1]}, {lat: b[0], lon: b[1]});
        if (acc >= ARROW_EVERY_KM) { acc = 0;
          const m = L.marker([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], {pane: 'flow', interactive: false, icon: L.divIcon({className: '', iconSize: [14, 14], iconAnchor: [7, 7],
            html: '<svg width="14" height="14" viewBox="0 0 14 14" style="transform:rotate(' + bearing(a, b).toFixed(0) + 'deg)"><path d="M3 9 7 4l4 5" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M3 9 7 4l4 5" fill="none" stroke="' + c + '" stroke-width="2.2" stroke-linecap="round"/></svg>'})}).addTo(LY.flow);
          arrows.push(m); }
      }
    }
    flowLines.push({f, parts: [halo, ln, ex].filter(Boolean), arrows});
  });
  applyDim();
}
