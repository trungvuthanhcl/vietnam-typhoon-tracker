#!/usr/bin/env python3
"""
Process NOAA IBTrACS Western North Pacific (WP) best-track CSV
and extract all historical tropical cyclones affecting Vietnam (1884 - present).

Outputs:
  - data/vietnam_typhoons.json  (clean JSON for APIs / GIS / inspection)
  - data/vietnam_typhoons.js    (window.VN_TYPHOON_DATA = ... for zero-CORS file:// usage)
"""

import csv
import json
import math
import os
import sys
from collections import defaultdict
from datetime import datetime, timezone

# Detailed Vietnam mainland polygon (lon, lat) in clockwise order
VN_MAINLAND_POLY = [
    (108.05, 21.55),  # Mong Cai
    (107.10, 20.95),  # Ha Long
    (106.75, 20.68),  # Hai Phong / Do Son
    (106.55, 20.25),  # Thai Binh / Nam Dinh
    (105.95, 19.75),  # Thanh Hoa
    (105.75, 18.80),  # Nghe An (Cua Lo)
    (106.45, 18.00),  # Ha Tinh (Ky Anh)
    (106.65, 17.48),  # Quang Binh (Dong Hoi)
    (107.30, 16.95),  # Quang Tri
    (107.95, 16.30),  # Hue (Thuan An / Lang Co)
    (108.28, 16.05),  # Da Nang
    (108.65, 15.55),  # Quang Nam
    (108.95, 15.10),  # Quang Ngai
    (109.25, 13.78),  # Binh Dinh (Quy Nhon)
    (109.40, 12.90),  # Phu Yen (Mui Dien)
    (109.25, 12.25),  # Khanh Hoa (Nha Trang)
    (109.20, 11.55),  # Ninh Thuan (Phan Rang)
    (108.15, 10.90),  # Binh Thuan (Phan Thiet)
    (107.10, 10.35),  # Vung Tau
    (106.75, 10.10),  # Can Gio / Tien Giang
    (106.45, 9.60),   # Tra Vinh / Soc Trang
    (105.75, 9.15),   # Bac Lieu
    (104.90, 8.56),   # Ca Mau Cape
    (104.78, 9.10),   # Ca Mau West
    (105.05, 9.95),   # Rach Gia
    (104.45, 10.38),  # Ha Tien
    (105.10, 10.95),  # An Giang border
    (106.00, 11.45),  # Tay Ninh border
    (107.55, 12.40),  # Dak Nong / Dak Lak border
    (107.55, 14.50),  # Kon Tum border
    (107.30, 16.10),  # Hue / Quang Tri Lao border
    (105.90, 17.50),  # Quang Binh Lao border
    (104.20, 19.30),  # Nghe An Lao border
    (103.50, 20.80),  # Son La border
    (102.15, 22.40),  # Dien Bien / Lai Chau (A Pa Chai)
    (103.80, 22.80),  # Lao Cai
    (105.35, 23.38),  # Ha Giang (Lung Cu)
    (106.70, 22.85),  # Cao Bang
    (107.15, 21.85),  # Lang Son
]

# Reference cities/provinces for closest-point attribution
VN_PROVINCES = [
    ("Quảng Ninh", "Bắc Bộ", 21.12, 107.30),
    ("Hải Phòng", "Bắc Bộ", 20.84, 106.68),
    ("Thái Bình", "Bắc Bộ", 20.45, 106.34),
    ("Nam Định", "Bắc Bộ", 20.25, 106.25),
    ("Hà Nội", "Bắc Bộ", 21.03, 105.85),
    ("Lạng Sơn", "Bắc Bộ", 21.85, 106.76),
    ("Thanh Hóa", "Bắc Trung Bộ", 19.81, 105.78),
    ("Nghệ An", "Bắc Trung Bộ", 18.68, 105.68),
    ("Hà Tĩnh", "Bắc Trung Bộ", 18.34, 105.90),
    ("Quảng Bình", "Bắc Trung Bộ", 17.47, 106.62),
    ("Quảng Trị", "Bắc Trung Bộ", 16.82, 107.10),
    ("Thừa Thiên Huế", "Bắc Trung Bộ", 16.46, 107.59),
    ("Đà Nẵng", "Trung Trung Bộ", 16.05, 108.22),
    ("Quảng Nam", "Trung Trung Bộ", 15.57, 108.48),
    ("Quảng Ngãi", "Trung Trung Bộ", 15.12, 108.80),
    ("Bình Định", "Trung Trung Bộ", 13.78, 109.22),
    ("Phú Yên", "Trung Trung Bộ", 13.09, 109.31),
    ("Khánh Hòa", "Nam Trung Bộ", 12.24, 109.19),
    ("Ninh Thuận", "Nam Trung Bộ", 11.56, 108.99),
    ("Bình Thuận", "Nam Trung Bộ", 10.93, 108.10),
    ("Bà Rịa - Vũng Tàu", "Nam Bộ", 10.35, 107.08),
    ("TP. Hồ Chí Minh", "Nam Bộ", 10.78, 106.70),
    ("Bến Tre", "Nam Bộ", 10.24, 106.38),
    ("Trà Vinh", "Nam Bộ", 9.93, 106.34),
    ("Sóc Trăng", "Nam Bộ", 9.60, 105.97),
    ("Bạc Liêu", "Nam Bộ", 9.29, 105.72),
    ("Cà Mau", "Nam Bộ", 9.18, 105.15),
    ("Kiên Giang", "Nam Bộ", 10.01, 105.08),
]

# Notable historical Vietnam typhoons for quick highlighting: (UPPER_NAME, YEAR) -> note
FAMOUS_STORMS = {
    ("KALMAEGI", 2025): "Bão Kalmaegi (2025) - Bão mạnh cấp 14–15 đổ bộ Bình Định / Nam Trung Bộ",
    ("KAJIKI", 2025): "Bão Kajiki (2025) - Bão mạnh đổ bộ khu vực Hà Tĩnh - Bắc Trung Bộ",
    ("YAGI", 2024): "Siêu bão số 3 Yagi (2024) - Mạnh nhất 30 năm trên Biển Đông, đổ bộ Quảng Ninh - Hải Phòng",
    ("NORU", 2022): "Bão số 4 Noru (2022) - Đổ bộ trực tiếp Đà Nẵng - Quảng Nam",
    ("MOLAVE", 2020): "Bão số 9 Molave (2020) - Một trong những cơn bão mạnh nhất đổ bộ Quảng Ngãi trong 20 năm",
    ("VAMCO", 2020): "Bão số 13 Vamco (2020) - Đổ bộ Hà Tĩnh - Quảng Bình",
    ("DAMREY", 2017): "Bão số 12 Damrey (2017) - Đổ bộ Phú Yên - Khánh Hòa gây thiệt hại đặc biệt lớn",
    ("DOKSURI", 2017): "Bão số 10 Doksuri (2017) - Đổ bộ Hà Tĩnh - Quảng Bình",
    ("HAIYAN", 2013): "Siêu bão Hải Yến / số 14 (2013) - Quét qua Biển Đông, đổ bộ Quảng Ninh - Hải Phòng",
    ("SON-TINH", 2012): "Bão số 8 Sơn Tinh (2012) - Đổ bộ Thái Bình - Nam Định",
    ("KETSANA", 2009): "Bão số 9 Ketsana (2009) - Đổ bộ Quảng Nam - Quảng Ngãi, gây lũ lịch sử Miền Trung",
    ("DURIAN", 2006): "Bão số 9 Durian (2006) - Tàn phá Bà Rịa - Vũng Tàu và Nam Bộ",
    ("XANGSANE", 2006): "Bão số 6 Xangsane (2006) - Đổ bộ trực tiếp TP. Đà Nẵng",
    ("DAMREY", 2005): "Bão số 7 Damrey (2005) - Gây vỡ đê biển Thanh Hóa - Nam Định - Hải Phòng",
    ("LINDA", 1997): "Bão số 5 Linda (1997) - Cơn bão lịch sử tàn phá Cà Mau - Kiên Giang (Nam Bộ)",
    ("WAYNE", 1986): "Bão Wayne (1986) - Quỹ đạo dị thường nhất lịch sử, đổ bộ Thái Bình - Nam Định",
    ("CECIL", 1985): "Bão Cecil (1985) - Đổ bộ Bình Trị Thiên (Quảng Trị - Thừa Thiên Huế)",
}


def haversine_km(lat1, lon1, lat2, lon2):
    r = 6371.0
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2.0) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2.0) ** 2
    return 2.0 * r * math.asin(min(1.0, math.sqrt(a)))


def point_in_polygon(lon, lat, poly):
    inside = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if ((yi > lat) != (yj > lat)) and (
            lon < (xj - xi) * (lat - yi) / (yj - yi + 1e-12) + xi
        ):
            inside = not inside
        j = i
    return inside


def point_to_segment_dist_km(lat, lon, lat1, lon1, lat2, lon2):
    # Local equirectangular projection around point (accurate for < 500 km)
    cos_lat = math.cos(math.radians(lat))
    px = lon * cos_lat
    py = lat
    x1 = lon1 * cos_lat
    y1 = lat1
    x2 = lon2 * cos_lat
    y2 = lat2
    dx = x2 - x1
    dy = y2 - y1
    if dx == 0.0 and dy == 0.0:
        return haversine_km(lat, lon, lat1, lon1)
    t = max(0.0, min(1.0, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)))
    clat = lat1 + t * (lat2 - lat1)
    clon = lon1 + t * (lon2 - lon1)
    return haversine_km(lat, lon, clat, clon)


def dist_to_vietnam_km(lat, lon):
    # Quick bounding-box prefilter (Vietnam is 8.4..23.5N, 102.0..109.6E)
    if lat < 4.0 or lat > 27.5 or lon < 98.0 or lon > 114.5:
        return 9999.0
    if point_in_polygon(lon, lat, VN_MAINLAND_POLY):
        return 0.0
    best = 9999.0
    n = len(VN_MAINLAND_POLY)
    for i in range(n):
        lon1, lat1 = VN_MAINLAND_POLY[i]
        lon2, lat2 = VN_MAINLAND_POLY[(i + 1) % n]
        d = point_to_segment_dist_km(lat, lon, lat1, lon1, lat2, lon2)
        if d < best:
            best = d
    return best


def closest_province(lat, lon):
    best_d = 99999.0
    best_p = VN_PROVINCES[0]
    for p in VN_PROVINCES:
        d = haversine_km(lat, lon, p[2], p[3])
        if d < best_d:
            best_d = d
            best_p = p
    return best_p[0], best_p[1], round(best_d, 1)


def parse_float(val):
    if not val:
        return None
    s = val.strip()
    if not s or s in (" ", "-999", "-9999"):
        return None
    try:
        return float(s)
    except ValueError:
        return None


def mean_radius_km(vals):
    valid = [v for v in vals if v is not None and v > 0]
    if not valid:
        return None
    # IBTrACS wind radii are in nautical miles -> km
    return round(sum(valid) / len(valid) * 1.852)


def classify_sshs(wind_kt):
    """Saffir-Simpson category from 1-min sustained wind (kt)."""
    if wind_kt is None:
        return -2  # Unknown
    if wind_kt < 34:
        return -1  # TD
    if wind_kt < 64:
        return 0   # TS
    if wind_kt < 83:
        return 1   # Cat 1
    if wind_kt < 96:
        return 2   # Cat 2
    if wind_kt < 113:
        return 3   # Cat 3
    if wind_kt < 137:
        return 4   # Cat 4
    return 5       # Cat 5


def wind_kt_to_vn_level(wind_kt_1min):
    """Convert 1-min sustained kt -> approximate 10-min/VN Beaufort level (Cap)."""
    if wind_kt_1min is None:
        return None
    # WMO 10-min sustained ~ 0.88 * 1-min sustained
    kmh = wind_kt_1min * 1.852 * 0.88
    thresholds = [
        (39, 5), (50, 6), (62, 7), (75, 8), (89, 9),
        (103, 10), (118, 11), (134, 12), (150, 13),
        (167, 14), (184, 15), (202, 16), (221, 17),
    ]
    for limit, lvl in thresholds:
        if kmh < limit:
            return lvl
    return 18  # > Cap 17


def process(csv_path, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    storms_raw = defaultdict(list)

    print(f"Reading {csv_path} ...")
    with open(csv_path, "r", encoding="utf-8", errors="replace") as f:
        reader = csv.DictReader(f)
        # Skip units row
        next(reader, None)

        for row in reader:
            sid = row.get("SID", "").strip()
            if not sid:
                continue
            lat = parse_float(row.get("LAT"))
            lon = parse_float(row.get("LON"))
            if lat is None or lon is None:
                continue
            # Normalize longitude to [-180, 180] (keep WP ~90..180, handle dateline wrap)
            if lon > 180.0:
                lon = lon - 360.0

            # Best available 1-min sustained wind (kt)
            usa_w = parse_float(row.get("USA_WIND"))
            tokyo_w = parse_float(row.get("TOKYO_WIND"))
            wmo_w = parse_float(row.get("WMO_WIND"))
            hko_w = parse_float(row.get("HKO_WIND"))
            cma_w = parse_float(row.get("CMA_WIND"))

            w_kt = None
            if usa_w is not None and usa_w > 0:
                w_kt = round(usa_w)
            elif tokyo_w is not None and tokyo_w > 0:
                w_kt = round(tokyo_w / 0.88)
            elif wmo_w is not None and wmo_w > 0:
                w_kt = round(wmo_w / 0.88)
            elif hko_w is not None and hko_w > 0:
                w_kt = round(hko_w / 0.88)
            elif cma_w is not None and cma_w > 0:
                w_kt = round(cma_w / 0.93)

            # Best available minimum central pressure (hPa)
            pres = None
            for col in ("USA_PRES", "WMO_PRES", "TOKYO_PRES", "CMA_PRES", "HKO_PRES"):
                pv = parse_float(row.get(col))
                if pv is not None and 800 <= pv <= 1030:
                    pres = round(pv)
                    break

            r34 = mean_radius_km([
                parse_float(row.get("USA_R34_NE")),
                parse_float(row.get("USA_R34_SE")),
                parse_float(row.get("USA_R34_SW")),
                parse_float(row.get("USA_R34_NW")),
            ])
            r64 = mean_radius_km([
                parse_float(row.get("USA_R64_NE")),
                parse_float(row.get("USA_R64_SE")),
                parse_float(row.get("USA_R64_SW")),
                parse_float(row.get("USA_R64_NW")),
            ])

            iso = row.get("ISO_TIME", "").strip()
            name = row.get("NAME", "").strip()
            season_str = row.get("SEASON", "").strip()
            nature = row.get("NATURE", "").strip()

            storms_raw[sid].append({
                "iso": iso,
                "season": int(season_str) if season_str.isdigit() else int(iso[:4]),
                "name": name,
                "nature": nature,
                "lat": round(lat, 2),
                "lon": round(lon, 2),
                "w": w_kt,
                "p": pres,
                "r34": r34,
                "r64": r64,
            })

    print(f"Total WP storms scanned: {len(storms_raw)}")

    vn_storms = []
    stats_impact = defaultdict(int)
    stats_region = defaultdict(int)

    for sid, pts in storms_raw.items():
        if len(pts) < 2:
            continue

        # Sort chronologically
        pts.sort(key=lambda x: x["iso"])

        # Compute min distance to Vietnam across all points AND midpoints between consecutive points
        min_dist = 9999.0
        closest_pt = None
        vn_peak_w = None
        vn_min_p = None
        landfall = False

        for idx, pt in enumerate(pts):
            d = dist_to_vietnam_km(pt["lat"], pt["lon"])
            if d == 0.0:
                landfall = True
            if d < min_dist:
                min_dist = d
                closest_pt = pt

            # Check segment interpolation (4 sub-steps) so fast landfalls aren't missed
            if idx + 1 < len(pts):
                nxt = pts[idx + 1]
                # Only interpolate if near Vietnam bounding box and points aren't huge jumps
                if (
                    min(pt["lat"], nxt["lat"]) <= 26.0
                    and max(pt["lat"], nxt["lat"]) >= 5.0
                    and min(pt["lon"], nxt["lon"]) <= 114.0
                    and max(pt["lon"], nxt["lon"]) >= 99.0
                ):
                    for frac in (0.25, 0.5, 0.75):
                        ilat = pt["lat"] + frac * (nxt["lat"] - pt["lat"])
                        ilon = pt["lon"] + frac * (nxt["lon"] - pt["lon"])
                        idist = dist_to_vietnam_km(ilat, ilon)
                        if idist == 0.0:
                            landfall = True
                        if idist < min_dist:
                            min_dist = idist
                            closest_pt = {
                                "iso": pt["iso"],
                                "lat": round(ilat, 2),
                                "lon": round(ilon, 2),
                                "w": pt["w"] if pt["w"] is not None else nxt["w"],
                                "p": pt["p"] if pt["p"] is not None else nxt["p"],
                            }

            if d <= 300.0:
                if pt["w"] is not None:
                    vn_peak_w = pt["w"] if vn_peak_w is None else max(vn_peak_w, pt["w"])
                if pt["p"] is not None:
                    vn_min_p = pt["p"] if vn_min_p is None else min(vn_min_p, pt["p"])

        if min_dist > 300.0:
            continue

        # Classify impact level
        if landfall or min_dist <= 25.0:
            impact = "landfall"
        elif min_dist <= 150.0:
            impact = "near"
        else:
            impact = "outer"

        # Lifetime max wind and min pressure
        max_w = None
        min_p = None
        for pt in pts:
            if pt["w"] is not None:
                max_w = pt["w"] if max_w is None else max(max_w, pt["w"])
            if pt["p"] is not None:
                min_p = pt["p"] if min_p is None else min(min_p, pt["p"])

        if vn_peak_w is None:
            vn_peak_w = closest_pt["w"] if closest_pt else max_w

        # Clean storm name
        raw_name = ""
        for pt in pts:
            if pt["name"] and pt["name"].upper() not in ("NOT_NAMED", "UNNAMED"):
                raw_name = pt["name"].strip()
                break
        if not raw_name:
            raw_name = "UNNAMED"
        else:
            raw_name = raw_name.title()

        season = pts[0]["season"]
        # Month when storm was closest to Vietnam (more meaningful for VN seasonality!)
        closest_iso = closest_pt["iso"] if closest_pt else pts[0]["iso"]
        month = int(closest_iso[5:7]) if len(closest_iso) >= 7 else int(pts[0]["iso"][5:7])

        prov_name, region_name, prov_dist = closest_province(closest_pt["lat"], closest_pt["lon"])

        # Downsample track smartly:
        # Keep 6-hourly (00, 06, 12, 18 UTC), plus 3-hourly when within 400km of Vietnam, plus first/last/peak
        compact_pts = []
        last_kept_idx = -1
        for i, pt in enumerate(pts):
            hh = pt["iso"][11:13] if len(pt["iso"]) >= 13 else "00"
            near_vn = (6.0 <= pt["lat"] <= 25.0 and 100.0 <= pt["lon"] <= 114.0)
            is_6h = hh in ("00", "06", "12", "18")
            is_edge = (i == 0 or i == len(pts) - 1)
            is_peak = (max_w is not None and pt["w"] == max_w and last_kept_idx != i)
            if is_edge or is_6h or near_vn or is_peak:
                # Compact format: [lat, lon, wind_kt, pres_hpa, "YYYY-MM-DD HH", r34_km, r64_km]
                t_short = pt["iso"][:13]  # "2024-09-07 06"
                item = [pt["lat"], pt["lon"], pt["w"], pt["p"], t_short]
                if pt["r34"] is not None or pt["r64"] is not None:
                    item.append(pt["r34"])
                    if pt["r64"] is not None:
                        item.append(pt["r64"])
                compact_pts.append(item)
                last_kept_idx = i

        cat_max = classify_sshs(max_w)
        cat_vn = classify_sshs(vn_peak_w)

        storm_obj = {
            "id": sid,
            "name": raw_name,
            "year": season,
            "month": month,
            "start": pts[0]["iso"][:10],
            "end": pts[-1]["iso"][:10],
            "closestDate": closest_iso[:10],
            "impact": impact,
            "minDist": round(min_dist, 1),
            "province": prov_name,
            "region": region_name,
            "maxW": max_w,
            "vnW": vn_peak_w,
            "minP": min_p,
            "cat": cat_max,
            "vnCat": cat_vn,
            "vnCap": wind_kt_to_vn_level(vn_peak_w),
            "maxCap": wind_kt_to_vn_level(max_w),
            "pts": compact_pts,
        }
        famous_key = (raw_name.upper(), season)
        if famous_key in FAMOUS_STORMS:
            storm_obj["note"] = FAMOUS_STORMS[famous_key]

        vn_storms.append(storm_obj)
        stats_impact[impact] += 1
        stats_region[region_name] += 1

    # Sort newest first
    vn_storms.sort(key=lambda s: (s["year"], s["closestDate"], s["id"]), reverse=True)

    years = [s["year"] for s in vn_storms]
    metadata = {
        "source": "NOAA NCEI IBTrACS v04r01 (Western North Pacific Basin)",
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
        "totalStorms": len(vn_storms),
        "minYear": min(years) if years else 1884,
        "maxYear": max(years) if years else 2026,
        "impactCounts": dict(stats_impact),
        "regionCounts": dict(stats_region),
    }

    payload = {
        "meta": metadata,
        "storms": vn_storms,
    }

    json_path = os.path.join(out_dir, "vietnam_typhoons.json")
    js_path = os.path.join(out_dir, "vietnam_typhoons.js")

    with open(json_path, "w", encoding="utf-8") as jf:
        json.dump(payload, jf, ensure_ascii=False, separators=(",", ":"))

    with open(js_path, "w", encoding="utf-8") as jsf:
        jsf.write("window.VN_TYPHOON_DATA = ")
        json.dump(payload, jsf, ensure_ascii=False, separators=(",", ":"))
        jsf.write(";\n")

    json_mb = os.path.getsize(json_path) / (1024 * 1024)
    print(f"Done! Extracted {len(vn_storms)} Vietnam-affecting storms ({metadata['minYear']} - {metadata['maxYear']}).")
    print(f"Impact breakdown: {dict(stats_impact)}")
    print(f"Region breakdown: {dict(stats_region)}")
    print(f"Output size: {json_mb:.2f} MB -> {json_path}")

    # Verify famous storms present
    by_name_year = {(s["name"].upper(), s["year"]): s for s in vn_storms}
    for check in [("YAGI", 2024), ("NORU", 2022), ("MOLAVE", 2020), ("DAMREY", 2017), ("HAIYAN", 2013), ("LINDA", 1997), ("XANGSANE", 2006), ("KETSANA", 2009), ("WAYNE", 1986)]:
        found = by_name_year.get(check)
        if found:
            print(f"  [OK] {check[0]} ({check[1]}): id={found['id']}, impact={found['impact']}, vnW={found['vnW']}kt, maxW={found['maxW']}kt, prov={found['province']}, pts={len(found['pts'])}")
        else:
            print(f"  [MISS] {check[0]} ({check[1]})")


if __name__ == "__main__":
    default_csv = r"C:\Users\Admin\.gemini\antigravity\brain\ff011fc2-ecec-47f8-9f2d-05e0486b91f6\scratch\ibtracs.WP.list.v04r01.csv"
    csv_in = sys.argv[1] if len(sys.argv) > 1 else default_csv
    out_folder = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
    process(csv_in, out_folder)
