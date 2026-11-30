# -*- coding: utf-8 -*-
"""
build.py — 부품(소스/) + 연구사업 원자료를 합쳐 '경기북부_한탄강유역측정망.html' 한 파일로 만든다.

사용법 (프로그램 폴더에서. Mac 은 python 대신 python3)
    python tools/build.py              # 원자료 읽기 → 부품 조립 → 검사 → HTML 저장
    python tools/build.py --cache      # 원자료를 다시 읽지 않고 지난번 자료(빌드결과/_data.js)로 조립(화면만 고칠 때, 빠름)
    python tools/build.py --check      # 검사만(파일을 만들지 않음)
    python tools/build.py --src "D:/GitHub/연구사업"   # 원자료 폴더를 직접 지정(기본: 위쪽 폴더에서 자동으로 찾음)
    python tools/build.py --key        # 프로그램 폴더 .env 의 VWORLD_API_KEY 를 넣어 빌드(배경지도). 공유본은 키 없이(기본)
    python tools/build.py --out 다른이름.html

빌드가 하는 일
1. 소스/빌드목록.txt 순서대로 부품을 읽는다.
     .css → <style> 한 곳 / .html → 화면 / 10_외부라이브러리 .js → 따로 <script> / 나머지 .js → 한 <script>
   부품 앞에 /* ===== 부품: 경로 ===== */ 표시를 넣어 브라우저 오류(F12)에서 부품을 찾을 수 있게 한다.
2. 검사한다(목록·파일, 이름 중복, </script, 문법(Node.js 있을 때), 외부 주소). 오류가 하나라도 있으면 HTML 을 만들지 않고 기존 파일을 그대로 둔다.
3. 이전 HTML 은 빌드결과/이전/ 에 보관(최근 5개), 문서/부품지도.md 를 새로 만든다.
"""
import argparse
import json
import re
import shutil
import subprocess
import sys
import tempfile
from datetime import datetime
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
ROOT = TOOLS.parent
sys.path.insert(0, str(TOOLS))

SRC = ROOT / "소스"
OUTDIR = ROOT / "빌드결과"
OUT_NAME = "경기북부_한탄강유역측정망.html"
LIST_FILE = SRC / "빌드목록.txt"
VERSION_FILE = SRC / "버전.txt"
FIX_FILE = SRC / "자주하는수정.txt"
DATA_CACHE = OUTDIR / "_data.js"
PARTMAP = ROOT / "문서" / "부품지도.md"
NOT_PARTS = {"빌드목록.txt", "버전.txt", "자주하는수정.txt"}
ALLOWED_HOSTS = ("api.vworld.kr", "www.vworld.kr", "www.w3.org")
KEEP_OLD = 5
HEAD_META = '<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n'


class BuildError(Exception):
    pass


def nfc(s):
    import unicodedata
    return unicodedata.normalize("NFC", str(s))


# ── 부품 목록 ─────────────────────────────────────────────
def read_list():
    if not LIST_FILE.exists():
        raise BuildError(f"빌드목록이 없습니다: {LIST_FILE}")
    parts = []
    for ln in LIST_FILE.read_text(encoding="utf-8").splitlines():
        ln = ln.split("#", 1)[0].strip()
        if ln:
            parts.append(nfc(ln.replace("\\", "/")))
    return parts


def part_path(p):
    """맥(NFD)으로 저장된 한글 부품 이름도 찾는다."""
    q = SRC / p
    if q.exists():
        return q
    cur = SRC
    for seg in p.split("/"):
        nxt = None
        if cur.exists():
            for c in cur.iterdir():
                if nfc(c.name) == nfc(seg):
                    nxt = c
                    break
        if nxt is None:
            return SRC / p
        cur = nxt
    return cur


def kind_of(path):
    if path.endswith(".css"):
        return "css"
    if path.endswith(".html"):
        return "head" if path.startswith("00_틀/01_") else "html"
    if path.endswith(".geojson"):
        return "geo"
    if path.endswith(".js"):
        return "lib" if path.startswith("10_외부라이브러리/") else "js"
    return "unknown"


def read_header(text):
    """부품 머리말: [경로] 제목 / 하는 일 / 주요 이름 / 이럴 때 고침"""
    m = re.search(r"\[([^\]]+)\]\s*(.*?)\n\s*하는 일\s*:\s*(.*?)\n\s*주요 이름\s*:\s*(.*?)\n\s*이럴 때 고침\s*:\s*(.*?)(?:-->)?\s*\n", text[:2500])
    if not m:
        return None
    return {"title": m.group(2).strip(), "does": m.group(3).strip(), "names": m.group(4).strip(), "fix": m.group(5).strip().rstrip("-> ").strip()}


# ── 자료 ─────────────────────────────────────────────────
def data_line(args, warns):
    if args.cache:
        if not DATA_CACHE.exists():
            raise BuildError("지난번 자료(빌드결과/_data.js)가 없습니다. --cache 없이 한 번 빌드하세요.")
        line = DATA_CACHE.read_text(encoding="utf-8").strip()
        D = json.loads(line[len("const D = "):-1])
    else:
        import data_builder  # 필요할 때만 읽음(pandas 필요)
        D, dw = data_builder.build_data(ROOT, args.src)
        warns.extend(dw)
        OUTDIR.mkdir(exist_ok=True)
        D["meta"]["vworldKey"] = ""
        DATA_CACHE.write_text("const D = " + json.dumps(D, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    if args.key:
        import data_builder
        k = data_builder.read_env_key(ROOT)
        if not k:
            warns.append("--key: 프로그램 폴더 .env 에 VWORLD_API_KEY 가 없어 키 없이 빌드")
        D["meta"]["vworldKey"] = k
    else:
        D["meta"]["vworldKey"] = ""
    return "const D = " + json.dumps(D, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") + ";", D


# ── 조립 ─────────────────────────────────────────────────
def assemble(parts, dline, version):
    head, css, html, libs, js = [], [], [], [], []
    for p in parts:
        text = part_path(p).read_text(encoding="utf-8").replace("\r\n", "\n").rstrip("\n")
        k = kind_of(p)
        if k == "head":
            head.append(text)
        elif k == "css":
            css.append(f"/* ===== 부품: {p} ===== */\n{text}")
        elif k == "html":
            html.append(f"<!-- ===== 부품: {p} ===== -->\n{text}")
        elif k == "geo":
            libs.append(f"<script>window.GEO_SIGUNGU = {text};</script>")
        elif k == "lib":
            libs.append(f"<script>{text}</script>")
        elif k == "js":
            js.append(f"/* ===== 부품: {p} ===== */\n{text}")
    app = '"use strict";\n' + "\n\n".join(js)
    body = ("\n".join(html) + "\n" + "\n".join(libs) + f'\n<script>window.APP_VERSION = "{version}";\n' + dline +
            "</script>\n<script>\n" + app + "\n</script>\n")
    out = ('<!doctype html>\n<html lang="ko">\n<head>\n' + HEAD_META + "\n".join(head) + "\n<style>\n" + "\n\n".join(css) +
           "\n</style>\n</head>\n<body>\n" + body + "</body>\n</html>\n")
    return out, app


# ── 검사 ─────────────────────────────────────────────────
DECL = re.compile(r"^(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)|^(?:const|let|var|class)\s+([A-Za-z_$][\w$]*)")


def top_names(text):
    names = []
    for ln in text.split("\n"):
        m = DECL.match(ln)
        if not m:
            continue
        names.append(m.group(1) or m.group(2))
        mm = re.match(r"^(?:let|var|const)\s+(.+?);?\s*$", ln)
        if mm and not re.search(r"=>|function|\{|\(|\[", mm.group(1).split("=", 1)[0]):
            for seg in re.split(r",(?![^(\[{]*[)\]}])", mm.group(1)):
                nm = seg.split("=", 1)[0].strip()
                if re.fullmatch(r"[A-Za-z_$][\w$]*", nm):
                    names.append(nm)
    return list(dict.fromkeys(names))


def check(parts, app, html_out):
    errs, warns = [], []
    for p in parts:
        if not part_path(p).exists():
            errs.append(f"목록에 있지만 파일이 없음: 소스/{p}")
        elif kind_of(p) == "unknown":
            errs.append(f"알 수 없는 파일 종류(.html/.css/.js/.geojson 만 가능): 소스/{p}")
    listed = set(parts)
    for f in sorted(SRC.rglob("*")):
        rel = nfc(f.relative_to(SRC).as_posix())
        if f.is_file() and rel not in listed and nfc(f.name) not in NOT_PARTS and not f.name.startswith("."):
            warns.append(f"목록에 없는 부품(빌드에 안 들어감): 소스/{rel} → 쓰려면 소스/빌드목록.txt 에 한 줄 추가")
    if errs:
        return errs, warns
    seen = {}
    for p in parts:
        if kind_of(p) != "js":
            continue
        t = part_path(p).read_text(encoding="utf-8")
        if "</script" in t.lower():
            errs.append(f'"</script" 글자가 있으면 화면이 깨집니다 → <\\/script 로 쓰세요: {p}')
        for n in top_names(t):
            if n in seen and seen[n] != p:
                errs.append(f'이름 "{n}" 이(가) 두 부품에 있음: {seen[n]} / {p}')
            seen.setdefault(n, p)
        if not read_header(t):
            warns.append(f"머리말(하는 일·주요 이름·이럴 때 고침)이 없는 부품: {p}")
        for host in re.findall(r"https?://([\w.-]+)", t):
            if host not in ALLOWED_HOSTS:
                errs.append(f"외부 주소 {host} (행정망에서 막힘): {p}")
    node = shutil.which("node")
    if node:
        with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False, encoding="utf-8") as t:
            t.write(app)
        r = subprocess.run([node, "--check", t.name], capture_output=True, text=True, encoding="utf-8")
        Path(t.name).unlink(missing_ok=True)
        if r.returncode:
            msg = (r.stderr or "").strip().splitlines()
            errs.append("자바스크립트 문법 오류: " + " / ".join(msg[:4]))
    else:
        warns.append("Node.js 가 없어 문법 검사를 건너뜀(브라우저 F12 콘솔에서 확인)")
    for p in parts:   # 우리 부품(html)이 외부 파일을 불러오는지(라이브러리 안의 안내 링크는 제외)
        if kind_of(p) in ("html", "head"):
            for host in re.findall(r'(?:src|href)\s*=\s*["\']https?://([\w.-]+)', part_path(p).read_text(encoding="utf-8")):
                if host not in ALLOWED_HOSTS:
                    errs.append(f"HTML 부품이 외부 파일을 불러옴: {host} ({p})")
    return errs, warns


# ── 부품지도 ─────────────────────────────────────────────
GROUPS = [("00_틀", "화면 틀(HTML)"), ("01_디자인", "디자인(CSS)"), ("02_화면", "화면별 자리(HTML)"),
          ("10_외부라이브러리", "외부 라이브러리 — 고치지 않음"), ("20_공통", "공통 — 자료·통계·색·그래프·표"),
          ("30_틀동작", "틀 동작 — 탭·기간"), ("40_화면", "화면별 동작"), ("90_시작", "시작")]


def write_partmap(parts, version, size_mb):
    lines = [f"# 부품지도 v{version} (자동 생성 — tools/build.py 가 빌드할 때마다 고쳐 씀, 직접 고치지 말 것)", "",
             "고칠 내용이 생기면 **이 표에서 부품을 찾아 그 파일만** 고친 뒤 `python tools/build.py --cache`(화면만) 또는 `python tools/build.py`(자료까지)로 빌드한다.",
             "부품 설명은 각 파일 맨 위 머리말(하는 일·주요 이름·이럴 때 고침)에서 가져온다. 머리말을 고치면 이 표도 바뀐다.",
             f"마지막 빌드: {datetime.now():%Y-%m-%d %H:%M} · HTML {size_mb:.1f} MB · 부품 {len(parts)}개", "",
             "## 자주 하는 수정 → 고칠 부품", "", "| 이런 수정 | 고칠 곳 | 찾을 이름 |", "|---|---|---|"]
    if FIX_FILE.exists():
        for ln in FIX_FILE.read_text(encoding="utf-8").splitlines():
            if ln.strip() and not ln.startswith("#") and ln.count("|") >= 2:
                a, b, c = [x.strip() for x in ln.split("|", 2)]
                lines.append(f"| {a} | `{b}` | {c} |")
    lines += ["", "## 흐름(누가 누구를 쓰나)", "", "```",
              "연구사업/data_연구원·data_tms·data_weather ─┐",
              "연구사업/analysis_hantan_river/config.py ───┼─ tools/data_builder.py ─→ 자료 D (빌드결과/_data.js)",
              "  00_설정/site_basin.csv, results/*_summary.md ┘                         │",
              "설정/종단순서.csv ─────────────────────────────┘                         ▼",
              "소스/빌드목록.txt 순서대로 ─ tools/build.py ─→ 경기북부_한탄강유역측정망.html (한 파일, 외부 연결 0)",
              "  20_공통(자료·통계·색·그래프·표) → 30_틀동작(탭·기간) → 40_화면(화면별) → 90_시작",
              "```", ""]
    for g, title in GROUPS:
        rows = [p for p in parts if p.startswith(g + "/")]
        if not rows:
            continue
        lines += [f"## {title}", "", "| 파일 | 줄 | 하는 일 | 주요 이름 | 이럴 때 고침 |", "|---|---|---|---|---|"]
        for p in rows:
            t = part_path(p).read_text(encoding="utf-8")
            if g == "10_외부라이브러리":
                lines.append(f"| `{p}` | - | 공개 라이브러리 원본(ECharts 5.5.1·Leaflet 1.9.4·경기 북부 시군 경계) | - | 고치지 않음 |")
                continue
            h = read_header(t) or {"does": "(머리말 없음)", "names": "", "fix": ""}
            esc_ = lambda s: s.replace("|", "\\|")
            lines.append(f"| `{p}` | {t.count(chr(10)) + 1} | {esc_(h['does'])} | {esc_(h['names'])} | {esc_(h['fix'])} |")
        lines.append("")
    lines += ["## 도구(tools/)", "", "| 파일 | 하는 일 |", "|---|---|",
              "| `tools/data_builder.py` | 원자료 → 자료 D. 맨 위 상수(항목·등급·거리·예비 설정)만 고친다 |",
              "| `tools/build.py` | 부품 조립·검사·부품지도 생성 |",
              "| `시험/화면_시험.py` | Chrome 으로 모든 화면을 열어 오류·그래프 확인(Playwright 필요) |", ""]
    PARTMAP.parent.mkdir(exist_ok=True)
    PARTMAP.write_text("\n".join(lines), encoding="utf-8")


# ── 실행 ─────────────────────────────────────────────────
def main():
    ap = argparse.ArgumentParser(description="경기북부 한탄강 유역 측정망 대시보드 빌드")
    ap.add_argument("--cache", action="store_true", help="지난번 자료로 조립(원자료 안 읽음)")
    ap.add_argument("--check", action="store_true", help="검사만")
    ap.add_argument("--src", help="연구사업 폴더 위치")
    ap.add_argument("--key", action="store_true", help=".env 의 V월드 키를 넣어 빌드")
    ap.add_argument("--out", default=OUT_NAME, help="만들 HTML 이름(프로그램 폴더 안)")
    args = ap.parse_args()
    warns = []
    try:
        version = VERSION_FILE.read_text(encoding="utf-8").strip() if VERSION_FILE.exists() else "?"
        parts = read_list()
        dline, D = data_line(args, warns)
        html_out, app = assemble(parts, dline, version)
        errs, cw = check(parts, app, html_out)
        warns += cw
    except (BuildError, FileNotFoundError) as e:
        print("[오류]", e)
        return 1
    for w in warns:
        print("[경고]", w)
    if errs:
        for e in errs:
            print("[오류]", e)
        print("빌드하지 않았습니다(기존 HTML 그대로).")
        return 1
    size = len(html_out.encode("utf-8")) / 1e6
    if args.check:
        print(f"검사 통과 · 부품 {len(parts)}개 · 예상 크기 {size:.1f} MB")
        return 0
    out = ROOT / args.out
    if out.exists():
        old = OUTDIR / "이전"
        old.mkdir(parents=True, exist_ok=True)
        shutil.copy2(out, old / f"{out.stem}_{datetime.now():%Y%m%d_%H%M%S}.html")
        for f in sorted(old.glob(f"{out.stem}_*.html"))[:-KEEP_OLD]:
            try:
                f.unlink()
            except OSError:
                pass
    out.write_text(html_out, encoding="utf-8")
    write_partmap(parts, version, size)
    print(f"완료: {out.name} ({size:.1f} MB) · 부품 {len(parts)}개 · 자료 {D['days']['start']} ~ {D['days']['n']}일"
          f" · 연구원 {len(D['lab']['pts'])}지점 · 처리장 {len(D['tms']['sites'])}곳 · 부품지도 갱신")
    return 0


if __name__ == "__main__":
    sys.exit(main())
