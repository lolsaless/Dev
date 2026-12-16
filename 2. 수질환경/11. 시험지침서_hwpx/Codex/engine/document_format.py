"""Per-document typography settings and the corresponding HWPX style application."""
from copy import deepcopy
import json
import math
from pathlib import Path
import re
from xml.etree import ElementTree as ET

from .oxml import child, descendants, local, HC, HH, HP
from .styles import next_id

LAYOUT = Path(__file__).resolve().parents[1] / "templates/layout.json"
PROCEDURE = re.compile(r"^\s*\d+\)\s")


def settings(payload=None):
    default = json.loads(LAYOUT.read_text(encoding="utf-8"))
    data = payload or {}
    if not isinstance(data, dict):
        raise ValueError("문서 서식 설정을 확인하세요.")
    keys = {"body_pt": (8, 18), "header_pt": (8, 16), "heading_pt": (8, 24),
            "indent_pt": (0, 24)}
    result = {}
    for key, limits in keys.items():
        value = data.get(key, default[key])
        if isinstance(value, bool) or not isinstance(value, (float, int)) or not math.isfinite(value) or not limits[0] <= value <= limits[1]:
            raise ValueError(f"문서 서식 입력 범위는 {limits[0]}~{limits[1]}pt입니다. {key}")
        result[key] = value
    for key in ("body_bold", "header_bold", "heading_bold", "standard_headings"):
        value = data.get(key, default[key])
        if not isinstance(value, bool):
            raise ValueError(f"문서 서식 선택을 확인하세요. {key}")
        result[key] = value
    return result


def use_one_font(header, face):
    refs = child(header, "refList")
    fontfaces = child(refs, "fontfaces")
    for group in fontfaces:
        selected = next((f for f in group if f.get("face") == face), None)
        font = deepcopy(selected if selected is not None else group[0])
        font.attrib.update(id="0", face=face, type="TTF", isEmbedded="0")
        group[:] = [font]
        group.set("fontCnt", "1")
    for reference in descendants(refs, "fontRef"):
        for attribute in reference.attrib:
            reference.set(attribute, "0")


class StyleVariants:
    def __init__(self, header):
        refs = child(header, "refList")
        self.chars = child(refs, "charProperties")
        self.paras = child(refs, "paraProperties")
        self.lookup = {id(group): {e.get("id"): e for e in group} for group in (self.chars, self.paras)}
        self.variants = {}

    def variant(self, group, original, key, change):
        cache_key = (id(group), original, key)
        if cache_key not in self.variants:
            definition = deepcopy(self.lookup[id(group)][original])
            identifier = str(next_id(group))
            definition.set("id", identifier)
            change(definition)
            group.append(definition)
            group.set("itemCnt", str(len(group)))
            self.variants[cache_key] = identifier
        return self.variants[cache_key]

    def character(self, run, points, bold, preserve_emphasis=False):
        source = run.get("charPrIDRef")
        if source is None:
            return

        def change(style):
            style.set("height", str(round(points * 100)))
            old = child(style, "bold")
            if bold and old is None:
                # Match the order of the original template's character style elements.
                index = next((i for i, e in enumerate(style) if local(e) in {
                    "italic", "underline", "strikeout", "outline", "shadow", "supscript", "subscript"}), len(style))
                style.insert(index, ET.Element(f"{{{HH}}}bold"))
            elif not bold and old is not None and not preserve_emphasis:
                style.remove(old)
        run.set("charPrIDRef", self.variant(self.chars, source, (points, bold, preserve_emphasis), change))

    def paragraph(self, paragraph, indent, left=0, alignment="JUSTIFY"):
        def change(style):
            align = child(style, "align")
            if align is not None:
                align.set("horizontal", alignment)
            # Some HWPX writers use intent for compatibility while Hancom also
            # accepts indent. Keep both existing spellings in sync.
            for item in descendants(style, "margin"):
                for tag, value in (("indent", indent), ("left", left)):
                    fields = [element for element in item if local(element) in (
                              {"indent", "intent"} if tag == "indent" else {tag})]
                    if not fields:
                        fields = [ET.SubElement(item, f"{{{HC}}}{tag}", {"unit": "HWPUNIT"})]
                    for field in fields:
                        field.set("value", str(round(value * 100)))
        source = paragraph.get("paraPrIDRef")
        paragraph.set("paraPrIDRef", self.variant(self.paras, source, (indent, left, alignment), change))


def apply_document_format(header, template_section, generated_section, heading_ids, fmt, face):
    use_one_font(header, face)
    variants = StyleVariants(header)
    for header_control in descendants(template_section, "header"):
        for paragraph in descendants(header_control, "p"):
            for run in paragraph.findall(f"{{{HP}}}run"):
                variants.character(run, fmt["header_pt"], fmt["header_bold"])
    for paragraph in generated_section:
        heading = paragraph.get("paraPrIDRef") in heading_ids
        runs = paragraph.findall(f"{{{HP}}}run")
        label = "".join(t.text or "" for run in runs for t in run.findall(f"{{{HP}}}t"))
        if label.strip():
            base_indent = fmt["indent_pt"]
            list_item = PROCEDURE.match(label) is not None
            variants.paragraph(paragraph, 0 if heading else -base_indent if list_item else base_indent,
                               left=base_indent if list_item else 0)
        for run in runs:
            variants.character(run, fmt["heading_pt"] if heading else fmt["body_pt"],
                               fmt["heading_bold"] if heading else fmt["body_bold"],
                               not heading and not fmt["standard_headings"])
    for table in descendants(generated_section, "tbl"):
        for cell in table.iterfind("./{*}tr/{*}tc"):
            for paragraph in cell.iterfind("./{*}subList/{*}p"):
                for run in paragraph.findall(f"{{{HP}}}run"):
                    variants.character(run, fmt["body_pt"], fmt["body_bold"],
                                       cell.get("header") == "1" or not fmt["standard_headings"])
