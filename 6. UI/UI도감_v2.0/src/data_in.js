/* ===================== 입력·선택 ===================== */
G.push({
  id:"label", cat:"in", title:"플레이스홀더 · 상단 라벨 · 플로팅 라벨 · 왼쪽 라벨",
  q:"입력칸의 이름을 <b>어디에</b> 쓸까?",
  tags:"placeholder label 입력칸 폼 form 라벨",
  opts:[
    {n:"플레이스홀더만", en:"Placeholder only", when:"검색창처럼 뜻이 뻔한 칸 1개", good:["깔끔"], bad:["입력하면 사라져 무슨 칸인지 잊음","흐려서 잘 안 보임"],
     demo(s){ D(s,`<div class="col"><input class="in" placeholder="시료명"><input class="in" placeholder="채수일 (예: 2026-03-17)"><input class="in" placeholder="수온 (℃)"></div><span class="mut mt" style="display:block">칸에 입력해 보면 안내가 사라집니다</span>`); }},
    {n:"상단 라벨", en:"Top label", when:"거의 모든 폼 (기본값)", good:["항상 보임","읽는 순서 자연스러움","화면낭독기 호환"], bad:["세로 공간을 더 씀"],
     demo(s){ D(s,`<label class="lb">시료명</label><input class="in"><label class="lb mt">채수일</label><input class="in" placeholder="2026-03-17"><label class="lb mt">수온 (℃)</label><input class="in">`); }},
    {n:"플로팅 라벨", en:"Floating label", when:"공간이 좁은데 라벨은 남기고 싶을 때", good:["공간 절약 + 라벨 유지"], bad:["글자가 작아짐","만들기 조금 복잡"],
     demo(s){ const d=D(s,["시료명","채수일","수온 (℃)"].map(n=>`<div class="fl" style="position:relative;margin-bottom:10px"><input class="in" style="padding:16px 10px 4px"><span style="position:absolute;left:11px;top:11px;color:var(--gray);transition:.15s;pointer-events:none">${n}</span></div>`).join(""));
       $$(".fl",d).forEach(f=>{ const i=$("input",f), l=$("span",f); const up=()=>{ const u=document.activeElement===i||i.value; l.style.top=u?"3px":"11px"; l.style.fontSize=u?"11px":"14px"; l.style.color=u?"var(--accent)":"var(--gray)"; }; i.onfocus=i.onblur=i.oninput=up; }); }},
    {n:"왼쪽 라벨", en:"Left label", when:"PC 넓은 화면, 항목이 많은 설정·관리 화면", good:["세로 공간 절약","표처럼 훑기 쉬움"], bad:["좁은 화면에서 깨짐","라벨과 칸 사이 시선 이동"],
     demo(s){ D(s,["시료명","채수일","수온 (℃)","채수자"].map(n=>`<div class="row" style="margin-bottom:8px"><span style="width:70px;font-size:13px;text-align:right;flex:none">${n}</span><input class="in"></div>`).join("")); }},
  ],
  rule:["기본은 <b>상단 라벨</b>","플레이스홀더는 라벨 대신이 아니라 <b>예시 값</b> 보여주기용","관리자용 PC 화면에 항목이 많으면 왼쪽 라벨","필수 칸이 많으면 '(선택)'을 선택 칸에 표시하는 쪽이 덜 복잡"],
  trap:"플레이스홀더만 쓰고 형식 안내까지 넣는 것. 입력을 시작하는 순간 형식 안내가 사라집니다.",
  rel:["help","validate","required"]
});

G.push({
  id:"checkToggle", cat:"in", title:"체크박스 · 토글 스위치",
  q:"켜고/끄는 선택을 <b>어떤 모양</b>으로 줄까?",
  tags:"checkbox switch toggle 켜기 끄기 동의",
  opts:[
    {n:"체크박스", en:"Checkbox", when:"폼 안에서 고르고, 나중에 '저장/제출'로 확정", good:["여러 개 동시 선택","동의 항목에 적합"], bad:["즉시 적용인지 헷갈릴 수 있음"],
     demo(s){ const d=D(s,`<b>분석 항목</b>${["pH","BOD","COD","SS"].map((n,i)=>`<label class="row" style="padding:5px 0"><input type="checkbox" ${i<2?"checked":""}> ${n}</label>`).join("")}<button class="b p s mt">저장</button>`);
       $("button",d).onclick=()=>toast(s,"저장: "+$$("input:checked",d).map(i=>i.parentElement.textContent.trim()).join(", ")); }},
    {n:"토글 스위치", en:"Toggle switch", when:"누르는 즉시 적용되는 설정", good:["상태가 한눈에","즉시 반영"], bad:["폼 안에서 쓰면 저장해야 하는지 헷갈림"],
     demo(s){ const d=D(s,`${["자동 백업","알림 소리","오프라인 모드"].map((n,i)=>`<div class="row" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid #eef0f3"><span>${n}</span><button class="tg ${i===0?"on":""}" aria-pressed="${i===0}"></button></div>`).join("")}`);
       $$(".tg",d).forEach(t=>t.onclick=()=>{ t.classList.toggle("on"); t.setAttribute("aria-pressed",t.classList.contains("on")); toast(s,(t.classList.contains("on")?"켜짐":"꺼짐")+" (바로 적용)"); }); }},
  ],
  rule:["<b>즉시 적용</b> → 토글","<b>저장 버튼과 함께</b> → 체크박스","여러 개 중 고르기, 약관 동의 → 체크박스","토글 라벨은 상태가 아닌 <b>기능 이름</b>으로 ('켜짐' ✕, '자동 백업' ○)"],
  rel:["saveMode","choice"]
});

G.push({
  id:"choice", cat:"in", title:"라디오 · 드롭다운 · 세그먼트 · 선택 칩",
  q:"여러 개 중 <b>하나</b>를 고르게 할 때 어떤 모양이 좋을까?",
  tags:"radio select dropdown segmented chip 단일선택",
  opts:[
    {n:"라디오 버튼", en:"Radio", when:"2~6개, 선택지를 모두 보여 줘야 할 때", good:["선택지가 한눈에","클릭 1번"], bad:["많으면 공간 차지"],
     demo(s){ D(s,`<b>시료 종류</b>${["수질","대기","토양","폐기물"].map((n,i)=>`<label class="row" style="padding:5px 0"><input type="radio" name="r${Math.random()}" ${i?"":"checked"}> ${n}</label>`).join("")}`.replace(/name="r[^"]+"/g,'name="rr"')); }},
    {n:"드롭다운", en:"Select", when:"7개 이상, 공간이 좁을 때", good:["공간 적음","익숙함"], bad:["클릭 2번","선택지가 숨어 있음"],
     demo(s){ D(s,`<label class="lb">측정 지점</label><select class="in">${SITES.map(n=>`<option>${n}</option>`).join("")}</select><span class="mut mt" style="display:block">PC에선 포커스 후 글자 키로 빠르게 이동</span>`); }},
    {n:"세그먼트", en:"Segmented control", when:"2~4개, 보기 방식 전환 (일/주/월)", good:["작고 빠름","전환 느낌이 분명"], bad:["글자가 길면 안 맞음"],
     demo(s){ const d=D(s,`<div class="seg"><button class="on">일</button><button>주</button><button>월</button><button>연</button></div><div class="mut" id="t">일별 그래프 표시 중</div>`,"c");
       $$(".seg button",d).forEach(b=>b.onclick=()=>{ $$(".seg button",d).forEach(x=>x.classList.toggle("on",x===b)); $("#t",d).textContent=b.textContent+"별 그래프 표시 중"; }); }},
    {n:"선택 칩", en:"Choice chips", when:"필터·태그처럼 가볍게 고르는 것", good:["터치 영역 큼","줄바꿈되어 많아도 OK"], bad:["라디오보다 '하나만'이라는 신호가 약함"],
     demo(s){ const d=D(s,`<b>기간</b><div class="row mt" style="flex-wrap:wrap">${["오늘","어제","최근 7일","이번 달","지난달","올해"].map((n,i)=>`<button class="chip ${i===2?"on":""}">${n}</button>`).join("")}</div>`);
       $$(".chip",d).forEach(c=>c.onclick=()=>$$(".chip",d).forEach(x=>x.classList.toggle("on",x===c))); }},
  ],
  rule:["2~6개 + 중요한 선택 → 라디오","7개 이상 → 드롭다운 (20개 이상은 검색형)","보기 전환(표/카드, 일/주/월) → 세그먼트","필터 → 칩","2개(예/아니오)뿐이면 → 토글 또는 라디오 2개"],
  rel:["picker","multi","checkToggle"]
});

G.push({
  id:"picker", cat:"in", title:"긴 드롭다운 · 휠 피커 · 검색 콤보박스",
  q:"선택지가 <b>아주 많을 때</b>(수십~수백 개) 어떻게 고르게 할까?",
  tags:"autocomplete combobox 자동완성 검색 선택 wheel picker",
  opts:[
    {n:"긴 드롭다운", en:"Long select", when:"(20개 넘으면 비추천)", good:["만들기 쉬움"], bad:["스크롤 지옥"],
     demo(s){ const arr=[]; ["포천","연천","동두천","양주","철원","파주"].forEach(a=>{for(let i=1;i<=8;i++)arr.push(`${a} ${i}지점`);}); D(s,`<label class="lb">측정 지점 (48개)</label><select class="in">${arr.map(n=>`<option>${n}</option>`).join("")}</select>`); }},
    {n:"휠 피커", en:"Wheel picker", when:"휴대폰 + 순서 있는 값 (시간·연도)", good:["손가락으로 굴리기 편함"], bad:["PC에서 불편","먼 값은 오래 굴려야"],
     demo(s){ const d=D(s,`<div style="position:relative;height:150px;width:120px;margin:0 auto"><div style="position:absolute;left:0;right:0;top:57px;height:36px;background:var(--accent-soft);border-radius:8px"></div><div class="wh" style="position:relative;height:150px;overflow-y:scroll;scroll-snap-type:y mandatory;scrollbar-width:none"><div style="height:57px"></div>${Array.from({length:24},(_,i)=>`<div style="height:36px;line-height:36px;text-align:center;scroll-snap-align:center;font-size:17px">${String(i).padStart(2,"0")}:00</div>`).join("")}<div style="height:57px"></div></div></div><div class="mut" style="text-align:center">마우스 휠로 굴려 보세요</div>`); }},
    {n:"검색 콤보박스", en:"Combobox / Autocomplete", when:"선택지 수십 개 이상, 이름을 아는 경우", good:["몇 글자로 바로 찾음","키보드 친화"], bad:["무엇이 있는지 훑어보기는 어려움"],
     demo(s){ const arr=[]; ["포천","연천","동두천","양주","철원","파주"].forEach(a=>{for(let i=1;i<=8;i++)arr.push(`${a} ${i}지점`);});
       const d=D(s,`<label class="lb">측정 지점 (48개)</label><input class="in" placeholder="예: 연천 3"><ul class="lst" style="border:1px solid #e1e4ea;border-radius:8px;margin-top:4px;max-height:130px;overflow:auto;display:none"></ul>`);
       const inp=$("input",d), ul=$("ul",d);
       inp.oninput=()=>{ const q=inp.value.replace(/\s/g,""); const r=arr.filter(x=>x.replace(/\s/g,"").includes(q)).slice(0,8); ul.style.display=q?"block":"none";
         ul.innerHTML=r.length?r.map(x=>`<li style="cursor:pointer;padding:6px 10px">${x.replace(inp.value.trim(),m=>`<b>${m}</b>`)}</li>`).join(""):`<li class="mut">결과 없음</li>`;
         $$("li",ul).forEach(li=>li.onclick=()=>{ if(li.classList.contains("mut"))return; inp.value=li.textContent; ul.style.display="none"; }); }; }},
  ],
  rule:["20개 이하 → 드롭다운","20개 이상 + 이름을 앎 → 검색 콤보박스","훑어보며 골라야 함 → 분류(그룹)로 나눈 목록 또는 2단계 선택 (시군 → 지점)","휴대폰 시간·날짜 → 휠 피커 또는 기본 날짜 입력"],
  mine:"측정소·업체명처럼 수백 개인 목록은 검색 콤보박스(HTML datalist로도 간단히 가능)가 정답에 가깝습니다.",
  rel:["choice","date","search"]
});

G.push({
  id:"date", cat:"in", title:"날짜 입력: 달력 · 직접 입력 · 세 칸 · 빠른 선택",
  q:"날짜를 <b>어떻게</b> 받을까?",
  tags:"date picker 달력 calendar 날짜 기간",
  opts:[
    {n:"브라우저 달력", en:"input type=date", when:"가까운 날짜 하나 (외부 라이브러리 없이)", good:["코드 1줄","형식 오류 없음"], bad:["브라우저마다 모양이 다름","먼 과거(생년월일)는 불편"],
     demo(s){ const d=D(s,`<label class="lb">채수일</label><input type="date" class="in" value="2026-03-17"><div class="mut mt" id="o">값: 2026-03-17</div>`); $("input",d).oninput=e=>$("#o",d).textContent="값: "+e.target.value; }},
    {n:"직접 입력", en:"Text + format", when:"날짜를 이미 알고 빠르게 칠 때 (생년월일, 대량 입력)", good:["키보드만으로 가장 빠름"], bad:["형식 오류 → 자동 변환·검증 필요"],
     demo(s){ const d=D(s,`<label class="lb">채수일</label><input class="in" placeholder="20260317 또는 2026-03-17"><div class="hp" id="o">숫자 8자리만 쳐도 됩니다</div>`);
       $("input",d).oninput=e=>{ const v=e.target.value.replace(/\D/g,""); const o=$("#o",d); if(v.length===8){ const t=`${v.slice(0,4)}-${v.slice(4,6)}-${v.slice(6)}`; const ok=!isNaN(new Date(t)); o.textContent=ok?"✓ "+t+" 로 인식":"⚠ 없는 날짜"; o.className="hp"+(ok?"":" bad"); } else { o.textContent="숫자 8자리만 쳐도 됩니다"; o.className="hp"; } }; }},
    {n:"세 칸 (연·월·일)", en:"Three selects", when:"생년월일처럼 먼 날짜", good:["오류 없음","먼 연도도 빠름"], bad:["클릭 많음"],
     demo(s){ D(s,`<label class="lb">생년월일</label><div class="row"><select class="in">${Array.from({length:60},(_,i)=>`<option>${2026-i}</option>`).join("")}</select><select class="in">${Array.from({length:12},(_,i)=>`<option>${i+1}월</option>`).join("")}</select><select class="in">${Array.from({length:31},(_,i)=>`<option>${i+1}일</option>`).join("")}</select></div>`); }},
    {n:"빠른 선택 + 달력", en:"Presets", when:"조회 기간 (최근 7일, 이번 달 등)", good:["자주 쓰는 기간이 클릭 1번"], bad:["사용자 지정은 따로 필요"],
     demo(s){ const d=D(s,`<div class="row" style="flex-wrap:wrap">${["오늘","최근 7일","이번 달","지난달","직접 선택"].map((n,i)=>`<button class="chip ${i===1?"on":""}">${n}</button>`).join("")}</div><div class="row mt" id="cu" style="display:none"><input type="date" class="in" value="2026-03-01">~<input type="date" class="in" value="2026-03-17"></div><div class="mut mt" id="o">2026-03-11 ~ 2026-03-17</div>`);
       const map={"오늘":"2026-03-17 ~ 2026-03-17","최근 7일":"2026-03-11 ~ 2026-03-17","이번 달":"2026-03-01 ~ 2026-03-17","지난달":"2026-02-01 ~ 2026-02-28"};
       $$(".chip",d).forEach(c=>c.onclick=()=>{ $$(".chip",d).forEach(x=>x.classList.toggle("on",x===c)); $("#cu",d).style.display=c.textContent==="직접 선택"?"flex":"none"; $("#o",d).textContent=map[c.textContent]||"기간을 고르세요"; }); }},
  ],
  rule:["업무 PC 도구의 기본 → 브라우저 달력 (input type=date)","대량 입력·먼 날짜 → 직접 입력 + 자동 형식 변환","조회 기간 → 빠른 선택 칩 + '직접 선택'","표시할 때는 항상 YYYY-MM-DD 한 가지 형식"],
  trap:"2026/3/17, 26.03.17, 3월17일이 섞여 엑셀 정렬이 깨지는 것. 받을 때 하나로 통일하세요.",
  rel:["picker","validate","mask"]
});

G.push({
  id:"number", cat:"in", title:"숫자: 입력칸 · 스테퍼 · 슬라이더",
  q:"숫자 값을 <b>어떻게</b> 받을까?",
  tags:"number stepper slider range 수량 범위",
  opts:[
    {n:"숫자 입력칸", en:"Number input", when:"정확한 값을 알 때 (측정값 13.2)", good:["가장 정확·빠름"], bad:["범위 안내가 없으면 엉뚱한 값"],
     demo(s){ const d=D(s,`<label class="lb">수온 (℃)</label><input class="in" inputmode="decimal" value="13.2"><div class="hp" id="o">0~40 사이</div>`);
       $("input",d).oninput=e=>{ const v=+e.target.value; const ok=e.target.value!==""&&!isNaN(v)&&v>=0&&v<=40; $("#o",d).className="hp"+(ok?"":" bad"); $("#o",d).textContent=ok?"0~40 사이":"⚠ 0~40 사이 숫자를 입력하세요"; }; }},
    {n:"스테퍼", en:"Stepper (− +)", when:"작은 정수 (수량 1~10)", good:["터치로 쉬움","범위 밖 불가"], bad:["큰 숫자는 많이 눌러야"],
     demo(s){ const d=D(s,`<span class="lb">시료병 개수</span><div class="row"><button class="b o" id="m">−</button><b id="v" style="width:40px;text-align:center;font-size:20px">2</b><button class="b o" id="p">+</button></div><span class="mut">1~10</span>`,"c"); let v=2;
       const up=()=>{ $("#v",d).textContent=v; $("#m",d).disabled=v<=1; $("#p",d).disabled=v>=10; }; $("#m",d).onclick=()=>{v--;up();}; $("#p",d).onclick=()=>{v++;up();}; up(); }},
    {n:"슬라이더", en:"Slider", when:"대략적인 값, 바로 결과를 보며 조절 (투명도, 기준선)", good:["감각적","결과 미리보기와 잘 맞음"], bad:["정확한 값 맞추기 어려움"],
     demo(s){ const d=D(s,`<span class="lb">지도 투명도 <b id="v">60</b>%</span><input type="range" min="0" max="100" value="60" style="width:100%"><div id="bx" style="height:70px;border-radius:10px;background:var(--accent);opacity:.6;display:grid;place-items:center;color:#fff">레이어</div>`);
       $("input",d).oninput=e=>{ $("#v",d).textContent=e.target.value; $("#bx",d).style.opacity=e.target.value/100; }; }},
  ],
  rule:["정확한 값 → 입력칸 (+ 단위·범위 표시)","작은 정수 → 스테퍼","대략적 + 결과를 보며 → 슬라이더 (옆에 숫자 표시 필수)","슬라이더와 입력칸을 함께 두면 둘의 장점"],
  rel:["validate","mask"]
});

G.push({
  id:"validate", cat:"in", title:"검증 시점: 제출할 때 · 입력하는 중 · 칸을 벗어날 때",
  q:"입력이 틀렸다는 걸 <b>언제</b> 알려 줄까?",
  tags:"validation 유효성 검사 오류 실시간",
  opts:[
    {n:"제출할 때", en:"On submit", when:"칸이 1~2개인 짧은 폼", good:["입력 중 방해 없음"], bad:["다 쓰고 나서야 여러 개 오류 발견"],
     demo(s){ const d=D(s,`<label class="lb">채수일</label><input class="in" id="a" placeholder="2026-03-17"><label class="lb mt">수온</label><input class="in" id="b"><div id="e"></div><button class="b p w mt">등록</button>`);
       $("button",d).onclick=()=>{ const e=[]; if(!/^\d{4}-\d{2}-\d{2}$/.test($("#a",d).value)) e.push("채수일 형식"); if($("#b",d).value===""||isNaN(+$("#b",d).value)) e.push("수온 숫자"); $("#e",d).innerHTML=e.length?`<div class="hp bad">⚠ 확인: ${e.join(", ")}</div>`:""; if(!e.length) toast(s,"등록됨"); }; }},
    {n:"입력하는 중 (실시간)", en:"Live", when:"비밀번호 규칙, 글자 수 제한", good:["즉시 고칠 수 있음"], bad:["다 쓰기도 전에 빨간 불 → 짜증"],
     demo(s){ const d=D(s,`<label class="lb">채수일</label><input class="in" placeholder="2026-03-17"><div class="hp">입력하는 동안 계속 검사</div>`);
       $("input",d).oninput=e=>{ const ok=/^\d{4}-\d{2}-\d{2}$/.test(e.target.value); e.target.className="in "+(ok?"good":"bad"); $(".hp",d).className="hp"+(ok?"":" bad"); $(".hp",d).textContent=ok?"✓ 좋아요":"⚠ 2026-03-17 형식"; }; }},
    {n:"칸을 벗어날 때", en:"On blur", when:"대부분의 폼 (추천 기본값)", good:["다 쓴 뒤 바로 알려줌","방해 적음"], bad:["마지막 칸은 제출 때 한 번 더 검사 필요"],
     demo(s){ const d=D(s,`<label class="lb">채수일</label><input class="in" placeholder="2026-03-17"><div class="hp">다 쓰고 다른 칸을 누르면 검사</div><label class="lb mt">메모</label><input class="in">`);
       const i=$("input",d); i.onblur=()=>{ if(!i.value) return; const ok=/^\d{4}-\d{2}-\d{2}$/.test(i.value); i.className="in "+(ok?"good":"bad"); $(".hp",d).className="hp"+(ok?"":" bad"); $(".hp",d).textContent=ok?"✓ 좋아요":"⚠ 2026-03-17 형식으로"; };
       i.oninput=()=>{ if(i.classList.contains("bad") && /^\d{4}-\d{2}-\d{2}$/.test(i.value)){ i.className="in good"; $(".hp",d).className="hp"; $(".hp",d).textContent="✓ 좋아요"; } }; }},
  ],
  rule:["기본 → 칸을 벗어날 때 검사 + 고치는 중엔 실시간으로 초록 불","규칙이 있는 입력(비밀번호) → 실시간 체크리스트","제출 때 → 모든 칸 다시 검사, 첫 오류 칸으로 이동","오류 문구는 그 칸 바로 아래에"],
  rel:["label","errorMsg","mask"]
});

G.push({
  id:"formLen", cat:"in", title:"긴 폼: 한 화면 · 단계형 마법사 · 섹션 묶음",
  q:"입력 항목이 <b>많을 때</b> 어떻게 나눌까?",
  tags:"wizard 마법사 단계 form 긴폼 섹션",
  opts:[
    {n:"한 화면에 전부", en:"Single page", when:"10개 이하, 숙련자가 자주 쓰는 폼", good:["전체를 보고 아무 칸이나 수정"], bad:["길면 겁나고 빠뜨림"],
     demo(s){ D(s,["지점명","채수일","채수자","수온","pH","DO","탁도","메모"].map(n=>`<label class="lb mt">${n}</label><input class="in">`).join("")+`<button class="b p w mt">등록</button>`); }},
    {n:"단계형 마법사", en:"Wizard", when:"처음 쓰는 사람, 순서가 있는 절차", good:["한 번에 조금씩","이전 답에 따라 다음 질문 바꾸기 가능"], bad:["전체를 못 봄","되돌아가기 번거로움"],
     demo(s){ const st=[["기본",["지점명","채수일"]],["현장",["수온","pH"]],["확인",[]]]; let k=0; const d=D(s,""); const draw=()=>{ d.innerHTML=`<div class="mut">${k+1} / 3 · ${st[k][0]}</div><div class="pb mt"><i style="width:${(k+1)/3*100}%"></i></div>${st[k][1].map(n=>`<label class="lb mt">${n}</label><input class="in">`).join("")||`<p>입력 내용을 확인하세요.</p>`}<div class="row mt"><button class="b o f" ${k?"":"disabled"}>이전</button><button class="b p f">${k===2?"제출":"다음"}</button></div>`;
       const [p,n]=$$(".row button",d); p.onclick=()=>{k--;draw();}; n.onclick=()=>{ if(k<2){k++;draw();} else toast(s,"제출됨"); }; }; draw(); }},
    {n:"섹션 묶음", en:"Grouped sections", when:"항목이 많지만 전체를 보며 수정해야 할 때", good:["구조가 보임","한 화면 유지"], bad:["여전히 김"],
     demo(s){ D(s,[["기본 정보",["지점명","채수일"]],["현장 측정",["수온","pH","DO"]],["기타",["메모"]]].map(([h,f])=>`<div class="crd" style="margin-bottom:8px"><b style="font-size:13px">${h}</b>${f.map(n=>`<div class="row mt"><span style="width:50px;font-size:12.5px">${n}</span><input class="in" style="padding:5px 8px"></div>`).join("")}</div>`).join("")); }},
  ],
  rule:["10개 이하 → 한 화면","10개 이상 + 처음 쓰는 사람 → 단계형 (진행 표시 필수)","10개 이상 + 숙련자 → 섹션 묶음","질문 수를 줄이는 게 먼저: 자동으로 알 수 있는 값(날짜, 담당자)은 미리 채우기"],
  rel:["progress","label"]
});

G.push({
  id:"multi", cat:"in", title:"여러 개 고르기: 체크 목록 · 태그 입력 · 다중 선택 칩",
  q:"선택지 중 <b>여러 개</b>를 고르게 할 때?",
  tags:"multi select tag input chip 다중선택 태그",
  opts:[
    {n:"체크박스 목록", en:"Checkbox list", when:"선택지 10개 이하", good:["무엇이 있는지 다 보임"], bad:["많으면 길어짐"],
     demo(s){ D(s,`<b>분석 항목</b><div style="columns:2;margin-top:6px">${["pH","BOD","COD","SS","T-N","T-P","DO","탁도"].map((n,i)=>`<label class="row" style="padding:3px 0"><input type="checkbox" ${i%3?"":"checked"}> ${n}</label>`).join("")}</div>`); }},
    {n:"태그 입력", en:"Tag input", when:"자유롭게 새 값도 추가 (키워드, 담당자 이름)", good:["새 값 추가 가능","선택한 것이 칩으로 보임"], bad:["오타·중복 관리 필요"],
     demo(s){ let tags=["현장측정","강우후"]; const d=D(s,`<div class="in" style="display:flex;flex-wrap:wrap;gap:4px;min-height:42px;align-items:center" id="box"></div><div class="mut mt">입력 후 Enter</div>`);
       const draw=()=>{ $("#box",d).innerHTML=tags.map((t,i)=>`<span class="chip on">${esc(t)}<button data-i="${i}">✕</button></span>`).join("")+`<input style="border:0;outline:0;flex:1;min-width:60px" placeholder="태그 추가">`;
         $$("[data-i]",d).forEach(b=>b.onclick=()=>{tags.splice(+b.dataset.i,1);draw();});
         const i=$("#box input",d); i.onkeydown=e=>{ if(e.key==="Enter"&&i.value.trim()){ if(!tags.includes(i.value.trim())) tags.push(i.value.trim()); draw(); $("#box input",d).focus(); } if(e.key==="Backspace"&&!i.value&&tags.length){tags.pop();draw();$("#box input",d).focus();} }; };
       draw(); }},
    {n:"다중 선택 칩", en:"Filter chips", when:"필터처럼 켜고 끄기", good:["눌러서 바로 켜고 끔","공간 효율"], bad:["많으면 산만"],
     demo(s){ const d=D(s,`<b>지점 필터</b><div class="row mt" style="flex-wrap:wrap">${SITES.slice(0,7).map((n,i)=>`<button class="chip ${i<2?"on":""}">${n}</button>`).join("")}</div><div class="mut mt" id="o"></div>`);
       const up=()=>$("#o",d).textContent=`${$$(".chip.on",d).length}개 선택`; $$(".chip",d).forEach(c=>c.onclick=()=>{c.classList.toggle("on");up();}); up(); }},
  ],
  rule:["10개 이하 고정 목록 → 체크박스","새 값을 만들 수 있음 → 태그 입력","필터 → 칩 (+ '모두 해제')","수십 개 고정 목록 → 검색 + 체크 목록, 선택된 것은 위에 칩으로"],
  rel:["choice","filter"]
});

G.push({
  id:"file", cat:"in", title:"파일 넣기: 선택 버튼 · 끌어다 놓기 · 붙여넣기",
  q:"파일·사진을 <b>어떻게</b> 넣게 할까?",
  tags:"upload 업로드 drag drop 드래그 파일 첨부 paste",
  opts:[
    {n:"파일 선택 버튼", en:"File input", when:"항상 (기본으로 꼭 있어야 함)", good:["누구나 앎","휴대폰·키보드 OK"], bad:["여러 파일·폴더는 번거로움"],
     demo(s){ const d=D(s,`<label class="b p" style="display:inline-block;cursor:pointer">파일 선택<input type="file" multiple hidden></label><div class="mut" id="o">선택된 파일 없음</div>`,"c");
       $("input",d).onchange=e=>$("#o",d).textContent=[...e.target.files].map(f=>f.name).join(", ")||"선택된 파일 없음"; }},
    {n:"끌어다 놓기 영역", en:"Drag & drop", when:"PC에서 여러 파일을 자주 넣을 때", good:["탐색기에서 바로 끌어옴","여러 개 한 번에"], bad:["모르는 사람도 있음 → 버튼 병행"],
     demo(s){ const d=D(s,`<div class="drop" style="height:100%;display:grid;place-items:center"><div>📂 파일을 여기로 끌어다 놓으세요<br><span class="mut">또는 <label style="color:var(--accent);cursor:pointer;text-decoration:underline">찾아보기<input type="file" multiple hidden></label></span><div id="o" class="mut mt"></div></div></div>`);
       const z=$(".drop",d), show=fs=>$("#o",d).textContent=[...fs].map(f=>f.name).join(", ");
       z.ondragover=e=>{e.preventDefault();z.classList.add("ov");}; z.ondragleave=()=>z.classList.remove("ov"); z.ondrop=e=>{e.preventDefault();z.classList.remove("ov");show(e.dataTransfer.files);}; $("input",d).onchange=e=>show(e.target.files); }},
    {n:"붙여넣기 (Ctrl+V)", en:"Paste", when:"화면 캡처·엑셀 표 붙여넣기", good:["캡처 → 바로 붙이기, 가장 빠름"], bad:["기능이 있는지 알려줘야 함"],
     demo(s){ const d=D(s,`<div class="drop" tabindex="0" style="height:100%;display:grid;place-items:center">여기를 누르고 Ctrl+V<br><span class="mut">엑셀 표나 캡처 이미지를 붙여 보세요</span><div id="o" class="mut"></div></div>`);
       $(".drop",d).onpaste=e=>{ e.preventDefault(); const f=[...e.clipboardData.files]; const t=e.clipboardData.getData("text"); $("#o",d).textContent=f.length?`이미지 ${f.length}개 받음`:t?`표 ${t.trim().split("\n").length}행 받음`:"받은 내용 없음"; }; }},
  ],
  rule:["파일 선택 버튼은 <b>항상</b> 둔다","PC 업무 도구 → 끌어다 놓기 영역 + 버튼","엑셀 표 → 붙여넣기 지원하면 체감이 크게 좋아짐","받은 뒤엔 파일명·개수·오류(형식 안 맞음)를 바로 보여주기"],
  mine:"HTML 단일 파일 도구는 파일 선택 + 끌어다 놓기 + (폴더 처리면) File System Access API 조합이 표준.",
  rel:["empty","errorMsg"]
});

G.push({
  id:"password", cat:"in", title:"비밀번호: 두 번 입력 · 보기 버튼",
  q:"잘못 친 비밀번호를 <b>어떻게</b> 막을까?",
  tags:"password 비밀번호 확인 show hide",
  opts:[
    {n:"두 번 입력", en:"Confirm field", when:"(전통 방식)", good:["오타를 잡음"], bad:["입력이 두 배","복사해 붙이면 의미 없음"],
     demo(s){ const d=D(s,`<label class="lb">비밀번호</label><input type="password" class="in"><label class="lb mt">비밀번호 확인</label><input type="password" class="in"><div class="hp" id="o"></div>`);
       const [a,b]=$$("input",d); b.oninput=()=>{ const ok=a.value===b.value; $("#o",d).textContent=ok?"✓ 일치":"⚠ 일치하지 않음"; $("#o",d).className="hp"+(ok?"":" bad"); }; }},
    {n:"보기 버튼", en:"Show/Hide", when:"요즘 권장 방식", good:["한 번만 입력","직접 눈으로 확인"], bad:["옆 사람이 볼 수 있음 (기본은 숨김)"],
     demo(s){ const d=D(s,`<label class="lb">비밀번호</label><div class="row"><input type="password" class="in" value="hantan2026!"><button class="b o s">보기</button></div><div class="hp">8자 이상, 숫자·기호 포함</div>`);
       $("button",d).onclick=e=>{ const i=$("input",d); i.type=i.type==="password"?"text":"password"; e.target.textContent=i.type==="password"?"보기":"숨기기"; }; }},
  ],
  rule:["기본 → 보기 버튼 + 규칙 안내","규칙은 미리 보여주고 실시간 체크","붙여넣기를 막지 않기 (비밀번호 관리자 사용자)"],
  rel:["validate"]
});

G.push({
  id:"edit", cat:"in", title:"수정: 그 자리 편집 · 편집 창 · 편집 모드",
  q:"이미 있는 값을 <b>어떻게</b> 고치게 할까?",
  tags:"inline edit 인라인 편집 수정 edit mode",
  opts:[
    {n:"그 자리 편집", en:"Inline edit", when:"한 칸짜리 값을 가끔 수정", good:["가장 빠름, 맥락 유지"], bad:["실수로 바뀔 수 있음","여러 칸 수정은 불편"],
     demo(s){ const d=D(s,`<ul class="lst">${SITES.slice(0,4).map(n=>`<li><span class="f ed" style="cursor:text;border-bottom:1px dashed transparent">${n}</span><span class="mut">✎</span></li>`).join("")}</ul><div class="mut" style="padding:8px">이름을 클릭해 바로 고치세요 (Enter 저장, Esc 취소)</div>`,"np");
       $$(".ed",d).forEach(sp=>sp.onclick=()=>{ const old=sp.textContent; sp.innerHTML=`<input class="in" style="padding:3px 6px" value="${old}">`; const i=$("input",sp); i.focus(); i.select(); let done=false; const fin=v=>{ if(done)return; done=true; sp.textContent=v; if(v!==old) toast(s,"저장됨"); }; i.onkeydown=e=>{ if(e.key==="Enter") fin(i.value||old); if(e.key==="Escape") fin(old); }; i.onblur=()=>fin(i.value||old); }); }},
    {n:"편집 창", en:"Edit dialog", when:"여러 칸을 함께 고칠 때", good:["저장/취소가 분명"], bad:["화면이 가려짐"],
     demo(s){ const d=D(s,`<ul class="lst">${SITES.slice(0,4).map(n=>`<li><span class="f">${n}</span><button class="b o s">수정</button></li>`).join("")}</ul>`,"np");
       $$("button",d).forEach(b=>b.onclick=()=>{ const n=b.previousElementSibling.textContent; modal(s,"지점 수정",`<label class="lb">지점명</label><input class="in" value="${n}"><label class="lb mt">담당자</label><input class="in" value="홍길동">`,[{t:"취소"},{t:"저장",k:"p",fn:()=>toast(s,"저장됨")}]); }); }},
    {n:"편집 모드", en:"Edit mode", when:"여러 항목을 한꺼번에 정리 (순서 바꾸기, 일괄 삭제)", good:["실수 방지","일괄 작업에 적합"], bad:["모드 전환을 알아야 함"],
     demo(s){ let ed=false; const d=D(s,`<div class="mini-app"><div class="mini-bar"><span class="f">지점 목록</span><button class="b t s" id="m">편집</button></div><div class="mini-body"><ul class="lst"></ul></div></div>`,"np");
       const draw=()=>{ $("ul",d).innerHTML=SITES.slice(0,5).map(n=>`<li>${ed?'<input type="checkbox">':""}<span class="f">${ed?`<input class="in" style="padding:3px 6px" value="${n}">`:n}</span>${ed?"☰":""}</li>`).join(""); $("#m",d).textContent=ed?"완료":"편집"; };
       $("#m",d).onclick=()=>{ ed=!ed; draw(); if(!ed) toast(s,"변경 저장됨"); }; draw(); }},
  ],
  rule:["한 칸, 가끔 → 그 자리 편집","여러 칸 → 편집 창 (또는 상세 화면)","여러 항목 일괄 → 편집 모드","어떤 방식이든 Esc/취소로 되돌릴 수 있어야 함"],
  rel:["overlay","bulk","reorder"]
});

G.push({
  id:"textarea", cat:"in", title:"긴 글 칸: 고정 높이 · 자동 늘어남 + 글자 수",
  q:"메모·의견처럼 <b>긴 글</b>을 받는 칸은?",
  tags:"textarea 메모 글자수 counter auto grow",
  opts:[
    {n:"고정 높이", en:"Fixed", when:"글 길이가 대체로 일정", good:["화면이 안 흔들림"], bad:["길게 쓰면 안쪽 스크롤 → 전체를 못 봄"],
     demo(s){ D(s,`<label class="lb">현장 메모</label><textarea class="in" style="height:70px;resize:none">탁도 높음. 상류 공사 영향으로 보임. 다음 주 재채수 필요. 주변 하수관 확인. 사진 3장 첨부.</textarea>`); }},
    {n:"자동 늘어남 + 글자 수", en:"Auto-grow + counter", when:"길이가 들쭉날쭉, 글자 제한이 있음", good:["쓴 글을 다 보며 씀","제한을 미리 앎"], bad:["아주 길면 화면이 밀림 → 최대 높이 설정"],
     demo(s){ const d=D(s,`<label class="lb">현장 메모</label><textarea class="in" style="resize:none;overflow:hidden;min-height:60px;max-height:150px" maxlength="100">탁도 높음.</textarea><div class="hp" style="text-align:right" id="o"></div>`);
       const t=$("textarea",d); const up=()=>{ t.style.height="auto"; t.style.height=Math.min(150,t.scrollHeight+2)+"px"; t.style.overflow=t.scrollHeight>150?"auto":"hidden"; $("#o",d).textContent=`${t.value.length} / 100`; $("#o",d).className="hp"+(t.value.length>90?" bad":""); }; t.oninput=up; up(); }},
  ],
  rule:["글자 제한이 있으면 → 반드시 '12 / 100' 표시","길이가 다양하면 → 자동 늘어남 (최대 높이 지정)","엑셀 셀로 들어갈 글이면 줄바꿈 처리 방식도 정해 두기"],
  rel:["label"]
});

G.push({
  id:"mask", cat:"in", title:"형식 있는 값: 자유 입력 · 자동 서식(마스크)",
  q:"전화번호·사업자번호처럼 <b>형식이 정해진 값</b>은?",
  tags:"input mask 전화번호 하이픈 자동서식 format",
  opts:[
    {n:"자유 입력", en:"Free text", when:"형식이 다양한 값 (해외 번호 등)", good:["어떤 형식이든 받음"], bad:["010-1234-5678, 01012345678 섞임 → 정리 필요"],
     demo(s){ D(s,`<label class="lb">연락처</label><input class="in" placeholder="자유롭게 입력"><div class="hp">010-1234-5678 / 01012345678 / 010 1234 5678 …</div>`); }},
    {n:"자동 서식", en:"Input mask", when:"한국 전화번호·사업자번호·날짜처럼 형식이 하나", good:["숫자만 쳐도 정리됨","저장 형식 통일"], bad:["붙여넣기·지우기 때 커서가 튀지 않게 주의"],
     demo(s){ const d=D(s,`<label class="lb">연락처</label><input class="in" inputmode="numeric" placeholder="숫자만 입력"><div class="hp">하이픈은 자동으로 들어갑니다</div><label class="lb mt">사업자번호</label><input class="in" inputmode="numeric" placeholder="숫자 10자리">`);
       const [p,b]=$$("input",d);
       p.oninput=()=>{ const v=p.value.replace(/\D/g,"").slice(0,11); p.value=v.length<4?v:v.length<8?`${v.slice(0,3)}-${v.slice(3)}`:`${v.slice(0,3)}-${v.slice(3,v.length-4)}-${v.slice(-4)}`; };
       b.oninput=()=>{ const v=b.value.replace(/\D/g,"").slice(0,10); b.value=[v.slice(0,3),v.slice(3,5),v.slice(5)].filter(Boolean).join("-"); }; }},
  ],
  rule:["형식이 하나 → 자동 서식","형식이 여러 개 → 자유 입력 + 저장할 때 정리","저장은 항상 한 형식으로 통일 (엑셀 정렬·검색을 위해)"],
  rel:["date","validate"]
});

G.push({
  id:"required", cat:"in", title:"필수 표시: 별표(*) · '(선택)' 표시",
  q:"필수 칸과 선택 칸을 <b>어떻게 구분</b>할까?",
  tags:"required optional 필수 선택 별표 asterisk",
  opts:[
    {n:"필수에 별표 *", en:"Asterisk", when:"선택 칸이 더 많은 폼", good:["익숙함"], bad:["대부분 필수면 별표 투성이"],
     demo(s){ D(s,["지점명","채수일","수온","pH","메모"].map((n,i)=>`<label class="lb mt">${n}${i<4?' <span style="color:var(--danger)">*</span>':""}</label><input class="in" style="padding:5px 8px">`).join("")+`<div class="hp mt"><span style="color:var(--danger)">*</span> 필수 항목</div>`); }},
    {n:"선택에 '(선택)'", en:"Mark optional", when:"필수 칸이 더 많은 폼", good:["표시가 적어 깔끔","선택 칸이 분명"], bad:[],
     demo(s){ D(s,["지점명","채수일","수온","pH","메모"].map((n,i)=>`<label class="lb mt">${n}${i===4?' <span class="mut" style="font-weight:400">(선택)</span>':""}</label><input class="in" style="padding:5px 8px">`).join("")); }},
  ],
  rule:["<b>적은 쪽</b>에 표시한다","별표를 쓰면 '* 필수 항목' 설명을 맨 위에","필수가 아닌 칸은 정말 필요한지 다시 생각 (칸 수 줄이기가 최고)"],
  rel:["label","formLen"]
});
