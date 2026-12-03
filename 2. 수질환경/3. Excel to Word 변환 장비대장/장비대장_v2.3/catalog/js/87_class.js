/* [부품 C12] '장비 분류' 탭과 고가장비 요약 띠 */
(function (EQ) {
  'use strict';
  const cat = EQ.cat, { S } = cat, { esc } = EQ.util, F = EQ.fmt, CFG = EQ.CONFIG;
  const $ = id => document.getElementById(id);
  let picked = '';
  const state = r => cat.life.judge(r).state;
  const count = (rs, f) => rs.filter(f).reduce((a, r) => a + (r.qty || 1), 0);
  const row = (cells, attr) => `<tr ${attr || ''}>${cells.map(c => `<td>${esc(String(c ?? ''))}</td>`).join('')}</tr>`;
  const tbl = (head, body) => `<div style="overflow:auto"><table class="lftable"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
  const items = rs => tbl(['관리번호', '물품명', '구입년도', '내용연수', '초과', '내구연한', '금액(원)'],
    rs.map(r => { const j = cat.life.judge(r); return row([r.id, r.name, r.buyYear, r.life, j.over, j.state, F.won(r.price)], `data-uid="${esc(r.uid)}"`); }).join(''));

  function render() {
    const L = cat.R.filter(r => CFG.life.reportSheets.includes(r.sheet)), sm = cat.life.summarize(new Date().getFullYear(), CFG.life.threshold);
    const nums = rs => [count(rs, () => true), count(rs, r => r.price >= CFG.life.threshold), count(rs, r => state(r) === '경과'), count(rs, r => state(r) === '이내')];
    let body = '';
    const byCode = cat.life.mode() === 'code';
    if (byCode) sm.kinds.forEach(k => { body += row([k.code, k.pname, ...nums(L.filter(r => cat.life.kindOf(r) === k.name))], `data-kind="${esc(k.name)}"`); });
    else [...new Set(sm.kinds.map(k => k.cat1))].forEach(g => {
      const inG = L.filter(r => (r.cat1 || '미분류') === g);
      body += row([g, '', `${sm.kinds.filter(k => k.cat1 === g).length}종`, ...nums(inG)], 'class="sub"');
      sm.kinds.filter(k => k.cat1 === g).forEach(k => { body += row(['', k.cat2, k.name, ...nums(L.filter(r => cat.life.kindOf(r) === k.name))], `data-kind="${esc(k.name)}"`); });
    });
    body += row(byCode ? ['합계', `${sm.kinds.length}종`, ...nums(L)] : ['합계', '', `${sm.kinds.length}종`, ...nums(L)], 'class="sub"');
    const sel = L.filter(r => cat.life.kindOf(r) === picked);
    if (sel.length) {
      const key = `data-kind="${esc(picked)}"`, at = body.indexOf(key), end = body.indexOf('</tr>', at) + 5;
      if (at >= 0) body = body.slice(0, at) + 'class="on" ' + body.slice(at, end) + `<tr class="open"><td colspan="${byCode ? 6 : 7}"><h3>${esc(picked)} · ${sel.length}대</h3>${items(sel)}</td></tr>` + body.slice(end);
    }
    $('classBody').innerHTML = `<div class="cls"><p>${cat.life.modeSelect()}</p><p>줄을 누르면 바로 아래에 장비가 펼쳐지고, 한 번 더 누르면 접힙니다. 물품명 분류는 ‘엑셀 원본 → ${esc(CFG.classSheet)}’ 시트에서 고칩니다.</p>`
      + tbl([...(byCode ? ['물품분류번호', '품명'] : ['대분류', '중분류', '소분류']), '대수', '500만원 이상', '경과', '이내'], body) + '</div>';
  }
  function priceSum() {
    const box = $('priceSum');
    if (S.bucket == null || S.pmin != null || S.pmax != null) { box.innerHTML = ''; return; }
    const L = S.list, over = L.filter(r => state(r) === '경과'), unk = count(L, r => state(r) === '확인 필요');
    const n = (v, t) => `<div>${t}<b>${v}</b></div>`;
    box.innerHTML = `<div class="psum">${cat.life.modeSelect()}<div class="nums">${n(new Set(L.map(cat.life.kindOf)).size + '종', esc(cat.BUCKETS[S.bucket].label) + ' 장비 종류')}${n(count(L, () => true) + '대', '대수')}${n(over.length + '대', '내구연한 경과')}${n(count(L, r => state(r) === '이내') + '대', '내구연한 이내')}${unk ? n(unk + '대', '확인 필요') : ''}</div>`
      + (over.length ? `<h4>내구연한이 지난 장비</h4>${items(over)}` : '<p>내구연한이 지난 장비가 없습니다.</p>') + '</div>';
  }
  cat.on('change', priceSum);
  cat.on('kindmode', () => { picked = ''; if (!$('viewClass').hidden) render(); });
  const click = e => { const t = e.target.closest('[data-uid]'); if (t) { cat.detail.openByUid(t.dataset.uid, true); return true; } return false; };
  $('priceSum').onclick = click;
  $('classBody').onclick = e => { if (click(e)) return; const k = e.target.closest('[data-kind]'); if (k) { picked = picked === k.dataset.kind ? '' : k.dataset.kind; render(); } };
  cat.classView = { render };
  priceSum();
})(window.EQ = window.EQ || {});
