"""Vercel Serverless Function: GET /api/live -> Live multi-source storm intelligence JSON."""
from http.server import BaseHTTPRequestHandler
import json
import os
import sys
import time

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPTS_DIR = os.path.join(ROOT_DIR, "scripts")
if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

import auto_update_storms as updater

_CACHE = {"ts": 0, "data": None}
CACHE_TTL_SEC = 600  # 10 minutes in-memory warm cache


def get_live_data(force=False):
    now = time.time()
    if not force and _CACHE["data"] and (now - _CACHE["ts"] < CACHE_TTL_SEC):
        return _CACHE["data"]
    # On Vercel serverless filesystem is read-only outside /tmp; collect in-memory safely
    updater.DATA_DIR = "/tmp"
    data = updater.run_update(sync_ibtracs=False)
    data["scheduler"] = {
        "autoEnabled": True,
        "intervalMinutes": 15,
        "cloudMode": True,
    }
    _CACHE["ts"] = now
    _CACHE["data"] = data
    return data


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        try:
            data = get_live_data(force=False)
            body = json.dumps(data, ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "s-maxage=600, stale-while-revalidate=300")
            self.end_headers()
            self.wfile.write(body)
        except Exception as e:
            body = json.dumps({"ok": False, "error": str(e)}).encode("utf-8")
            self.send_response(500)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(body)
