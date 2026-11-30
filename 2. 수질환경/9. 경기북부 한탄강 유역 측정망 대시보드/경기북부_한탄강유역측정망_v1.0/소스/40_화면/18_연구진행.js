/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   [40_화면/18_연구진행.js] 연구 진행 화면
   하는 일 : 연구사업 분석(analysis_hantan_river)의 단계별 요약 MD(h·a·b·m)와 분석 목록·자료 기준 문서를 목록으로 보여 주고, 고른 문서를 화면에 그림(간단 MD 그리기)
   주요 이름: renderRes, mdToHtml, STEP_GROUP
   이럴 때 고침: 단계 묶음 이름(STEP_GROUP), MD 그리기 규칙
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
const STEP_GROUP = {h: "h 수집·정제", a: "a 기본 분석", b: "b 기초 점검", m: "m 물질수지·예측"};
registerView({id: "res", label: "연구 진행", render: renderRes, bind(){
  $("rsCopy").onclick = () => { const d = resDocs().find(x => x.id === S.res.step); if(d) copyText(d.md); };
}});
function resDocs(){
  const o = RES.steps.map(s => ({id: s.code, g: STEP_GROUP[s.code[0]] || "기타", t: s.title.replace(/^[a-z]\d+\s*/i, ""), code: s.code, md: s.md, mt: s.mtime}));
  if(RES.list) o.push({id: "_list", g: "문서", t: "분석 목록·설정·말 풀이", code: "목록", md: RES.list});
  if(RES.basis) o.push({id: "_basis", g: "문서", t: "이 결과를 만든 자료(자료 기준)", code: "기준", md: RES.basis});
  if(RES.index) o.push({id: "_index", g: "문서", t: "결과 요약 차례", code: "차례", md: RES.index});
  return o;
}
function renderRes(){
  const docs = resDocs();
  const runAt = (RES.index.match(/\((\d{4}-\d\d-\d\d[^)]*)\)/) || [])[1] || "–";
  const lastData = dStr(ND - 1), anaEnd = D.meta.anaEnd;
  $("rsKpi").innerHTML = [
    {k: "분석 기간(config.py)", v: `${esc(D.meta.anaStart)}<small>~</small> ${esc(anaEnd)}`, s: "연구사업 analysis_hantan_river"},
    {k: "마지막 분석 실행", v: esc(runAt.slice(0, 10)), s: runAt},
    {k: "분석 단계 요약", v: `${RES.steps.length}<small>개</small>`, s: Object.entries(STEP_GROUP).map(([k, n]) => `${k} ${RES.steps.filter(s => s.code[0] === k).length}`).join(" · ")},
    {k: "대시보드 자료 끝", v: esc(lastData), s: lastData > anaEnd ? `분석 기간보다 ${Math.round((Date.parse(lastData) - Date.parse(anaEnd)) / DAYMS)}일 더 있음(기상·유량)` : "분석 기간과 같음"},
  ].map(x => `<div class="kpi"><div class="k">${esc(x.k)}</div><div class="v">${x.v}</div><div class="s">${esc(x.s)}</div></div>`).join("");
  if(!docs.length){ $("rsSteps").innerHTML = ""; $("rsDoc").innerHTML = '<div class="empty">분석 결과 요약(results/*_summary.md)을 찾지 못했습니다.</div>'; return; }
  if(!docs.some(d => d.id === S.res.step)) S.res.step = docs[0].id;
  let g = "";
  $("rsSteps").innerHTML = docs.map(d => { const head = d.g !== g ? `<div class="sg">${esc(d.g)}</div>` : ""; g = d.g;
    return head + `<button data-id="${esc(d.id)}" aria-pressed="${d.id === S.res.step}"><b>${esc(d.code)}</b>${esc(d.t)}${d.mt ? `<small>${esc(d.mt)}</small>` : ""}</button>`; }).join("");
  $("rsSteps").querySelectorAll("button").forEach(b => b.onclick = () => { S.res.step = b.dataset.id; persist(); renderRes(); });
  const d = docs.find(x => x.id === S.res.step);
  $("rsDoc").innerHTML = mdToHtml(d.md); $("rsDoc").scrollTop = 0;
}
/* 아주 간단한 MD → HTML(제목·표·목록·인용·코드·굵게). 링크는 글자만 */
function mdToHtml(md){
  const L2 = md.replace(/\r/g, "").split("\n"), out = []; let i = 0;
  const inl = s => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  const cells = s => s.trim().replace(/^\||\|$/g, "").split("|").map(x => x.trim());
  while(i < L2.length){
    const ln = L2[i];
    if(/^```/.test(ln)){ const b = []; i++; while(i < L2.length && !/^```/.test(L2[i])) b.push(L2[i++]); i++; out.push(`<pre>${esc(b.join("\n"))}</pre>`); continue; }
    const h = ln.match(/^(#{1,4})\s+(.*)/); if(h){ out.push(`<h${h[1].length}>${inl(h[2])}</h${h[1].length}>`); i++; continue; }
    if(/^\s*\|/.test(ln) && i + 1 < L2.length && /^\s*\|?\s*:?-{2,}/.test(L2[i + 1])){
      const hd = cells(ln); i += 2; const rows = [];
      while(i < L2.length && /^\s*\|/.test(L2[i])) rows.push(cells(L2[i++]));
      out.push(`<table><thead><tr>${hd.map(x => `<th>${inl(x)}</th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(x => `<td>${inl(x)}</td>`).join("")}</tr>`).join("")}</tbody></table>`); continue; }
    if(/^\s*([-*]|\d+\.)\s+/.test(ln)){ const ol = /^\s*\d+\./.test(ln), b = [];
      while(i < L2.length && /^\s*([-*]|\d+\.)\s+/.test(L2[i])) b.push(L2[i++].replace(/^\s*([-*]|\d+\.)\s+/, ""));
      out.push(`<${ol ? "ol" : "ul"}>${b.map(x => `<li>${inl(x)}</li>`).join("")}</${ol ? "ol" : "ul"}>`); continue; }
    if(/^>\s?/.test(ln)){ const b = []; while(i < L2.length && /^>\s?/.test(L2[i])) b.push(L2[i++].replace(/^>\s?/, "")); out.push(`<blockquote>${inl(b.join(" "))}</blockquote>`); continue; }
    if(!ln.trim()){ i++; continue; }
    const b = []; while(i < L2.length && L2[i].trim() && !/^(#{1,4}\s|```|\s*\||\s*([-*]|\d+\.)\s|>)/.test(L2[i])) b.push(L2[i++]);
    if(!b.length){ b.push(L2[i++]); }
    out.push(`<p>${inl(b.join(" "))}</p>`);
  }
  return out.join("\n");
}
