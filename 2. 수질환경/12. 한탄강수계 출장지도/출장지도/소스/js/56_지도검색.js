/* 56_지도검색.js — [지도검색]: V월드 검색 API 로 장소·주소·행정구역 찾기
   전체 구조: 문서/부품설계도.md
   - 파일로 열어도 되도록 JSONP(<script>)로 부른다. 밖으로 나가는 것은 검색어와 V월드 키뿐.
   - 인터넷이 막힌 PC에서는 "이 지도에 있는 곳" 결과만 나온다.
   - 응답 규격: https://www.vworld.kr/dev/v4dv_search2_s001.do */
const FIND_URL = 'https://api.vworld.kr/req/search';
const FIND_SIZE = 15;          // 장소 검색 한 번에 가져오는 수
const FIND_WAIT_MS = 8000;     // 이 시간 안에 답이 없으면 연결 실패
const FIND_LOCAL_MAX = 6;      // "이 지도에 있는 곳" 최대 줄 수
const findLayer = L.layerGroup().addTo(map), placeLayer = L.layerGroup().addTo(map);
let findSeq = 0, findList = [], findMk = {}, findState = null;

/* ── V월드 부르기 ── */
let jsonpNo = 0;
function jsonp(url) {
  return new Promise((res, rej) => {
    const cb = '__vw' + (++jsonpNo), s = document.createElement('script');
    const end = () => { clearTimeout(t); s.remove(); window[cb] = () => {}; };   // 늦게 온 답은 버림
    const t = setTimeout(() => { end(); rej(new Error('network')); }, FIND_WAIT_MS);
    window[cb] = j => { end(); res(j); };
    s.onerror = () => { end(); rej(new Error('network')); };
    s.src = url + '&callback=' + cb; document.head.appendChild(s);
  });
}
let vwCall = async params => {
  const p = Object.assign({service: 'search', request: 'search', version: '2.0', crs: 'EPSG:4326', format: 'json', errorformat: 'json', key: vwKey()}, params);
  const dom = store.get('vworldDomain', ''); if (dom) p.domain = dom;
  const j = await jsonp(FIND_URL + '?' + new URLSearchParams(p).toString());
  const r = (j && j.response) || {};
  if (r.status === 'NOT_FOUND') return {items: [], pages: 0};
  if (r.status !== 'OK') { const e = r.error || {}; const x = new Error(e.text || '알 수 없는 응답'); x.code = e.code || 'ERROR'; throw x; }
  const it = (r.result || {}).items || [];
  return {items: Array.isArray(it) ? it : [].concat(it.item || []), pages: +((r.page || {}).total || 1)};
};
/* 검색어 모양에 따라 무엇을 물을지 정한다 */
function findPlan(q) {
  const jobs = [];
  if (/\d/.test(q)) jobs.push({type: 'address', category: 'road', size: 5}, {type: 'address', category: 'parcel', size: 5});
  const lv = /[시군구]$/.test(q) ? 'L2' : /[읍면동]$/.test(q) ? 'L3' : /리$/.test(q) ? 'L4' : '';
  if (lv) jobs.push({type: 'district', category: lv, size: 5});
  jobs.push({type: 'place', size: FIND_SIZE});
  return jobs;
}
function findItem(x, type) {
  const pt = x.point || {}, lat = parseFloat(pt.y), lon = parseFloat(pt.x);
  if (!isFinite(lat) || !isFinite(lon)) return null;
  const a = x.address || {}, strip = s => String(s || '').replace(/<[^>]*>/g, '');
  const road = strip(a.road), jibun = strip(a.parcel);
  let n, cat;
  if (type === 'address') { const isRoad = String(a.category).toLowerCase() === 'road'; n = strip(a.bldnm) || (isRoad ? road : jibun) || road || jibun; cat = isRoad ? '도로명 주소' : '지번 주소'; }
  else if (type === 'district') { n = strip(x.title); cat = '행정구역'; }
  else { n = strip(x.title); cat = strip(x.category).split('>').pop().trim() || '장소'; }
  if (!n) return null;
  return {n, cat, road, jibun, lat: +lat.toFixed(6), lon: +lon.toFixed(6)};
}
/* 이 지도에 이미 있는 지점·측정소·처리장(인터넷 없이도 됨) */
function findLocal(q) {
  const k = q.replace(/\s/g, '').toLowerCase(), all = DATA.points.concat(DATA.tms.filter(t => !t.survey), DATA.plants);
  const hit = o => o.lat != null && (o.n + (o.stream || '') + addrOf(o)).replace(/\s/g, '').toLowerCase().includes(k);
  const byName = o => o.n.replace(/\s/g, '').toLowerCase().includes(k) ? 0 : 1;
  return all.filter(hit).sort((a, b) => byName(a) - byName(b)).slice(0, FIND_LOCAL_MAX);
}
function nearestPoint(o) {
  let best = null; DATA.points.forEach(p => { if (p.lat == null) return; const d = kmBetween(o, p); if (!best || d < best.d) best = {n: p.n, d}; });
  return best ? best.n + ' 에서 직선 ' + fmt(best.d, 1) + ' km' : '';
}

/* ── 검색 실행 ── */
async function runFind(more) {
  const q = (more ? findState.q : $('#q').value).normalize('NFC').trim();
  if (!q) { toast('검색할 이름이나 주소를 넣으세요.'); return; }
  const seq = ++findSeq;
  if (!more) { findState = {q, local: findLocal(q), page: 1, pages: 0, err: '', busy: true}; findList = []; }
  else { findState.busy = true; findState.err = ''; }
  const st = findState;
  if (!vwKey()) { st.busy = false; st.err = 'nokey'; renderFind(); drawFindPins(); return; }
  renderFind();
  const jobs = more ? [{type: 'place', size: FIND_SIZE, page: st.page + 1}] : findPlan(q);
  const got = await Promise.allSettled(jobs.map(j => vwCall(Object.assign({query: q}, j))));
  if (seq !== findSeq) return;                 // 그 사이 새로 검색함
  st.busy = false;
  const seen = new Set(findList.map(x => x.n + x.lat.toFixed(4) + x.lon.toFixed(4)));
  got.forEach((g, i) => {
    if (g.status !== 'fulfilled') return;
    if (jobs[i].type === 'place') { st.pages = g.value.pages; st.page = jobs[i].page || 1; }
    g.value.items.forEach(x => { const o = findItem(x, jobs[i].type); if (!o) return; const k = o.n + o.lat.toFixed(4) + o.lon.toFixed(4); if (!seen.has(k)) { seen.add(k); findList.push(o); } });
  });
  const fail = got.find(g => g.status === 'rejected');
  if (fail) st.err = fail.reason.code ? fail.reason.code + ' · ' + fail.reason.message : 'network';
  renderFind(); drawFindPins(!more);
}
function findErrHtml(err) {
  if (!err) return '';
  if (err === 'nokey') return '<div class="notice warn">지도검색은 <b>V월드 인증키</b>가 필요합니다. <button class="link-btn" id="findKey">API 키 넣기</button></div>';
  if (err === 'network') return '<div class="notice warn">V월드에 연결하지 못했습니다. 인터넷이 필요합니다(행정망에서는 막힐 수 있습니다).</div>';
  return '<div class="notice warn">V월드 검색 오류: ' + esc(err) + (/KEY/.test(err) ? ' <button class="link-btn" id="findKey">API 키 확인</button>' : '') + '</div>';
}
function renderFind() {
  const st = findState, out = $('#findOut');
  if (!st) { out.innerHTML = '<div class="find-help"><b>일반 지도 앱처럼 찾습니다.</b><br>위 칸에 이름이나 주소를 넣고 <b>Enter</b><br><span>예) 포천시청 · 영평교 · 이동면 도평리 · 포천시 중앙로 87</span><br><br>찾는 말과 V월드 키만 V월드로 보냅니다.</div>'; return; }
  let h = '';
  if (st.local.length) h += '<div class="find-head">이 지도에 있는 곳</div>' + st.local.map(o => '<button class="find-row local" data-local="' + esc(o.uid) + '"><i>●</i><span><b>' + esc(o.n) + '</b> <em>' + kindName(o) + '</em><small>' + esc(addrOf(o)) + '</small></span></button>').join('');
  h += '<div class="find-head">V월드 검색' + (findList.length ? ' <span>' + findList.length + '곳</span>' : '') + '</div>' + findErrHtml(st.err);
  h += findList.map((o, i) => '<button class="find-row" data-i="' + i + '"><i>' + (i + 1) + '</i><span><b>' + esc(o.n) + '</b> <em>' + esc(o.cat) + '</em><small>' + esc(o.road || o.jibun) + '</small><small class="near">' + esc(nearestPoint(o)) + '</small></span></button>').join('');
  if (st.busy) h += '<div class="find-none">찾는 중…</div>';
  else if (!findList.length && !st.err) h += '<div class="find-none">검색 결과가 없습니다. 시·군 이름을 붙이거나 더 짧게 넣어 보세요.</div>';
  else if (findList.length && st.page < st.pages) h += '<button class="chip-btn find-more" id="findMore">장소 더 보기</button>';
  out.innerHTML = h;
  out.querySelectorAll('[data-i]').forEach(b => b.onclick = () => showFound(+b.dataset.i));
  out.querySelectorAll('[data-local]').forEach(b => b.onclick = () => focusOn(b.dataset.local));
  const k = $('#findKey'); if (k) k.onclick = () => openKey();
  const m = $('#findMore'); if (m) m.onclick = () => runFind(true);
}

/* ── 지도 표시 ── */
// 같은 곳은 언제 찾아도 같은 번호표(uid)를 갖게 좌표+이름으로 만든다
const placeUid = o => 'sr:' + o.lat.toFixed(5) + ',' + o.lon.toFixed(5) + ':' + o.n;
function asPlace(o) {
  const uid = placeUid(o);
  if (!IDX[uid]) IDX[uid] = {uid, n: o.n, lat: o.lat, lon: o.lon, addr: o.road && o.jibun && o.road !== o.jibun ? o.jibun + ' (' + o.road + ')' : o.jibun || o.road, cat: o.cat, mb: '', stream: '', tab: ''};
  return IDX[uid];
}
function keepPlace(uid) { if (IDX[uid]) { PLACES[uid] = IDX[uid]; store.set('places', PLACES); } }
function placePopup(o) {
  return '<div class="pp"><div class="pp-h">' + esc(o.n) + '</div><div class="pp-sub">지도검색(V월드)' + (o.cat ? ' · ' + esc(o.cat) : '') + '</div>' +
    '<table class="kv"><tr><td>주소</td><td>' + esc(o.addr || '(주소 없음)') + '</td></tr><tr><td>좌표</td><td>' + o.lat + ', ' + o.lon + '</td></tr><tr><td>가까운 지점</td><td>' + esc(nearestPoint(o)) + '</td></tr></table>' +
    '<div class="links">' + tripBtn(o) + links(o) + '</div></div>';
}
function drawFindPins(fit) {
  findLayer.clearLayers(); findMk = {};
  if (!S.finding) return;
  findList.forEach((x, i) => {
    const o = asPlace(x);
    findMk[i] = L.marker([o.lat, o.lon], {zIndexOffset: 1800, icon: L.divIcon({className: '', iconSize: [24, 30], iconAnchor: [12, 30], popupAnchor: [0, -28], html: '<div class="findpin"><span>' + (i + 1) + '</span></div>'})})
      .bindPopup(() => placePopup(o), {maxWidth: 340, minWidth: 260}).addTo(findLayer);
  });
  if (fit && findList.length) map.fitBounds(findList.map(o => [o.lat, o.lon]), {padding: [60, 60], maxZoom: 15, animate: false});
}
// 출장 계획에 담은 검색 장소는 검색을 닫아도 지도에 남긴다
function drawPlaces() {
  placeLayer.clearLayers();
  S.plan.items.forEach(it => { const o = IDX[it.u]; if (!o || !it.u.startsWith('sr:')) return;
    L.marker([o.lat, o.lon], {zIndexOffset: 1500, icon: L.divIcon({className: '', iconSize: [14, 14], iconAnchor: [7, 7], popupAnchor: [0, -8], html: '<div class="placedot"></div>'})})
      .bindPopup(() => placePopup(o), {maxWidth: 340, minWidth: 260}).addTo(placeLayer); });
}
function showFound(i) {
  const mk = findMk[i]; if (!mk) return;
  $('#findOut').querySelectorAll('[data-i]').forEach(b => b.classList.toggle('active', +b.dataset.i === i));
  if (innerWidth <= 820) $('#side').classList.remove('open');
  map.setView(mk.getLatLng(), Math.max(map.getZoom(), 16), {animate: false}); mk.openPopup();
}

/* ── 켜고 끄기 ── */
function setFind(on) {
  S.finding = on;
  $('#side').classList.toggle('finding', on); if (on) $('#side').classList.add('open');
  $('#btnFind').classList.toggle('on', on); $('#btnFind').setAttribute('aria-pressed', String(on));
  $('#qGo').hidden = !on;
  const q = $('#q');
  q.placeholder = on ? '장소·주소 검색 (Enter)' : q.dataset.ph;
  q.value = on ? (findState ? findState.q : '') : '';
  if (on) { renderFind(); drawFindPins(); q.focus(); }
  else { findSeq++; if (findState) findState.busy = false; findLayer.clearLayers(); map.closePopup(); renderPoints(); renderPlants(); }
}
function initFind() {
  const q = $('#q'); q.dataset.ph = q.placeholder;
  $('#btnFind').onclick = () => setFind(!S.finding);
  $('#qGo').onclick = () => runFind();
  q.addEventListener('keydown', e => { if (!S.finding || e.isComposing) return; if (e.key === 'Enter') runFind(); else if (e.key === 'Escape') { e.preventDefault(); setFind(false); } });
}
