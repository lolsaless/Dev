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


def remap(tree, maps):
    for item in tree.iter():
        for attribute, group in REFS.items():
            value = item.get(attribute)
            if value in maps.get(group, {}):
                item.set(attribute, maps[group][value])
        name = local(item)
        if name == "heading" and item.get("type") in {"OUTLINE", "NUMBER", "BULLET"}:
            group = "bullets" if item.get("type") == "BULLET" else "numberings"
            value = item.get("idRef")
            if value in maps.get(group, {}):
                item.set("idRef", maps[group][value])
            elif item.get("type") == "OUTLINE":
                item.set("type", "NONE")
                item.set("idRef", "0")


def merge_styles(base_header, generated_header, section):
    base = child(base_header, "refList")
    generated = child(generated_header, "refList")
    outline = set()
    for definition in child(generated, "paraProperties"):
        heading = child(definition, "heading")
        if heading is not None and heading.get("type") == "OUTLINE":
            outline.add(definition.get("id"))
            child(definition, "breakSetting").set("keepWithNext", "1")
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
        remap(definition, maps)
    remap(section, maps)
    return {maps["paraProperties"][item] for item in outline}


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
            geometry = [x for x in item.iter() if local(x) in {"tbl", "tc", "subList"}]
            for parent in geometry:
                element = parent if local(parent) == "subList" else child(
                    parent, "sz" if local(parent) == "tbl" else "cellSz")
                if element is not None:
                    for key in MARGIN_WIDTH_FIELDS & element.attrib.keys():
                        if element.get(key, "").isdigit():
                            element.set(key, str(round(int(element.get(key)) * scale)))
    visit(body)
