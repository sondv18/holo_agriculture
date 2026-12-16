# 01 · Mô tả sản phẩm — HOLO Agriculture

HOLO Agriculture là phần mềm quản lý **cửa hàng vật tư nông nghiệp** (giống, phân bón, thuốc bảo vệ
thực vật, vật tư) thuộc bộ HOLO. Dựng từ khuôn HOLO Pharmacy (lõi **lô + hạn dùng**, FEFO, cận hạn,
thu hồi lô), bỏ phần riêng nhà thuốc (đơn thuốc, dược sĩ, thuốc kiểm soát), thêm **quy đổi đơn vị**
nông nghiệp và **công nợ theo mùa vụ**.

Chạy theo hai cách như khuôn: cài trên một máy Windows (exe, không cần Internet) hoặc máy chủ VPS
(Docker + HTTPS, vào bằng trình duyệt).

## 1. Đối tượng
- Cửa hàng / đại lý cấp 2 bán vật tư nông nghiệp cho nông hộ, 1 điểm bán (đa chi nhánh: GĐ sau).
- Người dùng: **Chủ cửa hàng**, **Quản lý**, **Kế toán công nợ** (thu nợ, nông sản trừ nợ, công nợ
  đại lý; không bán hàng, không sửa kho), **Nhân viên bán hàng**.

## 2. Lõi nghiệp vụ
| Lõi | Nội dung |
|---|---|
| Danh mục vật tư | Loại hàng (giống, phân bón, thuốc BVTV, vật tư, khác), quy cách, hãng, số đăng ký, bảo quản; thuốc BVTV thêm **hoạt chất, nhóm độc (theo nhãn), cây trồng, sâu bệnh đăng ký**; tìm theo tên, hoạt chất, cây trồng, sâu bệnh |
| Quy đổi đơn vị | Kg / Bao 50 kg / Tấn, Chai / Thùng, Gói, Mét / Cuộn…; mỗi đơn vị một mã vạch, giá; số lẻ ở đơn vị cơ sở |
| Nhập kho theo lô | Số lô, hạn dùng, ngày SX từng dòng; bắt buộc NCC + số chứng từ + xác nhận đã kiểm tra chứng từ; không nhập lô hết hạn; nhập hàng tăng **nợ phải trả đại lý** |
| Bán hàng | FEFO (hạn gần trước), **chặn bán hết hạn**, nhãn cận hạn và nhóm độc; bán chịu gắn **mùa vụ** và **hạn trả** |
| Lô & hạn dùng | Cận hạn / hết hạn, cách ly / thu hồi, truy vết lô (nhập từ đại lý nào, bán cho nông hộ nào), trả NCC, biên bản hủy hàng, kiểm kê theo lô |
| Mùa vụ | Tên vụ, ngày bắt đầu / kết thúc, **hạn trả nợ cuối vụ**; đơn bán chịu tự gắn vụ theo ngày bán |
| Công nợ nông hộ | Mỗi đơn bán chịu là một **khoản nợ** có hạn trả; **hạn mức nợ** (vượt cần PIN); thu nợ bằng **tiền** hoặc **nông sản trừ nợ** (chỉ ghi nhận giá trị, không quản lý kho nông sản); phân bổ khoản đến hạn sớm trước; **phí chậm trả** tùy cấu hình (không tính / lãi theo ngày / phạt một lần, có ân hạn); điều chỉnh nợ có lý do; **in đối chiếu công nợ** cho khách; báo cáo nợ quá hạn theo tuổi nợ, vụ, vùng |
| Công nợ đại lý cấp 1 | Nợ phải trả tăng khi nhập hàng, giảm khi trả hàng / trả tiền; sổ chi tiết, điều chỉnh |
| Báo cáo | Doanh thu – lãi gộp theo ngày, hàng, nhóm, thu ngân, khách, hình thức thanh toán, **mùa vụ, vùng**; hàng tồn chậm; xuất Excel |
| Giữ từ khuôn | Ca & đối soát tiền, hủy đơn hoàn đúng lô, sao lưu, phân quyền + duyệt PIN, nhật ký thao tác, Tiếng Việt / English |

## 3. Quy trình chính
1. **Đầu vụ**: tạo mùa vụ (VD: Đông Xuân, hạn trả sau thu hoạch) ở màn *Mùa vụ*.
2. **Nhập**: phiếu nhập → chọn đại lý cấp 1, số chứng từ → từng dòng số lô, hạn dùng → xác nhận đã kiểm
   tra chứng từ ⇒ tồn lô tăng, nợ phải trả đại lý tăng.
3. **Bán chịu**: chọn nông hộ → quét hàng (bao, kg, chai…) → xem lô FEFO, vụ và hạn trả (đổi được) →
   thanh toán *ghi nợ* ⇒ tạo khoản nợ, vượt hạn mức thì quản lý duyệt PIN.
4. **Cuối vụ**: màn *Nợ đến hạn & quá hạn* lọc theo vụ / vùng → thu tiền hoặc ghi **nông sản trừ nợ**
   (tên nông sản × số lượng × đơn giá quy đổi) → phí chậm trả (nếu bật) tự ghi trước khi thu →
   **in đối chiếu công nợ** cho khách ký.
5. **Thu hồi lô**: đổi trạng thái thu hồi (chặn bán ngay) → truy vết người mua → trả đại lý / hủy.

## 4. Không làm (cố ý)
- **Không tư vấn liều lượng, cách dùng, pha trộn thuốc BVTV hay phân bón** (BR‑20): danh mục không có
  trường liều lượng; thông tin hoạt chất, nhóm độc, cây trồng, sâu bệnh do người dùng nhập theo nhãn.
  **Người bán và người dùng tự tuân thủ quy định về thuốc bảo vệ thực vật** (danh mục được phép, điều
  kiện buôn bán, ghi chép, bảo quản).
- **Mức lãi / phạt chậm trả** do cửa hàng và khách thỏa thuận; người dùng tự kiểm tra quy định pháp luật
  về lãi suất trước khi bật.
- Không quản lý kho nông sản, không thu mua nông sản (chỉ ghi giá trị trừ nợ).
- Không kết nối hóa đơn điện tử, cơ sở dữ liệu thuốc BVTV quốc gia ở bản 0.1.

## 5. Phạm vi theo giai đoạn
- **GĐ0** dựng khung từ khuôn, đổi tên kỹ thuật, vai trò Kế toán công nợ, đơn vị nông nghiệp.
- **GĐ1 → 0.1** lô / hạn dùng, danh mục BVTV, quy đổi đơn vị, mùa vụ, công nợ nông hộ và đại lý,
  báo cáo mùa / vùng / tồn chậm, test theo mã BR, dữ liệu mẫu.
- **GĐ2+** xem `03-ke-hoach.md`.
