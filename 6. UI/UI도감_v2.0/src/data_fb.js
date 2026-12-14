/* ===================== 피드백·알림 ===================== */
G.push({
  id:"notice", cat:"fb", title:"알럿 · 컨펌 · 토스트 · 스낵바",
  q:"결과를 알리거나 확인을 받을 때, <b>얼마나 강하게</b> 사용자를 멈춰 세울까?",
  tags:"알림 경고 삭제 확인 dialog snackbar undo 실행취소",
  opts:[
    {n:"알럿", en:"Alert", when:"꼭 읽어야 하는 오류·경고", good:["확실히 읽힘"], bad:["자주 뜨면 습관적으로 닫음","작업 흐름을 끊음"],
     demo(s){ const d=D(s,`<button class="b p">파일 올리기</button><span class="mut">잘못된 형식 파일을 올린 상황</span>`,"c");
       $("button",d).onclick=()=>modal(s,"올릴 수 없는 파일","xlsx 파일만 올릴 수 있습니다. (선택한 파일: 사진.jpg)",[{t:"확인",k:"p"}]); }},
    {n:"컨펌", en:"Confirm", when:"되돌릴 수 없는 행동 직전", good:["실수를 막음","결과를 미리 설명"], bad:["남발하면 생각 없이 '확인'"],
     demo(s){ const d=D(s,`<ul class="lst"></ul>`,"np"); let items=SITES.slice(0,4);
       const draw=()=>{ $("ul",d).innerHTML=items.map(n=>`<li><span class="f">${n}</span><button class="ic" data-n="${n}">${ICON.trash}</button></li>`).join("")||`<li class="mut">모두 삭제됨</li>`;
         $$("button",d).forEach(b=>b.onclick=()=>modal(s,`'${b.dataset.n}'을 삭제할까요?`,"삭제하면 되돌릴 수 없습니다.",[{t:"취소"},{t:"삭제",k:"d",fn:()=>{items=items.filter(x=>x!==b.dataset.n);draw();}}])); };
       draw(); }},
    {n:"토스트", en:"Toast", when:"가벼운 성공 소식", good:["흐름을 안 끊음","저절로 사라짐"], bad:["놓치기 쉬움 → 중요한 정보엔 부적합"],
     demo(s){ const d=D(s,`<button class="b p">저장</button><span class="mut">눌러 보세요. 2초 뒤 사라집니다.</span>`,"c");
       $("button",d).onclick=()=>toast(s,"✓ 저장되었습니다"); }},
    {n:"스낵바 + 실행취소", en:"Snackbar / Undo", when:"되돌릴 수 있는 삭제·이동", good:["확인창 없이 빠름","실수해도 복구"], bad:["실제로 되돌리는 기능을 만들어야 함"],
     demo(s){ const d=D(s,`<ul class="lst"></ul>`,"np"); let items=SITES.slice(0,4);
       const draw=()=>{ $("ul",d).innerHTML=items.map(n=>`<li><span class="f">${n}</span><button class="ic" data-n="${n}">${ICON.trash}</button></li>`).join("")||`<li class="mut">모두 삭제됨</li>`;
         $$("button",d).forEach(b=>b.onclick=()=>{ const n=b.dataset.n, i=items.indexOf(n), bak=[...items]; items.splice(i,1); draw(); toast(s,`'${n}' 삭제됨`,()=>{items=bak;draw();}); }); };
       draw(); }},
  ],
  rule:["되돌릴 수 <b>없다</b> → 컨펌","되돌릴 수 <b>있다</b> → 바로 실행 + 스낵바(실행취소)","단순 성공 → 토스트","읽지 않으면 큰일 나는 오류 → 알럿 (또는 화면 안 인라인 메시지)"],
  trap:"모든 저장·삭제에 알럿/컨펌을 띄우는 것. 사용자가 읽지 않고 '확인'을 누르는 습관이 생겨, 정말 중요한 경고도 무시하게 됩니다.",
  mine:"원본 파일 덮어쓰기·전체 삭제 → 컨펌, 목록에서 한 줄 지우기 → 실행취소 스낵바, 엑셀 저장 완료 → 토스트.",
  rel:["overlay","danger","saveMode"]
});

G.push({
  id:"overlay", cat:"fb", title:"모달 · 바텀시트 · 사이드 패널 · 인라인 펼침",
  q:"추가 내용(상세 정보, 편집 폼)을 <b>어디에 띄울까?</b>",
  tags:"팝업 dialog drawer sheet 상세보기 편집창 레이어",
  opts:[
    {n:"모달", en:"Modal dialog", when:"짧고, 지금 꼭 끝내야 하는 일", good:["집중시킴"], bad:["뒤 화면을 볼 수 없음","내용이 길면 답답"],
     demo(s){ const d=D(s,`<button class="b p">지점 정보 편집</button>`,"c");
       $("button",d).onclick=()=>modal(s,"지점 정보 편집",`<input class="in" value="한탄강 1지점">`,[{t:"취소"},{t:"저장",k:"p",fn:()=>toast(s,"저장됨")}]); }},
    {n:"바텀시트", en:"Bottom sheet", when:"휴대폰에서 고르기·간단한 옵션", good:["엄지가 닿기 쉬움","뒤 화면 일부 보임"], bad:["PC 넓은 화면에선 어색"],
     demo(s){ const d=D(s,`<button class="b p">공유하기</button>`,"c");
       $("button",d).onclick=()=>{ const o=overlay(s,"sht",`<div class="grip"></div><b>공유 방법</b><div class="col mt"><button class="b o w">링크 복사</button><button class="b o w">엑셀로 저장</button><button class="b o w">인쇄</button></div>`); $$("button",o.p).forEach(b=>b.onclick=()=>{o.close();toast(s,b.textContent+" 선택");}); }; }},
    {n:"사이드 패널", en:"Side panel / Drawer", when:"목록을 보면서 상세를 함께 볼 때 (PC)", good:["목록 맥락 유지","긴 내용 가능"], bad:["좁은 화면에선 거의 전체를 덮음"],
     demo(s){ const d=D(s,`<ul class="lst">${SITES.slice(0,5).map(n=>`<li style="cursor:pointer"><span class="f">${n}</span>›</li>`).join("")}</ul>`,"np");
       $$("li",d).forEach(li=>li.onclick=()=>{ const o=overlay(s,"side",`<b>${li.textContent.replace("›","")}</b><p class="mut">BOD 1.8 mg/L<br>pH 7.4<br>최근 채수 2026-03-17</p><button class="b w">닫기</button>`); $("button",o.p).onclick=o.close; }); }},
    {n:"인라인 펼침", en:"Inline expand", when:"짧은 상세를 그 자리에서", good:["화면 전환 없음","여러 개 동시에 볼 수 있음"], bad:["내용이 길면 목록이 밀려 위치를 잃음"],
     demo(s){ const d=D(s,`<ul class="lst">${SITES.slice(0,5).map(n=>`<li style="cursor:pointer;flex-wrap:wrap"><span class="f">${n}</span>⌄<div class="mut" style="width:100%;display:none">BOD 1.8 · pH 7.4 · 2026-03-17</div></li>`).join("")}</ul>`,"np");
       $$("li",d).forEach(li=>li.onclick=()=>{ const x=$("div",li); x.style.display=x.style.display==="none"?"block":"none"; }); }},
  ],
  rule:["사용자가 <b>꼭 지금</b> 답해야 함 → 모달","휴대폰에서 고르기 → 바텀시트","PC에서 목록 + 상세 → 사이드 패널","2~3줄 짜리 상세 → 인라인 펼침","길고 독립적인 내용 → 아예 <b>새 화면(페이지)</b>"],
  trap:"모달 위에 또 모달 띄우기. 닫기 버튼(✕)·Esc·바깥 클릭 중 하나도 안 되는 모달.",
  rel:["notice","accordion","listView"]
});

G.push({
  id:"loading", cat:"fb", title:"스피너 · 스켈레톤 · 진행바",
  q:"기다리는 동안 <b>무엇을 보여 줄까?</b>",
  tags:"로딩 대기 loading progress 처리중 skeleton",
  opts:[
    {n:"스피너", en:"Spinner", when:"1~3초, 끝을 모르는 짧은 대기", good:["간단","공간 적음"], bad:["오래 돌면 '멈췄나?' 불안"],
     demo(s){ const d=D(s,`<button class="b p">불러오기</button><div id="o"></div>`,"c");
       $("button",d).onclick=()=>{ $("#o",d).innerHTML=`<span class="spin"></span>`; setTimeout(()=>$("#o",d).innerHTML=`<span class="tag ok">완료</span>`,1800); }; }},
    {n:"스켈레톤", en:"Skeleton screen", when:"화면 모양을 아는 목록·카드 로딩", good:["더 빨라 보임","레이아웃이 안 튐"], bad:["실제 모양과 다르면 오히려 어색"],
     demo(s){ const d=D(s,`<button class="b p s">불러오기</button><div id="o" class="mt"></div>`);
       const sk=`<div class="row" style="margin:10px 0"><div class="skl" style="width:36px;height:36px;border-radius:50%"></div><div style="flex:1"><div class="skl" style="height:10px;width:70%"></div><div class="skl" style="height:10px;width:40%;margin-top:6px"></div></div></div>`;
       $("button",d).onclick=()=>{ $("#o",d).innerHTML=sk.repeat(3); setTimeout(()=>$("#o",d).innerHTML=SITES.slice(0,3).map(n=>`<div class="row" style="margin:10px 0"><div style="width:36px;height:36px;border-radius:50%;background:var(--accent-soft);display:grid;place-items:center">💧</div><div><b>${n}</b><div class="mut">BOD 1.8 mg/L</div></div></div>`).join(""),1800); }; }},
    {n:"진행바 (+숫자)", en:"Progress bar", when:"3초 넘는, 양을 아는 작업 (파일 변환 등)", good:["남은 양을 알려 안심"], bad:["양을 모르면 거짓 진행이 됨"],
     demo(s){ const d=D(s,`<button class="b p">40개 파일 변환</button><div class="pb"><i></i></div><span class="mut" id="t">대기</span>`,"c");
       $("button",d).onclick=e=>{ e.target.disabled=true; let n=0; const tm=setInterval(()=>{ n++; $("i",d).style.width=(n/40*100)+"%"; $("#t",d).textContent=`${n} / 40 처리 · 약 ${Math.ceil((40-n)/10)}초 남음`; if(n>=40){clearInterval(tm);$("#t",d).textContent="✓ 40개 완료";e.target.disabled=false;} },70); }; }},
  ],
  rule:["1초 미만 → 아무것도 안 보여도 됨","1~3초 → 스피너","화면 모양을 앎 → 스켈레톤","3초 이상 + 양을 앎 → 진행바 + '12/40' 숫자 + 남은 시간","10초 이상 → 진행바 + <b>취소 버튼</b>"],
  trap:"오래 걸리는 일괄 처리에 스피너만 돌리는 것. 사용자는 멈춘 줄 알고 창을 닫습니다.",
  mine:"Python 일괄 변환·HTML 파일 정리 도구는 '처리 12/40건 · 실패 1건' 진행바가 기본.",
  rel:["progress","optimistic"]
});

G.push({
  id:"status", cat:"fb", title:"페이지 배너 · 인라인 메시지 · 배지",
  q:"상태나 주의사항을 <b>얼마나 넓은 범위</b>로 알릴까?",
  tags:"공지 경고 메시지 알림 badge banner 숫자",
  opts:[
    {n:"페이지 배너", en:"Banner", when:"화면 전체에 해당하는 공지·경고", good:["눈에 잘 띔","닫을 수 있음"], bad:["자주 쓰면 '배너 무시' 현상"],
     demo(s){ const d=D(s,`<div id="bn" class="row" style="background:var(--warn-soft);padding:9px 10px;border-radius:8px;font-size:13px">${ICON.warn}<span class="f">3월 측정 자료 마감: 3/31 (D-5)</span><button class="ic" id="x">✕</button></div><div class="mut mt">아래 본문…</div><div class="skl mt" style="height:60px;animation:none"></div>`);
       $("#x",d).onclick=()=>$("#bn",d).remove(); }},
    {n:"인라인 메시지", en:"Inline message", when:"특정 칸·영역에만 해당하는 내용", good:["문제 위치가 분명"], bad:["화면 밖이면 못 봄"],
     demo(s){ D(s,`<label class="lb">채수일</label><input class="in bad" value="2026/3/17"><div class="hp bad">⚠ 2026-03-17 형식으로 입력하세요</div><label class="lb mt">수온 (℃)</label><input class="in good" value="13.2"><div class="hp" style="color:var(--ok)">✓ 확인</div>`); }},
    {n:"배지", en:"Badge", when:"새 항목 수·미처리 건수", good:["작은 공간에 개수 표시"], bad:["숫자가 계속 쌓이면 무감각"],
     demo(s){ const d=D(s,`<div class="row" style="gap:22px"><button class="b o" style="position:relative">📥 결재<span class="bdg" style="position:absolute;top:-7px;right:-7px">3</span></button><button class="b o" style="position:relative">🔔<span class="dot" style="position:absolute;top:4px;right:5px;background:var(--danger)"></span></button></div><span class="mut">숫자 배지 · 점 배지(개수 몰라도 됨)</span>`,"c");
       $("button",d).onclick=e=>{ const b=$(".bdg",d); if(b) b.remove(); toast(s,"결재함 열림 · 배지 사라짐"); }; }},
  ],
  rule:["화면 전체 관련 → 배너 (닫기 가능)","특정 칸 관련 → 인라인 메시지 (그 칸 바로 아래)","개수 → 배지, 있음/없음만 → 점","급한 정도: 빨강=오류, 노랑=주의, 파랑=안내, 초록=성공"],
  rel:["notice","colorOnly","errorMsg"]
});

G.push({
  id:"empty", cat:"fb", title:"빈 화면: 그냥 비우기 · 안내 + 행동",
  q:"아직 데이터가 없을 때(첫 사용, 검색 결과 0건) <b>무엇을 보여 줄까?</b>",
  tags:"empty state 첫화면 결과없음 0건",
  opts:[
    {n:"그냥 비움", en:"Blank", when:"(거의 없음)", good:["만들기 쉬움"], bad:["고장 난 건지, 데이터가 없는 건지 모름"],
     demo(s){ D(s,`<div class="mini-app"><div class="mini-bar">시료 목록</div><div class="mini-body"></div></div>`,"np"); }},
    {n:"안내 + 행동 버튼", en:"Empty state", when:"첫 사용, 결과 0건, 필터로 다 숨겨짐", good:["다음에 뭘 할지 알려줌","첫인상이 좋음"], bad:["상황별 문구를 따로 써야 함"],
     demo(s){ const d=D(s,`<div class="mini-app"><div class="mini-bar">시료 목록</div><div class="mini-body"><div class="d c"><div style="font-size:34px">🧪</div><b>아직 등록한 시료가 없어요</b><span class="mut">엑셀 파일을 불러오거나 직접 추가하세요.</span><div class="row"><button class="b p s">엑셀 불러오기</button><button class="b o s">직접 추가</button></div></div></div></div>`,"np");
       $$("button",d).forEach(b=>b.onclick=()=>toast(s,b.textContent)); }},
    {n:"검색 결과 0건", en:"No results", when:"검색·필터 결과가 없을 때", good:["검색어 확인·필터 해제를 바로 제안"], bad:[],
     demo(s){ const d=D(s,`<input class="in" value="한탄깡"><div class="d c" style="top:50px"><b>'한탄깡' 결과 0건</b><span class="mut">혹시 <a href="#" id="sg">한탄강</a>을 찾으세요?<br>필터 2개가 켜져 있어요.</span><button class="b o s" id="cl">필터 모두 해제</button></div>`);
       $("#sg",d).onclick=e=>{e.preventDefault();$("input",d).value="한탄강";toast(s,"한탄강 8건");}; $("#cl",d).onclick=()=>toast(s,"필터 해제됨"); }},
  ],
  rule:["빈 화면에는 항상 ① 왜 비었는지 ② 다음 행동 버튼","검색 0건 → 오타 제안·필터 해제 버튼","오류로 못 불러온 것과 진짜 0건을 <b>다르게</b> 표시"],
  rel:["status","search"]
});

G.push({
  id:"help", cat:"fb", title:"툴팁 · 팝오버 · 상시 도움말",
  q:"용어나 기능 설명을 <b>숨겨 둘까, 늘 보여 줄까?</b>",
  tags:"tooltip popover 설명 도움말 물음표 hint",
  opts:[
    {n:"툴팁", en:"Tooltip", when:"아이콘 버튼의 이름 한두 단어", good:["화면이 깔끔"], bad:["휴대폰엔 마우스 올리기가 없음","긴 설명 불가"],
     demo(s){ const d=D(s,`<div class="row" style="gap:6px">${["copy","dl","share","trash"].map((k,i)=>`<button class="ic" data-t="${["복사","내려받기","공유","삭제"][i]}">${ICON[k]}</button>`).join("")}</div><span class="mut">아이콘 위에 마우스를 올려 보세요</span>`,"c");
       $$("[data-t]",d).forEach(b=>{ b.onmouseenter=b.onfocus=()=>{ const t=document.createElement("div"); t.className="tip"; t.textContent=b.dataset.t; const r=b.getBoundingClientRect(), sr=s.getBoundingClientRect(); t.style.left=(r.left-sr.left)+"px"; t.style.top=(r.top-sr.top-28)+"px"; s.appendChild(t); b._t=t; }; b.onmouseleave=b.onblur=()=>b._t&&b._t.remove(); }); }},
    {n:"팝오버", en:"Popover", when:"용어 풀이·짧은 도움말 (클릭해서 열기)", good:["휴대폰에서도 됨","몇 줄 설명 가능"], bad:["사람들이 ⓘ를 잘 안 누름"],
     demo(s){ const d=D(s,`<div class="row"><b>BOD</b><button class="ic" id="i">${ICON.info}</button></div><div class="mut">ⓘ를 눌러 보세요</div>`);
       $("#i",d).onclick=e=>{ e.stopPropagation(); const old=$(".pop",s); if(old) return old.remove(); const p=document.createElement("div"); p.className="pop"; p.style.left="14px"; p.style.top="50px"; p.innerHTML=`<b>BOD (생물화학적 산소요구량)</b><br>미생물이 물속 유기물을 분해할 때 쓰는 산소량. 높을수록 오염. <button class="b s mt">닫기</button>`; s.appendChild(p); $("button",p).onclick=()=>p.remove(); }; }},
    {n:"상시 도움말", en:"Helper text", when:"틀리기 쉬운 입력 형식·단위", good:["누구나 바로 봄","실수 예방"], bad:["많으면 화면이 복잡"],
     demo(s){ D(s,`<label class="lb">BOD (mg/L)</label><input class="in" placeholder="1.8"><div class="hp">미생물이 쓰는 산소량. 소수점 1자리까지</div><label class="lb mt">채수일</label><input class="in" placeholder="2026-03-17"><div class="hp">연-월-일</div>`); }},
  ],
  rule:["모르면 <b>실수하는</b> 정보 → 상시 도움말","아이콘 버튼 이름 → 툴팁 (+ 가능하면 글자 라벨)","궁금한 사람만 볼 설명 → 팝오버","중요한 설명을 툴팁에만 넣지 않기 (휴대폰·키보드 사용자가 못 봄)"],
  rel:["label","iconLabel"]
});

G.push({
  id:"optimistic", cat:"fb", title:"낙관적 반영 · 저장 확인 후 반영",
  q:"버튼을 누르면 <b>결과를 바로 보여 줄까, 서버(저장) 완료를 기다릴까?</b>",
  tags:"optimistic ui 좋아요 즉시 반영 서버 응답",
  opts:[
    {n:"낙관적 반영", en:"Optimistic UI", when:"거의 실패하지 않는 가벼운 행동 (좋아요, 체크)", good:["즉각적, 빠르게 느껴짐"], bad:["실패 시 되돌리고 알려야 함"],
     demo(s){ const d=D(s,`<button class="b o" id="l">♡ 확인함</button><label class="row mut"><input type="checkbox" id="f"> 다음 저장 실패시키기</label>`,"c"); let on=false;
       $("#l",d).onclick=e=>{ on=!on; e.target.textContent=(on?"♥":"♡")+" 확인함"; const fail=$("#f",d).checked; setTimeout(()=>{ if(fail){ on=!on; e.target.textContent=(on?"♥":"♡")+" 확인함"; toast(s,"저장 실패 — 원래대로 돌렸어요"); } },900); }; }},
    {n:"저장 후 반영", en:"Pessimistic", when:"돈·결재·제출처럼 실패하면 곤란한 행동", good:["화면과 실제가 항상 일치"], bad:["느리게 느껴짐"],
     demo(s){ const d=D(s,`<button class="b p" id="l">결재 올리기</button><span class="mut" id="t"></span>`,"c");
       $("#l",d).onclick=e=>{ e.target.disabled=true; e.target.innerHTML=`<span class="spin" style="width:14px;height:14px;border-width:2px;vertical-align:-2px"></span> 전송 중…`; setTimeout(()=>{ e.target.textContent="✓ 결재 올림"; $("#t",d).textContent="서버 저장 확인 후 표시"; },1200); }; }},
  ],
  rule:["실패 확률 낮고 가벼움 → 낙관적","실패하면 큰일·되돌리기 어려움 → 저장 후 반영","저장 후 반영할 땐 버튼을 잠그고(중복 클릭 방지) '전송 중' 표시"],
  trap:"저장 후 반영인데 버튼을 안 잠가서 사용자가 여러 번 눌러 중복 제출.",
  rel:["loading","saveMode"]
});

G.push({
  id:"saveMode", cat:"fb", title:"자동 저장 · 저장 버튼",
  q:"입력한 내용을 <b>언제</b> 저장할까?",
  tags:"autosave 저장 설정 즉시적용 draft",
  opts:[
    {n:"자동 저장", en:"Autosave", when:"메모·문서·설정처럼 계속 고치는 내용", good:["잃어버릴 걱정 없음"], bad:["'저장됐나?' 불안 → 상태 표시 필수","실수도 바로 저장됨"],
     demo(s){ const d=D(s,`<textarea class="in" style="height:110px">현장 메모: </textarea><div class="mut mt" id="st">모든 변경 저장됨</div>`); let tm;
       $("textarea",d).oninput=()=>{ $("#st",d).textContent="입력 중…"; clearTimeout(tm); tm=setTimeout(()=>{ const t=new Date(); $("#st",d).textContent=`✓ 저장됨 ${t.getHours()}:${String(t.getMinutes()).padStart(2,"0")}`; },700); }; }},
    {n:"저장 버튼", en:"Explicit save", when:"여러 칸을 다 채운 뒤 한꺼번에 확정하는 폼", good:["확정 시점이 분명","취소 가능"], bad:["저장 안 하고 나가면 날아감 → 경고 필요"],
     demo(s){ const d=D(s,`<label class="lb">지점명</label><input class="in" value="한탄강 1지점"><label class="lb mt">담당자</label><input class="in" value="홍길동"><div class="row mt"><span class="mut f" id="st"></span><button class="b o s" id="c">취소</button><button class="b p s" id="sv" disabled>저장</button></div>`);
       $$("input",d).forEach(i=>i.oninput=()=>{ $("#sv",d).disabled=false; $("#st",d).textContent="● 저장 안 된 변경"; });
       $("#sv",d).onclick=e=>{ e.target.disabled=true; $("#st",d).textContent=""; toast(s,"저장됨"); }; $("#c",d).onclick=()=>{ $("#sv",d).disabled=true; $("#st",d).textContent=""; }; }},
    {n:"즉시 적용 스위치", en:"Instant toggle", when:"켜고 끄는 설정 하나", good:["가장 빠름"], bad:["되돌리기 어려운 설정엔 부적합"],
     demo(s){ const d=D(s,`${["다크 모드","소리 알림","자동 백업"].map(n=>`<div class="row" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid #eef0f3"><span>${n}</span><button class="tg"></button></div>`).join("")}`);
       $$(".tg",d).forEach(t=>t.onclick=()=>{ t.classList.toggle("on"); toast(s,"바로 적용됨"); }); }},
  ],
  rule:["계속 고치는 글·메모 → 자동 저장 + '저장됨 3:42' 표시","여러 칸을 묶어 확정 → 저장 버튼 + 저장 안 된 변경 표시 + 나갈 때 경고","스위치 하나 → 즉시 적용 (저장 버튼 함께 두지 않기)"],
  trap:"스위치(토글)를 쓰면서 아래에 저장 버튼도 두는 것. 사용자는 스위치만 바꾸고 나갑니다.",
  rel:["checkToggle","optimistic"]
});

G.push({
  id:"errorMsg", cat:"fb", title:"오류 메시지: 기계 말 · 사람 말",
  q:"문제가 생겼을 때 <b>어떤 말로</b> 알릴까?",
  tags:"에러 오류 문구 ux writing 실패",
  opts:[
    {n:"기계 말", en:"Technical", when:"(개발자용 로그에만)", good:["개발자가 원인 찾기 쉬움"], bad:["사용자는 뭘 해야 할지 모름"],
     demo(s){ D(s,`<div class="crd" style="border-color:var(--danger)"><b style="color:var(--danger)">Error</b><div style="font-family:monospace;font-size:12px;margin-top:6px">UnicodeDecodeError: 'cp949' codec can't decode byte 0xed in position 12</div></div>`); }},
    {n:"사람 말 + 해결 방법", en:"Human + fix", when:"모든 사용자용 오류", good:["① 무슨 일 ② 왜 ③ 어떻게 고치나"], bad:["상황별로 문구를 써야 함"],
     demo(s){ const d=D(s,`<div class="crd" style="border-color:var(--danger)"><b style="color:var(--danger)">파일을 읽지 못했어요</b><p class="mut" style="margin:6px 0">'3월측정.csv'의 글자 인코딩이 달라 한글이 깨집니다.</p><div class="row"><button class="b p s">UTF-8로 다시 읽기</button><button class="b t s">자세히</button></div></div>`);
       $(".b.t",d).onclick=e=>{ e.target.outerHTML=`<div class="mut" style="font-family:monospace;font-size:11px">UnicodeDecodeError: cp949 / pos 12</div>`; }; $(".b.p",d).onclick=()=>toast(s,"✓ 다시 읽음 (152행)"); }},
  ],
  rule:["오류 문구 = <b>무엇이</b> 안 됐나 + <b>왜</b> + <b>어떻게</b> 하면 되나","사용자 탓하지 않기 ('잘못 입력했습니다' → '형식이 달라요')","기술 정보는 '자세히' 안에 숨겨 두면 문의할 때 유용","가능하면 고치는 버튼을 바로 제공"],
  mine:"Python 도구의 콘솔 오류도 try/except로 잡아 '어느 파일, 몇 번째 줄, 어떻게 하면 되는지'를 한국어로 출력하세요.",
  rel:["status","validate"]
});

G.push({
  id:"copyFb", cat:"fb", title:"복사 버튼 피드백: 무반응 · 아이콘 변화 · 토스트",
  q:"작은 행동(복사 등)이 <b>성공했다는 걸</b> 어떻게 알릴까?",
  tags:"마이크로인터랙션 복사 클립보드 피드백 feedback",
  opts:[
    {n:"무반응", en:"None", when:"(쓰지 말 것)", good:[], bad:["됐는지 몰라 여러 번 누름"],
     demo(s){ D(s,`<div class="row crd"><code class="f">TMS-2026-0317</code><button class="ic">${ICON.copy}</button></div><span class="mut">눌러도 아무 일 없음</span>`,"c"); }},
    {n:"아이콘·글자 변화", en:"Inline change", when:"버튼 자체가 눈앞에 있을 때", good:["시선 이동 없음","방해 없음"], bad:[],
     demo(s){ const d=D(s,`<div class="row crd"><code class="f">TMS-2026-0317</code><button class="b o s" id="c">${ICON.copy} 복사</button></div>`,"c");
       $("#c",d).onclick=e=>{ const b=e.currentTarget; b.innerHTML=`${ICON.check} 복사됨`; b.style.color="var(--ok)"; setTimeout(()=>{b.innerHTML=`${ICON.copy} 복사`;b.style.color="";},1500); }; }},
    {n:"토스트", en:"Toast", when:"버튼이 작거나 결과가 다른 곳에 생길 때", good:["확실히 보임"], bad:["작은 일에 쓰면 과함"],
     demo(s){ const d=D(s,`<div class="row crd"><code class="f">TMS-2026-0317</code><button class="ic">${ICON.copy}</button></div>`,"c");
       $("button",d).onclick=()=>toast(s,"클립보드에 복사됨"); }},
  ],
  rule:["모든 행동에는 반드시 반응이 있어야 한다","작은 행동 → 그 자리 변화(아이콘·색)","결과가 다른 곳에 생김 → 토스트","반응은 0.1초 안에 시작"],
  rel:["notice","motion"]
});
