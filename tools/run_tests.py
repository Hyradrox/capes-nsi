#!/usr/bin/env python3
"""Lance les tests du navigateur sans intervention (Chrome, Chromium ou Edge en mode headless).

Le script démarre un serveur local, ouvre tests/index.html?rapport=1 dans un navigateur
sans fenêtre, attend le rapport envoyé par la page, l'affiche et renvoie le code 0 si tout passe.

Utilisation : python tools/run_tests.py [--browser CHEMIN] [--timeout 180]
"""
import argparse
import functools
import http.server
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from serve import ROOT, Handler  # noqa: E402

CANDIDATES = [
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
]


def find_browser(explicit):
    if explicit:
        return explicit
    for name in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "msedge"):
        path = shutil.which(name)
        if path:
            return path
    for path in CANDIDATES:
        if os.path.exists(path):
            return path
    return None


def stop_browser(proc, profile):
    """Arrête le navigateur et tous ses sous-processus.

    Sous Windows, le navigateur se relance dans des processus qui ne sont pas des enfants
    de `proc` : on arrête aussi tous les processus dont la ligne de commande contient
    le dossier de profil temporaire (unique à cette exécution).
    """
    proc.terminate()
    try:
        proc.wait(10)
    except subprocess.TimeoutExpired:
        proc.kill()
    if os.name == "nt":
        script = (
            "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*" + profile.replace("'", "''") + "*' } "
            "| ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"
        )
        subprocess.run(["powershell", "-NoProfile", "-Command", script], capture_output=True)


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", help="chemin du navigateur (Chrome, Chromium, Edge)")
    parser.add_argument("--timeout", type=int, default=180)
    parser.add_argument("--python", action="store_true", help="inclure l'exécution réelle de Python (télécharge Pyodide)")
    args = parser.parse_args()

    browser = find_browser(args.browser)
    if not browser:
        print("Aucun navigateur Chrome/Chromium/Edge trouvé. Ouvrez tests/index.html via tools/serve.py.", file=sys.stderr)
        return 2

    report = {}
    done = threading.Event()

    class ReportHandler(Handler):
        def do_POST(self):
            if self.path != "/__rapport-tests":
                self.send_error(404)
                return
            length = int(self.headers.get("Content-Length", "0"))
            report["text"] = self.rfile.read(length).decode("utf-8")
            self.send_response(204)
            self.end_headers()
            done.set()

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(ReportHandler, directory=str(ROOT)))
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()

    profile = tempfile.mkdtemp(prefix="capes-nsi-tests-")
    url = f"http://127.0.0.1:{port}/tests/index.html?rapport=1{'&python=1' if args.python else ''}"
    flags = ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", f"--user-data-dir={profile}"]
    if os.environ.get("CI"):
        flags.append("--no-sandbox")  # conteneurs d'intégration continue
    proc = subprocess.Popen(
        [browser, *flags, url],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    start = time.time()
    try:
        ok = done.wait(args.timeout)
    finally:
        stop_browser(proc, profile)
        server.shutdown()
        time.sleep(0.5)
        shutil.rmtree(profile, ignore_errors=True)

    if not ok:
        print(f"Pas de rapport après {args.timeout} s.", file=sys.stderr)
        return 1
    text = report["text"]
    print(text)
    print(f"Durée : {time.time() - start:.1f} s")
    return 0 if text.startswith("PASS") else 1


if __name__ == "__main__":
    sys.exit(main())
