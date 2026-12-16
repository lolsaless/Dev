"""Catalog the neighboring originals and build imported drafts."""
import hashlib
from pathlib import Path
from tempfile import TemporaryDirectory
import unicodedata

from engine.importer import get_bytes, read_original
from engine.markdown_source import images, import_markdown, safe_asset_path


def normalized(value):
    return unicodedata.normalize("NFC", str(value))


def catalog(project, extra_folders=()):
    directory = project / "_md"
    originals = {}
    for path in project.iterdir():
        if path.is_file() and path.suffix.lower() in {".hwp", ".hwpx"}:
            originals[normalized(path.name)] = path
        elif path.is_dir() and path.name.startswith("0. "):
            originals.update({normalized(p.relative_to(project)): p for p in path.iterdir()
                              if p.suffix.lower() in {".hwp", ".hwpx"} and p.is_file()})
    entries = {}
    paired = set()
    for path in directory.rglob("*.md"):
        if not path.resolve().is_relative_to(directory.resolve()):
            continue
        relative = path.relative_to(directory)
        stem, separator, extension = path.stem.rpartition("_")
        original = originals.get(normalized(relative.with_name(stem + "." + extension))) if separator else None
        if original:
            paired.add(original.resolve())
        identifier = "src-" + hashlib.sha256(normalized(relative).encode()).hexdigest()[:20]
        entries[identifier] = {"name": normalized(stem if original else path.stem),
                               "group": normalized(relative.parent) if len(relative.parts) > 1 else "",
                               "markdown": path, "original": original}
    local = {item.resolve(): (item, "") for item in originals.values() if item.resolve() not in paired}
    for folder in extra_folders:
        if not folder.is_dir():
            continue
        for path in folder.iterdir():
            if path.is_file() and path.suffix.lower() in {".hwp", ".hwpx"} and not path.name.startswith((".", "~")):
                local.setdefault(path.resolve(), (path, "작업 폴더 · " + folder.name))
    for actual, (path, group) in local.items():
        identity = normalized(actual.relative_to(project.resolve()) if actual.is_relative_to(project.resolve()) else actual)
        identifier = "src-" + hashlib.sha256(("original:" + identity).encode()).hexdigest()[:20]
        sibling = path.with_suffix(".md")
        entries[identifier] = {"name": normalized(path.stem), "group": group,
                               "markdown": sibling if sibling.is_file() else None, "original": path}
    return entries


def import_entry(entry):
    path = entry["markdown"]
    markdown = path.read_text(encoding="utf-8-sig") if path else None
    return make_import(entry["name"], markdown, entry["original"], path)


def make_import(name, markdown=None, original=None, markdown_path=None):
    materials, warnings = {}, []
    if original:
        try:
            markdown, materials, warnings = read_original(original, markdown)
        except ValueError as exc:
            if markdown is None:
                raise
            warnings.append(f"원본 사진 추출을 완료하지 못했습니다. {exc}")
    if markdown is None:
        raise ValueError("읽을 Markdown 또는 한글 문서를 지정하세요.")
    if markdown_path:
        for reference in images(markdown):
            try:
                local_file = markdown_path.parent / safe_asset_path(reference)
            except ValueError:
                continue
            data = get_bytes(local_file, markdown_path.parent)
            if data is not None:
                materials[reference] = data

    metadata, body, notes = import_markdown(markdown, name)
    assets = {reference: materials[reference] for reference in set(images(body)) if reference in materials}
    return {"name": name, "meta": metadata, "markdown": body, "warnings": warnings + notes}, assets


def import_upload(filename, data, original=None):
    name = Path(filename).stem
    if Path(filename).suffix.lower() in {".hwp", ".hwpx"}:
        original, data = (filename, data), None
    if data is not None and Path(filename).suffix.lower() not in {".md", ".markdown", ".txt"}:
        raise ValueError("Markdown 또는 HWP/HWPX 파일을 선택하세요.")
    markdown = data.decode("utf-8-sig") if data is not None else None
    if original:
        filename, content = original
        extension = Path(filename).suffix.lower()
        if extension not in {".hwp", ".hwpx"}:
            raise ValueError("짝 원본은 HWP 또는 HWPX 파일이어야 합니다.")
        with TemporaryDirectory(prefix="hwpx-upload-") as tmp:
            path = Path(tmp) / ("source" + extension)
            path.write_bytes(content)
            return make_import(name or "시험지침서", markdown, path)
    return make_import(name or "시험지침서", markdown)
