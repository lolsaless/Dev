/* ===================== 행동·버튼 ===================== */
const listHTML = (n=8, extra=()=>"") => `<ul class="lst">${SITES.slice(0,n).map((x,i)=>`<li data-i="${i}"><span class="f">${x}<small>2026-03-${10+i}</small></span>${extra(x,i)}</li>`).join("")}</ul>`;

G.push({
  id:"fabPos", cat:"act", title:"주요 버튼 위치: 플로팅 · 하단 고정 · 상단 오른쪽",
  q:"화면에서 <b>가장 중요한 버튼 하나</b>를 어디에 둘까?",
  tags:"fab floating action button 하단고정 bottom cta 주요버튼 위치",
  opts:[
    {n:"플로팅 (FAB)", en:"Floating action button", when:"목록·지도를 보다가 가끔 하는 대표 행동", good:["공간 거의 안 씀"], bad:["내용 일부를 가림","아이콘만이면 뜻이 애매"],
     demo(s){ const d=D(s,`<div class="mini-app"><div class="mini-bar">시료 목록</div><div class="mini-body">${listHTML(8,()=>`<button class="ic">${ICON.more}</button>`)}</div><button class="b p" style="position:absolute;right:12px;bottom:12px;width:48px;height:48px;border-radius:16px;font-size:22px;box-shadow:0 4px 12px rgba(53,99,233,.4)">＋</button></div>`,"np"); $(".b.p",d).onclick=()=>toast(s,"새 시료 등록"); }},
    {n:"하단 고정", en:"Sticky bottom bar", when:"화면 목적 자체가 그 버튼 (제출·다음·결제)", good:["항상 같은 자리, 글자로 분명"], bad:["화면 높이를 계속 차지"],
     demo(s){ const d=D(s,`<div class="mini-app"><div class="mini-bar">시료 등록</div><div class="mini-body" style="padding:10px">${["지점","채수일","수온","pH","메모"].map(n=>`<label class="lb mt">${n}</label><input class="in">`).join("")}</div><div style="padding:8px 10px;border-top:1px solid #eef0f3"><button class="b p w">등록하기</button></div></div>`,"np"); $(".b.p",d).onclick=()=>toast(s,"등록됨"); }},
    {n:"상단 오른쪽", en:"Top-right action", when:"PC 화면, 제목 옆 '새로 만들기'", good:["PC에서 시선 흐름(왼→오)과 맞음"], bad:["휴대폰에선 엄지가 안 닿음"],
     demo(s){ const d=D(s,`<div class="mini-app"><div class="mini-bar"><span class="f">시료 목록</span><button class="b p s">＋ 새 시료</button></div><div class="mini-body">${listHTML(8)}</div></div>`,"np"); $(".b.p",d).onclick=()=>toast(s,"새 시료 등록"); }},
  ],
  rule:["폼·절차의 마지막 버튼 → 하단 고정 (휴대폰) / 폼 끝 (PC)","목록·지도 위 대표 행동 → 플로팅 (휴대폰)","PC 관리 화면 → 제목 줄 오른쪽","FAB를 쓰면 목록 끝에 여백을 둬서 마지막 항목을 가리지 않기"],
  rel:["btnLevel","navBar"]
});

G.push({
  id:"btnLevel", cat:"act", title:"버튼 위계: 모두 강조 · 주/보조/텍스트 구분",
  q:"버튼이 여러 개일 때 <b>무엇을 눈에 띄게</b> 할까?",
  tags:"button hierarchy primary secondary 강조 버튼 색 cta",
  opts:[
    {n:"모두 강조", en:"All primary", when:"(피하세요)", good:[], bad:["무엇을 눌러야 할지 모름","위험한 버튼도 같은 무게"],
     demo(s){ D(s,`<div class="col" style="width:80%"><b>보고서를 만들까요?</b><div class="row" style="flex-wrap:wrap"><button class="b p">미리보기</button><button class="b p">엑셀 저장</button><button class="b p">취소</button><button class="b p">초기화</button></div></div>`,"c"); }},
    {n:"주/보조/텍스트", en:"Primary/Secondary/Tertiary", when:"항상 (화면당 주 버튼 1개)", good:["다음 행동이 바로 보임","위험 행동은 따로 구분"], bad:[],
     demo(s){ const d=D(s,`<div class="col" style="width:80%"><b>보고서를 만들까요?</b><div class="row" style="flex-wrap:wrap"><button class="b t">초기화</button><span class="f"></span><button class="b o">미리보기</button><button class="b p">엑셀 저장</button></div></div>`,"c"); $$("button",d).forEach(b=>b.onclick=()=>toast(s,b.textContent)); }},
  ],
  rule:["화면(영역)당 주 버튼(색 채움) <b>1개</b>","나머지는 테두리(보조) 또는 글자(텍스트) 버튼","삭제처럼 위험한 건 빨강, 단 주 버튼 자리에 두지 않기","버튼 글자는 동사로 ('확인' 대신 '엑셀 저장')"],
  rel:["btnOrder","linkBtn","danger"]
});

G.push({
  id:"btnOrder", cat:"act", title:"대화상자 버튼 순서: [확인][취소] · [취소][확인]",
  q:"두 버튼을 <b>어떤 순서</b>로 놓을까?",
  tags:"button order 버튼 순서 확인 취소 windows mac",
  opts:[
    {n:"[확인] [취소]", en:"Windows style", when:"Windows 프로그램 관례", good:["Windows 사용자에게 익숙"], bad:["웹·휴대폰 관례와 반대"],
     demo(s){ const d=D(s,`<button class="b o">닫기 시도</button>`,"c"); $("button",d).onclick=()=>modal(s,"저장하지 않고 닫을까요?","변경 내용이 사라집니다.",[{t:"닫기",k:"d"},{t:"취소"}]); }},
    {n:"[취소] [확인]", en:"Web / macOS style", when:"웹·휴대폰 앱 (요즘 대부분)", good:["'다음으로 가는 버튼은 오른쪽' 흐름","주 버튼이 오른쪽 끝에 고정"], bad:[],
     demo(s){ const d=D(s,`<button class="b o">닫기 시도</button>`,"c"); $("button",d).onclick=()=>modal(s,"저장하지 않고 닫을까요?","변경 내용이 사라집니다.",[{t:"취소"},{t:"닫기",k:"d"}]); }},
  ],
  rule:["<b>한 프로그램 안에서는 한 가지로 통일</b>하는 게 순서보다 중요","웹 HTML 도구 → [취소] [실행] (오른쪽이 주 버튼)","버튼 글자를 '확인' 대신 '닫기', '삭제'처럼 구체적으로 쓰면 순서 혼동이 줄어듦"],
  rel:["btnLevel","notice"]
});

G.push({
  id:"danger", cat:"act", title:"위험한 행동 막기: 컨펌 · 이름 입력 · 길게 누르기 · 휴지통",
  q:"전체 삭제처럼 <b>큰 사고</b>가 날 수 있는 행동을 어떻게 막을까?",
  tags:"destructive 삭제 위험 confirm type to confirm 휴지통 trash undo",
  opts:[
    {n:"컨펌", en:"Confirm dialog", when:"일반적인 삭제", good:["간단"], bad:["습관적으로 '확인'"],
     demo(s){ const d=D(s,`<button class="b d">전체 삭제 (48건)</button>`,"c"); $("button",d).onclick=()=>modal(s,"48건을 모두 삭제할까요?","되돌릴 수 없습니다.",[{t:"취소"},{t:"삭제",k:"d",fn:()=>toast(s,"삭제됨")}]); }},
    {n:"이름 직접 입력", en:"Type to confirm", when:"매우 큰 피해 (데이터베이스·폴더 전체 삭제)", good:["확실히 멈춰 생각하게 함"], bad:["번거로움 → 정말 큰 일에만"],
     demo(s){ const d=D(s,`<div class="crd" style="border-color:var(--danger)"><b style="color:var(--danger)">2026 측정자료 전체 삭제</b><p class="mut" style="margin:6px 0">확인을 위해 <b>2026 측정자료</b>를 입력하세요.</p><input class="in"><button class="b d w mt" disabled>영구 삭제</button></div>`);
       $("input",d).oninput=e=>$("button",d).disabled=e.target.value!=="2026 측정자료"; $("button",d).onclick=()=>toast(s,"삭제됨"); }},
    {n:"길게 누르기", en:"Hold to confirm", when:"휴대폰, 실수로 스치면 안 되는 버튼", good:["실수 클릭 방지, 대화상자 없음"], bad:["모르는 사람이 많음 → 안내 필요"],
     demo(s){ const d=D(s,`<button class="b d" style="position:relative;overflow:hidden;width:180px"><span style="position:relative;z-index:1">꾹 눌러서 삭제</span><i style="position:absolute;left:0;top:0;bottom:0;width:0;background:rgba(0,0,0,.25)"></i></button><span class="mut">1.2초 동안 누르고 있기</span>`,"c");
       const b=$("button",d), bar=$("i",b); let t0, raf; const tick=()=>{ const p=Math.min(1,(performance.now()-t0)/1200); bar.style.width=p*100+"%"; if(p>=1){ stop(); toast(s,"삭제됨"); } else raf=requestAnimationFrame(tick); }; const stop=()=>{ cancelAnimationFrame(raf); bar.style.width=0; };
       b.onpointerdown=()=>{ t0=performance.now(); tick(); }; b.onpointerup=b.onpointerleave=stop; }},
    {n:"휴지통 (나중에 복구)", en:"Soft delete", when:"가능하면 항상 (가장 친절)", good:["실수해도 복구","확인창 불필요"], bad:["휴지통 비우기 기능 필요"],
     demo(s){ let items=SITES.slice(0,4), trash=[]; const d=D(s,""); const draw=()=>{ d.innerHTML=listHTML(0)+`<ul class="lst">${items.map((x,i)=>`<li><span class="f">${x}</span><button class="ic" data-i="${i}">${ICON.trash}</button></li>`).join("")}</ul><div style="padding:8px 10px"><button class="b o s" id="t">🗑 휴지통 (${trash.length})</button></div>`;
       $$("[data-i]",d).forEach(b=>b.onclick=()=>{ trash.push(items.splice(+b.dataset.i,1)[0]); draw(); });
       $("#t",d).onclick=()=>{ if(!trash.length) return toast(s,"휴지통이 비었어요"); items.push(trash.pop()); draw(); toast(s,"하나 복구됨"); }; }; d.classList.add("np"); draw(); }},
  ],
  rule:["되돌릴 수 있게 만드는 게 1순위 (휴지통·실행취소·백업)","못 되돌리면 컨펌 + 무엇이 몇 개 지워지는지 숫자로","피해가 아주 크면 이름 직접 입력","위험 버튼은 빨강 + 주 버튼과 떨어뜨려 배치"],
  mine:"이 프로젝트 원칙 '원본은 수정하지 않는다, 저장 전 백업'이 바로 휴지통 방식입니다.",
  rel:["notice","bulk","btnLevel"]
});

G.push({
  id:"rowAction", cat:"act", title:"항목별 행동: 버튼 노출 · ⋯ 메뉴 · 마우스 올리면 · 오른쪽 클릭",
  q:"목록의 각 줄에 <b>수정·삭제·복사</b> 버튼을 어떻게 둘까?",
  tags:"row action kebab menu 더보기 메뉴 hover context menu 우클릭",
  opts:[
    {n:"버튼 다 보이기", en:"Visible buttons", when:"행동 1~2개, 자주 씀", good:["바로 보이고 1번 클릭"], bad:["줄마다 버튼이라 복잡"],
     demo(s){ const d=D(s,listHTML(6,()=>`<button class="b o s">수정</button><button class="b o s">삭제</button>`),"np"); $$("button",d).forEach(b=>b.onclick=()=>toast(s,b.textContent)); }},
    {n:"⋯ 메뉴", en:"Overflow menu", when:"행동 3개 이상", good:["깔끔, 많이 넣을 수 있음"], bad:["숨어 있음, 클릭 2번"],
     demo(s){ const d=D(s,listHTML(6,()=>`<button class="ic">${ICON.more}</button>`),"np");
       $$(".ic",d).forEach(b=>b.onclick=e=>{ $$(".menu",s).forEach(m=>m.remove()); const r=b.getBoundingClientRect(), sr=s.getBoundingClientRect(); const m=document.createElement("div"); m.className="menu"; m.style.right="10px"; m.style.top=Math.min(r.bottom-sr.top,120)+"px"; m.innerHTML=["수정","복사","이동","삭제"].map(x=>`<button ${x==="삭제"?'style="color:var(--danger)"':""}>${x}</button>`).join(""); s.appendChild(m); $$("button",m).forEach(x=>x.onclick=()=>{m.remove();toast(s,x.textContent);}); e.stopPropagation(); }); s.onclick=()=>$$(".menu",s).forEach(m=>m.remove()); }},
    {n:"마우스 올리면 나타남", en:"Hover actions", when:"PC 전용, 깔끔함이 중요", good:["평소엔 깔끔"], bad:["휴대폰엔 마우스 없음","있는지 모름"],
     demo(s){ const d=D(s,listHTML(6,()=>`<span class="hv" style="opacity:0;transition:.15s"><button class="ic">${ICON.edit}</button><button class="ic">${ICON.trash}</button></span>`),"np");
       $$("li",d).forEach(li=>{ li.onmouseenter=()=>$(".hv",li).style.opacity=1; li.onmouseleave=()=>$(".hv",li).style.opacity=0; }); $$(".ic",d).forEach(b=>b.onclick=()=>toast(s,"실행")); }},
    {n:"오른쪽 클릭 메뉴", en:"Context menu", when:"PC 숙련자용 보조 수단", good:["파워 유저에게 빠름"], bad:["유일한 방법이면 아무도 모름"],
     demo(s){ const d=D(s,listHTML(6)+`<div class="mut" style="padding:8px 10px">줄 위에서 오른쪽 클릭</div>`,"np");
       $$("li",d).forEach(li=>li.oncontextmenu=e=>{ e.preventDefault(); $$(".menu",s).forEach(m=>m.remove()); const sr=s.getBoundingClientRect(); const m=document.createElement("div"); m.className="menu"; m.style.left=Math.min(e.clientX-sr.left,140)+"px"; m.style.top=Math.min(e.clientY-sr.top,110)+"px"; m.innerHTML=["수정","복사","삭제"].map(x=>`<button>${x}</button>`).join(""); s.appendChild(m); $$("button",m).forEach(x=>x.onclick=()=>{m.remove();toast(s,x.textContent);}); }); s.onclick=()=>$$(".menu",s).forEach(m=>m.remove()); }},
  ],
  rule:["행동 1~2개 → 보이게","3개 이상 → ⋯ 메뉴 (자주 쓰는 1개는 밖에)","마우스 올리기·오른쪽 클릭은 <b>보조</b>로만 (같은 기능을 다른 곳에도)","삭제는 메뉴 맨 아래, 빨간 글자"],
  rel:["bulk","danger","iconLabel"]
});

G.push({
  id:"bulk", cat:"act", title:"여러 건 처리: 하나씩 · 체크 후 한꺼번에",
  q:"여러 항목을 <b>한 번에</b> 지우거나 옮기게 하려면?",
  tags:"bulk action 일괄 처리 다중 선택 체크 전체선택",
  opts:[
    {n:"하나씩", en:"One by one", when:"가끔, 몇 개만", good:["단순"], bad:["50개면 50번"],
     demo(s){ let items=SITES.slice(); const d=D(s,"","np"); const draw=()=>{ d.innerHTML=`<ul class="lst">${items.map((x,i)=>`<li><span class="f">${x}</span><button class="ic" data-i="${i}">${ICON.trash}</button></li>`).join("")}</ul>`; $$("[data-i]",d).forEach(b=>b.onclick=()=>{items.splice(+b.dataset.i,1);draw();}); }; draw(); }},
    {n:"체크 후 한꺼번에", en:"Bulk select", when:"정리·분류 작업이 잦을 때", good:["많은 건을 한 번에","전체 선택 가능"], bad:["선택 상태 관리 필요"],
     demo(s){ let items=SITES.slice(); const d=D(s,"","np"); const draw=()=>{ d.innerHTML=`<div class="row" style="padding:6px 10px;background:#f6f7f9;position:sticky;top:0;z-index:2"><input type="checkbox" id="all"><span class="f mut" id="c">전체 선택</span><button class="b d s" id="del" style="display:none">삭제</button><button class="b o s" id="mv" style="display:none">이동</button></div><ul class="lst">${items.map((x,i)=>`<li><input type="checkbox" data-i="${i}"><span class="f">${x}</span></li>`).join("")}</ul>`;
       const cks=$$("[data-i]",d); const up=()=>{ const n=cks.filter(c=>c.checked).length; $("#c",d).textContent=n?`${n}개 선택됨`:"전체 선택"; $("#del",d).style.display=$("#mv",d).style.display=n?"":"none"; $("#all",d).checked=n===cks.length&&n>0; $("#all",d).indeterminate=n>0&&n<cks.length; };
       cks.forEach(c=>c.onchange=up); $("#all",d).onchange=e=>{ cks.forEach(c=>c.checked=e.target.checked); up(); };
       $("#del",d).onclick=()=>{ const bak=[...items]; const n=cks.filter(c=>c.checked).length; items=items.filter((_,i)=>!cks[i].checked); draw(); toast(s,`${n}개 삭제됨`,()=>{items=bak;draw();}); }; $("#mv",d).onclick=()=>toast(s,"이동할 폴더 선택…"); }; draw(); }},
  ],
  rule:["반복 정리 작업이 있는 목록 → 체크박스 + 일괄 행동 막대","선택 개수와 '전체 선택(일부 선택 표시)'을 보여주기","일괄 삭제는 실행취소 또는 컨펌(개수 표시)"],
  rel:["danger","rowAction","multi"]
});

G.push({
  id:"reorder", cat:"act", title:"순서 바꾸기: 끌어다 놓기 · 위/아래 버튼",
  q:"목록의 <b>순서</b>를 사용자가 바꾸게 하려면?",
  tags:"drag and drop reorder 순서 변경 정렬 끌기",
  opts:[
    {n:"끌어다 놓기", en:"Drag & drop", when:"PC, 순서를 많이 바꿀 때", good:["직관적, 빠름"], bad:["키보드·휴대폰 사용자는 어려움","정밀 조작 필요"],
     demo(s){ let items=SITES.slice(0,6), from=null; const d=D(s,"","np"); const draw=()=>{ d.innerHTML=`<ul class="lst">${items.map((x,i)=>`<li draggable="true" data-i="${i}" style="cursor:grab"><span style="color:var(--gray)">⠿</span><span class="f">${i+1}. ${x}</span></li>`).join("")}</ul>`;
       $$("li",d).forEach(li=>{ li.ondragstart=()=>{from=+li.dataset.i;li.style.opacity=.4;}; li.ondragend=()=>li.style.opacity=1; li.ondragover=e=>{e.preventDefault();li.style.borderTop="2px solid var(--accent)";}; li.ondragleave=()=>li.style.borderTop=""; li.ondrop=e=>{ e.preventDefault(); const to=+li.dataset.i; const [m]=items.splice(from,1); items.splice(to,0,m); draw(); }; }); }; draw(); }},
    {n:"위/아래 버튼", en:"Move buttons", when:"가끔 바꿈, 접근성 중요", good:["누구나 정확히","키보드 OK"], bad:["멀리 옮기려면 여러 번"],
     demo(s){ let items=SITES.slice(0,6); const d=D(s,"","np"); const draw=()=>{ d.innerHTML=`<ul class="lst">${items.map((x,i)=>`<li><span class="f">${i+1}. ${x}</span><button class="b s" data-u="${i}" ${i?"":"disabled"}>▲</button><button class="b s" data-d="${i}" ${i<items.length-1?"":"disabled"}>▼</button></li>`).join("")}</ul>`;
       $$("[data-u]",d).forEach(b=>b.onclick=()=>{const i=+b.dataset.u;[items[i-1],items[i]]=[items[i],items[i-1]];draw();}); $$("[data-d]",d).forEach(b=>b.onclick=()=>{const i=+b.dataset.d;[items[i+1],items[i]]=[items[i],items[i+1]];draw();}); }; draw(); }},
  ],
  rule:["PC 주 사용 → 끌어다 놓기 + 손잡이(⠿) 표시","접근성·정확성 → 버튼 병행","순서 번호를 보여주면 결과 확인이 쉬움"],
  rel:["edit","file"]
});

G.push({
  id:"disabledBtn", cat:"act", title:"못 누르는 버튼: 회색 비활성 · 누르면 이유 안내",
  q:"조건이 안 맞아 실행할 수 없을 때 버튼을 <b>어떻게</b> 둘까?",
  tags:"disabled button 비활성 회색 조건 안내",
  opts:[
    {n:"회색 비활성", en:"Disabled", when:"이유가 바로 옆에 보일 때 (예: 동의 체크)", good:["못 누른다는 게 분명"], bad:["'왜' 안 되는지 모름","흐려서 글자가 잘 안 보임"],
     demo(s){ D(s,`<label class="lb">채수일</label><input class="in"><label class="lb mt">수온</label><input class="in"><button class="b p w mt" disabled>등록</button><div class="mut mt">왜 안 눌리지…?</div>`); }},
    {n:"누르면 이유 안내", en:"Enabled + explain", when:"조건이 여러 개이거나 화면 밖에 있을 때", good:["무엇을 해야 하는지 알려줌"], bad:[],
     demo(s){ const d=D(s,`<label class="lb">채수일</label><input class="in" id="a"><label class="lb mt">수온</label><input class="in" id="b"><button class="b p w mt">등록</button><div class="hp" id="o"></div>`);
       $("button",d).onclick=()=>{ const m=[]; if(!$("#a",d).value) m.push("채수일"); if(!$("#b",d).value) m.push("수온"); $("#o",d).className="hp"+(m.length?" bad":""); $("#o",d).textContent=m.length?`⚠ ${m.join(", ")}을(를) 입력하세요`:""; if(!m.length) toast(s,"등록됨"); else $("#"+(m[0]==="채수일"?"a":"b"),d).focus(); }; }},
  ],
  rule:["이유가 바로 옆에 보임 → 비활성 OK","이유가 안 보임 → 눌러지게 두고 누르면 무엇이 부족한지 알려주기 + 그 칸으로 이동","비활성 버튼엔 마우스 올리면 이유 툴팁이라도"],
  rel:["validate","help"]
});

G.push({
  id:"iconLabel", cat:"act", title:"버튼 모양: 아이콘만 · 아이콘+글자 · 글자만",
  q:"버튼에 <b>그림을 쓸까, 글자를 쓸까?</b>",
  tags:"icon button label 아이콘 버튼 글자 라벨",
  opts:[
    {n:"아이콘만", en:"Icon only", when:"누구나 아는 아이콘 (닫기 ✕, 검색, 휴지통)", good:["공간 절약"], bad:["뜻이 애매한 아이콘이 많음","툴팁 필수"],
     demo(s){ const d=D(s,`<div class="row">${["copy","dl","share","edit","gear","chart"].map(k=>`<button class="ic">${ICON[k]}</button>`).join("")}</div><span class="mut">각각 무슨 기능일까요?</span>`,"c"); $$("button",d).forEach(b=>b.onclick=()=>toast(s,"?")); }},
    {n:"아이콘 + 글자", en:"Icon + label", when:"자주 쓰는 주요 기능 (기본 추천)", good:["빠르게 알아봄 + 뜻이 확실"], bad:["공간 조금 더"],
     demo(s){ D(s,`<div class="row" style="flex-wrap:wrap;justify-content:center">${[["copy","복사"],["dl","엑셀 저장"],["share","공유"],["edit","수정"],["gear","설정"],["chart","통계"]].map(k=>`<button class="b o s row" style="gap:4px">${ICON[k[0]]}${k[1]}</button>`).join("")}</div>`,"c"); }},
    {n:"글자만", en:"Text only", when:"행동이 구체적일 때 ('엑셀로 저장')", good:["가장 분명"], bad:["훑어보기엔 느림"],
     demo(s){ D(s,`<div class="row" style="flex-wrap:wrap;justify-content:center">${["복사","엑셀 저장","공유","수정","설정","통계"].map(k=>`<button class="b o s">${k}</button>`).join("")}</div>`,"c"); }},
  ],
  rule:["기본 → 아이콘 + 글자","공간이 좁고 누구나 아는 아이콘 → 아이콘만 + 툴팁","아이콘 뜻 시험: 동료에게 글자 없이 보여주고 맞히는지","이모지는 PC마다 모양이 달라 버튼 아이콘으로는 비추천 (SVG 권장)"],
  rel:["help","rowAction"]
});
