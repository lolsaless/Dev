"""Same-origin JSON API and static HTML for the loopback-only desktop app."""
import base64
import binascii
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import mimetypes
from pathlib import Path
from urllib.parse import parse_qs, quote, unquote, urlsplit

from engine import kordoc
from engine.markdown_source import import_markdown
from engine.structure import standardize
from engine.build import BODY_LIMIT
from .library import catalog, import_entry, import_upload
from .store import DraftConflict, Store

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
MAX_REQUEST = 60_000_000


def decode_file(value):
    name = value.get("name", "")
    if not isinstance(name, str) or not name or len(name) > 240:
        raise ValueError("파일명을 확인하세요.")
    return name, base64.b64decode(value.get("data", ""), validate=True)


class App(ThreadingHTTPServer):
    def __init__(self, port, workspace, sources=()):
        super().__init__(("127.0.0.1", port), Handler)
        self.store = Store(workspace)
        self.sources = (ROOT, workspace, *sources)
        self.allowed_hosts = {f"127.0.0.1:{self.server_port}", f"localhost:{self.server_port}"}


class Handler(BaseHTTPRequestHandler):
    def write_content(self, content, content_type, status=200, filename=None):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy",
                         "default-src 'self'; img-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
        if filename:
            self.send_header("Content-Disposition", "attachment; filename*=UTF-8''" + quote(filename))
        self.end_headers()
        self.wfile.write(content)

    def json_response(self, data, status=200):
        self.write_content(json.dumps(data, ensure_ascii=False).encode(), "application/json; charset=utf-8", status)

    def file_response(self, path, mime=None, filename=None):
        self.write_content(path.read_bytes(), mime or mimetypes.guess_type(path.name)[0] or "application/octet-stream",
                           filename=filename)

    def read_json(self):
        if self.headers.get_content_type() != "application/json":
            raise ValueError("JSON 요청만 지원합니다.")
        size = int(self.headers.get("Content-Length", "0"))
        if not 0 < size <= MAX_REQUEST:
            raise ValueError("요청 크기를 확인하세요.")
        payload = json.loads(self.rfile.read(size))
        if not isinstance(payload, dict):
            raise ValueError("요청 본문 형식을 확인하세요.")
        return payload

    def check_origin(self):
        host = self.headers.get("Host")
        origin = self.headers.get("Origin")
        return host in self.server.allowed_hosts and (
            origin is None or origin == f"http://{host}"
        )

    def process(self, method):
        if not self.check_origin():
            self.json_response({"error": "로컬 프로그램 주소에서 다시 접속하세요."}, 403)
            return
        parsed = urlsplit(self.path)
        query = parse_qs(parsed.query)
        ref = lambda key: query.get(key, [""])[0]
        try:
            if method == "GET":
                self.route_get(unquote(parsed.path), ref)
            else:
                self.route_post(parsed.path, self.read_json())
        except (BrokenPipeError, ConnectionResetError):
            return
        except DraftConflict as exc:
            self.json_response({"error": str(exc)}, 409)
        except FileNotFoundError:
            self.json_response({"error": "파일이나 문서를 찾을 수 없습니다."}, 404)
        except (ValueError, KeyError, TypeError, AttributeError, binascii.Error) as exc:
            self.json_response({"error": str(exc)}, 400)
        except Exception as exc:
            self.log_error("%s: %s", type(exc).__name__, exc)
            self.json_response({"error": "처리 중 오류가 발생했습니다. 실행 터미널의 기록을 확인하세요."}, 500)

    def do_GET(self):
        self.process("GET")

    def do_POST(self):
        self.process("POST")

    def route_get(self, route, ref):
        store = self.server.store
        if route == "/api/library":
            entries = catalog(ROOT.parent, self.server.sources)
            try:
                version = kordoc.run("-V")
            except ValueError:
                version = ""
            self.json_response({"catalog": [{"id": key, "name": e["name"], "group": e["group"],
                                             "paired": bool(e["original"])} for key, e in entries.items()],
                                "documents": store.existing(), "engine": version})
        elif route == "/favicon.ico":
            self.write_content(b"", "image/x-icon", 204)
        elif route == "/api/document":
            self.json_response(store.get(ref("doc")))
        elif route == "/api/asset":
            self.file_response(store.image_path(ref("doc"), ref("ref")))
        elif route == "/api/download":
            path = store.output_path(ref("doc"), ref("id"), ref("kind"))
            title = ref("name").strip()[:110]
            filename = title + path.suffix if title else path.name
            mime = "application/zip" if path.suffix == ".zip" else "application/haansofthwpx"
            self.file_response(path, mime, filename)
        elif route == "/api/compare":
            self.json_response(store.compare(ref("doc"), ref("id"), ref("to") or "draft"))
        elif route == "/api/version":
            self.json_response(store.version_data(ref("doc"), ref("id")))
        else:
            path = (WEB / ("index.html" if route == "/" else route.lstrip("/"))).resolve()
            if not path.is_relative_to(WEB) or path.suffix not in {".html", ".css", ".js"}:
                raise FileNotFoundError
            self.file_response(path)

    def route_post(self, route, payload):
        store = self.server.store
        identifier = payload.get("doc", "")
        if route == "/api/import-catalog":
            entries = catalog(ROOT.parent, self.server.sources)
            if identifier not in entries:
                raise FileNotFoundError
            try:
                result = store.get(identifier)
            except FileNotFoundError:
                imported, assets = import_entry(entries[identifier])
                result = store.create(imported, assets, identifier)
        elif route == "/api/import-file":
            filename, binary = decode_file(payload["file"])
            original = decode_file(payload["original"]) if payload.get("original") else None
            imported, assets = import_upload(filename, binary, original)
            result = store.create(imported, assets)
        elif route == "/api/new":
            fields, markdown, warnings = import_markdown("# 1. 목적\n\n", "새 시험지침서")
            result = store.create({"name": "새 시험지침서", "meta": fields,
                                   "markdown": markdown, "warnings": warnings}, {})
        elif route == "/api/normalize":
            markdown = payload.get("markdown")
            if not isinstance(markdown, str) or len(markdown) > BODY_LIMIT:
                raise ValueError("Markdown 본문을 확인하세요.")
            result = {"markdown": standardize(markdown)}
        elif route == "/api/compare":
            result = store.compare(identifier, payload["before"], payload["after"], payload.get("draft"))
        elif route == "/api/save":
            result = store.save(identifier, payload)
        elif route == "/api/asset":
            name, data = decode_file(payload["file"])
            result = {"reference": store.upload(identifier, name, data)}
        elif route in {"/api/preview", "/api/revision"}:
            result = store.export(identifier, payload, record=(route == "/api/revision"))
        else:
            raise FileNotFoundError
        self.json_response(result)
