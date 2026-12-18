// 전체 회귀 시험 (v3.0) — 시험/회귀폴더.txt 에 적은 공문 폴더를 모두 추출해 기준 결과(시험/기준결과/이름.json)와 칸 단위로 비교한다.
// 사용: node 시험/전체_회귀.js            → 비교만 (차이가 있으면 실패)
//       node 시험/전체_회귀.js --저장     → 지금 결과를 새 기준으로 저장 (결과를 눈으로 확인한 뒤에만!)
//       node 시험/전체_회귀.js --저장 이름 → 그 폴더만 새 기준으로 저장
// 새 유형 공문을 만났을 때: ① 그 공문을 사례 폴더에 넣고 ② 규칙(소스/20_엔진/규칙/)을 고치고 ③ 빌드 ④ 이 시험 → 다른 공문 결과가 그대로인지 확인
const { E, fs, path, check, summary } = require('./공통.js');
const HERE = __dirname, BASE_DIR = path.join(HERE, '기준결과');
const zlib = require('zlib'); const inflate = async b => zlib.inflateRawSync(Buffer.from(b));

function folders() {
  const f = path.join(HERE, '회귀폴더.txt');
  return fs.readFileSync(f, 'utf8').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#')).map(l => {
    const [name, p] = l.split('|').map(x => x.trim());
    return { name, dir: path.isAbsolute(p) ? p : path.join(HERE, '..', p) };
  });
}
// 하위 폴더까지 ODT 찾기 (성적처리완료 폴더는 제외 — 처리 끝난 공문은 보통 같은 공문의 사본)
function odtFiles(dir) {
  const out = [];
  (function rec(d) {
    for (const n of fs.readdirSync(d).sort()) {
      const p = path.join(d, n), st = fs.statSync(p);
      if (st.isDirectory()) { if (n.normalize('NFC') !== '성적처리완료') rec(p); }
      else if (/\.odt$/i.test(n)) out.push({ name: n.normalize('NFC'), path: p });
    }
  })(dir);
  return out;
}
async function extract(dir) {
  const res = [];
  for (const f of odtFiles(dir)) {
    try { res.push(await E.extractOdt(new Uint8Array(fs.readFileSync(f.path)), f.name, inflate)); }
    catch (e) { console.log('  읽기 실패', f.name, e.message); res.push({ doc: { 파일명: f.name }, rows: [{ 확인필요: '읽기 실패: ' + e.message }] }); }
  }
  E.markDuplicates(res.filter(r => r.doc && r.doc.접수 !== undefined));
  const out = {};
  for (const r of res) out[r.doc.파일명] = r.rows.map(x => { const o = {}; for (const c of E.COLUMNS) o[c] = x[c] == null ? '' : String(x[c]); return o; });
  return out;
}
(async () => {
  const save = process.argv.includes('--저장'), only = process.argv.slice(2).filter(a => a !== '--저장')[0];
  fs.mkdirSync(BASE_DIR, { recursive: true });
  console.log(`엔진 v${E.VERSION}`);
  for (const F of folders()) {
    if (only && F.name !== only) continue;
    if (!fs.existsSync(F.dir)) { console.log(`- ${F.name}: 폴더 없음(건너뜀) ${F.dir}`); continue; }
    const out = await extract(F.dir), bf = path.join(BASE_DIR, F.name + '.json');
    const nDoc = Object.keys(out).length, nRow = Object.values(out).reduce((a, r) => a + r.length, 0);
    if (save || !fs.existsSync(bf)) { fs.writeFileSync(bf, JSON.stringify(out, null, 1)); console.log(`- ${F.name}: 공문 ${nDoc}건 · 행 ${nRow}개 → 기준 저장`); continue; }
    const B = JSON.parse(fs.readFileSync(bf, 'utf8')); let n = 0, d = 0;
    for (const k of new Set([...Object.keys(B), ...Object.keys(out)])) {
      const a = B[k] || [], b = out[k] || [];
      if (a.length !== b.length) { d++; console.log(`    행 수 다름: ${k} (${a.length} → ${b.length})`); continue; }
      a.forEach((x, i) => { for (const c of Object.keys(x)) { n++; if (x[c] !== (b[i] || {})[c]) { d++; if (d <= 30) console.log(`    다름: ${k} ${i + 1}행 ${c}: "${x[c]}" → "${(b[i] || {})[c]}"`); } } });
    }
    check(d === 0, `${F.name}: 공문 ${nDoc}건 · 행 ${nRow}개 · 칸 ${n}개`, d ? `차이 ${d}` : '');
  }
  summary();
})();
