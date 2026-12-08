(async function(){
 const R=[]; const ok=(n,c,x)=>R.push((c?'PASS ':'FAIL ')+n+(x!==undefined?' :: '+x:''));
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 try{
 await sleep(500);
 ok('no errors at load', __E.length===0, __E.join(' | '));
 ok('layer checks in panel', document.querySelectorAll('#layerChecks input').length>=9);
 ok('legend filled', $('#legend').textContent.includes('임진강'));
 ok('no layer box on map', !document.querySelector('.mapwrap .layer-box,.mapwrap .legend-box'));
 ok('server mode', serverMode());
 ok('base box active', !!document.querySelector('#baseBox button.active'), (document.querySelector('#baseBox button.active')||{}).textContent);
 showTab('layers'); ok('layers tab shows', $('#pane-layers').classList.contains('active'));
 // search
 $('#q').value='중랑'; $('#q').oninput(); ok('search filters', $('#ptList').querySelectorAll('.row').length===6, $('#ptList').querySelectorAll('.row').length);
 $('#q').value=''; $('#q').oninput();
 // location edit
 const p=DATA.points.find(x=>x.n==='공릉천6'); const P0=[p.lat,p.lon]; p.lat=p.lon=p.latB=p.lonB=null; drawPoints(); ok('위치 없는 지점 시험 준비', p.lat==null);
 openLoc(p.uid); ok('loc modal rows', document.querySelectorAll('#locBody .loc-row').length===DATA.points.length, document.querySelectorAll('#locBody .loc-row').length);
 const bad=setLoc(p.uid,{lat:10,lon:10}); ok('reject out of range', bad===false);
 setLoc(p.uid,{lat:37.70123,lon:126.85456}); ok('set pos', p.lat===37.70123 && !!ptMk[p.uid], p.lat);
 setLoc(p.uid,{n:'공릉천6(새이름)'}); ok('rename', p.n==='공릉천6(새이름)' && $('#ptList').textContent.includes('공릉천6(새이름)'));
 ok('uid stable', IDX['pt:공릉천6:물환경']===p);
 const rows=locRows(); ok('locRows 1', rows.length===1 && rows[0]['원래 지점명']==='공릉천6' && rows[0]['위도']===37.70123, JSON.stringify(rows));
 ok('LOC stored', JSON.parse(localStorage.getItem(STORE_KEY)).loc[p.uid].n==='공릉천6(새이름)');
 // drag mode
 S.dragEdit=true; drawPoints(); ok('drag enabled', ptMk[p.uid].dragging && ptMk[p.uid].dragging.enabled()); S.dragEdit=false; drawPoints();
 // pick
 startPick(p.uid); ok('pickbar shown', !$('#pickbar').hidden); map.fire('click',{latlng:L.latLng(37.7,126.86)}); ok('pick sets', p.lat===37.7 && p.lon===126.86 && !$('#locModal').hidden);
 resetLoc(p.uid); ok('reset', p.lat==null && p.n==='공릉천6' && !LOC[p.uid]); p.lat=p.latB=P0[0]; p.lon=p.lonB=P0[1]; drawPoints();
 $('#locModal').hidden=true;
 // key
 const k=await api('/api/key'); ok('key masked', k.KAKAO_REST_KEY && k.KAKAO_REST_KEY.includes('…') && k.KAKAO_REST_KEY.length<12, k.KAKAO_REST_KEY);
 openKey(); await sleep(300); ok('key modal', $('#keyBody').textContent.includes('저장되어 있음'));
 const tt=await api('/api/key/test',{}); const KOK=tt.ok; if(KOK) ok('kakao test', true, tt.msg); else R.push('SKIP 카카오 키 시험·실제 경로 :: '+tt.msg);
 $('#keyModal').hidden=true;
 // route real
 S.plan.items=[]; ['신천1','신천2','신천3','신천4'].forEach(n=>{const q=DATA.points.find(x=>x.n===n); if(q) S.plan.items.push({u:q.uid,done:false});});
 S.plan.start='none'; renderTrip(); await drawRoute(); await sleep(300);
 if(KOK) ok('real route', S.route && S.route.legs.length===stops().length-1, S.route && (S.route.dist+' m, '+S.route.time+' s'));
 if(KOK) ok('route drawn', routeLayer.getLayers().length>0, routeLayer.getLayers().length);

 // v2.3: 자동측정소 심볼 하나
 ok('sym tms merged', SYM.cat.tms && !SYM.cat.tmsSurvey && !SYM.cat.tmsRef);
 openSym(); ok('sym editor one tms row', (document.querySelector('#symModal').textContent.match(/자동측정소/g)||[]).length===1 && !document.querySelector('#symModal').textContent.includes('참고 자동측정소')); $('#symModal').hidden=true;
 // v2.3: 출장 이름·달력·저장·새 계획 없음
 ok('no plan name/date/save', !$('#planName') && !$('#planDate') && !$('#planSave') && !$('#planNew') && !$('#planSaved'));
 // v2.3: 하천 칩 같은 너비, 창릉천·공릉천 분리, 영평천
 const ws=[...document.querySelectorAll('#rivbar button')].map(b=>Math.round(b.getBoundingClientRect().width)); ok('chips equal width', ws.length>3 && new Set(ws).size===1, ws.join(','));
 ok('창릉천/공릉천 split', TABS.includes('창릉천') && TABS.includes('공릉천'), TABS.join(','));
 const yp=DATA.points.filter(x=>x.tab==='영평천').sort((a,b)=>ORDER[a.uid]-ORDER[b.uid]).map(x=>x.n).join(','); ok('영평천 순서(+포천 자동측정소)', yp==='영평천1,영평천2,포천천,포천,C영평천,영평천3', yp);
 ok('영평천 흐름선 + 포천천 지류', DATA.flows.some(f=>f.s==='영평천'&&f.pts.length===5) && DATA.flows.some(f=>f.s==='포천천'&&f.pts.length===1));
 // v2.3: 집수구역 툴팁 없음
 let tipN=0; LY.area && LY.area.eachLayer(l=>{ if(l.getTooltip&&l.getTooltip()&&String(l.getTooltip().getContent()).includes('집수구역')) tipN++; }); ok('no catchment tooltip', tipN===0, tipN);
 ok('areas pane no pointer', map.getPane('areas').style.pointerEvents==='none');
 // v2.3: 공릉천1~5 + 주변 처리장 + A4
 store.set('printMap','svg'); clearRoute(); S.plan.items=[]; S.plan.plOff=[]; ['공릉천1','공릉천2','공릉천3','공릉천4','공릉천5'].forEach(n=>S.plan.items.push({u:DATA.points.find(x=>x.n===n).uid,done:false})); savePlan(); renderTrip();
 const np=nearPlants(); ok('near plants found', np.length>0, np.map(x=>x.p.n+' '+x.d.toFixed(1)).join(', '));
 ok('near list shown', $('#nearPl').querySelectorAll('[data-np]').length===np.length);
 openPrint(); await sleep(200); const pr=printRows();
 ok('print rows', pr.length===5+np.length && pr.filter(r=>!r.plant).length===5, pr.map(r=>r.no+r.o.n).join(','));
 ok('print svg', !!$('#printSheet svg') && (window.__s=[$('#printSheet svg').querySelectorAll('circle.pm-pt').length,$('#printSheet svg').querySelectorAll('rect.pm-pl').length]) && $('#printSheet svg').querySelectorAll('circle.pm-pt').length===5 && $('#printSheet svg').querySelectorAll('rect.pm-pl').length===np.length+1, String(window.__s));
 ok('print table', $('#printSheet tbody').querySelectorAll('tr').length===pr.length && $('#printSheet').textContent.includes('공릉천3'));
 const sh=$('#printSheet').getBoundingClientRect(), mm=sh.width/210; ok('fits A4 one page', sh.height/mm<=297.5, (sh.height/mm).toFixed(1)+' mm');
 const c0=$('#nearPl [data-np]'); if(c0){ c0.checked=false; c0.onchange(); ok('uncheck plant removes', printRows().length===pr.length-1); c0.checked=true; c0.onchange(); }
 // v2.6: 주변 처리장이 계획에 자동으로 들어가고 순서를 바꿀 수 있음
 { const pls=()=>S.plan.items.filter(it=>it.u.startsWith('pl:')); const npl=nearPlants().length;
 ok('처리장 자동 추가', pls().length===npl && pls().every(it=>it.auto) && $('#tripList').querySelectorAll('.trip-item').length===5+npl && !S.plan.items[0].u.startsWith('pl:'), S.plan.items.map(it=>IDX[it.u].n).join('>'));
 const i1=S.plan.items.findIndex(it=>it.auto), u1=S.plan.items[i1].u; $('#tripList').querySelector('[data-up="'+i1+'"]').click(); ok('처리장 순서 올리기 유지', S.plan.items[i1-1].u===u1); renderTrip(); ok('다시 그려도 순서 유지', S.plan.items[i1-1].u===u1 && printRows()[i1-1].o.uid===u1);
 toggleTrip(u1); renderTrip(); ok('뺀 처리장은 다시 안 들어옴', !S.plan.items.some(it=>it.u===u1) && !$('#nearPl [data-np="'+u1+'"]').checked);
 const cb=$('#nearPl [data-np="'+u1+'"]'); cb.checked=true; cb.onchange(); ok('다시 체크하면 들어옴', S.plan.items.some(it=>it.u===u1 && it.auto));
 const keep=S.plan.items.slice(); S.plan.items=S.plan.items.filter(it=>it.auto); renderTrip(); ok('지점을 다 빼면 자동 처리장도 빠짐', S.plan.items.length===0); S.plan.items=keep; savePlan(); renderTrip();
 const far=DATA.plants.find(p=>p.lat!=null && !nearPlants().some(x=>x.p.uid===p.uid)); toggleTrip(far.uid); ok('직접 담은 처리장 유지', S.plan.items.some(it=>it.u===far.uid && !it.auto)); toggleTrip(far.uid); S.plan.plOff=[]; renderTrip(); }
 // v2.6: 출력 창을 올려도 위 막대가 지도에 덮이지 않음
 { store.set('printMap','web'); openPrint(); await sleep(300); const w=$('#printWrap'), seg=$('#pwMapKind button'); w.scrollTop=150; await sleep(100);
 const r=seg.getBoundingClientRect(), mapTop=$('#printSheet .ps-map').getBoundingClientRect().top; const top=document.elementFromPoint(r.left+r.width/2, r.top+r.height/2);
 ok('출력 창 탭이 지도 위에', top===seg && mapTop<r.bottom, (top&&top.className)+' mapTop '+Math.round(mapTop)); w.scrollTop=0; closePrint(); store.set('printMap','svg'); }
 // v2.6: 심볼 기본값
 { const d=defaultSym(); ok('심볼 기본값', d.cat['tab:임진강'].size===25 && d.cat['tab:창릉천'].size===15 && d.cat['tab:공릉천'].size===15 && d.cat['tab:영평천'].size===15 && d.cat['tab:가평천'].size===25 && d.cat.tms.shape==='pin' && d.cat.tms.size===29 && d.cat.plant.size===17 && d.flow.width===5 && d.label===11); }
 window.__PRINT_OK=1;
 // v2.3: 새 지점 추가(다시 읽기는 막고 검사)
 const _re=reopenAfterReload; reopenAfterReload=()=>{}; openLoc();
 ok('new form', !!$('#nwName') && !!$('#nwAdd'));
 $('#nwName').value='시험지점'; $('#nwStream').value='영평천'; $('#nwLat').value='99'; $('#nwLon').value='127'; $('#nwAdd').onclick(); ok('new reject range', NEWPTS.length===0);
 $('#nwLat').value='37.95'; $('#nwAdd').onclick(); ok('new add', NEWPTS.length===1 && JSON.parse(localStorage.getItem(STORE_KEY)).newPts[0].n==='시험지점', JSON.stringify(NEWPTS));
 NEWPTS=[]; saveNew(); reopenAfterReload=_re; $('#locModal').hidden=true;

 // v2.4: 다른 하천 측정소 묶음 없음, 측정소 표식은 지도에 그대로
 S.open._ref=true; renderPoints(); ok('no ref group', !$('#ptList').textContent.includes('다른 하천'));
 ok('ref tms still on map', DATA.tms.filter(t=>!t.survey).every(t=>ptMk[t.uid] && LY.tms.hasLayer(ptMk[t.uid])), DATA.tms.filter(t=>!t.survey).map(t=>t.n).join(','));
 // v2.4: 단추 이름·같은 크기
 showTab('trip'); const bs=['#tripOrder','#tripNaver','#tripRoute','#tripPrint','#tripCopy','#tripCsv'].map(i=>$(i));
 ok('button names', bs.slice(0,4).map(b=>b.textContent).join('|')==='순서 자동정리|네이버 경로|카카오 경로|출장경로 출력', bs.map(b=>b.textContent).join('|'));
 const sz=bs.map(b=>{const r=b.getBoundingClientRect(); return Math.round(r.width)+'x'+Math.round(r.height)}); ok('buttons same size', new Set(sz).size===1, sz.join(','));
 // v2.4: 정확한 주소
 const nax=DATA.points.filter(x=>x.lat!=null && !exactAddr(x)).map(x=>x.n); ok('exact address all', nax.length===0, nax.join(','));
 const y1=DATA.points.find(x=>x.n==='영평천1'); ok('영평천1 번지', /도평리 \d/.test(addrOf(y1)), addrOf(y1));
 const y0=y1.lat; y1.lat=38.1; ok('moved point: old address not used', exactAddr(y1)===''); y1.lat=y0;
 ok('print has exact addr', (()=>{S.plan.items=[{u:y1.uid,done:false}]; renderTrip(); openPrint(); const t=$('#printSheet').textContent; closePrint(); return /도평리 \d/.test(t) && t.includes('측정망:');})());
 // v2.4: 현장 사진(그림 파일 없이 화면만 시험. 파일 변환은 시험/사진_시험.py)
 const mkImg=(w,h,c)=>{const cv=document.createElement('canvas'); cv.width=w; cv.height=h; const x=cv.getContext('2d'); x.fillStyle=c; x.fillRect(0,0,w,h); return cv.toDataURL('image/jpeg');};
 const mkP=(f,d,lat,lon,how)=>({f,d,t:how?'':'10:00',how:how||'',lat,lon,th:mkImg(80,60,'#2563eb'),im:mkImg(1200,900,'#16a34a')});
 window.HANTAN_PHOTOS={made:'시험',failed:[{f:'깨진.jpg',why:'시험'}],items:[mkP('a.jpg','2026-11-03',38.02472,127.26278),mkP('n.jpg','2026-11-04',null,null,'파일 이름'),
   mkP('b.heic','2026-12-01',38.02475,127.26285),mkP('c.jpg','2026-12-01',38.01083,127.21472),mkP('d.png','2026-12-02',38.0041,127.2386),mkP('e.webp','2026-12-03',37.9,127.05)]};
 map.setView([38.02,127.25],12,{animate:false}); drawPhotos(); renderPhotoBox(); const ph=photoList();
 ok('photo pins', LY.photos.getLayers().length>=2 && !!document.querySelector('.phpin img'), LY.photos.getLayers().length);
 openPhotos(ph); ok('viewer open newest date', !$('#photoView').hidden && $('#pvDates button.active').textContent.startsWith('2026-12-03'), $('#pvDates').textContent);
 ok('date chips', $('#pvDates').querySelectorAll('button').length===5);
 [...$('#pvDates').querySelectorAll('button')].find(b=>b.dataset.d==='2026-12-01').click(); ok('date select', $('#pvStrip').querySelectorAll('img').length===2);
 await new Promise(r=>{const i=$('#pvImg'); if(i.complete&&i.naturalWidth) r(); else {i.onload=r; setTimeout(r,2000);}}); ok('large image loads', $('#pvImg').naturalWidth===1200 && $('#pvCap').textContent.includes('b.heic'), $('#pvImg').naturalWidth);
 stepPhoto(1); ok('next + 근처 지점', $('#pvCap').textContent.includes('c.jpg') && $('#pvCap').textContent.includes('C영평천 근처'), $('#pvCap').textContent); closePhotos(); ok('close', $('#photoView').hidden);
 ok('photo box', $('#photoBox').textContent.includes('위치 없음 1장') && $('#photoBox').textContent.includes('읽지 못한 사진 1장') && !!$('#phScan'));
 const sc=await api('/api/photos',{}); ok('rescan api', sc.ok);
 const bad404=await fetch('/%EC%82%AC%EC%A7%84_%EC%9E%90%EB%A3%8C/..%2F.env').then(r=>r.status); ok('photo path guard', bad404===404, bad404);
 // v2.5: 지도검색 (V월드 응답은 가짜로 바꿔 시험)
 const h1=$('#appTitle'); ok('제목 안 잘림', h1.scrollWidth<=h1.clientWidth, h1.scrollWidth+'/'+h1.clientWidth);
 const hb=[...document.querySelectorAll('.head-tools .hbtn')]; ok('지도검색 단추 위치·크기', hb[0].id==='btnFind' && hb[0].textContent==='지도검색' && new Set(hb.map(b=>Math.round(b.getBoundingClientRect().height))).size===1, hb.map(b=>b.textContent+' '+Math.round(b.getBoundingClientRect().width)).join(','));
 localStorage.removeItem('__x'); store.set('vworldKey',''); store.set('places',{}); S.plan.items=[]; renderTrip();
 $('#btnFind').click(); ok('검색 모드', S.finding && getComputedStyle($('#findPane')).display==='block' && getComputedStyle($('#tabs')).display==='none' && !$('#qGo').hidden);
 const realCall=vwCall; const asked=[];
 $('#q').value='영평'; $('#q').oninput(); await runFind(); ok('키 없음 안내 + 지도 자료 결과', $('#findOut').textContent.includes('V월드 인증키') && $('#findOut').querySelectorAll('[data-local]').length>0, $('#findOut').querySelectorAll('[data-local]').length);
 store.set('vworldKey','TESTKEY');
 vwCall=async p=>{asked.push(p.type+(p.category?':'+p.category:'')); if(p.type==='place') return {pages:2, items:[{title:'<b>시험</b>교'+(p.page||1), category:'교통 > 다리', address:{road:'경기도 포천시 시험로 1',parcel:'경기도 포천시 시험리 1'}, point:{x:'127.2'+(p.page||1), y:'38.01'}},{title:'좌표없음', point:{}}]};
   if(p.type==='address') return {pages:1, items:[{address:{category:p.category, road:'경기도 포천시 중앙로 87', parcel:'경기도 포천시 신읍동 1'}, point:{x:'127.2003', y:'37.8949'}}]}; return {pages:1, items:[{title:'경기도 포천시 이동면 도평리', point:{x:'127.36', y:'38.07'}}]};};
 $('#q').value='시험교'; await runFind(); ok('장소만 묻기', asked.join()==='place', asked.join());
 ok('결과·핀·꺾쇠 제거', $('#findOut').querySelectorAll('[data-i]').length===1 && findLayer.getLayers().length===1 && $('#findOut').textContent.includes('시험교1') && !$('#findOut').innerHTML.includes('&lt;b'));
 $('#findMore').click(); await sleep(100); ok('장소 더 보기', $('#findOut').querySelectorAll('[data-i]').length===2 && !$('#findMore'));
 asked.length=0; $('#q').value='중앙로 87'; await runFind(); ok('번지 있으면 주소도 묻기', asked.join()==='address:road,address:parcel,place', asked.join());
 asked.length=0; $('#q').value='도평리'; await runFind(); ok('리는 행정구역도 묻기', asked.join()==='district:L4,place', asked.join());
 showFound(0); await sleep(200); const tb=document.querySelector('.leaflet-popup [data-trip^="sr:"]'); ok('결과 클릭 → 정보창', !!tb && map.getZoom()>=16, map.getZoom());
 tb.click(); await sleep(200); const su=S.plan.items[0] && S.plan.items[0].u; ok('검색 장소를 출장 계획에', !!su && su.startsWith('sr:') && !!JSON.parse(localStorage.getItem(STORE_KEY)).places[su] && kindName(IDX[su])==='검색 장소', su);
 setFind(false); ok('검색 닫기 → 목록 복귀, 담은 곳 남음', !S.finding && findLayer.getLayers().length===0 && placeLayer.getLayers().length===1 && getComputedStyle($('#tabs')).display!=='none' && $('#q').value==='' && $('#ptList').querySelectorAll('.row').length>10);
 ok('계획·출력에 표시', $('#tripList').textContent.includes('검색 장소') && (()=>{openPrint(); const t=$('#printSheet').textContent; closePrint(); return t.includes('도평리') && t.includes('검색 장소');})());
 toggleTrip(su); ok('빼면 표식 없어짐', placeLayer.getLayers().length===0);
 vwCall=async()=>{const e=new Error('등록되지 않은 인증키입니다.'); e.code='INVALID_KEY'; throw e;}; setFind(true); $('#q').value='x'; await runFind(); ok('V월드 오류 표시', $('#findOut').textContent.includes('INVALID_KEY') && !!$('#findKey'));
 vwCall=async()=>{throw new Error('network')}; await runFind(); ok('연결 실패 표시', $('#findOut').textContent.includes('연결하지 못했습니다'));
 vwCall=realCall; setFind(false); store.set('vworldKey',''); store.set('places',{});
 // fold
 toggleFold(true); ok('fold', $('#app').classList.contains('fold')); toggleFold(false);
 ok('no errors end', __E.length===0, __E.join(' | '));
 }catch(e){R.push('EXC '+e.message+' '+e.stack);}
 const pre=document.createElement('pre'); pre.id='__T'; pre.textContent=R.join('\n'); document.body.appendChild(pre);
})();
