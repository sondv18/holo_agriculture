// SPDX-License-Identifier: GPL-3.0-or-later
// Dữ liệu mẫu để dùng thử (chọn trong wizard). Toàn bộ hàng mẫu có tiền tố mã "DEMO".
// Tên hàng dùng tên chung / hoạt chất, không gắn nhãn hiệu thật; số đăng ký là số giả.
// KHÔNG có liều lượng, cách dùng: phần mềm không tư vấn sử dụng thuốc BVTV (BR-20).
import { addDays, isoToday, type ProductKind, type ToxicityGroup } from '@agriculture/shared';
import type { Row } from '../db/database.ts';
import type { AppContext } from '../core/context.ts';
import { loadActor } from './auth.ts';
import { saveCategory, saveProduct } from './catalog.ts';
import { saveSeason } from './debts.ts';
import { confirmReceipt, saveReceipt } from './inventory.ts';
import { saveCustomer, saveSupplier } from './partners.ts';

export function seedSampleData(ctx: AppContext, adminId: string): void {
  const actor = loadActor(ctx, adminId, 'seed')!;
  const unit = (name: string) => ctx.db.get<Row>('SELECT id FROM units WHERE name = ?', name)!.id as string;
  const cat = {
    seed: saveCategory(ctx, actor, null, { name: 'Giống cây trồng', active: true }),
    fert: saveCategory(ctx, actor, null, { name: 'Phân bón', active: true }),
    pest: saveCategory(ctx, actor, null, { name: 'Thuốc bảo vệ thực vật', active: true }),
    supp: saveCategory(ctx, actor, null, { name: 'Vật tư, dụng cụ', active: true }),
  };
  type U = { u: string; f: number; retail: number; whole?: number; bc?: string };
  type Info = { kind: ProductKind; ingredient?: string; spec?: string; tox?: ToxicityGroup; crops?: string; pests?: string; reg?: string; maker?: string; lots?: boolean; storage?: string | null };
  const P = (sku: string, name: string, categoryId: string, units: U[], d: Info) =>
    saveProduct(ctx, actor, null, {
      sku,
      name,
      categoryId,
      trackInventory: true,
      active: true,
      trackLots: d.lots ?? true,
      productKind: d.kind,
      activeIngredient: d.ingredient ?? null,
      spec: d.spec ?? null,
      toxicityGroup: d.tox ?? null,
      targetCrops: d.crops ?? null,
      targetPests: d.pests ?? null,
      registrationNo: d.reg ?? null,
      manufacturer: d.maker ?? null,
      storageNote: d.storage === undefined ? 'Nơi khô ráo, thoáng mát, xa thực phẩm và tầm tay trẻ em' : d.storage,
      units: units.map((x) => ({
        unitId: unit(x.u),
        factor: x.f,
        isBase: x.f === 1,
        retailPriceMinor: x.retail,
        wholesalePriceMinor: x.whole ?? null,
        barcodes: x.bc ? [x.bc] : [],
        active: true,
      })),
    });
  const ids: Record<string, string> = {};
  // Phân bón: cơ sở Kg, quy đổi Bao 50 kg và Tấn (1000 kg).
  ids.npk = P(
    'DEMO01',
    'Phân NPK 16-16-8 (mẫu)',
    cat.fert,
    [
      { u: 'Kg', f: 1, retail: 16000, bc: '2000000000015' },
      { u: 'Bao', f: 50, retail: 780000, whole: 750000, bc: '2000000000022' },
      { u: 'Tấn', f: 1000, retail: 15200000, whole: 14800000 },
    ],
    { kind: 'fertilizer', spec: 'NPK 16-16-8, bao 50 kg', reg: 'DEMO-PB-0001', maker: 'Công ty Phân bón Mẫu' },
  );
  ids.urea = P(
    'DEMO02',
    'Phân Urê hạt đục (mẫu)',
    cat.fert,
    [
      { u: 'Kg', f: 1, retail: 13000, bc: '2000000000039' },
      { u: 'Bao', f: 50, retail: 630000, whole: 610000, bc: '2000000000046' },
    ],
    { kind: 'fertilizer', spec: 'N 46%, bao 50 kg', reg: 'DEMO-PB-0002', maker: 'Công ty Phân bón Mẫu' },
  );
  // Thuốc BVTV: cơ sở Chai, quy đổi Thùng; thông tin hoạt chất / nhóm độc ghi theo nhãn (dữ liệu giả).
  ids.insect = P(
    'DEMO03',
    'Thuốc trừ sâu mẫu A 25EC 480ml',
    cat.pest,
    [
      { u: 'Chai', f: 1, retail: 95000, bc: '2000000000053' },
      { u: 'Thùng', f: 20, retail: 1800000, whole: 1750000, bc: '2000000000060' },
    ],
    { kind: 'pesticide', ingredient: 'Hoạt chất mẫu A', spec: '25EC, chai 480 ml', tox: 'II', crops: 'Lúa', pests: 'Sâu cuốn lá', reg: 'DEMO-BVTV-0001', maker: 'Công ty BVTV Mẫu' },
  );
  ids.fungi = P(
    'DEMO04',
    'Thuốc trừ bệnh mẫu B 75WP gói 100g',
    cat.pest,
    [
      { u: 'Gói', f: 1, retail: 25000, bc: '2000000000077' },
      { u: 'Thùng', f: 100, retail: 2300000, bc: '2000000000084' },
    ],
    { kind: 'pesticide', ingredient: 'Hoạt chất mẫu B', spec: '75WP, gói 100 g', tox: 'III', crops: 'Lúa, rau màu', pests: 'Đạo ôn, thán thư', reg: 'DEMO-BVTV-0002', maker: 'Công ty BVTV Mẫu' },
  );
  ids.herb = P(
    'DEMO05',
    'Thuốc trừ cỏ mẫu C 1 lít',
    cat.pest,
    [
      { u: 'Chai', f: 1, retail: 120000, bc: '2000000000091' },
      { u: 'Thùng', f: 12, retail: 1380000 },
    ],
    { kind: 'pesticide', ingredient: 'Hoạt chất mẫu C', spec: 'SL, chai 1 lít', tox: 'II', crops: 'Lúa', pests: 'Cỏ lồng vực', reg: 'DEMO-BVTV-0003', maker: 'Công ty BVTV Mẫu' },
  );
  // Giống: cơ sở Kg, Bao 10 kg; có hạn dùng (tỷ lệ nảy mầm).
  ids.rice = P(
    'DEMO06',
    'Lúa giống mẫu cấp xác nhận',
    cat.seed,
    [
      { u: 'Kg', f: 1, retail: 22000, bc: '2000000000107' },
      { u: 'Bao', f: 10, retail: 210000, bc: '2000000000114' },
    ],
    { kind: 'seed', spec: 'Cấp xác nhận, bao 10 kg', crops: 'Lúa', reg: 'DEMO-G-0001', maker: 'Trung tâm Giống Mẫu' },
  );
  ids.sprayer = P('DEMO07', 'Bình phun đeo vai 16 lít', cat.supp, [{ u: 'Cái', f: 1, retail: 450000, bc: '2000000000121' }], { kind: 'supplies', lots: false, storage: null });
  ids.film = P(
    'DEMO08',
    'Màng phủ nông nghiệp (mẫu)',
    cat.supp,
    [
      { u: 'Mét', f: 1, retail: 3500 },
      { u: 'Cuộn', f: 400, retail: 1300000 },
    ],
    { kind: 'supplies', lots: false, storage: null },
  );

  // Mùa vụ mẫu tính theo ngày hiện tại để luôn có một vụ đang diễn ra và một vụ đã qua hạn trả.
  const today = isoToday(ctx.now(), ctx.tz());
  const prevSeason = saveSeason(ctx, actor, null, { name: 'Hè Thu (mẫu)', startDate: addDays(today, -230), endDate: addDays(today, -60), dueDate: addDays(today, -40), note: 'Dữ liệu mẫu', active: true });
  saveSeason(ctx, actor, null, { name: 'Đông Xuân (mẫu)', startDate: addDays(today, -30), endDate: addDays(today, 110), dueDate: addDays(today, 130), note: 'Dữ liệu mẫu', active: true });

  const sup = saveSupplier(ctx, actor, null, { name: 'Đại lý cấp 1 Mẫu', phone: '0900000000', address: null, note: 'Dữ liệu mẫu', active: true });
  saveSupplier(ctx, actor, null, { name: 'Công ty Giống Mẫu', phone: '0900000001', address: null, note: 'Dữ liệu mẫu', active: true, openingPayableMinor: 5_000_000 });
  saveCustomer(ctx, actor, null, {
    name: 'Anh Ba (nông hộ mẫu)',
    phone: '0911111111',
    groupId: null,
    creditLimitMinor: 20_000_000,
    address: 'Ấp 1',
    region: 'Xã Mẫu A',
    farmNote: 'Lúa 2 ha',
    taxCode: null,
    note: null,
    active: true,
  });
  const c2 = saveCustomer(ctx, actor, null, {
    name: 'Chị Tư (nông hộ mẫu)',
    phone: '0922222222',
    groupId: null,
    creditLimitMinor: 10_000_000,
    address: 'Ấp 3',
    region: 'Xã Mẫu B',
    farmNote: 'Rau màu 0,5 ha',
    taxCode: null,
    note: null,
    active: true,
    openingDebtMinor: 3_000_000,
  });
  // Nợ đầu kỳ mẫu thuộc vụ trước, đã quá hạn trả để minh họa cảnh báo nợ quá hạn.
  ctx.db.run("UPDATE debt_items SET due_date = ?, season_id = ?, doc_no = 'Nợ vụ Hè Thu (mẫu)' WHERE customer_id = ? AND kind = 'opening'", addDays(today, -40), prevSeason, c2);

  const baseUnitOf = (productId: string) =>
    ctx.db.get<Row>('SELECT pu.id FROM product_units pu JOIN product_variants v ON v.id = pu.variant_id WHERE v.product_id = ? AND pu.is_base = 1', productId)!.id as string;
  const L = (productId: string, qty: number, cost: number, lotNo: string | null, days: number | null) => ({
    productUnitId: baseUnitOf(productId),
    qtyMilli: qty * 1000,
    unitCostMinor: cost,
    lotNo,
    expiryDate: days === null ? null : addDays(today, days),
    mfgDate: days === null ? null : addDays(today, days - 730),
  });
  const rid = saveReceipt(ctx, actor, null, {
    supplierId: sup,
    supplierInvoiceNo: 'DEMO-HD-0001',
    note: 'Tồn đầu kỳ (dữ liệu mẫu)',
    items: [
      // NPK: 2 lô, lô cận hạn được bán trước (FEFO)
      L(ids.npk, 1000, 13500, 'NPK2401', 40),
      L(ids.npk, 3000, 13800, 'NPK2507', 600),
      L(ids.urea, 2000, 11000, 'UR2503', 500),
      L(ids.insect, 60, 70000, 'SA2412', 25),
      L(ids.insect, 100, 72000, 'SA2509', 700),
      L(ids.fungi, 300, 18000, 'TB2502', 400),
      L(ids.herb, 48, 90000, 'TC2506', 650),
      L(ids.rice, 500, 17000, 'LG2511', 150),
      L(ids.sprayer, 20, 330000, null, null),
      L(ids.film, 4000, 2500, null, null),
    ],
  });
  confirmReceipt(ctx, actor, rid, { docChecked: true });
}
