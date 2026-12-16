"""Read legacy register entries and compare two saved or in-progress versions."""
import difflib
import re

from engine.markdown_source import flat, images


def register_entries(markdown):
    section = re.search(r"^#\s*개정이력\s*$([\s\S]*?)(?=^#\s|\Z)", markdown, re.M)
    if not section:
        return []
    records = []
    for row in re.findall(r"<tr\b[^>]*>(.*?)(?:</tr>|(?=<tr\b)|\Z)", section[1], re.I | re.S):
        cells = [flat(cell).strip() for cell in re.findall(
            r"<td\b[^>]*>(.*?)(?:</td>|(?=<td\b)|\Z)", row, re.I | re.S)]
        if len(cells) >= 4 and re.fullmatch(r"\d+", cells[0]):
            records.append({"revision": cells[0], "date": cells[1], "changes": []})
            details = cells[2:]
        elif records and len(cells) == 2:
            details = cells
        else:
            continue
        if any(details):
            records[-1]["changes"].append(" · ".join(filter(None, details)))
    return list(reversed(records))


def compare_versions(before, after):
    lines = list(difflib.unified_diff(before["markdown"].splitlines(), after["markdown"].splitlines(),
                                     fromfile=before["label"], tofile=after["label"], lineterm=""))
    def fields(key):
        earlier, later = before[key], after[key]
        return [{"key": item, "before": earlier.get(item), "after": later.get(item)}
                for item in sorted(earlier.keys() | later.keys()) if earlier.get(item) != later.get(item)]
    left, right = set(images(before["markdown"])), set(images(after["markdown"]))
    return {"lines": lines[:2000], "fields": fields("meta"), "format": fields("format"),
            "photos": {"added": sorted(right-left), "removed": sorted(left-right)},
            "truncated": len(lines) > 2000, "before": before["label"], "after": after["label"]}
