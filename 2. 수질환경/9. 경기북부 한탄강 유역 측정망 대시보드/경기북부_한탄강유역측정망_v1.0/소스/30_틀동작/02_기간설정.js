/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   [30_틀동작/02_기간설정.js] 기간 막대(모든 화면 공통)
   하는 일 : 시작·끝 날짜 고르기, 빠른 기간 버튼(전체·분석 기간·해마다·최근 12개월), 고른 기간의 일·월 수 표시. 바꾸면 지금 화면을 다시 그림
   주요 이름: PERIOD_QUICK, renderPeriod, setPeriod
   이럴 때 고침: 빠른 기간 버튼 종류(PERIOD_QUICK)
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
const PERIOD_QUICK = (() => {
  const last = dStr(ND - 1), y0 = +D.days.start.slice(0, 4), y1 = +last.slice(0, 4), q = [{n: "전체", a: D.days.start, b: last}];
  if(D.meta.anaStart && D.meta.anaEnd) q.push({n: "분석 기간", a: D.meta.anaStart, b: D.meta.anaEnd, title: "연구사업 config.py 의 START~END"});
  for(let y = y0; y <= y1; y++) q.push({n: y + "년", a: `${y}-01-01`, b: `${y}-12-31`});
  const d = new Date(dTs(ND - 1)); d.setUTCFullYear(d.getUTCFullYear() - 1); d.setUTCDate(d.getUTCDate() + 1);
  q.push({n: "최근 12개월", a: d.toISOString().slice(0, 10), b: last});
  return q;
})();
function clampDay(s){ const i = Math.max(0, Math.min(ND - 1, dIdx(s))); return dStr(i); }
function setPeriod(a, b){ a = clampDay(a); b = clampDay(b); if(a > b) [a, b] = [b, a]; S.from = a; S.to = b; persist(); renderPeriod(); refresh(); }
function renderPeriod(){
  const f = $("pFrom"), t = $("pTo"), mn = D.days.start, mx = dStr(ND - 1);
  [f, t].forEach(x => { x.min = mn; x.max = mx; });
  f.value = S.from; t.value = S.to;
  $("pQuick").innerHTML = PERIOD_QUICK.map((p, i) => `<button class="qbtn" data-i="${i}" aria-pressed="${S.from === clampDay(p.a) && S.to === clampDay(p.b)}"${p.title ? ` title="${esc(p.title)}"` : ""}>${esc(p.n)}</button>`).join("");
  $("pQuick").querySelectorAll("button").forEach(b => b.onclick = () => { const p = PERIOD_QUICK[+b.dataset.i]; setPeriod(p.a, p.b); });
  const [a, b] = dayRange(), mr = monthRange();
  $("pNote").textContent = `일 자료 ${b - a + 1}일 · 연구원 채수 ${mr.length}개월 · 자료 만든 날 ${D.meta.built}`;
}
function bindPeriod(){
  $("pFrom").onchange = () => setPeriod($("pFrom").value || S.from, S.to);
  $("pTo").onchange = () => setPeriod(S.from, $("pTo").value || S.to);
}
