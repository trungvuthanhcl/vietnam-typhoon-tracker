#!/usr/bin/env python3
"""
Multi-source automatic typhoon intelligence & dataset updater.

Fetches live storm data from:
  1. Digital Typhoon (NII Japan) - https://agora.ex.nii.ac.jp/digital-typhoon/
  2. Zoom Earth Storms API       - https://zoom.earth/data/storms/
  3. NCHMF Vietnam               - https://www.nchmf.gov.vn/kttv/
  4. JMA RSMC Tokyo              - https://www.jma.go.jp/bosai/typhoon/
  5. JTWC (US Navy)              - https://www.metoc.navy.mil/jtwc/rss/jtwc.rss
  6. GDACS (UN/EC)               - https://www.gdacs.org/
  7. Windy (live embed & links)  - https://www.windy.com/
  8. NOAA IBTrACS (3-year sync)  - incremental merge into vietnam_typhoons.json/.js

Writes:
  - data/live_feed.json
  - data/live_feed.js
"""

import argparse
import concurrent.futures
import html as html_lib
import json
import os
import re
import ssl
import sys
import tempfile
import time
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(ROOT_DIR, "data")
SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))

if SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, SCRIPTS_DIR)

SSL_CTX = ssl._create_unverified_context()
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
    "Accept-Language": "vi,en-US;q=0.9,en;q=0.8",
}

IBTRACS_LAST3Y_URL = (
    "https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/"
    "v04r01/access/csv/ibtracs.last3years.list.v04r01.csv"
)


def http_get(url, timeout=14):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=timeout, context=SSL_CTX) as resp:
        return resp.read().decode("utf-8", errors="replace")


def now_utc_str():
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")


def now_vn_str():
    # UTC+7
    ts = datetime.now(timezone.utc).timestamp() + 7 * 3600
    return datetime.fromtimestamp(ts, timezone.utc).strftime("%d/%m/%Y %H:%M (GMT+7)")


# ----------------------------------------------------------------------------
# 1. Digital Typhoon (NII Japan - agora.ex.nii.ac.jp)
# ----------------------------------------------------------------------------
def fetch_digital_typhoon(year=None):
    if year is None:
        year = datetime.now(timezone.utc).year
    url = f"https://agora.ex.nii.ac.jp/digital-typhoon/year/wnp/{year}.html.en"
    t0 = time.time()
    try:
        page = http_get(url, timeout=15)
        storms = []
        # Parse rows with /digital-typhoon/summary/wnp/s/<ID>.html
        for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", page, re.S | re.I):
            m_id = re.search(r"/digital-typhoon/summary/wnp/[sk]/(\d{6})\.html", tr)
            if not m_id:
                continue
            dt_id = m_id.group(1)
            tds = [
                re.sub(r"\s+", " ", html_lib.unescape(re.sub(r"<[^>]+>", " ", td))).strip()
                for td in re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S | re.I)
            ]
            # Digital Typhoon row: [0:seq, 1:JMA_ID, 2:Name, 3:Basin, 4:Birth, 5:Death, 6:Duration, 7:MinPres]
            if len(tds) >= 8:
                storms.append({
                    "id": dt_id,
                    "number": tds[1] or dt_id,
                    "name": (tds[2] or dt_id).title(),
                    "basin": tds[3] or "WNP",
                    "birth": tds[4],
                    "death": tds[5],
                    "duration": tds[6],
                    "minPres": f"{tds[7]} hPa" if tds[7].isdigit() else tds[7],
                    "url": f"https://agora.ex.nii.ac.jp/digital-typhoon/summary/wnp/s/{dt_id}.html.en",
                    "trackUrl": f"https://agora.ex.nii.ac.jp/digital-typhoon/summary/wnp/k/{dt_id}.html.en",
                })
        storms.reverse()  # newest first
        return {
            "source": "Digital Typhoon (NII Japan)",
            "url": url,
            "ok": True,
            "elapsedMs": round((time.time() - t0) * 1000),
            "season": year,
            "count": len(storms),
            "storms": storms,
        }
    except Exception as e:
        return {
            "source": "Digital Typhoon (NII Japan)",
            "url": url,
            "ok": False,
            "error": str(e),
            "season": year,
            "count": 0,
            "storms": [],
        }


# ----------------------------------------------------------------------------
# 2. Zoom Earth (zoom.earth/data/storms/)
# ----------------------------------------------------------------------------
def fetch_zoom_earth():
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:00Z")
    url = f"https://zoom.earth/data/storms/?date={now_iso}"
    t0 = time.time()
    try:
        idx = json.loads(http_get(url, timeout=14))
        storm_ids = list(dict.fromkeys((idx.get("storms") or []) + (idx.get("disturbances") or [])))
        active_storms = []

        for sid in storm_ids[:10]:
            try:
                detail = json.loads(http_get(f"https://zoom.earth/data/storms/?id={sid}", timeout=12))
                raw_track = detail.get("track") or []
                pts = []
                forecast_pts = []
                max_wind = None
                min_pres = None
                basin = ""
                for pt in raw_track:
                    coords = pt.get("coordinates")
                    if not coords or len(coords) < 2:
                        continue
                    lon, lat = round(float(coords[0]), 2), round(float(coords[1]), 2)
                    w = pt.get("wind")
                    p = pt.get("pressure")
                    dt_str = (pt.get("date") or "").replace("T", " ")[:13]
                    if pt.get("basin"):
                        basin = pt.get("basin")
                    if w is not None:
                        max_wind = w if max_wind is None else max(max_wind, w)
                    if p is not None and 800 <= p <= 1030:
                        min_pres = p if min_pres is None else min(min_pres, p)
                    entry = [lat, lon, w, p, dt_str]
                    if pt.get("forecast"):
                        forecast_pts.append(entry)
                    else:
                        pts.append(entry)

                latest_pt = pts[-1] if pts else (forecast_pts[0] if forecast_pts else None)
                is_wp = (
                    basin.upper() in ("WP", "WNP")
                    or (latest_pt and 0 <= latest_pt[0] <= 35 and 95 <= latest_pt[1] <= 180)
                )

                active_storms.append({
                    "id": sid,
                    "source": "Zoom Earth",
                    "name": detail.get("name") or sid,
                    "title": detail.get("title") or detail.get("name") or sid,
                    "description": detail.get("description") or detail.get("type") or "Tropical System",
                    "basin": basin or ("WP" if is_wp else "GLOBAL"),
                    "isWP": bool(is_wp),
                    "agencies": detail.get("agencies") or "",
                    "maxWindKt": max_wind,
                    "minPres": min_pres,
                    "latest": latest_pt,
                    "pts": pts,
                    "forecastPts": forecast_pts,
                    "url": f"https://zoom.earth/storms/{sid}/",
                })
            except Exception:
                continue

        return {
            "source": "Zoom Earth",
            "url": "https://zoom.earth/storms/",
            "ok": True,
            "elapsedMs": round((time.time() - t0) * 1000),
            "activeCount": len(active_storms),
            "wpActiveCount": sum(1 for s in active_storms if s["isWP"]),
            "storms": active_storms,
        }
    except Exception as e:
        return {
            "source": "Zoom Earth",
            "url": "https://zoom.earth/storms/",
            "ok": False,
            "error": str(e),
            "activeCount": 0,
            "wpActiveCount": 0,
            "storms": [],
        }


# ----------------------------------------------------------------------------
# 3. NCHMF Vietnam (nchmf.gov.vn/kttv/)
# ----------------------------------------------------------------------------
def fetch_nchmf():
    url = "https://www.nchmf.gov.vn/kttv/"
    t0 = time.time()
    try:
        page = http_get(url, timeout=16)
        bulletins = []
        seen_titles = set()
        keywords_high = ("bão", "áp thấp nhiệt đới", "atnđ", "vùng áp thấp", "siêu bão")
        keywords_med = ("gió mạnh", "sóng lớn", "biển đông", "cảnh báo", "thời tiết nguy hiểm", "lũ", "triều cường", "dự báo")

        for href, inner in re.findall(r'<a[^>]+href=["\']([^"\']+)["\'][^>]*>(.*?)</a>', page, re.S | re.I):
            title = re.sub(r"<[^>]+>", " ", inner)
            title = re.sub(r"\s+", " ", html_lib.unescape(title)).strip()
            if len(title) < 16 or href.startswith("#") or href.lower().startswith("javascript:"):
                continue
            low = title.lower()
            is_storm = any(k in low for k in keywords_high)
            is_warn = is_storm or any(k in low for k in keywords_med)
            if not is_warn:
                continue
            if title in seen_titles:
                continue
            seen_titles.add(title)

            full_url = href
            if full_url.startswith("/"):
                full_url = "https://www.nchmf.gov.vn" + full_url
            elif not full_url.startswith("http"):
                full_url = "https://www.nchmf.gov.vn/kttv/" + full_url.lstrip("/")

            # Extract date inside parentheses if present
            m_dt = re.search(r"\((\d{1,2}/\d{1,2}/\d{4}[^)]*)\)", title)
            pub_time = m_dt.group(1).strip() if m_dt else ""
            clean_title = re.sub(r"\(\d{1,2}/\d{1,2}/\d{4}[^)]*\)", "", title).strip()

            bulletins.append({
                "title": clean_title,
                "time": pub_time,
                "isStorm": is_storm,
                "url": full_url,
            })

        # Prioritize storm bulletins first
        bulletins.sort(key=lambda b: (not b["isStorm"],))
        bulletins = bulletins[:16]
        return {
            "source": "NCHMF Việt Nam",
            "url": url,
            "ok": True,
            "elapsedMs": round((time.time() - t0) * 1000),
            "stormAlertCount": sum(1 for b in bulletins if b["isStorm"]),
            "count": len(bulletins),
            "bulletins": bulletins,
        }
    except Exception as e:
        return {
            "source": "NCHMF Việt Nam",
            "url": url,
            "ok": False,
            "error": str(e),
            "stormAlertCount": 0,
            "count": 0,
            "bulletins": [],
        }


# ----------------------------------------------------------------------------
# 4. JMA RSMC Tokyo (jma.go.jp/bosai/typhoon/)
# ----------------------------------------------------------------------------
def fetch_jma():
    url = "https://www.jma.go.jp/bosai/typhoon/data/targetTc.json"
    t0 = time.time()
    try:
        targets = json.loads(http_get(url, timeout=12))
        storms = []
        if isinstance(targets, list):
            for tc in targets:
                tc_id = tc.get("tcId") if isinstance(tc, dict) else str(tc)
                if not tc_id:
                    continue
                try:
                    fc = json.loads(http_get(f"https://www.jma.go.jp/bosai/typhoon/data/{tc_id}/forecast.json", timeout=10))
                    storms.append({
                        "id": tc_id,
                        "name": tc.get("name", tc_id) if isinstance(tc, dict) else tc_id,
                        "raw": fc if isinstance(fc, dict) else {"entries": len(fc) if isinstance(fc, list) else 0},
                        "url": "https://www.jma.go.jp/bosai/map.html#contents=typhoon",
                    })
                except Exception:
                    storms.append({"id": tc_id, "name": tc_id, "url": "https://www.jma.go.jp/bosai/map.html#contents=typhoon"})
        return {
            "source": "JMA RSMC Tokyo",
            "url": "https://www.jma.go.jp/bosai/map.html#contents=typhoon",
            "ok": True,
            "elapsedMs": round((time.time() - t0) * 1000),
            "activeCount": len(storms),
            "storms": storms,
        }
    except Exception as e:
        return {
            "source": "JMA RSMC Tokyo",
            "url": "https://www.jma.go.jp/bosai/map.html#contents=typhoon",
            "ok": False,
            "error": str(e),
            "activeCount": 0,
            "storms": [],
        }


# ----------------------------------------------------------------------------
# 5. JTWC RSS (metoc.navy.mil/jtwc/rss/jtwc.rss)
# ----------------------------------------------------------------------------
def fetch_jtwc():
    url = "https://www.metoc.navy.mil/jtwc/rss/jtwc.rss"
    t0 = time.time()
    try:
        xml_text = http_get(url, timeout=14)
        root = ET.fromstring(xml_text)
        items = []
        for item in root.findall(".//item")[:10]:
            title = (item.findtext("title") or "").strip()
            link = (item.findtext("link") or "").strip()
            desc_raw = (item.findtext("description") or "").strip()
            desc = re.sub(r"\s+", " ", html_lib.unescape(re.sub(r"<[^>]+>", " ", desc_raw))).strip()
            pub = (item.findtext("pubDate") or "").strip()
            items.append({
                "title": title,
                "summary": desc[:260],
                "pubDate": pub,
                "url": link or "https://www.metoc.navy.mil/jtwc/jtwc.html",
            })
        return {
            "source": "JTWC (US Navy)",
            "url": "https://www.metoc.navy.mil/jtwc/jtwc.html",
            "ok": True,
            "elapsedMs": round((time.time() - t0) * 1000),
            "count": len(items),
            "items": items,
        }
    except Exception as e:
        return {
            "source": "JTWC (US Navy)",
            "url": "https://www.metoc.navy.mil/jtwc/jtwc.html",
            "ok": False,
            "error": str(e),
            "count": 0,
            "items": [],
        }


# ----------------------------------------------------------------------------
# 6. GDACS Global Tropical Cyclones (UN / EC)
# ----------------------------------------------------------------------------
def fetch_gdacs():
    url = "https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?eventlist=TC"
    t0 = time.time()
    try:
        data = json.loads(http_get(url, timeout=14))
        events = []
        for feat in (data.get("features") or [])[:15]:
            props = feat.get("properties") or {}
            coords = (feat.get("geometry") or {}).get("coordinates") or [None, None]
            lon, lat = coords[0], coords[1]
            is_wp = lat is not None and lon is not None and 0 <= lat <= 38 and 95 <= lon <= 170
            events.append({
                "id": str(props.get("eventid") or ""),
                "name": props.get("name") or props.get("eventname") or "TC",
                "alertLevel": props.get("alertlevel") or "Green",
                "country": props.get("country") or "",
                "fromDate": (props.get("fromdate") or "")[:10],
                "toDate": (props.get("todate") or "")[:10],
                "lat": round(lat, 2) if isinstance(lat, (int, float)) else None,
                "lon": round(lon, 2) if isinstance(lon, (int, float)) else None,
                "isWP": is_wp,
                "url": (props.get("url") or {}).get("report") or "https://www.gdacs.org/",
            })
        return {
            "source": "GDACS (UN/EC)",
            "url": "https://www.gdacs.org/",
            "ok": True,
            "elapsedMs": round((time.time() - t0) * 1000),
            "count": len(events),
            "wpCount": sum(1 for e in events if e["isWP"]),
            "events": events,
        }
    except Exception as e:
        return {
            "source": "GDACS (UN/EC)",
            "url": "https://www.gdacs.org/",
            "ok": False,
            "error": str(e),
            "count": 0,
            "wpCount": 0,
            "events": [],
        }


# ----------------------------------------------------------------------------
# 7. Incremental NOAA IBTrACS 3-Year Historical Sync
# ----------------------------------------------------------------------------
def sync_ibtracs_last3years():
    """Download 12MB ibtracs.last3years CSV and merge new/updated VN storms into vietnam_typhoons.json/.js."""
    t0 = time.time()
    try:
        import process_ibtracs as pib

        json_path = os.path.join(DATA_DIR, "vietnam_typhoons.json")
        js_path = os.path.join(DATA_DIR, "vietnam_typhoons.js")

        existing_storms = {}
        if os.path.exists(json_path):
            with open(json_path, "r", encoding="utf-8") as f:
                old_data = json.load(f)
            for s in old_data.get("storms", []):
                existing_storms[s["id"]] = s

        with tempfile.TemporaryDirectory() as tmpdir:
            csv_tmp = os.path.join(tmpdir, "ibtracs.last3years.csv")
            req = urllib.request.Request(IBTRACS_LAST3Y_URL, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=60, context=SSL_CTX) as resp, open(csv_tmp, "wb") as out:
                while True:
                    chunk = resp.read(262144)
                    if not chunk:
                        break
                    out.write(chunk)

            out_tmp = os.path.join(tmpdir, "out")
            pib.process(csv_tmp, out_tmp)
            with open(os.path.join(out_tmp, "vietnam_typhoons.json"), "r", encoding="utf-8") as f:
                recent_data = json.load(f)

        added = 0
        updated = 0
        for s in recent_data.get("storms", []):
            if s["id"] not in existing_storms:
                added += 1
            else:
                if len(s.get("pts", [])) != len(existing_storms[s["id"]].get("pts", [])) or s.get("vnW") != existing_storms[s["id"]].get("vnW"):
                    updated += 1
            existing_storms[s["id"]] = s

        merged = list(existing_storms.values())
        merged.sort(key=lambda s: (s["year"], s["closestDate"], s["id"]), reverse=True)

        impact_counts = {}
        region_counts = {}
        years = []
        for s in merged:
            years.append(s["year"])
            impact_counts[s["impact"]] = impact_counts.get(s["impact"], 0) + 1
            region_counts[s["region"]] = region_counts.get(s["region"], 0) + 1

        payload = {
            "meta": {
                "source": "NOAA NCEI IBTrACS v04r01 (Auto-Synced Incremental WP)",
                "generatedAt": now_utc_str(),
                "totalStorms": len(merged),
                "minYear": min(years) if years else 1884,
                "maxYear": max(years) if years else 2026,
                "impactCounts": impact_counts,
                "regionCounts": region_counts,
            },
            "storms": merged,
        }

        with open(json_path, "w", encoding="utf-8") as jf:
            json.dump(payload, jf, ensure_ascii=False, separators=(",", ":"))
        with open(js_path, "w", encoding="utf-8") as jsf:
            jsf.write("window.VN_TYPHOON_DATA = ")
            json.dump(payload, jsf, ensure_ascii=False, separators=(",", ":"))
            jsf.write(";\n")

        return {
            "source": "NOAA IBTrACS (3-Year Sync)",
            "url": IBTRACS_LAST3Y_URL,
            "ok": True,
            "elapsedMs": round((time.time() - t0) * 1000),
            "totalStorms": len(merged),
            "added": added,
            "updated": updated,
            "syncedAt": now_vn_str(),
        }
    except Exception as e:
        return {
            "source": "NOAA IBTrACS (3-Year Sync)",
            "url": IBTRACS_LAST3Y_URL,
            "ok": False,
            "error": str(e),
        }


# ----------------------------------------------------------------------------
# Master Aggregator
# ----------------------------------------------------------------------------
def run_update(sync_ibtracs=False):
    os.makedirs(DATA_DIR, exist_ok=True)
    t_start = time.time()

    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        fut_dt = ex.submit(fetch_digital_typhoon)
        fut_ze = ex.submit(fetch_zoom_earth)
        fut_nchmf = ex.submit(fetch_nchmf)
        fut_jma = ex.submit(fetch_jma)
        fut_jtwc = ex.submit(fetch_jtwc)
        fut_gdacs = ex.submit(fetch_gdacs)

        dt_res = fut_dt.result()
        ze_res = fut_ze.result()
        nchmf_res = fut_nchmf.result()
        jma_res = fut_jma.result()
        jtwc_res = fut_jtwc.result()
        gdacs_res = fut_gdacs.result()

    # Preserve last IBTrACS sync info if we didn't run it this cycle
    live_json_path = os.path.join(DATA_DIR, "live_feed.json")
    prev_ibtracs = None
    if os.path.exists(live_json_path):
        try:
            with open(live_json_path, "r", encoding="utf-8") as f:
                prev_ibtracs = json.load(f).get("ibtracsSync")
        except Exception:
            prev_ibtracs = None

    ibtracs_res = sync_ibtracs_last3years() if sync_ibtracs else (
        prev_ibtracs or {
            "source": "NOAA IBTrACS (3-Year Sync)",
            "ok": True,
            "syncedAt": "Đã nạp sẵn bộ đầy đủ 1884–2026",
            "added": 0,
            "updated": 0,
        }
    )

    windy_info = {
        "source": "Windy (ECMWF / GFS Live)",
        "url": "https://www.windy.com/-Hurricane-tracker/hurricanes?16.2,108.5,6",
        "embedUrl": "https://embed.windy.com/embed.html?type=map&location=coordinates&metricWind=m%2Fs&metricTemp=%C2%B0C&zoom=5&overlay=wind&product=ecmwf&level=surface&lat=16.2&lon=108.5",
        "ok": True,
    }

    # Count active WP storms across Zoom Earth & JMA
    active_wp_storms = [s for s in ze_res.get("storms", []) if s.get("isWP")]
    all_active_storms = ze_res.get("storms", [])

    sources_summary = [
        {"key": "digitalTyphoon", "name": "Digital Typhoon (NII Nhật Bản)", "url": dt_res["url"], "ok": dt_res["ok"], "detail": f"Mùa {dt_res.get('season')}: {dt_res.get('count', 0)} cơn bão WNP" if dt_res["ok"] else dt_res.get("error", "Lỗi")},
        {"key": "zoomEarth", "name": "Zoom Earth (Live Tracks)", "url": ze_res["url"], "ok": ze_res["ok"], "detail": f"{ze_res.get('wpActiveCount', 0)} bão WNP / {ze_res.get('activeCount', 0)} toàn cầu đang hoạt động" if ze_res["ok"] else ze_res.get("error", "Lỗi")},
        {"key": "windy", "name": "Windy (Bản đồ gió & bão trực tiếp)", "url": windy_info["url"], "ok": True, "detail": "Tích hợp bản đồ gió ECMWF/GFS m/s trực tiếp"},
        {"key": "nchmf", "name": "NCHMF (KTTV Quốc gia VN)", "url": nchmf_res["url"], "ok": nchmf_res["ok"], "detail": f"{nchmf_res.get('count', 0)} bản tin cảnh báo ({nchmf_res.get('stormAlertCount', 0)} tin bão/ATNĐ)" if nchmf_res["ok"] else nchmf_res.get("error", "Lỗi")},
        {"key": "jma", "name": "JMA RSMC Tokyo", "url": jma_res["url"], "ok": jma_res["ok"], "detail": f"{jma_res.get('activeCount', 0)} cơn bão WNP đang theo dõi" if jma_res["ok"] else jma_res.get("error", "Lỗi")},
        {"key": "jtwc", "name": "JTWC (Hải quân Hoa Kỳ)", "url": jtwc_res["url"], "ok": jtwc_res["ok"], "detail": f"{jtwc_res.get('count', 0)} bản tin khuyến cáo hiện hành" if jtwc_res["ok"] else jtwc_res.get("error", "Lỗi")},
        {"key": "gdacs", "name": "GDACS (Liên Hợp Quốc / EU)", "url": gdacs_res["url"], "ok": gdacs_res["ok"], "detail": f"{gdacs_res.get('count', 0)} cảnh báo bão toàn cầu ({gdacs_res.get('wpCount', 0)} khu vực WNP)" if gdacs_res["ok"] else gdacs_res.get("error", "Lỗi")},
        {"key": "ibtracs", "name": "NOAA NCEI IBTrACS v04r01", "url": IBTRACS_LAST3Y_URL, "ok": ibtracs_res.get("ok", True), "detail": f"Cập nhật: {ibtracs_res.get('syncedAt', 'Sẵn sàng')} (+{ibtracs_res.get('added', 0)} mới, {ibtracs_res.get('updated', 0)} cập nhật)" if ibtracs_res.get("ok", True) else ibtracs_res.get("error", "Lỗi")},
    ]

    result = {
        "updatedAtUtc": now_utc_str(),
        "updatedAtVn": now_vn_str(),
        "elapsedMs": round((time.time() - t_start) * 1000),
        "sourcesOk": sum(1 for s in sources_summary if s["ok"]),
        "sourcesTotal": len(sources_summary),
        "wpActiveCount": len(active_wp_storms) + jma_res.get("activeCount", 0),
        "globalActiveCount": len(all_active_storms),
        "sources": sources_summary,
        "activeStorms": all_active_storms,
        "digitalTyphoon": dt_res,
        "nchmf": nchmf_res,
        "jma": jma_res,
        "jtwc": jtwc_res,
        "gdacs": gdacs_res,
        "windy": windy_info,
        "ibtracsSync": ibtracs_res,
    }

    live_js_path = os.path.join(DATA_DIR, "live_feed.js")
    with open(live_json_path, "w", encoding="utf-8") as jf:
        json.dump(result, jf, ensure_ascii=False, separators=(",", ":"))
    with open(live_js_path, "w", encoding="utf-8") as jsf:
        jsf.write("window.VN_LIVE_FEED = ")
        json.dump(result, jsf, ensure_ascii=False, separators=(",", ":"))
        jsf.write(";\n")

    print(
        f"[AutoUpdate] Done in {result['elapsedMs']} ms | "
        f"{result['sourcesOk']}/{result['sourcesTotal']} sources OK | "
        f"Active WP: {result['wpActiveCount']}, Global: {result['globalActiveCount']} | "
        f"DT {dt_res.get('season')}: {dt_res.get('count')} storms | "
        f"NCHMF: {nchmf_res.get('count')} bulletins"
    )
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Auto-update Vietnam Typhoon live & historical feeds")
    parser.add_argument("--sync-ibtracs", action="store_true", help="Also download & merge NOAA IBTrACS 3-year CSV")
    parser.add_argument("--daemon", action="store_true", help="Run continuously on a schedule")
    parser.add_argument("--interval", type=int, default=1800, help="Update interval in seconds (default 1800 = 30 min)")
    args = parser.parse_args()

    if args.daemon:
        print(f"Starting Auto-Update Daemon (every {args.interval}s)...")
        cycle = 0
        while True:
            try:
                # Sync IBTrACS incremental once every 24 cycles (~12h) or on first run if requested
                do_ib = args.sync_ibtracs and (cycle % 24 == 0)
                run_update(sync_ibtracs=do_ib)
            except Exception as exc:
                print(f"[AutoUpdate] Error: {exc}")
            cycle += 1
            time.sleep(max(60, args.interval))
    else:
        run_update(sync_ibtracs=args.sync_ibtracs)
