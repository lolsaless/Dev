/* 20_정보창.js — 지점을 눌렀을 때 뜨는 정보 창
   전체 구조: 문서/부품설계도.md */
/* ───────────── 정보 창 ───────────── */
function tagsFor(o) {
  return '<div class="pp-tags">' + (o.tab ? '<span class="tag" style="background:' + tabColor(o.tab) + ';color:#fff">' + esc(o.tab) + '</span>' : '') +
    '<span class="tag gray">' + esc(o.mb || '중권역 미상') + '</span>' + (o.sys ? '<span class="tag gray">' + esc(o.sys) + ' 수계</span>' : '') + (o.check ? '<span class="tag chk">확인 필요</span>' : '') + (o.edited ? '<span class="tag edit">위치·이름 고침</span>' : '') + '</div>';
}
const inPlan = u => S.plan.items.some(it => it.u === u);
function tripBtn(o) { const on = inPlan(o.uid); return '<button data-trip="' + o.uid + '"' + (on ? ' class="on"' : '') + '>' + (on ? '✓ 출장 계획에 있음' : '＋ 출장 계획') + '</button>'; }
function symBtn(o) { return '<button data-sym="' + o.uid + '">심볼</button>' + (o.uid.startsWith('pt:') ? '<button data-loc="' + o.uid + '">위치·이름</button>' : ''); }
function addrRows(o) {
  const ex = exactAddr(o);
  return '<tr><td>주소</td><td>' + esc(ex || o.addr || '(주소 없음)') + (ex && o.ax.x ? ' <span class="ck">측정망 지명과 다름 · 확인</span>' : '') + (ex && o.addr && o.addr !== ex ? '<br><span class="pp-sub">측정망 표기: ' + esc(o.addr) + '</span>' : '') + '</td></tr>';
}

function wqPopup(p) {
  const it = DATA.meta.wqItems, rec = p.rec || [], last = rec.slice(-6).reverse();
  const sel = wqPopup.item || 'TOC', k = it.indexOf(sel);
  const g = GRADE[sel] ? GRADE[sel].map((v, i) => ({v, c: GRADE.colors[i + 1]})).filter((_, i) => i >= 1 && i <= 3) : null;
  const yrs = Object.keys(p.yr || {}).slice(-6);
  let h = '<div class="pp"><div class="pp-h">' + esc(p.n) + '</div><div class="pp-sub">물환경 측정망 ' + esc(p.code) + ' · ' + esc(p.cat || '') + ' · ' + esc(p.org || '') + '</div>' + tagsFor(p) +
    '<table class="kv">' + addrRows(p) + (p.mbOff && p.mbOff !== p.mb ? '<tr><td>측정망 중권역</td><td>' + esc(p.mbOff) + '</td></tr>' : '') +
    '<tr><td>최근 측정</td><td>' + esc(lastDate(p) || '없음') + '</td></tr><tr><td>좌표</td><td>' + p.lat + ', ' + p.lon + '</td></tr>' + (p.note ? '<tr><td>비고</td><td>' + esc(p.note) + '</td></tr>' : '') + '</table>';
  if (rec.length) {
    h += '<div class="seg" data-wqitem>' + ['TOC', 'BOD', 'T-P', 'T-N', 'SS', 'COD'].map(x => '<button data-i="' + x + '"' + (x === sel ? ' class="active"' : '') + '>' + x + '</button>').join('') + '</div>' +
      spark(rec.map(r => r[0]), rec.map(r => r[k + 1]), {lines: g, color: '#1d5ba3'}) +
      '<table><tr><th>검사일</th>' + ['TOC', 'BOD', 'T-P', 'T-N', 'SS'].map(x => '<th>' + x + '</th>').join('') + '</tr>' +
      last.map(r => '<tr><td>' + r[0] + '</td>' + ['TOC', 'BOD', 'T-P', 'T-N', 'SS'].map(x => { const v = r[it.indexOf(x) + 1], gi = gradeOf(x, v); return '<td' + (gi != null ? ' class="g' + (gi + 1) + '"' : '') + '>' + fmt(v, x === 'T-P' ? 3 : 2) + '</td>'; }).join('') + '</tr>').join('') + '</table>';
    if (yrs.length) h += '<table><tr><th>연평균</th>' + ['TOC', 'BOD', 'T-P', 'T-N'].map(x => '<th>' + x + '</th>').join('') + '</tr>' + yrs.map(y => '<tr><td>' + y + '</td>' + ['TOC', 'BOD', 'T-P', 'T-N'].map(x => '<td>' + fmt(p.yr[y][it.indexOf(x)], x === 'T-P' ? 3 : 2) + '</td>').join('') + '</tr>').join('') + '</table>';
    h += '<div class="note">단위 mg/L. 점선 = 생활환경기준 Ⅰb·Ⅱ·Ⅲ 경계. 색 = 등급. 자료: 물환경 측정망(' + esc(DATA.meta.wqLast) + '까지)</div>';
  } else h += '<div class="chkbox">최근 측정값이 없습니다.</div>';
  return h + '<div class="links">' + tripBtn(p) + symBtn(p) + links(p) + '</div></div>';
}
function tmsPopup(t) {
  const tm = t.tm, sel = tmsPopup.item || 'TOC';
  let h = '<div class="pp"><div class="pp-h">' + esc(t.n) + ' 수질자동측정소</div><div class="pp-sub">하천 수질자동측정망(하천 TMS)' + (t.kind ? ' · 조사지점' : '') + '</div>' + tagsFor(t) +
    '<table class="kv">' + addrRows(t) + '<tr><td>좌표</td><td>' + t.lat + ', ' + t.lon + '</td></tr>' +
    (t.note ? '<tr><td>비고</td><td>' + esc(t.note) + '</td></tr>' : '') + '</table>';
  if (tm) {
    const keys = ['TOC', 'TN', 'TP', 'DO', 'pH', 'EC', '수온', '탁도'].filter(k => tm[k] && tm[k].some(v => v != null));
    const k = keys.includes(sel) ? sel : keys[0];
    h += '<div class="seg" data-tmsitem>' + keys.map(x => '<button data-i="' + x + '"' + (x === k ? ' class="active"' : '') + '>' + x + '</button>').join('') + '</div>' +
      spark(tm.m, tm[k], {color: '#7c3aed'}) +
      '<table><tr><th>월</th>' + ['TOC', 'TN', 'TP', 'DO', 'pH'].map(x => '<th>' + x + '</th>').join('') + '</tr>' +
      tm.m.slice(-4).reverse().map((m, i) => { const j = tm.m.length - 1 - i; return '<tr><td>' + m + '</td>' + ['TOC', 'TN', 'TP', 'DO', 'pH'].map(x => '<td>' + fmt((tm[x] || [])[j], x === 'TP' ? 3 : 2) + '</td>').join('') + '</tr>'; }).join('') + '</table>' +
      '<div class="note">월평균(일자료 평균). 자료 ' + tm.first + ' ~ ' + tm.last + '. EC μS/cm, 나머지 mg/L·℃·NTU</div>';
  } else h += '<div class="chkbox">이 측정소의 측정 자료가 01_자료에 없습니다.</div>';
  return h + '<div class="links">' + tripBtn(t) + symBtn(t) + links(t) + '</div></div>';
}
function plantPopup(p) {
  const per = DATA.meta.periods, Lr = (p.L || {})[per[0]];
  let h = '<div class="pp"><div class="pp-h">' + esc(p.n) + '</div><div class="pp-sub">' + esc(p.t) + ' · ' + esc(p.sg) + (p.code ? ' · TMS ' + esc(p.code) : '') + '</div>' +
    '<div class="pp-tags"><span class="tag gray">' + esc(p.mb) + '</span>' + (p.check ? '<span class="tag chk">확인 필요</span>' : '') + '</div>' +
    (p.check ? '<div class="chkbox">중권역 확인 필요: ' + esc(p.how) + '</div>' : '') +
    '<table class="kv"><tr><td>주소</td><td>' + esc(p.addr || '(주소 없음)') + '</td></tr>' +
    (p.cap ? '<tr><td>시설용량</td><td>' + fmt(p.cap, 0) + ' m³/일' + (Lr && Lr[0] ? ' (최근 12개월 가동률 ' + fmt(100 * Lr[0] / p.cap, 0) + '%)' : '') + '</td></tr>' : '') +
    (p.proc ? '<tr><td>처리공법</td><td>' + esc(p.proc) + '</td></tr>' : '') + (p.start ? '<tr><td>가동개시</td><td>' + esc(p.start) + '</td></tr>' : '') +
    '<tr><td>좌표</td><td>' + p.lat + ', ' + p.lon + '</td></tr></table>';
  const rows = per.filter(k => (p.L || {})[k]);
  if (rows.length) {
    h += '<table><tr><th>기간 평균</th><th>방류량</th><th>TOC</th><th>TN</th><th>TP</th></tr>' +
      rows.map(k => { const v = p.L[k]; return '<tr><td>' + esc(k) + '</td><td>' + fmt(v[0], 0) + '</td><td>' + fmt(v[5], 2) + '</td><td>' + fmt(v[7], 2) + '</td><td>' + fmt(v[8], 3) + '</td></tr>'; }).join('') + '</table>' +
      '<div class="note">방류량 m³/일, 농도 mg/L(방류량 가중). 마지막 자료 ' + esc(p.last) + '</div>' + spark(p.m.m, p.m.TOC, {color: '#475569'});
  } else h += '<div class="chkbox">TMS 자료가 없습니다.</div>';
  return h + '<div class="links">' + tripBtn(p) + links(p) + '</div></div>';
}
map.on('popupopen', e => {
  const el = e.popup.getElement(); if (!el) return;
  el.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => copyText(b.dataset.copy));
  el.querySelectorAll('[data-trip]').forEach(b => b.onclick = ev => { ev.stopPropagation(); toggleTrip(b.dataset.trip); reopen(e.popup); });
  el.querySelectorAll('[data-sym]').forEach(b => b.onclick = ev => { ev.stopPropagation(); openSym(b.dataset.sym); });
  el.querySelectorAll('[data-loc]').forEach(b => b.onclick = ev => { ev.stopPropagation(); openLoc(b.dataset.loc); });
  el.querySelectorAll('[data-wqitem] button').forEach(b => b.onclick = () => { wqPopup.item = b.dataset.i; reopen(e.popup); });
  el.querySelectorAll('[data-tmsitem] button').forEach(b => b.onclick = () => { tmsPopup.item = b.dataset.i; reopen(e.popup); });
});
// 창 안 단추를 누른 직후 같은 클릭이 지도로 전달돼 창이 다시 닫히는 문제를 피하려고 한 박자 뒤에 다시 연다.
function reopen(pp) { const src = pp._source; if (!src) return; setTimeout(() => { src.closePopup(); src.openPopup(); }, 30); }
