/* [부품 C10] 내구연한·요구자료 — 판정, 집계 창, 엑셀 보내기
 *  판정(연도 기준): 초과 = 기준연도 - (구입년도 + 내용연수), 1 이상이면 '경과'. 값이 없으면 '확인 필요'. */
(function (EQ) {
  'use strict';
  const cat = EQ.cat, CFG = EQ.CONFIG, { esc } = EQ.util;
  const $ = id => document.getElementById(id);
  const thisYear = new Date().getFullYear();

  function judge(r, year) {
    if (r.life == null || !r.buyYear) return { over: null, state: '확인 필요', end: null };
    const end = r.buyYear + r.life, over = Math.max(0, (year || thisYear) - end);
    return { over, state: over > 0 ? '경과' : '이내', end };
  }
  const needsCheck = r => !!(r.lifeIssue || r.classNote);
  const noteOf = r => [r.lifeIssue, r.classNote].filter(Boolean).join(' / ');
  // 장비 종류를 세는 기준: 'code'=물품분류번호(내부, 기본값), 'ext'=물품분류번호(외부 보고용), 'name'=물품명(장비분류 시트 소분류)
  const MODE_KEY = 'eq-kind-mode', MODES = { code: '분류번호(내부)', ext: '분류번호(외부)', name: '물품명' };
  let mode = 'code';
  try { const m = localStorage.getItem(MODE_KEY); if (MODES[m]) mode = m; } catch (e) { /* 저장 불가 */ }
  const codeOf = (r, m) => ((m || mode) === 'ext' ? [r.classCodeExt, r.classNameExt] : [r.classCode, r.className]);
  const kindOf = (r, m) => { if ((m || mode) === 'name') return r.cat3 || r.name; const [c, n] = codeOf(r, m); return c ? `${c} ${n || r.name}` : `번호 없음: ${r.name}`; };
  const modeSelect = () => `<div class="kseg" role="group" aria-label="종류 기준"><span>종류 기준</span>${Object.entries(MODES).map(([v, t]) => `<button type="button" data-kindmode="${v}" aria-pressed="${v === mode}">${t}</button>`).join('')}</div>`;
  document.addEventListener('click', e => {
    const b = e.target.closest('button[data-kindmode]');
    if (!b || b.dataset.kindmode === mode) return;
    const scope = b.closest('#lfMode, #priceSum');
    mode = b.dataset.kindmode;
    try { localStorage.setItem(MODE_KEY, mode); } catch (err) { /* 저장 불가 */ }
    cat.emit('change'); cat.emit('kindmode');
    scope?.querySelector('[data-kindmode][aria-pressed="true"]')?.focus();
  });
  function summarize(year, threshold, m) {
    const by = m || mode;
    const list = cat.R.filter(r => CFG.life.reportSheets.includes(r.sheet));
    const blank = () => ({ n: 0, high: 0, over: 0, in: 0, unk: 0, highOver: 0, highIn: 0, highUnk: 0 });
    const total = blank(), kinds = new Map();
    for (const r of list) {
      const j = judge(r, year), q = r.qty || 1, high = r.price != null && r.price >= threshold;
      const key = kindOf(r, by);
      if (!kinds.has(key)) kinds.set(key, Object.assign(blank(), { cat1: r.cat1 || '미분류', cat2: r.cat2 || '미분류', name: key, code: codeOf(r, by)[0] || '', pname: codeOf(r, by)[1] || r.name, ids: [] }));
      const k = kinds.get(key); k.ids.push(r.id);
      for (const t of [total, k]) {
        t.n += q; if (high) t.high += q;
        const f = j.state === '경과' ? ['over', 'highOver'] : j.state === '이내' ? ['in', 'highIn'] : ['unk', 'highUnk'];
        t[f[0]] += q; if (high) t[f[1]] += q;
      }
    }
    const order = [...CFG.classOrder, ...[...kinds.values()].map(k => k.cat1)];
    const rows = [...kinds.values()].sort((a, b) => by !== 'name' ? a.name.localeCompare(b.name, 'ko') : order.indexOf(a.cat1) - order.indexOf(b.cat1) || a.cat2.localeCompare(b.cat2, 'ko') || a.name.localeCompare(b.name, 'ko'));
    return { list, total, kinds: rows, highKinds: rows.filter(k => k.high).length };
  }
  const summaryRows = S => { const T = S.total; return [['장비 종류(종)', S.kinds.length, S.highKinds], ['장비 대수(대)', T.n, T.high],
    ['내구연한 경과(대)', T.over, T.highOver], ['내구연한 이내(대)', T.in, T.highIn], ['확인 필요(대)', T.unk, T.highUnk]]; };

  const defaultAmount = CFG.life.threshold / 10000;
  const formatAmount = amount => amount.toLocaleString('ko-KR', { maximumFractionDigits: 4 });
  const thresholdLabel = threshold => `${formatAmount(threshold / 10000)}만 원 이상`;
  $('lfPresets').insertAdjacentHTML('beforeend', [...new Set([defaultAmount, 500, 1000, 2000])].map(amount =>
    `<label><input type="radio" name="lfAmount" value="${amount}"${amount === defaultAmount ? ' checked' : ''}><span>${formatAmount(amount)}만 원</span></label>`
  ).join('') + '<label><input type="radio" name="lfAmount" value="custom" aria-controls="lfCustom"><span>기타</span></label>');

  const values = () => {
    const option = $('life').querySelector('[name="lfAmount"]:checked').value;
    const man = $('lfMan'), custom = option === 'custom';
    const amount = custom ? man.valueAsNumber : Number(option);
    const threshold = Math.round(amount * 10000);
    const valid = (!custom || man.validity.valid) && Number.isSafeInteger(threshold);
    return { year: +$('lfYear').value || thisYear, threshold: valid ? threshold : null };
  };
  const table = (head, rows) => `<div style="overflow:auto"><table class="lftable"><thead><tr>${head.map(h => `<th>${esc(String(h))}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(String(c ?? ''))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  function render() {
    $('lfMode').innerHTML = modeSelect();
    const { year, threshold } = values();
    $('lfExport').disabled = threshold == null;
    if (threshold == null) {
      $('lfResult').innerHTML = '<p role="status">0 이상의 금액을 입력하세요. 만원 기준 소수점 넷째 자리까지 입력할 수 있습니다.</p>';
      return;
    }
    const S = summarize(year, threshold), label = thresholdLabel(threshold);
    const check = S.list.filter(needsCheck);
    $('lfResult').innerHTML = `<h4>요약 (${esc(CFG.life.reportSheets.join(', '))})</h4>` + table(['항목', '전체', label], summaryRows(S))
      + `<h4>${MODES[mode]}별</h4>` + (mode !== 'name'
        ? table(['물품분류번호', '품명(분류번호 기준)', '대수', label, '경과', '이내'], S.kinds.map(k => [k.code, k.pname, k.n, k.high, k.over, k.in]))
        : table(['대분류', '중분류', '소분류', '대수', label, '경과', '이내'], S.kinds.map(k => [k.cat1, k.cat2, k.name, k.n, k.high, k.over, k.in])))
      + (check.length ? `<details style="margin-top:16px"><summary>따로 확인할 장비 ${check.length}대 보기</summary>${table(['관리번호', '물품명', '내용'], check.map(r => [r.id, r.name, noteOf(r)]))}</details>` : '');
  }
  const show = on => { $('life').classList.toggle('show', on); $('life').setAttribute('aria-hidden', String(!on)); document.body.style.overflow = on ? 'hidden' : ''; };
  function open() {
    $('lfYear').value = $('lfYear').value || thisYear;
    render(); show(true);
  }
  $('btnLife').onclick = open;
  $('life').addEventListener('click', e => { if (e.target === $('life') || e.target.closest('[data-close]')) show(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('life').classList.contains('show')) show(false); });
  $('lfYear').oninput = $('lfMan').oninput = render;
  $('life').addEventListener('change', e => {
    if (e.target.name !== 'lfAmount') return;
    const custom = e.target.value === 'custom';
    $('lfCustom').hidden = !custom;
    $('lfMan').disabled = !custom;
    render();
    if (custom) $('lfMan').focus();
  });
  $('lfExport').onclick = () => {
    const { year, threshold } = values();
    if (threshold == null) return;
    cat.lifeExport(year, threshold, $('lfCheck').checked).catch(e => cat.toast('내보내기 실패: ' + e.message));
  };
  cat.on('kindmode', () => { if ($('life').classList.contains('show')) render(); });
  cat.life = { codeOf, judge, summarize, needsCheck, noteOf, kindOf, open, modeSelect, thresholdLabel, mode: () => mode, modeName: () => MODES[mode] };
})(window.EQ = window.EQ || {});
