# Vietnam Typhoon Track Explorer (1884–2026)

**Lập bởi: Vũ Thành Trung**

Ứng dụng web tương tác trên **Google Maps** hiển thị toàn bộ lịch sử **1.043 trận bão** và quỹ đạo bão (*typhoon track*) tác động đến Việt Nam từ năm **1884 đến nay**, tích hợp **Thang bão Beaufort 17 cấp (VN)**, **Thang bão Beaufort 30 cấp mở rộng**, **Saffir-Simpson**, đơn vị tốc độ gió **m/s & km/h** và hệ thống **tự động cập nhật 8 nguồn khí tượng trực tiếp**.

🌐 **Truy cập trực tuyến (GitHub Pages):** https://trungvuthanhcl.github.io/vietnam-typhoon-tracker/

## Tính năng chính
- **Bản đồ Google Maps đa chế độ:** Vệ tinh+ (Hybrid), Bản đồ (Roadmap), Địa hình (Terrain), Vệ tinh thuần và Nền tối khí tượng.
- **3 thang đo cường độ bão:** **Beaufort 17 cấp (QĐ 18/2021/QĐ-TTg VN)**, **Beaufort 30 cấp mở rộng (Cấp 0 – Cấp 30 theo công thức WMO $v = 0.836 \cdot B^{3/2}$)** và **Saffir-Simpson (TD – Cat 5)**, hiển thị đầy đủ đơn vị **m/s**, **km/h**, **knots** và **hPa**.
- **Mô phỏng quỹ đạo (Playback):** Xem tâm bão xoay di chuyển theo mốc 3–6 giờ, vòng bán kính gió mạnh (R34/R64), biểu đồ tốc độ gió (m/s) – áp suất (hPa) và bảng tọa độ chi tiết.
- **Truy vấn theo tọa độ công trình (`📍 Tra cứu điểm`):** Chọn điểm trên Google Maps hoặc nhập tọa độ + bán kính (`25–400 km`) để thống kê tần suất bão và gió cực đại cho vị trí dự án.
- **Tự động cập nhật đa nguồn (`🟢 Trực tiếp`):** Tự động đồng bộ mỗi 6 giờ qua **GitHub Actions** từ:
  - Digital Typhoon (NII Nhật Bản) — `agora.ex.nii.ac.jp`
  - Zoom Earth — `zoom.earth`
  - Windy Live Map — `windy.com`
  - Trung tâm Dự báo KTTV Quốc gia — `nchmf.gov.vn/kttv/`
  - JMA RSMC Tokyo, JTWC (US Navy), GDACS (UN/EU) và NOAA NCEI IBTrACS v04r01.
- **Thống kê & Xuất dữ liệu:** Biểu đồ theo năm, tháng, vùng miền, phân bố Beaufort 17/30 cấp, Top 15 cơn bão mạnh nhất, xuất **CSV (Excel)** & **GeoJSON (QGIS/ArcGIS)**.

## Chạy cục bộ (tùy chọn)
Nhấp đúp `index.html` hoặc chạy `run.bat` (`python server.py 8788`).
