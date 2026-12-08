# -*- coding: utf-8 -*-
"""현장 사진 → 지도에 쓸 목록·작은 그림·큰 그림. 원본 사진은 읽기만 한다.

실행:  python tools/사진.py          (출장지도 폴더에서. 사진_가져오기.bat / .command 도 같은 일)
입력:  설정/설정.json 의 "사진_폴더" + 이 폴더(HTML 옆)의 '사진' 폴더가 있으면 그것도(하위 폴더 포함)
출력:  사진_자료/목록.js, t_*.jpg(작은 그림), v_*.jpg(큰 그림). 이 폴더는 지워도 다시 만들어진다.

HEIC·HEIF 를 읽으려면 Pillow, pillow-heif 가 필요하다. 없으면 프로젝트의 .venv 를 만들어 한 번만 설치한다.
설치할 수 없는 PC(인터넷 차단)에서는 JPG 만 원본 그대로 복사해 쓴다. 전체 구조: 문서/부품설계도.md
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import struct
import subprocess
import sys
from datetime import datetime
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402

EXTS = {".jpg", ".jpeg", ".jpe", ".jfif", ".mpo", ".heic", ".heif", ".hif", ".avif",
        ".png", ".webp", ".tif", ".tiff", ".dng", ".gif", ".bmp"}
BIG, SMALL = 1920, 160                 # 큰 그림·작은 그림의 긴 변(px)
OUT = C.APP / "사진_자료"
VENV = C.ROOT / ".venv"
NEED = ["pillow>=11", "pillow-heif>=0.18"]


def photo_dir(cfg) -> Path:
    p = Path(str(cfg.get("사진_폴더") or "../사진")).expanduser()
    return p if p.is_absolute() else (C.CFG_DIR / p).resolve()


def photo_dirs(cfg) -> list[Path]:
    """설정한 폴더, 그리고 설정이 다른 곳이면 HTML 옆의 '사진' 폴더(있을 때만)."""
    out = [photo_dir(cfg)]
    beside = C.APP / "사진"
    if beside.is_dir() and beside.resolve() != out[0].resolve():
        out.append(beside)
    return out


# ───────────── 라이브러리 준비 ─────────────
def have_libs() -> bool:
    try:
        import PIL  # noqa: F401
        import pillow_heif  # noqa: F401
        return True
    except ImportError:
        return False


def venv_python() -> Path:
    return VENV / ("Scripts/python.exe" if os.name == "nt" else "bin/python")


def switch_to_venv():
    """라이브러리가 없으면 .venv 를 만들어 설치하고 그 파이썬으로 다시 실행. 실패하면 그대로 돌아온다."""
    if have_libs() or os.environ.get("HANTAN_VENV"):
        return
    try:
        if not venv_python().exists():
            print("사진 변환 도구를 처음 설치합니다(한 번만, 인터넷 필요)…", flush=True)
            subprocess.run([sys.executable, "-m", "venv", str(VENV)], check=True)
        env = dict(os.environ, HANTAN_VENV="1")
        ok = subprocess.run([str(venv_python()), "-c", "import PIL, pillow_heif"], capture_output=True).returncode == 0
        if not ok:
            subprocess.run([str(venv_python()), "-m", "pip", "install", "--quiet", *NEED], check=True, timeout=600)
        sys.exit(subprocess.run([str(venv_python()), str(Path(__file__).resolve())], env=env).returncode)
    except (subprocess.SubprocessError, OSError) as e:
        print(f"[확인] 변환 도구 설치 실패 → JPG 만 처리합니다: {e}")


# ───────────── 촬영 정보 읽기 ─────────────
def dms(v, ref):
    d = float(v[0]) + float(v[1]) / 60 + float(v[2]) / 3600
    return -d if str(ref).upper().startswith(("S", "W")) else d


def clean(lat, lon, dt):
    if lat is not None and not (33 <= lat <= 39.5 and 124 <= lon <= 132):
        lat = lon = None            # 0,0 같은 빈 값·국외 좌표는 쓰지 않음
    m = re.match(r"(\d{4})[:\-](\d\d)[:\-](\d\d)[ T](\d\d):(\d\d)", str(dt or ""))
    return lat, lon, (f"{m[1]}-{m[2]}-{m[3]}", f"{m[4]}:{m[5]}") if m and m[1] > "1990" else None


def exif_pillow(im):
    ex = im.getexif()
    sub, gps = ex.get_ifd(0x8769), ex.get_ifd(0x8825)
    lat = lon = None
    try:
        if gps.get(2) and gps.get(4):
            lat, lon = dms(gps[2], gps.get(1, "N")), dms(gps[4], gps.get(3, "E"))
    except (TypeError, ValueError, ZeroDivisionError):
        lat = lon = None
    return clean(lat, lon, sub.get(36867) or sub.get(36868) or ex.get(306))


def exif_jpeg(path: Path):
    """Pillow 가 없을 때 JPG 의 EXIF 만 직접 읽기(표준 라이브러리)."""
    b = path.read_bytes()[:262144]
    i = b.find(b"Exif\x00\x00")
    if i < 0:
        return None, None, None
    t = b[i + 6:]
    e = "<" if t[:2] == b"II" else ">"
    size = {1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8}

    def ifd(off):
        out = {}
        for k in range(struct.unpack(e + "H", t[off:off + 2])[0]):
            tag, typ, n, val = struct.unpack(e + "HHI4s", t[off + 2 + k * 12:off + 14 + k * 12])
            ln = size.get(typ, 1) * n
            raw = val[:ln] if ln <= 4 else t[struct.unpack(e + "I", val)[0]:][:ln]
            if typ == 2:
                out[tag] = raw.split(b"\x00")[0].decode("ascii", "replace")
            elif typ in (4, 3):
                out[tag] = struct.unpack(e + ("I" if typ == 4 else "H"), raw[:size[typ]])[0]
            elif typ == 5:
                v = struct.unpack(e + "I" * (2 * n), raw)
                out[tag] = [v[j] / v[j + 1] if v[j + 1] else 0 for j in range(0, 2 * n, 2)]
        return out

    try:
        top = ifd(struct.unpack(e + "I", t[4:8])[0])
        sub = ifd(top[0x8769]) if 0x8769 in top else {}
        gps = ifd(top[0x8825]) if 0x8825 in top else {}
        lat = dms(gps[2], gps.get(1, "N")) if 2 in gps and 4 in gps else None
        lon = dms(gps[4], gps.get(3, "E")) if lat is not None else None
        return clean(lat, lon, sub.get(36867) or top.get(306))
    except (struct.error, KeyError, IndexError, ValueError):
        return None, None, None


def date_from(path: Path):
    """촬영 정보에 날짜가 없을 때: 파일 이름(20261208…) → 파일 수정 시각. 화면에 '확인 필요'로 표시된다."""
    m = re.search(r"(20\d\d)[-_]?(0[1-9]|1[0-2])[-_]?([0-3]\d)", path.name)
    if m:
        return (f"{m[1]}-{m[2]}-{m[3]}", ""), "파일 이름"
    d = datetime.fromtimestamp(path.stat().st_mtime)
    return (d.strftime("%Y-%m-%d"), d.strftime("%H:%M")), "파일 날짜"


# ───────────── 한 장 처리 ─────────────
def one(path: Path, key: str, pil: bool):
    th, im_ = OUT / f"t_{key}.jpg", OUT / f"v_{key}.jpg"
    if pil:
        from PIL import Image, ImageOps
        with Image.open(path) as im:
            lat, lon, dt = exif_pillow(im)
            if not (th.exists() and im_.exists()):
                v = ImageOps.exif_transpose(im).convert("RGB")
                v.thumbnail((BIG, BIG))
                v.save(im_, "JPEG", quality=85)      # 저장본에는 촬영 정보(EXIF)를 넣지 않음
                v.thumbnail((SMALL, SMALL))
                v.save(th, "JPEG", quality=80)
        rel_t = th.name
    else:
        if path.suffix.lower() not in (".jpg", ".jpeg", ".jpe", ".jfif"):
            raise ValueError("변환 도구(Pillow)가 없어 JPG 만 처리할 수 있음")
        lat, lon, dt = exif_jpeg(path)
        if not im_.exists():
            shutil.copyfile(path, im_)
        rel_t = im_.name
    how = ""
    if not dt:
        dt, how = date_from(path)
    return {"f": C.nfc(path.name), "d": dt[0], "t": dt[1], "how": how,
            "lat": None if lat is None else round(lat, 6), "lon": None if lon is None else round(lon, 6),
            "th": f"사진_자료/{rel_t}", "im": f"사진_자료/{im_.name}"}


def run() -> dict:
    cfg = C.load_config()
    src = photo_dir(cfg)
    src.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(exist_ok=True)
    pil = have_libs()
    if pil:
        import pillow_heif
        pillow_heif.register_heif_opener()
    items, failed = [], []
    dirs, seen = photo_dirs(cfg), set()
    for base, p in ((d, p) for d in dirs for p in sorted(d.rglob("*"))):
        if not p.is_file() or p.name.startswith(".") or p.suffix.lower() not in EXTS:
            continue
        st = p.stat()
        key = hashlib.sha1(f"{p.relative_to(base)}|{st.st_size}|{int(st.st_mtime)}|{int(pil)}".encode()).hexdigest()[:16]
        if key in seen:             # 두 폴더에 같은 사진이 있으면 한 번만
            continue
        seen.add(key)
        try:
            items.append(one(p, key, pil))
        except Exception as e:      # 한 장이 실패해도 나머지는 계속
            failed.append({"f": C.nfc(p.name), "why": str(e)[:120]})
    keep = {Path(x[k]).name for x in items for k in ("th", "im")}
    for f in OUT.glob("[tv]_*.jpg"):     # 원본에서 없어진 사진의 변환본 정리(이 도구가 만든 파일만)
        if f.name not in keep:
            f.unlink()
    items.sort(key=lambda x: (x["d"], x["t"], x["f"]))
    data = {"made": datetime.now().strftime("%Y-%m-%d %H:%M"), "folder": src.name, "items": items, "failed": failed}
    js = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
    (OUT / "목록.js").write_text("window.HANTAN_PHOTOS=" + js + ";\n", encoding="utf-8")
    nogps = sum(1 for x in items if x["lat"] is None)
    print(f"현장 사진 {len(items)}장 (위치 없음 {nogps}장, 실패 {len(failed)}장) — 폴더: {', '.join(str(d) for d in dirs)}")
    for x in failed:
        print(f"  [실패] {x['f']}: {x['why']}")
    return data


if __name__ == "__main__":
    switch_to_venv()
    run()
