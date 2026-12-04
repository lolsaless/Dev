/* [부품 C11] 내구연한 현황 엑셀 — 제목·테두리·소계·인쇄 맞춤이 있는 보고용 시트 */
(function (EQ) {
  'use strict';
  const cat = EQ.cat, U = EQ.util, CFG = EQ.CONFIG;
  const xe = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const col = i => (i >= 26 ? col(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
  // 서식 번호: 1 제목, 2 설명, 3 머리글, 4 글, 5 가운데, 6 숫자, 7 소계 글, 8 소계 숫자
  const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="4"><font><sz val="10"/><name val="맑은 고딕"/></font><font><b/><sz val="15"/><name val="맑은 고딕"/></font><font><b/><sz val="10"/><name val="맑은 고딕"/></font><font><sz val="9"/><color rgb="FF666666"/><name val="맑은 고딕"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD9E1F2"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF2F2F2"/></patternFill></fill></fills><borders count="2"><border/><border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="9"><xf/><xf fontId="1"/><xf fontId="3"/><xf fontId="2" fillId="2" borderId="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf borderId="1"><alignment vertical="center" wrapText="1"/></xf><xf borderId="1"><alignment horizontal="center" vertical="center"/></xf><xf numFmtId="3" borderId="1"><alignment vertical="center"/></xf><xf fontId="2" fillId="3" borderId="1"><alignment vertical="center"/></xf><xf numFmtId="3" fontId="2" fillId="3" borderId="1"><alignment vertical="center"/></xf></cellXfs></styleSheet>`;

  /** sheet: {name,title,note,blocks:[{head,rows,center:[열번호],subtotal:(row)=>bool}],widths} */
  function sheetXml(sh) {
    let n = 0; const rows = [], merges = [], last = col(sh.widths.length - 1);
    const add = (cells, h) => { n++; rows.push(`<row r="${n}"${h ? ` ht="${h}" customHeight="1"` : ''}>${cells.map((c, i) => {
      const ref = col(i) + n, [v, s] = c;
      if (typeof v === 'number' && isFinite(v)) return `<c r="${ref}" s="${s}"><v>${v}</v></c>`;
      return v == null || v === '' ? `<c r="${ref}" s="${s}"/>` : `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${xe(v)}</t></is></c>`;
    }).join('')}</row>`); };
    add([[sh.title, 1]], 26); merges.push(`A1:${last}1`);
    add([[sh.note, 2]]); merges.push(`A2:${last}2`);
    let headRow = 0;
    for (const b of sh.blocks) {
      add([]); add(b.head.map(v => [v, 3]), 22); headRow = headRow || n;
      for (const r of b.rows) {
        const sub = b.subtotal && b.subtotal(r);
        add(r.map((v, i) => [v, typeof v === 'number' ? (sub ? 8 : 6) : sub ? 7 : (b.center || []).includes(i) ? 5 : 4]));
      }
    }
    const one = sh.blocks.length === 1;
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>`
      + `<sheetViews><sheetView workbookViewId="0">${one ? `<pane ySplit="${headRow}" topLeftCell="A${headRow + 1}" activePane="bottomLeft" state="frozen"/>` : ''}</sheetView></sheetViews>`
      + `<cols>${sh.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.join('')}</sheetData>`
      + (one ? `<autoFilter ref="A${headRow}:${last}${n}"/>` : '') + `<mergeCells count="${merges.length}">${merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>`
      + `<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>`;
  }
  async function write(sheets) {
    const z = new JSZip(), NS = 'http://schemas.openxmlformats.org', ct = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    z.file('[Content_Types].xml', `${head}<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ct}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${ct}styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${ct}worksheet+xml"/>`).join('')}</Types>`);
    z.file('_rels/.rels', `${head}<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
    z.file('xl/workbook.xml', `${head}<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${xe(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
    z.file('xl/_rels/workbook.xml.rels', `${head}<Relationships xmlns="${NS}/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${NS}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
    z.file('xl/styles.xml', STYLES);
    sheets.forEach((s, i) => z.file(`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)));
    return z.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  }

  async function exportXlsx(year, threshold, withCheck) {
    const L = cat.life, S = L.summarize(year, threshold), T = S.total, high = L.thresholdLabel(threshold);
    const note = `기준연도 ${year}년 · 대상 ${CFG.life.reportSheets.join(', ')} · 경과 = 기준연도-(구입년도+내용연수) 1 이상 · 종류 = ${L.modeName()} 기준 · 금액 = 내부금액 단가`;
    const keys = ['n', 'high', 'over', 'in', 'highOver', 'highIn'];
    const nums = list => keys.map(k => list.reduce((a, x) => a + x[k], 0));
    const heads = ['대수', high, '경과', '이내', `${high} 경과`, `${high} 이내`];
    const byCode = L.mode() !== 'name', N = L.summarize(year, threshold, 'name');
    const g1 = [...new Set(N.kinds.map(k => k.cat1))];
    const tree = [];
    if (!byCode) g1.forEach(g => { const ks = N.kinds.filter(k => k.cat1 === g); ks.forEach(k => tree.push([k.cat1, k.cat2, k.name, ...keys.map(x => k[x])])); tree.push([g, '소계', '', ...nums(ks)]); });
    tree.push(['합계', '', '', ...nums(S.kinds)]);
    if (byCode) { tree.length = 0; S.kinds.forEach(k => tree.push([k.code, k.pname, ...keys.map(x => k[x])])); tree.push(['합계', '', ...nums(S.kinds)]); }
    const listHead = ['번호', '관리번호', '물품명', '대분류', '중분류', '소분류', '분류번호(내부)', '품명(내부)', '분류번호(외부)', '품명(외부)', '구입년도', '내용연수', '만료연도', '초과년수', '내구연한', '금액(원)'];
    const list = rs => ({ head: listHead, center: [0, 6, 8, 10, 12, 14], rows: rs.map((r, i) => { const j = L.judge(r, year); return [i + 1, r.id, r.name, r.cat1, r.cat2, L.kindOf(r, 'name'), r.classCode, r.className, r.classCodeExt, r.classNameExt, String(r.buyYear || ''), r.life, String(j.end || ''), j.over, j.state, r.price]; }) });
    const lw = [6, 14, 34, 14, 18, 32, 14, 28, 14, 28, 9, 9, 9, 9, 10, 15];
    const sheets = [
      { name: '요약', title: '시험장비 내구연한 현황', note, widths: [28, 14, 16, 10, 10, 16, 16], blocks: [
        { head: ['항목', '전체', high], rows: [['장비 종류(종)', S.kinds.length, S.highKinds], ['장비 대수(대)', T.n, T.high], ['내구연한 경과(대)', T.over, T.highOver], ['내구연한 이내(대)', T.in, T.highIn], ...(T.unk ? [['확인 필요(대)', T.unk, T.highUnk]] : [])] },
        { head: ['대분류', ...heads], rows: [...g1.map(g => [g, ...nums(N.kinds.filter(k => k.cat1 === g))]), ['합계', ...nums(S.kinds)]], subtotal: r => r[0] === '합계' }] },
      byCode
        ? { name: '분류번호별현황', title: '물품분류번호별 장비 현황', note, widths: [16, 40, 8, 14, 8, 8, 18, 18], blocks: [{ head: ['물품분류번호', '품명', ...heads], rows: tree, subtotal: r => r[0] === '합계' }] }
        : { name: '분류별현황', title: '대·중·소분류별 장비 현황', note, widths: [16, 22, 40, 8, 14, 8, 8, 18, 18], blocks: [{ head: ['대분류', '중분류', '소분류', ...heads], rows: tree, subtotal: r => r[1] === '소계' || r[0] === '합계' }] },
      { name: '고가장비', title: `${high} 장비 목록`, note, widths: lw, blocks: [list(S.list.filter(r => r.price >= threshold))] },
      { name: '내구연한경과', title: '내구연한 경과 장비 목록', note, widths: lw, blocks: [list(S.list.filter(r => L.judge(r, year).state === '경과'))] },
      { name: '전체목록', title: '전체 장비 목록', note, widths: lw, blocks: [list(S.list)] },
    ];
    if (withCheck) sheets.push({ name: '확인장비', title: '따로 확인할 장비', note, widths: [14, 34, 90], blocks: [{ head: ['관리번호', '물품명', '내용'], rows: S.list.filter(L.needsCheck).map(r => [r.id, r.name, L.noteOf(r)]) }] });
    U.download(await write(sheets), `장비내구연한현황_${L.modeName().replace(/[()]/g, '')}기준_${U.stamp()}.xlsx`);
    cat.toast(`내구연한 현황 ${S.list.length}대를 엑셀로 저장했습니다.`);
  }
  cat.lifeExport = exportXlsx;
})(window.EQ = window.EQ || {});
