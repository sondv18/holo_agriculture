# HOLO Agriculture

Phần mềm quản lý cửa hàng vật tư nông nghiệp (giống, phân bón, thuốc BVTV, vật tư): bán hàng theo **lô và hạn dùng**, quy đổi đơn vị, kho, **công nợ theo mùa vụ** cho nông hộ và đại lý. Dùng theo một trong hai cách:

- **Cài trên một máy Windows** tại quầy: không cần Internet, dữ liệu nằm trên máy của bạn.
- **Cài lên máy chủ (VPS)**: chủ và nhân viên vào bằng trình duyệt từ bất cứ đâu.

 Phần mềm tự do, giấy phép **GPL-3.0-or-later**, dùng miễn phí, phi thương mại. **Không tư vấn liều lượng, cách dùng thuốc BVTV hay phân bón**; người bán và người dùng tự tuân thủ quy định về thuốc bảo vệ thực vật và lãi suất.

## Tính năng chính

- Danh mục vật tư: loại hàng, quy cách, hãng, số đăng ký; thuốc BVTV có **hoạt chất, nhóm độc, cây trồng, sâu bệnh** (ghi theo nhãn); quy đổi **Kg / Bao / Tấn**, Chai / Thùng, Mét / Cuộn, mã vạch từng đơn vị.
- Nhập kho theo **số lô + hạn dùng**, kiểm tra chứng từ; bán xuất **FEFO**, **chặn bán hàng hết hạn**, cảnh báo cận hạn; cách ly / **thu hồi lô**, truy vết lô tới nông hộ; trả đại lý, biên bản hủy hàng, kiểm kê theo lô.
- **Mùa vụ**: đơn bán chịu gắn vụ, hạn trả nợ cuối vụ.
- **Công nợ nông hộ**: hạn mức nợ, thu nợ bằng tiền hoặc **nông sản trừ nợ**, phí chậm trả tùy cấu hình (mặc định không tính), điều chỉnh nợ, **in đối chiếu công nợ**, nợ quá hạn theo vụ / vùng.
- **Công nợ đại lý cấp 1**: nợ phải trả theo nhập / trả hàng, trả tiền.
- Báo cáo doanh thu – lãi gộp theo mùa vụ, vùng; hàng tồn chậm; xuất Excel.
- Giữ từ khuôn HOLO: nhiều đơn tạm, quét mã vạch, phím tắt; tiền mặt / VietQR / thẻ / ghi nợ; ca + đối chiếu tiền; phân quyền Chủ / Quản lý / Kế toán công nợ / Nhân viên bán hàng, duyệt PIN; in hóa đơn nhiệt, tem; sao lưu tự động; Tiếng Việt / English.

## Cài đặt (người dùng)

Tải tại [trang Releases](https://github.com/sondv18/holo_agriculture/releases): `AgricultureHoloAI-<phiên bản>-Setup.exe` (cài cho người dùng hiện tại, không cần quyền Administrator) hoặc bản `portable.zip` (giải nén và chạy `AgricultureHoloAI.exe`). Yêu cầu Windows 10/11 64-bit có Microsoft Edge. Xem [hướng dẫn nhanh](docs/user-guide/HUONG-DAN-NHANH.txt).

## Cài lên máy chủ (VPS)

Một lệnh trên VPS Ubuntu/Debian (Docker + HTTPS tự động):

```bash
curl -fsSL https://raw.githubusercontent.com/sondv18/holo_agriculture/main/deploy/install.sh -o install.sh
sudo bash install.sh
```

Chi tiết: [Cài HOLO Agriculture lên máy chủ](docs/user-guide/cai-dat-may-chu-vps.md). Image: `ghcr.io/sondv18/holo_agriculture`.

## Phát triển

Mã nguồn: https://github.com/sondv18/holo_agriculture


Yêu cầu: Node.js ≥ 26 (dùng `node:sqlite`), pnpm 10, Windows để build launcher.

```powershell
pnpm install
pnpm test            # kiểm thử (vitest) - gồm nghiệm thu T01–T24 và test ngành theo mã BR (chạy TZ=UTC như CI)
pnpm typecheck
pnpm build           # build web (Vite) + bundle server (esbuild)
pnpm package         # đóng gói release/ (launcher C#, runtime Node, portable zip, Setup.exe nếu có NSIS)
```

Chạy thử khi phát triển: `pnpm --filter @agriculture/server dev` (cổng 48270, dữ liệu theo `AG_DATA_DIR`) và `pnpm --filter @agriculture/web dev` (Vite proxy `/api`).

Cấu trúc:

| Thư mục | Nội dung |
|---|---|
| `apps/server` | Fastify + node:sqlite, nghiệp vụ trong `src/application`, HTTP trong `src/http` |
| `apps/web` | React + Vite + Tailwind, màn POS tại `src/pages/pos` |
| `packages/shared` | Tiền tệ số nguyên, VietQR, mã vạch, phân quyền, schema zod dùng chung |
| `launcher` | Launcher C# .NET Framework 4.8 (khay hệ thống, chạy server ẩn, mở Edge `--app`) |
| `installer` | Script NSIS |
| `docs` | Mô tả, đặc tả (mã BR), kế hoạch, ADR, hướng dẫn |

## Giấy phép

Copyright © HOLO Agriculture contributors. Phát hành theo [GNU GPL v3 hoặc mới hơn](LICENSE). Phần mềm cung cấp "nguyên trạng", không bảo hành. Các thành phần bên thứ ba giữ giấy phép riêng (xem `THIRD_PARTY_LICENSES.txt` trong bản phát hành).

## Miễn trừ trách nhiệm, điều khoản bổ sung, bảo mật

HOLO Agriculture được cung cấp **nguyên trạng, không có bảo hành**. Tác giả chỉ chịu trách nhiệm về bản phát hành chính thức tại kho mã này; **bản do người khác sửa đổi, đóng gói lại hoặc tải từ nguồn khác thuộc trách nhiệm của người sửa đổi, phân phối**, kể cả lỗi bảo mật do họ gây ra.

- [MIEN-TRU-TRACH-NHIEM.md](MIEN-TRU-TRACH-NHIEM.md): miễn trừ trách nhiệm (tiếng Việt, có tóm tắt tiếng Anh).
- [DIEU-KHOAN-BO-SUNG.md](DIEU-KHOAN-BO-SUNG.md): điều khoản bổ sung theo Điều 7 GPL-3 (bản sửa đổi phải ghi rõ, không dùng tên và thương hiệu HOLO, bồi hoàn).
- [SECURITY.md](SECURITY.md): cơ chế bảo mật và cách báo lỗ hổng (báo riêng, không mở issue công khai).

The additional terms under GPLv3 section 7 in `DIEU-KHOAN-BO-SUNG.md` apply to this program and all modified versions.
