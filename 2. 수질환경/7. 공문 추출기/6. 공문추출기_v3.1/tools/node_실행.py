# -*- coding: utf-8 -*-
"""Node 시험 스크립트 실행기 (v3.0) — Node.js 가 없으면 VS Code·Positron 에 든 Node 를 찾아 실행한다.

사용:  python tools/node_실행.py 시험/전체_회귀.js [인자…]
       (보통은 회귀시험_windows.bat / 회귀시험_mac.command 를 더블클릭)
"""
import os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from build import find_node  # noqa: E402  (같은 찾기 규칙을 씀)

try:
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

if len(sys.argv) < 2:
    print(__doc__)
    sys.exit(2)
node = find_node()
if not node:
    print('[오류] Node.js 를 찾지 못했습니다. https://nodejs.org 에서 LTS 를 설치하거나, VS Code 를 설치하면 그 안의 Node 를 씁니다.')
    sys.exit(1)
ROOT = os.path.dirname(HERE)
# 출력은 파이프로 받아 그대로 보여 줌 (VS Code·Positron 같은 창 프로그램은 콘솔에 직접 쓰지 못하는 경우가 있어서)
p = subprocess.Popen([node] + sys.argv[1:], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
for line in p.stdout:
    sys.stdout.write(line.decode('utf-8', 'replace'))
    sys.stdout.flush()
sys.exit(p.wait())
