/* [부품 C12] 금액 구간별 장비 요약과 분류 목록 */
(function (EQ) {
  'use strict';
  const cat = EQ.cat, { S } = cat, { esc } = EQ.util, F = EQ.fmt;
  const $ = id => document.getElementById(id);
  const view = { state: '', sort: '', dir: 1, cards: false, mode: cat.life.mode() };
  const statusOf = r => cat.life.judge(r).state;
  const count = (rows, test) => rows.reduce((n, r) => n + (test(r) ? (r.qty || 1) : 0), 0);
  const compare = (a, b) => String(a).localeCompare(String(b), 'ko', { numeric: true });
  const columns = [
    ['cat1', '대분류', r => r.cat1 || '미분류'],
    ['cat2', '중분류', r => r.cat2 || '—'],
    ['cat3', '소분류', r => r.cat3 || r.name],
    ['code', '분류번호(외부용)', r => r.classCodeExt || '—'],
    ['buyYear', '구입년도', r => r.buyYear || '—'],
    ['state', '내구연한', r => statusOf(r) === '확인 필요' ? '—' : statusOf(r)],
    ['price', '금액(원)', cat.priceOf],
  ];

  function renderSummary() {
    const all = S.list;
    const rows = all.filter(r => !view.state || statusOf(r) === view.state);
    const column = columns.find(c => c[0] === view.sort);
    if (column) rows.sort((a, b) => view.dir * compare(column[2](a), column[2](b)));
    else if (cat.life.mode() === 'name') {
      const [major, middle, minor] = columns.slice(0, 3).map(c => c[2]);
      rows.sort((a, b) => compare(major(a), major(b)) || compare(middle(a), middle(b)) || compare(minor(a), minor(b)));
    }

    const kpi = (key, label, n, style) => `<button type="button" class="kpi ${style}" data-state="${key}" aria-pressed="${view.state === key}"><span>${label}</span><b>${n}대</b></button>`;
    const unknown = count(all, r => statusOf(r) === '확인 필요');
    $('sumKpi').innerHTML = `<div class="kpi k1"><span>장비 종류</span><b>${new Set(all.map(r => cat.life.kindOf(r))).size}종</b></div>`
      + kpi('', '대수', count(all, () => true), 'k2')
      + kpi('경과', '내구연한 경과', count(all, r => statusOf(r) === '경과'), 'k3')
      + kpi('이내', '내구연한 이내', count(all, r => statusOf(r) === '이내'), 'k4')
      + (unknown ? kpi('확인 필요', '확인 필요', unknown, 'k3') : '');

    const head = columns.map(([key, name]) => {
      const label = key === 'price' && S.basis === 'total' ? '총액(원)' : name;
      const active = view.sort === key;
      const direction = view.dir > 0 ? 'ascending' : 'descending';
      return `<th scope="col"${active ? ` aria-sort="${direction}"` : ''}><button type="button" class="th" data-col="${key}">${label}${active ? (view.dir > 0 ? ' ▲' : ' ▼') : ''}</button></th>`;
    }).join('');
    const body = rows.map(r => {
      const cells = columns.map(([key, , get]) => {
        const value = get(r);
        if (key === 'cat3') return `<td><button type="button" class="sum-item" aria-label="${esc(r.id + ' ' + r.name)}">${esc(value)}</button></td>`;
        return `<td>${esc(key === 'price' ? F.won(value) : String(value))}</td>`;
      }).join('');
      return `<tr data-uid="${esc(r.uid)}" class="${statusOf(r) === '경과' ? 'over' : ''}">${cells}</tr>`;
    }).join('');
    $('sumTable').innerHTML = `<p class="cnt">표시 ${count(rows, () => true)}대</p>
      <div class="sum-scroll"><table class="lftable"><thead><tr>${head}</tr></thead><tbody>${body
        || `<tr><td colspan="${columns.length}">조건에 맞는 장비가 없습니다.</td></tr>`}</tbody></table></div>`;
  }

  function priceSum() {
    const box = $('priceSum'), on = S.bucket != null && S.pmin == null && S.pmax == null;
    if (view.mode !== cat.life.mode()) {
      view.mode = cat.life.mode();
      view.sort = '';
    }
    $('browseOptions').hidden = $('results').hidden = on && !view.cards;
    if (!on) {
      box.innerHTML = '';
      view.state = view.sort = '';
      return;
    }
    box.innerHTML = `<div class="psum"><div class="psum-h"><h3>${esc(cat.BUCKETS[S.bucket].label)} 장비</h3>${cat.life.modeSelect()}</div>
      <div id="sumKpi" class="kpis"></div>
      <label class="sum-cards"><input type="checkbox" id="sumCards"${view.cards ? ' checked' : ''}> 사진 카드도 보기</label>
      <div id="sumTable"></div></div>`;
    renderSummary();
    $('sumCards').onchange = e => {
      view.cards = e.target.checked;
      $('browseOptions').hidden = $('results').hidden = !view.cards;
    };
  }

  cat.on('change', priceSum);
  $('priceSum').onclick = e => {
    const row = e.target.closest('[data-uid]');
    if (row) { cat.detail.openByUid(row.dataset.uid); return; }
    const sort = e.target.closest('[data-col]'), kpi = e.target.closest('[data-state]');
    if (sort) {
      view.dir = view.sort === sort.dataset.col ? -view.dir : 1;
      view.sort = sort.dataset.col;
      renderSummary();
      $('priceSum').querySelector(`[data-col="${view.sort}"]`).focus();
    }
    if (kpi) {
      view.state = kpi.dataset.state;
      renderSummary();
      $('priceSum').querySelector(`[data-state="${view.state}"]`).focus();
    }
  };
})(window.EQ = window.EQ || {});
