"""Rebuild the empty standard package from the vetted phosphate original.

Run from Codex with: python3 -m templates.rebuild [path-to-phosphate.hwpx]
If a new cover has different label runs, update the checked token rules here.
"""
from pathlib import Path
import sys

from engine.oxml import child, descendants, encoded, local, read_package, write_package, xml

HERE = Path(__file__).resolve().parent
SOURCE = next(HERE.parent.parent.glob("26_*(20261126).hwpx"), None)
COVER_TOKENS = {
    "인산염인 시험지침서": "TITLE_COVER",
    "☑ 관리본(관리번호: 원본)": "CONTROLLED",
    "□ 비관리본": "UNCONTROLLED",
    "문서번호  NGIHE-QI-수질-26": "COVER_NUMBER",
    "2014. 10. 31.": "ISSUED",
    "2026. 11. 26.": "REVISED",
    "  5": "COVER_REVISION",
    "수질환경팀": "TEAM",
    "김 현": "AUTHOR",
}
HEADER_TOKENS = {
    "인산염인": "TITLE", "NGIHE-QI-수질-26": "DOC_NUMBER",
    "2014.10.31.": "ISSUED", "2026.11.26.": "REVISED", "5": "REVISION",
}


def tokenize(tree, replacements):
    pending = set(replacements)
    for item in descendants(tree, "t"):
        if item.text in replacements:
            pending.discard(item.text)
            item.text = "{{" + replacements[item.text] + "}}"
    if pending:
        raise ValueError("견본에서 찾지 못한 템플릿 필드: " + ", ".join(sorted(pending)))


def rebuild(source, output):
    package = read_package(source)
    cover = xml(package["Contents/section0.xml"])
    body = xml(package["Contents/section1.xml"])
    for extra in list(body)[1:]:
        body.remove(extra)
    for run in body[0].findall("{*}run"):
        for item in list(run):
            if local(item) == "t":
                run.remove(item)
    for cache in body[0].findall("{*}linesegarray"):
        body[0].remove(cache)
    header = next(descendants(body, "header"))
    tokenize(cover, COVER_TOKENS)
    tokenize(header, HEADER_TOKENS)

    manifest_xml = xml(package["Contents/content.hpf"])
    manifest = child(manifest_xml, "manifest")
    used_images = {e.get("binaryItemIDRef") for e in list(cover.iter()) + list(body.iter())} - {None}
    keep = {"mimetype", "version.xml", "META-INF/container.xml", "Contents/content.hpf",
            "Contents/header.xml", "Contents/section0.xml", "Contents/section1.xml"}
    for entry in list(manifest):
        if entry.get("id") in used_images or entry.get("id", "").startswith("masterpage"):
            keep.add(entry.get("href"))
        if entry.get("href") not in keep:
            manifest.remove(entry)
    metadata = child(manifest_xml, "metadata")
    for entry in list(metadata):
        metadata.remove(entry)
    package = {name: data for name, data in package.items() if name in keep}
    package.update({"Contents/section0.xml": encoded(cover), "Contents/section1.xml": encoded(body),
                    "Contents/content.hpf": encoded(manifest_xml)})
    write_package(output, package)


if __name__ == "__main__":
    source = Path(sys.argv[1]) if len(sys.argv) > 1 else SOURCE
    if source is None:
        raise SystemExit("표준 양식의 원본 HWPX 경로를 입력하세요.")
    rebuild(source, HERE / "standard.hwpx")
