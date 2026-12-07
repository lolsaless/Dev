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
 // fold
 toggleFold(true); ok('fold', $('#app').classList.contains('fold')); toggleFold(false);
 ok('no errors end', __E.length===0, __E.join(' | '));
 }catch(e){R.push('EXC '+e.message+' '+e.stack);}
 const pre=document.createElement('pre'); pre.id='__T'; pre.textContent=R.join('\n'); document.body.appendChild(pre);
})();
