/* ===================== 데이터 표시 ===================== */
const ROWS = SITES.map((n,i)=>({n, d:`2026-03-${String(10+i).padStart(2,"0")}`, bod:+(1+((i*37)%9)*0.45).toFixed(1), ph:+(7+((i*13)%7)*0.12).toFixed(2), st:["좋음","보통","나쁨","좋음"][i%4]}));
const stTag = st => `<span class="tag ${st==="좋음"?"ok":st==="보통"?"wa":"er"}">${st}</span>`;

G.push({
  id:"listView", cat:"ds", title:"표 · 카드 · 리스트",
  q:"여러 건의 자료를 <b>어떤 모양</b>으로 늘어놓을까?",
  tags:"table card list grid 목록 보기방식 view",
  opts:[
    {n:"표", en:"Table", when:"여러 항목을 <b>비교</b>, 숫자가 많을 때", good:["열 단위 비교·정렬","엑셀과 같은 감각"], bad:["좁은 화면에서 가로 스크롤"],
     demo(s){ D(s,`<table class="tbl"><thead><tr><th>지점</th><th>채수일</th><th>BOD</th><th>pH</th></tr></thead><tbody>${ROWS.map(r=>`<tr><td>${r.n}</td><td>${r.d.slice(5)}</td><td class="n">${r.bod}</td><td class="n">${r.ph}</td></tr>`).join("")}</tbody></table>`,"np"); }},
    {n:"카드", en:"Cards", when:"사진·요약이 있는 항목을 <b>훑어보기</b>", good:["시각적","정보 묶음이 분명"], bad:["비교하기 어려움","공간 많이 씀"],
     demo(s){ D(s,`<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">${ROWS.slice(0,6).map(r=>`<div class="crd"><div style="height:34px;border-radius:6px;background:linear-gradient(135deg,#cfe0ff,#e9f7f1)"></div><b style="font-size:12.5px">${r.n}</b><div class="mut">BOD ${r.bod}</div>${stTag(r.st)}</div>`).join("")}</div>`); }},
    {n:"리스트", en:"List", when:"휴대폰, 항목당 핵심 정보 1~2줄", good:["좁은 화면에 최적","훑기 쉬움"], bad:["열 비교 불가"],
     demo(s){ D(s,`<ul class="lst">${ROWS.map(r=>`<li><div class="f"><b style="font-size:13.5px">${r.n}</b><small>${r.d} · BOD ${r.bod}</small></div>${stTag(r.st)}</li>`).join("")}</ul>`,"np"); }},
  ],
  rule:["비교·숫자·업무 데이터 → 표","사진·요약 훑기 → 카드","휴대폰 → 리스트","같은 자료를 바꿔 볼 수 있게 '표/카드' 세그먼트 전환을 넣어도 좋음"],
  mine:"측정 결과는 거의 항상 표가 정답. 현장용 휴대폰 화면에서만 리스트.",
  rel:["table","paging","sort"]
});

G.push({
  id:"carousel", cat:"ds", title:"캐러셀 · 가로 스크롤 · 그리드",
  q:"카드 여러 장을 <b>좁은 공간</b>에 어떻게 보여 줄까?",
  tags:"carousel slider 슬라이드 horizontal scroll grid 배너",
  opts:[
    {n:"캐러셀", en:"Carousel", when:"대표 배너·공지 몇 장 돌아가며 보여주기", good:["공간 절약","보는 재미"], bad:["2번째부터 거의 안 봄","자동 넘김은 누르려는 순간 바뀜"],
     demo(s){ let i=0; const C=["#4263eb","#e8590c","#0c8a6a","#7048e8"]; const d=D(s,`<div style="overflow:hidden;border-radius:10px;height:150px"><div class="tr" style="display:flex;transition:transform .4s;height:100%">${C.map((c,k)=>`<div style="flex:0 0 100%;background:${c};color:#fff;padding:14px;display:flex;align-items:flex-end;font-weight:700">공지 ${k+1}</div>`).join("")}</div></div><div class="row mt" style="justify-content:center"><button class="b s" id="p">‹</button><span id="dt" class="mut"></span><button class="b s" id="n">›</button></div>`);
       const go=k=>{ i=(k+4)%4; $(".tr",d).style.transform=`translateX(-${i*100}%)`; $("#dt",d).textContent=`${i+1} / 4`; }; $("#p",d).onclick=()=>go(i-1); $("#n",d).onclick=()=>go(i+1); go(0); }},
    {n:"가로 스크롤", en:"Horizontal scroll", when:"비슷한 항목 중 고르기 (휴대폰)", good:["다음 카드가 살짝 보여 '더 있음' 신호"], bad:["PC 마우스 사용자는 잘 모름 → 화살표 보조"],
     demo(s){ D(s,`<div style="display:flex;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:6px">${ROWS.map(r=>`<div class="crd" style="flex:0 0 65%;scroll-snap-align:start;height:150px"><b>${r.n}</b><div class="mut">BOD ${r.bod}</div>${stTag(r.st)}</div>`).join("")}</div><div class="mut">Shift+휠 또는 트랙패드로 좌우</div>`); }},
    {n:"그리드", en:"Grid", when:"PC, 전부 한 번에 보여도 될 때", good:["숨는 것 없음","비교·선택 쉬움"], bad:["세로로 길어짐"],
     demo(s){ D(s,`<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px">${ROWS.map(r=>`<div class="crd" style="padding:7px;font-size:12px"><b>${r.n}</b><div class="mut">${r.bod}</div></div>`).join("")}</div>`); }},
  ],
  rule:["고르기 → 가로 스크롤(휴대폰) / 그리드(PC)","중요한 메시지 1개 → 배너 1장 (캐러셀 아님)","캐러셀은 자동 넘김 끄거나 멈춤 버튼 필수"],
  rel:["listView"]
});

G.push({
  id:"accordion", cat:"ds", title:"아코디언 · 더보기 · 전부 펼침",
  q:"긴 내용을 <b>접어 둘까, 펼쳐 둘까?</b>",
  tags:"accordion collapse 더보기 show more 접기 펼치기 faq",
  opts:[
    {n:"아코디언", en:"Accordion", when:"제목만 보고 고르는 독립 항목 (FAQ, 설정 묶음)", good:["구조가 한눈에","스크롤 짧음"], bad:["여러 개 비교하며 보기 불편","Ctrl+F가 숨은 글을 못 찾음"],
     demo(s){ const F=[["보관 온도는?","4℃ 이하 냉장, 얼지 않게."],["병은 몇 개?","항목별로 다르며 예비 1~2개."],["라벨에 적을 것?","지점·일시·채수자·보존제."],["깨지면?","기록 후 재채수."]];
       const d=D(s,F.map(f=>`<div style="border-bottom:1px solid #eef0f3"><button style="width:100%;text-align:left;border:0;background:none;padding:9px 4px;font-weight:600;display:flex"><span class="f">${f[0]}</span><span class="ar">⌄</span></button><div class="mut" style="display:none;padding:0 4px 9px">${f[1]}</div></div>`).join(""));
       $$("button",d).forEach(b=>b.onclick=()=>{ const a=b.nextElementSibling, o=a.style.display==="none"; a.style.display=o?"block":"none"; $(".ar",b).textContent=o?"⌃":"⌄"; }); }},
    {n:"더보기", en:"Show more", when:"이어지는 한 덩어리 글, 리뷰·댓글 미리보기", good:["읽을지 말지 고르게 함"], bad:["뒤에 무엇이 있는지 모름"],
     demo(s){ const d=D(s,`<b>한탄강 1지점 설명</b><p class="mut cl" style="display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;margin:6px 0">한탄강 본류 상류에 위치한 측정 지점으로, 2015년부터 매월 1회 채수하고 있다. 주변에 농경지와 소규모 축사가 있어 강우 후 영양염류 농도가 높아지는 경향이 있다. 2024년 상류 공사 이후 탁도 변동이 커졌으며, 2026년부터 주 1회로 측정 빈도를 늘렸다. 접근로는 포장도로 끝 주차장에서 도보 5분이다.</p><button class="b t s">더보기 ⌄</button>`);
       $("button",d).onclick=e=>{ const p=$(".cl",d), c=p.style.webkitLineClamp!=="unset"; p.style.webkitLineClamp=c?"unset":"3"; e.target.textContent=c?"접기 ⌃":"더보기 ⌄"; }; }},
    {n:"전부 펼침", en:"Expanded", when:"내용이 짧거나, 모두 꼭 읽어야 할 때", good:["숨는 것 없음","검색·인쇄 OK"], bad:["길면 스크롤 많음"],
     demo(s){ D(s,[["보관 온도는?","4℃ 이하 냉장, 얼지 않게."],["병은 몇 개?","항목별로 다르며 예비 1~2개."],["라벨에 적을 것?","지점·일시·채수자·보존제."],["깨지면?","기록 후 재채수."]].map(f=>`<div style="margin-bottom:8px"><b>${f[0]}</b><div class="mut">${f[1]}</div></div>`).join("")); }},
  ],
  rule:["독립 항목, 제목으로 고름 → 아코디언","이어진 긴 글 → 더보기","짧거나 꼭 읽어야 함 → 펼쳐 두기 (숨길수록 덜 읽힘)"],
  rel:["tabsPage","overlay"]
});

G.push({
  id:"statusMark", cat:"ds", title:"상태 표시: 글자 태그 · 점 · 아이콘 · 행 색칠",
  q:"'좋음/주의/나쁨' 같은 <b>상태</b>를 어떻게 표시할까?",
  tags:"status badge tag dot 상태 색상 신호등 조건부서식",
  opts:[
    {n:"글자 태그", en:"Status tag", when:"상태 이름이 중요할 때 (기본)", good:["읽으면 바로 앎","색약도 OK"], bad:["공간 조금 씀"],
     demo(s){ D(s,`<ul class="lst">${ROWS.slice(0,6).map(r=>`<li><span class="f">${r.n}</span>${stTag(r.st)}</li>`).join("")}</ul>`,"np"); }},
    {n:"점", en:"Status dot", when:"공간이 좁고 범례가 있을 때", good:["매우 작음"], bad:["색만으로는 색약 사용자 구분 불가"],
     demo(s){ D(s,`<ul class="lst">${ROWS.slice(0,6).map(r=>`<li><span class="dot" style="background:${r.st==="좋음"?"var(--ok)":r.st==="보통"?"var(--warn)":"var(--danger)"}"></span><span class="f">${r.n}</span></li>`).join("")}</ul><div class="mut" style="padding:6px 10px">● 좋음 ● 보통 ● 나쁨 (범례)</div>`,"np"); }},
    {n:"아이콘 + 글자", en:"Icon + text", when:"경고·오류처럼 눈에 띄어야 할 때", good:["모양+색+글자 3중 신호"], bad:["많으면 산만"],
     demo(s){ D(s,`<ul class="lst">${ROWS.slice(0,6).map(r=>`<li><span class="f">${r.n}</span><span style="color:${r.st==="좋음"?"var(--ok)":r.st==="보통"?"#a37400":"var(--danger)"};font-size:12.5px;font-weight:600">${r.st==="좋음"?"✓":r.st==="보통"?"!":"✕"} ${r.st}</span></li>`).join("")}</ul>`,"np"); }},
    {n:"행 색칠", en:"Row highlight", when:"표에서 '문제 있는 행'만 튀게 (엑셀 조건부 서식)", good:["많은 행 중 예외를 바로 찾음"], bad:["모든 행을 칠하면 의미 없음"],
     demo(s){ D(s,`<table class="tbl"><thead><tr><th>지점</th><th>BOD</th><th>비고</th></tr></thead><tbody>${ROWS.map(r=>`<tr style="background:${r.bod>3?"var(--danger-soft)":r.bod>2.5?"var(--warn-soft)":"#fff"}"><td>${r.n}</td><td class="n">${r.bod}</td><td>${r.bod>3?"기준 초과":r.bod>2.5?"확인 필요":""}</td></tr>`).join("")}</tbody></table>`,"np"); }},
  ],
  rule:["기본 → 글자 태그","색만 쓰지 말고 글자·모양을 함께 (색약 약 5%)","표에서는 예외만 행 색칠, 정상은 무색","색 의미 통일: 노랑=확인 필요, 회색=중복, 빨강=실패, 연녹색=완료 (이 프로젝트 규칙)"],
  rel:["colorOnly","status","table"]
});

G.push({
  id:"kpi", cat:"ds", title:"핵심 숫자: 숫자 카드 · 표 · 작은 그래프",
  q:"가장 중요한 숫자(이번 달 건수, 평균 등)를 <b>어떻게 보여 줄까?</b>",
  tags:"kpi dashboard 대시보드 숫자 sparkline 지표 요약",
  opts:[
    {n:"숫자 카드", en:"KPI card", when:"대시보드 첫 화면, 3~5개 핵심 숫자", good:["한눈에 들어옴","변화량(▲▼) 함께"], bad:["많으면 다 안 읽힘"],
     demo(s){ D(s,`<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">${[["이번 달 채수","48건","▲ 6"],["기준 초과","3건","▼ 2"],["평균 BOD","1.9","▲ 0.2"],["미입력","5건","—"]].map(k=>`<div class="crd"><div class="mut">${k[0]}</div><b style="font-size:22px">${k[1]}</b><div style="font-size:12px;color:${k[2].includes("▲")?"var(--danger)":k[2].includes("▼")?"var(--ok)":"var(--gray)"}">${k[2]} 전월 대비</div></div>`).join("")}</div>`); }},
    {n:"표 안 숫자", en:"Table", when:"숫자를 서로 비교·확인", good:["정확","많은 숫자 가능"], bad:["어떤 게 중요한지 안 튐"],
     demo(s){ D(s,`<table class="tbl"><tbody>${[["이번 달 채수","48건"],["기준 초과","3건"],["평균 BOD","1.9 mg/L"],["미입력","5건"]].map(k=>`<tr><td>${k[0]}</td><td class="n">${k[1]}</td></tr>`).join("")}</tbody></table>`,"np"); }},
    {n:"숫자 + 작은 그래프", en:"Sparkline", when:"추세가 중요할 때", good:["값 + 흐름을 동시에"], bad:["정확한 값 읽기는 어려움"],
     demo(s){ const v=[1.4,1.6,1.5,1.9,2.2,1.8,1.9,2.4,2.1,1.9]; const pts=v.map((x,i)=>`${i*20},${50-(x-1.2)*35}`).join(" ");
       D(s,`<div class="crd"><div class="mut">평균 BOD (최근 10개월)</div><div class="row"><b style="font-size:26px">1.9</b><svg viewBox="0 0 180 54" style="width:150px;height:50px"><polyline points="${pts}" fill="none" stroke="var(--accent)" stroke-width="2"/><circle cx="180" cy="${50-(1.9-1.2)*35}" r="3" fill="var(--accent)"/></svg></div><div class="mut">최고 2.4 (8월) · 최저 1.4 (1월)</div></div>`); }},
  ],
  rule:["첫 화면 요약 → 숫자 카드 3~5개 (+ 전월 대비)","추세가 중요 → 작은 그래프 곁들이기","정확한 비교 → 표","숫자엔 항상 단위와 기준 시점"],
  rel:["chart","numFmt"]
});

G.push({
  id:"table", cat:"ds", title:"표 밀도: 여유 · 촘촘 · 줄무늬",
  q:"표의 <b>줄 간격과 구분</b>을 어떻게 할까?",
  tags:"table density 표 행간격 zebra stripe 줄무늬 compact",
  opts:[
    {n:"여유 있게", en:"Comfortable", when:"행이 적고 읽기 위주", good:["눈이 편함"], bad:["한 화면에 적게 보임"],
     demo(s){ D(s,`<table class="tbl" style="font-size:13px">${ROWS.slice(0,5).map(r=>`<tr><td style="padding:12px 10px">${r.n}</td><td class="n" style="padding:12px 10px">${r.bod}</td></tr>`).join("")}</table>`,"np"); }},
    {n:"촘촘하게", en:"Compact", when:"행이 많고 훑어 비교 (업무 데이터)", good:["한 화면에 많이"], bad:["오래 보면 피곤","줄을 잘못 따라감"],
     demo(s){ D(s,`<table class="tbl" style="font-size:12px">${ROWS.concat(ROWS).map(r=>`<tr><td style="padding:3px 8px">${r.n}</td><td style="padding:3px 8px">${r.d}</td><td class="n" style="padding:3px 8px">${r.bod}</td><td class="n" style="padding:3px 8px">${r.ph}</td></tr>`).join("")}</table>`,"np"); }},
    {n:"줄무늬", en:"Zebra stripes", when:"열이 많아 가로로 줄을 따라가야 할 때", good:["줄 따라가기 쉬움"], bad:["행 색칠(상태 표시)과 겹치면 혼란"],
     demo(s){ D(s,`<table class="tbl" style="font-size:12px">${ROWS.concat(ROWS).map((r,i)=>`<tr style="background:${i%2?"#f4f6fa":"#fff"}"><td style="padding:4px 8px">${r.n}</td><td style="padding:4px 8px">${r.d}</td><td class="n" style="padding:4px 8px">${r.bod}</td><td class="n" style="padding:4px 8px">${r.ph}</td></tr>`).join("")}</table>`,"np"); }},
  ],
  rule:["업무 데이터 → 촘촘 + 마우스 올린 행 강조","열 많음 → 줄무늬 또는 행 강조","숫자 열은 오른쪽 정렬, 글자는 왼쪽","머리글 고정은 거의 항상"],
  mine:"엑셀 출력 규칙(머리글 고정·자동 필터)을 HTML 표에도 똑같이 적용하면 동료가 헷갈리지 않습니다.",
  rel:["listView","statusMark","sort"]
});

G.push({
  id:"timeline", cat:"ds", title:"이력: 타임라인 · 표",
  q:"변경 이력·처리 과정을 <b>어떻게</b> 보여 줄까?",
  tags:"timeline history 이력 로그 변경 기록 활동",
  opts:[
    {n:"타임라인", en:"Timeline", when:"순서·흐름이 중요한 기록 (처리 과정, 활동)", good:["흐름이 보임","사람·사건 중심"], bad:["많으면 길어짐","비교·검색 약함"],
     demo(s){ D(s,[["03-17 09:12","홍길동","채수 완료"],["03-17 14:30","김분석","BOD 분석 시작"],["03-19 10:05","김분석","결과 입력 (1.8)"],["03-20 16:40","이팀장","검토 승인"]].map((e,i)=>`<div class="row" style="align-items:flex-start;gap:10px"><div style="display:flex;flex-direction:column;align-items:center"><span class="dot" style="background:${i===3?"var(--ok)":"var(--accent)"};width:10px;height:10px"></span>${i<3?'<span style="width:2px;height:34px;background:#e1e4ea"></span>':""}</div><div style="margin-top:-4px"><b style="font-size:13px">${e[2]}</b><div class="mut">${e[0]} · ${e[1]}</div></div></div>`).join("")); }},
    {n:"표", en:"Table log", when:"많은 기록을 거르고 검색", good:["정렬·필터·엑셀 내보내기"], bad:["흐름은 덜 보임"],
     demo(s){ D(s,`<table class="tbl"><thead><tr><th>일시</th><th>담당</th><th>내용</th></tr></thead><tbody>${[["03-17 09:12","홍길동","채수 완료"],["03-17 14:30","김분석","분석 시작"],["03-19 10:05","김분석","결과 입력"],["03-20 16:40","이팀장","승인"]].map(e=>`<tr><td>${e[0]}</td><td>${e[1]}</td><td>${e[2]}</td></tr>`).join("")}</tbody></table>`,"np"); }},
  ],
  rule:["한 건의 처리 흐름 → 타임라인","여러 건 기록 관리 → 표","최근 것이 위 (보통)"],
  rel:["listView","relTime"]
});

G.push({
  id:"relTime", cat:"ds", title:"시간 표기: 상대 시간 · 절대 시간",
  q:"'3분 전'으로 쓸까, '2026-03-17 14:30'으로 쓸까?",
  tags:"time date 시간 날짜 표기 상대시간 relative",
  opts:[
    {n:"상대 시간", en:"Relative", when:"최근 활동 (메시지, 알림)", good:["얼마나 됐는지 바로 앎"], bad:["정확한 시점 모름","캡처·인쇄하면 의미가 바뀜"],
     demo(s){ D(s,`<ul class="lst">${[["저장됨","방금"],["시료 3 수정","5분 전"],["사진 추가","2시간 전"],["보고서 생성","어제"]].map(e=>`<li><span class="f">${e[0]}</span><span class="mut">${e[1]}</span></li>`).join("")}</ul>`,"np"); }},
    {n:"절대 시간", en:"Absolute", when:"기록·공문·측정 데이터", good:["정확","캡처해도 의미 유지"], bad:["'지금부터 얼마나'는 계산해야"],
     demo(s){ D(s,`<ul class="lst">${[["저장됨","2026-03-17 14:30"],["시료 3 수정","2026-03-17 14:25"],["사진 추가","2026-03-17 12:31"],["보고서 생성","2026-03-16 17:02"]].map(e=>`<li><span class="f">${e[0]}</span><span class="mut">${e[1]}</span></li>`).join("")}</ul>`,"np"); }},
    {n:"둘 다 (마우스 올리면)", en:"Relative + title", when:"최근성 + 정확성 모두 필요", good:["평소엔 짧게, 필요하면 정확히"], bad:["휴대폰은 마우스 올리기 없음"],
     demo(s){ D(s,`<ul class="lst">${[["저장됨","방금","14:30"],["시료 3 수정","5분 전","14:25"],["보고서 생성","어제","03-16 17:02"]].map(e=>`<li><span class="f">${e[0]}</span><span class="mut" title="2026-${e[2]}" style="border-bottom:1px dotted">${e[1]}</span></li>`).join("")}</ul><div class="mut" style="padding:8px 10px">시간에 마우스를 올려 보세요</div>`,"np"); }},
  ],
  rule:["업무 기록·측정 데이터 → 절대 시간 (YYYY-MM-DD HH:mm)","알림·최근 활동 → 상대 시간 (+ 마우스 올리면 절대 시간)","하루 넘으면 상대 시간 대신 날짜"],
  rel:["timeline","numFmt"]
});

G.push({
  id:"truncate", cat:"ds", title:"긴 글자: 말줄임(…) · 줄바꿈 · 고정 폭",
  q:"표나 목록 칸에 <b>긴 글자</b>가 들어가면?",
  tags:"truncate ellipsis 말줄임 줄바꿈 wrap overflow 긴 텍스트",
  opts:[
    {n:"말줄임 …", en:"Ellipsis", when:"줄 높이를 일정하게 유지해야 하는 목록", good:["깔끔, 줄 맞음"], bad:["중요한 뒷부분이 잘림 → 마우스 올리면 전체 보여주기"],
     demo(s){ D(s,`<ul class="lst">${["한탄강 1지점 상류 300m 지점 (공사 구간 인근)","영평천 상류","차탄천 하류 합류부 직전 교량 아래 우안"].map(t=>`<li><span class="f" title="${t}" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${t}</span><span class="mut">1.8</span></li>`).join("")}</ul>`,"np"); }},
    {n:"줄바꿈", en:"Wrap", when:"전체 내용을 다 읽어야 할 때", good:["정보 손실 없음"], bad:["행 높이가 들쭉날쭉"],
     demo(s){ D(s,`<ul class="lst">${["한탄강 1지점 상류 300m 지점 (공사 구간 인근)","영평천 상류","차탄천 하류 합류부 직전 교량 아래 우안"].map(t=>`<li><span class="f">${t}</span><span class="mut">1.8</span></li>`).join("")}</ul>`,"np"); }},
    {n:"가운데 말줄임", en:"Middle ellipsis", when:"파일명처럼 끝부분(확장자·번호)이 중요할 때", good:["앞뒤 모두 보임"], bad:["직접 구현 필요"],
     demo(s){ const mid=t=>t.length>22?t.slice(0,11)+"…"+t.slice(-9):t; D(s,`<ul class="lst">${["2026_한탄강_수질측정_결과_최종_v3.xlsx","2026_한탄강_수질측정_결과_최종_v4.xlsx","사진.jpg"].map(t=>`<li title="${t}"><span class="f">${mid(t)}</span></li>`).join("")}</ul><div class="mut" style="padding:8px 10px">끝을 자르면 v3/v4 구분이 안 됨</div>`,"np"); }},
  ],
  rule:["목록 → 말줄임 + 마우스 올리면 전체 (title)","꼭 읽어야 함 → 줄바꿈","파일명 → 가운데 말줄임","잘린 값으로 검색·엑셀 출력하지 않도록 원본은 보존"],
  rel:["table","listView"]
});

G.push({
  id:"numFmt", cat:"ds", title:"숫자 표기: 원값 · 천 단위 쉼표 + 단위 · 축약",
  q:"큰 숫자·소수를 <b>어떻게 적을까?</b>",
  tags:"number format 숫자 서식 쉼표 단위 소수점 축약 반올림",
  opts:[
    {n:"원값 그대로", en:"Raw", when:"(내부 계산용)", good:["정확"], bad:["1234567.891 → 읽기 어려움"],
     demo(s){ D(s,`<table class="tbl"><tbody>${[["유량",1234567.891],["BOD",1.8333333],["예산",48500000]].map(r=>`<tr><td>${r[0]}</td><td class="n">${r[1]}</td></tr>`).join("")}</tbody></table>`,"np"); }},
    {n:"쉼표 + 자릿수 + 단위", en:"Formatted", when:"업무 표·보고서 (기본)", good:["읽기 쉬움, 오해 없음"], bad:[],
     demo(s){ D(s,`<table class="tbl"><tbody>${[["유량",1234567.891,1,"㎥/일"],["BOD",1.8333333,1,"mg/L"],["예산",48500000,0,"원"]].map(r=>`<tr><td>${r[0]}</td><td class="n">${r[1].toLocaleString("ko-KR",{minimumFractionDigits:r[2],maximumFractionDigits:r[2]})} <span class="mut">${r[3]}</span></td></tr>`).join("")}</tbody></table>`,"np"); }},
    {n:"축약", en:"Abbreviated", when:"대시보드 숫자 카드, 대략만 알면 될 때", good:["짧고 한눈에"], bad:["정확한 값이 아님 → 마우스 올리면 원값"],
     demo(s){ D(s,`<div class="row" style="gap:16px;justify-content:center;height:100%">${[["유량","123.5만","㎥/일"],["예산","4,850만","원"]].map(k=>`<div class="crd" style="text-align:center"><div class="mut">${k[0]}</div><b style="font-size:24px">${k[1]}</b><div class="mut">${k[2]}</div></div>`).join("")}</div>`); }},
  ],
  rule:["표·보고서 → 천 단위 쉼표 + 항목별 정해진 소수 자릿수 + 단위","같은 열은 같은 자릿수 (1.8 / 1.80 섞지 않기)","축약은 카드·그래프 축에만","표시만 반올림하고 계산·저장은 원값"],
  trap:"정량한계 미만 값('<0.5')이나 '불검출'을 0으로 바꿔 표시하는 것. 원래 표기를 보존하세요.",
  rel:["kpi","table"]
});

G.push({
  id:"chart", cat:"ds", title:"그래프 고르기: 막대 · 선 · 원",
  q:"숫자를 그림으로 보여 줄 때 <b>어떤 그래프</b>?",
  tags:"chart graph 그래프 차트 막대 선 원 파이 bar line pie",
  opts:[
    {n:"막대", en:"Bar", when:"항목끼리 크기 비교 (지점별 BOD)", good:["가장 정확히 비교됨"], bad:["시간 흐름엔 선이 더 나음"],
     demo(s){ const r=ROWS.slice(0,6); D(s,`<div class="col" style="gap:5px">${r.map(x=>`<div class="row" style="gap:6px"><span style="width:76px;font-size:11.5px;text-align:right;flex:none">${x.n}</span><div style="flex:1;background:#eef0f3;border-radius:4px;height:16px"><div style="width:${x.bod/4.6*100}%;height:100%;background:var(--accent);border-radius:4px"></div></div><span style="font-size:11.5px;width:24px">${x.bod}</span></div>`).join("")}</div>`); }},
    {n:"선", en:"Line", when:"시간에 따른 변화 (월별 추세)", good:["흐름·증감이 잘 보임"], bad:["항목이 많으면 선이 엉킴"],
     demo(s){ const v=[1.4,1.6,1.5,1.9,2.2,1.8,1.9,2.4,2.1,1.9,1.7,1.6]; const pts=v.map((x,i)=>`${20+i*20},${170-(x-1)*90}`).join(" ");
       D(s,`<svg viewBox="0 0 260 190" style="width:100%;height:100%"><line x1="20" y1="170" x2="250" y2="170" stroke="#ccd"/>${[1,1.5,2,2.5].map(y=>`<text x="2" y="${174-(y-1)*90}" font-size="9" fill="#889">${y}</text><line x1="20" x2="250" y1="${170-(y-1)*90}" y2="${170-(y-1)*90}" stroke="#eef"/>`).join("")}<polyline points="${pts}" fill="none" stroke="var(--accent)" stroke-width="2.5"/>${v.map((x,i)=>`<circle cx="${20+i*20}" cy="${170-(x-1)*90}" r="2.5" fill="var(--accent)"/>`).join("")}<text x="20" y="185" font-size="9" fill="#889">1월</text><text x="230" y="185" font-size="9" fill="#889">12월</text></svg>`,"np"); }},
    {n:"원 (파이)", en:"Pie / Donut", when:"전체 중 비율, 조각 2~4개", good:["'전체 중 얼마' 직관적"], bad:["조각이 많거나 비슷하면 비교 불가 → 막대로"],
     demo(s){ const p=[["좋음",58,"var(--ok)"],["보통",30,"var(--warn)"],["나쁨",12,"var(--danger)"]]; let a=0; const arcs=p.map(x=>{ const s0=a, e=a+x[1]/100*Math.PI*2; a=e; const L=e-s0>Math.PI?1:0; return `<path d="M${70+56*Math.sin(s0)},${70-56*Math.cos(s0)} A56,56 0 ${L} 1 ${70+56*Math.sin(e)},${70-56*Math.cos(e)}" stroke="${x[2]}" stroke-width="22" fill="none"/>`; }).join("");
       D(s,`<div class="row" style="height:100%;justify-content:center;gap:14px"><svg viewBox="0 0 140 140" style="width:140px;height:140px">${arcs}<text x="70" y="75" text-anchor="middle" font-size="16" font-weight="700">48건</text></svg><div>${p.map(x=>`<div class="row" style="font-size:12.5px"><span class="dot" style="background:${x[2]}"></span>${x[0]} ${x[1]}%</div>`).join("")}</div></div>`); }},
  ],
  rule:["항목 비교 → 막대 (가로 막대는 이름이 길 때)","시간 변화 → 선","전체 중 비율, 2~4조각 → 도넛, 그 이상 → 막대","그래프 제목은 '결론'으로 ('8월 BOD 최고')","3D·그림자 효과는 왜곡이라 쓰지 않기"],
  rel:["kpi","numFmt","colorOnly"]
});

G.push({
  id:"progress", cat:"ds", title:"진행 표시: 진행바 · 단계 표시 · 체크리스트",
  q:"여러 단계짜리 일에서 <b>지금 어디쯤인지</b> 어떻게 알릴까?",
  tags:"progress stepper wizard 단계 진행 체크리스트 온보딩",
  opts:[
    {n:"진행바", en:"Progress bar", when:"단계 수가 많거나 바뀜, 기다림", good:["양을 직관적으로"], bad:["각 단계가 무엇인지 모름"],
     demo(s){ let k=1; const d=D(s,`<div class="mut" id="t"></div><div class="pb mt"><i></i></div><button class="b p s mt">다음</button>`,"c"); const up=()=>{ $("i",d).style.width=k/5*100+"%"; $("#t",d).textContent=`${k} / 5 단계 · ${k*20}%`; }; $("button",d).onclick=()=>{ k=k%5+1; up(); }; up(); }},
    {n:"단계 표시", en:"Stepper", when:"3~6단계의 신청·등록 절차", good:["단계 이름이 보임","지난 단계로 바로 이동"], bad:["7단계 이상은 비좁음"],
     demo(s){ const n=["기본","시료","항목","확인"]; let k=1; const d=D(s,`<div class="row" id="st" style="gap:0"></div><div class="mt d c" style="position:relative;height:110px" id="c"></div>`);
       const draw=()=>{ $("#st",d).innerHTML=n.map((x,i)=>`<button data-i="${i}" style="flex:1;border:0;background:none;display:flex;flex-direction:column;align-items:center;font-size:11px;gap:3px;color:${i<=k?"var(--accent)":"var(--gray)"};font-weight:${i===k?700:400}" ${i<k?"":"disabled"}><span style="width:22px;height:22px;border-radius:50%;display:grid;place-items:center;background:${i<k?"var(--c2)":i===k?"var(--accent)":"#e6e9ee"};color:${i<=k?"#fff":"var(--gray)"};font-weight:700">${i<k?"✓":i+1}</span>${x}</button>`).join(""); $("#c",d).innerHTML=`<b>${n[k]}</b> 단계 화면<button class="b p s">${k===3?"제출":"다음"}</button>`; $("#c button",d).onclick=()=>{ if(k<3){k++;draw();} else toast(s,"제출됨"); }; $$("#st button",d).forEach(b=>b.onclick=()=>{k=+b.dataset.i;draw();}); };
       draw(); }},
    {n:"체크리스트", en:"Checklist", when:"순서가 자유로운 준비 작업 (처음 설정하기)", good:["남은 일을 분명히","순서 강요 없음"], bad:["순서가 중요하면 부적합"],
     demo(s){ const t=["지점 목록 불러오기","담당자 지정","기준값 확인","첫 시료 등록"]; const d=D(s,`<div class="mut" id="c"></div><div class="pb mt"><i></i></div>${t.map((x,i)=>`<label class="row" style="padding:6px 0"><input type="checkbox" ${i<1?"checked":""}> ${x}</label>`).join("")}`);
       const up=()=>{ const n=$$("input:checked",d).length; $("#c",d).textContent=`준비 ${n} / ${t.length}`; $("i",d).style.width=n/t.length*100+"%"; }; $$("input",d).forEach(i=>i.onchange=up); up(); }},
  ],
  rule:["기다림·단계 수 많음 → 진행바","3~6단계 입력 절차 → 단계 표시","순서 자유 준비 작업 → 체크리스트","어떤 방식이든 '몇 개 중 몇 번째'를 숫자로도"],
  rel:["loading","formLen"]
});
