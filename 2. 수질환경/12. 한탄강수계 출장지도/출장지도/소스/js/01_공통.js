/* 01_공통.js — 공통 도구: $, esc, fmt, 저장소, 알림, 복사, 내려받기, 작은 그래프
   전체 구조: 문서/부품설계도.md */
/* ───────────── 공통 ───────────── */
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const fmt = (v, d) => v == null || isNaN(v) ? '–' : Number(v).toLocaleString('ko-KR', {maximumFractionDigits: d, minimumFractionDigits: 0});
const MB = {}; DATA.mbs.forEach(m => MB[m.이름] = m);
const mbColor = n => (MB[n] || {}).색 || '#94a3b8';
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(STORE_KEY) || '{}')[k]; return v === undefined ? d : v; } catch (e) { return d; } },
  set(k, v) { try { const o = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); o[k] = v; localStorage.setItem(STORE_KEY, JSON.stringify(o)); } catch (e) { /* 저장 불가(사생활 보호 창 등) */ } },
};
function toast(msg, ms) { const t = $('#toast'); t.textContent = msg; t.style.display = 'block'; clearTimeout(toast._t); toast._t = setTimeout(() => t.style.display = 'none', ms || 3500); }
// 정확한 주소(좌표로 찾은 것). 위치를 고친 뒤 아직 다시 만들지 않았으면 예전 주소를 쓰지 않는다
function exactAddr(o) { return o && o.ax && o.axAt && o.lat === o.axAt[0] && o.lon === o.axAt[1] ? [o.ax.j, o.ax.r ? '(' + o.ax.r + (o.ax.b ? ', ' + o.ax.b : '') + ')' : ''].filter(Boolean).join(' ') : ''; }
function addrOf(o) { return exactAddr(o) || o.addr || ''; }
function kmBetween(a, b) { const p = Math.PI / 180, x = Math.sin((b.lat - a.lat) * p / 2) ** 2 + Math.cos(a.lat * p) * Math.cos(b.lat * p) * Math.sin((b.lon - a.lon) * p / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); }
function links(o) {
  const n = encodeURIComponent(o.n), ll = o.lat + ',' + o.lon;
  return '<a href="https://map.kakao.com/link/to/' + n + ',' + ll + '" target="_blank" rel="noopener" class="main">카카오 길찾기</a>' +
    '<a href="https://map.kakao.com/link/map/' + n + ',' + ll + '" target="_blank" rel="noopener">카카오맵</a>' +
    '<a href="https://map.naver.com/p/directions/-/' + o.lon + ',' + o.lat + ',' + n + ',,/-/car" target="_blank" rel="noopener">네이버</a>' +
    '<button data-copy="' + ll + '">좌표 복사</button>';
}
function copyText(t) {
  const done = () => toast('복사했습니다: ' + (t.length > 40 ? t.slice(0, 40) + '…' : t));
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, () => fallback());
  else fallback();
  function fallback() { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); done(); } catch (e) { prompt('복사하세요', t); } a.remove(); }
}
function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type: type || 'text/plain'})); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

/* 작은 선그래프(SVG) */
function spark(xs, ys, opt) {
  opt = opt || {};
  const W = 300, H = 92, L_ = 34, R = 6, T = 8, B = 18;
  const pts = ys.map((v, i) => [i, v]).filter(p => p[1] != null);
  if (!pts.length) return '<div class="note">그래프로 그릴 값이 없습니다.</div>';
  let lo = Math.min(...pts.map(p => p[1])), hi = Math.max(...pts.map(p => p[1]));
  if (opt.lines) opt.lines.forEach(l => { if (l.v <= hi * 1.6) hi = Math.max(hi, l.v); });
  if (lo === hi) { lo = lo * 0.9; hi = hi * 1.1 || 1; } lo = Math.min(lo, 0);
  const n = Math.max(1, ys.length - 1), X = i => L_ + (W - L_ - R) * i / n, Y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
  let s = '<svg class="spark" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">';
  [lo, (lo + hi) / 2, hi].forEach(v => { s += '<line x1="' + L_ + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="#e2e8f0"/><text x="' + (L_ - 3) + '" y="' + (Y(v) + 3) + '" font-size="9" text-anchor="end" fill="#64748b">' + fmt(v, hi < 1 ? 3 : hi < 10 ? 1 : 0) + '</text>'; });
  (opt.lines || []).forEach(l => { if (l.v >= lo && l.v <= hi) s += '<line x1="' + L_ + '" x2="' + (W - R) + '" y1="' + Y(l.v) + '" y2="' + Y(l.v) + '" stroke="' + l.c + '" stroke-dasharray="3 3"/>'; });
  let d = '', prev = -9;
  pts.forEach(p => { d += (p[0] - prev > 1 ? 'M' : 'L') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1); prev = p[0]; });
  s += '<path d="' + d + '" fill="none" stroke="' + (opt.color || '#1d5ba3') + '" stroke-width="1.6"/>';
  pts.forEach(p => s += '<circle cx="' + X(p[0]).toFixed(1) + '" cy="' + Y(p[1]).toFixed(1) + '" r="1.8" fill="' + (opt.color || '#1d5ba3') + '"><title>' + esc(xs[p[0]]) + ': ' + fmt(p[1], 3) + '</title></circle>');
  const step = Math.max(1, Math.ceil(xs.length / 6));
  xs.forEach((x, i) => { if (i % step === 0 || i === xs.length - 1) s += '<text x="' + X(i) + '" y="' + (H - 4) + '" font-size="9" text-anchor="middle" fill="#64748b">' + esc(String(x).slice(2, 7)) + '</text>'; });
  return s + '</svg>';
}
function gradeOf(item, v) { if (v == null || !GRADE[item]) return null; const t = GRADE[item]; for (let i = 0; i < t.length; i++) if (v <= t[i]) return i; return t.length; }
const r5 = v => Math.round(v * 1e5) / 1e5;       // 좌표 소수 5자리(약 1 m)
// 출장지도_열기(tools/서버.py)로 연 경우에만 true: 카카오 경로·키 저장·설정 저장이 된다
const serverMode = () => /^https?:$/.test(location.protocol) && /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
async function api(path, body) {
  const r = await fetch(path, body === undefined ? {} : {method: 'POST', headers: API_HEADER, body: JSON.stringify(body)});
  let j = {}; try { j = await r.json(); } catch (e) { /* 빈 응답 */ }
  if (!r.ok) { const er = new Error(j.error || ('HTTP ' + r.status)); er.data = j; throw er; }
  return j;
}
