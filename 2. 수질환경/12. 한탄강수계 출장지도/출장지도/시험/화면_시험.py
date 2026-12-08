# -*- coding: utf-8 -*-
"""화면 자동 시험: 서버를 띄우고 크롬(헤드리스)으로 지도를 열어 시험_화면.js 의 확인 항목을 돌린다.
실행: python 시험/화면_시험.py   (출장지도 폴더에서. 크롬 또는 엣지 필요. 카카오 키가 .env 에 있으면 실제 경로까지 시험)
주의: 브라우저 저장소를 쓰지 않는 새 창으로 돌므로 실제 출장 계획에는 영향 없음"""
import os, shutil, tempfile
import sys, json, threading, subprocess, pathlib, re, html as H, urllib.request
sys.dont_write_bytecode=True
APP=pathlib.Path(__file__).resolve().parents[1]; SP=pathlib.Path(tempfile.mkdtemp())
CANDS=[os.environ.get('CHROME',''), r'C:\Program Files\Google\Chrome\Application\chrome.exe', r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
       '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', shutil.which('google-chrome') or '', shutil.which('chromium') or '']
CH=next((c for c in CANDS if c and pathlib.Path(c).exists()), None)
if not CH: sys.exit('크롬/엣지를 찾지 못했습니다. 환경변수 CHROME 에 실행 파일 경로를 넣으세요.')
sys.path.insert(0,str(APP/'tools'))
import importlib.util
spec=importlib.util.spec_from_file_location('srv',APP/'tools'/'서버.py'); srv=importlib.util.module_from_spec(spec); spec.loader.exec_module(srv)
src=(APP/'한탄강수계_출장지도.html').read_text(encoding='utf-8')
catch="<script>window.__E=[];addEventListener('error',e=>__E.push(String(e.message)+' @'+e.lineno));addEventListener('unhandledrejection',e=>__E.push('rej '+e.reason));window.alert=m=>__E.push('ALERT '+m);window.confirm=()=>true;</script>"
test=(APP/'시험'/'화면_시험.js').read_text(encoding='utf-8')
t=src.replace('<head>','<head>'+catch,1).replace('</body>','<script>'+test+'</script></body>')
tp=SP/'화면_시험.html'; tp.write_text(t,encoding='utf-8'); srv.HTML=tp
s=srv.ThreadingHTTPServer(('127.0.0.1',0),srv.H); srv.PORT=s.server_address[1]; U=f'http://127.0.0.1:{srv.PORT}'; threading.Thread(target=s.serve_forever,daemon=True).start()
# 403 check
r=urllib.request.Request(U+'/api/route',data=b'{}',method='POST',headers={'Content-Type':'application/json'})
try: urllib.request.urlopen(r); print('403 check: FAIL')
except urllib.error.HTTPError as e: print('no-header POST ->',e.code)
out=subprocess.run([CH,'--headless','--disable-gpu','--window-size=1400,900','--virtual-time-budget=25000','--user-data-dir='+str(SP/'prof'),'--dump-dom',U+'/'],capture_output=True,text=True,timeout=120).stdout
m=re.search(r'<pre id="__T">(.*?)</pre>',out,re.S)
print(H.unescape(m.group(1)) if m else 'NO RESULT\n'+out[-1500:])
s.shutdown()
out_txt=H.unescape(m.group(1)) if m else ''
sys.exit(1 if ('FAIL' in out_txt or 'EXC' in out_txt or not m) else 0)
