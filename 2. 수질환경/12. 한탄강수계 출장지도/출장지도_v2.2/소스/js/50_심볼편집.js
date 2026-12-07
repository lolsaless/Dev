/* 50_심볼편집.js — 심볼 편집 창
   전체 구조: 문서/부품설계도.md */
/* ───────────── 심볼 편집 ───────────── */
function symRow(key, label, o, colorOptional) {
  return '<div class="sym-row" data-key="' + key + '"><span class="sym-prev">' + shapeSvg(o.shape, o.color || '#94a3b8', 22) + '</span><span class="sym-lab">' + label + '</span>' +
    '<select data-f="shape">' + Object.entries(SHAPES).map(([k, v]) => '<option value="' + k + '"' + (o.shape === k ? ' selected' : '') + '>' + v + '</option>').join('') + '</select>' +
    '<input type="color" data-f="color" value="' + (o.color || '#94a3b8') + '"' + (colorOptional && !o.color ? ' data-auto="1" title="비워 두면 하천 묶음 색"' : '') + '>' +
    '<input type="range" data-f="size" min="6" max="44" value="' + o.size + '"><span class="sym-size">' + o.size + 'px</span>' +
    (key.startsWith('over:') ? '<button class="chip-btn danger" data-del="' + key.slice(5) + '">지우기</button>' : '') + '</div>';
}
function renderSymBody(focusUid) {
  let h = '<h4>조사지점 (하천 묶음별)</h4>' + TABS.map(t => symRow('tab:' + t, esc(t), SYM.cat['tab:' + t])).join('') +
    '<h4>그 밖의 표식</h4>' + symRow('tmsSurvey', '자동측정소(조사지점)', SYM.cat.tmsSurvey, true) + symRow('tmsRef', '참고 자동측정소', SYM.cat.tmsRef) + symRow('plant', '처리시설', SYM.cat.plant) +
    '<h4>흐름선·글자</h4><div class="sym-row"><span class="sym-lab">흐름선 굵기</span><input type="range" id="flowW" min="1" max="10" step=".5" value="' + SYM.flow.width + '"><span class="sym-size">' + SYM.flow.width + 'px</span>' +
    '<label><input type="checkbox" id="flowArrow"' + (SYM.flow.arrows ? ' checked' : '') + '> 방향 화살표</label></div>' +
    '<div class="sym-row"><span class="sym-lab">지점 이름 글자</span><input type="range" id="labelSz" min="9" max="18" value="' + SYM.label + '"><span class="sym-size">' + SYM.label + 'px</span></div>' +
    '<h4>지점별 따로 정하기 <span class="pp-sub">(묶음 설정보다 먼저 적용)</span></h4>';
  h += Object.keys(SYM.over).filter(u => IDX[u]).map(u => symRow('over:' + u, esc(IDX[u].n), symFor(IDX[u]))).join('') || '<div class="pp-sub">없음. 지도에서 지점을 누르고 창의 <b>심볼</b> 단추를 누르면 여기에 생깁니다.</div>';
  $('#symBody').innerHTML = h;
  $('#symBody').querySelectorAll('.sym-row[data-key]').forEach(row => {
    const key = row.dataset.key;
    const tgt = () => key.startsWith('over:') ? SYM.over[key.slice(5)] : SYM.cat[key];
    row.querySelectorAll('[data-f]').forEach(inp => inp.oninput = () => {
      const f = inp.dataset.f; tgt()[f] = f === 'size' ? +inp.value : inp.value; if (f === 'color') inp.removeAttribute('data-auto');
      const o = tgt(); row.querySelector('.sym-prev').innerHTML = shapeSvg(o.shape, o.color || '#94a3b8', 22); const sz = row.querySelector('.sym-size'); if (sz) sz.textContent = o.size + 'px';
      symChanged();
    });
    const del = row.querySelector('[data-del]'); if (del) del.onclick = () => { delete SYM.over[del.dataset.del]; symChanged(); renderSymBody(); };
  });
  $('#flowW').oninput = e => { SYM.flow.width = +e.target.value; e.target.nextElementSibling.textContent = SYM.flow.width + 'px'; symChanged(); };
  $('#flowArrow').onchange = e => { SYM.flow.arrows = e.target.checked; symChanged(); };
  $('#labelSz').oninput = e => { SYM.label = +e.target.value; e.target.nextElementSibling.textContent = SYM.label + 'px'; symChanged(); };
  if (focusUid) { const r = $('#symBody').querySelector('[data-key="over:' + CSS.escape(focusUid) + '"]'); if (r) { r.scrollIntoView({block: 'center'}); r.classList.add('flash'); } }
}
let symTimer = null;
function symChanged() { saveSym(); clearTimeout(symTimer); symTimer = setTimeout(() => { drawPoints(); drawPlants(); drawFlows(); renderPoints(); renderPlants(); renderLegend(); }, 120); }
function openSym(uid) {
  if (uid && IDX[uid] && !SYM.over[uid]) { const s = symFor(IDX[uid]); SYM.over[uid] = {shape: s.shape, color: s.color, size: s.size}; saveSym(); }
  map.closePopup(); $('#symModal').hidden = false; renderSymBody(uid);
}
