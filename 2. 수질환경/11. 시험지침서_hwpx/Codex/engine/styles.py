"""Merge generated body styles with the standard Hancom template."""
from copy import deepcopy
import re
from xml.etree import ElementTree as ET

from .markdown_source import MARKS
from .oxml import child, local, HH, HP


REFS = {
    "borderFillIDRef": "borderFills", "charPrIDRef": "charProperties",
    "tabPrIDRef": "tabProperties", "paraPrIDRef": "paraProperties",
    "styleIDRef": "styles", "nextStyleIDRef": "styles",
}
MARKER = re.compile(f"([{MARKS['sub']}{MARKS['sup']}])(.*?){MARKS['end']}")
MARGIN_WIDTH_FIELDS = {"width", "textWidth"}


def next_id(group, key="id"):
    return max((int(e.get(key)) for e in group if e.get(key, "").isdigit()), default=-1) + 1


def merge_fonts(base, addition):
    result = {}
    for family in addition:
        language = family.get("lang")
        destination = next(group for group in base if group.get("lang") == language)
        result[language.lower()] = {}
        for font in family:
            existing = next((other for other in destination
                             if other.get("face") == font.get("face")), None)
            if existing is None:
                existing = deepcopy(font)
                existing.set("id", str(next_id(destination)))
                destination.append(existing)
            result[language.lower()][font.get("id")] = existing.get("id")
        destination.set("fontCnt", str(len(destination)))
    return result


def remap(tree, maps, fonts):
    for item in tree.iter():
        for attribute, group in REFS.items():
            value = item.get(attribute)
            if value in maps.get(group, {}):
                item.set(attribute, maps[group][value])
        name = local(item)
        if name == "fontRef":
            for language, value in list(item.attrib.items()):
                item.set(language, fonts[language].get(value, value))
        if name == "heading" and item.get("type") in {"OUTLINE", "NUMBER", "BULLET"}:
            group = "bullets" if item.get("type") == "BULLET" else "numberings"
            value = item.get("idRef")
            if value in maps.get(group, {}):
                item.set("idRef", maps[group][value])
            elif item.get("type") == "OUTLINE":
                item.set("type", "NONE")
                item.set("idRef", "0")


def tune_body(refs, section, layout):
    headings = {}
    for definition in child(refs, "paraProperties"):
        heading = child(definition, "heading")
        if heading is not None and heading.get("type") == "OUTLINE":
            level = min(int(heading.get("level", "0")), len(layout["heading_pt"]) - 1)
            headings[definition.get("id")] = int(layout["heading_pt"][level] * 100)
            breaks = child(definition, "breakSetting")
            if breaks is not None:
                breaks.set("keepWithNext", "1")
        align = child(definition, "align")
        if align is not None and align.get("horizontal") == "JUSTIFY":
            align.set("horizontal", layout["body_alignment"])
    font_sizes = {}
    for paragraph in section.iter(f"{{{HP}}}p"):
        size = headings.get(paragraph.get("paraPrIDRef"))
        if size is not None:
            for run in paragraph.findall(f"{{{HP}}}run"):
                font_sizes[run.get("charPrIDRef")] = size
    for definition in child(refs, "charProperties"):
        size = font_sizes.get(definition.get("id"))
        if size is not None:
            definition.set("height", str(size))


def merge_styles(base_header, generated_header, section, layout):
    base = child(base_header, "refList")
    generated = child(generated_header, "refList")
    tune_body(generated, section, layout)
    fonts = merge_fonts(child(base, "fontfaces"), child(generated, "fontfaces"))
    maps = {}
    additions = []
    for group in generated:
        name = local(group)
        if name == "fontfaces" or not len(group):
            continue
        destination = child(base, name)
        if destination is None:
            destination = ET.Element(group.tag)
            styles_at = next(i for i, e in enumerate(base) if local(e) == "styles")
            base.insert(styles_at, destination)
        start = next_id(destination)
        maps[name] = {e.get("id"): str(start + index) for index, e in enumerate(group)}
        for definition in group:
            new = deepcopy(definition)
            new.set("id", maps[name][definition.get("id")])
            if name == "styles":
                new.set("name", "Markdown 본문")
                new.set("engName", "Markdown Body")
            additions.append(new)
            destination.append(new)
        destination.set("itemCnt", str(len(destination)))
    for definition in additions:
        remap(definition, maps, fonts)
    remap(section, maps, fonts)


def apply_scripts(header, section, expected):
    styles = child(child(header, "refList"), "charProperties")
    by_id = {e.get("id"): e for e in styles}
    variants = {}
    restored = 0
    for paragraph in list(section.iter(f"{{{HP}}}p")):
        for run in list(paragraph.findall(f"{{{HP}}}run")):
            if not any(MARKER.search(item.text or "") for item in run if local(item) == "t"):
                continue
            position = list(paragraph).index(run)
            paragraph.remove(run)
            for item in list(run):
                content = item.text or ""
                if local(item) != "t" or not MARKER.search(content):
                    replacement = ET.Element(run.tag, run.attrib)
                    replacement.append(item)
                    paragraph.insert(position, replacement)
                    position += 1
                    continue
                cursor = 0
                parts = []
                for match in MARKER.finditer(content):
                    parts.append((content[cursor:match.start()], None))
                    kind = "subscript" if match[1] == MARKS["sub"] else "supscript"
                    parts.append((match[2], kind))
                    cursor = match.end()
                    restored += 1
                parts.append((content[cursor:], None))
                for index, (value, kind) in enumerate(parts):
                    if not value and (index != len(parts) - 1 or not len(item)):
                        continue
                    replacement = ET.Element(run.tag, run.attrib)
                    if kind:
                        original = run.get("charPrIDRef")
                        key = original, kind
                        if key not in variants:
                            style = deepcopy(by_id[original])
                            new_id = str(next_id(styles))
                            style.set("id", new_id)
                            ET.SubElement(style, f"{{{HH}}}{kind}")
                            styles.append(style)
                            variants[key] = new_id
                        replacement.set("charPrIDRef", variants[key])
                    text = ET.SubElement(replacement, item.tag, item.attrib)
                    text.text = value
                    if index == len(parts) - 1:
                        text.extend(list(item))
                    paragraph.insert(position, replacement)
                    position += 1
    styles.set("itemCnt", str(len(styles)))
    if expected != restored:
        raise ValueError(f"첨자 {expected}건 중 {restored}건을 복원했습니다. 본문 첨자 표기를 확인하세요.")


def fit_tables(body, target_width):
    # Only outer tables expand to body width. Their nested tables scale with them.
    def visit(parent):
        for item in parent:
            if local(item) != "tbl":
                visit(item)
                continue
            size = child(item, "sz")
            width = int(size.get("width", "0")) if size is not None else 0
            if not width:
                continue
            scale = target_width / width
            for element in item.iter():
                if local(element) in {"sz", "cellSz", "subList"}:
                    for key in MARGIN_WIDTH_FIELDS & element.attrib.keys():
                        if element.get(key, "").isdigit():
                            element.set(key, str(round(int(element.get(key)) * scale)))
    visit(body)
