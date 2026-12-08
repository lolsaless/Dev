# -*- coding: utf-8 -*-
"""출장지도 로컬 서버 — 지도 파일을 내 PC 안(127.0.0.1)에서 열고, 파일로는 못 하는 일을 대신한다.

왜 필요한가
  · 카카오 길찾기 API 는 브라우저에서 바로 부르면 CORS 로 막히고, REST 키가 화면에 드러난다.
  · 브라우저는 내 PC 파일(.env, 설정/*.csv)을 직접 쓸 수 없다.

실행:  python tools/서버.py   (또는 출장지도_열기.bat / .command 더블클릭) → 브라우저가 자동으로 열림
표준 라이브러리만 사용. 다른 PC 에서는 접속할 수 없다(127.0.0.1 전용).

주소                  하는 일                                  화면 쪽 파일
GET  /                지도 HTML                                 -
GET  /api/status      서버·키 상태                              js/52_키설정.js
GET  /api/key         키 상태(앞뒤 4자리만)                     js/52_키설정.js
POST /api/key         .env 에 키 저장 {name, value}             js/52_키설정.js
POST /api/key/test    카카오 키 시험(의정부→구리 경로)          js/52_키설정.js
POST /api/route       카카오 도로 경로 {points:[[경도,위도]..]} js/41_경로.js
POST /api/photos      사진 폴더 다시 읽기(tools/사진.py)        js/55_사진.js
GET  /사진_자료/…     변환된 사진·목록                          js/55_사진.js
POST /api/locations   설정/지점_위치수정.csv 저장(+ 새 지점은 조사지점.csv) + 지도 다시 만들기  js/51_위치편집.js
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import threading
import urllib.parse
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import envfile        # noqa: E402
import kakao          # noqa: E402
import loc_edit       # noqa: E402

APP = Path(__file__).resolve().parents[1]
HTML = APP / "한탄강수계_출장지도.html"
BUILD = APP / "tools" / "2_지도만들기.py"
PHOTO = APP / "tools" / "사진.py"
PHOTO_DIR = APP / "사진_자료"        # 변환된 사진(이 폴더 안 파일만 내보냄)
HOST, PORT = "127.0.0.1", 8765
APP_HEADER = "X-Hantan-Map"      # 화면이 보내는 머리글. 다른 웹사이트가 몰래 POST 하는 것을 막는다.
_build_lock = threading.Lock()


def rebuild() -> tuple[bool, str]:
    with _build_lock:
        r = subprocess.run([sys.executable, str(BUILD)], cwd=str(APP), capture_output=True, text=True,
                           encoding="utf-8", errors="replace", timeout=600)
    out = (r.stdout or "") + (r.stderr or "")
    return r.returncode == 0, out[-4000:]


def scan_photos() -> tuple[bool, str]:
    with _build_lock:
        r = subprocess.run([sys.executable, str(PHOTO)], cwd=str(APP), capture_output=True, text=True,
                           encoding="utf-8", errors="replace", timeout=900,
                           env=dict(os.environ, PYTHONIOENCODING="utf-8"))
    return r.returncode == 0, ((r.stdout or "") + (r.stderr or ""))[-3000:]


def save_locations(body: dict) -> tuple[int, dict]:
    rows = body.get("rows")
    if not isinstance(rows, list):
        return 400, {"error": "rows 가 없습니다."}
    adds = body.get("add") or []
    errs = loc_edit.check(rows)
    if errs:
        return 400, {"error": "; ".join(errs)}
    errs, bak2 = loc_edit.add_points(adds)        # 새 지점은 조사지점.csv 에(먼저 검사, 실패하면 아무것도 안 씀)
    if errs:
        return 400, {"error": "; ".join(errs)}
    bak = loc_edit.save(rows)
    ok, log = rebuild()
    if not ok:
        return 500, {"error": "지도 다시 만들기 실패(설정 파일은 저장됨)", "log": log, "backup": bak}
    return 200, {"ok": True, "n": len(rows), "backup": bak, "log": log}


class H(BaseHTTPRequestHandler):
    def _send(self, code, data, ctype="application/json; charset=utf-8"):
        b = data if isinstance(data, bytes) else json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(b)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        if self.path in ("/", "/index.html"):
            if not HTML.exists():
                return self._send(404, {"error": "지도 파일이 없습니다. 지도_다시만들기 를 먼저 실행하세요."})
            return self._send(200, HTML.read_bytes(), "text/html; charset=utf-8")
        path = urllib.parse.unquote(self.path.split("?")[0])
        if path.startswith("/사진_자료/"):
            name = path[len("/사진_자료/"):]
            if re.fullmatch(r"목록\.js|[tv]_[0-9a-f]{16}\.jpg", name) and (PHOTO_DIR / name).is_file():
                ctype = "text/javascript; charset=utf-8" if name.endswith(".js") else "image/jpeg"
                return self._send(200, (PHOTO_DIR / name).read_bytes(), ctype)
            return self._send(404, {"error": "없는 파일"})
        if self.path == "/api/status":
            return self._send(200, {"ok": True, "key": bool(envfile.read("KAKAO_REST_KEY"))})
        if self.path == "/api/key":
            return self._send(200, {k: envfile.mask(envfile.read(k)) for k in envfile.NAMES})
        self._send(404, {"error": "없는 주소"})

    def do_POST(self):
        # 같은 화면에서 온 요청만 받는다(다른 사이트는 이 머리글을 붙이면 브라우저가 먼저 막는다)
        if self.headers.get(APP_HEADER) != "1" or self.headers.get("Host") not in (f"{HOST}:{PORT}", f"localhost:{PORT}"):
            return self._send(403, {"error": "이 지도 화면에서만 요청할 수 있습니다."})
        n = int(self.headers.get("Content-Length") or 0)
        if n > 500_000:
            return self._send(413, {"error": "요청이 너무 큽니다."})
        try:
            body = json.loads(self.rfile.read(n).decode("utf-8") or "{}")
        except json.JSONDecodeError:
            return self._send(400, {"error": "JSON 형식 오류"})
        if self.path == "/api/route":
            return self._send(*kakao.route(body.get("points") or [], body.get("priority") or "RECOMMEND"))
        if self.path == "/api/key":
            try:
                envfile.write(str(body.get("name")), str(body.get("value") or ""))
            except ValueError as e:
                return self._send(400, {"error": str(e)})
            return self._send(200, {"ok": True})
        if self.path == "/api/key/test":
            ok, msg = kakao.test(body.get("value") or None)
            return self._send(200, {"ok": ok, "msg": msg})
        if self.path == "/api/photos":
            ok, log = scan_photos()
            return self._send(200 if ok else 500, {"ok": ok, "log": log, "error": "" if ok else "사진 읽기 실패"})
        if self.path == "/api/locations":
            return self._send(*save_locations(body))
        self._send(404, {"error": "없는 주소"})

    def log_message(self, fmt, *args):
        sys.stdout.write("  " + (fmt % args) + "\n")


def main():
    srv = ThreadingHTTPServer((HOST, PORT), H)          # 127.0.0.1 만: 다른 PC 에서는 접속 불가
    url = f"http://{HOST}:{PORT}/"
    print(f"출장지도 서버: {url}  (끄려면 이 창을 닫거나 Ctrl+C)")
    print("카카오 키:", "있음" if envfile.read("KAKAO_REST_KEY") else "없음 → 화면의 [API 키]에서 넣으세요")
    print("현장 사진 확인 중…", flush=True)
    print(scan_photos()[1].strip())
    if "--no-browser" not in sys.argv:
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
