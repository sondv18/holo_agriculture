# 03 · Kế hoạch xây dựng — HOLO Agriculture

Nguyên tắc:
- **Dựng từ khuôn HOLO Pharmacy** (`D:/ai_code/holo_pharmacy`, chỉ đọc) vì cần lô + hạn dùng, FEFO,
  cận hạn, thu hồi lô; bỏ phần riêng nhà thuốc. Khuôn gốc: `D:/ai_code/content_holoai/docs/KHUON-DU-AN.md`,
  yêu cầu ngành theo mục 31 KE-HOACH.md.
- **Mỗi giai đoạn kết thúc bằng một bản dùng được.** Test đặt tên theo mã BR trong `02-dac-ta.md`.
- Giấy phép & miễn trừ bắt buộc: `MIEN-TRU-TRACH-NHIEM.md`, `DIEU-KHOAN-BO-SUNG.md`, `SECURITY.md`,
  ô đồng ý ở màn Thiết lập lần đầu.

## Tên

| | Giá trị |
|---|---|
| Tên hiển thị | HOLO Agriculture |
| Tên kỹ thuật (exe, thư mục dữ liệu, registry, mutex) | `AgricultureHoloAI` |
| Repo dự kiến | `sondv18/holo_agriculture` (thư mục máy `D:/ai_code/holo_agriculture`) — **chưa tạo** |
| Thư mục dữ liệu Windows | `%LOCALAPPDATA%\AgricultureHoloAI\data`, file `agriculture.db` |
| Tiền tố biến môi trường | `AG_` (`AG_DATA_DIR`, `AG_WEB_DIR`, `AG_PORT`, `AG_MODE`, `AG_ALLOW_LAN`, `AG_PUBLIC_HOSTS`, `AG_SETUP_TOKEN`) |
| Khóa localStorage | `ag.` (`ag.lang`, `ag.theme`, `ag.accent`, `ag.menu`, `ag.nav`) |
| Cookie phiên | `agsid` |
| Gói | `@agriculture/shared`, `@agriculture/web`, `@agriculture/server` |
| Cổng mặc định | 48270 |
| Ảnh Docker | `ghcr.io/sondv18/holo_agriculture` |

> Đã phát hành thì **không đổi tên kỹ thuật**.

## Giai đoạn 0 — Dựng khung ✅
- Sao chép holo_pharmacy (bỏ node_modules, release, .git, dữ liệu) → đổi tên theo bảng trên.
- Bỏ đơn thuốc, thuốc kiểm soát, vai trò Dược sĩ; vai trò Chủ / Quản lý / Kế toán công nợ / Nhân viên
  bán hàng; đơn vị mặc định Kg, Bao, Tấn, Gói, Chai, Lít, Thùng, Can, Cuộn, Mét…
- **Xong khi:** typecheck, lint, test, build qua.

## Giai đoạn 1 → bản 0.1 ✅ (chưa đóng gói / phát hành)
| Màn hình | Ghi chú |
|---|---|
| Vật tư & hàng hóa | loại hàng, quy cách, hoạt chất, nhóm độc, cây trồng, sâu bệnh; đơn vị quy đổi; cảnh báo không tư vấn liều lượng |
| Nhập hàng | số lô + hạn dùng, kiểm tra chứng từ; tăng nợ phải trả đại lý |
| Bán hàng | FEFO, nhãn nhóm độc / cận hạn, hộp mùa vụ + hạn trả nợ |
| Lô & hạn dùng, Trả NCC & hủy hàng, Kiểm kê | giữ lõi lô |
| Nông hộ & công nợ | vùng, khoản nợ & hạn trả, thu nợ, nông sản trừ nợ, phí chậm trả, điều chỉnh, in đối chiếu |
| Nợ đến hạn & quá hạn | tuổi nợ, lọc vụ / vùng, xuất Excel |
| Mùa vụ | danh sách, thêm / sửa vụ |
| Đại lý & nhà cung cấp | nợ phải trả, sổ chi tiết, trả tiền |
| Báo cáo | theo mùa vụ / vùng, hàng tồn chậm |
| Cài đặt | cận hạn, số ngày nợ mặc định, phí chậm trả |

Dữ liệu mẫu: 8 mặt hàng (NPK Kg/Bao/Tấn, Urê, 3 thuốc BVTV mẫu, lúa giống, bình phun không theo lô,
màng phủ Mét/Cuộn), 2 mùa vụ, 2 đại lý (có nợ phải trả), 2 nông hộ (có nợ quá hạn), phiếu nhập có lô cận hạn.

## Giai đoạn 2 — Hoàn thiện (đề xuất)
- Báo giá, đặt hàng trước vụ, giao hàng tận ruộng.
- In phiếu nông sản trừ nợ, nhắc nợ qua tin nhắn (cần đồng ý của khách).
- Trả hàng từng phần cho khách và hoàn về lô; chuyển kho theo lô; đa chi nhánh.
- Nhập Excel danh mục kèm lô / hạn; báo cáo xuất – nhập – tồn theo lô theo kỳ.

## Giai đoạn 3 — Kết nối (**cần xác minh pháp lý trước**)
- Hóa đơn điện tử; tra cứu danh mục thuốc BVTV được phép sử dụng; sổ theo dõi mua bán thuốc BVTV theo
  quy định hiện hành.
