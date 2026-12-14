"use strict";
/* =========================================================
   UI 패턴 비교 도감 — 엔진
   - 비교 항목은 data_*.js 에서 G.push({...}) 로 등록한다.
   - 이 파일은 화면(목록·홈·상세·검색·메모)만 담당한다.
   ========================================================= */
const APP_VER = "v2.0";
const MEMO_KEY = "ui-dogam-memo-v1";   // 브라우저에 메모·즐겨찾기 저장하는 이름 (바꾸면 기존 메모가 안 보임)
const V1_LINK = "../UI비교_v1.0/UI비교.html";

const $ = (s, el=document) => el.querySelector(s);
const $$ = (s, el=document) => [...el.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* 분류 */
const CATS = [
  {id:"fb",  name:"피드백·알림",   desc:"사용자에게 결과·상태·경고를 알려주는 방법"},
  {id:"in",  name:"입력·선택",     desc:"값을 쓰고 고르게 하는 방법"},
  {id:"nav", name:"탐색·이동",     desc:"화면 사이를 오가고 원하는 것을 찾는 방법"},
  {id:"ds",  name:"데이터 표시",   desc:"목록·표·숫자·상태를 보여주는 방법"},
  {id:"act", name:"행동·버튼",     desc:"누르고, 지우고, 옮기고, 한꺼번에 처리하는 방법"},
  {id:"vis", name:"시각·레이아웃", desc:"색·여백·글자·움직임으로 읽기 쉽게 만드는 방법"},
];
const OPT_COLORS = ["var(--c1)","var(--c2)","var(--c3)","var(--c4)"];
const G = [];   // 모든 비교 항목

/* ---------- 데모용 공통 부품 ---------- */
function D(stage, html, cls=""){ const d=document.createElement("div"); d.className="d "+cls; d.innerHTML=html; stage.appendChild(d); return d; }
function toast(host, msg, undo){
  $$(".tst",host).forEach(x=>x.remove());
  const t=document.createElement("div"); t.className="tst"+(undo?" long":"");
  t.innerHTML=`<span>${esc(msg)}</span>`+(undo?`<button>실행취소</button>`:"");
  if(undo) $("button",t).onclick=()=>{ t.remove(); undo(); };
  host.appendChild(t); setTimeout(()=>t.remove(), undo?4600:2300); return t;
}
function modal(host, title, msg, buttons){
  const dim=document.createElement("div"); dim.className="dim";
  dim.innerHTML=`<div class="mdl" role="dialog" aria-modal="true"><h5>${title}</h5><p>${msg}</p><div class="acts"></div></div>`;
  buttons.forEach(b=>{ const e=document.createElement("button"); e.className="b s "+(b.k||""); e.textContent=b.t;
    e.onclick=()=>{ dim.remove(); b.fn&&b.fn(); }; $(".acts",dim).appendChild(e); });
  host.appendChild(dim); $(".acts button:last-child",dim).focus(); return dim;
}
function overlay(host, cls, html){
  const dim=document.createElement("div"); dim.className="dim"; dim.style.display="block";
  const p=document.createElement("div"); p.className=cls; p.innerHTML=html;
  const close=()=>{dim.remove();p.remove();};
  dim.onclick=close; host.append(dim,p); return {p,close};
}
const SITES = ["한탄강 1지점","한탄강 2지점","영평천 상류","차탄천 하류","포천천 중류","신천 합류부","임진강 본류","문산천 하류"];
const ICON = {   // 외부 아이콘 없이 쓰는 간단한 SVG
  home:'<svg class="svgi" viewBox="0 0 24 24"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  list:'<svg class="svgi" viewBox="0 0 24 24"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>',
  map:'<svg class="svgi" viewBox="0 0 24 24"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z M9 4v14 M15 6v14"/></svg>',
  chart:'<svg class="svgi" viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  gear:'<svg class="svgi" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  trash:'<svg class="svgi" viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>',
  edit:'<svg class="svgi" viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  copy:'<svg class="svgi" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  check:'<svg class="svgi" viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg>',
  share:'<svg class="svgi" viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>',
  dl:'<svg class="svgi" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>',
  search:'<svg class="svgi" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>',
  info:'<svg class="svgi" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>',
  warn:'<svg class="svgi" viewBox="0 0 24 24"><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/></svg>',
  more:'<svg class="svgi" viewBox="0 0 24 24"><circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/></svg>',
  plus:'<svg class="svgi" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
};

/* ---------- 메모·즐겨찾기 저장 (브라우저 안에만) ---------- */
let STORE = {memo:{}, fav:{}};
try { STORE = Object.assign(STORE, JSON.parse(localStorage.getItem(MEMO_KEY)||"{}")); } catch(e){}
const save = () => { try { localStorage.setItem(MEMO_KEY, JSON.stringify(STORE)); } catch(e){} };

/* ---------- 화면 상태 ---------- */
let cur = "home", filter = "all", query = "";
const norm = s => String(s).normalize("NFC").toLowerCase().replace(/\s+/g,"");
function haystack(g){ return norm([g.title,g.q,g.tags||"",...g.opts.map(o=>o.n+" "+(o.en||"")+" "+o.when)].join(" ")); }

function renderNav(){
  const list = G.filter(g => (filter==="all" || (filter==="fav"&&STORE.fav[g.id]) || (filter==="memo"&&STORE.memo[g.id])) && (!query || haystack(g).includes(norm(query))));
  let h = `<button class="nav-home ${cur==="home"?"on":""}" data-id="home">★ 처음 화면 (한눈에 보기)</button>`;
  CATS.forEach(c=>{
    const items = list.filter(g=>g.cat===c.id); if(!items.length) return;
    h += `<div class="nav-cat"><span>${c.name}</span><span>${items.length}</span></div>`;
    h += items.map(g=>`<button class="it ${cur===g.id?"on":""}" data-id="${g.id}"><span class="no">${g.no}</span>${esc(g.title)}<span class="st">${STORE.fav[g.id]?"★":""}${STORE.memo[g.id]?"✎":""}</span></button>`).join("");
  });
  if(!list.length) h += `<div class="nav-cat">검색 결과 없음</div>`;
  $(".nav-list").innerHTML = h;
  $$(".nav-list button").forEach(b=>b.onclick=()=>go(b.dataset.id));
  $$(".nav-tools button[data-f]").forEach(b=>b.classList.toggle("on", b.dataset.f===filter));
  const on = $(".nav-list button.on"); if(on && on.scrollIntoViewIfNeeded) on.scrollIntoViewIfNeeded(false);
}

function go(id, push=true){
  cur = G.some(g=>g.id===id) ? id : "home";
  if(push){ try{ history.replaceState(null,"","#"+cur); }catch(e){ location.hash = cur; } }
  renderNav();
  cur==="home" ? renderHome() : renderGroup(G.find(g=>g.id===cur));
  window.scrollTo(0,0);
}

function renderHome(){
  const nOpt = G.reduce((s,g)=>s+g.opts.length,0);
  const main = $("#main");
  main.innerHTML = `
  <div class="hero"><h2>UI 패턴 비교 도감</h2>
    <p>비슷해 보이지만 쓰임이 다른 UI들을 <b>같은 상황</b>에 나란히 놓고, 직접 눌러 보며 비교합니다. 프로그램을 만들 때 "여기엔 뭘 써야 하지?" 싶으면 아래 <b>상황으로 찾기</b>나 왼쪽 검색을 쓰세요.</p>
    <div class="nums"><div><b>${G.length}</b>비교 주제</div><div><b>${nOpt}</b>UI 패턴</div><div><b>${CATS.length}</b>분류</div><div><b>0</b>외부 연결</div></div></div>
  <div class="card" style="margin-top:0"><h4>🧭 상황으로 찾기</h4><div class="sit">${SITUATIONS.map(s=>`<div><b>${s.q}</b>${s.ids.filter(id=>G.some(g=>g.id===id)).map(id=>`<button data-id="${id}">${esc(G.find(g=>g.id===id).title)}</button>`).join("")}</div>`).join("")}</div></div>
  <div class="card"><h4>📚 분류별 목록</h4><div class="catgrid">${CATS.map(c=>`<div class="catcard"><h3>${c.name}</h3><p>${c.desc}</p>${G.filter(g=>g.cat===c.id).map(g=>`<button data-id="${g.id}">${g.no}. ${esc(g.title)}</button>`).join("")}</div>`).join("")}</div></div>
  <div class="card"><h4>✍️ 내 메모 모아 보기</h4>
    <p class="mut" style="margin:0 0 10px">각 주제 아래 메모 칸에 "이건 이렇게 하면 더 낫겠다"를 적어 두면 여기서 한꺼번에 내보낼 수 있습니다. 내보낸 MD 파일을 Claude에게 주면 다음 개발에 반영하기 쉬워요. (메모는 이 PC의 이 브라우저에만 저장됩니다)</p>
    <div class="row" style="flex-wrap:wrap"><button class="b p" id="exp">메모 MD로 내보내기</button><button class="b o" id="cpy">메모 복사</button><span class="mut" id="memoCount"></span></div></div>
  <div class="card"><h4>🔬 직접 측정해 보는 실험실 (v1)</h4><p style="margin:0">9쌍(알럿/컨펌 등)을 휴대폰 화면 두 개에서 같은 과제로 클릭 수·시간을 재 보는 1단계 프로그램은 <a href="${V1_LINK}">UI비교_v1.0 열기</a>에 있습니다. (같은 상위 폴더에 함께 있을 때만 열립니다)</p></div>`;
  $$("[data-id]",main).forEach(b=>b.onclick=()=>go(b.dataset.id));
  const n = Object.keys(STORE.memo).filter(k=>STORE.memo[k]).length;
  $("#memoCount").textContent = `저장된 메모 ${n}개`;
  $("#exp").onclick = exportMemo;
  $("#cpy").onclick = async e => { try{ await navigator.clipboard.writeText(memoMD()); e.target.textContent="복사됨 ✓"; }catch(err){ e.target.textContent="복사 실패 — 내보내기를 쓰세요"; } };
}

function memoMD(){
  const d = new Date(), ds = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  let md = `# UI 도감 메모 (${ds})\n\n`;
  G.filter(g=>STORE.memo[g.id]||STORE.fav[g.id]).forEach(g=>{
    md += `## ${g.no}. ${g.title}${STORE.fav[g.id]?" ★":""}\n- 비교 대상: ${g.opts.map(o=>o.n).join(" / ")}\n`;
    if(STORE.memo[g.id]) md += `\n${STORE.memo[g.id]}\n`;
    md += "\n";
  });
  return md;
}
function exportMemo(){
  const d = new Date(), ds = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([memoMD()],{type:"text/markdown;charset=utf-8"}));
  a.download = `UI도감_메모_${ds}.md`; document.body.appendChild(a); a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);
}

function mountDemo(stage, o){
  stage.innerHTML = "";
  try { o.demo(stage); }
  catch(e){ stage.innerHTML = `<div class="d c"><span class="tag er">데모 오류</span><span class="mut">${esc(e.message)}</span></div>`; console.error(e); }
}

function renderGroup(g){
  const c = CATS.find(x=>x.id===g.cat), idx = G.indexOf(g), prev = G[idx-1], next = G[idx+1];
  const main = $("#main");
  main.innerHTML = `
  <div class="crumb"><b>${c.name}</b> · ${g.no}</div>
  <h2 class="title">${esc(g.title)} <button class="star ${STORE.fav[g.id]?"on":""}" title="즐겨찾기">★</button></h2>
  <p class="q">${g.q}</p>
  <div class="opts">${g.opts.map((o,k)=>`
    <div class="opt"><div class="opt-h"><span class="k" style="background:${OPT_COLORS[k]}">${"ABCD"[k]}</span><b>${o.n}</b><small>${o.en||""}</small></div>
      <div class="stage" data-k="${k}"></div><div class="stage-tools"><button data-r="${k}">↺ 처음 상태로</button></div>
      <div class="opt-b"><div class="when"><b>이럴 때</b> ${o.when}</div><ul>${(o.good||[]).map(x=>`<li class="g">${x}</li>`).join("")}${(o.bad||[]).map(x=>`<li class="x">${x}</li>`).join("")}</ul></div></div>`).join("")}</div>
  <div class="card"><h4>🧭 판단 기준 (이럴 땐 이걸)</h4><ol class="rule">${g.rule.map(r=>`<li>${r}</li>`).join("")}</ol></div>
  ${g.trap?`<div class="card warnbox"><h4>⚠️ 흔한 실수</h4><p style="margin:0">${g.trap}</p></div>`:""}
  ${g.mine?`<div class="card"><h4>🛠 내 업무 도구에 적용하면</h4><p style="margin:0">${g.mine}</p></div>`:""}
  ${g.rel&&g.rel.length?`<div class="card"><h4>🔗 함께 보면 좋은 비교</h4><div class="rel">${g.rel.filter(id=>G.some(x=>x.id===id)).map(id=>`<button data-id="${id}">${esc(G.find(x=>x.id===id).title)}</button>`).join("")}</div></div>`:""}
  <div class="card memo"><h4>✍️ 내 메모</h4><textarea id="memo" placeholder="써 보니 어땠는지, 내 프로그램에선 어떻게 할지, 더 나은 방법 아이디어를 적어 두세요."></textarea><div class="hint">입력하면 자동 저장 (이 브라우저에만). 처음 화면에서 MD로 내보낼 수 있습니다.</div></div>
  <div class="pn">${prev?`<button data-id="${prev.id}">← ${prev.no}. ${esc(prev.title)}</button>`:"<span></span>"}${next?`<button data-id="${next.id}">${next.no}. ${esc(next.title)} →</button>`:"<span></span>"}</div>`;
  $$(".stage",main).forEach(s=>mountDemo(s, g.opts[+s.dataset.k]));
  $$("[data-r]",main).forEach(b=>b.onclick=()=>{ const s=$(`.stage[data-k="${b.dataset.r}"]`,main); const fresh=s.cloneNode(false); s.replaceWith(fresh); mountDemo(fresh, g.opts[+b.dataset.r]); });
  $$("[data-id]",main).forEach(b=>b.onclick=()=>go(b.dataset.id));
  $(".star",main).onclick=e=>{ STORE.fav[g.id]=!STORE.fav[g.id]; if(!STORE.fav[g.id]) delete STORE.fav[g.id]; save(); e.target.classList.toggle("on"); renderNav(); };
  const m=$("#memo"); m.value=STORE.memo[g.id]||"";
  let tm; m.oninput=()=>{ clearTimeout(tm); tm=setTimeout(()=>{ const v=m.value.trim(); if(v) STORE.memo[g.id]=m.value; else delete STORE.memo[g.id]; save(); renderNav(); },400); };
}

function boot(){
  const ci = id => CATS.findIndex(c=>c.id===id);
  G.sort((x,y)=>ci(x.cat)-ci(y.cat));   // 분류 순서대로 (같은 분류 안에선 등록 순서 유지)
  G.forEach((g,i)=>{ g.no = String(i+1).padStart(2,"0"); });
  $("#nav").innerHTML = `<div class="nav-top"><h1>UI 패턴 비교 도감</h1><div class="ver">${APP_VER} · ${G.length}개 주제 · 인터넷 없이 동작</div>
    <input id="q" type="search" placeholder="검색 (예: 삭제, 날짜, 표, 로딩)">
    <div class="nav-tools"><button data-f="all">전체</button><button data-f="fav">★ 즐겨찾기</button><button data-f="memo">✎ 메모 있음</button></div></div>
    <div class="nav-list"></div>`;
  $("#q").oninput = e => { query = e.target.value; renderNav(); };
  $$(".nav-tools button[data-f]").forEach(b=>b.onclick=()=>{ filter=b.dataset.f; renderNav(); });
  window.addEventListener("hashchange", ()=>{ const id=location.hash.slice(1); if(id!==cur) go(id,false); });
  document.addEventListener("keydown", e=>{
    if(e.target.matches("input,textarea,select")) return;
    if(e.key==="/"){ e.preventDefault(); $("#q").focus(); }
    const i = G.findIndex(g=>g.id===cur);
    if(e.key==="ArrowRight" && i<G.length-1) go(G[i+1].id);
    if(e.key==="ArrowLeft" && i>0) go(G[i-1].id);
    if(e.key==="ArrowLeft" && i===0) go("home");
  });
  go(decodeURIComponent(location.hash.slice(1))||"home", false);
}
