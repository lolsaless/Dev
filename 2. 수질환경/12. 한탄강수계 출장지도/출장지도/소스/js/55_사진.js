/* 55_사진.js — 현장 사진: 지도 핀(작은 사진), 날짜별 크게 보기, 사진 다시 읽기
   전체 구조: 문서/부품설계도.md
   목록은 tools/사진.py 가 만든 사진_자료/목록.js (window.HANTAN_PHOTOS). 사진은 HTML 밖에 있다. */
const PHOTO_GROUP_PX = 46;      // 화면에서 이 거리(px) 안의 사진은 핀 하나로 묶음
const PHOTO_NEAR_KM = 0.3;      // 크게 보기에서 "○○ 근처"로 적는 거리
function photoData() { return window.HANTAN_PHOTOS || {items: [], failed: []}; }
function photoList() { return photoData().items || []; }
const hasPos = p => p.lat != null && p.lon != null;

function drawPhotos() {
  LY.photos.clearLayers();
  const z = map.getZoom(), groups = [];
  photoList().filter(hasPos).forEach(p => {
    const pt = map.project([p.lat, p.lon], z);
    const g = groups.find(g => Math.hypot(g.pt.x - pt.x, g.pt.y - pt.y) < PHOTO_GROUP_PX);
    if (g) g.ps.push(p); else groups.push({pt, ps: [p]});
  });
  groups.forEach(g => {
    const last = g.ps[g.ps.length - 1];
    const m = L.marker([last.lat, last.lon], {pane: 'photos', icon: L.divIcon({className: '', iconSize: [44, 52], iconAnchor: [22, 54],
      html: '<div class="phpin"><img src="' + esc(encodeURI(last.th)) + '" alt="">' + (g.ps.length > 1 ? '<b>' + g.ps.length + '</b>' : '') + '</div>'})}).addTo(LY.photos);
    m.bindTooltip(esc(last.d) + (g.ps.length > 1 ? ' 외 ' + (g.ps.length - 1) + '장' : ''), {direction: 'top', offset: [0, -54]});
    m.on('click', () => openPhotos(g.ps));
  });
}

/* ───────────── 크게 보기 ───────────── */
let pv = {list: [], i: 0};
function openPhotos(list) {
  if (!list.length) return toast('볼 사진이 없습니다.');
  pv.list = list.slice().sort((a, b) => (a.d + a.t).localeCompare(b.d + b.t));
  const lastDay = pv.list[pv.list.length - 1].d;
  pv.i = pv.list.findIndex(p => p.d === lastDay);       // 가장 최근 날짜의 첫 사진부터
  $('#photoView').hidden = false; showPhoto();
}
function nearName(p) {
  if (!hasPos(p)) return '';
  let best = null, bd = PHOTO_NEAR_KM;
  DATA.points.concat(DATA.plants).forEach(o => { if (o.lat == null) return; const d = kmBetween(o, p); if (d <= bd) { bd = d; best = o; } });
  return best ? best.n + ' 근처 ' + Math.round(bd * 1000) + ' m' : '';
}
function showPhoto() {
  const p = pv.list[pv.i], days = [...new Set(pv.list.map(x => x.d))];
  $('#pvTitle').textContent = '현장 사진 ' + (pv.i + 1) + ' / ' + pv.list.length;
  $('#pvDates').innerHTML = days.map(d => '<button data-d="' + d + '"' + (d === p.d ? ' class="active"' : '') + '>' + d + ' <i>' + pv.list.filter(x => x.d === d).length + '</i></button>').join('');
  $('#pvDates').querySelectorAll('button').forEach(b => b.onclick = () => { pv.i = pv.list.findIndex(x => x.d === b.dataset.d); showPhoto(); });
  $('#pvImg').src = encodeURI(p.im);
  $('#pvCap').innerHTML = '<b>' + esc(p.d) + ' ' + esc(p.t) + '</b>' + (p.how ? ' <span class="ck">촬영일 확인 필요(' + esc(p.how) + ')</span>' : '') + ' · ' + esc(p.f) +
    (hasPos(p) ? ' · ' + [nearName(p), p.lat.toFixed(5) + ', ' + p.lon.toFixed(5)].filter(Boolean).map(esc).join(' · ') + ' <button id="pvGo">지도에서 보기</button>' : ' · <span class="ck">위치 정보 없음</span>');
  const go = $('#pvGo'); if (go) go.onclick = () => { closePhotos(); map.setView([p.lat, p.lon], Math.max(map.getZoom(), 15)); };
  // 아래 작은 사진: 고른 날짜의 사진
  $('#pvStrip').innerHTML = pv.list.map((x, i) => x.d === p.d ? '<img data-i="' + i + '" src="' + esc(encodeURI(x.th)) + '" alt=""' + (i === pv.i ? ' class="active"' : '') + '>' : '').join('');
  $('#pvStrip').querySelectorAll('img').forEach(m => m.onclick = () => { pv.i = +m.dataset.i; showPhoto(); });
}
function stepPhoto(d) { pv.i = (pv.i + d + pv.list.length) % pv.list.length; showPhoto(); }
function closePhotos() { $('#photoView').hidden = true; $('#pvImg').removeAttribute('src'); }

/* ───────────── 지도 층 탭의 사진 칸 ───────────── */
function renderPhotoBox() {
  const all = photoList(), failed = photoData().failed || [], nopos = all.filter(p => !hasPos(p));
  $('#photoBox').innerHTML = '<h3>현장 사진</h3><div class="ph-sum">' +
    (all.length ? all.length + '장 · 지도에 ' + (all.length - nopos.length) + '장' + (nopos.length ? ' · <span class="ck">위치 없음 ' + nopos.length + '장</span>' : '') + ' · 읽은 때 ' + esc(photoData().made || '')
      : '아직 없습니다. <b>사진</b> 폴더에 사진을 넣고 ' + (serverMode() ? '<b>사진 다시 읽기</b>를 누르세요.' : '<b>사진_가져오기</b>를 실행한 뒤 F5.')) + '</div>' +
    (all.length && !serverMode() ? '<div class="ph-sum">새 사진을 넣었으면 <b>사진_가져오기</b>를 실행한 뒤 F5.</div>' : '') +
    (failed.length ? '<div class="ph-sum"><span class="ck">읽지 못한 사진 ' + failed.length + '장</span> ' + esc(failed.map(f => f.f + '(' + f.why + ')').join(', ')) + '</div>' : '') +
    '<div class="ph-act">' + (all.length ? '<button class="chip-btn" id="phAll">날짜별 모두 보기</button>' : '') +
    (nopos.length ? '<button class="chip-btn" id="phNoPos">위치 없는 사진</button>' : '') +
    (serverMode() ? '<button class="chip-btn main" id="phScan">사진 다시 읽기</button>' : '') + '</div>';
  const a = $('#phAll'); if (a) a.onclick = () => openPhotos(photoList());
  const n = $('#phNoPos'); if (n) n.onclick = () => openPhotos(nopos);
  const s = $('#phScan'); if (s) s.onclick = async () => {
    s.disabled = true; s.textContent = '읽는 중…';
    try { await api('/api/photos', {}); location.reload(); }
    catch (e) { toast('사진을 읽지 못했습니다: ' + e.message, 8000); renderPhotoBox(); }
  };
}
function initPhotos() {
  drawPhotos(); renderPhotoBox();
  map.on('zoomend', drawPhotos);
  $('#pvClose').onclick = closePhotos; $('#pvPrev').onclick = () => stepPhoto(-1); $('#pvNext').onclick = () => stepPhoto(1);
  $('#photoView').onclick = e => { if (e.target === $('#photoView') || e.target.classList.contains('pv-main')) closePhotos(); };
  document.addEventListener('keydown', e => { if ($('#photoView').hidden) return;
    if (e.key === 'Escape') closePhotos(); else if (e.key === 'ArrowLeft') stepPhoto(-1); else if (e.key === 'ArrowRight') stepPhoto(1); });
}
