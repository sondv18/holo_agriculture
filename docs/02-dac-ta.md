# 02 · Đặc tả nghiệp vụ và kỹ thuật — HOLO Agriculture

Tiền lưu **số nguyên đồng**. Thời gian lưu **mili-giây UTC**. Số lượng lưu **milli** theo đơn vị cơ
sở (VD: Kg; 1 bao 50 kg = `50000000`). **Hạn dùng, ngày SX, ngày vụ, hạn trả nợ** là ngày lịch
`YYYY-MM-DD` theo múi giờ cửa hàng.

Giữ mọi bất biến của khuôn: tồn chỉ đổi qua `postMovement` trong `ctx.db.tx()` + audit; lỗi
`{code,message,details}` (lỗi nhập liệu 422 `VALIDATION`); 428 `APPROVAL_REQUIRED` ⇒ hỏi PIN rồi gửi lại
với `X-Approval-Token`; thanh toán, thu nợ, trả NCC có `Idempotency-Key`; migration chỉ thêm mới.

## 1. Mô hình dữ liệu
| Migration | Nội dung |
|---|---|
| `0002_lots` | Cột sản phẩm `track_lots`, `product_kind` (`seed`/`fertilizer`/`pesticide`/`supplies`/`other`), `active_ingredient`, `spec`, `toxicity_group` (`I`–`IV`), `target_crops`, `target_pests`, `registration_no`, `manufacturer`, `storage_note`; bảng `lots`, `lot_balances`, `lot_movements`, `lot_status_events`, `sale_item_lots`, `lot_docs`/`lot_doc_items` (trả NCC `TH-`, hủy `HH-`), `stock_count_lots` |
| `0003_agriculture` | `seasons` (mã `MV`, `start_date`, `end_date`, `due_date`); `customers.region/farm_note`; `draft_orders.season_id/debt_due_date`; `sales.season_id/region_snapshot`; `debt_items` (khoản nợ: `kind` `sale`/`opening`/`late_fee`/`adjust`, `original_minor`, `paid_minor`, `due_date`, `fee_charged_until`, `status`); `debt_allocations` (phân bổ thu nợ vào khoản); `produce_offsets` (phiếu nông sản trừ nợ `NS-`); `suppliers.payable_balance_minor`, `supplier_ledger_entries`, `supplier_payments` (`CT-`) |

**Bất biến lô:** hàng `track_lots` thì Σ `lot_balances` = `stock_balances` (`reconcileLots`).
**Bất biến công nợ:** `customers.debt_balance_minor` = Σ sổ công nợ = Σ dư khoản nợ đang mở
(`reconcileDebts`); nợ phải trả NCC = Σ sổ NCC (`reconcileSuppliers`). Test kiểm sau mỗi ca thử.

## 2. Hàm thuần (`packages/shared`)
- `lot.ts`: `expiryState` (hết hạn khi `expiry < hôm nay`; cận hạn khi còn ≤ `nearExpiryDays`), `fefoPlan`.
- `debt.ts`: `seasonForDate` (vụ đang dùng chứa ngày bán, vụ bắt đầu muộn nhất thắng),
  `resolveDueDate` (hạn ghi trên đơn > hạn cuối vụ nếu ≥ ngày bán > ngày bán + `defaultDebtDays`),
  `allocatePayment` (khoản đến hạn sớm trước, cùng hạn thì khoản ghi trước), `lateFee`,
  `agingBucket` (`not_due`, `d1_30`, `d31_90`, `over_90`), `produceValue` (SL milli × đơn giá, làm tròn).

**Phí chậm trả** (`lateFeeMode`): `none`; `interest` = dư nợ × `lateFeeRateBp`/10000 × số ngày / 30,
tính từ hạn trả khi đã quá hạn hơn `lateFeeGraceDays`, không tính lại khoảng đã ghi (`fee_charged_until`);
`penalty` = một lần dư nợ × tỷ lệ khi quá ân hạn. Phí ghi thành khoản nợ `late_fee` (sổ `adjust` /
`late_fee`), tự ghi trước khi thu nợ / trừ nông sản, hoặc bấm *Ghi phí chậm trả*.

## 3. Quy tắc nghiệp vụ (BR)
Test ở `tests/agriculture.test.ts` (tên test bắt đầu bằng mã BR); khuôn ở `tests/acceptance.test.ts`.

| Mã | Quy tắc |
|---|---|
| BR‑01 | Hàng **theo lô** bắt buộc số lô + hạn dùng khi nhập; mọi biến động kho phải chỉ rõ lô (`LOT_REQUIRED`) |
| BR‑02 | Tồn từng lô không âm; cài đặt *cho bán âm* không áp dụng cho hàng theo lô |
| BR‑03 | **Chặn bán hàng hết hạn**; không đủ hàng còn hạn ⇒ 409 `INSUFFICIENT_VALID_STOCK` |
| BR‑04 | **FEFO**: xuất lô hạn gần trước, tự chia nhiều lô; hóa đơn ghi lô, hạn |
| BR‑05 | **Cảnh báo cận hạn** (mặc định 90 ngày): danh sách, số lô cần chú ý, nhãn ở màn bán, xuất Excel |
| BR‑06 | Không nhập lô đã hết hạn (`LOT_EXPIRED`); ngày SX không sau hạn dùng |
| BR‑07 | Phiếu nhập hàng theo lô cần NCC, số chứng từ, xác nhận *đã kiểm tra chứng từ* (lưu người + thời điểm) |
| BR‑08 | Cùng số lô khác hạn ⇒ từ chối (`LOT_EXPIRY_MISMATCH`); cùng lô cùng hạn ⇒ cộng dồn |
| BR‑09 | **Quy đổi đơn vị**: bao / tấn / thùng / cuộn quy về đơn vị cơ sở (kg, chai, mét) rồi xuất lô; số lẻ theo cấu hình đơn vị |
| BR‑10 | **Danh mục thuốc BVTV**: hoạt chất, nhóm độc (theo nhãn), cây trồng, sâu bệnh, số đăng ký; tìm theo hoạt chất / sâu bệnh; lọc loại hàng; hàng không phải thuốc BVTV không có nhóm độc |
| BR‑11 | Lô **cách ly / thu hồi** không bán được; đổi trạng thái cần `lots.manage` hoặc PIN + lý do; lô thu hồi không quay lại lưu hành |
| BR‑12 | **Truy vết lô**: nhập từ đại lý nào, bán cho nông hộ nào (kèm vùng), trả / hủy, còn bao nhiêu |
| BR‑13 | **Kiểm kê theo lô**: chênh lệch ghi vào đúng lô |
| BR‑14 | **Hủy hàng** cần biên bản (hình thức, người chứng kiến) + `inventory.dispose`; **trả NCC** theo lô (kể cả lô thu hồi) + `inventory.supplier_return`; chống gửi trùng |
| BR‑15 | Hủy đơn hoàn về **đúng lô**; đơn bán chịu chưa thu ⇒ khoản nợ bị hủy |
| BR‑16 | Chống gửi trùng: thanh toán / thu nợ / trả NCC cùng `Idempotency-Key` chỉ ghi một lần |
| BR‑17 | Lưu vết: bán chịu, thu nợ, nông sản trừ nợ, phí chậm trả, điều chỉnh nợ, đổi mùa vụ, đổi trạng thái lô ghi `audit_logs` |
| BR‑18 | Ca làm việc và đối soát tiền cuối ca giữ từ khuôn; nông sản trừ nợ **không** vào két tiền |
| BR‑19 | Phân quyền: Kế toán công nợ thu nợ, trừ nông sản, ghi phí, điều chỉnh nợ, công nợ đại lý, xem báo cáo; không bán hàng, không nhập kho |
| BR‑20 | **Không tư vấn liều lượng / cách dùng**: danh mục không có trường liều lượng; phần mềm không gợi ý thuốc theo sâu bệnh để phun; người dùng tự tuân thủ quy định thuốc BVTV |
| BR‑21 | **Mùa vụ**: đơn bán chịu tự gắn vụ chứa ngày bán (vụ bắt đầu muộn nhất thắng), đổi được trên đơn; vụ cần `seasons.manage` |
| BR‑22 | **Hạn mức nợ**: bán chịu vượt hạn mức cần quyền `debt.override_limit` hoặc PIN; nhân viên không tự đặt hạn mức |
| BR‑23 | **Hạn trả**: hạn ghi trên đơn (không trước hôm nay) > hạn cuối vụ > ngày bán + `defaultDebtDays` (mặc định 120) |
| BR‑24 | **Thu nợ bằng tiền** cần ca đang mở, không vượt dư nợ, chống gửi trùng, phiếu `TN-` |
| BR‑25 | **Phân bổ** thu nợ / trừ nông sản vào khoản đến hạn sớm trước |
| BR‑26 | **Phí chậm trả** theo cấu hình (không tính / lãi theo ngày / phạt một lần, ân hạn); ghi một lần, không tính lại khoảng đã ghi |
| BR‑27 | **Nông sản trừ nợ**: giá trị = số lượng × đơn giá quy đổi; không vượt nợ (`OFFSET_EXCEEDS_DEBT`); không đụng két, không nhập kho; quyền `debt.produce` |
| BR‑28 | **Đối chiếu công nợ** theo khoảng ngày: đầu kỳ + tăng − giảm = cuối kỳ; kèm khoản còn mở, hạn trả, phí tạm tính; in A4 có chỗ ký |
| BR‑29 | **Nợ quá hạn** theo tuổi nợ (chưa đến hạn, 1–30, 31–90, > 90 ngày), lọc vụ / vùng, xuất Excel |
| BR‑30 | **Điều chỉnh công nợ** cần lý do + `debt.adjust`; không giảm quá dư nợ; hủy đơn bán chịu đã thu một phần bị chặn (`DEBT_ALREADY_COLLECTED`) |
| BR‑31 | **Công nợ đại lý cấp 1 / NCC**: nhập hàng tăng, trả hàng / trả tiền giảm, không trả quá nợ, chống gửi trùng, quyền `suppliers.debt` |
| BR‑32 | **Báo cáo** doanh thu theo mùa vụ, theo vùng; hàng tồn chậm (còn tồn, không bán trong N ngày) |

## 4. Phân quyền (thêm so với khuôn)
| Quyền | Chủ | Quản lý | Kế toán công nợ | NV bán hàng |
|---|---|---|---|---|
| `lots.manage`, `inventory.dispose`, `inventory.supplier_return` | ✓ | ✓ | — | PIN |
| `seasons.manage` | ✓ | ✓ | — | — |
| `debt.collect` | ✓ | ✓ | ✓ | ✓ |
| `debt.produce`, `debt.late_fee`, `debt.adjust` | ✓ | ✓ | ✓ | — |
| `suppliers.debt` | ✓ | ✓ | ✓ | — |
| `debt.override_limit` | ✓ | ✓ | — | PIN |

## 5. API thêm
- `GET/POST/PUT /api/seasons`
- `GET /api/customers/:id/debt-items[?all=1]`, `POST /api/customers/:id/debt-payments`,
  `POST /api/customers/:id/produce-offsets`, `GET /api/produce-offsets/:id`,
  `POST /api/customers/:id/late-fees`, `POST /api/customers/:id/debt-adjustments`,
  `GET /api/customers/:id/statement?from&to`, `GET /api/regions`
- `GET /api/debts/overdue?seasonId&region&onlyOverdue&format=xlsx`
- `GET /api/suppliers/:id/ledger`, `POST /api/suppliers/:id/payments`, `POST /api/suppliers/:id/debt-adjustments`
- `GET /api/reports/revenue?groupBy=season|region`, `GET /api/reports-slow-stock?days&format`
- Lô: `GET /api/lots…`, `POST /api/lots/:id/status`, `GET /api/lots/:id/trace`, `GET/POST /api/lot-docs`

## 6. Cài đặt thêm
`nearExpiryDays` (90), `defaultDebtDays` (120), `lateFeeMode` (`none`), `lateFeeRateBp` (0, tối đa 1000
= 10 %), `lateFeeGraceDays` (0) — màn Cài đặt › *Hạn dùng & công nợ mùa vụ*.
