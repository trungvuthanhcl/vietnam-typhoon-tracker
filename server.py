#!/usr/bin/env python3
"""
Local web server + Automatic Multi-Source Storm Updater for Vietnam Typhoon Track Explorer.

Endpoints:
  GET  /                  -> Web application
  GET  /api/live          -> Latest multi-source live storm feed JSON (Digital Typhoon, Zoom Earth, NCHMF, JMA, JTWC, GDACS, Windy)
  POST /api/update        -> Trigger immediate live update (?ibtracs=1 also syncs NOAA IBTrACS 3-year best-track CSV)
  GET  /api/storms        -> Latest merged historical Vietnam typhoon dataset JSON
  POST /api/config        -> Update background auto-sync interval (minutes)
"""
import http.server
import json
import os
import socketserver
import sys
import threading
import time
import urllib.parse
import webbrowser

PORT = int(os.environ.get("PORT") or (sys.argv[1] if len(sys.argv) > 1 and sys.argv[1].isdigit() else 8788))
HOST = "0.0.0.0" if ("--host" in sys.argv or os.environ.get("PORT")) else "127.0.0.1"
ROOT = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(ROOT, "data")
SCRIPTS_DIR = os.path.join(ROOT, "scripts")

if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

import auto_update_storms as updater

UPDATE_LOCK = threading.Lock()
SCHEDULER_STATE = {
    "autoEnabled": True,
    "intervalMinutes": 30,
    "updating": False,
    "lastRunEpoch": 0,
    "nextRunEpoch": 0,
}


def run_locked_update(sync_ibtracs=False):
    if not UPDATE_LOCK.acquire(blocking=False):
        return {"busy": True, "message": "Đang tiến hành cập nhật, vui lòng đợi vài giây..."}
    SCHEDULER_STATE["updating"] = True
    try:
        res = updater.run_update(sync_ibtracs=sync_ibtracs)
        SCHEDULER_STATE["lastRunEpoch"] = time.time()
        SCHEDULER_STATE["nextRunEpoch"] = (
            time.time() + SCHEDULER_STATE["intervalMinutes"] * 60
            if SCHEDULER_STATE["autoEnabled"]
            else 0
        )
        return res
    finally:
        SCHEDULER_STATE["updating"] = False
        UPDATE_LOCK.release()


def background_scheduler():
    # Initial automatic live fetch shortly after startup
    time.sleep(1.0)
    try:
        run_locked_update(sync_ibtracs=False)
    except Exception as e:
        print(f"[Scheduler] Initial update error: {e}")

    while True:
        time.sleep(15)
        if not SCHEDULER_STATE["autoEnabled"]:
            continue
        interval_sec = max(60, SCHEDULER_STATE["intervalMinutes"] * 60)
        if time.time() - SCHEDULER_STATE["lastRunEpoch"] >= interval_sec:
            try:
                run_locked_update(sync_ibtracs=False)
            except Exception as e:
                print(f"[Scheduler] Periodic update error: {e}")


class TyphoonHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        # Prevent stale browser cache when HTML/JS/CSS are updated
        if self.path.split("?")[0].endswith((".html", ".js", ".css", "/")):
            self.send_header("Cache-Control", "no-store, must-revalidate")
        super().end_headers()

    def send_json(self, obj, status=200):
        raw = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/live":
            live_path = os.path.join(DATA_DIR, "live_feed.json")
            data = {}
            if os.path.exists(live_path):
                try:
                    with open(live_path, "r", encoding="utf-8") as f:
                        data = json.load(f)
                except Exception:
                    data = {}
            data["scheduler"] = dict(SCHEDULER_STATE)
            self.send_json(data)
            return

        if parsed.path == "/api/storms":
            storms_path = os.path.join(DATA_DIR, "vietnam_typhoons.json")
            if os.path.exists(storms_path):
                with open(storms_path, "rb") as f:
                    raw = f.read()
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(raw)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(raw)
                return
            self.send_json({"error": "Dataset not found"}, status=404)
            return

        super().do_GET()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        qs = urllib.parse.parse_qs(parsed.query)

        if parsed.path == "/api/update":
            sync_ib = qs.get("ibtracs", ["0"])[0] in ("1", "true", "yes")
            res = run_locked_update(sync_ibtracs=sync_ib)
            if isinstance(res, dict):
                res["scheduler"] = dict(SCHEDULER_STATE)
            self.send_json(res)
            return

        if parsed.path == "/api/config":
            length = int(self.headers.get("Content-Length", "0"))
            body = self.rfile.read(length).decode("utf-8", errors="replace") if length > 0 else "{}"
            try:
                cfg = json.loads(body)
                if "intervalMinutes" in cfg:
                    val = int(cfg["intervalMinutes"])
                    if val <= 0:
                        SCHEDULER_STATE["autoEnabled"] = False
                        SCHEDULER_STATE["nextRunEpoch"] = 0
                    else:
                        SCHEDULER_STATE["autoEnabled"] = True
                        SCHEDULER_STATE["intervalMinutes"] = max(5, min(1440, val))
                        SCHEDULER_STATE["nextRunEpoch"] = time.time() + SCHEDULER_STATE["intervalMinutes"] * 60
                self.send_json({"ok": True, "scheduler": dict(SCHEDULER_STATE)})
            except Exception as e:
                self.send_json({"ok": False, "error": str(e)}, status=400)
            return

        self.send_json({"error": "Not found"}, status=404)


class ReusableTCPServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


if __name__ == "__main__":
    os.chdir(ROOT)
    t = threading.Thread(target=background_scheduler, daemon=True)
    t.start()
    with ReusableTCPServer((HOST, PORT), TyphoonHandler) as httpd:
        url = f"http://127.0.0.1:{PORT}/"
        print(f"Vietnam Typhoon Track Explorer + Auto-Updater running at http://{HOST}:{PORT}/")
        if "--no-browser" not in sys.argv:
            webbrowser.open(url)
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nServer stopped.")
