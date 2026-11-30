# -*- coding: utf-8 -*-
"""
화면_시험.py — 만든 HTML 을 Chrome(Playwright)으로 열어 모든 화면(탭)을 차례로 누르고
  ① 자바스크립트 오류 0 ② 그래프·표가 실제로 그려졌는지 ③ 외부 요청 0 을 확인한다. 화면 사진은 결과 폴더에.

준비(처음 한 번):  python -m pip install playwright  →  python -m playwright install chromium
실행:              python 시험/화면_시험.py [HTML 경로] [결과 폴더]
                   (기본: 프로그램 폴더의 경기북부_한탄강유역측정망.html, 시험/결과/)
"""
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
HTML = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "경기북부_한탄강유역측정망.html"
OUT = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "시험" / "결과"
TABS = ["map", "lab", "prof", "heat", "link", "tms", "wx", "qc", "res"]
# 화면마다 '그려졌어야 하는' 그래프 id
CHARTS = {"map": [], "lab": ["lbChart"], "prof": ["pfChart"], "heat": ["hmChart"], "link": ["lkChart"],
          "tms": ["tmChart", "tmWeek", "tmColor"], "wx": ["wxChart", "flChart"], "qc": ["qcCover"], "res": []}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    errs, ext, fails = [], [], []
    with sync_playwright() as p:
        kw = {}
        for ch in ("chrome", "msedge", None):
            try:
                b = p.chromium.launch(channel=ch) if ch else p.chromium.launch()
                break
            except Exception:  # noqa: BLE001
                continue
        pg = b.new_page(viewport={"width": 1500, "height": 1000})
        pg.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
        pg.on("console", lambda m: errs.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)
        pg.on("request", lambda r: ext.append(r.url) if r.url.startswith("http") else None)
        pg.goto(HTML.resolve().as_uri())
        pg.evaluate("localStorage.clear()")
        pg.reload()
        pg.wait_for_timeout(800)
        for t in TABS:
            pg.click(f'#tabs button[data-v="{t}"]')
            pg.wait_for_timeout(1500)
            for cid in CHARTS[t]:
                n = pg.evaluate(f"(() => {{ const c = CH['{cid}']; if(!c) return -1; const o = c.getOption(); return (o.series||[]).length; }})()")
                if n is None or n <= 0:
                    fails.append(f"{t}: 그래프 {cid} 비어 있음({n})")
            if t == "map":
                n = pg.evaluate("document.querySelectorAll('#map .leaflet-interactive, #map .mk-auto').length")
                if n < 20:
                    fails.append(f"map: 지도 표시 {n}개(너무 적음)")
            if t == "res" and not pg.evaluate("document.querySelector('#rsDoc h1, #rsDoc h2, #rsDoc table') != null"):
                fails.append("res: 요약 문서가 그려지지 않음")
            pg.screenshot(path=str(OUT / f"{TABS.index(t) + 1:02d}_{t}.png"), full_page=True)
        # 상호작용 몇 가지: 기간 버튼, 측정소 바꾸기, 테마
        pg.click('#tabs button[data-v="link"]')
        for st in ["신천", "미산", "한탄강"]:
            pg.click(f'#lkSt button[data-v="{st}"]')
            pg.wait_for_timeout(500)
        pg.click('#pQuick button:has-text("2025년")')
        pg.wait_for_timeout(1500)
        pg.screenshot(path=str(OUT / "10_link_2025_한탄강.png"), full_page=True)
        pg.click("#themeBtn")
        pg.wait_for_timeout(1500)
        pg.click('#tabs button[data-v="map"]')
        pg.wait_for_timeout(1500)
        pg.screenshot(path=str(OUT / "11_map_dark.png"), full_page=False)
        pg.click('#tabs button[data-v="prof"]')
        pg.select_option("#pfRiver", "한탄강")
        pg.click('#pfMode button[data-v="year"]')
        pg.wait_for_timeout(1500)
        pg.screenshot(path=str(OUT / "12_prof_한탄강_dark.png"), full_page=True)
        b.close()
    ext = [u for u in ext if "vworld" not in u]
    print(f"오류 {len(errs)} · 실패 {len(fails)} · 외부 요청 {len(ext)}")
    for x in errs + fails + ext[:10]:
        print("  -", x)
    return 1 if (errs or fails or ext) else 0


if __name__ == "__main__":
    sys.exit(main())
