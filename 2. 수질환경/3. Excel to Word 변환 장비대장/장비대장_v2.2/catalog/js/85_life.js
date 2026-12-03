/* [부품 C10] 내구연한·요구자료 — 판정, 집계 창, 엑셀 보내기
 *  판정(연도 기준): 초과 = 기준연도 - (구입년도 + 내용연수), 1 이상이면 '경과'. 값이 없으면 '확인 필요'. */
(function (EQ) {
  'use strict';
  const cat = EQ.cat, U = EQ.util, F = EQ.fmt, CFG = EQ.CONFIG, { esc } = U;
  const $ = id => document.getElementById(id);
  const thisYear = new Date().getFullYear();

  function judge(r, year) {
    if (r.life == null || !r.buyYear) return { over: null, state: '확인 필요', end: null };
    const end = r.buyYear + r.life, over = Math.max(0, (year || thisYear) - end);
    return { over, state: over > 0 ? '경과' : '이내', end };
  }
  const isRemapped = r => !!r.kindCode && r.kindCode !== r.classCode;
  const needsCheck = r => !!(r.lifeIssue || isRemapped(r) || r.classMemo);
  const noteOf = r => [r.lifeIssue, isRemapped(r) ? `분류용번호 ${r.kindCode} 적용(등록번호 ${r.classCode} ${r.className})` : '', r.classMemo].filter(Boolean).join(' / ');

  function summarize(year, threshold) {
    const list = cat.R.filter(r => CFG.life.reportSheets.includes(r.sheet));
    const blank = () => ({ n: 0, high: 0, over: 0, in: 0, unk: 0, highOver: 0, highIn: 0, highUnk: 0 });
    const total = blank(), kinds = new Map();
    for (const r of list) {
      const j = judge(r, year), q = r.qty || 1, high = r.price != null && r.price >= threshold;
      const key = r.kindCode || r.name;
      if (!kinds.has(key)) kinds.set(key, Object.assign(blank(), { code: r.kindCode, name: r.kindName || r.name, ids: [] }));
      const k = kinds.get(key); k.ids.push(r.id);
      for (const t of [total, k]) {
        t.n += q; if (high) t.high += q;
        const f = j.state === '경과' ? ['over', 'highOver'] : j.state === '이내' ? ['in', 'highIn'] : ['unk', 'highUnk'];
        t[f[0]] += q; if (high) t[f[1]] += q;
      }
    }
    const rows = [...kinds.values()].sort((a, b) => String(a.code).localeCompare(String(b.code)));
    return { list, total, kinds: rows, highKinds: rows.filter(k => k.high).length };
  }
  const summaryRows = S => { const T = S.total; return [['장비 종류(종)', S.kinds.length, S.highKinds], ['장비 대수(대)', T.n, T.high],
    ['내구연한 경과(대)', T.over, T.highOver], ['내구연한 이내(대)', T.in, T.highIn], ['확인 필요(대)', T.unk, T.highUnk]]; };

  async function exportXlsx(year, threshold) {
    const S = summarize(year, threshold), label = `${F.won(threshold)}원 이상`;
    const sum = [['항목', '전체', label], ...summaryRows(S), ['기준연도', year], ['대상 시트', CFG.life.reportSheets.join(', ')],
      ['판정 방법', '기준연도 - (구입년도 + 내용연수) ≥ 1 이면 경과'], ['금액 기준', '내부금액(원) 단가']];
    const kinds = [['분류번호', '장비 종류(품명)', '대수', label, '경과', '이내', '확인 필요', '관리번호'],
      ...S.kinds.map(k => [String(k.code || ''), k.name, k.n, k.high, k.over, k.in, k.unk, k.ids.join(', ')])];
    const head = ['관리번호', '구입일련번호', '물품명', '등록 분류번호', '등록 분류 품명', '분류용번호', '장비 종류', '구입년도', '내용연수', '만료연도', '초과 경과년수', '내구연한', '수량', '내부금액(원)', label, '확인 사항'];
    const row = r => { const j = judge(r, year); return [r.id, r.serial, r.name, r.classCode, r.className, r.kindCode, r.kindName, String(r.buyYear || ''), r.life, String(j.end || ''), j.over, j.state, r.qty || 1, r.price, r.price >= threshold ? 'O' : '', noteOf(r)]; };
    const widths = [13, 18, 28, 13, 24, 13, 24, 9, 9, 9, 11, 9, 6, 14, 14, 60];
    const blob = await EQ.xlsxWrite([
      { name: '요약', rows: sum, widths: [20, 44, 18] },
      { name: '종류별', rows: kinds, widths: [12, 30, 7, 16, 7, 7, 9, 60] },
      { name: '장비목록', rows: [head, ...S.list.map(row)], widths },
      { name: '확인필요', rows: [head, ...S.list.filter(needsCheck).map(row)], widths },
    ]);
    U.download(blob, `장비내구연한현황_${U.stamp()}.xlsx`);
    cat.toast(`내구연한 현황 ${S.list.length}대를 엑셀로 저장했습니다.`);
  }

  const values = () => {
    const man = $('lfMan').value;
    return { year: +$('lfYear').value || thisYear, threshold: man === '' ? CFG.life.threshold : +man * 10000 };
  };
  const table = (head, rows) => `<div style="overflow:auto"><table class="lftable"><thead><tr>${head.map(h => `<th>${esc(String(h))}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(String(c ?? ''))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  function render() {
    const { year, threshold } = values(), S = summarize(year, threshold), label = `${F.won(threshold / 10000)}만원 이상`;
    const check = S.list.filter(needsCheck);
    $('lfResult').innerHTML = `<h4>요약 (${esc(CFG.life.reportSheets.join(', '))})</h4>` + table(['항목', '전체', label], summaryRows(S))
      + `<h4>따로 확인할 장비 (${check.length}대)</h4>` + (check.length ? table(['관리번호', '물품명', '내용'], check.map(r => [r.id, r.name, noteOf(r)])) : '<p>없습니다.</p>')
      + `<h4>종류별</h4>` + table(['장비 종류', '대수', label, '경과', '이내'], S.kinds.map(k => [k.name, k.n, k.high, k.over, k.in]));
  }
  const show = on => { $('life').classList.toggle('show', on); $('life').setAttribute('aria-hidden', String(!on)); document.body.style.overflow = on ? 'hidden' : ''; };
  function open() {
    $('lfYear').value = $('lfYear').value || thisYear;
    $('lfMan').value = $('lfMan').value || CFG.life.threshold / 10000;
    render(); show(true);
  }
  $('btnLife').onclick = open;
  $('life').addEventListener('click', e => { if (e.target === $('life') || e.target.closest('[data-close]')) show(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('life').classList.contains('show')) show(false); });
  $('lfYear').oninput = $('lfMan').oninput = render;
  $('lfExport').onclick = () => { const v = values(); exportXlsx(v.year, v.threshold).catch(e => cat.toast('내보내기 실패: ' + e.message)); };
  cat.life = { judge, summarize, isRemapped, noteOf, open, exportXlsx };
})(window.EQ = window.EQ || {});
