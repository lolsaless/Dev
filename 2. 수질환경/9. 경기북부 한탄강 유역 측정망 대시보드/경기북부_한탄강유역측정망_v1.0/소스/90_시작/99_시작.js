/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   [90_시작/99_시작.js] 처음 그리기
   하는 일 : 버전 표시 → 테마 → 탭 만들기 → 공통 버튼·기간 막대·각 화면 버튼 연결 → 저장된 화면 열기
   주요 이름: (없음)
   이럴 때 고침: 고치지 않음
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
$("verTag").textContent = "v" + (window.APP_VERSION || "");
$("brandSub").textContent = `연구원 월 채수 ${LAB.pts.length}지점 · 수질자동측정망 ${AUTO.st.length}곳 · 방류수 TMS ${TMS.sites.length}곳 · 기상·유량 — 자료 ${D.days.start} ~ ${dStr(ND - 1)}`;
applyTheme();
buildTabs();
bindCommon();
bindPeriod();
VIEWS.forEach(v => { try{ v.bind && v.bind(); }catch(e){ console.error(v.id, e); } });
renderPeriod();
setView(S.view);
