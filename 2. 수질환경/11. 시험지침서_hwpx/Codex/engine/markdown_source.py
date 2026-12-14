"""Import Kordoc Markdown and prepare its body for HWPX generation."""
from html import unescape
from pathlib import PurePosixPath
import re
from urllib.parse import unquote

IMAGE = re.compile(
    r'!\[([^\]\n]*)\]\(\s*(?:<([^>\n]+)>|([^\)\n]+))\)|'
    r'<img\b[^>]*?\bsrc\s*=\s*(?:"([^"]+)"|\x27([^\x27]+)\x27)[^>]*>',
    re.IGNORECASE,
)
TABLE_TAG = re.compile(r'</?table\b[^>]*>', re.IGNORECASE)
SCRIPT = re.compile(r'<(sub|sup)>(.*?)</\1>', re.IGNORECASE)
MARKS = {"sub": "\ue100", "sup": "\ue101", "end": "\ue102"}
SECTION_TITLES = re.compile(r"^\d{1,2}\.\s+(?:목적|적용\s*범위|참고\s*문헌|정의|시험|책임|사용기기|기기|시료|유지|계산|내부|결과|업무|기타|간섭|전처리|하천수|NPOC|UV/VIS)")
MANAGEMENT = re.compile(r"^#\s+(검토 및 승인|개정이력|목차)\s*$")
NUMBER = r"NGIHE[–-]QI[–-]수질(?:[–-][\d○-]+)?"
MATH = re.compile(r"(?<![\\$])\$([^$\n]+)\$(?!\$)")


def target(match):
    return unescape(unquote(next(group for group in match.groups()[1:] if group is not None).strip()))


def images(text):
    return [target(match) for match in IMAGE.finditer(text)]


def rewrite_images(text, mapping):
    def replace(match):
        old = target(match)
        if old not in mapping:
            return match[0]
        index = next(i for i in range(2, 6) if match[i] is not None)
        start, end = match.span(index)
        return text[match.start():start] + mapping[old] + text[end:match.end()]
    return IMAGE.sub(replace, text)


def fingerprint(text):
    return IMAGE.sub("<IMAGE>", text).strip()


def flat(text):
    text = re.sub(r"<br\s*/?>", "\n", text, flags=re.I)
    return unescape(re.sub(r"<[^>]+>", "", text))


def table_ranges(text):
    start = depth = 0
    for m in TABLE_TAG.finditer(text):
        if m[0].startswith("</"):
            depth -= 1
            if depth == 0:
                yield start, m.end()
        else:
            if depth == 0:
                start = m.start()
            depth += 1


def extract_fields(cover, name):
    lines = flat(cover)
    prefix = re.sub(r"^\d+_", "", name).split("(")[0].replace("_", " ").strip()
    title = re.search(r"<th\b[^>]*>([^<>]+? 시험지침서)</th>", cover)
    display = title[1].removesuffix(" 시험지침서").strip() if title else prefix
    if display == "수질분야" and not name.startswith("0_"):
        display = prefix
    fields = {"title": display, "doc_number": "", "issued": "", "revised": "",
              "revision": "", "team": "", "author": "", "copy_type": "controlled",
              "control_number": "원본", "kind": "manual"}
    patterns = {"doc_number": NUMBER, "issued": r"제정일자\s*([\d. ]+)", "revised": r"개정일자\s*([\d. -]+)",
                "revision": r"개정번호\s*(\d+)", "team": r"작성팀\s*([^\n]+)", "author": r"작성자\s*([^\n]+)"}
    for key, pattern in patterns.items():
        m = re.search(pattern, lines)
        if m:
            fields[key] = (m[1] if m.lastindex else m[0]).strip()
    if "☑ 비관리본" in lines:
        fields["copy_type"] = "uncontrolled"
    control = re.search(r"관리번호\s*:\s*([^\n)]+)", lines)
    if control:
        fields["control_number"] = control[1].strip()
    return fields


def normalize_sections(body):
    lines = []
    depth = 0
    main_number = 0
    for line in body.splitlines():
        if depth or TABLE_TAG.search(line) or line.strip().startswith("|"):
            depth += sum(-1 if m[0].startswith("</") else 1 for m in TABLE_TAG.finditer(line))
            lines.append(line)
            continue
        stripped = line.strip()
        content = re.sub(r"^#{1,6}\s+", "", stripped)
        if content.startswith("**") and content.endswith("**"):
            content = content[2:-2].strip()
        auto = re.match(r"^(#)\s+\^N\s+(\S.*)", stripped)
        if auto:
            main_number += 1
            lines.append(f"# {main_number}. {auto[2]}")
        elif re.match(r"^#{2,6}\s+\^N\s*", stripped):
            lines.append(re.sub(r"^#{2,6}\s+\^N\s*", "", stripped))
        elif SECTION_TITLES.match(content) and len(content) < 65:
            lines.append("# " + content)
        elif re.match(r'^#{1,6}\s+(?:\(\d+\)|\[주\]|(?:[^.]+?\s=\s)|\d+(?:[.)])?\s)', stripped) or (
            stripped.startswith("#") and len(content) > 65
        ):
            lines.append(content)
        else:
            lines.append(line)
    return "\n".join(lines)


def import_markdown(text, name, legacy=False):
    start = 0
    cover = ""
    warnings = []
    for left, right in table_ranges(text):
        potential = text[left:right]
        if "관리번호" in potential and "문서번호" in potential:
            before = text[:left].strip()
            if len(set(re.findall(NUMBER, before))) > 1:
                warnings.append("기존 머리말에 서로 다른 문서번호가 있었습니다. 표지에서 읽은 문서번호를 확인하세요.")
            cover = potential
            start = right
        break
    meta = extract_fields(cover, name)
    body = text[start:].strip()
    if "○" in meta["doc_number"]:
        warnings.append("원본에 임시 문서번호가 있습니다. 승인된 문서번호를 확인하세요.")
    if name.startswith("0_검토승인") or (cover and meta["doc_number"] == "NGIHE-QI-수질" and "개정이력" in body):
        meta["kind"] = "register"
        meta["title"] = "수질분야 시험지침서"
        meta["author"] = " ".join(re.findall(r"작성자([^<]*(?:<br>[^<]*){0,6})", cover)[:1]).split("※")[0].replace("<br>", " ").strip()
        warnings.append("승인표의 기존 날짜와 서명 이미지가 포함될 수 있습니다. 배포 전 승인 근거를 확인하세요.")
        cursor = 0
        chunks = []
        last = ""
        for left, right in table_ranges(body):
            sample = flat(body[left:right])
            if all(label in sample for label in ("문서번호", "제정일자", "개정일자", "개정번호")):
                match = re.search(r"검토\s*및\s*승인|개정\s*이력|목\s*차", sample)
                if match:
                    label = "검토 및 승인" if "승인" in match[0] else re.sub(r"\s", "", match[0])
                    chunks.append(body[cursor:left])
                    if last != label:
                        chunks.append(f"\n\n# {label}\n\n")
                    cursor, last = right, label
        chunks.append(body[cursor:])
        body = "".join(chunks)
    elif cover or legacy:
        if re.search(r"^#\s+\^N", body, re.M):
            warnings.append("원본의 ^N 자동번호를 정리했습니다. 장절 번호와 하위 항목은 원본과 대조하세요.")
        body = normalize_sections(body)
    return meta, body.strip() + "\n", warnings


def prepare_body(text):
    if any(marker in text for marker in MARKS.values()):
        raise ValueError("본문에 변환용 예약 문자가 있습니다.")
    text = SCRIPT.sub(lambda m: MARKS[m[1].lower()] + m[2] + MARKS["end"], text)
    output = []
    depth = 0
    for line in text.splitlines():
        tags = list(TABLE_TAG.finditer(line))
        if not depth and not tags and not line.strip().startswith("|"):
            matches = list(IMAGE.finditer(line))
            if matches and (len(matches) != 1 or line.strip() != matches[0][0]):
                cursor = 0
                for m in matches:
                    if line[cursor:m.start()].strip():
                        output.extend([line[cursor:m.start()].strip(), ""])
                    output.extend([f"![{m[1] or '사진'}]({target(m)})", ""])
                    cursor = m.end()
                line = line[cursor:].strip()
            elif matches and matches[0][1] is None:
                line = f"![사진]({target(matches[0])})"
        depth += sum(-1 if m[0].startswith("</") else 1 for m in tags)
        output.append(line)
    return "\n".join(output) + "\n"


def safe_asset_path(name):
    path = PurePosixPath(name)
    if (not name or name.startswith(("/", ".")) or "\\" in name or ":" in name
            or any(part in ("", ".", "..") for part in name.split("/"))
            or any(ord(c) < 32 for c in name)):
        raise ValueError(f"지원하지 않는 사진 경로입니다. {name}")
    return path
