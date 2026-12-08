/* 52_키설정.js — API 키 넣기·바꾸기·시험
   전체 구조: 문서/부품설계도.md

   키           어디에 저장                      쓰는 곳
   카카오 REST  .env (tools/서버.py 가 씀)        도로 경로 그리기 → 출장지도_열기 로 연 경우에만
   V월드        이 브라우저(localStorage)          배경지도(지도·위성·백지도)
   키는 HTML 파일 안에 넣지 않는다. 화면에는 앞뒤 4자리만 보인다. */

async function renderKeyBody() {
  const sm = serverMode();
  let st = {};
  if (sm) { try { st = await api('/api/key'); } catch (e) { st = {}; } }
  const vw = store.get('vworldKey', '');
  $('#keyBody').innerHTML =
    '<h4>카카오 REST API 키 <span class="pp-sub">— 도로 경로(카카오모빌리티 길찾기)</span></h4>' +
    (sm ? '' : '<div class="notice warn">지금은 파일로 열려 있어 카카오 키를 저장·사용할 수 없습니다(브라우저 보안 규칙). 인터넷이 되는 PC에서 <b>출장지도_열기</b> 로 여세요.</div>') +
    '<div class="key-row"><span>카카오 REST 키</span><input id="kKakao" type="password" autocomplete="off" placeholder="' + (st.KAKAO_REST_KEY ? '저장됨: ' + esc(st.KAKAO_REST_KEY) + ' (바꿀 때만 입력)' : '32자리 REST API 키') + '"' + (sm ? '' : ' disabled') + '>' +
    '<span style="display:flex;gap:4px"><button class="chip-btn" id="kKakaoTest"' + (sm ? '' : ' disabled') + '>시험</button><button class="chip-btn main" id="kKakaoSave"' + (sm ? '' : ' disabled') + '>저장</button></span>' +
    '<span class="st" id="kKakaoSt">' + (sm ? (st.KAKAO_REST_KEY ? '저장되어 있음(.env)' : '저장된 키 없음') : '') + '</span></div>' +
    '<div class="notice">카카오 개발자 사이트(developers.kakao.com) → 내 애플리케이션 → 앱 키의 <b>REST API 키</b>. 길찾기는 카카오모빌리티 API 사용 설정이 필요할 수 있습니다. 보내는 정보는 출장 지점의 <b>좌표뿐</b>입니다.</div>' +
    '<h4>V월드 인증키 <span class="pp-sub">— 배경지도(지도·위성·백지도)와 지도검색</span></h4>' +
    '<div class="key-row"><span>V월드 키</span><input id="kVw" type="password" autocomplete="off" placeholder="' + (vw ? '저장됨: ' + esc(vw.slice(0, 4) + '…' + vw.slice(-4)) + ' (바꿀 때만 입력)' : 'V월드 오픈API 인증키') + '">' +
    '<span style="display:flex;gap:4px">' + (vw ? '<button class="chip-btn danger" id="kVwDel">지우기</button>' : '') + '<button class="chip-btn main" id="kVwSave">저장</button></span>' +
    '<span class="st">' + (vw ? '이 브라우저에 저장되어 있음' : '없음 → 배경지도는 OSM(인터넷) 또는 없음') + '</span></div>' +
    '<div class="notice">V월드 키는 이 브라우저에만 저장됩니다(파일·다른 PC에는 없음). 행정망에서 배경지도가 안 보이면 오른쪽 위 <b>없음</b>을 쓰세요. 하천 면·시군 경계는 그대로 보입니다.</div>' +
    '<div class="key-row"><span>서비스 URL</span><input id="kVwDom" type="text" autocomplete="off" value="' + esc(store.get('vworldDomain', '')) + '" placeholder="비워 두세요">' +
    '<span style="display:flex;gap:4px"><button class="chip-btn" id="kVwDomSave">저장</button></span>' +
    '<span class="st">지도검색에서 키 오류(INCORRECT_KEY)가 날 때만, 키를 발급받을 때 적은 주소를 넣습니다</span></div>';
  const kst = (t, ok) => { const s = $('#kKakaoSt'); s.textContent = t; s.className = 'st ' + (ok ? 'ok' : 'bad'); };
  if (sm) {
    $('#kKakaoTest').onclick = async () => { kst('시험 중…', true);
      try { const j = await api('/api/key/test', {value: $('#kKakao').value.trim()}); kst(j.msg, j.ok); } catch (e) { kst(e.message, false); } };
    $('#kKakaoSave').onclick = async () => { const v = $('#kKakao').value.trim(); if (!v) return kst('키를 넣으세요.', false);
      try { const t = await api('/api/key/test', {value: v}); if (!t.ok && !confirm('시험에 실패했습니다: ' + t.msg + '\n그래도 저장할까요?')) return kst(t.msg, false);
        await api('/api/key', {name: 'KAKAO_REST_KEY', value: v}); toast('카카오 키를 저장했습니다.'); renderKeyBody(); } catch (e) { kst(e.message, false); } };
  }
  $('#kVwSave').onclick = () => { const v = $('#kVw').value.trim(); if (!v) return toast('키를 넣으세요.');
    store.set('vworldKey', v); setBase(S.base === 'osm' || S.base === 'none' ? DEFAULT_BASE : S.base); toast('V월드 키를 저장했습니다.'); renderKeyBody(); };
  $('#kVwDomSave').onclick = () => { store.set('vworldDomain', $('#kVwDom').value.trim()); toast('서비스 URL을 저장했습니다.'); };
  const del = $('#kVwDel'); if (del) del.onclick = () => { store.set('vworldKey', ''); setBase('osm'); renderKeyBody(); };
}
function openKey() { $('#keyModal').hidden = false; renderKeyBody(); }
