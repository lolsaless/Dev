/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   [20_공통/04_차트도구.js] 그래프(ECharts) 공통 도구
   하는 일 : 그래프 만들기·크기 자동 맞춤, 축·글자 색(테마 따라), 일 자료 시간축('24년 9월' 표기), 일 자료 → 그래프 점, 등급 기준선, 그림 저장
   주요 이름: chart, axisBase, timeAxis, dayData, gradeLines, saveChart, baseText, TOOLTIP
   이럴 때 고침: 그래프 글자 크기·축 모양, 시간축 표기, 기준선 모양
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
const CH = {};
function chart(id){
  const el = $(id); let c = CH[id];
  if(c && c.getDom() !== el){ c.dispose(); c = null; }
  if(!c){ c = echarts.init(el, null, {renderer: "canvas"}); CH[id] = c;
    if(window.ResizeObserver) new ResizeObserver(() => c.resize()).observe(el); }
  return c;
}
const baseText = () => ({fontFamily: cssv("--f-ui"), color: cssv("--ink-2"), fontSize: 12});
function axisBase(extra){
  return Object.assign({axisLine: {lineStyle: {color: cssv("--line")}}, axisTick: {lineStyle: {color: cssv("--line")}},
    axisLabel: {color: cssv("--ink-2"), fontSize: 11, hideOverlap: true}, splitLine: {lineStyle: {color: cssv("--line-2")}},
    nameTextStyle: {color: cssv("--ink-3"), fontSize: 11}}, extra || {});
}
const TOOLTIP = () => ({backgroundColor: cssv("--panel"), borderColor: cssv("--line"), textStyle: {color: cssv("--ink"), fontSize: 12}, confine: true});
/* 일 자료 시간축: 해는 '2025년', 달은 '25년 3월', 날은 '3.15' */
function timeAxis(i0, i1, extra){
  return axisBase(Object.assign({type: "time", min: dTs(i0), max: dTs(i1),
    axisLabel: {color: cssv("--ink-2"), fontSize: 11, hideOverlap: true, formatter: {year: "{yyyy}년", month: "{yy}년 {M}월", day: "{M}.{d}", hour: "", minute: "", second: "", millisecond: ""}},
    splitLine: {show: false}}, extra || {}));
}
/* 일 배열 → [[시각, 값]] (빈 날은 null 로 두어 선을 끊음) */
function dayData(a, i0, i1){ const o = []; for(let i = i0; i <= i1; i++) o.push([dTs(i), isNum(a[i]) ? a[i] : null]); return o; }
/* 생활환경기준 등급선(markLine). 같은 값이 겹치면 한 줄로 */
function gradeLines(item){
  const g = D.grades.v[item]; if(!g) return null;
  const seen = {}, data = [];
  g.forEach((v, i) => { if(v == null) return; const k = String(v); if(seen[k] != null){ data[seen[k]].name += "·" + GRADE_TXT[i]; return; }
    seen[k] = data.length; data.push({yAxis: v, name: GRADE_TXT[i]}); });
  return {silent: true, symbol: "none", lineStyle: {type: "dashed", color: cssv("--ink-3"), width: 1},
    label: {formatter: p => p.name, position: "insideEndTop", color: cssv("--ink-3"), fontSize: 10}, data};
}
function saveChart(id){
  const c = CH[id]; if(!c) return;
  const a = document.createElement("a");
  a.href = c.getDataURL({type: "png", pixelRatio: 2, backgroundColor: cssv("--panel")});
  a.download = `한탄강유역_${id}_${new Date().toISOString().slice(0, 10)}.png`; a.click();
}
