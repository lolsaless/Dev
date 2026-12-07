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
 const p=DATA.points.find(x=>x.n==='공릉천6'); ok('공릉천6 no pos', p && p.lat==null);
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
 resetLoc(p.uid); ok('reset', p.lat==null && p.n==='공릉천6' && !LOC[p.uid]);
 $('#locModal').hidden=true;
 // key
 const k=await api('/api/key'); ok('key masked', k.KAKAO_REST_KEY && k.KAKAO_REST_KEY.includes('…') && k.KAKAO_REST_KEY.length<12, k.KAKAO_REST_KEY);
 openKey(); await sleep(300); ok('key modal', $('#keyBody').textContent.includes('저장되어 있음'));
 const tt=await api('/api/key/test',{}); ok('kakao test', tt.ok, tt.msg);
 $('#keyModal').hidden=true;
 // route real
 S.plan.items=[]; ['신천1','신천2','신천3','신천4'].forEach(n=>{const q=DATA.points.find(x=>x.n===n); if(q) S.plan.items.push({u:q.uid,done:false});});
 S.plan.start='none'; renderTrip(); await drawRoute(); await sleep(300);
 ok('real route', S.route && S.route.legs.length===3, S.route && (S.route.dist+' m, '+S.route.time+' s'));
 ok('route drawn', routeLayer.getLayers().length>0, routeLayer.getLayers().length);

 // v2.3: 자동측정소 심볼 하나
 ok('sym tms merged', SYM.cat.tms && !SYM.cat.tmsSurvey && !SYM.cat.tmsRef);
 openSym(); ok('sym editor one tms row', (document.querySelector('#symModal').textContent.match(/자동측정소/g)||[]).length===1 && !document.querySelector('#symModal').textContent.includes('참고 자동측정소')); $('#symModal').hidden=true;
 // v2.3: 출장 이름·달력·저장·새 계획 없음
 ok('no plan name/date/save', !$('#planName') && !$('#planDate') && !$('#planSave') && !$('#planNew') && !$('#planSaved'));
 // v2.3: 하천 칩 같은 너비, 창릉천·공릉천 분리, 영평천
 const ws=[...document.querySelectorAll('#rivbar button')].map(b=>Math.round(b.getBoundingClientRect().width)); ok('chips equal width', ws.length>3 && new Set(ws).size===1, ws.join(','));
 ok('창릉천/공릉천 split', TABS.includes('창릉천') && TABS.includes('공릉천'), TABS.join(','));
 ok('영평천 5 points', DATA.points.filter(x=>x.tab==='영평천').length===5, DATA.points.filter(x=>x.tab==='영평천').map(x=>x.n).join(','));
 // v2.3: 집수구역 툴팁 없음
 let tipN=0; LY.area && LY.area.eachLayer(l=>{ if(l.getTooltip&&l.getTooltip()&&String(l.getTooltip().getContent()).includes('집수구역')) tipN++; }); ok('no catchment tooltip', tipN===0, tipN);
 ok('areas pane no pointer', map.getPane('areas').style.pointerEvents==='none');
 // v2.3: 공릉천1~5 + 주변 처리장 + A4
 clearRoute(); S.plan.items=[]; S.plan.plOff=[]; ['공릉천1','공릉천2','공릉천3','공릉천4','공릉천5'].forEach(n=>S.plan.items.push({u:DATA.points.find(x=>x.n===n).uid,done:false})); savePlan(); renderTrip();
 const np=nearPlants(); ok('near plants found', np.length>0, np.map(x=>x.p.n+' '+x.d.toFixed(1)).join(', '));
 ok('near list shown', $('#nearPl').querySelectorAll('[data-np]').length===np.length);
 openPrint(); await sleep(200); const pr=printRows();
 ok('print rows', pr.length===5+np.length && pr.filter(r=>!r.plant).length===5, pr.map(r=>r.no+r.o.n).join(','));
 ok('print svg', !!$('#printSheet svg') && (window.__s=[$('#printSheet svg').querySelectorAll('circle.pm-pt').length,$('#printSheet svg').querySelectorAll('rect.pm-pl').length]) && $('#printSheet svg').querySelectorAll('circle.pm-pt').length===5 && $('#printSheet svg').querySelectorAll('rect.pm-pl').length===np.length+1, String(window.__s));
 ok('print table', $('#printSheet tbody').querySelectorAll('tr').length===pr.length && $('#printSheet').textContent.includes('공릉천3'));
 const sh=$('#printSheet').getBoundingClientRect(), mm=sh.width/210; ok('fits A4 one page', sh.height/mm<=297.5, (sh.height/mm).toFixed(1)+' mm');
 const c0=$('#nearPl [data-np]'); if(c0){ c0.checked=false; c0.onchange(); ok('uncheck plant removes', printRows().length===pr.length-1); c0.checked=true; c0.onchange(); }
 window.__PRINT_OK=1;
 // v2.3: 새 지점 추가(다시 읽기는 막고 검사)
 const _re=reopenAfterReload; reopenAfterReload=()=>{}; openLoc();
 ok('new form', !!$('#nwName') && !!$('#nwAdd'));
 $('#nwName').value='시험지점'; $('#nwStream').value='영평천'; $('#nwLat').value='99'; $('#nwLon').value='127'; $('#nwAdd').onclick(); ok('new reject range', NEWPTS.length===0);
 $('#nwLat').value='37.95'; $('#nwAdd').onclick(); ok('new add', NEWPTS.length===1 && JSON.parse(localStorage.getItem(STORE_KEY)).newPts[0].n==='시험지점', JSON.stringify(NEWPTS));
 NEWPTS=[]; saveNew(); reopenAfterReload=_re; $('#locModal').hidden=true;
 // fold
 toggleFold(true); ok('fold', $('#app').classList.contains('fold')); toggleFold(false);
 ok('no errors end', __E.length===0, __E.join(' | '));
 }catch(e){R.push('EXC '+e.message+' '+e.stack);}
 const pre=document.createElement('pre'); pre.id='__T'; pre.textContent=R.join('\n'); document.body.appendChild(pre);
})();
