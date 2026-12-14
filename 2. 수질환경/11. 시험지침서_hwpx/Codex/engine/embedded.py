"""Preserve objects the generic generator cannot emit inside certain inputs."""
from copy import deepcopy
import hashlib
import re
import struct
from xml.etree import ElementTree as ET
import zlib

from .markdown_source import MATH, rewrite_images, table_ranges
from .oxml import descendants, local, HP

TOKEN = re.compile(r"\ue110(\d+)\ue111")


def png_placeholder(source):
    """Make a temporary PNG with the same aspect ratio as a legacy metafile."""
    if source.startswith(b"\xd7\xcd\xc6\x9a") and len(source) >= 14:
        left, top, right, bottom = struct.unpack_from("<4h", source, 6)
    elif len(source) >= 24 and source.startswith(b"\x01\x00\x00\x00"):
        left, top, right, bottom = struct.unpack_from("<4i", source, 8)
    else:
        left, top, right, bottom = (0, 0, 4, 3)
    horizontal, vertical = max(abs(right - left), 1), max(abs(bottom - top), 1)
    scale = 420 / max(horizontal, vertical)
    width, height = max(1, round(horizontal * scale)), max(1, round(vertical * scale))
    seed = hashlib.sha256(source).digest()

    def block(name, data):
        return struct.pack(">I", len(data)) + name + data + struct.pack(">I", zlib.crc32(name + data))

    image = (b"\x00" + seed[:3] * width) * height
    return (b"\x89PNG\r\n\x1a\n"
            + block(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
            + block(b"tEXt", b"TemporaryAsset\x00" + seed.hex().encode())
            + block(b"IDAT", zlib.compress(image))
            + block(b"IEND", b""))


def stage_metafiles(markdown, sources):
    substitutions, recovered, staged = {}, {}, {}
    for name, content in sources.items():
        extension = name.rsplit(".", 1)[-1].lower()
        if extension not in {"wmf", "emf"}:
            staged[name] = content
            continue
        temporary = "metafiles/" + hashlib.sha256(content).hexdigest() + ".png"
        while temporary in sources:
            temporary = "staged/" + temporary
        placeholder = png_placeholder(content)
        staged[temporary] = placeholder
        substitutions[name] = temporary
        recovered[placeholder] = extension, content
    return rewrite_images(markdown, substitutions), staged, recovered


def stage_table_math(markdown):
    if "\ue110" in markdown or "\ue111" in markdown:
        raise ValueError("본문에 수식 변환용 예약 문자가 있습니다.")
    formulas = []
    parts = []
    cursor = 0

    def substitute(match):
        formulas.append(match[0])
        return f"\ue110{len(formulas) - 1}\ue111"

    for start, end in table_ranges(markdown):
        parts.append(markdown[cursor:start])
        parts.append(MATH.sub(substitute, markdown[start:end]))
        cursor = end
    parts.append(markdown[cursor:])
    for index, formula in enumerate(formulas):
        parts.append(f"\n\n수식기증{index} {formula}\n")
    return "".join(parts), len(formulas)


def restore_table_math(section, expected):
    equations = {}
    if not expected:
        return
    for paragraph in list(section):
        label = "".join(e.text or "" for e in descendants(paragraph, "t"))
        marker = re.fullmatch(r"수식기증(\d+)\s*", label)
        if marker:
            equation = next(descendants(paragraph, "equation"), None)
            if equation is None:
                raise ValueError("HTML 표 셀 수식을 한글 수식으로 변환하지 못했습니다.")
            equations[int(marker[1])] = equation
            section.remove(paragraph)
    if len(equations) != expected:
        raise ValueError("HTML 표 셀의 수식 개수가 원고와 일치하지 않습니다.")
    restored = 0
    for run in section.iter(f"{{{HP}}}run"):
        for item in list(run):
            if local(item) != "t":
                continue
            value = item.text or ""
            matches = list(TOKEN.finditer(value))
            if not matches:
                continue
            position = list(run).index(item)
            run.remove(item)
            cursor = 0
            for match in matches:
                if match.start() > cursor:
                    piece = ET.Element(item.tag, item.attrib)
                    piece.text = value[cursor:match.start()]
                    run.insert(position, piece)
                    position += 1
                run.insert(position, deepcopy(equations.pop(int(match[1]))))
                position += 1
                cursor = match.end()
                restored += 1
            if value[cursor:] or len(item):
                piece = ET.Element(item.tag, item.attrib)
                piece.text = value[cursor:]
                piece.extend(list(item))
                run.insert(position, piece)
    if restored != expected:
        raise ValueError("HTML 표 셀에서 수식을 복원할 위치를 찾지 못했습니다.")
