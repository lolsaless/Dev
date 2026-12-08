/* 02_자료.js — DATA 정리: 고유번호(uid), 하천 묶음, 지점 순서
   전체 구조: 문서/부품설계도.md */
/* ───────────── 자료 정리 ───────────── */
const IDX = {};
// 이 브라우저에서 새로 더한 지점(아직 설정 파일에 없음, js/51_위치편집.js). 설정에 저장하면 조사지점.csv 로 옮겨진다
let NEWPTS = store.get('newPts', []);
NEWPTS.forEach((q, i) => {
  const sib = DATA.points.find(p => p.stream === q.stream) || {};
  const tab = (DATA.tabs.find(t => (t.하천 || []).includes(q.stream)) || {}).이름 || '기타';
  DATA.points.push({id: 'N' + i, n: q.n, kind: q.kind, stream: q.stream, tab, mb: sib.mb || '', sys: sib.sys || '', lat: q.lat, lon: q.lon,
    addr: q.addr || '', code: '', note: '이 브라우저에서 추가(아직 설정 파일에 없음)', isNew: true});
});
// 조사지점 고유번호는 '원래 이름'(n0)으로 만든다 → 이름을 고쳐도 출장 계획·심볼 설정이 유지된다.
// nB·latB·lonB = 빌드 때 값(설정 파일 수정 포함), LOC = 이 브라우저에서 고친 값(js/51_위치편집.js)
let LOC = store.get('loc', {});
DATA.points.forEach(p => { p.n0 = p.n0 || p.n; p.uid = 'pt:' + p.n0 + ':' + p.kind; p.nB = p.n; p.latB = p.lat; p.lonB = p.lon; applyLoc(p); IDX[p.uid] = p; });
function applyLoc(p) {
  const e = LOC[p.uid] || {};
  p.n = e.n || p.nB; p.lat = e.lat != null ? e.lat : p.latB; p.lon = e.lon != null ? e.lon : p.lonB;
  p.edited = !!LOC[p.uid] || !!p.fileEdit;
}
DATA.tms.forEach(t => { t.uid = 'tms:' + t.n; IDX[t.uid] = t; t.survey = DATA.points.some(p => p.kind === '하천TMS' && p.n === t.n); });
DATA.plants.forEach(p => { p.uid = 'pl:' + p.n; IDX[p.uid] = p; });
// 지도검색에서 출장 계획에 담은 장소(이 브라우저에 저장). 04_상태 의 계획 정리보다 먼저 IDX 에 있어야 한다
let PLACES = store.get('places', {});
Object.keys(PLACES).forEach(u => IDX[u] = PLACES[u]);
const PID = {}; DATA.points.forEach(p => PID[p.id] = p);
// 하천 묶음(탭): 지점이 있는 것만, 설정 순서대로
const TAB = {}; DATA.tabs.forEach(t => TAB[t.이름] = t);
const TABS = DATA.tabs.filter(t => DATA.points.some(p => p.tab === t.이름)).map(t => t.이름);
if (DATA.points.some(p => !TAB[p.tab])) { TABS.push('기타'); TAB['기타'] = {이름: '기타', 하천: [], 색: '#94a3b8'}; }
const tabColor = n => (TAB[n] || {}).색 || '#94a3b8';
// 지점 순서: 흐름선 순서(상류→하류) → 설정 순서
const ORDER = {}; DATA.points.forEach((p, i) => ORDER[p.uid] = 1000 + i);
const STREAM_NO = {}; DATA.points.forEach(p => { if (!(p.stream in STREAM_NO)) STREAM_NO[p.stream] = Object.keys(STREAM_NO).length; });
DATA.flows.forEach(f => f.pts.forEach((id, i) => { if (PID[id]) ORDER[PID[id].uid] = i; }));
DATA.points.forEach(p => ORDER[p.uid] += (STREAM_NO[p.stream] || 0) * 10000);   // 하천별로 묶은 뒤 상류→하류
// 설정 하천_묶음의 "순서"가 있으면 그 묶음은 적은 순서 그대로(지류를 사이에 끼울 때)
DATA.tabs.forEach(t => { if (!t.순서) return;
  const ps = DATA.points.filter(p => p.tab === t.이름); if (!ps.length) return;
  const base = Math.min(...ps.map(p => (STREAM_NO[p.stream] || 0) * 10000));
  ps.forEach(p => { const i = t.순서.indexOf(p.n0); ORDER[p.uid] = base + (i >= 0 ? i : 100 + ORDER[p.uid] % 10000); });
});
DATA.flows.forEach(f => f.tab = (PID[f.pts[0]] || {}).tab);
function lastDate(p) { return p.rec && p.rec.length ? p.rec[p.rec.length - 1][0] : (p.tm && p.tm.last) || ''; }
