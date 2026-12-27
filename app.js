/* ============================================================================
 * Vietnam Typhoon Track Explorer (1884–2026)
 * Powered by NOAA NCEI IBTrACS v04r01 + Google Maps Basemaps + Leaflet Canvas
 * ============================================================================ */

(function () {
  "use strict";

  // --------------------------------------------------------------------------
  // Constants & Helpers
  // --------------------------------------------------------------------------
  const CAT_INFO = {
    5:    { label: "Siêu bão Cat 5", short: "Cat 5", color: "#c084fc", range: "≥70.5 m/s (≥137 kt)", vnLabel: "Siêu bão (Trên cấp 17)" },
    4:    { label: "Siêu bão Cat 4", short: "Cat 4", color: "#ec4899", range: "58.1–70.0 m/s (113–136 kt)", vnLabel: "Siêu bão (Cấp 16–17)" },
    3:    { label: "Bão rất mạnh Cat 3", short: "Cat 3", color: "#ef4444", range: "49.4–57.6 m/s (96–112 kt)", vnLabel: "Bão rất mạnh (Cấp 14–15)" },
    2:    { label: "Bão rất mạnh Cat 2", short: "Cat 2", color: "#f97316", range: "42.7–48.9 m/s (83–95 kt)", vnLabel: "Bão rất mạnh (Cấp 12–13)" },
    1:    { label: "Bão mạnh Cat 1", short: "Cat 1", color: "#eab308", range: "32.9–42.2 m/s (64–82 kt)", vnLabel: "Bão mạnh (Cấp 10–11)" },
    0:    { label: "Bão nhiệt đới (TS)", short: "TS", color: "#22c55e", range: "17.5–32.4 m/s (34–63 kt)", vnLabel: "Bão (Cấp 8–9)" },
    "-1": { label: "Áp thấp NĐ (TD)", short: "TD", color: "#38bdf8", range: "<17.5 m/s (<34 kt)", vnLabel: "Áp thấp NĐ (Cấp 6–7)" },
    "-2": { label: "Lịch sử (thiếu gió)", short: "N/A", color: "#94a3b8", range: "Không có số liệu", vnLabel: "Thiếu số liệu gió" },
  };

  // Official Vietnamese Beaufort Scale (QĐ 18/2021/QĐ-TTg, 10-min sustained wind)
  const BEAUFORT_TIERS = [
    { key: "18", label: "Trên Cấp 17", short: "Trên cấp 17", cls: "Siêu bão đặc biệt", range: "≥61.5 m/s (≥221 km/h)", color: "#c084fc" },
    { key: "16", label: "Cấp 16–17",   short: "Cấp 16–17",   cls: "Siêu bão",          range: "51.0–61.2 m/s (184–220 km/h)", color: "#ec4899" },
    { key: "14", label: "Cấp 14–15",   short: "Cấp 14–15",   cls: "Bão rất mạnh",      range: "41.5–50.9 m/s (150–183 km/h)", color: "#ef4444" },
    { key: "12", label: "Cấp 12–13",   short: "Cấp 12–13",   cls: "Bão rất mạnh",      range: "32.7–41.4 m/s (118–149 km/h)", color: "#f97316" },
    { key: "10", label: "Cấp 10–11",   short: "Cấp 10–11",   cls: "Bão mạnh",          range: "24.5–32.6 m/s (89–117 km/h)",  color: "#eab308" },
    { key: "8",  label: "Cấp 8–9",     short: "Cấp 8–9",     cls: "Bão",               range: "17.2–24.4 m/s (62–88 km/h)",   color: "#22c55e" },
    { key: "6",  label: "Cấp 6–7",     short: "Cấp 6–7",     cls: "Áp thấp nhiệt đới", range: "10.8–17.1 m/s (39–61 km/h)",   color: "#38bdf8" },
    { key: "5",  label: "Dưới Cấp 6",  short: "Dưới cấp 6",  cls: "Vùng áp thấp",      range: "&lt;10.8 m/s (&lt;39 km/h)",   color: "#60a5fa" },
    { key: "-2", label: "Thiếu số liệu", short: "N/A",       cls: "Lịch sử",           range: "Không có số liệu gió",         color: "#94a3b8" },
  ];
  const BEAUFORT_TIER_MAP = new Map(BEAUFORT_TIERS.map((t) => [t.key, t]));

  const BEAUFORT_LEVELS = [
    { cap: 18, name: "Trên Cấp 17", tier: "18", cls: "Siêu bão",          kmh: "≥ 221",   ms: "≥ 61.5",     kt: "≥ 119",   sshs: "Cat 5",   color: "#c084fc", desc: "Sức tàn phá cực kỳ khủng khiếp, sóng biển cực lớn, đánh đắm mọi tàu trọng tải lớn." },
    { cap: 17, name: "Cấp 17",      tier: "16", cls: "Siêu bão",          kmh: "202–220", ms: "56.1–61.2",  kt: "109–118", sshs: "Cat 4–5", color: "#ec4899", desc: "Sức tàn phá cực kỳ lớn; gió làm hư hại nghiêm trọng nhà kiên cố, sóng biển dữ dội." },
    { cap: 16, name: "Cấp 16",      tier: "16", cls: "Siêu bão",          kmh: "184–201", ms: "51.0–56.0",  kt: "99–108",  sshs: "Cat 4",   color: "#ec4899", desc: "Sức tàn phá cực kỳ lớn; đánh đắm tàu trọng tải lớn, bật gốc hàng loạt cây cối." },
    { cap: 15, name: "Cấp 15",      tier: "14", cls: "Bão rất mạnh",      kmh: "167–183", ms: "46.2–50.9",  kt: "90–98",   sshs: "Cat 3",   color: "#ef4444", desc: "Gây thiệt hại đặc biệt lớn cho nhà cửa, lưới điện, hạ tầng ven biển; biển động dữ dội." },
    { cap: 14, name: "Cấp 14",      tier: "14", cls: "Bão rất mạnh",      kmh: "150–166", ms: "41.5–46.1",  kt: "81–89",   sshs: "Cat 3",   color: "#ef4444", desc: "Tốc mái tôn diện rộng, quật đổ cột điện, phá hủy mạnh công trình tạm và tàu thuyền." },
    { cap: 13, name: "Cấp 13",      tier: "12", cls: "Bão rất mạnh",      kmh: "134–149", ms: "37.0–41.4",  kt: "72–80",   sshs: "Cat 2",   color: "#f97316", desc: "Sức phá hoại rất lớn; sóng cao 6–9 m, cực kỳ nguy hiểm cho tàu thuyền trên biển." },
    { cap: 12, name: "Cấp 12",      tier: "12", cls: "Bão rất mạnh",      kmh: "118–133", ms: "32.7–36.9",  kt: "64–71",   sshs: "Cat 1–2", color: "#f97316", desc: "Sức phá hoại rất lớn; làm tốc mái nhà, gãy đổ nhiều cây to, sóng biển dữ dội." },
    { cap: 11, name: "Cấp 11",      tier: "10", cls: "Bão mạnh",          kmh: "103–117", ms: "28.5–32.6",  kt: "56–63",   sshs: "Cat 1",   color: "#eab308", desc: "Cây cối đổ rạp, hư hại nhiều nhà cửa; sóng biển rất lớn, đắm tàu thuyền." },
    { cap: 10, name: "Cấp 10",      tier: "10", cls: "Bão mạnh",          kmh: "89–102",  ms: "24.5–28.4",  kt: "48–55",   sshs: "Cat 1/TS",color: "#eab308", desc: "Làm đổ cây cối, nhà cửa, cột điện; gây thiệt hại nặng; biển động rất mạnh." },
    { cap: 9,  name: "Cấp 9",       tier: "8",  cls: "Bão",               kmh: "75–88",   ms: "20.8–24.4",  kt: "41–47",   sshs: "TS",      color: "#22c55e", desc: "Gãy cành cây lớn, tốc mái nhà yếu; biển động rất mạnh, nguy hiểm cho tàu thuyền." },
    { cap: 8,  name: "Cấp 8",       tier: "8",  cls: "Bão",               kmh: "62–74",   ms: "17.2–20.7",  kt: "34–40",   sshs: "TS",      color: "#22c55e", desc: "Gãy cành cây, tốc mái nhà tạm, đi ngược gió rất khó khăn; biển động mạnh." },
    { cap: 7,  name: "Cấp 7",       tier: "6",  cls: "Áp thấp nhiệt đới", kmh: "50–61",   ms: "13.9–17.1",  kt: "27–33",   sshs: "TD/TS",   color: "#38bdf8", desc: "Cây lớn rung chuyển mạnh, khó đi ngược gió; biển động mạnh, sóng cao 3–4 m." },
    { cap: 6,  name: "Cấp 6",       tier: "6",  cls: "Áp thấp nhiệt đới", kmh: "39–49",   ms: "10.8–13.8",  kt: "22–26",   sshs: "TD",      color: "#38bdf8", desc: "Cây cối rung chuyển, khó đi ngược gió; biển động, nguy hiểm với tàu nhỏ." },
    { cap: 5,  name: "Dưới Cấp 6",  tier: "5",  cls: "Vùng áp thấp",      kmh: "< 39",    ms: "< 10.8",     kt: "< 22",    sshs: "TD",      color: "#60a5fa", desc: "Gió trung bình đến khá, hoàn lưu gây mưa lớn cục bộ hoặc dông lốc." },
  ];

  // Extended 30-Level Beaufort Scale (Levels 0–30, WMO power law v = 0.836 * B^1.5 m/s)
  const BEAUFORT30_TIERS = [
    { key: "25", label: "Cấp 25–30", short: "Cấp 25–30", cls: "Siêu cực đoan / EF4–EF5", range: "≥101.6 m/s (≥366 km/h)", color: "#ff2e63" },
    { key: "21", label: "Cấp 21–24", short: "Cấp 21–24", cls: "Siêu bão siêu cực đại",   range: "77.7–101.5 m/s (280–365)", color: "#a855f7" },
    { key: "18", label: "Cấp 18–20", short: "Cấp 18–20", cls: "Siêu bão đặc biệt mạnh",  range: "61.3–77.6 m/s (221–279)",  color: "#d946ef" },
    { key: "16", label: "Cấp 16–17", short: "Cấp 16–17", cls: "Siêu bão",                range: "51.0–61.2 m/s (184–220)",  color: "#ec4899" },
    { key: "14", label: "Cấp 14–15", short: "Cấp 14–15", cls: "Bão rất mạnh",            range: "41.5–50.9 m/s (150–183)",  color: "#ef4444" },
    { key: "12", label: "Cấp 12–13", short: "Cấp 12–13", cls: "Bão rất mạnh",            range: "32.7–41.4 m/s (118–149)",  color: "#f97316" },
    { key: "10", label: "Cấp 10–11", short: "Cấp 10–11", cls: "Bão mạnh",                range: "24.5–32.6 m/s (89–117)",   color: "#eab308" },
    { key: "8",  label: "Cấp 8–9",   short: "Cấp 8–9",   cls: "Bão",                     range: "17.2–24.4 m/s (62–88)",    color: "#22c55e" },
    { key: "6",  label: "Cấp 6–7",   short: "Cấp 6–7",   cls: "Áp thấp nhiệt đới",       range: "10.8–17.1 m/s (39–61)",    color: "#38bdf8" },
    { key: "0",  label: "Cấp 0–5",   short: "Cấp 0–5",   cls: "Gió nhẹ – Vùng áp thấp",  range: "&lt;10.8 m/s (&lt;39 km/h)", color: "#60a5fa" },
    { key: "-2", label: "Thiếu số liệu", short: "N/A",   cls: "Lịch sử",                 range: "Không có số liệu gió",      color: "#94a3b8" },
  ];
  const BEAUFORT30_TIER_MAP = new Map(BEAUFORT30_TIERS.map((t) => [t.key, t]));

  const BEAUFORT_30_LEVELS = [
    { cap: 30, name: "Cấp 30", tier: "25", cls: "Siêu cực đoan (giả thiết)", kmh: "484–508+", ms: "134.4–141.2+", kt: "262–275+", sshs: "Cat 5 / EF5", color: "#ff2e63", desc: "Ngưỡng siêu vòi rồng EF5 cực đại / bão giả thiết cực đoan; phá hủy hoàn toàn mọi kết cấu." },
    { cap: 29, name: "Cấp 29", tier: "25", cls: "Siêu cực đoan (giả thiết)", kmh: "460–483",  ms: "127.6–134.3",  kt: "249–261",  sshs: "Cat 5 / EF5", color: "#ff2e63", desc: "Tương đương vòi rồng EF5; tốc độ gió siêu cực đoan, san phẳng công trình kiên cố." },
    { cap: 28, name: "Cấp 28", tier: "25", cls: "Siêu cực đoan (giả thiết)", kmh: "436–459",  ms: "120.9–127.5",  kt: "236–248",  sshs: "Cat 5 / EF5", color: "#ff2e63", desc: "Tương đương vòi rồng EF5; ngoài giới hạn quan trắc bão nhiệt đới trên Trái Đất." },
    { cap: 27, name: "Cấp 27", tier: "25", cls: "Siêu cực đoan (giả thiết)", kmh: "412–435",  ms: "114.3–120.8",  kt: "223–235",  sshs: "Cat 5 / EF5", color: "#ff2e63", desc: "Tương đương vòi rồng EF5; sức tàn phá hủy diệt tuyệt đối." },
    { cap: 26, name: "Cấp 26", tier: "25", cls: "Siêu cực đoan (giả thiết)", kmh: "389–411",  ms: "107.9–114.2",  kt: "210–222",  sshs: "Cat 5 / EF5", color: "#ff2e63", desc: "Tương đương vòi rồng EF5; vượt xa mọi cơn bão nhiệt đới từng ghi nhận." },
    { cap: 25, name: "Cấp 25", tier: "25", cls: "Siêu cực đoan (giả thiết)", kmh: "366–388",  ms: "101.6–107.8",  kt: "198–209",  sshs: "Cat 5 / EF4–5", color: "#ff2e63", desc: "Tương đương vòi rồng EF4–EF5; sức tàn phá thảm họa, cuốn bay xe tải và mái bê tông nhẹ." },
    { cap: 24, name: "Cấp 24", tier: "21", cls: "Siêu bão siêu cực đại",     kmh: "344–365",  ms: "95.4–101.5",   kt: "186–197",  sshs: "Cat 5 / EF4", color: "#a855f7", desc: "Tương đương lốc xoáy EF4 cực mạnh; vượt ngưỡng kỷ lục bão nhiệt đới Patricia (2015)." },
    { cap: 23, name: "Cấp 23", tier: "21", cls: "Siêu bão siêu cực đại",     kmh: "322–343",  ms: "89.4–95.3",    kt: "174–185",  sshs: "Cat 5 / EF4", color: "#a855f7", desc: "Ngưỡng siêu bão cực hạn (gió giật ~400 km/h); tàn phá nghiêm trọng cả công trình bê tông." },
    { cap: 22, name: "Cấp 22", tier: "21", cls: "Siêu bão siêu cực đại",     kmh: "301–321",  ms: "83.5–89.3",    kt: "163–173",  sshs: "Cat 5 / EF4", color: "#a855f7", desc: "Tương đương siêu bão kỷ lục toàn cầu (Patricia 2015 / gió 10p > 300 km/h)." },
    { cap: 21, name: "Cấp 21", tier: "21", cls: "Siêu bão siêu cực đại",     kmh: "280–300",  ms: "77.7–83.4",    kt: "152–162",  sshs: "Cat 5 / EF3–4", color: "#a855f7", desc: "Siêu bão cực mạnh hiếm gặp nhất trên đại dương; sóng biển cao trên 18–20 m." },
    { cap: 20, name: "Cấp 20", tier: "18", cls: "Siêu bão đặc biệt mạnh",    kmh: "260–279",  ms: "72.1–77.6",    kt: "141–151",  sshs: "Cat 5 / EF3", color: "#d946ef", desc: "Siêu bão lịch sử trên Tây Bắc TBD (Haiyan 2013, Goni 2020); sức tàn phá khủng khiếp." },
    { cap: 19, name: "Cấp 19", tier: "18", cls: "Siêu bão đặc biệt mạnh",    kmh: "240–259",  ms: "66.6–72.0",    kt: "130–140",  sshs: "Cat 5",       color: "#d946ef", desc: "Siêu bão rất khủng khiếp (Mangkhut 2018, Ragasa 2025, Rai 2021); đánh đắm mọi tàu lớn." },
    { cap: 18, name: "Cấp 18", tier: "18", cls: "Siêu bão đặc biệt mạnh",    kmh: "221–239",  ms: "61.3–66.5",    kt: "119–129",  sshs: "Cat 5",       color: "#d946ef", desc: "Siêu bão đặc biệt mạnh (đỉnh Yagi 2024, Noru 2022 trên biển); vượt cấp 17 chuẩn VN." },
    { cap: 17, name: "Cấp 17", tier: "16", cls: "Siêu bão",                  kmh: "202–220",  ms: "56.1–61.2",    kt: "109–118",  sshs: "Cat 4–5",     color: "#ec4899", desc: "Sức tàn phá cực kỳ lớn; gió làm hư hại nghiêm trọng nhà kiên cố, sóng biển dữ dội." },
    { cap: 16, name: "Cấp 16", tier: "16", cls: "Siêu bão",                  kmh: "184–201",  ms: "51.0–56.0",    kt: "99–108",   sshs: "Cat 4",       color: "#ec4899", desc: "Sức tàn phá cực kỳ lớn; đánh đắm tàu trọng tải lớn, bật gốc hàng loạt cây cối." },
    { cap: 15, name: "Cấp 15", tier: "14", cls: "Bão rất mạnh",              kmh: "167–183",  ms: "46.2–50.9",    kt: "90–98",    sshs: "Cat 3",       color: "#ef4444", desc: "Gây thiệt hại đặc biệt lớn cho nhà cửa, lưới điện, hạ tầng ven biển; biển động dữ dội." },
    { cap: 14, name: "Cấp 14", tier: "14", cls: "Bão rất mạnh",              kmh: "150–166",  ms: "41.5–46.1",    kt: "81–89",    sshs: "Cat 3",       color: "#ef4444", desc: "Tốc mái tôn diện rộng, quật đổ cột điện, phá hủy mạnh công trình tạm và tàu thuyền." },
    { cap: 13, name: "Cấp 13", tier: "12", cls: "Bão rất mạnh",              kmh: "134–149",  ms: "37.0–41.4",    kt: "72–80",    sshs: "Cat 2",       color: "#f97316", desc: "Sức phá hoại rất lớn; sóng cao 6–9 m, cực kỳ nguy hiểm cho tàu thuyền trên biển." },
    { cap: 12, name: "Cấp 12", tier: "12", cls: "Bão rất mạnh",              kmh: "118–133",  ms: "32.7–36.9",    kt: "64–71",    sshs: "Cat 1–2",     color: "#f97316", desc: "Cuồng phong (đỉnh thang Beaufort 12 gốc); tốc mái nhà, gãy đổ cây to, biển động dữ dội." },
    { cap: 11, name: "Cấp 11", tier: "10", cls: "Bão mạnh",                  kmh: "103–117",  ms: "28.5–32.6",    kt: "56–63",    sshs: "Cat 1",       color: "#eab308", desc: "Cây cối đổ rạp, hư hại nhiều nhà cửa; sóng biển rất lớn, đắm tàu thuyền." },
    { cap: 10, name: "Cấp 10", tier: "10", cls: "Bão mạnh",                  kmh: "89–102",   ms: "24.5–28.4",    kt: "48–55",    sshs: "Cat 1/TS",    color: "#eab308", desc: "Làm đổ cây cối, nhà cửa, cột điện; gây thiệt hại nặng; biển động rất mạnh." },
    { cap: 9,  name: "Cấp 9",  tier: "8",  cls: "Bão",                       kmh: "75–88",    ms: "20.8–24.4",    kt: "41–47",    sshs: "TS",          color: "#22c55e", desc: "Gãy cành cây lớn, tốc mái nhà yếu; biển động rất mạnh, nguy hiểm cho tàu thuyền." },
    { cap: 8,  name: "Cấp 8",  tier: "8",  cls: "Bão",                       kmh: "62–74",    ms: "17.2–20.7",    kt: "34–40",    sshs: "TS",          color: "#22c55e", desc: "Gãy cành cây, tốc mái nhà tạm, đi ngược gió rất khó khăn; biển động mạnh." },
    { cap: 7,  name: "Cấp 7",  tier: "6",  cls: "Áp thấp nhiệt đới",         kmh: "50–61",    ms: "13.9–17.1",    kt: "27–33",    sshs: "TD/TS",       color: "#38bdf8", desc: "Cây lớn rung chuyển mạnh, khó đi ngược gió; biển động mạnh, sóng cao 3–4 m." },
    { cap: 6,  name: "Cấp 6",  tier: "6",  cls: "Áp thấp nhiệt đới",         kmh: "39–49",    ms: "10.8–13.8",    kt: "22–26",    sshs: "TD",          color: "#38bdf8", desc: "Cây cối rung chuyển, khó đi ngược gió; biển động, nguy hiểm với tàu nhỏ." },
    { cap: 5,  name: "Cấp 5",  tier: "0",  cls: "Gió khá mạnh",              kmh: "29–38",    ms: "8.0–10.7",     kt: "17–21",    sshs: "TD",          color: "#60a5fa", desc: "Cây nhỏ có lá lay động, sóng trên mặt nước có ngọn bạc đầu nhỏ." },
    { cap: 4,  name: "Cấp 4",  tier: "0",  cls: "Gió vừa",                   kmh: "20–28",    ms: "5.5–7.9",      kt: "11–16",    sshs: "TD",          color: "#60a5fa", desc: "Gió cuốn bụi và giấy vụn, cành cây nhỏ rung động." },
    { cap: 3,  name: "Cấp 3",  tier: "0",  cls: "Gió nhẹ vừa",               kmh: "12–19",    ms: "3.4–5.4",      kt: "7–10",     sshs: "—",           color: "#60a5fa", desc: "Lá và cành nhỏ chuyển động liên tục, cờ bay phần phật." },
    { cap: 2,  name: "Cấp 2",  tier: "0",  cls: "Gió nhẹ",                   kmh: "6–11",     ms: "1.6–3.3",      kt: "4–6",      sshs: "—",           color: "#60a5fa", desc: "Cảm nhận gió thổi vào mặt, lá cây xào xạc." },
    { cap: 1,  name: "Cấp 1",  tier: "0",  cls: "Gió rất nhẹ",               kmh: "1–5",      ms: "0.3–1.5",      kt: "1–3",      sshs: "—",           color: "#60a5fa", desc: "Khói hơi nghiêng theo chiều gió, chưa làm quay chong chóng gió." },
    { cap: 0,  name: "Cấp 0",  tier: "0",  cls: "Lặng gió",                  kmh: "< 1",      ms: "< 0.3",        kt: "< 1",      sshs: "—",           color: "#60a5fa", desc: "Không khí lặng, khói bay thẳng đứng, mặt biển phẳng như gương." },
  ];

  const IMPACT_LABELS = {
    landfall: { text: "Đổ bộ đất liền", cls: "impact-landfall" },
    near:     { text: "Áp sát bờ (<150km)", cls: "impact-near" },
    outer:    { text: "Hoàn lưu (<300km)", cls: "impact-outer" },
  };

  const VN_LANDMARKS = [
    { name: "Hà Nội", lat: 21.03, lon: 105.85, major: true },
    { name: "Hải Phòng", lat: 20.84, lon: 106.68 },
    { name: "Hạ Long", lat: 20.95, lon: 107.08 },
    { name: "TP. Vinh", lat: 18.68, lon: 105.68 },
    { name: "Đồng Hới", lat: 17.47, lon: 106.62 },
    { name: "Huế", lat: 16.46, lon: 107.59 },
    { name: "Đà Nẵng", lat: 16.05, lon: 108.22, major: true },
    { name: "Quy Nhơn", lat: 13.78, lon: 109.22 },
    { name: "Nha Trang", lat: 12.24, lon: 109.19 },
    { name: "TP. Hồ Chí Minh", lat: 10.78, lon: 106.70, major: true },
    { name: "Cà Mau", lat: 9.18, lon: 105.15 },
    { name: "QĐ. Hoàng Sa (VN)", lat: 16.50, lon: 112.00, island: true },
    { name: "QĐ. Trường Sa (VN)", lat: 9.80, lon: 114.20, island: true },
  ];

  const DEFAULT_VIEW = { center: [16.2, 108.5], zoom: 6 };

  function windCat(wKt) {
    if (wKt === null || wKt === undefined) return -2;
    if (wKt < 34) return -1;
    if (wKt < 64) return 0;
    if (wKt < 83) return 1;
    if (wKt < 96) return 2;
    if (wKt < 113) return 3;
    if (wKt < 137) return 4;
    return 5;
  }

  function catColor(cat) {
    return (CAT_INFO[cat] || CAT_INFO["-2"]).color;
  }

  function ktToKmh(kt) {
    return kt == null ? null : Math.round(kt * 1.852);
  }

  function ktToKmh10(kt) {
    return kt == null ? null : Math.round(kt * 1.852 * 0.88);
  }

  function ktToMs(kt) {
    return kt == null ? null : (kt * 0.514444).toFixed(1);
  }

  // 3-second gust conversion factor: WMO TD-No. 1555 (Harper et al. 2010) / TCVN 2737:2023 coastal open terrain B
  // V_3s = 1.38 * V_10min (approx. 1.214 * V_1min)
  const GUST_3S_FROM_10M = 1.38;

  function ktToMs10(kt) {
    return kt == null ? null : (kt * 0.514444 * 0.88).toFixed(1);
  }

  function ktToGust3sMs(kt) {
    return kt == null ? null : (kt * 0.514444 * 0.88 * GUST_3S_FROM_10M).toFixed(1);
  }

  function ktToGust3sKmh(kt) {
    return kt == null ? null : Math.round(kt * 1.852 * 0.88 * GUST_3S_FROM_10M);
  }

  function ktToVnCap(kt) {
    if (kt == null) return null;
    const kmh10 = kt * 1.852 * 0.88;
    const limits = [39, 50, 62, 75, 89, 103, 118, 134, 150, 167, 184, 202, 221];
    for (let i = 0; i < limits.length; i++) {
      if (kmh10 < limits[i]) return i + 5;
    }
    return 18;
  }

  // Exact Beaufort 0..30 level from 1-min sustained kt (converted to 10-min m/s)
  function ktToBft30(kt) {
    if (kt == null) return null;
    const ms10 = kt * 0.514444 * 0.88;
    // Official WMO 0..17 upper boundaries (m/s)
    const upper = [0.25, 1.55, 3.35, 5.45, 7.95, 10.75, 13.85, 17.15, 20.75, 24.45, 28.45, 32.65, 36.95, 41.45, 46.15, 50.95, 56.05, 61.25];
    for (let b = 0; b < upper.length; b++) {
      if (ms10 < upper[b]) return b;
    }
    // Continuous WMO power law for B = 18..30: upper bound of B is 0.836 * (B + 0.5)^1.5
    for (let b = 18; b <= 29; b++) {
      if (ms10 < 0.836 * Math.pow(b + 0.5, 1.5)) return b;
    }
    return 30;
  }

  function bft30ToTier(b) {
    if (b == null) return "-2";
    if (b >= 25) return "25";
    if (b >= 21) return "21";
    if (b >= 18) return "18";
    if (b >= 16) return "16";
    if (b >= 14) return "14";
    if (b >= 12) return "12";
    if (b >= 10) return "10";
    if (b >= 8) return "8";
    if (b >= 6) return "6";
    return "0";
  }

  function capToBeaufortTier(cap) {
    if (cap == null) return "-2";
    if (cap >= 18) return "18";
    if (cap >= 16) return "16";
    if (cap >= 14) return "14";
    if (cap >= 12) return "12";
    if (cap >= 10) return "10";
    if (cap >= 8) return "8";
    if (cap >= 6) return "6";
    return "5";
  }

  function formatCap(cap) {
    if (cap == null) return "N/A";
    if (cap < 6) return "Dưới cấp 6";
    return cap >= 18 ? "Trên cấp 17" : `Cấp ${cap}`;
  }

  function formatBft30(b) {
    if (b == null) return "N/A";
    return `Cấp ${b}`;
  }

  function formatCapFull(cap) {
    if (cap == null) return "N/A";
    if (cap < 6) return "Dưới Cấp 6 (Vùng áp thấp)";
    const lvl = BEAUFORT_LEVELS.find((l) => l.cap === cap);
    return lvl ? `${lvl.name} (${lvl.cls})` : `Cấp ${cap}`;
  }

  function formatBft30Full(b) {
    if (b == null) return "N/A";
    const lvl = BEAUFORT_30_LEVELS.find((l) => l.cap === b);
    return lvl ? `${lvl.name} (${lvl.cls})` : `Cấp ${b}`;
  }

  function getPointColor(wKt) {
    if (state.scaleMode === "beaufort30") {
      const tier = bft30ToTier(ktToBft30(wKt));
      return (BEAUFORT30_TIER_MAP.get(tier) || BEAUFORT30_TIER_MAP.get("-2")).color;
    }
    if (state.scaleMode === "beaufort") {
      const tier = capToBeaufortTier(ktToVnCap(wKt));
      return (BEAUFORT_TIER_MAP.get(tier) || BEAUFORT_TIER_MAP.get("-2")).color;
    }
    return catColor(windCat(wKt));
  }

  function getStormDisplay(s) {
    if (state.scaleMode === "beaufort30") {
      const b = ktToBft30(s.vnW);
      const tierKey = bft30ToTier(b);
      const t = BEAUFORT30_TIER_MAP.get(tierKey) || BEAUFORT30_TIER_MAP.get("-2");
      return {
        color: t.color,
        badge: b != null ? formatBft30(b) : "N/A",
        label: b != null ? formatBft30Full(b) : t.label,
        isStrong: (b ?? 0) >= 12,
      };
    }
    if (state.scaleMode === "beaufort") {
      const tierKey = capToBeaufortTier(s.vnCap);
      const t = BEAUFORT_TIER_MAP.get(tierKey) || BEAUFORT_TIER_MAP.get("-2");
      return {
        color: t.color,
        badge: s.vnCap != null ? formatCap(s.vnCap) : "N/A",
        label: s.vnCap != null ? formatCapFull(s.vnCap) : t.label,
        isStrong: (s.vnCap ?? 0) >= 12,
      };
    }
    const c = CAT_INFO[s.vnCat] || CAT_INFO["-2"];
    return {
      color: c.color,
      badge: c.short,
      label: c.label,
      isStrong: s.vnCat >= 3,
    };
  }

  function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  }

  function pointToSegKm(lat, lon, lat1, lon1, lat2, lon2) {
    const cosL = Math.cos((lat * Math.PI) / 180);
    const px = lon * cosL, py = lat;
    const x1 = lon1 * cosL, y1 = lat1;
    const x2 = lon2 * cosL, y2 = lat2;
    const dx = x2 - x1, dy = y2 - y1;
    if (dx === 0 && dy === 0) return haversineKm(lat, lon, lat1, lon1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
    return haversineKm(lat, lon, lat1 + t * (lat2 - lat1), lon1 + t * (lon2 - lon1));
  }

  function minStormDistToPoint(storm, lat, lon) {
    let best = Infinity;
    let bestPt = null;
    const pts = storm.pts;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const d = haversineKm(lat, lon, p[0], p[1]);
      if (d < best) {
        best = d;
        bestPt = p;
      }
      if (i + 1 < pts.length) {
        const n = pts[i + 1];
        const ds = pointToSegKm(lat, lon, p[0], p[1], n[0], n[1]);
        if (ds < best) {
          best = ds;
          bestPt = p[2] != null ? p : n;
        }
      }
    }
    return { dist: best, pt: bestPt };
  }

  function showToast(msg) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove("show"), 2600);
  }

  // --------------------------------------------------------------------------
  // App State
  // --------------------------------------------------------------------------
  let DATA = window.VN_TYPHOON_DATA || { meta: {}, storms: [] };
  let ALL_STORMS = DATA.storms || [];
  let STORM_BY_ID = new Map(ALL_STORMS.map((s) => [s.id, s]));
  let LIVE_FEED = window.VN_LIVE_FEED || null;

  const state = {
    scaleMode: "beaufort", // "beaufort" | "beaufort30" | "sshs"
    bftModalTab: "17",     // "17" | "30"
    search: "",
    sort: "newest",
    yearStart: DATA.meta.minYear || 1884,
    yearEnd: DATA.meta.maxYear || 2026,
    impacts: new Set(["landfall", "near", "outer"]),
    cats: new Set([5, 4, 3, 2, 1, 0, -1, -2]),
    bftTiers: new Set(["18", "16", "14", "12", "10", "8", "6", "5", "-2"]),
    bft30Tiers: new Set(["25", "21", "18", "16", "14", "12", "10", "8", "6", "0", "-2"]),
    bft30UseLifetime: false,
    bft30Min: 0,
    bft30Max: 30,
    regions: new Set(["Bắc Bộ", "Bắc Trung Bộ", "Trung Trung Bộ", "Nam Trung Bộ", "Nam Bộ"]),
    months: new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]),
    siteQuery: null, // { lat, lon, radiusKm, label }
    pickingSite: false,

    filtered: [],
    renderedListCount: 80,
    selectedId: null,

    showTracks: true,
    showDensity: false,
    showLabels: false,

    // Playback
    playing: false,
    playIdx: 0,
    playSpeed: 2,
    playTimer: null,
  };

  // --------------------------------------------------------------------------
  // Map Initialization (Google Maps Tiles + Leaflet Canvas Renderer)
  // --------------------------------------------------------------------------
  const canvasRenderer = L.canvas({ padding: 0.5, tolerance: 7 });

  const map = L.map("map", {
    center: DEFAULT_VIEW.center,
    zoom: DEFAULT_VIEW.zoom,
    minZoom: 3,
    maxZoom: 18,
    zoomControl: false,
    preferCanvas: true,
  });

  L.control.zoom({ position: "bottomright" }).addTo(map);
  L.control.scale({ position: "bottomright", imperial: false }).addTo(map);

  const BASEMAPS = {
    gHybrid: L.tileLayer("https://mt{s}.google.com/vt/lyrs=y&hl=vi&gl=VN&x={x}&y={y}&z={z}", {
      subdomains: ["0", "1", "2", "3"],
      maxZoom: 20,
      attribution: "Lập bởi: Vũ Thành Trung | &copy; Google Maps | NOAA IBTrACS v04r01",
    }),
    gRoad: L.tileLayer("https://mt{s}.google.com/vt/lyrs=m&hl=vi&gl=VN&x={x}&y={y}&z={z}", {
      subdomains: ["0", "1", "2", "3"],
      maxZoom: 20,
      attribution: "Lập bởi: Vũ Thành Trung | &copy; Google Maps | NOAA IBTrACS v04r01",
    }),
    gTerrain: L.tileLayer("https://mt{s}.google.com/vt/lyrs=p&hl=vi&gl=VN&x={x}&y={y}&z={z}", {
      subdomains: ["0", "1", "2", "3"],
      maxZoom: 20,
      attribution: "Lập bởi: Vũ Thành Trung | &copy; Google Maps | NOAA IBTrACS v04r01",
    }),
    gSat: L.tileLayer("https://mt{s}.google.com/vt/lyrs=s&x={x}&y={y}&z={z}", {
      subdomains: ["0", "1", "2", "3"],
      maxZoom: 20,
      attribution: "Lập bởi: Vũ Thành Trung | &copy; Google Maps | NOAA IBTrACS v04r01",
    }),
    dark: L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
      subdomains: "abcd",
      maxZoom: 19,
      attribution: "Lập bởi: Vũ Thành Trung | &copy; CARTO / OSM | NOAA IBTrACS v04r01",
    }),
  };

  let currentBasemap = BASEMAPS.gHybrid.addTo(map);

  // Feature Layers
  const tracksLayer = L.layerGroup().addTo(map);
  const densityLayer = L.layerGroup();
  const labelsLayer = L.layerGroup();
  const siteLayer = L.layerGroup().addTo(map);
  const selectedLayer = L.layerGroup().addTo(map);
  const playbackLayer = L.layerGroup().addTo(map);
  const liveActiveLayer = L.layerGroup().addTo(map);

  // Build Vietnam landmark labels layer
  VN_LANDMARKS.forEach((lm) => {
    const icon = L.divIcon({
      className: "vn-landmark",
      html: `<div style="white-space:nowrap;font-size:${lm.major ? 11.5 : 10.5}px;font-weight:${lm.major || lm.island ? 700 : 500};color:${lm.island ? "#7dd3fc" : "#f8fafc"};text-shadow:0 1px 4px #000,0 0 8px #000;background:rgba(15,23,42,0.55);padding:1px 5px;border-radius:4px;border:1px solid rgba(255,255,255,0.18);">${lm.name}</div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    L.marker([lm.lat, lm.lon], { icon, interactive: false }).addTo(labelsLayer);
  });

  // --------------------------------------------------------------------------
  // Filtering & Sorting
  // --------------------------------------------------------------------------
  function applyFilters() {
    const q = state.search.trim().toLowerCase();
    const y1 = Math.min(state.yearStart, state.yearEnd);
    const y2 = Math.max(state.yearStart, state.yearEnd);
    const sq = state.siteQuery;

    const results = [];
    for (let i = 0; i < ALL_STORMS.length; i++) {
      const s = ALL_STORMS[i];
      if (s.year < y1 || s.year > y2) continue;
      if (!state.impacts.has(s.impact)) continue;
      if (state.scaleMode === "beaufort30") {
        const wRef = state.bft30UseLifetime ? s.maxW : s.vnW;
        const bVal = ktToBft30(wRef);
        if (!state.bft30Tiers.has(bft30ToTier(bVal))) continue;
        if (bVal != null && (bVal < state.bft30Min || bVal > state.bft30Max)) continue;
      } else if (state.scaleMode === "beaufort") {
        if (!state.bftTiers.has(capToBeaufortTier(s.vnCap))) continue;
      } else {
        if (!state.cats.has(s.vnCat)) continue;
      }
      if (!state.regions.has(s.region)) continue;
      if (!state.months.has(s.month)) continue;

      if (q) {
        const hay = `${s.name} ${s.year} ${s.id} ${s.province} ${s.region} ${s.note || ""}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }

      if (sq) {
        const check = minStormDistToPoint(s, sq.lat, sq.lon);
        if (check.dist > sq.radiusKm) continue;
        s._siteDist = Math.round(check.dist);
        s._siteWind = check.pt ? check.pt[2] : s.vnW;
      } else {
        s._siteDist = null;
        s._siteWind = null;
      }

      results.push(s);
    }

    // Sort
    results.sort((a, b) => {
      switch (state.sort) {
        case "oldest":
          return a.year - b.year || a.closestDate.localeCompare(b.closestDate);
        case "vnWind":
          return (b.vnW ?? -1) - (a.vnW ?? -1) || b.year - a.year;
        case "maxWind":
          return (b.maxW ?? -1) - (a.maxW ?? -1) || b.year - a.year;
        case "minPres":
          return (a.minP ?? 9999) - (b.minP ?? 9999) || b.year - a.year;
        case "closest":
          if (sq) return (a._siteDist ?? 9999) - (b._siteDist ?? 9999);
          return a.minDist - b.minDist || (b.vnW ?? -1) - (a.vnW ?? -1);
        case "newest":
        default:
          return b.year - a.year || b.closestDate.localeCompare(a.closestDate);
      }
    });

    state.filtered = results;
    state.renderedListCount = 80;

    updateTopStats();
    renderStormList();
    renderMapTracks();
    if (state.showDensity) renderDensityGrid();
    if (sq) updateSiteKPIs();
  }

  function updateTopStats() {
    const total = state.filtered.length;
    const landfalls = state.filtered.filter((s) => s.impact === "landfall").length;
    document.getElementById("statShowing").textContent = total.toLocaleString("vi-VN");
    document.getElementById("statLandfall").textContent = landfalls.toLocaleString("vi-VN");
    document.getElementById("statSpan").textContent = `${state.yearStart}–${state.yearEnd}`;
    document.getElementById("listCount").textContent = total.toLocaleString("vi-VN");

    const activeFilters = [];
    if (state.yearStart > (DATA.meta.minYear || 1884) || state.yearEnd < (DATA.meta.maxYear || 2026)) {
      activeFilters.push(`${state.yearStart}–${state.yearEnd}`);
    }
    if (state.siteQuery) {
      activeFilters.push(`📍 ${state.siteQuery.radiusKm}km`);
    }
    if (state.impacts.size < 3) activeFilters.push("Tác động");
    if (state.scaleMode === "beaufort30") {
      if (state.bft30Tiers.size < BEAUFORT30_TIERS.length || state.bft30Min > 0 || state.bft30Max < 30) {
        activeFilters.push(`Bft30 C${state.bft30Min}–${state.bft30Max}${state.bft30UseLifetime ? " (đỉnh)" : ""}`);
      }
    } else if (state.scaleMode === "beaufort") {
      if (state.bftTiers.size < BEAUFORT_TIERS.length) activeFilters.push("Cấp Beaufort");
    } else if (state.cats.size < 8) {
      activeFilters.push("Cấp SSHS");
    }
    if (state.regions.size < 5) activeFilters.push("Vùng");
    if (state.months.size < 12) activeFilters.push("Tháng");

    document.getElementById("activeFilterBadge").textContent = activeFilters.length
      ? `Lọc: ${activeFilters.join(" • ")}`
      : "Đang xem toàn bộ lịch sử";
  }

  // --------------------------------------------------------------------------
  // Storm List Rendering (Progressive Pagination)
  // --------------------------------------------------------------------------
  function renderStormList() {
    const container = document.getElementById("stormList");
    container.innerHTML = "";

    if (!state.filtered.length) {
      container.innerHTML = `<div style="padding:28px 14px;text-align:center;color:var(--text-secondary);">
        Không có cơn bão nào khớp với bộ lọc hiện tại.<br/>
        <button class="btn btn-sm" style="margin-top:10px;" onclick="document.getElementById('btnResetFilters').click()">↺ Đặt lại bộ lọc</button>
      </div>`;
      return;
    }

    const slice = state.filtered.slice(0, state.renderedListCount);
    const frag = document.createDocumentFragment();

    slice.forEach((s) => {
      const disp = getStormDisplay(s);
      const imp = IMPACT_LABELS[s.impact] || IMPACT_LABELS.outer;
      const card = document.createElement("div");
      card.className = "storm-card" + (s.id === state.selectedId ? " selected" : "");
      card.style.borderLeftColor = disp.color;
      card.dataset.id = s.id;

      const windText = s.vnW != null
        ? (state.scaleMode === "sshs"
            ? `${ktToMs(s.vnW)} m/s (${ktToKmh(s.vnW)} km/h)`
            : `${ktToMs10(s.vnW)} m/s (${ktToKmh10(s.vnW)} km/h)`)
        : "Chưa rõ gió";
      const presText = s.minP != null ? `${s.minP} hPa` : "";
      const gustText = s.vnW != null ? `⚡ Giật 3s: ${ktToGust3sMs(s.vnW)} m/s` : "";
      const siteInfo = s._siteDist != null ? ` • Cách điểm ${s._siteDist} km` : "";

      card.innerHTML = `
        <div class="storm-card-top">
          <div class="storm-name-group">
            <span class="storm-name">${s.name}</span>
            <span class="storm-year-badge">${s.year}</span>
          </div>
          <span class="cat-badge" style="background:${disp.color}">${disp.badge}</span>
        </div>
        <div class="storm-card-sub">
          <span>📍 ${s.province} (${s.region})</span>
          <span style="font-weight:600;color:#e2e8f0;">${windText}</span>
        </div>
        <div class="storm-card-meta">
          <span class="impact-tag ${imp.cls}">${imp.text}</span>
          <span>📅 ${s.closestDate}</span>
          ${gustText ? `<span style="color:#fbbf24;font-weight:600;">${gustText}</span>` : ""}
          ${presText ? `<span>⏱ ${presText}</span>` : ""}
          ${siteInfo ? `<span style="color:var(--accent);">${siteInfo}</span>` : ""}
        </div>
      `;

      card.addEventListener("click", () => selectStorm(s.id, true));
      frag.appendChild(card);
    });

    container.appendChild(frag);

    if (state.filtered.length > state.renderedListCount) {
      const moreWrap = document.createElement("div");
      moreWrap.className = "load-more-wrap";
      const remaining = state.filtered.length - state.renderedListCount;
      const btn = document.createElement("button");
      btn.className = "btn btn-sm";
      btn.textContent = `Tải thêm (${Math.min(100, remaining)} / còn ${remaining} trận bão)`;
      btn.addEventListener("click", () => {
        state.renderedListCount += 100;
        renderStormList();
      });
      moreWrap.appendChild(btn);
      container.appendChild(moreWrap);
    }
  }

  // --------------------------------------------------------------------------
  // Map Track Rendering (High-Performance Canvas)
  // --------------------------------------------------------------------------
  function renderMapTracks() {
    tracksLayer.clearLayers();
    if (!state.showTracks) return;

    const count = state.filtered.length;
    const hasSelected = Boolean(state.selectedId);
    const baseOpacity = hasSelected
      ? 0.14
      : count > 400
      ? 0.34
      : count > 120
      ? 0.52
      : 0.78;
    const baseWeight = count > 400 ? 1.4 : count > 120 ? 1.8 : 2.4;

    // Draw weaker storms first so strong typhoons sit cleanly on top
    const ordered = [...state.filtered].sort((a, b) => (a.vnW ?? -1) - (b.vnW ?? -1));

    for (let i = 0; i < ordered.length; i++) {
      const s = ordered[i];
      if (s.id === state.selectedId) continue;

      const latlngs = s.pts.map((p) => [p[0], p[1]]);
      const disp = getStormDisplay(s);
      const color = disp.color;
      const line = L.polyline(latlngs, {
        renderer: canvasRenderer,
        color,
        weight: disp.isStrong ? baseWeight + 0.5 : baseWeight,
        opacity: disp.isStrong && !hasSelected ? Math.min(0.9, baseOpacity + 0.2) : baseOpacity,
      });

      line.on("mouseover", function (e) {
        this.setStyle({ weight: 4, opacity: 1, color: "#ffffff" });
        const capHover = state.scaleMode === "beaufort30" ? formatBft30Full(ktToBft30(s.vnW)) : formatCapFull(s.vnCap);
        const windStr = s.vnW != null
          ? `${capHover}<br/>• Gió 10p: <strong>${ktToMs10(s.vnW)} m/s</strong> (${ktToKmh10(s.vnW)} km/h)<br/>• Gió giật 3s (V₃ₛ): <strong style="color:#fbbf24;">${ktToGust3sMs(s.vnW)} m/s</strong> (${ktToGust3sKmh(s.vnW)} km/h)<br/>• Gió 1p: <strong>${ktToMs(s.vnW)} m/s</strong> (${(CAT_INFO[s.vnCat] || CAT_INFO["-2"]).short})`
          : "N/A";
        this.bindTooltip(
          `<div style="font-weight:700;font-size:12.5px;color:#38bdf8;">${s.name} (${s.year})</div>
           <div>📅 ${s.closestDate} • 📍 ${s.province}</div>
           <div>💨 Gió gần VN: ${windStr}</div>
           ${s.minP ? `<div>🌡️ Áp suất tâm: <strong>${s.minP} hPa</strong></div>` : ""}
           <div style="color:#94a3b8;font-size:10.5px;margin-top:2px;">Nhấn để xem quỹ đạo chi tiết & mô phỏng</div>`,
          { sticky: true, className: "typhoon-tooltip", direction: "top" }
        ).openTooltip(e.latlng);
      });

      line.on("mouseout", function () {
        this.setStyle({
          color,
          weight: disp.isStrong ? baseWeight + 0.5 : baseWeight,
          opacity: disp.isStrong && !hasSelected ? Math.min(0.9, baseOpacity + 0.2) : baseOpacity,
        });
        this.closeTooltip();
      });

      line.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        selectStorm(s.id, false);
      });

      line.addTo(tracksLayer);
    }
  }

  // --------------------------------------------------------------------------
  // Storm Density Grid Overlay (0.75° cells)
  // --------------------------------------------------------------------------
  function renderDensityGrid() {
    densityLayer.clearLayers();
    if (!state.showDensity) return;

    const step = 0.75;
    const grid = new Map();

    state.filtered.forEach((s) => {
      const visited = new Set();
      s.pts.forEach((p) => {
        if (p[0] < 4 || p[0] > 27 || p[1] < 99 || p[1] > 125) return;
        const r = Math.floor(p[0] / step);
        const c = Math.floor(p[1] / step);
        const key = `${r},${c}`;
        if (!visited.has(key)) {
          visited.add(key);
          grid.set(key, (grid.get(key) || 0) + 1);
        }
      });
    });

    let maxVal = 1;
    grid.forEach((v) => {
      if (v > maxVal) maxVal = v;
    });

    grid.forEach((cnt, key) => {
      const [r, c] = key.split(",").map(Number);
      const ratio = cnt / maxVal;
      const color =
        ratio > 0.75 ? "#ef4444" :
        ratio > 0.50 ? "#f97316" :
        ratio > 0.28 ? "#eab308" :
        ratio > 0.12 ? "#22c55e" : "#38bdf8";

      const rect = L.rectangle(
        [[r * step, c * step], [(r + 1) * step, (c + 1) * step]],
        {
          renderer: canvasRenderer,
          stroke: false,
          fillColor: color,
          fillOpacity: Math.max(0.18, Math.min(0.68, 0.15 + ratio * 0.58)),
        }
      );
      rect.bindTooltip(
        `<strong>Mật độ đi qua ô lưới</strong><br/>Số trận bão: <strong>${cnt}</strong> (${Math.round(ratio * 100)}% đỉnh)`,
        { sticky: true, className: "typhoon-tooltip" }
      );
      rect.addTo(densityLayer);
    });
  }

  // --------------------------------------------------------------------------
  // Selected Storm Detail + Color-Segmented Track + Playback
  // --------------------------------------------------------------------------
  let profileChart = null;

  function selectStorm(id, fitBounds = true) {
    const storm = STORM_BY_ID.get(id);
    if (!storm) return;

    stopPlayback();
    state.selectedId = id;
    state.playIdx = 0;

    // Highlight card in sidebar
    document.querySelectorAll(".storm-card.selected").forEach((el) => el.classList.remove("selected"));
    const activeCard = document.querySelector(`.storm-card[data-id="${id}"]`);
    if (activeCard) activeCard.classList.add("selected");

    renderMapTracks();
    renderSelectedTrack(storm, fitBounds);
    openDetailDrawer(storm);
  }

  function clearSelection() {
    stopPlayback();
    state.selectedId = null;
    selectedLayer.clearLayers();
    playbackLayer.clearLayers();
    document.getElementById("detailDrawer").classList.remove("open");
    document.querySelectorAll(".storm-card.selected").forEach((el) => el.classList.remove("selected"));
    renderMapTracks();
  }

  function renderSelectedTrack(storm, fitBounds) {
    selectedLayer.clearLayers();
    playbackLayer.clearLayers();

    const pts = storm.pts;
    if (!pts.length) return;

    // Outer white glow polyline for contrast over satellite imagery
    L.polyline(
      pts.map((p) => [p[0], p[1]]),
      { color: "#ffffff", weight: 7, opacity: 0.45, interactive: false }
    ).addTo(selectedLayer);

    // Intensity-colored segments
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const segW = a[2] != null ? a[2] : b[2];
      L.polyline(
        [[a[0], a[1]], [b[0], b[1]]],
        { color: getPointColor(segW), weight: 4.2, opacity: 0.98, interactive: false }
      ).addTo(selectedLayer);
    }

    // Track fix nodes
    pts.forEach((p, idx) => {
      const col = getPointColor(p[2]);
      const isEdge = idx === 0 || idx === pts.length - 1;
      const m = L.circleMarker([p[0], p[1]], {
        radius: isEdge ? 6 : 4.2,
        color: "#0b1120",
        weight: 1.4,
        fillColor: col,
        fillOpacity: 1,
      });

      const cap = state.scaleMode === "beaufort30" ? ktToBft30(p[2]) : ktToVnCap(p[2]);
      const capLabel = state.scaleMode === "beaufort30" ? formatBft30Full(cap) : formatCapFull(cap);
      const sshsShort = (CAT_INFO[windCat(p[2])] || CAT_INFO["-2"]).short;
      const wStr = p[2] != null
        ? `<strong>${capLabel}</strong><br/>• Gió 10p (Beaufort): <strong>${ktToMs10(p[2])} m/s</strong> (${ktToKmh10(p[2])} km/h)<br/>• Gió giật 3s (V₃ₛ): <strong style="color:#fbbf24;">${ktToGust3sMs(p[2])} m/s</strong> (${ktToGust3sKmh(p[2])} km/h)<br/>• Gió 1p (SSHS ${sshsShort}): <strong>${ktToMs(p[2])} m/s</strong> (${ktToKmh(p[2])} km/h • ${p[2]} kt)`
        : "Không có số liệu gió";
      const pStr = p[3] != null ? `${p[3]} hPa` : "N/A";
      const radStr = p[5] ? `<br/>🌀 Bán kính gió cấp 8 (R34): ~${p[5]} km` : "";

      m.bindTooltip(
        `<div style="font-weight:700;color:${col};">${storm.name} (${storm.year}) — ${p[4]}:00 UTC</div>
         <div>📍 ${p[0].toFixed(2)}°N, ${p[1].toFixed(2)}°E</div>
         <div>💨 ${wStr}</div>
         <div>🌡️ Áp suất tâm: <strong>${pStr}</strong>${radStr}</div>`,
        { className: "typhoon-tooltip", direction: "top" }
      );
      m.on("click", () => setPlaybackIndex(storm, idx));
      m.addTo(selectedLayer);
    });

    // Genesis label
    const first = pts[0];
    L.marker([first[0], first[1]], {
      interactive: false,
      icon: L.divIcon({
        className: "",
        html: `<div style="background:#0f172a;color:#38bdf8;border:1px solid #38bdf8;font-size:10px;font-weight:700;padding:1px 6px;border-radius:999px;white-space:nowrap;transform:translate(-50%,-150%);">Khởi phát ${first[4].slice(5, 10)}</div>`,
        iconSize: [0, 0],
      }),
    }).addTo(selectedLayer);

    // Initialize eye marker at peak near VN (or start)
    let bestIdx = 0;
    let bestW = -1;
    pts.forEach((p, idx) => {
      if (p[2] != null && p[2] > bestW) {
        bestW = p[2];
        bestIdx = idx;
      }
    });
    setPlaybackIndex(storm, bestIdx);

    if (fitBounds) {
      const bounds = L.latLngBounds(pts.map((p) => [p[0], p[1]]));
      map.fitBounds(bounds, { paddingTopLeft: [40, 40], paddingBottomRight: [400, 50], maxZoom: 8 });
    }
  }

  function setPlaybackIndex(storm, idx) {
    if (!storm || !storm.pts.length) return;
    idx = Math.max(0, Math.min(storm.pts.length - 1, idx));
    state.playIdx = idx;
    const p = storm.pts[idx];
    const col = getPointColor(p[2]);

    playbackLayer.clearLayers();

    // Real wind field radii if available in IBTrACS
    if (p[5] && p[5] > 0) {
      L.circle([p[0], p[1]], {
        radius: p[5] * 1000,
        color: "#f59e0b",
        weight: 1.2,
        dashArray: "5,5",
        fillColor: "#f59e0b",
        fillOpacity: 0.1,
        interactive: false,
      }).addTo(playbackLayer);
    }
    if (p[6] && p[6] > 0) {
      L.circle([p[0], p[1]], {
        radius: p[6] * 1000,
        color: "#ef4444",
        weight: 1.5,
        fillColor: "#ef4444",
        fillOpacity: 0.18,
        interactive: false,
      }).addTo(playbackLayer);
    }

    // Spinning typhoon eye SVG marker
    const svg = `<svg class="typhoon-spinner" viewBox="0 0 64 64" fill="none">
      <circle cx="32" cy="32" r="9" fill="${col}" stroke="#ffffff" stroke-width="2.5"/>
      <path d="M32 6 C47 6 56 18 52 32 C49 21 41 16 32 16 Z" fill="${col}" opacity="0.95"/>
      <path d="M32 58 C17 58 8 46 12 32 C15 43 23 48 32 48 Z" fill="${col}" opacity="0.95"/>
      <path d="M58 32 C58 47 46 56 32 52 C43 49 48 41 48 32 Z" fill="${col}" opacity="0.7"/>
      <path d="M6 32 C6 17 18 8 32 12 C21 15 16 23 16 32 Z" fill="${col}" opacity="0.7"/>
    </svg>`;

    L.marker([p[0], p[1]], {
      interactive: false,
      zIndexOffset: 1000,
      icon: L.divIcon({
        className: "typhoon-eye-marker",
        html: svg,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      }),
    }).addTo(playbackLayer);

    // Update UI playback readout
    const slider = document.getElementById("playbackSlider");
    slider.max = storm.pts.length - 1;
    slider.value = idx;

    document.getElementById("pbTime").textContent = `${p[4]}:00`;
    document.getElementById("pbCoord").textContent = `${p[0].toFixed(2)}°N, ${p[1].toFixed(2)}°E`;
    document.getElementById("pbWind").textContent = p[2] != null
      ? `${ktToMs10(p[2])} m/s • ${ktToKmh10(p[2])} km/h`
      : "Chưa rõ";
    const pbGustEl = document.getElementById("pbGust");
    if (pbGustEl) {
      pbGustEl.textContent = p[2] != null
        ? `${ktToGust3sMs(p[2])} m/s • ${ktToGust3sKmh(p[2])} km/h`
        : "Chưa rõ";
    }
    const pbCapStr = state.scaleMode === "beaufort30" ? formatBft30(ktToBft30(p[2])) : formatCap(ktToVnCap(p[2]));
    document.getElementById("pbPres").textContent = `${p[3] != null ? p[3] + " hPa" : "—"} • ${pbCapStr}`;

    // Highlight active row in track table
    const tbody = document.getElementById("trackTableBody");
    tbody.querySelectorAll("tr.active-row").forEach((r) => r.classList.remove("active-row"));
    const row = tbody.children[idx];
    if (row) {
      row.classList.add("active-row");
    }
  }

  function togglePlayback() {
    const storm = STORM_BY_ID.get(state.selectedId);
    if (!storm) return;

    if (state.playing) {
      stopPlayback();
      return;
    }

    if (state.playIdx >= storm.pts.length - 1) {
      state.playIdx = 0;
    }
    state.playing = true;
    document.getElementById("btnPlayPause").textContent = "⏸ Tạm dừng";

    const tick = () => {
      if (!state.playing) return;
      setPlaybackIndex(storm, state.playIdx);
      if (state.playIdx >= storm.pts.length - 1) {
        stopPlayback();
        return;
      }
      state.playIdx++;
      state.playTimer = setTimeout(tick, Math.round(700 / state.playSpeed));
    };
    tick();
  }

  function stopPlayback() {
    state.playing = false;
    clearTimeout(state.playTimer);
    const btn = document.getElementById("btnPlayPause");
    if (btn) btn.textContent = "▶ Chạy";
  }

  function openDetailDrawer(storm) {
    const drawer = document.getElementById("detailDrawer");
    drawer.classList.add("open");

    const disp = getStormDisplay(storm);
    const imp = IMPACT_LABELS[storm.impact] || IMPACT_LABELS.outer;

    document.getElementById("detailName").textContent = `${storm.name} (${storm.year})`;
    const badge = document.getElementById("detailBadge");
    badge.textContent = disp.badge;
    badge.style.background = disp.color;

    document.getElementById("detailSubtitle").textContent = `IBTrACS ID: ${storm.id} • ${storm.start} → ${storm.end}`;

    const noteBox = document.getElementById("detailNoteBox");
    if (storm.note) {
      noteBox.style.display = "block";
      noteBox.textContent = `⭐ ${storm.note}`;
    } else {
      noteBox.style.display = "none";
    }

    const vnCapTxt = state.scaleMode === "beaufort30" ? formatBft30(ktToBft30(storm.vnW)) : formatCap(storm.vnCap);
    const maxCapTxt = state.scaleMode === "beaufort30" ? formatBft30(ktToBft30(storm.maxW)) : formatCap(storm.maxCap);
    const vnGustCapTxt = storm.vnW != null
      ? (state.scaleMode === "beaufort30" ? formatBft30(ktToBft30(storm.vnW * GUST_3S_FROM_10M)) : formatCap(ktToVnCap(storm.vnW * GUST_3S_FROM_10M)))
      : "";
    const maxGustCapTxt = storm.maxW != null
      ? (state.scaleMode === "beaufort30" ? formatBft30(ktToBft30(storm.maxW * GUST_3S_FROM_10M)) : formatCap(ktToVnCap(storm.maxW * GUST_3S_FROM_10M)))
      : "";

    document.getElementById("detailVnWind").textContent = storm.vnW != null
      ? `${ktToMs10(storm.vnW)} m/s • ${vnCapTxt}`
      : "Chưa rõ";
    document.getElementById("detailVnWindSub").textContent = storm.vnW != null
      ? `10p: ${ktToKmh10(storm.vnW)} km/h | 1p: ${ktToMs(storm.vnW)} m/s (${(CAT_INFO[storm.vnCat] || CAT_INFO["-2"]).short})`
      : "Dữ liệu lịch sử thiếu vận tốc gió";

    document.getElementById("detailVnGust").textContent = storm.vnW != null
      ? `${ktToGust3sMs(storm.vnW)} m/s`
      : "Chưa rõ";
    document.getElementById("detailVnGustSub").textContent = storm.vnW != null
      ? `${ktToGust3sKmh(storm.vnW)} km/h • Giật ${vnGustCapTxt} (1.38×V₁₀ₚ)`
      : "WMO TD-1555 / địa hình B";

    document.getElementById("detailMaxWind").textContent = storm.maxW != null
      ? `${ktToMs10(storm.maxW)} m/s • ${maxCapTxt}`
      : "Chưa rõ";
    document.getElementById("detailMaxWindSub").textContent = storm.maxW != null
      ? `10p: ${ktToKmh10(storm.maxW)} km/h | 1p: ${ktToMs(storm.maxW)} m/s (${(CAT_INFO[storm.cat] || CAT_INFO["-2"]).short})`
      : "N/A";

    document.getElementById("detailMaxGust").textContent = storm.maxW != null
      ? `${ktToGust3sMs(storm.maxW)} m/s`
      : "Chưa rõ";
    document.getElementById("detailMaxGustSub").textContent = storm.maxW != null
      ? `${ktToGust3sKmh(storm.maxW)} km/h • Giật ${maxGustCapTxt} (1.38×V₁₀ₚ)`
      : "N/A";

    document.getElementById("detailMinPres").textContent = storm.minP != null ? `${storm.minP} hPa` : "N/A";
    document.getElementById("detailDates").textContent = `Gần VN nhất: ${storm.closestDate}`;

    document.getElementById("detailProvince").textContent = `${storm.province} (${storm.region})`;
    document.getElementById("detailImpact").textContent = `${imp.text} • min ${storm.minDist} km`;

    // Track Table
    document.getElementById("detailPtCount").textContent = `${storm.pts.length} mốc`;
    const tbody = document.getElementById("trackTableBody");
    tbody.innerHTML = "";
    storm.pts.forEach((p, idx) => {
      const tr = document.createElement("tr");
      const col = getPointColor(p[2]);
      const capStr = p[2] != null
        ? (state.scaleMode === "beaufort30" ? formatBft30(ktToBft30(p[2])) : state.scaleMode === "beaufort" ? formatCap(ktToVnCap(p[2])) : (CAT_INFO[windCat(p[2])] || CAT_INFO["-2"]).short)
        : "—";
      const msVal = p[2] != null ? (state.scaleMode === "sshs" ? ktToMs(p[2]) : ktToMs10(p[2])) : "—";
      const gustVal = p[2] != null ? ktToGust3sMs(p[2]) : "—";
      tr.innerHTML = `
        <td>${p[4].slice(5)}h</td>
        <td>${p[0].toFixed(2)}</td>
        <td>${p[1].toFixed(2)}</td>
        <td style="color:${col};font-weight:700;">${msVal}</td>
        <td style="color:#fbbf24;font-weight:600;">${gustVal}</td>
        <td style="color:${col};font-weight:600;">${capStr}</td>
        <td>${p[3] != null ? p[3] : "—"}</td>
      `;
      tr.addEventListener("click", () => {
        stopPlayback();
        setPlaybackIndex(storm, idx);
        map.panTo([p[0], p[1]], { animate: true });
      });
      tbody.appendChild(tr);
    });

    // Update external reference links for this storm (Zoom Earth, Digital Typhoon, Windy)
    const slugName = (storm.name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const zeLink = document.getElementById("linkZoomEarth");
    if (zeLink) {
      zeLink.href = slugName && slugName !== "unnamed"
        ? `https://zoom.earth/storms/${slugName}-${storm.year}/`
        : `https://zoom.earth/storms/`;
    }
    const dtLink = document.getElementById("linkDigitalTyphoon");
    if (dtLink) {
      dtLink.href = storm.year >= 1951
        ? `https://agora.ex.nii.ac.jp/digital-typhoon/year/wnp/${storm.year}.html.en`
        : `https://agora.ex.nii.ac.jp/digital-typhoon/`;
    }
    const wLink = document.getElementById("linkWindy");
    if (wLink && storm.pts.length) {
      const midPt = storm.pts[Math.floor(storm.pts.length / 2)];
      wLink.href = `https://www.windy.com/-Hurricane-tracker/hurricanes?${midPt[0].toFixed(2)},${midPt[1].toFixed(2)},6`;
    }

    renderStormProfileChart(storm);
  }

  function renderStormProfileChart(storm) {
    const ctx = document.getElementById("stormProfileChart").getContext("2d");
    if (profileChart) profileChart.destroy();

    const is1Min = state.scaleMode === "sshs";
    const titleEl = document.getElementById("profileChartTitle");
    if (titleEl) {
      titleEl.textContent = is1Min
        ? "Biểu đồ gió 1p (m/s) & áp suất (hPa)"
        : "Biểu đồ gió 10p (m/s) & áp suất (hPa)";
    }

    const labels = storm.pts.map((p) => p[4].slice(5, 13));
    const windsMs = storm.pts.map((p) =>
      p[2] != null ? Number(is1Min ? ktToMs(p[2]) : ktToMs10(p[2])) : null
    );
    const gustsMs = storm.pts.map((p) =>
      p[2] != null ? Number(ktToGust3sMs(p[2])) : null
    );
    const press = storm.pts.map((p) => (p[3] != null ? p[3] : null));

    profileChart = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: is1Min ? "Gió 1p (m/s)" : "Gió 10p (m/s)",
            data: windsMs,
            borderColor: "#38bdf8",
            backgroundColor: "rgba(56, 189, 248, 0.16)",
            fill: true,
            tension: 0.3,
            pointRadius: 2,
            yAxisID: "y",
          },
          {
            label: "Giật 3s (m/s)",
            data: gustsMs,
            borderColor: "#fbbf24",
            borderDash: [3, 2],
            fill: false,
            tension: 0.3,
            pointRadius: 1.5,
            yAxisID: "y",
          },
          {
            label: "Áp suất (hPa)",
            data: press,
            borderColor: "#f43f5e",
            borderDash: [4, 3],
            fill: false,
            tension: 0.3,
            pointRadius: 1.5,
            yAxisID: "y1",
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { labels: { color: "#cbd5e1", boxWidth: 10, font: { size: 9.5 } } },
          tooltip: {
            callbacks: {
              label: (ctxItem) => {
                if (ctxItem.datasetIndex <= 1 && ctxItem.parsed.y != null) {
                  const ms = ctxItem.parsed.y;
                  return `${ctxItem.dataset.label}: ${ms.toFixed(1)} m/s (${Math.round(ms * 3.6)} km/h)`;
                }
                return `${ctxItem.dataset.label}: ${ctxItem.parsed.y} hPa`;
              },
            },
          },
        },
        scales: {
          x: {
            ticks: { color: "#94a3b8", maxTicksLimit: 6, font: { size: 9.5 } },
            grid: { color: "rgba(148,163,184,0.1)" },
          },
          y: {
            position: "left",
            ticks: { color: "#38bdf8", font: { size: 9.5 } },
            grid: { color: "rgba(148,163,184,0.1)" },
          },
          y1: {
            position: "right",
            reverse: true,
            ticks: { color: "#fda4af", font: { size: 9.5 } },
            grid: { drawOnChartArea: false },
          },
        },
      },
    });
  }

  // --------------------------------------------------------------------------
  // Site Radius Query Tool (Click on Map or Enter Coordinates)
  // --------------------------------------------------------------------------
  function applySiteQuery(lat, lon, radiusKm, label) {
    // Auto-clear name search if active so site radius queries don't unexpectedly return 0
    if (state.search) {
      state.search = "";
      const sInput = document.getElementById("searchInput");
      if (sInput) sInput.value = "";
      const cBtn = document.getElementById("btnClearSearch");
      if (cBtn) cBtn.classList.remove("visible");
    }
    state.siteQuery = { lat, lon, radiusKm, label: label || `${lat.toFixed(2)}°N, ${lon.toFixed(2)}°E` };
    document.getElementById("siteLat").value = lat.toFixed(3);
    document.getElementById("siteLon").value = lon.toFixed(3);
    document.getElementById("siteRadius").value = radiusKm;
    document.getElementById("siteRadiusVal").textContent = `${radiusKm} km`;

    siteLayer.clearLayers();
    L.circle([lat, lon], {
      radius: radiusKm * 1000,
      color: "#38bdf8",
      weight: 2,
      dashArray: "6,5",
      fillColor: "#38bdf8",
      fillOpacity: 0.12,
    }).addTo(siteLayer);

    L.circleMarker([lat, lon], {
      radius: 7,
      color: "#ffffff",
      weight: 2,
      fillColor: "#f43f5e",
      fillOpacity: 1,
    })
      .bindTooltip(`📍 ${state.siteQuery.label} (R = ${radiusKm} km)`, { permanent: true, direction: "top", className: "typhoon-tooltip" })
      .addTo(siteLayer);

    map.setView([lat, lon], radiusKm <= 100 ? 8 : 7, { animate: true });
    applyFilters();
    showToast(`Đã lọc ${state.filtered.length} trận bão đi qua bán kính ${radiusKm} km quanh ${state.siteQuery.label}`);
  }

  function clearSiteQuery() {
    state.siteQuery = null;
    state.pickingSite = false;
    map.getContainer().style.cursor = "";
    document.getElementById("btnPickOnMap").classList.remove("btn-active");
    siteLayer.clearLayers();
    document.getElementById("siteStatsCard").style.display = "none";
    applyFilters();
  }

  function updateSiteKPIs() {
    const sq = state.siteQuery;
    const card = document.getElementById("siteStatsCard");
    if (!sq) {
      card.style.display = "none";
      return;
    }
    card.style.display = "block";
    document.getElementById("siteNameTag").textContent = `${sq.label} • R=${sq.radiusKm}km`;

    const spanYears = Math.max(1, state.yearEnd - state.yearStart + 1);
    const cnt = state.filtered.length;
    document.getElementById("kpiSiteCount").textContent = cnt;
    document.getElementById("kpiSiteRate").textContent = `${(cnt / spanYears).toFixed(2)} cơn/năm`;

    let maxW = null, maxStorm = null, minP = null, typhoons = 0;
    state.filtered.forEach((s) => {
      const w = s._siteWind ?? s.vnW;
      if (w != null && (maxW == null || w > maxW)) {
        maxW = w;
        maxStorm = s;
      }
      if (s.minP != null && (minP == null || s.minP < minP)) minP = s.minP;
      if (s.vnCat >= 1) typhoons++;
    });

    document.getElementById("kpiSiteMaxWind").textContent = maxW != null
      ? `${ktToMs10(maxW)} m/s`
      : "N/A";
    document.getElementById("kpiSiteMaxStorm").textContent = maxStorm
      ? `${ktToKmh10(maxW)} km/h • ${maxStorm.name} (${maxStorm.year}) • ${state.scaleMode === "beaufort30" ? formatBft30(ktToBft30(maxW)) : formatCap(ktToVnCap(maxW))}`
      : "—";
    const gustEl = document.getElementById("kpiSiteMaxGust");
    if (gustEl) {
      gustEl.textContent = maxW != null ? `${ktToGust3sMs(maxW)} m/s` : "N/A";
    }
    const gustSubEl = document.getElementById("kpiSiteMaxGustSub");
    if (gustSubEl) {
      gustSubEl.textContent = maxW != null
        ? `${ktToGust3sKmh(maxW)} km/h (WMO / TCVN 1.38×V₁₀ₚ)`
        : "WMO / địa hình B";
    }
    document.getElementById("kpiSiteMinPres").textContent = minP != null ? `${minP}` : "N/A";
    document.getElementById("kpiSiteTyphoon").textContent = typhoons;
  }

  map.on("click", (e) => {
    if (state.pickingSite) {
      state.pickingSite = false;
      map.getContainer().style.cursor = "";
      document.getElementById("btnPickOnMap").classList.remove("btn-active");
      const r = Number(document.getElementById("siteRadius").value) || 100;
      applySiteQuery(e.latlng.lat, e.latlng.lng, r);
    }
  });

  // --------------------------------------------------------------------------
  // Analytics Dashboard Modal
  // --------------------------------------------------------------------------
  let chartYear = null, chartMonth = null, chartRegion = null, chartBeaufort = null;

  function openAnalytics() {
    document.getElementById("analyticsModal").classList.add("open");
    const list = state.filtered;
    const spanYears = Math.max(1, state.yearEnd - state.yearStart + 1);

    const landfalls = list.filter((s) => s.impact === "landfall").length;
    const supers = list.filter((s) => s.cat >= 4).length;

    const byYear = new Map();
    const byMonth = new Array(12).fill(0);
    const byRegion = {
      "Bắc Bộ": 0,
      "Bắc Trung Bộ": 0,
      "Trung Trung Bộ": 0,
      "Nam Trung Bộ": 0,
      "Nam Bộ": 0,
    };

    list.forEach((s) => {
      byYear.set(s.year, (byYear.get(s.year) || 0) + 1);
      if (s.month >= 1 && s.month <= 12) byMonth[s.month - 1]++;
      if (byRegion[s.region] !== undefined) byRegion[s.region]++;
    });

    let peakYear = "—", peakCount = 0;
    byYear.forEach((c, y) => {
      if (c > peakCount) {
        peakCount = c;
        peakYear = y;
      }
    });

    document.getElementById("anTotal").textContent = list.length.toLocaleString("vi-VN");
    document.getElementById("anAvgYear").textContent = `TB ${(list.length / spanYears).toFixed(1)} cơn / năm`;
    document.getElementById("anLandfall").textContent = landfalls.toLocaleString("vi-VN");
    document.getElementById("anLandfallPct").textContent = list.length
      ? `${((landfalls / list.length) * 100).toFixed(1)}% tổng số`
      : "0%";
    document.getElementById("anSuper").textContent = supers;
    document.getElementById("anPeakYear").textContent = peakYear;
    document.getElementById("anPeakYearCount").textContent = `${peakCount} trận bão`;

    // Annual Chart
    const years = [];
    const counts = [];
    for (let y = state.yearStart; y <= state.yearEnd; y++) {
      years.push(y);
      counts.push(byYear.get(y) || 0);
    }
    const ma10 = counts.map((_, idx) => {
      const start = Math.max(0, idx - 9);
      const slice = counts.slice(start, idx + 1);
      return +(slice.reduce((a, b) => a + b, 0) / slice.length).toFixed(2);
    });

    if (chartYear) chartYear.destroy();
    chartYear = new Chart(document.getElementById("chartByYear").getContext("2d"), {
      type: "bar",
      data: {
        labels: years,
        datasets: [
          { label: "Số cơn bão", data: counts, backgroundColor: "rgba(56, 189, 248, 0.55)", borderRadius: 2 },
          { label: "Trung bình trượt 10 năm", data: ma10, type: "line", borderColor: "#f59e0b", borderWidth: 2, pointRadius: 0, tension: 0.35 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: "#cbd5e1", font: { size: 11 } } } },
        scales: {
          x: { ticks: { color: "#94a3b8", maxTicksLimit: 15 }, grid: { display: false } },
          y: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(148,163,184,0.12)" } },
        },
      },
    });

    // Monthly Chart
    if (chartMonth) chartMonth.destroy();
    chartMonth = new Chart(document.getElementById("chartByMonth").getContext("2d"), {
      type: "bar",
      data: {
        labels: ["T1", "T2", "T3", "T4", "T5", "T6", "T7", "T8", "T9", "T10", "T11", "T12"],
        datasets: [{
          label: "Số cơn bão",
          data: byMonth,
          backgroundColor: byMonth.map((_, i) => (i >= 6 && i <= 10 ? "#f97316" : "#38bdf8")),
          borderRadius: 4,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: "#cbd5e1" }, grid: { display: false } },
          y: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(148,163,184,0.12)" } },
        },
      },
    });

    // Region Chart
    if (chartRegion) chartRegion.destroy();
    chartRegion = new Chart(document.getElementById("chartByRegion").getContext("2d"), {
      type: "bar",
      data: {
        labels: Object.keys(byRegion),
        datasets: [{
          label: "Số cơn bão",
          data: Object.values(byRegion),
          backgroundColor: ["#38bdf8", "#22c55e", "#eab308", "#f97316", "#ec4899"],
          borderRadius: 5,
        }],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(148,163,184,0.12)" } },
          y: { ticks: { color: "#e2e8f0" }, grid: { display: false } },
        },
      },
    });

    // Beaufort Distribution Chart (17-level VN or 30-level Extended)
    if (chartBeaufort) chartBeaufort.destroy();
    const chartTitleEl = document.getElementById("chartBeaufortTitle");
    if (state.scaleMode === "beaufort30") {
      chartTitleEl.textContent = "Phân bố số trận bão theo Thang Beaufort 30 cấp mở rộng (Gần VN vs Đỉnh toàn đời)";
      const b30Order = [...BEAUFORT_30_LEVELS].reverse();
      const vnCounts = b30Order.map((lvl) => list.filter((s) => ktToBft30(s.vnW) === lvl.cap).length);
      const maxCounts = b30Order.map((lvl) => list.filter((s) => ktToBft30(s.maxW) === lvl.cap).length);
      chartBeaufort = new Chart(document.getElementById("chartByBeaufort").getContext("2d"), {
        type: "bar",
        data: {
          labels: b30Order.map((l) => `C${l.cap}`),
          datasets: [
            { label: "Khi gần Việt Nam", data: vnCounts, backgroundColor: b30Order.map((l) => l.color), borderRadius: 3 },
            { label: "Đỉnh toàn đời (trên biển)", data: maxCounts, backgroundColor: "rgba(217, 70, 239, 0.35)", borderColor: "#d946ef", borderWidth: 1, borderRadius: 3 },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { labels: { color: "#cbd5e1", font: { size: 11 } } } },
          scales: {
            x: { ticks: { color: "#cbd5e1", font: { size: 9.5 } }, grid: { display: false } },
            y: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(148,163,184,0.12)" } },
          },
        },
      });
    } else {
      chartTitleEl.textContent = "Phân bố số trận bão theo Thang bão Beaufort Việt Nam (cường độ khi gần VN)";
      const bftOrder = [...BEAUFORT_LEVELS].reverse();
      const bftCounts = bftOrder.map((lvl) => list.filter((s) => s.vnCap === lvl.cap).length);
      chartBeaufort = new Chart(document.getElementById("chartByBeaufort").getContext("2d"), {
        type: "bar",
        data: {
          labels: bftOrder.map((l) => l.name),
          datasets: [{
            label: "Số trận bão (khi gần VN)",
            data: bftCounts,
            backgroundColor: bftOrder.map((l) => l.color),
            borderRadius: 4,
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: "#cbd5e1", font: { size: 10.5 } }, grid: { display: false } },
            y: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(148,163,184,0.12)" } },
          },
        },
      });
    }

    // Top 15 strongest near Vietnam
    const top15 = [...list]
      .filter((s) => s.vnW != null)
      .sort((a, b) => b.vnW - a.vnW || (a.minP ?? 9999) - (b.minP ?? 9999))
      .slice(0, 15);

    const tbody = document.getElementById("topStormsBody");
    tbody.innerHTML = "";
    top15.forEach((s, idx) => {
      const tr = document.createElement("tr");
      const capTop = state.scaleMode === "beaufort30" ? formatBft30(ktToBft30(s.vnW)) : formatCap(s.vnCap);
      const dispTop = getStormDisplay(s);
      tr.innerHTML = `
        <td>${idx + 1}</td>
        <td style="font-weight:700;color:#f8fafc;">${s.name}</td>
        <td>${s.year}</td>
        <td>${s.closestDate}</td>
        <td>${s.province} (${s.region})</td>
        <td style="color:${dispTop.color};font-weight:700;">${ktToMs10(s.vnW)} m/s • ${ktToKmh10(s.vnW)} km/h</td>
        <td style="color:#fbbf24;font-weight:700;">${ktToGust3sMs(s.vnW)} m/s <span style="color:var(--text-muted);font-weight:400;">(${ktToGust3sKmh(s.vnW)} km/h)</span></td>
        <td>${capTop}</td>
        <td>${s.minP ?? "—"}</td>
      `;
      tr.addEventListener("click", () => {
        document.getElementById("analyticsModal").classList.remove("open");
        selectStorm(s.id, true);
      });
      tbody.appendChild(tr);
    });
  }

  // --------------------------------------------------------------------------
  // Export CSV / GeoJSON
  // --------------------------------------------------------------------------
  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportFilteredCSV() {
    const header = "IBTrACS_ID,Name,Year,Month,Closest_Date,Impact,Min_Dist_VN_km,Province,Region,VN_Wind_10min_ms,VN_Wind_10min_kmh,VN_Gust_3s_ms,VN_Gust_3s_kmh,VN_Wind_1min_ms,VN_Wind_1min_kt,Beaufort_17,Beaufort_30_VN,Beaufort_30_Max,Lifetime_Max_10min_ms,Lifetime_Gust_3s_ms,Lifetime_Max_1min_kt,Min_Pres_hPa\n";
    const rows = state.filtered.map((s) =>
      [
        s.id, `"${s.name}"`, s.year, s.month, s.closestDate, s.impact, s.minDist,
        `"${s.province}"`, `"${s.region}"`, ktToMs10(s.vnW) ?? "", ktToKmh10(s.vnW) ?? "",
        ktToGust3sMs(s.vnW) ?? "", ktToGust3sKmh(s.vnW) ?? "",
        ktToMs(s.vnW) ?? "", s.vnW ?? "", s.vnCap ?? "", ktToBft30(s.vnW) ?? "",
        ktToBft30(s.maxW) ?? "", ktToMs10(s.maxW) ?? "", ktToGust3sMs(s.maxW) ?? "", s.maxW ?? "", s.minP ?? "",
      ].join(",")
    );
    downloadFile(`vietnam_typhoons_${state.yearStart}_${state.yearEnd}.csv`, "\uFEFF" + header + rows.join("\n"), "text/csv;charset=utf-8");
    showToast(`Đã xuất ${state.filtered.length} trận bão ra file CSV`);
  }

  function exportGeoJSON(storms, filename) {
    const fc = {
      type: "FeatureCollection",
      features: storms.map((s) => ({
        type: "Feature",
        properties: {
          id: s.id,
          name: s.name,
          year: s.year,
          closestDate: s.closestDate,
          impact: s.impact,
          minDistKm: s.minDist,
          province: s.province,
          region: s.region,
          vnWindKt: s.vnW,
          vnWindKmh: ktToKmh(s.vnW),
          vnCap: s.vnCap,
          maxWindKt: s.maxW,
          minPresHpa: s.minP,
        },
        geometry: {
          type: "LineString",
          coordinates: s.pts.map((p) => [p[1], p[0]]),
        },
      })),
    };
    downloadFile(filename, JSON.stringify(fc, null, 2), "application/geo+json;charset=utf-8");
    showToast(`Đã xuất ${storms.length} quỹ đạo bão ra GeoJSON`);
  }

  function exportSingleStormCSV(storm) {
    const header = "Time_UTC,Lat_N,Lon_E,Wind_10min_ms,Wind_10min_kmh,Gust_3s_ms,Gust_3s_kmh,Wind_1min_ms,Wind_1min_kmh,Wind_1min_kt,Beaufort_17,Beaufort_30,Pres_hPa,R34_km,R64_km\n";
    const rows = storm.pts.map((p) =>
      [
        `"${p[4]}:00"`, p[0], p[1], ktToMs10(p[2]) ?? "", ktToKmh10(p[2]) ?? "",
        ktToGust3sMs(p[2]) ?? "", ktToGust3sKmh(p[2]) ?? "",
        ktToMs(p[2]) ?? "", ktToKmh(p[2]) ?? "", p[2] ?? "",
        ktToVnCap(p[2]) ?? "", ktToBft30(p[2]) ?? "", p[3] ?? "", p[5] ?? "", p[6] ?? "",
      ].join(",")
    );
    downloadFile(`typhoon_${storm.name}_${storm.year}.csv`, "\uFEFF" + header + rows.join("\n"), "text/csv;charset=utf-8");
    showToast(`Đã xuất tọa độ chi tiết bão ${storm.name} (${storm.year})`);
  }

  // --------------------------------------------------------------------------
  // Scale Switcher UI (Legend + Intensity Filter Chips + Beaufort Modal)
  // --------------------------------------------------------------------------
  function renderLegend() {
    const titleEl = document.getElementById("legendTitle");
    const itemsEl = document.getElementById("legendItems");
    itemsEl.innerHTML = "";

    if (state.scaleMode === "beaufort30") {
      titleEl.textContent = "Thang Beaufort 30 cấp (0–30)";
      BEAUFORT30_TIERS.filter((t) => t.key !== "-2").forEach((t) => {
        const div = document.createElement("div");
        div.className = "legend-item";
        div.innerHTML = `
          <span class="legend-left"><span class="legend-line" style="background:${t.color}"></span>${t.label}</span>
          <span class="legend-right">${t.range}</span>
        `;
        itemsEl.appendChild(div);
      });
    } else if (state.scaleMode === "beaufort") {
      titleEl.textContent = "Thang bão Beaufort 17 (VN)";
      BEAUFORT_TIERS.filter((t) => t.key !== "-2").forEach((t) => {
        const div = document.createElement("div");
        div.className = "legend-item";
        div.innerHTML = `
          <span class="legend-left"><span class="legend-line" style="background:${t.color}"></span>${t.label}</span>
          <span class="legend-right">${t.range}</span>
        `;
        itemsEl.appendChild(div);
      });
    } else {
      titleEl.textContent = "Thang Saffir-Simpson (SSHS)";
      [5, 4, 3, 2, 1, 0, -1].forEach((c) => {
        const info = CAT_INFO[c];
        const div = document.createElement("div");
        div.className = "legend-item";
        div.innerHTML = `
          <span class="legend-left"><span class="legend-line" style="background:${info.color}"></span>${info.label}</span>
          <span class="legend-right">${info.range}</span>
        `;
        itemsEl.appendChild(div);
      });
    }
  }

  function renderIntensityFilterChips() {
    const titleEl = document.getElementById("catFilterTitle");
    const wrap = document.getElementById("catFilters");
    const extras = document.getElementById("bft30FilterExtras");
    wrap.innerHTML = "";

    if (extras) {
      extras.style.display = state.scaleMode === "beaufort30" ? "flex" : "none";
      const minEl = document.getElementById("bft30Min");
      const maxEl = document.getElementById("bft30Max");
      if (minEl) minEl.value = state.bft30Min;
      if (maxEl) maxEl.value = state.bft30Max;
      document.querySelectorAll("#bft30RefSwitch .scale-btn").forEach((b) => {
        b.classList.toggle("active", (b.dataset.ref === "max") === state.bft30UseLifetime);
      });
    }

    if (state.scaleMode === "beaufort30") {
      titleEl.textContent = state.bft30UseLifetime ? "Beaufort 30 cấp (đỉnh toàn đời)" : "Beaufort 30 cấp (gần VN)";
      BEAUFORT30_TIERS.forEach((t) => {
        const btn = document.createElement("button");
        btn.className = "cat-chip" + (state.bft30Tiers.has(t.key) ? " active" : "");
        btn.dataset.tier = t.key;
        btn.innerHTML = `<span class="cat-dot" style="background:${t.color}"></span>${t.label}`;
        btn.addEventListener("click", () => {
          if (state.bft30Tiers.has(t.key)) {
            state.bft30Tiers.delete(t.key);
            btn.classList.remove("active");
          } else {
            state.bft30Tiers.add(t.key);
            btn.classList.add("active");
          }
          applyFilters();
        });
        wrap.appendChild(btn);
      });
    } else if (state.scaleMode === "beaufort") {
      titleEl.textContent = "Cấp bão Beaufort 17 (gần VN)";
      BEAUFORT_TIERS.forEach((t) => {
        const btn = document.createElement("button");
        btn.className = "cat-chip" + (state.bftTiers.has(t.key) ? " active" : "");
        btn.dataset.tier = t.key;
        btn.innerHTML = `<span class="cat-dot" style="background:${t.color}"></span>${t.label}`;
        btn.addEventListener("click", () => {
          if (state.bftTiers.has(t.key)) {
            state.bftTiers.delete(t.key);
            btn.classList.remove("active");
          } else {
            state.bftTiers.add(t.key);
            btn.classList.add("active");
          }
          applyFilters();
        });
        wrap.appendChild(btn);
      });
    } else {
      titleEl.textContent = "Cấp Saffir-Simpson (gần VN)";
      [5, 4, 3, 2, 1, 0, -1, -2].forEach((c) => {
        const info = CAT_INFO[c];
        const btn = document.createElement("button");
        btn.className = "cat-chip" + (state.cats.has(c) ? " active" : "");
        btn.dataset.cat = String(c);
        btn.innerHTML = `<span class="cat-dot" style="background:${info.color}"></span>${info.label}`;
        btn.addEventListener("click", () => {
          if (state.cats.has(c)) {
            state.cats.delete(c);
            btn.classList.remove("active");
          } else {
            state.cats.add(c);
            btn.classList.add("active");
          }
          applyFilters();
        });
        wrap.appendChild(btn);
      });
    }
  }

  function setScaleMode(mode) {
    if (state.scaleMode === mode) return;
    state.scaleMode = mode;
    if (mode === "beaufort30") state.bftModalTab = "30";
    else if (mode === "beaufort") state.bftModalTab = "17";
    document.querySelectorAll("#scaleSwitch .scale-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.scale === mode);
    });
    renderLegend();
    renderIntensityFilterChips();
    populateFamousStorms();
    applyFilters();
    if (state.selectedId) {
      const s = STORM_BY_ID.get(state.selectedId);
      if (s) {
        renderSelectedTrack(s, false);
        openDetailDrawer(s);
      }
    }
    const modeNames = {
      beaufort: "Thang bão Beaufort 17 cấp (Việt Nam)",
      beaufort30: "Thang bão Beaufort 30 cấp mở rộng (0–30)",
      sshs: "Thang Saffir-Simpson (Quốc tế)",
    };
    showToast(`Đã chuyển sang ${modeNames[mode] || mode}`);
  }

  function renderBeaufortModalTable() {
    const tab = state.bftModalTab;
    document.querySelectorAll("#bftModalTabs .scale-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.bfttab === tab);
    });

    const banner = document.getElementById("beaufortNoteBanner");
    const tbody = document.getElementById("beaufortTableBody");
    tbody.innerHTML = "";

    if (tab === "30") {
      banner.innerHTML = `<strong>Thang Beaufort 30 cấp mở rộng (Cấp 0 – Cấp 30):</strong> Cấp 0–17 theo chuẩn WMO &amp; QĐ 18/2021/QĐ-TTg Việt Nam; Cấp 18–30 ngoại suy liên tục theo công thức lũy thừa WMO <code>v = 0,836 × B<sup>3/2</sup> (m/s)</code> (gió TB 10 phút) dùng cho nghiên cứu siêu bão cực đoan &amp; vòi rồng. <strong>Nhấn vào bất kỳ dòng nào</strong> để lọc trên bản đồ (Cấp ≥18 tự động lọc theo <em>đỉnh toàn đời</em> như Haiyan Cấp 20, Ragasa Cấp 19, Yagi Cấp 18)!`;
      BEAUFORT_30_LEVELS.forEach((lvl) => {
        const vnCnt = state.filtered.filter((s) => ktToBft30(s.vnW) === lvl.cap).length;
        const vnAll = ALL_STORMS.filter((s) => ktToBft30(s.vnW) === lvl.cap).length;
        const maxCnt = state.filtered.filter((s) => ktToBft30(s.maxW) === lvl.cap).length;
        const maxAll = ALL_STORMS.filter((s) => ktToBft30(s.maxW) === lvl.cap).length;
        const tr = document.createElement("tr");
        tr.title = `Nhấn để lọc các cơn bão thuộc nhóm ${BEAUFORT30_TIER_MAP.get(lvl.tier).label}`;
        tr.innerHTML = `
          <td><span class="bft-pill" style="background:${lvl.color}">${lvl.name}</span></td>
          <td style="font-weight:600;color:#f8fafc;">${lvl.cls}</td>
          <td><strong>${lvl.kmh}</strong></td>
          <td>${lvl.ms}</td>
          <td>${lvl.kt}</td>
          <td>${lvl.sshs}</td>
          <td><strong style="color:var(--accent);">${vnCnt}</strong> <span style="color:var(--text-muted);font-size:11px;">/ ${vnAll}</span></td>
          <td><strong style="color:#e879f9;">${maxCnt}</strong> <span style="color:var(--text-muted);font-size:11px;">/ ${maxAll}</span></td>
          <td style="color:#cbd5e1;font-size:11.5px;">${lvl.desc}</td>
        `;
        tr.addEventListener("click", () => {
          state.scaleMode = "beaufort30";
          state.bft30UseLifetime = lvl.cap >= 18;
          document.querySelectorAll("#scaleSwitch .scale-btn").forEach((b) => {
            b.classList.toggle("active", b.dataset.scale === "beaufort30");
          });
          state.bft30Tiers = new Set([lvl.tier]);
          renderLegend();
          renderIntensityFilterChips();
          applyFilters();
          document.getElementById("beaufortModal").classList.remove("open");
          const suffix = state.bft30UseLifetime ? " (đỉnh toàn đời)" : " (gần VN)";
          showToast(`Đang lọc Beaufort 30 nhóm ${BEAUFORT30_TIER_MAP.get(lvl.tier).label}${suffix}: ${state.filtered.length} trận`);
        });
        tbody.appendChild(tr);
      });
    } else {
      banner.innerHTML = `<strong>Thang bão Beaufort Việt Nam (QĐ 18/2021/QĐ-TTg):</strong> Sử dụng tốc độ gió trung bình 10 phút, quy đổi từ dữ liệu gió 1 phút NOAA IBTrACS (JTWC) theo hệ số WMO (<code>V<sub>10p</sub> ≈ 0,88 × V<sub>1p</sub></code>). <strong>Nhấn vào bất kỳ dòng cấp Beaufort nào</strong> để lọc ngay các cơn bão thuộc nhóm cấp đó trên Google Maps!`;
      BEAUFORT_LEVELS.forEach((lvl) => {
        const vnCnt = state.filtered.filter((s) => s.vnCap === lvl.cap).length;
        const vnAll = ALL_STORMS.filter((s) => s.vnCap === lvl.cap).length;
        const maxCnt = state.filtered.filter((s) => s.maxCap === lvl.cap).length;
        const maxAll = ALL_STORMS.filter((s) => s.maxCap === lvl.cap).length;
        const tr = document.createElement("tr");
        tr.title = `Nhấn để lọc các cơn bão đạt nhóm ${lvl.name} trên Google Maps`;
        tr.innerHTML = `
          <td><span class="bft-pill" style="background:${lvl.color}">${lvl.name}</span></td>
          <td style="font-weight:600;color:#f8fafc;">${lvl.cls}</td>
          <td><strong>${lvl.kmh}</strong></td>
          <td>${lvl.ms}</td>
          <td>${lvl.kt}</td>
          <td>${lvl.sshs}</td>
          <td><strong style="color:var(--accent);">${vnCnt}</strong> <span style="color:var(--text-muted);font-size:11px;">/ ${vnAll}</span></td>
          <td><strong style="color:#e879f9;">${maxCnt}</strong> <span style="color:var(--text-muted);font-size:11px;">/ ${maxAll}</span></td>
          <td style="color:#cbd5e1;font-size:11.5px;">${lvl.desc}</td>
        `;
        tr.addEventListener("click", () => {
          state.scaleMode = "beaufort";
          document.querySelectorAll("#scaleSwitch .scale-btn").forEach((b) => {
            b.classList.toggle("active", b.dataset.scale === "beaufort");
          });
          state.bftTiers = new Set([lvl.tier]);
          renderLegend();
          renderIntensityFilterChips();
          applyFilters();
          document.getElementById("beaufortModal").classList.remove("open");
          showToast(`Đang lọc các cơn bão nhóm ${BEAUFORT_TIER_MAP.get(lvl.tier).label} (${state.filtered.length} trận)`);
        });
        tbody.appendChild(tr);
      });
    }
  }

  function openBeaufortModal(forceTab) {
    if (forceTab) state.bftModalTab = forceTab;
    else state.bftModalTab = state.scaleMode === "beaufort30" ? "30" : "17";
    document.getElementById("beaufortModal").classList.add("open");
    renderBeaufortModalTable();
  }

  // --------------------------------------------------------------------------
  // Populate Famous Storms List
  // --------------------------------------------------------------------------
  function populateFamousStorms() {
    const wrap = document.getElementById("famousList");
    wrap.innerHTML = "";
    const famous = ALL_STORMS.filter((s) => Boolean(s.note));
    famous.forEach((s) => {
      const disp = getStormDisplay(s);
      const btn = document.createElement("button");
      btn.className = "famous-btn";
      btn.innerHTML = `
        <span><strong>${s.name} (${s.year})</strong> • ${s.province}</span>
        <span class="cat-badge" style="background:${disp.color}">${disp.badge}</span>
      `;
      btn.title = s.note;
      btn.addEventListener("click", () => selectStorm(s.id, true));
      wrap.appendChild(btn);
    });
  }

  // --------------------------------------------------------------------------
  // Wire UI Event Listeners
  // --------------------------------------------------------------------------
  function bindEvents() {
    // Sidebar tabs
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
        document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
        btn.classList.add("active");
        document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
      });
    });

    // Sidebar toggle
    document.getElementById("btnToggleSidebar").addEventListener("click", () => {
      document.getElementById("sidebar").classList.toggle("collapsed");
      setTimeout(() => map.invalidateSize(), 260);
    });

    // Search
    const searchInput = document.getElementById("searchInput");
    const btnClearSearch = document.getElementById("btnClearSearch");
    let searchTimer = null;
    searchInput.addEventListener("input", () => {
      btnClearSearch.classList.toggle("visible", Boolean(searchInput.value));
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.search = searchInput.value;
        applyFilters();
      }, 160);
    });
    btnClearSearch.addEventListener("click", () => {
      searchInput.value = "";
      btnClearSearch.classList.remove("visible");
      state.search = "";
      applyFilters();
    });

    // Sort
    document.getElementById("sortSelect").addEventListener("change", (e) => {
      state.sort = e.target.value;
      applyFilters();
    });

    // Year inputs & presets
    const yStartEl = document.getElementById("yearStart");
    const yEndEl = document.getElementById("yearEnd");
    const updateYearUI = () => {
      state.yearStart = Math.max(DATA.meta.minYear || 1884, Math.min(DATA.meta.maxYear || 2026, Number(yStartEl.value) || 1884));
      state.yearEnd = Math.max(DATA.meta.minYear || 1884, Math.min(DATA.meta.maxYear || 2026, Number(yEndEl.value) || 2026));
      document.getElementById("yearRangeLabel").textContent = `${state.yearStart} – ${state.yearEnd}`;
      applyFilters();
    };
    yStartEl.addEventListener("change", updateYearUI);
    yEndEl.addEventListener("change", updateYearUI);

    document.querySelectorAll("#yearPresets .chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        document.querySelectorAll("#yearPresets .chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        yStartEl.value = chip.dataset.y1;
        yEndEl.value = chip.dataset.y2;
        updateYearUI();
      });
    });

    // Impact chips
    document.querySelectorAll("#impactFilters .chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const val = chip.dataset.impact;
        if (state.impacts.has(val)) {
          state.impacts.delete(val);
          chip.classList.remove("active");
        } else {
          state.impacts.add(val);
          chip.classList.add("active");
        }
        applyFilters();
      });
    });

    // Toggle all categories / Beaufort tiers
    document.getElementById("btnToggleAllCats").addEventListener("click", () => {
      if (state.scaleMode === "beaufort30") {
        const allSelected = state.bft30Tiers.size === BEAUFORT30_TIERS.length;
        state.bft30Tiers = allSelected ? new Set() : new Set(BEAUFORT30_TIERS.map((t) => t.key));
        if (!allSelected) state.bft30UseLifetime = false;
      } else if (state.scaleMode === "beaufort") {
        const allSelected = state.bftTiers.size === BEAUFORT_TIERS.length;
        state.bftTiers = allSelected ? new Set() : new Set(BEAUFORT_TIERS.map((t) => t.key));
      } else {
        const allSelected = state.cats.size === 8;
        state.cats = allSelected ? new Set() : new Set([5, 4, 3, 2, 1, 0, -1, -2]);
      }
      renderIntensityFilterChips();
      applyFilters();
    });

    // Scale switcher & Beaufort modal
    document.querySelectorAll("#scaleSwitch .scale-btn").forEach((btn) => {
      btn.addEventListener("click", () => setScaleMode(btn.dataset.scale));
    });
    document.querySelectorAll("#bft30RefSwitch .scale-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.bft30UseLifetime = btn.dataset.ref === "max";
        renderIntensityFilterChips();
        applyFilters();
      });
    });
    const bMinEl = document.getElementById("bft30Min");
    const bMaxEl = document.getElementById("bft30Max");
    if (bMinEl && bMaxEl) {
      const syncBftRange = () => {
        const v1 = Math.max(0, Math.min(30, Number(bMinEl.value) || 0));
        const v2 = Math.max(0, Math.min(30, Number(bMaxEl.value) || 30));
        state.bft30Min = Math.min(v1, v2);
        state.bft30Max = Math.max(v1, v2);
        applyFilters();
      };
      bMinEl.addEventListener("change", syncBftRange);
      bMaxEl.addEventListener("change", syncBftRange);
    }
    document.querySelectorAll("#bftModalTabs .scale-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.bftModalTab = btn.dataset.bfttab;
        renderBeaufortModalTable();
      });
    });
    document.getElementById("btnBeaufortRef").addEventListener("click", () => openBeaufortModal());
    document.getElementById("btnLegendBeaufort").addEventListener("click", () => openBeaufortModal());
    document.getElementById("btnCloseBeaufort").addEventListener("click", () => {
      document.getElementById("beaufortModal").classList.remove("open");
    });
    document.getElementById("beaufortModal").addEventListener("click", (e) => {
      if (e.target.id === "beaufortModal") e.currentTarget.classList.remove("open");
    });

    // Region chips
    document.querySelectorAll("#regionFilters .chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const val = chip.dataset.region;
        if (state.regions.has(val)) {
          state.regions.delete(val);
          chip.classList.remove("active");
        } else {
          state.regions.add(val);
          chip.classList.add("active");
        }
        applyFilters();
      });
    });

    // Month chips
    document.querySelectorAll("#monthFilters .chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const val = Number(chip.dataset.month);
        if (state.months.has(val)) {
          state.months.delete(val);
          chip.classList.remove("active");
        } else {
          state.months.add(val);
          chip.classList.add("active");
        }
        applyFilters();
      });
    });
    document.getElementById("btnToggleAllMonths").addEventListener("click", () => {
      const allSelected = state.months.size === 12;
      state.months.clear();
      document.querySelectorAll("#monthFilters .chip").forEach((chip) => {
        if (!allSelected) {
          state.months.add(Number(chip.dataset.month));
          chip.classList.add("active");
        } else {
          chip.classList.remove("active");
        }
      });
      applyFilters();
    });

    // Reset Filters
    document.getElementById("btnResetFilters").addEventListener("click", () => {
      state.search = "";
      searchInput.value = "";
      btnClearSearch.classList.remove("visible");
      state.yearStart = DATA.meta.minYear || 1884;
      state.yearEnd = DATA.meta.maxYear || 2026;
      yStartEl.value = state.yearStart;
      yEndEl.value = state.yearEnd;
      document.getElementById("yearRangeLabel").textContent = `${state.yearStart} – ${state.yearEnd}`;

      state.impacts = new Set(["landfall", "near", "outer"]);
      state.cats = new Set([5, 4, 3, 2, 1, 0, -1, -2]);
      state.bftTiers = new Set(BEAUFORT_TIERS.map((t) => t.key));
      state.bft30Tiers = new Set(BEAUFORT30_TIERS.map((t) => t.key));
      state.bft30UseLifetime = false;
      state.bft30Min = 0;
      state.bft30Max = 30;
      state.regions = new Set(["Bắc Bộ", "Bắc Trung Bộ", "Trung Trung Bộ", "Nam Trung Bộ", "Nam Bộ"]);
      state.months = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);

      document.querySelectorAll("#impactFilters .chip, #regionFilters .chip, #monthFilters .chip").forEach((el) => el.classList.add("active"));
      renderIntensityFilterChips();
      document.querySelectorAll("#yearPresets .chip").forEach((c, idx) => c.classList.toggle("active", idx === 0));

      clearSiteQuery();
      clearSelection();
      showToast("Đã đặt lại toàn bộ bộ lọc");
    });

    // Basemap switcher
    document.querySelectorAll("#basemapBar .basemap-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.layer;
        if (!BASEMAPS[key]) return;
        document.querySelectorAll("#basemapBar .basemap-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        map.removeLayer(currentBasemap);
        currentBasemap = BASEMAPS[key].addTo(map);
      });
    });

    // Overlays
    document.getElementById("btnToggleTracks").addEventListener("click", (e) => {
      state.showTracks = !state.showTracks;
      e.currentTarget.classList.toggle("btn-active", state.showTracks);
      renderMapTracks();
    });

    document.getElementById("btnToggleDensity").addEventListener("click", (e) => {
      state.showDensity = !state.showDensity;
      e.currentTarget.classList.toggle("btn-active", state.showDensity);
      if (state.showDensity) {
        densityLayer.addTo(map);
        renderDensityGrid();
      } else {
        map.removeLayer(densityLayer);
      }
    });

    document.getElementById("btnToggleAllLabels").addEventListener("click", (e) => {
      state.showLabels = !state.showLabels;
      e.currentTarget.classList.toggle("btn-active", state.showLabels);
      if (state.showLabels) labelsLayer.addTo(map);
      else map.removeLayer(labelsLayer);
    });

    // Topbar actions
    document.getElementById("btnResetView").addEventListener("click", () => {
      map.setView(DEFAULT_VIEW.center, DEFAULT_VIEW.zoom, { animate: true });
    });
    document.getElementById("btnAnalytics").addEventListener("click", openAnalytics);
    document.getElementById("btnCloseAnalytics").addEventListener("click", () => {
      document.getElementById("analyticsModal").classList.remove("open");
    });
    document.getElementById("analyticsModal").addEventListener("click", (e) => {
      if (e.target.id === "analyticsModal") e.currentTarget.classList.remove("open");
    });

    document.getElementById("btnExportCSV").addEventListener("click", exportFilteredCSV);
    document.getElementById("btnExportGeoJSON").addEventListener("click", () =>
      exportGeoJSON(state.filtered, `vietnam_typhoons_${state.yearStart}_${state.yearEnd}.geojson`)
    );

    // Detail drawer & Playback
    document.getElementById("btnCloseDetail").addEventListener("click", clearSelection);
    document.getElementById("btnPlayPause").addEventListener("click", togglePlayback);
    document.getElementById("btnPlaySpeed").addEventListener("click", (e) => {
      const speeds = [1, 2, 4, 8];
      const next = speeds[(speeds.indexOf(state.playSpeed) + 1) % speeds.length];
      state.playSpeed = next;
      e.currentTarget.textContent = `${next}x`;
    });
    document.getElementById("playbackSlider").addEventListener("input", (e) => {
      stopPlayback();
      const storm = STORM_BY_ID.get(state.selectedId);
      if (storm) setPlaybackIndex(storm, Number(e.target.value));
    });
    document.getElementById("btnFitStorm").addEventListener("click", () => {
      const storm = STORM_BY_ID.get(state.selectedId);
      if (!storm) return;
      const bounds = L.latLngBounds(storm.pts.map((p) => [p[0], p[1]]));
      map.fitBounds(bounds, { paddingTopLeft: [40, 40], paddingBottomRight: [400, 50], maxZoom: 8 });
    });

    document.getElementById("btnExportStormCSV").addEventListener("click", () => {
      const storm = STORM_BY_ID.get(state.selectedId);
      if (storm) exportSingleStormCSV(storm);
    });
    document.getElementById("btnExportStormGeoJSON").addEventListener("click", () => {
      const storm = STORM_BY_ID.get(state.selectedId);
      if (storm) exportGeoJSON([storm], `typhoon_${storm.name}_${storm.year}.geojson`);
    });

    // Site Query Controls
    document.getElementById("siteRadius").addEventListener("input", (e) => {
      document.getElementById("siteRadiusVal").textContent = `${e.target.value} km`;
    });

    document.getElementById("btnPickOnMap").addEventListener("click", (e) => {
      state.pickingSite = !state.pickingSite;
      e.currentTarget.classList.toggle("btn-active", state.pickingSite);
      map.getContainer().style.cursor = state.pickingSite ? "crosshair" : "";
      if (state.pickingSite) showToast("Nhấn vào bất kỳ vị trí nào trên Google Map để truy vấn bão!");
    });

    document.getElementById("btnClearSite").addEventListener("click", () => {
      clearSiteQuery();
      showToast("Đã xóa vùng truy vấn điểm");
    });

    document.getElementById("btnApplySite").addEventListener("click", () => {
      const lat = parseFloat(document.getElementById("siteLat").value);
      const lon = parseFloat(document.getElementById("siteLon").value);
      const r = parseFloat(document.getElementById("siteRadius").value) || 100;
      if (isNaN(lat) || isNaN(lon)) {
        showToast("Vui lòng nhập vĩ độ & kinh độ hợp lệ hoặc chọn điểm trên bản đồ");
        return;
      }
      applySiteQuery(lat, lon, r);
    });

    document.querySelectorAll("#sitePresets .chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const lat = parseFloat(chip.dataset.lat);
        const lon = parseFloat(chip.dataset.lon);
        const r = parseFloat(document.getElementById("siteRadius").value) || 100;
        applySiteQuery(lat, lon, r, chip.dataset.label);
      });
    });

    // ESC closes modal or storm drawer
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const liveModal = document.getElementById("liveModal");
        const bftModal = document.getElementById("beaufortModal");
        const modal = document.getElementById("analyticsModal");
        if (liveModal && liveModal.classList.contains("open")) {
          liveModal.classList.remove("open");
        } else if (bftModal.classList.contains("open")) {
          bftModal.classList.remove("open");
        } else if (modal.classList.contains("open")) {
          modal.classList.remove("open");
        } else if (state.selectedId) {
          clearSelection();
        }
      }
    });

    // Live Multi-Source Intelligence Modal Events
    document.getElementById("btnLiveCenter").addEventListener("click", openLiveModal);
    document.getElementById("btnCloseLive").addEventListener("click", () => {
      document.getElementById("liveModal").classList.remove("open");
    });
    document.getElementById("liveModal").addEventListener("click", (e) => {
      if (e.target.id === "liveModal") e.currentTarget.classList.remove("open");
    });

    document.querySelectorAll("#liveTabs button").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.dataset.livetab;
        document.querySelectorAll("#liveTabs button").forEach((b) => b.classList.remove("btn-active"));
        document.querySelectorAll(".live-tab-panel").forEach((p) => p.classList.remove("active"));
        btn.classList.add("btn-active");
        document.getElementById(`livetab-${tab}`).classList.add("active");
        if (tab === "windy") loadWindyIframe();
      });
    });

    document.querySelectorAll("#windyLayerChips .chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        document.querySelectorAll("#windyLayerChips .chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        loadWindyIframe(chip.dataset.overlay);
      });
    });

    document.getElementById("btnSyncNow").addEventListener("click", () => triggerLiveUpdate(false));
    document.getElementById("btnSyncIBTrACS").addEventListener("click", () => triggerLiveUpdate(true));
    document.getElementById("autoIntervalSelect").addEventListener("change", async (e) => {
      const mins = Number(e.target.value);
      try {
        const r = await fetch("/api/config", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ intervalMinutes: mins }),
        });
        if (r.ok) {
          showToast(mins > 0 ? `Đã cài tự động cập nhật mỗi ${mins} phút` : "Đã tạm tắt tự động cập nhật nền");
        }
      } catch (_) {
        showToast("Chế độ mở file trực tiếp: hãy chạy server.py / run.bat để bật tự động cập nhật nền");
      }
    });
  }

  // --------------------------------------------------------------------------
  // Live Multi-Source Auto-Updater UI & Active Storm Plotting
  // --------------------------------------------------------------------------
  let currentWindyOverlay = "wind";
  let windyLoadedOverlay = null;

  function loadWindyIframe(overlay) {
    if (overlay) currentWindyOverlay = overlay;
    const iframe = document.getElementById("windyIframe");
    if (!iframe) return;
    if (windyLoadedOverlay === currentWindyOverlay && iframe.src) return;
    windyLoadedOverlay = currentWindyOverlay;
    iframe.src = `https://embed.windy.com/embed.html?type=map&location=coordinates&metricWind=m%2Fs&metricTemp=%C2%B0C&zoom=5&overlay=${encodeURIComponent(currentWindyOverlay)}&product=ecmwf&level=surface&lat=16.2&lon=108.5`;
  }

  function plotActiveStormOnMap(storm) {
    liveActiveLayer.clearLayers();
    if (!storm) return;
    const obs = (storm.pts || []).map((p) => [p[0], p[1]]);
    const fcs = (storm.forecastPts || []).map((p) => [p[0], p[1]]);

    if (obs.length > 1) {
      L.polyline(obs, { color: "#ffffff", weight: 6, opacity: 0.45 }).addTo(liveActiveLayer);
      L.polyline(obs, { color: "#f43f5e", weight: 3.5, opacity: 0.95 }).addTo(liveActiveLayer);
    }
    if (fcs.length > 0) {
      const fLine = obs.length ? [obs[obs.length - 1], ...fcs] : fcs;
      L.polyline(fLine, { color: "#facc15", weight: 3, dashArray: "7,6", opacity: 0.95 }).addTo(liveActiveLayer);
      fcs.forEach((pt, idx) => {
        const raw = storm.forecastPts[idx];
        const wMs = raw[2] != null ? `${ktToMs10(raw[2])} m/s` : "N/A";
        L.circleMarker(pt, { radius: 4.5, color: "#0b1120", weight: 1.5, fillColor: "#facc15", fillOpacity: 0.95 })
          .bindTooltip(`<strong>Dự báo ${storm.name}</strong><br/>${raw[4]}:00 UTC • ${wMs}`, { className: "typhoon-tooltip" })
          .addTo(liveActiveLayer);
      });
    }

    const latest = storm.latest || (storm.pts && storm.pts[storm.pts.length - 1]);
    if (latest) {
      const wTxt = latest[2] != null ? `${ktToMs10(latest[2])} m/s (${ktToKmh10(latest[2])} km/h)` : "N/A";
      L.circleMarker([latest[0], latest[1]], {
        radius: 8,
        color: "#ffffff",
        weight: 2.5,
        fillColor: "#f43f5e",
        fillOpacity: 1,
      })
        .bindTooltip(
          `<strong>🔴 LIVE: ${storm.title || storm.name}</strong><br/>${storm.description || ""}<br/>📍 ${latest[0]}°N, ${latest[1]}°E • 💨 ${wTxt}`,
          { permanent: true, direction: "top", className: "typhoon-tooltip" }
        )
        .addTo(liveActiveLayer);
    }

    const allCoords = [...obs, ...fcs];
    if (allCoords.length) {
      map.fitBounds(L.latLngBounds(allCoords), { padding: [60, 60], maxZoom: 7 });
    }
    document.getElementById("liveModal").classList.remove("open");
    showToast(`Đang hiển thị quỹ đạo trực tiếp & dự báo của ${storm.name} trên Google Maps`);
  }

  function renderLiveFeedUI(feed) {
    if (!feed) return;
    LIVE_FEED = feed;

    const dot = document.getElementById("liveDot");
    if (dot) {
      dot.classList.remove("syncing");
      dot.classList.toggle("alert", (feed.wpActiveCount || 0) > 0);
    }

    const updatedEl = document.getElementById("liveLastUpdated");
    if (updatedEl) {
      updatedEl.textContent = `Cập nhật: ${feed.updatedAtVn || feed.updatedAtUtc || "—"} (${feed.sourcesOk || 0}/${feed.sourcesTotal || 8} nguồn OK)`;
    }

    if (feed.scheduler && typeof feed.scheduler.intervalMinutes === "number") {
      const sel = document.getElementById("autoIntervalSelect");
      if (sel) sel.value = feed.scheduler.autoEnabled ? String(feed.scheduler.intervalMinutes) : "0";
    }

    // 1. Sources Health Grid
    const grid = document.getElementById("liveSourcesGrid");
    if (grid) {
      grid.innerHTML = "";
      (feed.sources || []).forEach((src) => {
        const card = document.createElement("div");
        card.className = "source-card";
        card.innerHTML = `
          <div class="source-card-top">
            <span class="source-name">${src.name}</span>
            <span class="source-status ${src.ok ? "ok" : "err"}">${src.ok ? "OK" : "LỖI"}</span>
          </div>
          <div class="source-detail">${src.detail || ""}</div>
          <a class="source-link" href="${src.url}" target="_blank" rel="noopener">Mở trang nguồn ↗</a>
        `;
        grid.appendChild(card);
      });
    }

    // 2. Active Storms (Zoom Earth + JMA)
    const activeWrap = document.getElementById("liveActiveStormsList");
    if (activeWrap) {
      activeWrap.innerHTML = "";
      const active = feed.activeStorms || [];
      if (!active.length) {
        activeWrap.innerHTML = `<div style="color:var(--text-secondary);font-size:12px;padding:6px 0;">✅ Hiện tại chưa ghi nhận cơn bão nhiệt đới nào đang hoạt động trên Biển Đông và Tây Bắc Thái Bình Dương.</div>`;
      } else {
        active.forEach((st) => {
          const row = document.createElement("div");
          row.className = "bulletin-item" + (st.isWP ? " storm-alert" : "");
          row.style.cursor = "default";
          const maxMs = st.maxWindKt != null ? `${ktToMs10(st.maxWindKt)} m/s (${ktToKmh10(st.maxWindKt)} km/h • ${formatBft30(ktToBft30(st.maxWindKt))})` : "Chưa rõ gió";
          const fmtCoord = (lat, lon) => `${Math.abs(lat).toFixed(1)}°${lat >= 0 ? "N" : "S"}, ${Math.abs(lon).toFixed(1)}°${lon >= 0 ? "E" : "W"}`;
          const pos = st.latest ? fmtCoord(st.latest[0], st.latest[1]) : "—";
          row.innerHTML = `
            <div>
              <div style="font-weight:700;color:#f8fafc;font-size:13px;">
                ${st.isWP ? "🔴 [Tây Bắc TBD / Biển Đông]" : "🌐 [Toàn cầu]"} ${st.title || st.name}
                <span class="storm-year-badge" style="margin-left:6px;">${st.description || "TC"}</span>
              </div>
              <div style="font-size:11.5px;color:var(--text-secondary);margin-top:3px;">
                📍 Vị trí gần nhất: <strong>${pos}</strong> • 💨 Gió cực đại (10p): <strong>${maxMs}</strong> ${st.minPres ? `• 🌡️ ${st.minPres} hPa` : ""} • Nguồn: ${st.source} (${st.agencies || "JTWC/JMA"})
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button class="btn btn-sm btn-primary btn-plot-live">📍 Vẽ lên Google Maps</button>
              <a class="btn btn-sm" href="${st.url}" target="_blank" rel="noopener">Zoom Earth ↗</a>
            </div>
          `;
          row.querySelector(".btn-plot-live").addEventListener("click", () => plotActiveStormOnMap(st));
          activeWrap.appendChild(row);
        });
      }
    }

    // 3. JTWC Advisories
    const jtwcWrap = document.getElementById("liveJtwcList");
    if (jtwcWrap) {
      jtwcWrap.innerHTML = "";
      const items = (feed.jtwc && feed.jtwc.items) || [];
      if (!items.length) {
        jtwcWrap.innerHTML = `<span style="color:var(--text-muted);">Không có bản tin khuyến cáo JTWC.</span>`;
      } else {
        items.slice(0, 6).forEach((it) => {
          const div = document.createElement("div");
          div.style.cssText = "padding:6px 8px;background:rgba(15,23,42,0.6);border-radius:6px;border:1px solid var(--border);";
          div.innerHTML = `<a href="${it.url}" target="_blank" rel="noopener" style="color:var(--accent);font-weight:600;text-decoration:none;">${it.title} ↗</a>
            ${it.summary ? `<div style="color:var(--text-secondary);font-size:11px;margin-top:2px;">${it.summary}</div>` : ""}`;
          jtwcWrap.appendChild(div);
        });
      }
    }

    // 4. GDACS Recent Alerts
    const gdacsWrap = document.getElementById("liveGdacsList");
    if (gdacsWrap) {
      gdacsWrap.innerHTML = "";
      const evs = (feed.gdacs && feed.gdacs.events) || [];
      if (!evs.length) {
        gdacsWrap.innerHTML = `<span style="color:var(--text-muted);">Không có cảnh báo GDACS gần đây.</span>`;
      } else {
        evs.slice(0, 6).forEach((ev) => {
          const lvlCol = ev.alertLevel === "Red" ? "#f43f5e" : ev.alertLevel === "Orange" ? "#f97316" : "#22c55e";
          const div = document.createElement("div");
          div.style.cssText = "padding:6px 8px;background:rgba(15,23,42,0.6);border-radius:6px;border:1px solid var(--border);display:flex;justify-content:space-between;gap:8px;align-items:center;";
          div.innerHTML = `<div>
              <a href="${ev.url}" target="_blank" rel="noopener" style="color:#f8fafc;font-weight:600;text-decoration:none;">${ev.name} ${ev.isWP ? "(WNP)" : ""} ↗</a>
              <div style="font-size:10.5px;color:var(--text-secondary);">${ev.fromDate} → ${ev.toDate} ${ev.country ? "• " + ev.country : ""}</div>
            </div>
            <span class="cat-badge" style="background:${lvlCol}">${ev.alertLevel}</span>`;
          gdacsWrap.appendChild(div);
        });
      }
    }

    // 5. NCHMF Bulletins
    const nchmfWrap = document.getElementById("liveNchmfList");
    if (nchmfWrap) {
      nchmfWrap.innerHTML = "";
      const buls = (feed.nchmf && feed.nchmf.bulletins) || [];
      if (!buls.length) {
        nchmfWrap.innerHTML = `<div style="color:var(--text-secondary);padding:12px;">Chưa lấy được bản tin từ NCHMF. Nhấn "Cập nhật nguồn trực tiếp ngay" để thử lại.</div>`;
      } else {
        buls.forEach((b) => {
          const a = document.createElement("a");
          a.className = "bulletin-item" + (b.isStorm ? " storm-alert" : "");
          a.href = b.url;
          a.target = "_blank";
          a.rel = "noopener";
          a.innerHTML = `
            <div>
              <div style="font-weight:600;font-size:12.5px;">${b.isStorm ? "🚨 " : "📢 "}${b.title}</div>
              ${b.time ? `<div style="font-size:11px;color:var(--text-secondary);margin-top:2px;">🕒 ${b.time}</div>` : ""}
            </div>
            <span style="color:var(--accent);font-size:11.5px;font-weight:600;white-space:nowrap;">Xem tin ↗</span>
          `;
          nchmfWrap.appendChild(a);
        });
      }
    }

    // 6. Digital Typhoon Season Table
    const dtBody = document.getElementById("liveDtTableBody");
    const dtData = feed.digitalTyphoon;
    if (dtBody && dtData) {
      const dtBanner = document.getElementById("dtBanner");
      if (dtBanner) {
        dtBanner.innerHTML = `Danh sách <strong>${dtData.count || 0} cơn bão mùa ${dtData.season || ""}</strong> trên Tây Bắc Thái Bình Dương cập nhật trực tiếp từ <strong>Digital Typhoon — NII Nhật Bản (<a href="${dtData.url}" target="_blank" rel="noopener" style="color:var(--accent);">agora.ex.nii.ac.jp</a>)</strong>.`;
      }
      dtBody.innerHTML = "";
      (dtData.storms || []).forEach((s) => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td><span class="storm-year-badge">${s.number}</span></td>
          <td style="font-weight:700;color:#f8fafc;">${s.name}</td>
          <td>${s.birth}</td>
          <td>${s.death}</td>
          <td>${s.duration}</td>
          <td style="color:var(--accent);font-weight:600;">${s.minPres}</td>
          <td>
            <a href="${s.url}" target="_blank" rel="noopener" style="color:var(--accent);text-decoration:none;margin-right:10px;">🛰️ Vệ tinh ↗</a>
            <a href="${s.trackUrl}" target="_blank" rel="noopener" style="color:#a78bfa;text-decoration:none;">〰️ Quỹ đạo ↗</a>
          </td>
        `;
        dtBody.appendChild(tr);
      });
    }
  }

  async function fetchLiveFeed() {
    try {
      const resp = await fetch("/api/live", { cache: "no-store" });
      if (resp.ok) {
        const data = await resp.json();
        if (data && data.sources) {
          renderLiveFeedUI(data);
          return data;
        }
      }
    } catch (_) {}
    // GitHub Pages / static web host fallback: fetch fresh JSON directly
    try {
      const resp2 = await fetch(`data/live_feed.json?t=${Date.now()}`, { cache: "no-store" });
      if (resp2.ok) {
        const data2 = await resp2.json();
        if (data2 && data2.sources) {
          renderLiveFeedUI(data2);
          return data2;
        }
      }
    } catch (_) {}
    if (LIVE_FEED) renderLiveFeedUI(LIVE_FEED);
    return LIVE_FEED;
  }

  async function hotReloadStormDataset() {
    const urls = ["/api/storms", `data/vietnam_typhoons.json?t=${Date.now()}`];
    for (const u of urls) {
      try {
        const resp = await fetch(u, { cache: "no-store" });
        if (!resp.ok) continue;
        const fresh = await resp.json();
        if (!fresh || !fresh.storms) continue;
        DATA = fresh;
        ALL_STORMS = DATA.storms;
        STORM_BY_ID = new Map(ALL_STORMS.map((s) => [s.id, s]));
        document.getElementById("datasetSubtitle").textContent =
          `Lập bởi: Vũ Thành Trung • ${DATA.meta.totalStorms.toLocaleString("vi-VN")} cơn bão VN (${DATA.meta.minYear}–${DATA.meta.maxYear})`;
        populateFamousStorms();
        applyFilters();
        return true;
      } catch (_) {}
    }
    return false;
  }

  async function triggerLiveUpdate(syncIbtracs = false) {
    const btn = document.getElementById(syncIbtracs ? "btnSyncIBTrACS" : "btnSyncNow");
    const dot = document.getElementById("liveDot");
    const origText = btn.textContent;
    btn.disabled = true;
    btn.textContent = syncIbtracs ? "⏳ Đang đồng bộ NOAA IBTrACS..." : "⏳ Đang quét 8 nguồn...";
    if (dot) dot.classList.add("syncing");

    try {
      const resp = await fetch(`/api/update?ibtracs=${syncIbtracs ? "1" : "0"}`, { method: "POST" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const res = await resp.json();
      if (res.busy) {
        showToast(res.message || "Đang cập nhật...");
      } else {
        renderLiveFeedUI(res);
        if (syncIbtracs) {
          await hotReloadStormDataset();
          const ib = res.ibtracsSync || {};
          showToast(`Đồng bộ NOAA IBTrACS xong! (+${ib.added || 0} bão mới, ${ib.updated || 0} cập nhật, tổng ${ALL_STORMS.length} trận)`);
        } else {
          showToast(`Đã cập nhật ${res.sourcesOk}/${res.sourcesTotal} nguồn trực tiếp (${res.elapsedMs} ms)`);
        }
      }
    } catch (_) {
      // Static GitHub Pages mode: reload latest GitHub Actions auto-updated JSON
      const freshFeed = await fetchLiveFeed();
      if (syncIbtracs) await hotReloadStormDataset();
      const updatedTxt = freshFeed && freshFeed.updatedAtVn ? freshFeed.updatedAtVn : "mới nhất";
      showToast(`Đã tải dữ liệu mới nhất (${updatedTxt}) • GitHub Actions tự động cập nhật mỗi 6 giờ`);
    } finally {
      btn.disabled = false;
      btn.textContent = origText;
      if (dot) dot.classList.remove("syncing");
    }
  }

  function openLiveModal() {
    document.getElementById("liveModal").classList.add("open");
    fetchLiveFeed();
  }

  // --------------------------------------------------------------------------
  // Bootstrap
  // --------------------------------------------------------------------------
  function init() {
    if (!ALL_STORMS.length) {
      showToast("Không tìm thấy dữ liệu data/vietnam_typhoons.js!");
      return;
    }

    document.getElementById("datasetSubtitle").textContent =
      `Lập bởi: Vũ Thành Trung • ${DATA.meta.totalStorms.toLocaleString("vi-VN")} cơn bão VN (${DATA.meta.minYear}–${DATA.meta.maxYear})`;
    document.getElementById("yearStart").min = DATA.meta.minYear;
    document.getElementById("yearStart").max = DATA.meta.maxYear;
    document.getElementById("yearStart").value = DATA.meta.minYear;
    document.getElementById("yearEnd").min = DATA.meta.minYear;
    document.getElementById("yearEnd").max = DATA.meta.maxYear;
    document.getElementById("yearEnd").value = DATA.meta.maxYear;
    document.getElementById("yearRangeLabel").textContent = `${DATA.meta.minYear} – ${DATA.meta.maxYear}`;

    renderLegend();
    renderIntensityFilterChips();
    populateFamousStorms();
    bindEvents();
    applyFilters();

    // Load live multi-source feed on startup and poll every 5 minutes
    fetchLiveFeed();
    setInterval(fetchLiveFeed, 5 * 60 * 1000);

    showToast(`Đã tải ${ALL_STORMS.length.toLocaleString("vi-VN")} trận bão tác động đến Việt Nam (${DATA.meta.minYear}–${DATA.meta.maxYear})`);
  }

  init();
})();
