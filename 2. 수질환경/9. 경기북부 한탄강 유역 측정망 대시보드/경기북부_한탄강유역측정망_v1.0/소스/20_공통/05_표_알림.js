/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   [20_공통/05_표_알림.js] 표 만들기·표 복사·알림·지점 고르기 목록
   하는 일 : 머리글 고정 표 HTML, 표를 탭 구분 글자로 복사(엑셀에 붙여넣기), 알림(toast), 묶음별 체크 목록(채수 지점·처리장·유량 관측소 공통)
   주요 이름: tableHtml, copyTable, copyText, toast, pickList
   이럴 때 고침: 표 복사 형식, 알림 표시 시간, 고르기 목록 모양·버튼
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
let toastTimer = null;
function toast(msg){ const t = $("toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2200); }
/* head: [글자 | {t, cls}], rows: [{cells:[글자|{t, cls, title}], cls, attr}] — 첫 칸은 <th>(왼쪽 고정) */
function tableHtml(head, rows, opt){
  opt = opt || {};
  const cell = (c, tag) => { const o = (c && typeof c === "object") ? c : {t: c};
    return `<${tag}${o.cls ? ` class="${o.cls}"` : ""}${o.title ? ` title="${esc(o.title)}"` : ""}>${o.html != null ? o.html : esc(o.t ?? "")}</${tag}>`; };
  const h = "<thead><tr>" + head.map(c => cell(c, "th")).join("") + "</tr></thead>";
  const b = "<tbody>" + rows.map(r => `<tr${r.cls ? ` class="${r.cls}"` : ""}${r.attr || ""}>` + r.cells.map((c, i) => cell(c, i === 0 && !opt.noLead ? "th" : "td")).join("") + "</tr>").join("") + "</tbody>";
  return `<table class="dt">${h}${b}</table>`;
}
function copyText(txt){
  const done = () => toast("복사했습니다 — 엑셀에 붙여넣기");
  if(navigator.clipboard && window.isSecureContext){ navigator.clipboard.writeText(txt).then(done, () => fallback()); } else fallback();
  function fallback(){ const ta = document.createElement("textarea"); ta.value = txt; document.body.appendChild(ta); ta.select();
    try{ document.execCommand("copy"); done(); }catch(e){ toast("복사하지 못했습니다"); } ta.remove(); }
}
function copyTable(id){
  const t = $(id) && $(id).querySelector("table"); if(!t){ toast("복사할 표가 없습니다"); return; }
  copyText([...t.rows].map(r => [...r.cells].map(c => c.innerText.replace(/\s+/g, " ").trim()).join("\t")).join("\n"));
}
/* 묶음별 체크 목록. groups: [{name, items:[{key, label, x(오른쪽 작은 글), off}]}], sel: Set, closed: {묶음:true}, color(key)→색|null */
function pickList(el, groups, sel, closed, color, onChange, tools){
  el.innerHTML = `<div class="ptools">${(tools || []).map((t, i) => `<button class="chip" data-t="${i}">${esc(t.label)}</button>`).join("")}</div>` +
    groups.map((g, gi) => { const on = g.items.filter(it => sel.has(it.key)).length;
      return `<div class="pgrp"><div class="ph" data-g="${gi}">${closed[g.name] ? "▸" : "▾"} ${esc(g.name)} <span class="n">${on ? on + "/" : ""}${g.items.length}</span></div>` +
        (closed[g.name] ? "" : g.items.map(it => { const c = sel.has(it.key) ? color(it.key) : null;
          return `<label class="pi${it.off ? " off" : ""}"><input type="checkbox" data-k="${esc(it.key)}"${sel.has(it.key) ? " checked" : ""}><span class="dot" style="${c ? "background:" + c : ""}"></span>${esc(it.label)}<span class="x">${esc(it.x || "")}</span></label>`; }).join("")) + "</div>"; }).join("");
  el.querySelectorAll("input[data-k]").forEach(cb => cb.onchange = () => { const k = cb.dataset.k; cb.checked ? sel.add(k) : sel.delete(k); onChange(); });
  el.querySelectorAll(".ph").forEach(h => h.onclick = e => { const g = groups[+h.dataset.g];
    if(e.altKey || e.shiftKey){ const all = g.items.every(it => sel.has(it.key)); g.items.forEach(it => all ? sel.delete(it.key) : sel.add(it.key)); }
    else closed[g.name] = !closed[g.name];
    onChange(); });
  el.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { tools[+b.dataset.t].fn(); onChange(); });
}
/* 버튼 묶음(seg): 값 목록 → 버튼, 누르면 onPick(값) */
function segFill(id, list, cur, onPick, dis){
  const el = $(id);
  el.innerHTML = list.map(o => `<button data-v="${esc(o.k)}" aria-pressed="${o.k === cur}"${dis && dis(o.k) ? " disabled" : ""}${o.title ? ` title="${esc(o.title)}"` : ""}>${esc(o.n)}</button>`).join("");
  el.querySelectorAll("button").forEach(b => b.onclick = () => onPick(b.dataset.v));
}
function segMark(id, cur){ $(id).querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === cur)); }
