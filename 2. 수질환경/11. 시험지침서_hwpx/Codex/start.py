"""Launch the local editor. Stop it with Ctrl+C."""
import argparse
from contextlib import closing
from pathlib import Path
import threading
import webbrowser

from server.http_app import App, ROOT


def main():
    parser = argparse.ArgumentParser(description="시험지침서 편집기")
    parser.add_argument("--port", type=int, default=8765, help="브라우저 접속 포트 (0이면 자동 할당)")
    parser.add_argument("--no-browser", action="store_true", help="브라우저를 자동으로 열지 않음")
    parser.add_argument("--workspace", type=Path, default=ROOT / "workspace", help="초안과 개정본 저장 폴더")
    parser.add_argument("--source-dir", action="append", type=Path, default=[],
                        help="목록에 추가할 한글 원본 파일 폴더. 여러 번 지정할 수 있습니다.")
    args = parser.parse_args()
    try:
        server = App(args.port, args.workspace.expanduser().resolve(),
                     [path.expanduser().resolve() for path in args.source_dir])
    except OSError as exc:
        parser.exit(1, f"프로그램을 시작할 수 없습니다. 포트가 사용 중이면 --port 0을 사용하세요. {exc}\n")
    with closing(server):
        url = f"http://127.0.0.1:{server.server_port}/"
        print(f"시험지침서 편집기 {url}\n종료하려면 Ctrl+C를 누르세요.", flush=True)
        if not args.no_browser:
            threading.Thread(target=webbrowser.open, args=(url,), daemon=True).start()
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
