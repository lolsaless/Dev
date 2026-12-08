# -*- coding: utf-8 -*-
"""사진 읽기 시험: 임시 폴더에 JPG·HEIC·PNG·WEBP·TIFF 시험 사진을 만들어 위치·날짜·회전·실패 처리를 확인한다.
실행: python 시험/사진_시험.py   (Pillow·pillow-heif 필요. 프로젝트 .venv 가 있으면 자동으로 그것을 씀)
실제 사진 폴더와 사진_자료는 건드리지 않는다."""
import importlib.util
import pathlib
import subprocess
import sys
import tempfile

sys.dont_write_bytecode = True
APP = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(APP / "tools"))
spec = importlib.util.spec_from_file_location("photo", APP / "tools" / "사진.py")
P = importlib.util.module_from_spec(spec)
spec.loader.exec_module(P)
if not P.have_libs():
    if P.venv_python().exists() and pathlib.Path(sys.prefix).resolve() != P.VENV.resolve():
        sys.exit(subprocess.run([str(P.venv_python()), __file__]).returncode)
    sys.exit("Pillow·pillow-heif 가 없습니다. 먼저 python tools/사진.py 를 한 번 실행하세요.")

from PIL import Image                                  # noqa: E402
from PIL.TiffImagePlugin import IFDRational as R       # noqa: E402
import pillow_heif                                     # noqa: E402

pillow_heif.register_heif_opener()
tmp = pathlib.Path(tempfile.mkdtemp())
src, out = tmp / "사진", tmp / "사진_자료"
(src / "하위").mkdir(parents=True)


def dms(v):
    d = int(v)
    m = int((v - d) * 60)
    return (R(d, 1), R(m, 1), R(int((v - d - m / 60) * 3600 * 10000), 10000))


def make(name, lat=38.02472, lon=127.26278, when="2026:12:01 09:30:00", orient=1):
    ex = Image.Exif()
    if when:
        ex[0x8769] = {36867: when}
    if lat is not None:
        ex[0x8825] = {1: "N", 2: dms(lat), 3: "E", 4: dms(lon)}
    if orient != 1:
        ex[274] = orient
    Image.new("RGB", (2400, 1800), "#2563eb").save(src / name, exif=ex.tobytes())


for n in ("a.jpg", "b.HEIC", "c.heif", "d.png", "e.webp", "f.tif", "하위/g.jpeg"):
    make(n)
make("회전.jpg", orient=6)
make("위치없음_20261104.jpg", lat=None, when="")
make("영점.jpg", lat=0.0, lon=0.0)
(src / "깨짐.jpg").write_bytes(b"not a picture")
(src / "동영상.mov").write_bytes(b"x")

P.photo_dir = lambda cfg: src
P.photo_dirs = lambda cfg: [src]          # 시험은 임시 폴더만 읽는다(실제 사진/ 은 빼고)
P.OUT = out
d = P.run()
by = {x["f"]: x for x in d["items"]}
checks = {
    "사진 10장 읽음(동영상 제외)": len(d["items"]) == 10,
    "깨진 파일만 실패": [x["f"] for x in d["failed"]] == ["깨짐.jpg"],
    "위치(형식별 오차 0.00001°)": all(abs(by[n]["lat"] - 38.02472) < 1e-5 and abs(by[n]["lon"] - 127.26278) < 1e-5
                               for n in ("a.jpg", "b.HEIC", "c.heif", "d.png", "e.webp", "f.tif", "g.jpeg")),
    "촬영일·시각": all(by[n]["d"] == "2026-12-01" and by[n]["t"] == "09:30" for n in ("a.jpg", "b.HEIC", "e.webp")),
    "위치 없음 + 파일 이름 날짜": by["위치없음_20261104.jpg"]["lat"] is None and by["위치없음_20261104.jpg"]["d"] == "2026-11-04"
                         and by["위치없음_20261104.jpg"]["how"] == "파일 이름",
    "0,0 좌표는 버림": by["영점.jpg"]["lat"] is None,
    "회전 반영(세로)": Image.open(out / pathlib.Path(by["회전.jpg"]["im"]).name).size == (1440, 1920),
    "큰 그림 1920px, 작은 그림 160px": Image.open(out / pathlib.Path(by["a.jpg"]["im"]).name).size == (1920, 1440)
                                  and Image.open(out / pathlib.Path(by["a.jpg"]["th"]).name).size == (160, 120),
    "변환본에 위치 정보 없음": not Image.open(out / pathlib.Path(by["a.jpg"]["im"]).name).getexif().get_ifd(0x8825),
    "JPG 직접 읽기(Pillow 없을 때)": abs(P.exif_jpeg(src / "a.jpg")[0] - 38.02472) < 1e-5,
}
(src / "a.jpg").unlink()
checks["원본을 지우면 변환본도 정리"] = len(P.run()["items"]) == 9 and len(list(out.glob("v_*.jpg"))) == 9
for k, v in checks.items():
    print(("PASS " if v else "FAIL ") + k)
sys.exit(0 if all(checks.values()) else 1)
