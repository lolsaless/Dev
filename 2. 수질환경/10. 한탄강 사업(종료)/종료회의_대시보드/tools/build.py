#!/usr/bin/env python3
"""소스 부품을 단일 발표 HTML로 조립하고 부품지도를 갱신한다."""

import argparse
import json
import os
from pathlib import Path
import re
from tempfile import NamedTemporaryFile


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "소스"
HTML_NAME = "한탄강수계_종료회의_발표용_대시보드.html"
HTML_OUT = ROOT / "build" / HTML_NAME
MAP_OUT = ROOT / "문서" / "부품지도.md"
SLOT = re.compile(r"\{\{([a-z_]+)\}\}")
BINDINGS = {"window.GEO_SIGUNGU", "window.GEO_RIVERS", "const PRES"}


def compact_json(value):
    encoded = json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    return re.sub(r"</(?=script)", r"<\\/", encoded, flags=re.IGNORECASE)


def select_vworld_key(original):
    if original is None:
        return os.environ.get("VWORLD_KEY", "")
    match = re.search(r"^const PRES = (\{.*\});\s*$", original.read_text(encoding="utf-8"), re.MULTILINE)
    if match is None:
        raise ValueError(f"원본에서 const PRES 선언을 찾을 수 없습니다. ({original})")
    return json.loads(match.group(1))["vworldKey"]


def validate_data(data):
    pres = data["const PRES"]
    months = pres["months"]
    if not months or months != sorted(set(months)):
        raise ValueError("발표자료의 months는 중복 없이 오름차순이어야 합니다.")
    names = set()
    for record in pres["stations"] + pres["facilities"]:
        name = record["name"]
        if name in names:
            raise ValueError(f"지점·시설 이름이 중복됩니다. ({name})")
        names.add(name)
        for item, values in record["series"].items():
            if len(values) != len(months):
                raise ValueError(f"월 인덱스와 시계열의 길이가 다릅니다. ({name}, {item})")
    station_names = {station["name"] for station in pres["stations"]}
    unknown = (set(pres["sincheonOrder"]) | {"한탄강 연4"}) - station_names
    if unknown:
        raise ValueError(f"필수 하천 지점이 없습니다. ({', '.join(sorted(unknown))})")
    if [entry["step"] for entry in pres["scripts"]] != list(range(1, 7)):
        raise ValueError("발표 대본은 STEP 1부터 STEP 6까지 순서대로 있어야 합니다.")
    for binding in BINDINGS - {"const PRES"}:
        if data[binding]["type"] != "FeatureCollection" or not isinstance(data[binding]["features"], list):
            raise ValueError(f"GeoJSON FeatureCollection이 필요합니다. ({binding})")


def assemble(parts, vworld_key):
    contents = {}
    for part in parts:
        path = part["path"]
        if path in contents:
            raise ValueError(f"부품목록에 경로가 중복됩니다. ({path})")
        contents[path] = (SOURCE / path).read_bytes().decode("utf-8")

    templates = [part for part in parts if part["slot"] is None]
    if len(templates) != 1:
        raise ValueError("부품목록에 slot이 null인 문서틀 하나가 필요합니다.")
    template = contents[templates[0]["path"]]
    slots = {}
    data = {}
    for part in parts:
        slot, path = part["slot"], part["path"]
        if slot is None:
            continue
        body = contents[path]
        binding = part.get("binding")
        if binding:
            if binding not in BINDINGS or binding in data:
                raise ValueError(f"자료의 JavaScript 선언이 잘못되었거나 중복됩니다. ({binding})")
            value = json.loads(body)
            data[binding] = value
            if binding == "const PRES":
                value["vworldKey"] = vworld_key
            body = f"{binding} = {compact_json(value)};\n"
        slots.setdefault(slot, []).append(body)

    markers = SLOT.findall(template)
    if set(markers) != slots.keys() or len(markers) != len(slots):
        raise ValueError("문서틀의 삽입 위치와 부품목록의 slot이 일치해야 합니다.")
    validate_data(data)
    html = SLOT.sub(lambda match: "".join(slots[match.group(1)]), template)
    return html, contents, data


def render_part_map(parts, contents, data):
    pres = data["const PRES"]

    def md_cell(text):
        return str(text).replace("|", "\\|").replace("\n", " ")

    lines = [
        "# 한탄강수계 종료회의 발표 대시보드 부품지도",
        "",
        "`python3 tools/build.py`가 부품목록과 소스 파일을 읽어 이 문서를 갱신합니다.",
        "",
        f"소스 {len(parts)}개 · 채수 지점 {len(pres['stations'])}개 · 처리시설 {len(pres['facilities'])}개 · "
        f"월 인덱스 {pres['months'][0]}~{pres['months'][-1]} ({len(pres['months'])}개월) · "
        f"시군 경계 {len(data['window.GEO_SIGUNGU']['features'])}개 · "
        f"하천선 {len(data['window.GEO_RIVERS']['features'])}개",
        "",
        "## 실행 흐름",
        "",
        "```mermaid",
        "flowchart TD",
        '    A["부품목록 + 문서틀 + 화면·CSS"] --> B["tools/build.py"]',
        '    C["Leaflet·ECharts + 발표자료·GeoJSON + 화면 동작"] --> B',
        '    B --> D["단일 발표 HTML"]',
        '    B --> E["부품지도"]',
        '    D --> F["init → 단축키·버튼 연결 → goStep(1)"]',
        '    F --> G["goStep → 단계 전환·대본 갱신 → renderStep*"]',
        '    H["PRES·시군 경계·하천선"] --> G',
        '    G --> I["Leaflet 지도 · ECharts 차트 · 표"]',
        '    J["외부 배경지도 타일"] -.-> I',
        '    G --> K["2단계 지도 팝업 → jumpToQA → 6단계"]',
        "```",
        "",
        "## 소스 찾아가기",
        "",
        "동일한 삽입 위치에 속한 부품은 아래 순서로 연결됩니다.",
        "",
        "| 소스 파일 | 줄 수 | 하는 일 | 찾을 이름 | 고칠 때 |",
        "|---|---:|---|---|---|",
    ]
    for part in parts:
        path = part["path"]
        fields = [
            f"[`{path}`](../소스/{path})",
            len(contents[path].splitlines()),
            part["description"],
            f"`{part['symbols']}`",
            part["change"],
        ]
        lines.append("| " + " | ".join(md_cell(field) for field in fields) + " |")
    lines.extend(["", "자료 사용 범위와 수정 절차는 [README](../README.md)에 있습니다.", ""])
    return "\n".join(lines)


def write_output(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent, delete=False) as temporary:
        temp_path = Path(temporary.name)
        try:
            temporary.write(content)
            temporary.close()
            temp_path.replace(path)
        finally:
            temp_path.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=HTML_OUT, help="생성할 HTML 경로")
    parser.add_argument("--check", action="store_true", help="기존 결과가 현재 소스와 일치하는지 검사")
    parser.add_argument("--vworld-from", type=Path, metavar="원본_HTML", help="원본 대시보드의 V월드 설정 사용")
    args = parser.parse_args()

    output = args.output.resolve()
    if output == (ROOT.parent / HTML_NAME).resolve() or output == MAP_OUT.resolve():
        parser.error("원본 HTML 및 부품지도와 다른 --output 경로를 사용하세요.")
    if output.suffix.lower() != ".html" or SOURCE.resolve() in output.parents:
        parser.error("소스 폴더 밖의 .html 파일을 --output 경로로 사용하세요.")

    try:
        parts = json.loads((ROOT / "부품목록.json").read_text(encoding="utf-8"))
        html, contents, data = assemble(parts, select_vworld_key(args.vworld_from))
        outputs = {
            output: html.encode("utf-8"),
            MAP_OUT: render_part_map(parts, contents, data).encode("utf-8"),
        }
        if args.check:
            stale = [path for path, body in outputs.items() if not path.is_file() or path.read_bytes() != body]
            if stale:
                parser.exit(1, "재생성이 필요한 파일\n" + "\n".join(map(str, stale)) + "\n")
        else:
            for path, body in outputs.items():
                write_output(path, body)
    except (OSError, ValueError, KeyError, TypeError) as error:
        parser.exit(1, f"빌드 실패: {error}\n")
    print("일치 확인" if args.check else "생성 완료")
    print(*outputs, sep="\n")


if __name__ == "__main__":
    main()
