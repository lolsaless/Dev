/* 00_설정.js — 바꿀 수 있는 값(상수)
   전체 구조: 문서/부품설계도.md */
/* ───────────── 설정 상수 ───────────── */
const START_VIEW = [37.92, 127.05, 10];          // 처음 화면(위도, 경도, 확대)
const LABEL_ZOOM = 12;                           // 이 확대 이상에서 지점 이름을 늘 표시
const STORE_KEY = 'hantanTripMap.v2';            // 이 브라우저 저장 이름
const ARROW_EVERY_KM = 2.5;                      // 흐름선 방향 화살표 간격
const ROUTE_API = '/api/route';                  // tools/서버.py 의 경로 중계 주소
const DIM = 0.22;                                // 하천 탭을 골랐을 때 다른 하천 지점의 흐림 정도
// 하천 생활환경기준(환경정책기본법 시행령 별표 1) — 등급 경계(이하)
const GRADE = {
  names: ['Ⅰa 매우좋음', 'Ⅰb 좋음', 'Ⅱ 약간좋음', 'Ⅲ 보통', 'Ⅳ 약간나쁨', 'Ⅴ 나쁨', 'Ⅵ 매우나쁨'],
  colors: ['#1d4ed8', '#3b82f6', '#10b981', '#facc15', '#f97316', '#ef4444', '#7f1d1d'],
  TOC: [2, 3, 4, 5, 6, 8], BOD: [1, 2, 3, 5, 8, 10], 'T-P': [0.02, 0.04, 0.1, 0.2, 0.3, 0.5],
};
const TMS_KEY = {TOC: 'TOC', 'T-P': 'TP', 'T-N': 'TN'};
const SHAPES = {circle: '원', square: '사각형', triangle: '삼각형', diamond: '마름모', star: '별', hexagon: '육각형', pin: '핀'};
const API_HEADER = {'Content-Type': 'application/json', 'X-Hantan-Map': '1'};   // tools/서버.py 가 확인하는 머리글
const DEFAULT_BASE = 'vw_base';                  // 처음 배경지도(V월드 키 없으면 OSM)
const KOREA = {lat: [33, 39], lon: [124, 132]};  // 위치 편집에서 받는 좌표 범위
const PLANT_NEAR_KM = 2;                         // A4 출력: 담은 하천 흐름선·지점에서 이 거리(km) 안의 처리장을 "주변"으로 봄
const PRINT_PLANT_TYPES = ['하수', '공공폐수', '폐수(사업장)'];   // A4 출력에 넣는 처리시설 종류(정수장 제외)

/* 심볼 기본값 — 처음 여는 브라우저와 [심볼 → 기본값으로] 에 쓰인다. 조사지점 색은 설정.json 의 하천 묶음 색 */
const SYM_DEFAULT = {
  point: {shape: 'circle', size: 25},                         // 조사지점(하천 묶음)
  pointSize: {'창릉천': 15, '공릉천': 15, '영평천': 15},       // 묶음별로 크기만 다르게
  tms: {shape: 'pin', color: '#f61726', size: 29},            // 자동측정소
  plant: {shape: 'square', color: '#b7abf2', size: 17},       // 처리시설
  flow: {width: 5, arrows: true},                             // 흐름선
  label: 11,                                                  // 지점 이름 글자
};
