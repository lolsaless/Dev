"""Read paired originals and recover their embedded photos."""
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory

from . import kordoc
from .markdown_source import fingerprint, images, safe_asset_path

IMAGE_FORMATS = {".jpg", ".jpeg", ".png", ".bmp", ".gif", ".webp", ".tif", ".tiff", ".wmf", ".emf"}
MAX_ASSET = 15_000_000


def get_bytes(path, root):
    path = path.resolve()
    if not path.is_relative_to(root.resolve()) or not path.is_file():
        return None
    if path.suffix.lower() not in IMAGE_FORMATS or path.stat().st_size > MAX_ASSET:
        return None
    return path.read_bytes()


def read_original(original, existing_markdown=None):
    with TemporaryDirectory(prefix="hwpx-read-") as directory:
        location = Path(directory)
        exported = location / "with-images.md"
        # Some Node file paths normalize Hangul differently from the filesystem.
        staging = location / ("source" + original.suffix.lower())
        shutil.copyfile(original, staging)
        kordoc.run(staging, "-o", exported, "--silent")
        markdown = exported.read_text(encoding="utf-8-sig")
        new_names = images(markdown)
        material = {}
        for name in new_names:
            try:
                image = exported.parent / safe_asset_path(name)
            except ValueError:
                continue
            data = get_bytes(image, location)
            if data is not None:
                material[name] = data
        if existing_markdown is None:
            return markdown, material, []
        if fingerprint(markdown) == fingerprint(existing_markdown):
            pairs = list(zip(images(existing_markdown), new_names))
            grouped = {}
            for old, new in pairs:
                grouped.setdefault(old, set()).add(new)
            recovered = {}
            for old, paths in grouped.items():
                if len(paths) == 1:
                    name = next(iter(paths))
                    if name in material:
                        recovered[old] = material[name]
            return existing_markdown, recovered, []
        # Edited Markdown is kept intact. Only exact relative references are paired.
        recovered = {name: material[name] for name in images(existing_markdown) if name in material}
        message = "원본 재추출본과 기존 Markdown의 본문이 달라 사진 순서로 자동 연결하지 않았습니다."
        return existing_markdown, recovered, [message]
