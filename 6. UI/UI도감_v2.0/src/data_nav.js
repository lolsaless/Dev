/* ===================== 탐색·이동 ===================== */
G.push({
  id:"navBar", cat:"nav", title:"햄버거 상단바 · 하단 탭바 · 사이드바 · 상단 가로 메뉴",
  q:"프로그램의 <b>주 메뉴</b>를 어디에 둘까?",
  tags:"navigation 메뉴 hamburger tab bar sidebar gnb lnb 내비게이션",
  opts:[
    {n:"햄버거 + 서랍", en:"Hamburger drawer", when:"휴대폰, 가끔 쓰는 메뉴가 많을 때", good:["화면이 넓음"], bad:["숨어 있어 잘 안 씀","2번 눌러야 이동"],
     demo(s){ const m=["홈","시료","지도","통계","설정"]; const d=D(s,`<div class="mini-app"><div class="mini-bar"><button class="ic" id="h">☰</button><span id="t">홈</span></div><div class="mini-body d c" id="b" style="color:var(--gray)">홈 화면</div></div>`,"np");
       $("#h",d).onclick=()=>{ const o=overlay(s,"side l",`<b>메뉴</b><div class="col mt">${m.map(x=>`<button class="b o w" style="text-align:left">${x}</button>`).join("")}</div>`); $$("button",o.p).forEach(b=>b.onclick=()=>{ $("#t",d).textContent=b.textContent; $("#b",d).textContent=b.textContent+" 화면"; o.close(); }); }; }},
    {n:"하단 탭바", en:"Bottom tab bar", when:"휴대폰, 핵심 화면 3~5개를 자주 오감", good:["항상 보임","엄지로 1번"], bad:["5개가 한계"],
     demo(s){ const m=[["home","홈"],["list","시료"],["map","지도"],["chart","통계"],["gear","설정"]]; const d=D(s,`<div class="mini-app"><div class="mini-bar" id="t">홈</div><div class="mini-body d c" id="b" style="color:var(--gray)">홈 화면</div><div class="row" style="border-top:1px solid #eef0f3;height:52px;gap:0">${m.map((x,i)=>`<button style="flex:1;border:0;background:none;font-size:10.5px;display:flex;flex-direction:column;align-items:center;gap:2px;color:${i?"var(--gray)":"var(--accent)"}">${ICON[x[0]]}${x[1]}</button>`).join("")}</div></div>`,"np");
       $$(".row button",d).forEach(b=>b.onclick=()=>{ $$(".row button",d).forEach(x=>x.style.color=x===b?"var(--accent)":"var(--gray)"); $("#t",d).textContent=b.textContent; $("#b",d).textContent=b.textContent+" 화면"; }); }},
    {n:"사이드바", en:"Sidebar", when:"PC 업무 도구, 메뉴가 많음 (이 도감처럼)", good:["메뉴가 많아도 다 보임","현재 위치가 분명"], bad:["가로 공간을 차지"],
     demo(s){ const m=["홈","시료","지도","통계","설정","도움말"]; const d=D(s,`<div style="display:flex;height:100%"><div style="width:80px;background:#1b2130;padding:6px">${m.map((x,i)=>`<button style="display:block;width:100%;border:0;border-radius:6px;padding:7px 6px;text-align:left;font-size:12px;background:${i?"none":"var(--accent)"};color:#fff">${x}</button>`).join("")}</div><div class="d c" style="position:relative;flex:1;color:var(--gray)" id="b">홈 화면</div></div>`,"np");
       $$("button",d).forEach(b=>b.onclick=()=>{ $$("button",d).forEach(x=>x.style.background=x===b?"var(--accent)":"none"); $("#b",d).textContent=b.textContent+" 화면"; }); }},
    {n:"상단 가로 메뉴", en:"Top nav", when:"PC 웹사이트, 메뉴 4~7개", good:["익숙함","세로 공간 유지"], bad:["메뉴가 많으면 넘침"],
     demo(s){ const m=["홈","시료","지도","통계","설정"]; const d=D(s,`<div class="mini-app"><div class="tabs" style="padding:0 6px">${m.map((x,i)=>`<button class="${i?"":"on"}">${x}</button>`).join("")}</div><div class="mini-body d c" id="b" style="color:var(--gray)">홈 화면</div></div>`,"np");
       $$(".tabs button",d).forEach(b=>b.onclick=()=>{ $$(".tabs button",d).forEach(x=>x.classList.toggle("on",x===b)); $("#b",d).textContent=b.textContent+" 화면"; }); }},
  ],
  rule:["PC 업무 도구 + 메뉴 많음 → 사이드바","PC + 메뉴 4~7개 → 상단 가로 메뉴","휴대폰 + 핵심 3~5개 → 하단 탭바","휴대폰 + 부가 메뉴 → 햄버거 (탭바와 함께)","현재 위치는 항상 강조 표시"],
  rel:["tabsPage","breadcrumb","cmdk"]
});

G.push({
  id:"tabsPage", cat:"nav", title:"탭 · 긴 한 페이지 + 목차",
  q:"한 화면 안 여러 묶음의 내용을 <b>나눠 보여 줄까, 이어서 보여 줄까?</b>",
  tags:"tab 탭 목차 anchor scrollspy 섹션",
  opts:[
    {n:"탭", en:"Tabs", when:"서로 독립된 내용 (기본정보 / 측정값 / 사진)", good:["한 번에 한 묶음만 → 깔끔"], bad:["다른 탭 내용과 비교 불가","인쇄·Ctrl+F에 불리"],
     demo(s){ const T={"기본정보":"지점명: 한탄강 1지점<br>좌표: 38.07, 127.07","측정값":"BOD 1.8 · pH 7.4 · DO 9.1","사진":"📷 📷 📷"}; const d=D(s,`<div class="tabs">${Object.keys(T).map((k,i)=>`<button class="${i?"":"on"}">${k}</button>`).join("")}</div><div class="mt" id="c">${T["기본정보"]}</div>`);
       $$(".tabs button",d).forEach(b=>b.onclick=()=>{ $$(".tabs button",d).forEach(x=>x.classList.toggle("on",x===b)); $("#c",d).innerHTML=T[b.textContent]; }); }},
    {n:"긴 페이지 + 목차", en:"Long page + TOC", when:"이어서 읽는 문서, 매뉴얼, 인쇄할 화면", good:["전체를 스크롤로 훑음","Ctrl+F·인쇄 OK"], bad:["길면 위치를 잃음 → 목차 필요"],
     demo(s){ const sec=["설치","사용법","문제 해결","주의"]; const d=D(s,`<div style="display:flex;height:100%"><div style="width:84px;border-right:1px solid #eef0f3;padding:8px 4px;font-size:12px">${sec.map((x,i)=>`<button data-i="${i}" style="display:block;border:0;background:none;padding:4px;text-align:left;width:100%;color:${i?"var(--gray)":"var(--accent)"};font-weight:${i?400:700}">${x}</button>`).join("")}</div><div class="sc" style="flex:1;overflow:auto;padding:0 10px">${sec.map((x,i)=>`<h4 data-s="${i}" style="margin:12px 0 4px">${x}</h4><p class="mut" style="margin:0 0 30px">${x} 내용이 여기에 이어집니다. 스크롤하면 왼쪽 목차의 현재 위치가 바뀝니다.</p>`).join("")}<div style="height:120px"></div></div></div>`,"np");
       const sc=$(".sc",d), hs=$$("h4",d), bs=$$("[data-i]",d);
       bs.forEach(b=>b.onclick=()=>sc.scrollTo({top:hs[+b.dataset.i].offsetTop-6,behavior:"smooth"}));
       sc.onscroll=()=>{ let k=0; hs.forEach((h,i)=>{ if(h.offsetTop-sc.scrollTop<40) k=i; }); bs.forEach((b,i)=>{ b.style.color=i===k?"var(--accent)":"var(--gray)"; b.style.fontWeight=i===k?700:400; }); }; }},
  ],
  rule:["서로 독립, 한 번에 하나만 봄 → 탭","이어 읽음·비교함·인쇄함 → 긴 페이지 + 목차","탭이 6개를 넘으면 → 사이드바나 드롭다운으로","탭 안에 또 탭은 피하기"],
  rel:["accordion","navBar"]
});

G.push({
  id:"breadcrumb", cat:"nav", title:"브레드크럼 · 뒤로가기 버튼",
  q:"깊이 들어간 화면에서 <b>지금 어디인지, 어떻게 돌아갈지</b> 알려 주려면?",
  tags:"breadcrumb 경로 뒤로가기 back 위치",
  opts:[
    {n:"브레드크럼", en:"Breadcrumb", when:"PC, 3단계 이상 깊은 구조", good:["현재 위치 + 상위 어디로든 1번에"], bad:["휴대폰에선 공간 부족"],
     demo(s){ const path=["홈","한탄강 수계","포천시","한탄강 1지점"]; const d=D(s,""); const draw=n=>{ d.innerHTML=`<div style="font-size:13px">${path.slice(0,n).map((p,i)=>i<n-1?`<a href="#" data-n="${i+1}">${p}</a> › `:`<b>${p}</b>`).join("")}</div><div class="d c" style="top:40px;color:var(--gray)">${path[n-1]} 화면</div>`; $$("a",d).forEach(a=>a.onclick=e=>{e.preventDefault();draw(+a.dataset.n);}); if(n<4){ const b=document.createElement("button"); b.className="b o s"; b.textContent="하위로 들어가기"; b.style.cssText="position:absolute;bottom:14px;left:50%;transform:translateX(-50%)"; b.onclick=()=>draw(n+1); d.appendChild(b);} }; draw(4); }},
    {n:"뒤로가기 버튼", en:"Back button", when:"휴대폰, 한 단계씩 들어가는 구조", good:["단순, 공간 적음"], bad:["한 번에 여러 단계 위로 못 감","현재 위치 전체를 모름"],
     demo(s){ const path=["홈","한탄강 수계","포천시","한탄강 1지점"]; let n=4; const d=D(s,`<div class="mini-app"><div class="mini-bar"><button class="ic" id="bk">‹</button><span id="t"></span></div><div class="mini-body d c" id="b" style="color:var(--gray)"></div></div>`,"np");
       const draw=()=>{ $("#t",d).textContent=path[n-1]; $("#b",d).innerHTML=`${path[n-1]} 화면${n<4?'<button class="b o s" id="in">하위로 들어가기</button>':""}`; $("#bk",d).style.visibility=n>1?"visible":"hidden"; const i=$("#in",d); if(i) i.onclick=()=>{n++;draw();}; };
       $("#bk",d).onclick=()=>{ if(n>1){n--;draw();} }; draw(); }},
  ],
  rule:["PC + 깊은 구조 → 브레드크럼","휴대폰 → 뒤로가기 + 화면 제목","둘 다 써도 됨: 브레드크럼은 '위치', 뒤로가기는 '방금 전'"],
  rel:["navBar"]
});

G.push({
  id:"paging", cat:"nav", title:"페이징 · 무한 스크롤 · 더 불러오기",
  q:"긴 목록을 <b>어떻게 나눠</b> 보여 줄까?",
  tags:"pagination infinite scroll load more 페이지 목록",
  opts:[
    {n:"페이징", en:"Pagination", when:"찾기·다시 찾아가기 (업무 목록, 검색 결과)", good:["위치 기억 가능","특정 쪽으로 점프"], bad:["다음 쪽마다 클릭"],
     demo(s){ let p=1; const d=D(s,`<div class="mini-app"><div class="mini-body"><ul class="lst"></ul></div><div class="row" id="pg" style="justify-content:center;padding:6px;border-top:1px solid #eef0f3;gap:3px"></div></div>`,"np");
       const draw=()=>{ $("ul",d).innerHTML=Array.from({length:5},(_,k)=>`<li>시료 #${(p-1)*5+k+1}</li>`).join(""); $("#pg",d).innerHTML=`<button class="b s" ${p===1?"disabled":""} data-p="${p-1}">‹</button>`+[1,2,3,4,5].map(k=>`<button class="b s ${k===p?"p":""}" data-p="${k}">${k}</button>`).join("")+`<button class="b s" ${p===5?"disabled":""} data-p="${p+1}">›</button>`; $$("#pg button",d).forEach(b=>b.onclick=()=>{p=+b.dataset.p;draw();}); }; draw(); }},
    {n:"무한 스크롤", en:"Infinite scroll", when:"목적 없이 구경 (사진, 피드)", good:["끊김 없이 계속"], bad:["위치를 잃음","바닥(푸터) 못 감"],
     demo(s){ let n=0, busy=false; const d=D(s,`<ul class="lst"></ul><div class="mut" style="text-align:center;padding:10px" id="ld"></div>`,"np");
       const more=()=>{ if(busy||n>=60) return; busy=true; $("#ld",d).innerHTML=`<span class="spin" style="width:16px;height:16px"></span>`; setTimeout(()=>{ $("ul",d).insertAdjacentHTML("beforeend",Array.from({length:8},()=>`<li>시료 #${++n}</li>`).join("")); busy=false; $("#ld",d).textContent=n>=60?"끝":""; },500); };
       d.onscroll=()=>{ if(d.scrollTop+d.clientHeight>d.scrollHeight-30) more(); }; more(); }},
    {n:"더 불러오기 버튼", en:"Load more", when:"둘의 중간 (사용자가 원할 때만 더)", good:["흐름 유지 + 통제감"], bad:["점프는 불가"],
     demo(s){ let n=0; const d=D(s,`<ul class="lst"></ul><div style="text-align:center;padding:10px"><button class="b o s">더 보기</button><div class="mut" id="c"></div></div>`,"np");
       const more=()=>{ $("ul",d).insertAdjacentHTML("beforeend",Array.from({length:5},()=>`<li>시료 #${++n}</li>`).join("")); $("#c",d).textContent=`${n} / 60건`; if(n>=60) $("button",d).remove(); };
       $("button",d).onclick=more; more(); }},
  ],
  rule:["찾기 → 페이징 (+ 검색·필터)","구경 → 무한 스크롤","애매 → 더 불러오기","업무 데이터 수백 건 → 표 + 필터 + 정렬이 셋 다보다 나음","'총 152건' 같은 전체 개수는 항상 표시"],
  rel:["listView","filter","search"]
});

G.push({
  id:"search", cat:"nav", title:"검색: Enter 검색 · 입력 즉시 검색 · 최근/추천어",
  q:"검색 결과를 <b>언제</b> 보여 줄까?",
  tags:"search 검색 instant 자동완성 최근검색어 필터링",
  opts:[
    {n:"Enter 검색", en:"Submit search", when:"검색이 무겁거나 서버를 거칠 때", good:["불필요한 요청 없음"], bad:["결과를 보려면 한 단계 더"],
     demo(s){ const d=D(s,`<div class="row"><input class="in" placeholder="지점 검색"><button class="b p s">검색</button></div><ul class="lst mt"></ul>`);
       const run=()=>{ const q=$("input",d).value.trim(); $("ul",d).innerHTML=SITES.filter(x=>x.includes(q)).map(x=>`<li>${x}</li>`).join("")||`<li class="mut">결과 없음</li>`; };
       $("button",d).onclick=run; $("input",d).onkeydown=e=>{ if(e.key==="Enter") run(); }; }},
    {n:"입력 즉시 검색", en:"Instant filter", when:"화면에 이미 있는 목록 거르기 (수천 건 이하)", good:["가장 빠른 체감","글자마다 결과 확인"], bad:["무거운 검색엔 부적합"],
     demo(s){ const d=D(s,`<input class="in" placeholder="지점 검색 (치는 대로 거름)"><div class="mut mt" id="c"></div><ul class="lst"></ul>`);
       const run=()=>{ const q=$("input",d).value.trim(); const r=SITES.filter(x=>x.includes(q)); $("#c",d).textContent=`${r.length} / ${SITES.length}건`; $("ul",d).innerHTML=r.map(x=>`<li>${q?x.replace(q,`<mark>${q}</mark>`):x}</li>`).join(""); };
       $("input",d).oninput=run; run(); }},
    {n:"최근·추천 검색어", en:"Recent & suggestions", when:"같은 걸 자주 다시 찾을 때", good:["타이핑 없이 1번에"], bad:["저장·삭제 기능 관리"],
     demo(s){ let rec=["한탄강 1지점","영평천"]; const d=D(s,`<input class="in" placeholder="검색"><div id="p" class="mt"></div>`);
       const draw=()=>{ $("#p",d).innerHTML=`<div class="mut">최근 검색</div><div class="row mt" style="flex-wrap:wrap">${rec.map((r,i)=>`<span class="chip">${r}<button data-i="${i}">✕</button></span>`).join("")||'<span class="mut">없음</span>'}</div>`; $$("[data-i]",d).forEach(b=>b.onclick=()=>{rec.splice(+b.dataset.i,1);draw();}); $$(".chip",d).forEach(c=>c.onclick=e=>{ if(e.target.tagName!=="BUTTON"){ $("input",d).value=c.firstChild.textContent; toast(s,c.firstChild.textContent+" 검색"); } }); };
       $("input",d).onkeydown=e=>{ const v=e.target.value.trim(); if(e.key==="Enter"&&v){ rec=[v,...rec.filter(x=>x!==v)].slice(0,5); draw(); } }; draw(); }},
  ],
  rule:["화면 안 목록 거르기 → 입력 즉시","무거운 검색 → Enter (+ 0.3초 쉬면 자동 검색도 가능)","같은 것을 반복해서 찾음 → 최근 검색어","찾은 글자는 <mark>강조</mark>, 결과 개수 표시"],
  trap:"공백·대소문자·한글 정규화(맥 NFD) 차이로 검색이 안 되는 것. 비교 전 공백 제거·NFC 정규화를 하세요.",
  rel:["filter","empty","picker"]
});

G.push({
  id:"filter", cat:"nav", title:"필터: 칩 · 사이드 패널 · 표 머리글 필터",
  q:"조건으로 <b>걸러 보기</b>를 어떻게 제공할까?",
  tags:"filter 필터 조건 facet 거르기",
  opts:[
    {n:"필터 칩", en:"Filter chips", when:"조건이 1~2종류, 값이 몇 개", good:["한눈에 켜고 끔"], bad:["조건 종류가 많으면 감당 못함"],
     demo(s){ const data=SITES.map((n,i)=>({n,st:["좋음","보통","나쁨"][i%3]})); const d=D(s,`<div class="row" style="flex-wrap:wrap">${["좋음","보통","나쁨"].map(x=>`<button class="chip on">${x}</button>`).join("")}</div><ul class="lst mt"></ul>`);
       const run=()=>{ const on=$$(".chip.on",d).map(c=>c.textContent); $("ul",d).innerHTML=data.filter(x=>on.includes(x.st)).map(x=>`<li><span class="f">${x.n}</span><span class="tag ${x.st==="좋음"?"ok":x.st==="보통"?"wa":"er"}">${x.st}</span></li>`).join("")||'<li class="mut">조건에 맞는 지점 없음</li>'; };
       $$(".chip",d).forEach(c=>c.onclick=()=>{c.classList.toggle("on");run();}); run(); }},
    {n:"필터 패널", en:"Filter panel", when:"조건 종류가 많을 때 (기간·지점·항목·상태)", good:["많은 조건을 정리"], bad:["열고 닫는 단계","적용된 조건이 숨을 수 있음 → 칩으로 요약"],
     demo(s){ const d=D(s,`<div class="row"><button class="b o s" id="o">필터 (2)</button><span class="chip on">2026-03</span><span class="chip on">BOD</span></div><ul class="lst mt">${SITES.slice(0,4).map(x=>`<li>${x}</li>`).join("")}</ul>`);
       $("#o",d).onclick=()=>{ const o=overlay(s,"side",`<b>필터</b><label class="lb mt">기간</label><input type="month" class="in" value="2026-03"><label class="lb mt">항목</label><select class="in"><option>BOD</option><option>pH</option></select><label class="lb mt">상태</label><label class="row"><input type="checkbox" checked>좋음</label><label class="row"><input type="checkbox" checked>보통</label><div class="row mt"><button class="b o s f">초기화</button><button class="b p s f">적용</button></div>`); $$("button",o.p).forEach(b=>b.onclick=o.close); }; }},
    {n:"표 머리글 필터", en:"Column filter", when:"엑셀처럼 표의 열마다 거르기", good:["엑셀 사용자에게 익숙"], bad:["어떤 열이 걸러졌는지 표시 필요"],
     demo(s){ const data=SITES.map((n,i)=>[n,["수질","대기"][i%2],(1+i*0.6).toFixed(1)]); const d=D(s,`<table class="tbl"><thead><tr><th>지점</th><th>구분 <select id="f" style="font-size:11px"><option>전체</option><option>수질</option><option>대기</option></select></th><th>값</th></tr></thead><tbody></tbody></table>`,"np");
       const run=()=>{ const f=$("#f",d).value; $("tbody",d).innerHTML=data.filter(r=>f==="전체"||r[1]===f).map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td><td class="n">${r[2]}</td></tr>`).join(""); }; $("#f",d).onchange=run; run(); }},
  ],
  rule:["조건 1~2종 → 칩","조건 많음 → 패널 + 적용된 조건을 칩으로 위에 표시","표 데이터 → 머리글 필터","'필터 모두 해제'와 결과 개수는 항상"],
  rel:["search","sort","multi"]
});

G.push({
  id:"sort", cat:"nav", title:"정렬: 표 머리글 클릭 · 정렬 드롭다운",
  q:"순서를 <b>바꾸는 방법</b>은?",
  tags:"sort 정렬 오름차순 내림차순 ordering",
  opts:[
    {n:"머리글 클릭", en:"Sortable header", when:"표 (열이 보이는 경우)", good:["열마다 바로 정렬","엑셀처럼 익숙"], bad:["정렬 가능하다는 표시(▲▼) 필요"],
     demo(s){ let data=SITES.map((n,i)=>[n,+(1+((i*37)%9)*0.4).toFixed(1)]), k=-1, asc=true; const d=D(s,`<table class="tbl"><thead><tr><th class="sort" data-k="0">지점 ↕</th><th class="sort" data-k="1">BOD ↕</th></tr></thead><tbody></tbody></table>`,"np");
       const draw=()=>{ $("tbody",d).innerHTML=data.map(r=>`<tr><td>${r[0]}</td><td class="n">${r[1]}</td></tr>`).join(""); $$("th",d).forEach(t=>t.textContent=t.textContent.replace(/[↕▲▼]/,+t.dataset.k===k?(asc?"▲":"▼"):"↕")); };
       $$("th",d).forEach(t=>t.onclick=()=>{ const kk=+t.dataset.k; asc=kk===k?!asc:true; k=kk; data.sort((a,b)=>(a[k]>b[k]?1:a[k]<b[k]?-1:0)*(asc?1:-1)); draw(); }); draw(); }},
    {n:"정렬 드롭다운", en:"Sort select", when:"카드·목록 (열이 없는 경우)", good:["이름이 분명 ('최신순')"], bad:["클릭 2번"],
     demo(s){ const data=SITES.map((n,i)=>({n,v:+(1+((i*37)%9)*0.4).toFixed(1),d:`03-${10+i}`})); const d=D(s,`<div class="row" style="justify-content:flex-end"><select class="in" style="width:auto;padding:5px 8px"><option value="d">최신순</option><option value="v">BOD 높은순</option><option value="n">이름순</option></select></div><div class="col mt" id="l"></div>`);
       const draw=()=>{ const k=$("select",d).value; const r=[...data].sort((a,b)=>k==="n"?a.n.localeCompare(b.n,"ko"):k==="v"?b.v-a.v:b.d.localeCompare(a.d)); $("#l",d).innerHTML=r.slice(0,5).map(x=>`<div class="crd row"><b class="f">${x.n}</b><span class="mut">${x.d}</span><span>${x.v}</span></div>`).join(""); };
       $("select",d).onchange=draw; draw(); }},
  ],
  rule:["표 → 머리글 클릭 (▲▼ 표시)","카드·목록 → 정렬 드롭다운","기본 정렬은 사용자가 가장 자주 원하는 것 (보통 최신순)","한글 이름 정렬은 localeCompare('ko')"],
  rel:["filter","listView"]
});

G.push({
  id:"linkBtn", cat:"nav", title:"링크 · 버튼",
  q:"누르는 글자를 <b>링크 모양</b>으로 할까, <b>버튼 모양</b>으로 할까?",
  tags:"link button 링크 버튼 a 태그 의미",
  opts:[
    {n:"링크", en:"Link", when:"다른 화면·문서로 <b>이동</b>", good:["문장 안에 자연스럽게","새 탭으로 열기 가능"], bad:["행동(삭제·저장)에 쓰면 헷갈림"],
     demo(s){ D(s,`<p style="margin:0;font-size:13.5px">측정 기준은 <a href="#" onclick="return false">공정시험기준 문서</a>를 따릅니다. 자세한 내용은 <a href="#" onclick="return false">매뉴얼 3장</a>을 보세요.</p>`); }},
    {n:"버튼", en:"Button", when:"무언가를 <b>실행</b> (저장·삭제·전송·열기)", good:["누를 수 있다는 게 분명","행동의 무게를 색으로 구분"], bad:["문장 안에 넣기 어색"],
     demo(s){ const d=D(s,`<div class="row"><button class="b p">저장</button><button class="b o">취소</button><button class="b d">삭제</button></div>`,"c"); $$("button",d).forEach(b=>b.onclick=()=>toast(s,b.textContent+" 실행")); }},
  ],
  rule:["<b>이동</b>하면 링크, <b>실행</b>하면 버튼","HTML에서도 이동은 &lt;a&gt;, 실행은 &lt;button&gt; (키보드·화면낭독기 호환)","링크는 밑줄 또는 확실한 색으로 구분"],
  rel:["btnLevel"]
});

G.push({
  id:"cmdk", cat:"nav", title:"메뉴 찾아가기 · 명령 팔레트 (Ctrl+K)",
  q:"기능이 많아졌을 때 <b>빨리 찾아 실행</b>하려면?",
  tags:"command palette 명령 단축키 ctrl+k spotlight 빠른실행",
  opts:[
    {n:"메뉴 찾아가기", en:"Menu", when:"처음 쓰는 사람, 기능이 적을 때", good:["무엇이 있는지 둘러볼 수 있음"], bad:["깊이 숨은 기능은 여러 번 클릭"],
     demo(s){ const d=D(s,`<div class="row"><button class="b o s" id="m">파일 ▾</button><button class="b o s">편집 ▾</button><button class="b o s">보기 ▾</button></div><div class="mut mt">파일 › 내보내기 › 엑셀로…</div>`);
       $("#m",d).onclick=e=>{ const old=$(".menu",s); if(old) return old.remove(); const m=document.createElement("div"); m.className="menu"; m.style.cssText="left:14px;top:44px"; m.innerHTML=["새로 만들기","열기","내보내기 ›","인쇄"].map(x=>`<button>${x}</button>`).join(""); s.appendChild(m); $$("button",m).forEach(b=>b.onclick=()=>{ if(b.textContent.includes("›")){ m.innerHTML=["엑셀로","CSV로","PDF로"].map(x=>`<button>${x}</button>`).join(""); $$("button",m).forEach(c=>c.onclick=()=>{m.remove();toast(s,c.textContent+" 내보내기");}); } else {m.remove();toast(s,b.textContent);} }); }; }},
    {n:"명령 팔레트", en:"Command palette", when:"기능이 많고 숙련자가 자주 쓸 때", good:["키보드만으로 아무 기능이나 2초"], bad:["있는지 모르면 못 씀 → 안내 필요"],
     demo(s){ const cmds=["엑셀로 내보내기","CSV로 내보내기","새 시료 추가","지도 열기","설정 열기","인쇄","다크 모드 전환"]; const d=D(s,`<button class="b o" id="o">🔍 명령 검색… <span class="mut">Ctrl+K</span></button><span class="mut">버튼을 누르거나 이 상자 안에서 Ctrl+K</span>`,"c");
       const open=()=>{ const o=overlay(s,"mdl",`<input class="in" placeholder="무엇을 할까요? (예: 엑셀)"><ul class="lst mt" style="max-height:120px;overflow:auto"></ul>`); o.p.style.cssText="position:absolute;top:14px;left:8%;width:84%;z-index:41"; const i=$("input",o.p), ul=$("ul",o.p);
         const run=()=>{ const q=i.value.replace(/\s/g,""); ul.innerHTML=cmds.filter(c=>c.replace(/\s/g,"").includes(q)).map((c,k)=>`<li style="cursor:pointer;padding:6px 8px;${k?"":"background:var(--accent-soft)"}">${c}</li>`).join("")||'<li class="mut">없음</li>'; $$("li",ul).forEach(li=>li.onclick=()=>{o.close();toast(s,li.textContent);}); };
         i.oninput=run; i.onkeydown=e=>{ if(e.key==="Enter"){ const f=$("li",ul); if(f&&!f.classList.contains("mut")){o.close();toast(s,f.textContent);} } if(e.key==="Escape") o.close(); }; run(); i.focus(); };
       $("#o",d).onclick=open; s.tabIndex=0; s.onkeydown=e=>{ if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){ e.preventDefault(); open(); } }; }},
  ],
  rule:["기본은 메뉴 (둘러보기)","기능 20개 이상 + 매일 쓰는 도구 → 명령 팔레트 추가","팔레트 결과에 단축키도 함께 보여 주면 자연스럽게 학습"],
  mine:"이 도감도 '/' 키를 누르면 검색창으로, ←/→ 키로 앞뒤 주제를 넘길 수 있습니다.",
  rel:["navBar","search"]
});

G.push({
  id:"header", cat:"nav", title:"머리글: 고정 · 스크롤하면 숨김 · 따라오지 않음",
  q:"화면을 내릴 때 <b>위쪽 막대(헤더)</b>를 어떻게 할까?",
  tags:"sticky header 고정 헤더 스크롤 hide on scroll",
  opts:[
    {n:"항상 고정", en:"Sticky", when:"헤더에 자주 쓰는 버튼·검색이 있을 때", good:["언제든 메뉴 접근"], bad:["작은 화면에서 공간 차지"],
     demo(s){ D(s,`<div class="mini-bar" style="position:sticky;top:0;background:#fff;z-index:2">고정 헤더 <button class="b p s" style="margin-left:auto">저장</button></div>${Array.from({length:14},(_,i)=>`<div style="padding:9px 12px;border-bottom:1px solid #eef0f3">내용 ${i+1}</div>`).join("")}`,"np"); }},
    {n:"내리면 숨고 올리면 나타남", en:"Hide on scroll", when:"읽기 위주 긴 화면 (휴대폰)", good:["읽을 때 넓게","필요하면 살짝 올려서 꺼냄"], bad:["움직임이 산만할 수 있음"],
     demo(s){ const d=D(s,`<div class="mini-bar hd" style="position:sticky;top:0;background:#fff;z-index:2;transition:transform .25s">숨는 헤더 <button class="b p s" style="margin-left:auto">저장</button></div>${Array.from({length:14},(_,i)=>`<div style="padding:9px 12px;border-bottom:1px solid #eef0f3">내용 ${i+1}</div>`).join("")}`,"np");
       let last=0; d.onscroll=()=>{ const y=d.scrollTop; $(".hd",d).style.transform=y>last&&y>40?"translateY(-100%)":"none"; last=y; }; }},
    {n:"따라오지 않음", en:"Static", when:"짧은 화면, 헤더를 다시 볼 일이 적을 때", good:["가장 단순"], bad:["긴 화면에선 메뉴로 돌아가기 번거로움"],
     demo(s){ D(s,`<div class="mini-bar">일반 헤더 <button class="b p s" style="margin-left:auto">저장</button></div>${Array.from({length:14},(_,i)=>`<div style="padding:9px 12px;border-bottom:1px solid #eef0f3">내용 ${i+1}</div>`).join("")}`,"np"); }},
  ],
  rule:["업무 도구 (버튼·검색 자주 씀) → 고정","긴 글 읽기, 휴대폰 → 내리면 숨김","표가 길면 → 표 머리글(열 이름)도 고정"],
  rel:["navBar","table"]
});
