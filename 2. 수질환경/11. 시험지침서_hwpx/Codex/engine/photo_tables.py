"""Lay out body photos in native borderless HWPX tables."""
from copy import deepcopy
import re

from .markdown_source import IMAGE, TABLE_TAG, target
from xml.etree import ElementTree as ET

from .oxml import child, descendants, local
from .styles import next_id

MARKER = re.compile(r"\ue120(\d+)\ue121")
DONOR = re.compile(r"\ue122(\d+)\ue123")


def wrap_standalone(markdown):
    inside = 0
    result, donors = [], []
    if any(chr(code) in markdown for code in range(0xe120, 0xe124)):
        raise ValueError("본문에 사진 배치용 예약 문자가 있습니다.")
    for line in markdown.splitlines():
        tags = list(TABLE_TAG.finditer(line))
        match = IMAGE.fullmatch(line.strip())
        if not inside and not tags and match:
            index = len(donors)
            src = target(match)
            alt = match[1] or "사진"
            line = f'<table><tr><td>\ue120{index}\ue121</td></tr></table>'
            donors.append(f"\ue122{index}\ue123\n\n![{alt}]({src})")
        inside += sum(-1 if t[0].startswith("</") else 1 for t in tags)
        result.append(line)
    if donors:
        result.extend(["", "\n\n".join(donors)])
    return "\n".join(result) + "\n", len(donors)


def fill_photo_tables(section, expected):
    if not expected:
        return
    pictures = {}
    pending = None
    for paragraph in list(section):
        label = "".join(item.text or "" for item in descendants(paragraph, "t")).strip()
        donor = DONOR.fullmatch(label)
        if donor:
            pending = int(donor[1])
            section.remove(paragraph)
        elif pending is not None:
            image = next(descendants(paragraph, "pic"), None)
            if image is not None:
                pictures[pending] = image
                pending = None
                section.remove(paragraph)
            elif label:
                raise ValueError("사진을 배치할 객체를 만들지 못했습니다.")
    restored = 0
    for table in descendants(section, "tbl"):
        for cell in table.findall("./{*}tr/{*}tc"):
            for paragraph in cell.findall("./{*}subList/{*}p"):
                for run in paragraph.findall("{*}run"):
                    marker = next((item for item in run if local(item) == "t" and MARKER.fullmatch(item.text or "")), None)
                    if marker is None:
                        continue
                    index = int(MARKER.fullmatch(marker.text)[1])
                    if index not in pictures:
                        raise ValueError("표에 넣을 사진을 생성하지 못했습니다.")
                    picture = pictures.pop(index)
                    size = child(picture, "sz")
                    width, height = int(size.get("width")), int(size.get("height"))
                    scale = min(1, 43000 / max(1, width), 33000 / max(1, height))
                    size.set("width", str(round(width * scale)))
                    size.set("height", str(round(height * scale)))
                    for box in (child(table, "sz"), child(cell, "cellSz")):
                        if box is not None:
                            box.set("height", str(round(height * scale) + 720))
                    run.insert(list(run).index(marker), picture)
                    run.remove(marker)
                    restored += 1
    if restored != expected:
        raise ValueError(f"투명한 사진 표 {expected}개 중 {restored}개를 구성했습니다.")


def nested_frame(table, cell, sublist, paragraph, run, picture, identifier, border):
    frame = ET.Element(table.tag, dict(table.attrib, id=str(identifier), rowCnt="1", colCnt="1",
                                      borderFillIDRef=border, numberingType="NONE", pageBreak="NONE",
                                      repeatHeader="0"))
    for part in table:
        if local(part) not in {"tr", "cellzoneList", "caption"}:
            frame.append(deepcopy(part))
    source_size = child(cell, "cellSz")
    picture_size = child(picture, "sz")
    available = max(1000, int(source_size.get("width")) - 1020)
    width, height = [int(picture_size.get(key)) for key in ("width", "height")]
    ratio = min(1, available / max(1, width))
    dimensions = {"width": str(round(width * ratio)), "height": str(round(height * ratio))}
    picture_size.attrib.update(dimensions)
    child(frame, "sz").attrib.update(dimensions)
    child(frame, "pos").attrib.update(treatAsChar="1", flowWithText="0", horzRelTo="PARA")
    for name in ("outMargin", "inMargin"):
        margin = child(frame, name)
        margin.attrib.update({key: "0" for key in margin.attrib})
    row = ET.SubElement(frame, child(table, "tr").tag)
    new_cell = ET.SubElement(row, cell.tag, dict(cell.attrib, borderFillIDRef=border, header="0"))
    new_list = ET.SubElement(new_cell, sublist.tag, sublist.attrib)
    new_para = ET.SubElement(new_list, paragraph.tag, paragraph.attrib)
    new_run = ET.SubElement(new_para, run.tag, run.attrib)
    new_run.append(picture)
    for name, attrs in (("cellAddr", {"colAddr": "0", "rowAddr": "0"}),
                        ("cellSpan", {"colSpan": "1", "rowSpan": "1"}),
                        ("cellSz", dimensions),
                        ("cellMargin", dict.fromkeys(("left", "right", "top", "bottom"), "0"))):
        original = child(cell, name)
        ET.SubElement(new_cell, original.tag, attrs)
    return frame


def clear_photo_borders(header, section):
    if next(descendants(section, "pic"), None) is None:
        return 0, 0
    border_group = child(child(header, "refList"), "borderFills")
    template = deepcopy(border_group[0])
    border = str(next_id(border_group))
    template.set("id", border)
    for edge in list(template):
        if edge.tag.endswith("Border") or edge.tag.endswith("}diagonal"):
            edge.set("type", "NONE")
        elif edge.tag.endswith("}fillBrush"):
            template.remove(edge)
    border_group.append(template)
    border_group.set("itemCnt", str(len(border_group)))
    tables = list(descendants(section, "tbl"))
    identifier = next_id(tables)
    nested = photo_only = 0
    for table in tables:
        cells = table.findall("./{*}tr/{*}tc")
        uses_photo = any(next(descendants(cell, "pic"), None) is not None for cell in cells)
        if not uses_photo:
            continue
        if not any((t.text or "").strip() for t in descendants(table, "t")):
            table.set("borderFillIDRef", border)
            photo_only += 1
            for cell in cells:
                cell.set("borderFillIDRef", border)
            zones = child(table, "cellzoneList")
            if zones is not None:
                for zone in zones:
                    zone.set("borderFillIDRef", border)
            continue
        for cell in cells:
            sublist = child(cell, "subList")
            for paragraph in sublist.findall("{*}p"):
                for run in paragraph.findall("{*}run"):
                    for picture in run.findall("{*}pic"):
                        frame = nested_frame(table, cell, sublist, paragraph, run, picture, identifier, border)
                        position = list(run).index(picture)
                        run.remove(picture)
                        run.insert(position, frame)
                        identifier += 1
                        nested += 1
    return nested, nested + photo_only
