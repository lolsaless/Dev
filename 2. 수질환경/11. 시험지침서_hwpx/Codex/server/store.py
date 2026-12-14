"""Local drafts, immutable image files and numbered revision snapshots."""
from contextlib import suppress
from datetime import datetime
import difflib
import hashlib
import json
from pathlib import Path
import re
from tempfile import mkdtemp
from threading import RLock
import shutil
from uuid import uuid4
from zipfile import ZIP_DEFLATED, ZipFile

from engine.build import BODY_LIMIT, generate, validate_meta
from engine.importer import IMAGE_FORMATS, MAX_ASSET
from engine.markdown_source import images, safe_asset_path

IDENTIFIER = re.compile(r"(?:src-|doc-)[a-f0-9]{20}")
REVISION = re.compile(r"[a-f0-9]{20}")


class DraftConflict(ValueError):
    pass


def timestamp():
    return datetime.now().astimezone().isoformat(timespec="seconds")


def write_text(path, text):
    temporary = path.with_name(f".{path.name}.{uuid4().hex}.tmp")
    try:
        temporary.write_text(text, encoding="utf-8")
        temporary.replace(path)
    finally:
        with suppress(FileNotFoundError):
            temporary.unlink()


def write_json(path, value):
    write_text(path, json.dumps(value, ensure_ascii=False, indent=2) + "\n")


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


class Store:
    def __init__(self, root):
        self.root = root
        self.lock = RLock()

    def folder(self, identifier):
        if not IDENTIFIER.fullmatch(identifier):
            raise ValueError("문서 식별자를 확인하세요.")
        return self.root / identifier

    def existing(self):
        result = []
        for path in self.root.glob("*/draft.json"):
            if not IDENTIFIER.fullmatch(path.parent.name):
                continue
            state = read_json(path)
            result.append({"id": path.parent.name, "name": state["meta"]["title"] or state["name"],
                           "updated": state["updated"]})
        return sorted(result, key=lambda item: item["updated"], reverse=True)

    def revisions(self, path):
        result = [dict(read_json(file), id=file.parent.name) for file in (path / "revisions").glob("*/문서정보.json")
                  if REVISION.fullmatch(file.parent.name)]
        return sorted(result, key=lambda item: item["created"], reverse=True)

    def get(self, identifier):
        path = self.folder(identifier)
        state = read_json(path / "draft.json")
        state["markdown"] = (path / "drafts" / (state.pop("body_hash") + ".md")).read_text(encoding="utf-8")
        state["assets"] = sorted(read_json(path / "assets.json"))
        state["revisions"] = self.revisions(path)
        return dict(state, id=identifier)

    def create(self, imported, assets, identifier=None):
        identifier = identifier or f"doc-{uuid4().hex[:20]}"
        path = self.folder(identifier)
        with self.lock:
            if (path / "draft.json").is_file():
                return self.get(identifier)
            self.root.mkdir(parents=True, exist_ok=True)
            temp = Path(mkdtemp(prefix=".import-", dir=self.root))
            try:
                for directory in ("drafts", "images", "revisions"):
                    (temp / directory).mkdir()
                mapping = {name: self.store_image(temp, name, data) for name, data in assets.items()}
                write_json(temp / "assets.json", mapping)
                markdown = imported["markdown"]
                if len(markdown) > BODY_LIMIT:
                    raise ValueError("Markdown 본문이 최대 길이를 넘었습니다.")
                body_hash = self.store_body(temp, markdown)
                record = {key: imported[key] for key in ("name", "meta", "warnings")}
                write_json(temp / "draft.json", dict(record, body_hash=body_hash, version=1, updated=timestamp()))
                temp.rename(path)
            finally:
                if temp.exists():
                    shutil.rmtree(temp)
        return self.get(identifier)

    def store_body(self, path, text):
        digest = hashlib.sha256(text.encode()).hexdigest()
        target = path / "drafts" / (digest + ".md")
        if not target.is_file():
            write_text(target, text)
        return digest

    def save(self, identifier, payload):
        path = self.folder(identifier)
        markdown = payload.get("markdown")
        if not isinstance(markdown, str) or len(markdown) > BODY_LIMIT:
            raise ValueError("Markdown 본문을 확인하세요.")
        meta = validate_meta(payload.get("meta", {}))
        with self.lock:
            state = read_json(path / "draft.json")
            if state["version"] != payload.get("version"):
                raise DraftConflict("다른 창에서 이 문서를 수정했습니다. 현재 본문을 복사해 둔 뒤 다시 불러오세요.")
            digest = self.store_body(path, markdown)
            if digest != state["body_hash"] or meta != state["meta"]:
                state = dict(state, meta=meta, body_hash=digest, version=state["version"] + 1, updated=timestamp())
                write_json(path / "draft.json", state)
            return self.get(identifier)

    def store_image(self, path, source, data):
        extension = Path(source).suffix.lower()
        if extension not in IMAGE_FORMATS or not data or len(data) > MAX_ASSET:
            raise ValueError("지원하지 않는 이미지 형식이거나 사진이 15MB를 넘습니다.")
        name = hashlib.sha256(data).hexdigest() + extension
        target = path / "images" / name
        if not target.is_file():
            target.write_bytes(data)
        return name

    def upload(self, identifier, name, data):
        path = self.folder(identifier)
        with self.lock:
            mapping = read_json(path / "assets.json")
            actual = self.store_image(path, name, data)
            label = re.sub(r"[^\w-]", "-", Path(name).stem)[:48].strip("-") or "photo"
            ref = f"photos/{label}-{actual[:16]}{Path(actual).suffix}"
            mapping[ref] = actual
            write_json(path / "assets.json", mapping)
            return ref

    def image_path(self, identifier, reference):
        path = self.folder(identifier)
        mapping = read_json(path / "assets.json")
        if reference not in mapping:
            raise FileNotFoundError(reference)
        return path / "images" / mapping[reference]

    def export(self, identifier, payload, record=False):
        reason = str(payload.get("reason", "")).strip()
        if record and (not reason or len(reason) > 500):
            raise ValueError("개정 사유를 1~500자로 입력하세요.")
        saved = self.get(identifier)
        if saved["version"] != payload.get("version"):
            raise DraftConflict("다른 창에서 이 문서를 수정했습니다. 현재 본문을 복사해 둔 뒤 다시 불러오세요.")
        saved.update(meta=validate_meta(payload.get("meta", {})), markdown=payload.get("markdown"))
        if not isinstance(saved["markdown"], str) or len(saved["markdown"]) > BODY_LIMIT:
            raise ValueError("Markdown 본문을 확인하세요.")
        path = self.folder(identifier)
        revision = saved["meta"]["revision"]
        output_id = uuid4().hex[:20]
        parent = path / "revisions" if record else path / "previews"
        parent.mkdir(exist_ok=True)
        temporary = Path(mkdtemp(prefix=".build-", dir=parent))
        try:
            references = set(images(saved["markdown"]))
            mapping = read_json(path / "assets.json")
            assets = {ref: (path / "images" / mapping[ref]).read_bytes() for ref in references if ref in mapping}
            result = generate(saved["markdown"], saved["meta"], assets, temporary / "문서.hwpx")
            record_info = {"meta": saved["meta"], "reason": reason, "created": timestamp(),
                           "result": result, "assets": sorted(assets)}
            if record:
                with (temporary / "원고.zip").open("wb") as destination, ZipFile(
                    destination, "w", compression=ZIP_DEFLATED
                ) as package:
                    package.writestr("본문.md", saved["markdown"])
                    package.writestr("문서정보.json", json.dumps(record_info, ensure_ascii=False, indent=2))
                    for ref, data in assets.items():
                        package.writestr(str(safe_asset_path(ref)), data)
                write_text(temporary / "본문.md", saved["markdown"])
                write_json(temporary / "문서정보.json", record_info)
            with self.lock:
                if record and any(entry["meta"]["revision"] == revision for entry in self.revisions(path)):
                    raise DraftConflict(f"개정번호 {revision}은 이미 보관됐습니다. 다음 개정번호를 입력하세요.")
                self.save(identifier, payload)
                temporary.rename(parent / output_id)
            return {"id": output_id, "state": self.get(identifier), "result": result}
        finally:
            if temporary.exists():
                shutil.rmtree(temporary)

    def output_path(self, identifier, output, kind):
        if not REVISION.fullmatch(output):
            raise ValueError("내보내기 식별자를 확인하세요.")
        subfolder, filename = {"revision": ("revisions", "문서.hwpx"),
                               "source": ("revisions", "원고.zip"),
                               "preview": ("previews", "문서.hwpx")}[kind]
        return self.folder(identifier) / subfolder / output / filename

    def compare(self, identifier, output):
        path = self.output_path(identifier, output, "revision").parent
        before = (path / "본문.md").read_text(encoding="utf-8")
        after = self.get(identifier)
        revision = read_json(path / "문서정보.json")
        lines = list(difflib.unified_diff(before.splitlines(), after["markdown"].splitlines(),
                                         fromfile="보관본", tofile="현재 저장본", lineterm=""))
        meta = [key for key, value in revision["meta"].items() if value != after["meta"].get(key)]
        return {"lines": lines[:2000], "meta": meta, "truncated": len(lines) > 2000}
