/* 04_상태.js — 화면 상태(S)와 등급 색
   전체 구조: 문서/부품설계도.md */
/* ───────────── 상태 ───────────── */
const S = {
  tab: store.get('tab', ''), color: store.get('color', 'sym'), layers: store.get('layers', null), base: store.get('base', 'auto'),
  open: store.get('open', {}), plan: store.get('plan', null), plans: store.get('plans', []), pick: store.get('pickStart', null), route: null,
};
if (S.tab && !TABS.includes(S.tab)) S.tab = '';
if (!['sym', 'TOC', 'BOD', 'T-P'].includes(S.color)) S.color = 'sym';
function newPlan() { return {name: '', date: today(), items: [], start: DATA.meta.start && DATA.meta.start.위도 ? 'cfg' : 'none', round: false}; }
if (!S.plan) { S.plan = newPlan(); const old = store.get('trip', []); if (old.length) S.plan.items = old.map(u => ({u, done: false})); }
S.plan.items = S.plan.items.filter(it => IDX[it.u]);

/* 최근 12개월 평균(등급 색칠용) */
function recentMean(p, item) {
  if (p.kind === '물환경') {
    const k = DATA.meta.wqItems.indexOf(item); if (k < 0 || !p.rec) return null;
    const from = DATA.meta.wqLast ? (Number(DATA.meta.wqLast.slice(0, 4)) - 1) + DATA.meta.wqLast.slice(4, 10) : '';
    const v = p.rec.filter(r => r[0] > from && r[k + 1] != null).map(r => r[k + 1]);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  }
  const tm = p.tm, key = TMS_KEY[item]; if (!tm || !key || !tm[key]) return null;
  const v = tm[key].slice(-12).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}
function pointFill(p) {
  if (S.color === 'sym') return null;
  const g = gradeOf(S.color, recentMean(p, S.color)); return g == null ? '#cbd5e1' : GRADE.colors[g];
}
