"""Local launcher. Run from a terminal with Python 3.12 and Node 24 installed."""

import argparse
import hashlib
import os
import shutil
import subprocess
import threading
import time
import venv
import webbrowser
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent
API, WEB = ROOT / "backend", ROOT / "frontend"
VENV = ROOT / ".venv"
PYTHON = VENV / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
URL = "http://127.0.0.1:8000"


def open_when_ready():
    for _ in range(40):
        try:
            with urlopen(URL + "/api/health", timeout=1) as response:
                if response.status == 200:
                    webbrowser.open(URL)
                    return
        except OSError:
            pass
        time.sleep(0.5)


def install_if_changed(source, marker, command, directory):
    stamp = VENV / marker
    digest = hashlib.sha256(source.read_bytes()).hexdigest()
    if stamp.exists() and stamp.read_text() == digest:
        return
    subprocess.run(command, cwd=directory, check=True)
    stamp.write_text(digest)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--prepare-only",
        action="store_true",
        help="Install, build and prepare the database, then exit.",
    )
    parser.add_argument("--no-browser", action="store_true")
    options = parser.parse_args()
    npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
    if not npm:
        raise SystemExit(
            "Install Node.js 24 with npm, reopen your terminal and try again."
        )
    if not PYTHON.exists():
        venv.create(VENV, with_pip=True)
    install_if_changed(
        API / "requirements.txt",
        "api-deps",
        [PYTHON, "-m", "pip", "install", "-r", "requirements.txt"],
        API,
    )
    if not (WEB / "node_modules" / "vite").is_dir():
        (VENV / "web-deps").unlink(missing_ok=True)
    install_if_changed(
        WEB / "package-lock.json",
        "web-deps",
        [npm, "ci", "--no-audit", "--no-fund"],
        WEB,
    )
    subprocess.run([npm, "run", "build"], cwd=WEB, check=True)
    subprocess.run([PYTHON, "prepare_local.py"], cwd=API, check=True)
    if options.prepare_only:
        return
    print(f"Open {URL} in your browser. Use Ctrl+C to stop DriveDesk.", flush=True)
    if not options.no_browser:
        threading.Thread(target=open_when_ready, daemon=True).start()
    subprocess.run(
        [
            PYTHON,
            "-m",
            "uvicorn",
            "app.main:app",
            "--host",
            "127.0.0.1",
            "--port",
            "8000",
            "--no-proxy-headers",
        ],
        cwd=API,
        check=True,
    )


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("Stopped.")
    except subprocess.CalledProcessError as exc:
        raise SystemExit("Setup stopped. See the error above and README.md.") from exc
