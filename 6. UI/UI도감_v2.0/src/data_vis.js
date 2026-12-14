/* ===================== 시각·레이아웃 ===================== */
G.push({
  id:"colorOnly", cat:"vis", title:"색만으로 구분 · 색 + 모양 + 글자",
  q:"상태·분류를 <b>색으로만</b> 나타내도 될까?",
  tags:"color blind 색약 접근성 accessibility 색상 신호",
  opts:[
    {n:"색만", en:"Color only", when:"(피하세요)", good:["깔끔해 보임"], bad:["색약(남성 약 5%)은 구분 불가","흑백 인쇄 시 사라짐"],
     demo(s){ const d=D(s,`<div class="row" style="gap:6px;flex-wrap:wrap">${ROWS.map(r=>`<span style="width:56px;height:34px;border-radius:6px;background:${r.st==="좋음"?"#4caf50":r.st==="보통"?"#c9b13a":"#e05252"}"></span>`).join("")}</div><label class="row mt mut"><input type="checkbox"> 색약 시뮬레이션 (적록)</label>`);
       $("input",d).onchange=e=>$(".row",d).style.filter=e.target.checked?"grayscale(.85) sepia(.5) hue-rotate(10deg)":""; }},
    {n:"색 + 모양 + 글자", en:"Redundant cues", when:"항상", good:["누구나, 인쇄해도 구분"], bad:[],
     demo(s){ const d=D(s,`<div class="row" style="gap:6px;flex-wrap:wrap">${ROWS.map(r=>`<span style="width:56px;height:34px;border-radius:6px;font-size:11px;display:grid;place-items:center;color:#fff;font-weight:700;background:${r.st==="좋음"?"#4caf50":r.st==="보통"?"#c9b13a":"#e05252"}">${r.st==="좋음"?"✓":r.st==="보통"?"!":"✕"} ${r.st}</span>`).join("")}</div><label class="row mt mut"><input type="checkbox"> 색약 시뮬레이션 (적록)</label>`);
       $("input",d).onchange=e=>$(".row",d).style.filter=e.target.checked?"grayscale(.85) sepia(.5) hue-rotate(10deg)":""; }},
  ],
  rule:["색은 <b>보조</b> 신호: 항상 글자나 모양(✓ ! ✕)을 함께","빨강·초록만으로 대비시키지 않기 (색약에 가장 어려운 조합)","그래프는 범례 대신 선 끝에 직접 이름 쓰기"],
  rel:["statusMark","contrast","chart"]
});

G.push({
  id:"contrast", cat:"vis", title:"글자 대비: 흐린 회색 · 충분한 대비",
  q:"글자 색을 <b>얼마나 진하게</b> 할까?",
  tags:"contrast 명암 대비 wcag 접근성 가독성 회색 글자",
  opts:[
    {n:"흐린 회색", en:"Low contrast", when:"(피하세요)", good:["세련돼 보임"], bad:["햇빛 아래·노안·저가 모니터에서 안 보임"],
     demo(s){ D(s,`<b style="color:#b8bec8">측정 결과 요약</b><p style="color:#c5cad3;font-size:13px">3월 BOD 평균은 1.9 mg/L로 전월보다 0.2 높았습니다. 기준 초과 지점은 3곳입니다.</p><button class="b" style="background:#e9ecf1;color:#b8bec8">자세히</button><div class="mut mt">대비 약 1.8 : 1</div>`); }},
    {n:"충분한 대비", en:"WCAG AA (4.5:1 이상)", when:"항상", good:["누구나 읽음"], bad:[],
     demo(s){ D(s,`<b>측정 결과 요약</b><p style="color:#4a5263;font-size:13px">3월 BOD 평균은 1.9 mg/L로 전월보다 0.2 높았습니다. 기준 초과 지점은 3곳입니다.</p><button class="b p">자세히</button><div class="mut mt">본문 대비 약 8 : 1</div>`); }},
  ],
  rule:["본문 글자 대비 4.5 : 1 이상 (큰 제목은 3 : 1)","회색 글씨는 '보조 정보'에만, 그것도 #6b7280 정도까지","배경 사진 위 글자는 어두운 막을 깔기"],
  rel:["colorOnly","hierarchy"]
});

G.push({
  id:"spacing", cat:"vis", title:"여백과 묶음: 빽빽 · 고르게 · 묶어서",
  q:"요소 사이 간격을 <b>어떻게</b> 줄까?",
  tags:"spacing whitespace 여백 간격 근접성 grouping proximity 게슈탈트",
  opts:[
    {n:"빽빽", en:"Cramped", when:"(피하세요)", good:["많이 들어감"], bad:["무엇이 무엇과 관련인지 안 보임"],
     demo(s){ D(s,`<div style="font-size:12.5px;line-height:1.25">${["지점명","채수일","채수자","수온","pH","DO"].map(n=>`<div>${n}</div><input class="in" style="padding:3px 6px;margin:1px 0">`).join("")}</div>`); }},
    {n:"모두 같은 간격", en:"Even", when:"항목이 적을 때", good:["깔끔"], bad:["관련 있는 것끼리 묶이지 않음"],
     demo(s){ D(s,["지점명","채수일","채수자","수온","pH","DO"].map(n=>`<div style="margin-bottom:9px"><span class="lb">${n}</span><input class="in" style="padding:4px 8px"></div>`).join("")); }},
    {n:"관련끼리 묶기", en:"Grouped", when:"항상 (가까우면 한 묶음으로 보임)", good:["구조가 저절로 읽힘"], bad:[],
     demo(s){ D(s,[["기본",["지점명","채수일","채수자"]],["현장 측정",["수온","pH","DO"]]].map(([h,f])=>`<div style="margin-bottom:18px"><div style="font-size:12px;font-weight:700;color:var(--accent);margin-bottom:4px">${h}</div>${f.map(n=>`<div class="row" style="margin-bottom:4px"><span style="width:48px;font-size:12.5px">${n}</span><input class="in" style="padding:4px 8px"></div>`).join("")}</div>`).join("")); }},
  ],
  rule:["관련 있는 것은 가깝게, 다른 묶음은 멀게 (묶음 안 간격 < 묶음 사이 간격)","간격은 4·8·16·24처럼 몇 단계로만","선·상자로 나누기 전에 여백으로 먼저 나눠 보기"],
  rel:["hierarchy","formLen","cardStyle"]
});

G.push({
  id:"hierarchy", cat:"vis", title:"글자 위계: 모두 같은 크기 · 크기·굵기 구분",
  q:"제목·본문·보조 글자를 <b>어떻게 구분</b>할까?",
  tags:"typography 타이포 글자크기 위계 hierarchy 제목 굵기",
  opts:[
    {n:"모두 같게", en:"Flat", when:"(피하세요)", good:[], bad:["어디부터 읽을지 모름"],
     demo(s){ D(s,`<div style="font-size:13.5px">3월 수질 측정 결과<br>평균 BOD 1.9 mg/L<br>전월 대비 0.2 증가<br>기준 초과 3곳: 차탄천 하류, 신천 합류부, 문산천 하류<br>2026-04-02 작성</div>`); }},
    {n:"크기·굵기·색 구분", en:"Clear hierarchy", when:"항상", good:["훑어만 봐도 핵심이 들어옴"], bad:["단계를 너무 많이 만들면 오히려 혼란"],
     demo(s){ D(s,`<div class="mut" style="font-size:11.5px">3월 수질 측정 결과</div><div style="font-size:30px;font-weight:800;line-height:1.1">1.9 <span style="font-size:14px;font-weight:600">mg/L</span></div><div style="font-size:13px;color:var(--danger);font-weight:600">▲ 0.2 전월 대비</div><div style="font-size:13.5px;margin-top:10px"><b>기준 초과 3곳</b><br>차탄천 하류, 신천 합류부, 문산천 하류</div><div class="mut" style="margin-top:8px;font-size:11.5px">2026-04-02 작성</div>`); }},
  ],
  rule:["글자 크기는 3~4단계만 (예: 28 / 18 / 15 / 12)","가장 중요한 1가지를 가장 크게","굵기·색은 크기를 보조","강조를 많이 하면 아무것도 강조되지 않음"],
  rel:["contrast","spacing","kpi"]
});

G.push({
  id:"align", cat:"vis", title:"정렬: 가운데 · 왼쪽 · 숫자 오른쪽",
  q:"글자와 숫자를 <b>어느 쪽에 맞출까?</b>",
  tags:"alignment 정렬 가운데 왼쪽 오른쪽 숫자정렬",
  opts:[
    {n:"모두 가운데", en:"Centered", when:"짧은 제목·빈 화면 안내·버튼 1개", good:["대칭이라 안정적"], bad:["여러 줄·표에선 읽기 어려움","숫자 비교 불가"],
     demo(s){ D(s,`<table class="tbl" style="text-align:center">${ROWS.slice(0,6).map(r=>`<tr><td style="text-align:center">${r.n}</td><td style="text-align:center">${(r.bod*1234).toLocaleString()}</td></tr>`).join("")}</table>`,"np"); }},
    {n:"글자 왼쪽 · 숫자 오른쪽", en:"Left text, right numbers", when:"표·목록·폼 (기본)", good:["글자는 시작이, 숫자는 자릿수가 맞음"], bad:[],
     demo(s){ D(s,`<table class="tbl">${ROWS.slice(0,6).map(r=>`<tr><td>${r.n}</td><td class="n">${(r.bod*1234).toLocaleString()}</td></tr>`).join("")}</table>`,"np"); }},
  ],
  rule:["글자 → 왼쪽","숫자 → 오른쪽 (자릿수 맞춤, 고정폭 숫자)","가운데 → 짧은 제목·안내·아이콘 정도","한 화면 안에서 정렬 기준선 수를 줄이기"],
  rel:["table","numFmt"]
});

G.push({
  id:"motion", cat:"vis", title:"움직임: 없음 · 적당히 · 과하게",
  q:"화면 변화에 <b>애니메이션</b>을 얼마나 줄까?",
  tags:"animation motion 애니메이션 transition 전환 효과 마이크로인터랙션",
  opts:[
    {n:"없음", en:"None", when:"아주 자주 반복하는 조작", good:["가장 빠름"], bad:["무엇이 바뀌었는지 놓침"],
     demo(s){ let o=false; const d=D(s,`<button class="b p s">상세 열기</button><div id="p" class="crd mt" style="display:none">BOD 1.8 · pH 7.4<br>2026-03-17 채수</div>`); $("button",d).onclick=()=>{ o=!o; $("#p",d).style.display=o?"block":"none"; }; }},
    {n:"적당히 (0.15~0.3초)", en:"Subtle", when:"열기·닫기·추가·삭제 (기본)", good:["변화의 출처를 알려줌","부드럽고 빠름"], bad:[],
     demo(s){ let o=false; const d=D(s,`<button class="b p s">상세 열기</button><div id="p" class="crd mt" style="overflow:hidden;max-height:0;opacity:0;padding-top:0;padding-bottom:0;transition:all .22s ease">BOD 1.8 · pH 7.4<br>2026-03-17 채수</div>`); $("button",d).onclick=()=>{ o=!o; const p=$("#p",d); p.style.maxHeight=o?"80px":"0"; p.style.opacity=o?1:0; p.style.padding=o?"10px":"0 10px"; }; }},
    {n:"과하게", en:"Excessive", when:"(피하세요)", good:["처음엔 재밌음"], bad:["기다리게 만듦","어지러움, 업무 도구엔 독"],
     demo(s){ let o=false; const d=D(s,`<button class="b p s">상세 열기</button><div id="p" class="crd mt" style="transform:scale(0) rotate(-200deg);opacity:0;transition:all 1.4s cubic-bezier(.5,-0.6,.3,1.8)">BOD 1.8 · pH 7.4<br>2026-03-17 채수</div>`); $("button",d).onclick=()=>{ o=!o; const p=$("#p",d); p.style.transform=o?"none":"scale(0) rotate(-200deg)"; p.style.opacity=o?1:0; }; }},
  ],
  rule:["움직임은 '무엇이 어디서 왔는지' 알려줄 때만","0.15~0.3초, 처음 빠르고 끝은 부드럽게 (ease-out)","사용자가 OS에서 '동작 줄이기'를 켜면 끄기 (prefers-reduced-motion)","보는 재미는 첫 화면·완료 순간 같은 '가끔'에만"],
  rel:["copyFb","loading"]
});

G.push({
  id:"cardStyle", cat:"vis", title:"영역 구분: 그림자 · 테두리 · 배경색",
  q:"카드·패널을 바탕과 <b>어떻게 구분</b>할까?",
  tags:"card shadow border elevation 카드 그림자 테두리 구분",
  opts:[
    {n:"그림자", en:"Shadow", when:"떠 있는 것 (메뉴·모달·드래그 중인 항목)", good:["입체감, 눌러질 것 같음"], bad:["모든 카드에 쓰면 무거움"],
     demo(s){ D(s,`<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:6px">${ROWS.slice(0,4).map(r=>`<div style="background:#fff;border-radius:10px;padding:10px;box-shadow:0 4px 14px rgba(0,0,0,.12)"><b style="font-size:12.5px">${r.n}</b><div class="mut">${r.bod}</div></div>`).join("")}</div>`); }},
    {n:"테두리", en:"Border", when:"업무 화면의 일반 카드·표 (기본)", good:["가볍고 깔끔","인쇄해도 OK"], bad:["너무 많으면 칸막이 느낌"],
     demo(s){ D(s,`<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:6px">${ROWS.slice(0,4).map(r=>`<div class="crd"><b style="font-size:12.5px">${r.n}</b><div class="mut">${r.bod}</div></div>`).join("")}</div>`); }},
    {n:"배경색", en:"Fill", when:"묶음 구분, 선 없이 차분하게", good:["가장 조용함"], bad:["배경과 색 차이가 작으면 안 보임"],
     demo(s){ D(s,`<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:6px">${ROWS.slice(0,4).map(r=>`<div style="background:#eef1f6;border-radius:10px;padding:10px"><b style="font-size:12.5px">${r.n}</b><div class="mut">${r.bod}</div></div>`).join("")}</div>`); }},
  ],
  rule:["기본 → 테두리 또는 배경색","그림자 → 떠 있는 것(메뉴·모달)에만","한 화면 안에서 한 가지 방식으로 통일"],
  rel:["spacing","overlay"]
});

G.push({
  id:"targetSize", cat:"vis", title:"누르는 크기: 작게 · 충분히 (44px)",
  q:"버튼·링크를 <b>얼마나 크게</b> 할까?",
  tags:"touch target 클릭 영역 버튼 크기 fitts 접근성",
  opts:[
    {n:"작게", en:"Small target", when:"(피하세요)", good:["많이 넣음"], bad:["잘못 누름, 장갑·현장에서 특히"],
     demo(s){ const d=D(s,`<div class="row" style="gap:2px">${["수정","복사","이동","삭제"].map(x=>`<button style="font-size:10px;padding:1px 3px;border:1px solid #ccd;background:#fff;border-radius:3px">${x}</button>`).join("")}</div><span class="mut">현장에서 휴대폰으로 누른다고 생각해 보세요</span>`,"c"); $$("button",d).forEach(b=>b.onclick=()=>toast(s,b.textContent)); }},
    {n:"충분히 (최소 44px)", en:"44×44 px", when:"항상 (특히 휴대폰)", good:["빠르고 정확"], bad:["공간 더 씀"],
     demo(s){ const d=D(s,`<div class="row" style="gap:8px">${["수정","복사","이동","삭제"].map(x=>`<button class="b o" style="min-height:44px;min-width:56px">${x}</button>`).join("")}</div>`,"c"); $$("button",d).forEach(b=>b.onclick=()=>toast(s,b.textContent)); }},
  ],
  rule:["누르는 영역 최소 44×44px (보이는 크기가 작아도 영역은 크게)","자주 누르는 것일수록 크고 가깝게","위험한 버튼은 다른 버튼과 간격 띄우기"],
  rel:["iconLabel","fabPos"]
});

G.push({
  id:"theme", cat:"vis", title:"화면 밝기: 밝은 테마 · 어두운 테마",
  q:"바탕을 <b>밝게</b> 할까, <b>어둡게</b> 할까?",
  tags:"dark mode 다크모드 테마 밝기 야간",
  opts:[
    {n:"밝은 테마", en:"Light", when:"사무실·낮·인쇄 (업무 도구 기본)", good:["글 읽기 편함","인쇄 결과와 같음"], bad:["밤에 눈부심"],
     demo(s){ D(s,`<div style="position:absolute;inset:0;background:#fff;padding:14px"><b>측정 결과</b><div class="crd mt">한탄강 1지점 · BOD 1.8</div><div class="crd mt">영평천 상류 · BOD 2.1</div><button class="b p s mt">엑셀 저장</button></div>`,"np"); }},
    {n:"어두운 테마", en:"Dark", when:"밤·현장 야간, 지도·사진 위주 화면", good:["눈부심 적음","사진·지도가 돋보임"], bad:["긴 글은 오히려 피로","색을 따로 맞춰야 함"],
     demo(s){ D(s,`<div style="position:absolute;inset:0;background:#141a24;color:#e7ebf2;padding:14px"><b>측정 결과</b><div class="mt" style="background:#1f2733;border:1px solid #2c3646;border-radius:10px;padding:10px">한탄강 1지점 · BOD 1.8</div><div class="mt" style="background:#1f2733;border:1px solid #2c3646;border-radius:10px;padding:10px">영평천 상류 · BOD 2.1</div><button class="b s mt" style="background:#7da2ff;color:#0b1020">엑셀 저장</button></div>`,"np"); }},
  ],
  rule:["업무 도구 기본 → 밝은 테마","어두운 테마는 '선택'으로, 또는 OS 설정을 따르게","어두운 테마는 순검정 대신 짙은 남색·회색, 색은 채도를 낮춰서"],
  rel:["contrast","motion"]
});

/* ===================== 상황으로 찾기 (처음 화면) ===================== */
const SITUATIONS = [
  {q:"사용자에게 결과를 알려야 해요", ids:["notice","status","copyFb","errorMsg"]},
  {q:"지우기·덮어쓰기 같은 위험한 기능이 있어요", ids:["danger","notice","bulk","btnOrder"]},
  {q:"입력 폼을 만들어요", ids:["label","validate","required","formLen","date"]},
  {q:"여러 개 중에 골라야 해요", ids:["choice","picker","multi","checkToggle"]},
  {q:"자료가 수백 건이에요", ids:["listView","paging","filter","search","sort"]},
  {q:"메뉴 구조를 정해야 해요", ids:["navBar","tabsPage","breadcrumb","cmdk"]},
  {q:"오래 걸리는 처리가 있어요", ids:["loading","progress","optimistic"]},
  {q:"대시보드·요약 화면을 만들어요", ids:["kpi","chart","statusMark","numFmt"]},
  {q:"파일을 넣고 정리하는 도구예요", ids:["file","empty","bulk","reorder"]},
  {q:"화면이 복잡하고 읽기 어려워요", ids:["hierarchy","spacing","contrast","align","btnLevel"]},
  {q:"휴대폰(현장)에서도 써요", ids:["fabPos","targetSize","navBar","overlay"]},
  {q:"상세 정보를 어디에 띄울지 고민돼요", ids:["overlay","accordion","tabsPage"]},
];
