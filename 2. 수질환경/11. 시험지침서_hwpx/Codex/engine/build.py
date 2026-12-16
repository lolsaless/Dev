"""Create a two-section standard HWPX from a Markdown body and local assets."""
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from xml.etree import ElementTree as ET

from . import kordoc
from .document_format import apply_document_format, settings
from .structure import standardize
from .photo_tables import wrap_standalone, clear_photo_borders, fill_photo_tables
from .embedded import restore_table_math, stage_metafiles, stage_table_math
from .markdown_source import images, MARKS, MATH, prepare_body, safe_asset_path
from .oxml import child, descendants, encoded, HP, local, read_package, remove_layout_cache, write_package, xml
from .styles import apply_scripts, fit_tables, merge_styles

ROOT = Path(__file__).resolve().parents[1]
TEMPLATES = ROOT / "templates"
FIELDS = ("title", "doc_number", "issued", "revised", "revision", "team", "author",
          "copy_type", "control_number", "kind")
REGISTER_HEADINGS = {"검토 및 승인", "개정이력", "목차"}
BODY_LIMIT = 1_500_000


def validate_meta(payload):
    fields = {}
    for key in FIELDS:
        value = payload.get(key, "")
        if not isinstance(value, str) or len(value) > 100 or any(ord(c) < 32 for c in value):
            raise ValueError(f"문서정보 입력값을 확인하세요. {key}")
        fields[key] = value.strip()
    return fields


def cover_values(meta):
    title = meta["title"]
    return {
        "TITLE": title, "TITLE_COVER": title if title.endswith("시험지침서") else title + " 시험지침서",
        "DOC_NUMBER": meta["doc_number"], "COVER_NUMBER": "문서번호  " + meta["doc_number"],
        "ISSUED": meta["issued"], "REVISED": meta["revised"],
        "REVISION": meta["revision"], "COVER_REVISION": "  " + meta["revision"],
        "TEAM": meta["team"], "AUTHOR": meta["author"],
        "CONTROLLED": ("☑" if meta["copy_type"] != "uncontrolled" else "□") + " 관리본(관리번호: " + meta["control_number"] + ")",
        "UNCONTROLLED": ("☑" if meta["copy_type"] == "uncontrolled" else "□") + " 비관리본",
    }


def populate(tree, values):
    for node in descendants(tree, "t"):
        match = re.fullmatch(r"\{\{([A-Z_]+)\}\}", node.text or "")
        if match:
            node.text = values[match[1]]


def append_images(package, manifest, generated, generated_manifest, body, metafiles):
    next_index = 1
    ids = {}
    for item in generated_manifest:
        source = item.get("href", "")
        if not source.startswith("BinData/"):
            continue
        identifier = f"bodyImage{next_index}"
        next_index += 1
        extension = Path(source).suffix.lower()
        data = generated[source]
        media = item.get("media-type", "application/octet-stream")
        if data in metafiles:
            kind, data = metafiles[data]
            extension, media = "." + kind, "image/" + kind
        destination = f"BinData/{identifier}{extension}"
        package[destination] = data
        attributes = dict(item.attrib, id=identifier, href=destination, **{"media-type": media})
        ET.SubElement(manifest, item.tag, attributes)
        ids[item.get("id")] = identifier
    for node in body.iter():
        old = node.get("binaryItemIDRef")
        if old is not None:
            node.set("binaryItemIDRef", ids[old])


def assemble(generated_path, output, body_markdown, meta, layout, table_math, metafiles, fmt, photo_tables):
    package = read_package(TEMPLATES / "standard.hwpx")
    generated = read_package(generated_path)
    cover = xml(package["Contents/section0.xml"])
    body = xml(package["Contents/section1.xml"])
    header = xml(package["Contents/header.xml"])
    manifest_root = xml(package["Contents/content.hpf"])
    manifest_leaf = child(manifest_root, "manifest")
    body_addition = xml(generated["Contents/section0.xml"])
    generated_header = xml(generated["Contents/header.xml"])
    generated_manifest = child(xml(generated["Contents/content.hpf"]), "manifest")

    for paragraph in body_addition:
        for run in paragraph.findall(f"{{{HP}}}run"):
            for item in list(run):
                if local(item) in {"secPr", "colPr"} or (
                    local(item) == "ctrl" and all(local(e) in {"colPr", "header", "footer", "pageNum"}
                                                 for e in item)
                ):
                    run.remove(item)
    restore_table_math(body_addition, table_math)
    fill_photo_tables(body_addition, photo_tables)
    heading_ids = merge_styles(header, generated_header, body_addition)
    apply_scripts(header, body_addition, body_markdown.count(MARKS["end"]))
    apply_document_format(header, body, body_addition, heading_ids, fmt, layout["font_face"])
    append_images(package, manifest_leaf, generated, generated_manifest, body_addition, metafiles)
    fit_tables(body_addition, layout["body_width_hwpunit"])
    nested_photos, transparent_tables = clear_photo_borders(header, body_addition)

    actual_pictures = sum(1 for _ in descendants(body_addition, "pic"))
    expected_pictures = len(images(body_markdown))
    if actual_pictures != expected_pictures:
        raise ValueError(f"사진 {expected_pictures}자리 중 {actual_pictures}개가 생성됐습니다. "
                         "사진을 독립 문단 또는 한 셀에 한 장씩 넣었는지 확인하세요.")
    expected_math = len(MATH.findall(body_markdown))
    actual_math = sum(1 for _ in descendants(body_addition, "equation"))
    if expected_math != actual_math:
        raise ValueError(f"수식 {expected_math}개 중 {actual_math}개가 생성됐습니다. 달러 기호와 수식 표기를 확인하세요.")

    expected_tables = (len(re.findall(r"<table\b", body_markdown, re.I))
                       + len(re.findall(r"^\s*\|\s*:?-{2,}", body_markdown, re.M)))
    actual_tables = sum(1 for _ in descendants(body_addition, "tbl"))
    if actual_tables < expected_tables + photo_tables + nested_photos:
        raise ValueError(f"표 {expected_tables}개 중 {actual_tables}개가 생성됐습니다. 표 구문을 확인하세요.")

    values = cover_values(meta)
    populate(cover, values)
    populate(body, values)
    remove_layout_cache(cover)
    remove_layout_cache(body)
    first = True
    for paragraph in body_addition:
        if meta["kind"] == "register":
            label = "".join(node.text or "" for node in descendants(paragraph, "t")).strip()
            if not first and label in REGISTER_HEADINGS:
                paragraph.set("pageBreak", "1")
        first = False
        body.append(paragraph)

    metadata = child(manifest_root, "metadata")
    metadata_ns = metadata.tag.partition("}")[0] + "}" if "}" in metadata.tag else ""
    ET.SubElement(metadata, metadata_ns + "title").text = values["TITLE_COVER"]
    ET.SubElement(metadata, metadata_ns + "language").text = "ko"
    ET.SubElement(metadata, metadata_ns + "meta", {"name": "creator", "content": "text"}).text = meta["author"]
    preview = values["TITLE_COVER"] + "\n\n" + re.sub(r"[\ue100-\ue102]", "", body_markdown[:1800])
    package.update({
        "Contents/section0.xml": encoded(cover), "Contents/section1.xml": encoded(body),
        "Contents/header.xml": encoded(header), "Contents/content.hpf": encoded(manifest_root),
        "Preview/PrvText.txt": preview.encode("utf-8"),
    })
    write_package(output, package)
    kordoc.run("validate", output, "--json")
    return {"pictures": actual_pictures, "tables": actual_tables - transparent_tables, "photo_tables": transparent_tables, "equations": actual_math,
            "scripts": body_markdown.count(MARKS["end"]), "template": layout["version"]}


def generate(markdown, meta, assets, destination, format_options=None):
    fmt = settings(format_options)
    meta = validate_meta(meta)
    required = ("title", "doc_number", "revision", "revised")
    if any(not meta[key] for key in required):
        raise ValueError("제목, 문서번호, 개정일, 개정번호를 입력하세요.")
    if not markdown.strip() or len(markdown) > BODY_LIMIT:
        raise ValueError("본문이 비어 있거나 최대 길이를 넘었습니다.")
    layout = json.loads((TEMPLATES / "layout.json").read_text(encoding="utf-8"))
    referenced = set(images(markdown))
    missing = sorted(referenced - assets.keys())
    if missing:
        raise ValueError("연결되지 않은 사진을 먼저 연결하세요. " + ", ".join(missing[:10]))
    prepared = prepare_body(standardize(markdown, fmt["standard_headings"]))
    photo_source, photo_tables = wrap_standalone(prepared)
    with_placeholders, staged, metafiles = stage_metafiles(
        photo_source, {name: assets[name] for name in referenced}
    )
    rendered_source, table_math = stage_table_math(with_placeholders)
    with TemporaryDirectory(prefix="hwpx-body-") as tmp:
        directory = Path(tmp)
        source = directory / "body.md"
        intermediate = directory / "body.hwpx"
        image_dir = directory / "assets"
        image_dir.mkdir()
        for name, data in staged.items():
            location = image_dir / safe_asset_path(name)
            location.parent.mkdir(parents=True, exist_ok=True)
            location.write_bytes(data)
        source.write_text(rendered_source, encoding="utf-8")
        output = kordoc.run("generate", source, "-o", intermediate, "--plain", "--inline-math",
                            "--image-dir", image_dir, "--total-row", "keep",
                            "--font", layout["font"], "--pt", fmt["body_pt"],
                            "--line-spacing", layout["line_spacing_percent"], "--silent", "--json")
        result = assemble(intermediate, destination, prepared, meta, layout, table_math, metafiles, fmt, photo_tables)
        result["warnings"] = json.loads(output.splitlines()[-1]).get("warnings", []) if output else []
        return result
