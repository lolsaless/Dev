// UI 도감 자동 시험 (개발용): node test_ui도감.js
// 모든 주제를 열고, 각 데모 안의 버튼·목록을 차례로 눌러 오류가 없는지 확인한다.
const {chromium} = require('playwright');
const path = require('path');
const FILE = 'file://' + path.resolve(__dirname, 'UI도감.html');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({viewport:{width:1400,height:950}});
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type()==='error') errs.push(m.text()); });
  await pg.goto(FILE);
  const ids = await pg.evaluate(() => G.map(g => g.id));
  const report = [];
  for (const id of ids) {
    await pg.evaluate(i => go(i), id);
    const nStage = await pg.$$eval('.stage', s => s.length);
    const demoErr = await pg.$$eval('.stage', s => s.filter(x => x.textContent.includes('데모 오류')).length);
    let clicks = 0;
    for (let k = 0; k < nStage; k++) {
      const sel = `.stage[data-k="${k}"]`;
      const n = await pg.$$eval(`${sel} button, ${sel} li, ${sel} .chip`, x => x.length);
      for (let j = 0; j < Math.min(n, 12); j++) {
        const els = await pg.$$(`${sel} button, ${sel} li, ${sel} .chip`);
        if (!els[j]) break;
        try { await els[j].click({timeout: 400}); clicks++; } catch (e) {}
        await pg.keyboard.press('Escape').catch(()=>{});
        // 열린 덮개(오버레이) 닫기: 덮개를 누르면 닫히게 만들어 두었다
        await pg.evaluate(s => { document.querySelectorAll(s + ' .dim').forEach(x => x.click()); }, sel);
        await pg.evaluate(s => { document.querySelectorAll(s + ' .dim, ' + s + ' .sht, ' + s + ' .side').forEach(x => x.parentNode && x.parentNode.removeChild(x)); }, sel);
      }
    }
    report.push(`${id}: 데모 ${nStage}개, 클릭 ${clicks}회, 데모오류 ${demoErr}`);
  }
  // 검색·메모·즐겨찾기
  await pg.evaluate(() => go('home'));
  await pg.fill('#q', '삭제'); const found = await pg.$$eval('.nav-list .it', x => x.length);
  await pg.fill('#q', '');
  await pg.evaluate(() => go('notice')); await pg.fill('#memo', '테스트 메모'); await pg.waitForTimeout(600);
  await pg.click('.star');
  await pg.reload(); await pg.evaluate(() => go('notice'));
  const memoKept = (await pg.inputValue('#memo')) === '테스트 메모';
  const md = await pg.evaluate(() => memoMD());
  console.log(report.join('\n'));
  console.log(`주제 ${ids.length}개 · 패턴 ${await pg.evaluate(()=>G.reduce((s,g)=>s+g.opts.length,0))}개`);
  console.log(`검색 '삭제' → ${found}건 · 메모 유지 ${memoKept} · 메모MD 포함 ${md.includes('테스트 메모') && md.includes('★')}`);
  console.log('오류:', errs.length ? errs : '없음');
  await b.close();
  process.exit(errs.length ? 1 : 0);
})();
