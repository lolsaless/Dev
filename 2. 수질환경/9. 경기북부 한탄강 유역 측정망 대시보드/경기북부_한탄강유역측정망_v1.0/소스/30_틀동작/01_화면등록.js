/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   [30_틀동작/01_화면등록.js] 화면(탭) 등록·전환·다시 그리기·공통 버튼
   하는 일 : 화면 부품이 registerView 로 자기를 등록하면 탭을 만들고, 탭을 누르면 그 화면만 보이고 그린다. 테마·인쇄·그림 저장·표 복사 버튼 연결
   주요 이름: registerView, VIEWS, setView, refresh, goTo, applyTheme
   이럴 때 고침: 탭 순서(= 소스/빌드목록.txt 의 40_화면 줄 순서), 테마 바꾸는 방식
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
const VIEWS = [];
function registerView(v){ VIEWS.push(v); }
function buildTabs(){
  $("tabs").innerHTML = VIEWS.map(v => `<button role="tab" data-v="${v.id}" aria-selected="${v.id === S.view}">${esc(v.label)}${v.badge ? v.badge() : ""}</button>`).join("");
  $("tabs").querySelectorAll("button").forEach(b => b.onclick = () => setView(b.dataset.v));
}
function setView(id){
  if(!VIEWS.some(v => v.id === id)) id = VIEWS[0].id;
  S.view = id; persist();
  VIEWS.forEach(v => { $("v-" + v.id).hidden = v.id !== id; });
  $("tabs").querySelectorAll("button").forEach(b => b.setAttribute("aria-selected", b.dataset.v === id));
  refresh();
}
/* 지금 화면 다시 그리기(한 화면 오류가 다른 화면을 멈추지 않게) */
function refresh(){
  const v = VIEWS.find(x => x.id === S.view); if(!v) return;
  try{ v.render(); }
  catch(e){ console.error(e); toast("이 화면을 그리다 오류가 났습니다(F12 콘솔 확인): " + e.message); }
}
/* 다른 화면으로 가면서 상태 바꾸기: goTo("lab", () => S.lab.sel.push(…)) */
function goTo(id, fn){ if(fn) fn(); persist(); setView(id); window.scrollTo({top: 0}); }
function applyTheme(){
  document.documentElement.dataset.theme = S.theme === "dark" ? "dark" : "light";
  Object.values(CH).forEach(c => c.clear());
}
function bindCommon(){
  $("themeBtn").onclick = () => { S.theme = S.theme === "dark" ? "light" : "dark"; persist(); applyTheme(); refresh(); };
  $("printBtn").onclick = () => window.print();
  document.addEventListener("click", e => {
    const s = e.target.closest("[data-save]"); if(s){ saveChart(s.dataset.save); return; }
    const c = e.target.closest("[data-copy]"); if(c) copyTable(c.dataset.copy);
  });
}
