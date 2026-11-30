/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   [20_공통/01_자료_상태.js] 자료(D) 꺼내기·날짜 도우미·화면 상태 저장
   하는 일 : 빌드가 넣은 자료 D 를 이름 붙여 꺼내고, 날짜·월 변환, 숫자 표기, 처음 열 때 기본 화면(DEF), 이 브라우저에 상태 저장(persist)
   주요 이름: $, esc, fmt, dTs, dStr, dIdx, mLabel, LAB, AUTO, TMS, WX, FLOW, ITEM_DEC, DEF, S, persist, dayRange, monthRange, ups
   이럴 때 고침: 처음 열 때 기본 화면(DEF: 항목·지점·측정소), 그래프 월 표기(mLabel), 숫자 소수 자리(ITEM_DEC)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const isNum = v => v != null && isFinite(v);
function autoDec(v){ const a = Math.abs(v); return a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : a >= 0.1 ? 3 : 4; }
function fmt(v, dec){
  if(!isNum(v)) return "–";
  if(dec == null) dec = autoDec(v);
  return Number(v).toLocaleString("ko-KR", {minimumFractionDigits: dec, maximumFractionDigits: dec});
}

/* ── 날짜: 일 자료는 D.days.start 부터 0,1,2… 번째 날 ── */
const DAYMS = 864e5, DAY0 = Date.parse(D.days.start + "T00:00:00Z"), ND = D.days.n;
const dTs = i => DAY0 + i * DAYMS;
const dStr = i => new Date(dTs(i)).toISOString().slice(0, 10);
const dIdx = s => Math.round((Date.parse(s + "T00:00:00Z") - DAY0) / DAYMS);
const WEEK = ["일","월","화","수","목","금","토"];
const dWeek = i => new Date(dTs(i)).getUTCDay();
const tipDay = ts => { const d = new Date(ts); return d.toISOString().slice(0,10) + " (" + WEEK[d.getUTCDay()] + ")"; };
/* 월 표기: '24년 9월' (사용자 요청 형식) */
const mLabel = m => `${m.slice(2,4)}년 ${+m.slice(5,7)}월`;

/* ── 자료 묶음 ── */
const LAB = D.lab, AUTO = D.auto, TMS = D.tms, WX = D.wx, FLOW = D.flow, RES = D.research;
const LABM = LAB.months;
const ITEM_DEC = {TOC:2, BOD:1, COD:1, SS:1, TN:3, TP:4, "색도":0, TURB:1, EC:0, DO:2, WT:1, pH:2, CHLA:1};
const itemOf = (list, k) => list.find(x => x.k === k) || list[0];
const LABP = Object.fromEntries(LAB.pts.map((p, i) => [p.n, i]));
const TMSI = Object.fromEntries(TMS.sites.map((s, i) => [s.n, i]));
const STN = AUTO.st.map(s => s.n);
/* 측정소 st 로 흘러드는 측정소(자기 포함): STATION_DOWN 을 따라 내려가 st 에 닿는 곳 */
function ups(st){
  return STN.filter(s => { let x = s, k = 0; while(x && k++ < 10){ if(x === st) return true; x = (AUTO.st.find(a => a.n === x) || {}).down; } return false; });
}

/* ── 처음 열 때 기본 화면 ── */
const nearDefault = STN.map(st => LAB.pts.find(p => p.near === st)).filter(Boolean).map(p => p.n);
const DEF = {
  view: "map", from: D.days.start, to: dStr(ND - 1), theme: "light",
  map:  {item: "TOC", mode: "mean", month: LABM[LABM.length - 1], now: true, labels: false,
         layers: {lab: 1, auto: 1, tms: 1, flow: 0, rain: 0, line: 1}},
  lab:  {item: "TOC", sel: nearDefault.length ? nearDefault : LAB.pts.slice(0, 4).map(p => p.n), grade: false, log: false, closed: {}},
  prof: {river: (LAB.rivers[0] || {}).n, item: "TOC", mode: "mean", months: [], grade: false},
  heat: {river: "전체", item: "TOC", mode: "v"},
  link: {st: STN[0], item: "TOC", lab: true, eff: true},
  tms:  {sel: ["동두천하수", "양주신천하수", "포천하수"].filter(n => n in TMSI), item: "TOC", kind: "c", roll: false, log: false, colorAll: false, closed: {}},
  wx:   {rain: "", flow: FLOW.st.filter(s => s.use).map(s => s.c)},
  qc:   {set: "auto"},
  res:  {step: ""},
};
const STORE_KEY = "hantanBasin.v1";
function mergeDef(a, b){
  if(b == null || typeof b !== typeof a || Array.isArray(a) !== Array.isArray(b)) return structuredClone(a);
  if(Array.isArray(a) || typeof a !== "object") return b;
  const o = {};
  for(const k in a) o[k] = (k in b) ? mergeDef(a[k], b[k]) : structuredClone(a[k]);
  if(Object.keys(a).length === 0) return b;   // 빈 객체 기본값(closed 등)은 저장값 그대로
  return o;
}
function loadState(){
  let s = {};
  try{ s = JSON.parse(localStorage.getItem(STORE_KEY) || "{}"); }catch(e){ s = {}; }
  const o = mergeDef(DEF, s);
  // 자료가 바뀌어 없어진 이름은 뺀다
  o.lab.sel = o.lab.sel.filter(n => n in LABP);
  o.tms.sel = o.tms.sel.filter(n => n in TMSI);
  if(!STN.includes(o.link.st)) o.link.st = STN[0];
  if(!LAB.rivers.some(r => r.n === o.prof.river)) o.prof.river = DEF.prof.river;
  if(!LABM.includes(o.map.month)) o.map.month = DEF.map.month;
  const okDay = s2 => /^\d{4}-\d\d-\d\d$/.test(s2) && dIdx(s2) >= 0 && dIdx(s2) < ND;
  if(!okDay(o.from)) o.from = DEF.from;
  if(!okDay(o.to)) o.to = DEF.to;
  return o;
}
const S = loadState();
function persist(){ try{ localStorage.setItem(STORE_KEY, JSON.stringify(S)); }catch(e){ /* 저장 안 되는 환경: 무시 */ } }

/* ── 기간 ── */
function dayRange(){ let a = Math.max(0, dIdx(S.from)), b = Math.min(ND - 1, dIdx(S.to)); if(b < a) [a, b] = [b, a]; return [a, b]; }
/* 기간에 걸친 연구원 채수 월(번호 목록) */
function monthRange(){
  const a = S.from.slice(0, 7), b = S.to.slice(0, 7);
  const out = []; LABM.forEach((m, j) => { if(m >= a && m <= b) out.push(j); }); return out;
}
