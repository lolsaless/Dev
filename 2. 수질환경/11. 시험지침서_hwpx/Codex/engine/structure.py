"""Normalize document structure independently of imported visual emphasis."""
import json
from pathlib import Path
import re

from .markdown_source import TABLE_TAG

RULES = Path(__file__).resolve().parents[1] / "templates/headings.json"
ATX = re.compile(r"^(#{1,6})\s+(.+?)\s*$")
MAIN = re.compile(r"^(\d{1,2})[.]\s+(.+?)$")
ITEM = re.compile(r"^\s*(?:\((\d{1,3})\)|(\d{1,3})\))\s*(\S.*)$")
AUTO = re.compile(r"^\^N\s*")
TRAILING_NOTE = re.compile(r"\s*[（(][^()（）]{1,35}[)）]\s*$")
NUMBERED_SUBTITLE = re.compile(r"^\d{1,2}(?:\.\d{1,2}){1,3}\.?\s+\S")


def title_key(value):
    value = TRAILING_NOTE.sub("", value)
    return re.sub(r"\s+", "", value).casefold()


def standardize(text, enabled=True):
    if not enabled:
        return text
    common = {title_key(title) for title in json.loads(RULES.read_text(encoding="utf-8"))}
    depth = last_chapter = 0
    fence = None
    output = []
    for line in text.splitlines(keepends=True):
        raw = line.rstrip("\r\n")
        newline = line[len(raw):]
        trimmed = raw.strip()
        fence_match = re.match(r"^\s*(`{3,}|~{3,})", raw)
        if fence_match:
            marker = fence_match[1][0]
            fence = marker if fence is None else None if fence == marker else fence
            output.append(line)
            continue
        tags = list(TABLE_TAG.finditer(raw))
        if fence or depth or tags or trimmed.startswith("|"):
            if not fence:
                depth += sum(-1 if tag[0].startswith("</") else 1 for tag in tags)
            output.append(line)
            continue
        heading = ATX.fullmatch(trimmed)
        value = heading[2] if heading else trimmed
        emphasized = value.startswith("**") and value.endswith("**")
        if emphasized:
            value = value[2:-2].strip()
        automatic = bool(AUTO.match(value))
        value = AUTO.sub("", value)
        numbered = MAIN.fullmatch(value)
        label = numbered[2] if numbered else value
        if title_key(label) in common:
            if not numbered and title_key(label) not in {"검토및승인", "개정이력", "목차"} and (
                (heading and len(heading[1]) > 1) or (not heading and not automatic and last_chapter > 0)
            ):
                output.append("## " + label + newline)
                continue
            if numbered:
                last_chapter = int(numbered[1])
                value = f"{numbered[1]}. {label}"
            elif title_key(label) not in {"검토및승인", "개정이력", "목차"}:
                last_chapter += 1
                value = f"{last_chapter}. {label}"
            output.append("# " + value + newline)
            continue
        item = ITEM.match(value)
        if item:
            output.append(f"{item[1] or item[2]}) {item[3]}{newline}")
        elif heading and NUMBERED_SUBTITLE.match(value) and len(value) <= 48 and not re.search(r"[.?!。]$|\s=\s", value):
            output.append("## " + value + newline)
        elif heading:
            output.append(value + newline)
        else:
            output.append(line)
    return "".join(output)
