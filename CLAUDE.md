# HOLO Agriculture — ghi chú cho Claude

- Phần mềm quản lý **cửa hàng vật tư nông nghiệp** (giống, phân bón, thuốc BVTV, vật tư). Đặc tả & mã
  quy tắc (BR) ở `docs/02-dac-ta.md`; mô tả ở `docs/01-mo-ta-san-pham.md`; tên kỹ thuật & giai đoạn ở
  `docs/03-ke-hoach.md`.
- Dựng từ khuôn HOLO Pharmacy (`D:/ai_code/holo_pharmacy`, chỉ đọc) → khuôn gốc
  `D:/ai_code/content_holoai/docs/KHUON-DU-AN.md`. Monorepo pnpm: `apps/server` (Fastify 5 + node:sqlite),
  `apps/web` (React 19 + Vite + Tailwind 4), `packages/shared` (`@agriculture/shared`: zod, quyền, i18n,
  hàm thuần `lot.ts`, `debt.ts`), `launcher` (C#), `installer` (NSIS).
- **Lõi lô + hạn dùng**: `packages/shared/src/lot.ts`, `apps/server/src/application/stock.ts`
  (`postMovement` nhận `lotId`, `reconcileLots`), `application/lots.ts`. Bất biến: hàng `track_lots` thì
  Σ `lot_balances` = `stock_balances`; mọi biến động phải có `lotId`.
- **Công nợ mùa vụ**: `application/debts.ts` (mùa vụ, khoản nợ `debt_items` + phân bổ `debt_allocations`,
  phí chậm trả, nông sản trừ nợ, đối chiếu, nợ quá hạn, công nợ NCC). Bất biến: dư nợ khách = Σ sổ =
  Σ dư khoản mở (`reconcileDebts`); nợ NCC = Σ sổ NCC (`reconcileSuppliers`).
- Hạn dùng / ngày vụ / hạn trả là ngày lịch `YYYY-MM-DD` theo múi giờ cửa hàng; hết hạn khi `expiry < hôm nay`.
- **Không tư vấn liều lượng, cách dùng thuốc BVTV / phân bón** (BR‑20): không thêm trường liều lượng,
  không gợi ý thuốc theo sâu bệnh. Nông sản trừ nợ chỉ ghi giá trị, không quản lý kho nông sản.
- Tên kỹ thuật `AgricultureHoloAI`; tiền tố biến `AG_`; cổng 48270; localStorage `ag.`; cookie `agsid`;
  DB `agriculture.db`.
- Node portable trên máy dev: `export PATH="/d/ai_code/pos_local/.tools/node:$PATH"` (dùng `pnpm exec`).
- Trước khi commit: `pnpm typecheck && pnpm lint && TZ=UTC pnpm test && pnpm build` (test không được
  phụ thuộc múi giờ máy). Test ngành đặt tên theo mã BR trong `tests/agriculture.test.ts`;
  `tests/i18n.test.ts` đòi mọi `t('...')` có bản dịch (`node scripts/i18n.mjs missing`, thêm vào
  `packages/shared/src/i18n/en/agriculture.ts`).
- Bất biến khuôn: tiền số nguyên đồng; số lượng milli; thời gian ms UTC; ghi trong `tx()` + audit;
  migration chỉ thêm mới; lỗi `{code,message,details}`; 428 APPROVAL_REQUIRED ⇒ PIN + `X-Approval-Token`.
- Không font-weight 800 (dùng 700). Không nhúng khóa / mật khẩu mặc định. Dữ liệu thử ở `.devdata/` (gitignore).
- Giấy phép & miễn trừ bắt buộc: MIEN-TRU-TRACH-NHIEM / DIEU-KHOAN-BO-SUNG / SECURITY + ô đồng ý Thiết lập lần đầu.
