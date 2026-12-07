/* 60_범례안내.js — 범례와 안내 탭
   전체 구조: 문서/부품설계도.md */
/* ───────────── 범례·안내 ───────────── */
// 범례는 '지도 층' 탭 안에 그린다(지도 위에는 아무것도 덮지 않음)
function renderLegend() {
  const hd = t => '<div class="r" style="margin-top:8px;font-weight:700;color:var(--ink)">' + t + '</div>';
  let h = TABS.map(t => { const s = SYM.cat['tab:' + t]; return '<div class="r">' + shapeSvg(s.shape, s.color, 14) + '<i class="ln" style="background:' + s.color + '"></i>' + esc(t) + '</div>'; }).join('');
  if (S.color !== 'sym') h += hd('지점 색 = ' + S.color + ' 등급(최근 12개월 평균)') + GRADE.names.map((n, i) => '<div class="r"><i class="sw2" style="background:' + GRADE.colors[i] + '"></i>' + n + '</div>').join('');
  const ts = SYM.cat.tms, pl = SYM.cat.plant;
  h += hd('그 밖의 표식') +
    '<div class="r">' + shapeSvg(ts.shape, ts.color || '#64748b', 15) + '자동측정소' + (ts.color ? '' : ' (조사지점 = 하천 색, 참고 = 흰색)') + '</div>' +
    '<div class="r">' + shapeSvg(pl.shape, pl.color, 12) + '하수·폐수 처리시설</div>' +
    '<div class="r"><i class="ln dash"></i>가장 아래 지점 → 합류점</div>' +
    '<div class="r"><i class="ln" style="background:#2563eb;height:5px"></i>카카오 도로 경로</div>' +
    '<div class="r"><span class="tripno" style="width:18px;height:18px;font-size:10px">1</span>출장 순서 · <span class="tripno done" style="width:18px;height:18px;font-size:10px">2</span>조사 완료</div>' +
    '<div class="note">흐름선: ' + DATA.flows.map(f => esc(f.s) + (f.how === 'KRF' ? '' : '(하천면)')).join(', ') + ' — KRF 하천망을 따라 그림' +
    (DATA.flows.some(f => f.how !== 'KRF') ? '. (하천면) 표시는 KRF 가 없어 실폭하천 면을 따라 찾은 길(확인 필요)' : '') + '</div>';
  $('#legend').innerHTML = h;
}
function renderInfo() {
  const m = DATA.meta, nPts = DATA.points.filter(p => p.lat != null).length;
  $('#infoBox').innerHTML = '<h3>출장 준비 순서</h3><ol><li>위쪽 <b>하천 탭</b>을 눌러 갈 하천을 고릅니다. 지도가 그 하천으로 이동하고 목록이 펼쳐집니다.</li>' +
    '<li>지점의 <b>＋</b> 또는 하천 이름 옆 <b>전체 담기</b>로 출장 계획에 담습니다.</li>' +
    '<li><b>출장 계획</b> 탭에서 출발지를 정하고 <b>순서 자동 정리</b> → <b>도로 경로 그리기</b>(카카오) 또는 <b>네이버 지도</b>.</li>' +
    '<li>목록 아래 <b>경로 주변 하폐수처리장</b>을 확인하고 <b>A4 출력</b> → 수계지도와 지점·처리장 주소 타임시트를 한 장으로 인쇄합니다.</li>' +
    '<li>현장에서는 휴대폰으로 열어 <b>조사 완료</b>를 표시하고, 끝나면 <b>CSV 저장</b>으로 기록을 남깁니다.</li></ol>' +
    '<h3>이 지도에 담긴 것</h3><table>' +
    '<tr><td>조사지점</td><td>' + DATA.points.length + '개(위치 있음 ' + nPts + ') — <b>설정/조사지점.csv</b>에서 더하거나 뺍니다</td></tr>' +
    '<tr><td>흐름선</td><td>' + DATA.flows.map(f => esc(f.s) + '(' + (f.how === 'KRF' ? 'KRF' : '하천면') + ')').join(', ') + '</td></tr>' +
    '<tr><td>중권역 경계</td><td>' + (DATA.areas.map(a => esc(a.mb)).join(', ') || '없음') + '</td></tr>' +
    '<tr><td>하천 TMS</td><td>' + DATA.tms.length + '곳: ' + DATA.tms.map(t => esc(t.n)).join(', ') + '</td></tr>' +
    '<tr><td>처리시설 TMS</td><td>' + DATA.plants.length + '곳 · 마지막 자료 ' + esc(m.plantLast) + '</td></tr>' +
    '<tr><td>물환경 측정값</td><td>' + esc(m.wqLast) + '까지</td></tr>' +
    '<tr><td>만든 때</td><td>' + esc(m.built) + '</td></tr></table>' +
    '<h3>주의</h3><ul><li>노란 행 = <b>확인 필요</b>(지점 없음, 중권역 추정 등). 값을 임의로 고치지 않았습니다.</li>' +
    '<li>지점 이름·위치를 고치려면 왼쪽 위 <b>위치·이름</b>. 측정망 원본은 고치지 않고 <b>설정/지점_위치수정.csv</b>에 따로 남깁니다.</li>' +
    '<li>출장 계획·심볼 설정은 <b>이 브라우저에만</b> 저장됩니다. 심볼은 <b>설정 내보내기</b>로, 출장 기록은 <b>CSV 저장</b>으로 옮기세요.</li>' +
    '<li>도로 경로는 인터넷이 되는 PC에서 <b>출장지도_열기</b>로 열었을 때만 됩니다(왼쪽 위 <b>API 키</b>에 카카오 REST 키). 행정망에서는 직선거리와 길찾기 링크를 쓰세요.</li></ul>' +
    (m.warn && m.warn.length ? '<h3>빌드 때 확인할 점 (' + m.warn.length + ')</h3><ul class="warn">' + m.warn.map(w => '<li>' + esc(w) + '</li>').join('') + '</ul>' : '');
}
