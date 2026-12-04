/* [부품 C13] 엑셀 원본 칸 고치기
 *  - 장비 시트와 장비분류 시트의 값만 고친다. 머리글·관리번호·수식 칸은 잠금, 행 추가·삭제는 하지 않는다.
 *  - 고친 칸은 E.cells['시트!A5'] 에 임시 저장 → '통합 엑셀 내보내기' 때 원본 서식을 유지한 채 반영 */
(function (EQ) {
  'use strict';
  const cat = EQ.cat, { D, E } = cat, U = EQ.util, F = EQ.fmt, CFG = EQ.CONFIG;
  const $ = id => document.getElementById(id);
  const colName = i => (i >= 26 ? colName(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
  const colNum = s => [...s].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;
  const xe = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const ledger = new Set(cat.R.map(r => r.sheet));
  const editable = name => ledger.has(name) || name === CFG.classSheet;
  const view = name => (D.sheetsView || []).find(s => s.name === name);
  const norm = U.normHdr;

  async function sheetPaths(z) {
    const wb = await z.file('xl/workbook.xml').async('string'), rels = await z.file('xl/_rels/workbook.xml.rels').async('string');
    const out = {};
    for (const m of wb.matchAll(/<sheet [^>]*?\/>/g)) {
      const name = /name="([^"]+)"/.exec(m[0])[1], rid = /r:id="([^"]+)"/.exec(m[0])[1];
      const rel = [...rels.matchAll(/<Relationship [^>]*>/g)].map(x => x[0]).find(x => x.includes(`Id="${rid}"`));
      out[name] = 'xl/' + /Target="([^"]+)"/.exec(rel)[1].replace(/^\/?(xl\/)?/, '');
    }
    return out;
  }
  const CELL = /<c r="([A-Z]+)(\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
  let formulas = new Set(), numeric = new Set();
  async function scan() {
    const z = await JSZip.loadAsync(U.b64ToBytes(D.source.b64)), paths = await sheetPaths(z);
    for (const name of Object.keys(paths).filter(editable)) {
      const xml = await z.file(paths[name]).async('string');
      for (const m of xml.matchAll(CELL)) {
        const key = `${name}!${m[1]}${m[2]}`, inner = m[4] || '';
        if (inner.includes('<f')) formulas.add(key);
        else if (inner.includes('<v>') && !/\st="/.test(m[3])) numeric.add(key);
      }
    }
  }

  const isDateHead = h => /일$|일\(/.test(h);
  const serialOf = iso => Math.round((Date.parse(iso + 'T00:00:00Z') - Date.UTC(1899, 11, 30)) / 86400000);
  /** 입력값 검사 → {text(화면), value(엑셀)} 또는 {error} */
  function convert(head, key, raw) {
    const t = raw.trim();
    if (t === '') return { text: '', value: '' };
    if (isDateHead(norm(head))) {
      const p = F.dateParts(t);
      if (!p || p.m > 12 || p.d > 31) return { error: '날짜는 2026-12-03 형식으로 입력하세요.' };
      const iso = F.iso(t); return { text: iso, value: serialOf(iso) };
    }
    const plain = t.replace(/,/g, '');
    if (/금액|수량|년도|연수|분류용번호|물품분류번호/.test(norm(head)) || numeric.has(key)) {
      if (!/^-?\d+(\.\d+)?$/.test(plain)) return { error: '이 칸은 숫자만 입력할 수 있습니다.' };
      return { text: plain, value: +plain };
    }
    return { text: t, value: t };
  }

  const lifeTable = (() => {
    const s = (D.sheetsView || []).find(v => v.name.includes(CFG.life.sheetPattern));
    const m = new Map(); if (!s) return m;
    const h = s.header.map(norm), c = h.indexOf('물품분류번호'), n = h.indexOf('품명'), l = h.lastIndexOf('내용연수');
    if (c >= 0) s.rows.forEach(r => m.set(String(r[c + 1]).trim(), { name: r[n + 1], life: F.num(r[l + 1]) }));
    return m;
  })();
  /** 고친 칸을 화면 표와 장비 레코드에 반영 */
  function applyOne(name, ref, text) {
    const s = view(name); if (!s) return;
    const m = /^([A-Z]+)(\d+)$/.exec(ref), ci = colNum(m[1]), no = +m[2];
    const row = s.rows.find(r => r[0] === no); if (!row) return;
    row[ci + 1] = text;
    const heads = s.header.map(norm), head = heads[ci];
    if (name === CFG.classSheet) {
      const field = { 대분류: 'cat1', 중분류: 'cat2', 소분류: 'cat3', 확인메모: 'classNote' }[head];
      const key = U.normKey(row[heads.indexOf('관리번호') + 1]);
      if (field) cat.R.filter(r => r.key === key).forEach(r => { r[field] = text.trim(); });
      return;
    }
    const rec = cat.R.find(r => r.sheet === name && r.row === no); if (!rec) return;
    for (const [field, def] of Object.entries(CFG.columns)) {
      const hit = def.aliases.map(norm).map(a => heads.map((h, i) => (h === a ? i : -1)).filter(i => i >= 0)).flat();
      if (!hit.length || (def.pick === 'last' ? hit[hit.length - 1] : hit[0]) !== ci) continue;
      if (field === 'price' || field === 'qty' || field === 'buyYear') rec[field] = F.num(text) ?? (field === 'qty' ? 1 : null);
      else if (field === 'date') { rec.date = F.iso(text); rec.year = (F.dateParts(text) || {}).y || rec.year; }
      else if (/Date$/.test(field)) rec[field] = F.iso(text);
      else if (field === 'classCode') { const h = lifeTable.get(text.trim()); rec.classCode = text.trim(); rec.className = h ? h.name : ''; if (h) rec.life = h.life; rec.lifeIssue = h ? '' : '내용연수표에 없는 번호'; }
      else if (field === 'nameExt') { rec.nameExt = text; const hit = [...lifeTable].find(([, v]) => String(v.name).trim() === text.trim()); if (hit) { rec.classCodeExt = hit[0]; rec.classNameExt = hit[1].name; } }
      else if (field !== 'lifeCell' && field !== 'groupCode' && field !== 'seq') rec[field] = text;
    }
    cat.refreshRecord(rec);
  }

  /** 내보낼 xlsx 에 고친 칸 반영. 고친 시트의 수식은 저장값을 지워 Excel 이 다시 계산하게 한다. */
  async function patch(bytes) {
    const keys = Object.keys(E.cells);
    const z = await JSZip.loadAsync(bytes);
    if (keys.length) {
      const paths = await sheetPaths(z);
      for (const name of new Set(keys.map(k => k.slice(0, k.lastIndexOf('!'))))) {
        let xml = await z.file(paths[name]).async('string');
        for (const k of keys.filter(k => k.startsWith(name + '!'))) {
          const ref = k.slice(name.length + 1), { value } = E.cells[k], [, letters, no] = /^([A-Z]+)(\d+)$/.exec(ref);
          const make = s => (value === '' ? `<c r="${ref}"${s}/>` : typeof value === 'number' ? `<c r="${ref}"${s}><v>${value}</v></c>` : `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${xe(value)}</t></is></c>`);
          const rowRe = new RegExp(`(<row r="${no}"(?:\\s[^>]*)?(?<!/)>)([\\s\\S]*?)(</row>)`);
          if (!rowRe.test(xml)) throw new Error(`${name} ${ref} 행을 찾지 못했습니다.`);
          xml = xml.replace(rowRe, (all, a, body, c) => {
            const cells = [...body.matchAll(CELL)].map(m => ({ col: colNum(m[1]), xml: m[0], attr: m[3] }));
            const at = cells.find(x => x.col === colNum(letters)), s = at && /\ss="\d+"/.exec(at.attr);
            if (at) at.xml = make(s ? s[0] : '');
            else { cells.push({ col: colNum(letters), xml: make('') }); cells.sort((x, y) => x.col - y.col); }
            return a + cells.map(x => x.xml).join('') + c;
          });
        }
        xml = xml.replace(/(<\/f>|<f [^>]*\/>)<v>[^<]*<\/v>/g, '$1');
        z.file(paths[name], xml);
      }
      let wb = await z.file('xl/workbook.xml').async('string');
      wb = /<calcPr [^>]*\/>/.test(wb) ? wb.replace(/<calcPr ([^>]*?)\s*\/>/, (m, a) => `<calcPr ${a.replace(/\s*fullCalcOnLoad="[^"]*"/, '')} fullCalcOnLoad="1"/>`) : wb.replace('</workbook>', '<calcPr fullCalcOnLoad="1"/></workbook>');
      z.file('xl/workbook.xml', wb);
    }
    return z.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  const api = { on: false, patch };
  cat.cellEdit = api;

  function mark() {
    const s = cat.sheets.current(), t = $('sheetTable').querySelector('table.x');
    if (!s || !t) return;
    const can = api.on && editable(s.name), idCol = s.header.map(norm).indexOf('관리번호');
    t.classList.toggle('editing', can);
    t.querySelectorAll('tbody tr').forEach(tr => [...tr.children].slice(1).forEach((td, i) => {
      const key = `${s.name}!${colName(i)}${tr.dataset.row}`;
      td.classList.toggle('locked', can && (i === idCol || formulas.has(key)));
      td.classList.toggle('changed', !!E.cells[key]);
    }));
  }
  new MutationObserver(mark).observe($('sheetTable'), { childList: true });

  $('sheetEdit').onclick = async () => {
    try {
      if (!api.on) await scan();
      api.on = !api.on;
      $('sheetEdit').textContent = api.on ? '수정 끝내기' : '✎ 수정'; $('sheetEdit').setAttribute('aria-pressed', api.on);
      cat.sheets.render();
      if (api.on) cat.toast(editable(cat.sheets.current().name) ? '칸을 누르고 고친 뒤 Enter. 회색 글자 칸은 잠겨 있습니다.' : '장비 시트나 장비분류 시트를 선택하세요.');
    } catch (e) { console.error(e); cat.toast('수정 모드를 열 수 없습니다: ' + e.message); }
  };
  $('sheetTable').addEventListener('click', e => {
    const td = e.target.closest('tbody td'), s = cat.sheets.current();
    if (!api.on || !td || !editable(s.name) || td.classList.contains('rn') || td.classList.contains('locked') || td.querySelector('input')) return;
    const tr = td.parentNode, ci = [...tr.children].indexOf(td) - 1, no = +tr.dataset.row, ref = colName(ci) + no, key = `${s.name}!${ref}`;
    const row = s.rows.find(r => r[0] === no), old = String(row[ci + 1] ?? '');
    if (old.includes('\n')) { // 여러 줄 칸
      const v = prompt('여러 줄 칸입니다. 줄바꿈은 \\n 으로 적습니다.', old.replace(/\n/g, '\\n'));
      if (v != null) commit(s, ref, key, ci, old, v.replace(/\\n/g, '\n'));
      return;
    }
    const inp = document.createElement('input'); inp.value = old; td.textContent = ''; td.appendChild(inp); inp.focus();
    let done = false;
    const finish = save => { if (done) return; done = true; if (save) commit(s, ref, key, ci, old, inp.value); else cat.sheets.render(); };
    inp.onkeydown = ev => { if (ev.key === 'Enter') finish(true); if (ev.key === 'Escape') finish(false); ev.stopPropagation(); };
    inp.onblur = () => finish(true);
  });
  function commit(s, ref, key, ci, old, raw) {
    if (raw !== old) {
      const c = convert(s.header[ci], key, raw);
      if (c.error) cat.toast(c.error);
      else { E.cells[key] = c; applyOne(s.name, ref, c.text); cat.saveEdits(); cat.emit('edit'); }
    }
    setTimeout(() => { const box = $('sheetTable').firstElementChild; const wrap = $('sheetTable'), y = wrap.scrollTop, x = wrap.scrollLeft; cat.sheets.render(); wrap.scrollTop = y; wrap.scrollLeft = x; }, 0);
  }
  // 이 브라우저에 임시 저장된 수정 내용 다시 적용
  Object.entries(E.cells).forEach(([k, v]) => { const i = k.lastIndexOf('!'); applyOne(k.slice(0, i), k.slice(i + 1), v.text); });
  if (Object.keys(E.cells).length) { cat.apply(); cat.emit('edit'); }
})(window.EQ = window.EQ || {});
