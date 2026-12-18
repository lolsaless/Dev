"""ZIP 압축 해제 도구 (윈도우 기본 기능으로 풀리지 않는 파일용)

사용법:
    python unzip_tool.py                      -> C:\Git\Dev-main.zip 을 같은 폴더의 Dev-main 폴더에 풀기
    python unzip_tool.py 파일.zip [대상폴더]
"""
import os
import sys
import zipfile

DEFAULT_ZIP = r"C:\Git\Dev-main.zip"


def long_path(p):
    """윈도우 260자 경로 제한 우회 (\\\\?\\ 접두사)."""
    p = os.path.abspath(p)
    if os.name == "nt" and not p.startswith("\\\\?\\"):
        p = "\\\\?\\" + p
    return p


def fix_name(info):
    """UTF-8 플래그가 없는 한글 파일명(cp437로 잘못 해석됨)을 cp949로 복구."""
    name = info.filename
    if info.flag_bits & 0x800:
        return name
    try:
        return name.encode("cp437").decode("cp949")
    except (UnicodeEncodeError, UnicodeDecodeError):
        return name


def safe_part(part):
    for ch in '<>:"|?*':
        part = part.replace(ch, "_")
    return part.rstrip(" .") or "_"


def extract(zip_path, dest):
    zip_path = os.path.abspath(zip_path)
    dest = os.path.abspath(dest)
    os.makedirs(long_path(dest), exist_ok=True)
    ok = fail = 0
    with zipfile.ZipFile(long_path(zip_path)) as zf:
        infos = zf.infolist()
        total = len(infos)
        for i, info in enumerate(infos, 1):
            name = fix_name(info).replace("\\", "/")
            parts = [safe_part(p) for p in name.split("/") if p not in ("", ".", "..")]
            if not parts:
                continue
            target = os.path.join(dest, *parts)
            try:
                if info.is_dir() or name.endswith("/"):
                    os.makedirs(long_path(target), exist_ok=True)
                else:
                    os.makedirs(long_path(os.path.dirname(target)), exist_ok=True)
                    with zf.open(info) as src, open(long_path(target), "wb") as out:
                        while chunk := src.read(1024 * 1024):
                            out.write(chunk)
                ok += 1
            except Exception as e:
                fail += 1
                print(f"\n[실패] {name}: {e}")
            if i % 200 == 0 or i == total:
                print(f"\r진행: {i}/{total}", end="", flush=True)
    print(f"\n완료: 성공 {ok}, 실패 {fail}\n위치: {dest}")


if __name__ == "__main__":
    zp = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_ZIP
    if not os.path.isfile(zp):
        sys.exit(f"파일을 찾을 수 없습니다: {zp}")
    dst = sys.argv[2] if len(sys.argv) > 2 else os.path.join(
        os.path.dirname(os.path.abspath(zp)), os.path.splitext(os.path.basename(zp))[0])
    extract(zp, dst)
