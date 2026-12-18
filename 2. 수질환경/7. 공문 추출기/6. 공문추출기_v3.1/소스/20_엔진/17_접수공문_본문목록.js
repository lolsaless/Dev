/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   [20_엔진/17_접수공문_본문목록.js] 표 없는 공문: 본문 목록에서 시료 읽기 (v3.0)
   하는 일 : 시료 표가 없을 때 본문의 "가. 시료명 : A, B / 나. 검사항목 : BOD, SS" 줄을 읽어 시료 행을 만듦
   주요 이름: samplesFromBody, splitNames, BODY_LIST_WARN
   이럴 때 고침: 본문 목록을 읽는 방식(이름 나누기·필수 이름표). 이름표 자체는 규칙/04_본문_목록_지역.js
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */
const BODY_LIST_WARN = '시료표 없음 — 본문 목록에서 읽음(원문 확인)';
// "신천13-1-12, 신천15-1-12 및 신천17-1-12" → 이름 목록 (괄호 안 쉼표는 나누지 않음)
function splitNames(s) {
  const out = []; let depth = 0, cur = '';
  const t = String(s || '').replace(/\s+및\s+/g, ',').replace(/\s*(?:등\s*)?[(（]?\s*\d+\s*(?:개|건|개소|지점)\s*(?:지점)?\s*[)）]?\s*$/, '');
  for (const ch of t) {
    if (ch === '(' || ch === '（' || ch === '[') depth++; else if (ch === ')' || ch === '）' || ch === ']') depth = Math.max(0, depth - 1);
    if ((ch === ',' || ch === '，' || ch === '、') && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out.map(x => x.trim()).filter(Boolean);
}
/* paras: 본문 문단 글자 목록 (bodyParagraphs 결과)
   돌려줌: readSampleTable 과 같은 모양 { headers, raw, samples, fromBody } 또는 null
   조건: '시료' 이름표와 '검사항목' 이름표가 둘 다 있어야 함 (한쪽만 있으면 우연히 맞은 글일 수 있어 읽지 않음) */
function samplesFromBody(paras) {
  const rec = {}, raw = [], notes = []; let last = -9;
  (paras || []).forEach((p, i) => {
    const nm = BODY_LIST_NOTE.exec(p);
    if (nm) { if (i - last <= 2) { notes.push(nm[1].trim()); last = i; } return; }
    const t = p.replace(LIST_BULLET, '');
    const m = /^([^:：]{1,16}?)\s*[:：]\s*(.+)$/.exec(t); if (!m) return;
    const label = squash(m[1]);
    const rule = BODY_LIST_LABELS.find(([, re]) => re.test(label)); if (!rule) return;
    if (rec[rule[0]] != null) return; // 같은 이름표가 또 나오면 처음 것만
    rec[rule[0]] = m[2].trim(); raw.push([spacedName(m[1].trim()), m[2].trim()]); last = i;
  });
  if (!rec.sampleNo || !rec.items) return null;
  const names = splitNames(rec.sampleNo);
  if (!names.length) return null;
  const note = [rec.note, ...notes].filter(Boolean).join(' / ');
  const samples = names.map(n => ({ rawNo: n, groups: [{ items: rec.items, std: '', region: rec.region || '' }], date: rec.date || '',
    qty: rec.qty || '', industry: rec.industry || '', point: '', note, other: '' }));
  return { fromBody: true, headers: ['이름표', '값'], raw: [['이름표', '값'], ...raw, ...notes.map(x => ['※', x])], samples };
}
