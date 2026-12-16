// SPDX-License-Identifier: GPL-3.0-or-later
// Nghiệp vụ cửa hàng vật tư nông nghiệp: lô + hạn dùng, FEFO, quy đổi bao/kg/tấn, danh mục thuốc BVTV,
// mùa vụ, công nợ theo mùa vụ (hạn trả cuối vụ, phí chậm trả, nông sản trừ nợ, đối chiếu), công nợ đại lý.
// Mỗi test mang mã quy tắc BR-xx trong docs/02-dac-ta.md.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { addDays, agingBucket, allocatePayment, expiryState, fefoPlan, isoToday, lateFee, produceValue, resolveDueDate, seasonForDate } from '@agriculture/shared';
import { Client, idem, makeEnv, openShift, unitIdOf, type TestEnv } from './helpers.ts';
import { reconcileStock } from '../apps/server/src/application/inventory.ts';
import { reconcileLots } from '../apps/server/src/application/stock.ts';
import { reconcileDebts, reconcileSuppliers } from '../apps/server/src/application/debts.ts';

let env: TestEnv;
let admin: Client;
let supplierId: string;

beforeEach(async () => {
  env = await makeEnv();
  admin = await Client.login(env);
  supplierId = (await admin.ok<any>('POST', '/suppliers', { name: 'Đại lý cấp 1 Test', active: true })).id;
});
afterEach(async () => {
  expect(reconcileStock(env.ctx)).toEqual([]);
  expect(reconcileLots(env.ctx)).toEqual([]);
  expect(reconcileDebts(env.ctx)).toEqual([]);
  expect(reconcileSuppliers(env.ctx)).toEqual([]);
  await env.close();
});

const today = () => isoToday(env.clock.now, env.ctx.tz());
const day = (n: number) => addDays(today(), n);
const DAY = 86_400_000;
const BC: [string, string, string] = ['8930000001001', '8930000001002', '8930000001003'];

/** Phân bón theo lô: Kg (cơ sở) / Bao 50 kg / Tấn. */
async function fert(name: string, extra: Record<string, unknown> = {}) {
  const p = await admin.ok<any>('POST', '/products', {
    name,
    trackInventory: true,
    trackLots: true,
    productKind: 'fertilizer',
    spec: 'NPK test',
    active: true,
    units: [
      { unitId: await unitIdOf(admin, 'Kg'), factor: 1, isBase: true, retailPriceMinor: 16000, barcodes: [BC[0]], active: true },
      { unitId: await unitIdOf(admin, 'Bao'), factor: 50, isBase: false, retailPriceMinor: 780000, barcodes: [BC[1]], active: true },
      { unitId: await unitIdOf(admin, 'Tấn'), factor: 1000, isBase: false, retailPriceMinor: 15200000, barcodes: [BC[2]], active: true },
    ],
    ...extra,
  });
  return { p, unit: (f: number) => p.units.find((u: any) => u.factor === f).id as string };
}

/** Vật tư không theo lô, giá 100.000 đ / cái. */
async function tool(name = 'Bình phun test', bc = '8930000009001') {
  const p = await admin.ok<any>('POST', '/products', {
    name,
    trackInventory: true,
    productKind: 'supplies',
    active: true,
    units: [{ unitId: await unitIdOf(admin, 'Cái'), factor: 1, isBase: true, retailPriceMinor: 100000, barcodes: [bc], active: true }],
  });
  const r = await admin.ok<any>('POST', '/inventory/receipts', { items: [{ productUnitId: p.units[0].id, qtyMilli: 1000_000, unitCostMinor: 60000 }] });
  await admin.ok('POST', `/inventory/receipts/${r.id}/confirm`);
  return p;
}

type LotLine = { unitId: string; qty: number; lotNo: string; expiry: string; cost?: number };
async function receiveLots(lines: LotLine[], c: Client = admin) {
  const r = await c.ok<any>('POST', '/inventory/receipts', {
    supplierId,
    supplierInvoiceNo: 'HD-' + Math.random().toString(36).slice(2, 8),
    items: lines.map((l) => ({ productUnitId: l.unitId, qtyMilli: l.qty * 1000, unitCostMinor: l.cost ?? 500, lotNo: l.lotNo, expiryDate: l.expiry })),
  });
  return c.ok<any>('POST', `/inventory/receipts/${r.id}/confirm`, { docChecked: true });
}
async function lotsOf(variantId: string, extra = '') {
  return (await admin.ok<any>('GET', `/lots?variantId=${variantId}${extra}`)).items as any[];
}
const lotQty = (lots: any[], no: string) => lots.find((l) => l.lotNo === no)?.qtyMilli ?? 0;

async function draftWith(c: Client, barcode: string, qtyMilli: number) {
  const d = await c.ok<any>('POST', '/sales/drafts', {});
  return c.ok<any>('POST', `/sales/drafts/${d.id}/items`, { barcode, qtyMilli });
}
async function pay(c: Client, draftId: string, headers: Record<string, string> = {}, key = idem()) {
  const fresh = await c.ok<any>('GET', `/sales/drafts/${draftId}`);
  return c.req(
    'POST',
    `/sales/drafts/${draftId}/checkout`,
    { expectedVersion: fresh.version, payments: [{ method: 'cash', amountMinor: fresh.totals.totalMinor, tenderedMinor: fresh.totals.totalMinor }], debtMinor: 0 },
    { 'idempotency-key': key, ...headers },
  );
}
/** Bán chịu toàn bộ đơn cho khách. */
async function sellOnCredit(c: Client, customerId: string, barcode: string, qtyMilli: number, patch: Record<string, unknown> = {}, headers: Record<string, string> = {}) {
  const d = await draftWith(c, barcode, qtyMilli);
  await c.ok('PATCH', `/sales/drafts/${d.id}`, { customerId, ...patch });
  const fresh = await c.ok<any>('GET', `/sales/drafts/${d.id}`);
  return c.req('POST', `/sales/drafts/${d.id}/checkout`, { expectedVersion: fresh.version, payments: [], debtMinor: fresh.totals.totalMinor }, { 'idempotency-key': idem(), ...headers });
}
async function makeUser(role: 'cashier' | 'accountant' | 'manager', username: string, pin: string) {
  await admin.ok('POST', '/admin/users', { username, fullName: username, role, password: 'matkhau123', pin, active: true });
  return Client.login(env, username, 'matkhau123');
}
async function approve(c: Client, username: string, pin: string, permission: string) {
  return (await c.ok<any>('POST', '/auth/approve', { username, pin, permission })).token as string;
}
async function customer(name: string, extra: Record<string, unknown> = {}) {
  return admin.ok<any>('POST', '/customers', { name, active: true, ...extra });
}
async function setSettings(patch: Record<string, unknown>) {
  const s = await admin.ok<any>('GET', '/settings');
  await admin.ok('PUT', '/settings', { ...s, timezone: undefined, ...patch });
}
async function relogin() {
  admin = await Client.login(env);
}

// =====================================================================================================
describe('Hàm thuần', () => {
  it('BR-04 fefoPlan: hạn gần xuất trước, bỏ lô hết hạn/cách ly, chia nhiều lô', () => {
    const t = '2026-12-14';
    const lots = [
      { lotId: 'a', lotNo: 'A', expiryDate: '2027-06-01', status: 'active' as const, qtyMilli: 5000, createdAt: 1 },
      { lotId: 'b', lotNo: 'B', expiryDate: '2027-01-01', status: 'active' as const, qtyMilli: 3000, createdAt: 2 },
      { lotId: 'c', lotNo: 'C', expiryDate: '2026-12-13', status: 'active' as const, qtyMilli: 9000, createdAt: 0 },
      { lotId: 'd', lotNo: 'D', expiryDate: '2026-12-20', status: 'quarantine' as const, qtyMilli: 9000, createdAt: 0 },
    ];
    const r = fefoPlan(lots, 4000, t);
    expect(r.picks.map((p) => [p.lotNo, p.qtyMilli])).toEqual([
      ['B', 3000],
      ['A', 1000],
    ]);
    expect(r).toMatchObject({ sellableMilli: 8000, expiredMilli: 9000, blockedMilli: 9000 });
    expect(fefoPlan(lots, 9000, t).shortMilli).toBe(1000);
  });
  it('BR-03/BR-05 expiryState: dùng được hết ngày ghi trên bao bì; cận hạn theo số ngày cài đặt', () => {
    expect(expiryState('2026-12-14', '2026-12-14', 90)).toBe('near');
    expect(expiryState('2026-12-13', '2026-12-14', 90)).toBe('expired');
    expect(expiryState('2027-03-15', '2026-12-14', 90)).toBe('ok');
  });
  it('BR-21 seasonForDate: vụ đang dùng chứa ngày bán, vụ bắt đầu muộn nhất thắng', () => {
    const s = [
      { id: 'he', startDate: '2026-05-01', endDate: '2026-09-30', dueDate: '2026-10-31', active: true },
      { id: 'dx', startDate: '2026-11-15', endDate: '2027-04-15', dueDate: '2027-05-15', active: true },
      { id: 'cu', startDate: '2026-12-01', endDate: '2027-01-31', dueDate: null, active: false },
    ];
    expect(seasonForDate(s, '2026-12-14')?.id).toBe('dx');
    expect(seasonForDate(s, '2026-10-15')).toBeNull();
  });
  it('BR-23 resolveDueDate: hạn ghi trên đơn > hạn cuối vụ > ngày bán + số ngày mặc định', () => {
    expect(resolveDueDate({ explicit: '2027-01-01', seasonDue: '2027-05-15', saleDate: '2026-12-14', defaultDays: 120 })).toBe('2027-01-01');
    expect(resolveDueDate({ seasonDue: '2027-05-15', saleDate: '2026-12-14', defaultDays: 120 })).toBe('2027-05-15');
    // hạn cuối vụ đã qua thì không dùng (bán muộn sau vụ)
    expect(resolveDueDate({ seasonDue: '2026-10-31', saleDate: '2026-12-14', defaultDays: 120 })).toBe('2027-04-13');
  });
  it('BR-25 allocatePayment: khoản đến hạn sớm trước, cùng hạn thì khoản ghi trước', () => {
    const r = allocatePayment(
      [
        { id: 'muon', dueDate: '2027-05-01', createdAt: 1, outstandingMinor: 500 },
        { id: 'som2', dueDate: '2027-01-01', createdAt: 3, outstandingMinor: 300 },
        { id: 'som1', dueDate: '2027-01-01', createdAt: 2, outstandingMinor: 200 },
      ],
      700,
    );
    expect(r.allocations).toEqual([
      { id: 'som1', amountMinor: 200 },
      { id: 'som2', amountMinor: 300 },
      { id: 'muon', amountMinor: 200 },
    ]);
    expect(allocatePayment([{ id: 'a', dueDate: '2027-01-01', createdAt: 1, outstandingMinor: 100 }], 150).unallocatedMinor).toBe(50);
  });
  it('BR-26 lateFee: lãi theo ngày từ hạn trả sau ân hạn; phạt một lần; không tính lại khoảng đã tính', () => {
    const debt = { outstandingMinor: 1_000_000, dueDate: '2027-01-01', chargedUntil: null };
    const i = { mode: 'interest' as const, rateBp: 200, graceDays: 5 };
    expect(lateFee(i, debt, '2027-01-06').feeMinor).toBe(0); // trong ân hạn
    expect(lateFee(i, debt, '2027-01-07')).toEqual({ feeMinor: 4000, chargedUntil: '2027-01-07', days: 6 }); // 2%/tháng × 6/30
    expect(lateFee(i, { ...debt, chargedUntil: '2027-01-07' }, '2027-01-10').feeMinor).toBe(2000);
    expect(lateFee(i, { ...debt, chargedUntil: '2027-01-10' }, '2027-01-10').feeMinor).toBe(0);
    const pen = { mode: 'penalty' as const, rateBp: 500, graceDays: 0 };
    expect(lateFee(pen, debt, '2027-01-02').feeMinor).toBe(50000);
    expect(lateFee(pen, { ...debt, chargedUntil: '2027-01-02' }, '2027-03-01').feeMinor).toBe(0);
    expect(lateFee({ mode: 'none', rateBp: 200, graceDays: 0 }, debt, '2027-06-01').feeMinor).toBe(0);
  });
  it('BR-27 produceValue và BR-29 agingBucket', () => {
    expect(produceValue(1_500_500, 7000)).toBe(10_503_500); // 1.500,5 kg × 7.000 đ
    expect(produceValue(333, 1000)).toBe(333);
    expect(agingBucket('2027-01-01', '2027-01-01')).toBe('not_due');
    expect(agingBucket('2027-01-01', '2027-01-31')).toBe('d1_30');
    expect(agingBucket('2027-01-01', '2027-02-01')).toBe('d31_90');
    expect(agingBucket('2027-01-01', '2027-04-02')).toBe('over_90');
  });
});

// =====================================================================================================
describe('Nhập kho theo lô', () => {
  it('BR-01 hàng theo lô phải có số lô + hạn dùng; điều chỉnh kho phải chỉ rõ lô', async () => {
    const d = await fert('Phân A');
    const r = await admin.ok<any>('POST', '/inventory/receipts', { supplierId, supplierInvoiceNo: 'HD1', items: [{ productUnitId: d.unit(1), qtyMilli: 10000, unitCostMinor: 500 }] });
    expect((await admin.post(`/inventory/receipts/${r.id}/confirm`, { docChecked: true })).json().code).toBe('LOT_REQUIRED');
    await receiveLots([{ unitId: d.unit(1), qty: 20, lotNo: 'L1', expiry: day(300) }]);
    const bad = await admin.post('/inventory/adjustments', { reason: 'damaged', items: [{ variantId: d.p.variantId, qtyDeltaMilli: -1000 }] });
    expect(bad.json().code).toBe('LOT_REQUIRED');
    const lot = (await lotsOf(d.p.variantId))[0];
    await admin.ok('POST', '/inventory/adjustments', { reason: 'damaged', items: [{ variantId: d.p.variantId, lotId: lot.id, qtyDeltaMilli: -1000 }] });
    expect((await admin.ok<any>('GET', `/products/${d.p.id}`)).qtyOnHandMilli).toBe(19000);
  });

  it('BR-06 không nhập lô đã hết hạn', async () => {
    const d = await fert('Phân A');
    const r = await admin.ok<any>('POST', '/inventory/receipts', { supplierId, supplierInvoiceNo: 'HD1', items: [{ productUnitId: d.unit(1), qtyMilli: 10000, unitCostMinor: 500, lotNo: 'OLD', expiryDate: day(-1) }] });
    expect((await admin.post(`/inventory/receipts/${r.id}/confirm`, { docChecked: true })).json().code).toBe('LOT_EXPIRED');
  });

  it('BR-07 nhập hàng theo lô phải có NCC, số chứng từ và xác nhận đã kiểm tra chứng từ', async () => {
    const d = await fert('Phân A');
    const items = [{ productUnitId: d.unit(1), qtyMilli: 10000, unitCostMinor: 500, lotNo: 'L1', expiryDate: day(200) }];
    const noInv = await admin.ok<any>('POST', '/inventory/receipts', { supplierId, items });
    expect((await admin.post(`/inventory/receipts/${noInv.id}/confirm`, { docChecked: true })).json().code).toBe('RECEIPT_DOC_REQUIRED');
    const r = await admin.ok<any>('POST', '/inventory/receipts', { supplierId, supplierInvoiceNo: 'HD9', items });
    expect((await admin.post(`/inventory/receipts/${r.id}/confirm`, {})).json().code).toBe('RECEIPT_DOC_REQUIRED');
    const ok = await admin.ok<any>('POST', `/inventory/receipts/${r.id}/confirm`, { docChecked: true });
    expect(ok.docCheckedBy).toBeTruthy();
  });

  it('BR-08 cùng số lô khác hạn dùng bị từ chối; cùng lô cùng hạn thì cộng dồn (nhập theo bao quy về kg)', async () => {
    const d = await fert('Phân A');
    await receiveLots([{ unitId: d.unit(1), qty: 10, lotNo: 'L1', expiry: day(200) }]);
    await receiveLots([{ unitId: d.unit(50), qty: 2, lotNo: 'L1', expiry: day(200) }]);
    expect(lotQty(await lotsOf(d.p.variantId), 'L1')).toBe(110000);
    const r = await admin.ok<any>('POST', '/inventory/receipts', { supplierId, supplierInvoiceNo: 'HD2', items: [{ productUnitId: d.unit(1), qtyMilli: 1000, unitCostMinor: 500, lotNo: 'L1', expiryDate: day(201) }] });
    expect((await admin.post(`/inventory/receipts/${r.id}/confirm`, { docChecked: true })).json().code).toBe('LOT_EXPIRY_MISMATCH');
  });
});

// =====================================================================================================
describe('Danh mục vật tư, thuốc BVTV', () => {
  it('BR-10 thuốc BVTV lưu hoạt chất, nhóm độc, cây trồng / sâu bệnh; tìm theo hoạt chất, lọc theo loại; hàng khác không có nhóm độc', async () => {
    const pest = await admin.ok<any>('POST', '/products', {
      name: 'Thuốc trừ sâu Test 25EC',
      trackInventory: true,
      trackLots: true,
      productKind: 'pesticide',
      activeIngredient: 'Hoạt chất Zeta',
      toxicityGroup: 'II',
      targetCrops: 'Lúa',
      targetPests: 'Rầy nâu',
      registrationNo: 'BVTV-TEST',
      active: true,
      units: [{ unitId: await unitIdOf(admin, 'Chai'), factor: 1, isBase: true, retailPriceMinor: 90000, barcodes: [], active: true }],
    });
    expect(pest).toMatchObject({ productKind: 'pesticide', activeIngredient: 'Hoạt chất Zeta', toxicityGroup: 'II', targetCrops: 'Lúa', targetPests: 'Rầy nâu' });
    const f = await fert('Phân B', { toxicityGroup: 'I' });
    expect(f.p.toxicityGroup).toBeNull();
    expect((await admin.ok<any>('GET', '/products?q=zeta')).items.map((p: any) => p.id)).toEqual([pest.id]);
    expect((await admin.ok<any>('GET', '/products?q=ray nau')).items.map((p: any) => p.id)).toEqual([pest.id]);
    expect((await admin.ok<any>('GET', '/products?kind=fertilizer')).items.map((p: any) => p.id)).toEqual([f.p.id]);
    expect((await admin.post('/products', { name: 'X', productKind: 'pesticide', toxicityGroup: 'V', units: [] })).statusCode).toBe(422);
  });

  it('BR-20 danh mục không có trường liều lượng / cách dùng (phần mềm không tư vấn sử dụng thuốc)', async () => {
    const d = await fert('Phân A');
    expect(Object.keys(d.p).some((k) => /dose|dosage|lieu|usage|instruction/i.test(k))).toBe(false);
  });
});

// =====================================================================================================
describe('Bán hàng theo lô và quy đổi đơn vị', () => {
  it('BR-04 + BR-09 FEFO: bán 1 bao + 5 kg, xuất lô hạn gần trước, chia qua 2 lô, hóa đơn ghi lô', async () => {
    const d = await fert('Phân A');
    await receiveLots([
      { unitId: d.unit(1), qty: 100, lotNo: 'XA', expiry: day(400) },
      { unitId: d.unit(1), qty: 30, lotNo: 'GAN', expiry: day(60) },
      { unitId: d.unit(1), qty: 100, lotNo: 'XB', expiry: day(500) },
    ]);
    await openShift(admin);
    let dr = await draftWith(admin, BC[1], 1000); // 1 bao = 50 kg
    dr = await admin.ok<any>('POST', `/sales/drafts/${dr.id}/items`, { barcode: BC[0], qtyMilli: 5000 }); // 5 kg
    expect(dr.totals.totalMinor).toBe(780000 + 5 * 16000);
    expect(dr.items[0].lotPreview.map((l: any) => [l.lotNo, l.qtyMilli])).toEqual([
      ['GAN', 30000],
      ['XA', 20000],
    ]);
    expect(dr.items[0].lotPreview[0].nearExpiry).toBe(true);
    expect(dr.items[1].lotPreview.map((l: any) => [l.lotNo, l.qtyMilli])).toEqual([['XA', 5000]]);
    const res = await pay(admin, dr.id);
    expect(res.statusCode).toBe(201);
    const lots = await lotsOf(d.p.variantId, '&includeEmpty=1');
    expect([lotQty(lots, 'GAN'), lotQty(lots, 'XA'), lotQty(lots, 'XB')]).toEqual([0, 75000, 100000]);
    const sale = await admin.ok<any>('GET', `/sales/${res.json().saleId}`);
    expect(sale.items[0].lots.map((l: any) => l.lotNo)).toEqual(['GAN', 'XA']);
  });

  it('BR-09 bán theo tấn quy về kg; số lẻ kg cho phép ở đơn vị cơ sở', async () => {
    const d = await fert('Phân A');
    await receiveLots([{ unitId: d.unit(1000), qty: 2, lotNo: 'T1', expiry: day(300) }]);
    expect(lotQty(await lotsOf(d.p.variantId), 'T1')).toBe(2_000_000);
    await openShift(admin);
    let dr = await draftWith(admin, BC[2], 1000); // 1 tấn
    dr = await admin.ok<any>('POST', `/sales/drafts/${dr.id}/items`, { barcode: BC[0], qtyMilli: 2500 }); // 2,5 kg
    expect((await pay(admin, dr.id)).statusCode).toBe(201);
    expect(lotQty(await lotsOf(d.p.variantId), 'T1')).toBe(997_500);
  });

  it('BR-03 + BR-02 chặn bán hàng hết hạn: không đủ hàng còn hạn thì từ chối, cài đặt bán âm không áp dụng', async () => {
    const d = await fert('Phân A');
    await receiveLots([
      { unitId: d.unit(1), qty: 30, lotNo: 'SAPHET', expiry: day(2) },
      { unitId: d.unit(1), qty: 5, lotNo: 'CON', expiry: day(300) },
    ]);
    env.clock.now += 3 * DAY;
    await relogin();
    await openShift(admin);
    const dr = await draftWith(admin, BC[0], 10000);
    expect(dr.items[0].sellableQtyMilli).toBe(5000);
    const res = await pay(admin, dr.id);
    expect(res.json().code).toBe('INSUFFICIENT_VALID_STOCK');
    expect(res.json().details.items[0].expiredMilli).toBe(30000);
    await setSettings({ allowNegativeStock: true });
    expect((await pay(admin, dr.id)).json().code).toBe('INSUFFICIENT_VALID_STOCK');
    await admin.ok('PATCH', `/sales/drafts/${dr.id}/items/${dr.items[0].id}`, { qtyMilli: 5000 });
    expect((await pay(admin, dr.id)).statusCode).toBe(201);
  });

  it('BR-05 cảnh báo cận hạn: danh sách lô cận hạn / hết hạn, số lô cần chú ý, xuất Excel', async () => {
    const d = await fert('Phân A');
    await receiveLots([
      { unitId: d.unit(1), qty: 10, lotNo: 'N1', expiry: day(30) },
      { unitId: d.unit(1), qty: 10, lotNo: 'OK1', expiry: day(365) },
      { unitId: d.unit(1), qty: 10, lotNo: 'E1', expiry: day(1) },
    ]);
    env.clock.now += 2 * DAY;
    await relogin();
    expect((await admin.ok<any>('GET', '/lots?expiry=near')).items.map((l: any) => l.lotNo)).toEqual(['N1']);
    expect((await admin.ok<any>('GET', '/lots?expiry=expired')).items.map((l: any) => l.lotNo)).toEqual(['E1']);
    expect(await admin.ok<any>('GET', '/lots/summary')).toMatchObject({ expiredLots: 1, nearExpiryLots: 1, nearExpiryDays: 90 });
    const x = await admin.get('/lots?expiry=attention&format=xlsx');
    expect(x.headers['content-type']).toContain('spreadsheetml');
  });

  it('BR-15 hủy đơn bán hoàn về đúng lô đã xuất', async () => {
    const d = await fert('Phân A');
    await receiveLots([
      { unitId: d.unit(1), qty: 5, lotNo: 'L1', expiry: day(100), cost: 400 },
      { unitId: d.unit(1), qty: 100, lotNo: 'L2', expiry: day(200), cost: 600 },
    ]);
    await openShift(admin);
    const res = await pay(admin, (await draftWith(admin, BC[1], 1000)).id);
    let lots = await lotsOf(d.p.variantId, '&includeEmpty=1');
    expect([lotQty(lots, 'L1'), lotQty(lots, 'L2')]).toEqual([0, 55000]);
    await admin.ok('POST', `/sales/${res.json().saleId}/void`, { reason: 'Khách đổi ý' });
    lots = await lotsOf(d.p.variantId, '&includeEmpty=1');
    expect([lotQty(lots, 'L1'), lotQty(lots, 'L2')]).toEqual([5000, 100000]);
  });

  it('BR-16 chống gửi trùng: thanh toán cùng Idempotency-Key chỉ trừ lô một lần', async () => {
    const d = await fert('Phân A');
    await receiveLots([{ unitId: d.unit(1), qty: 100, lotNo: 'L1', expiry: day(100) }]);
    await openShift(admin);
    const dr = await draftWith(admin, BC[1], 1000);
    const key = idem();
    const a = await pay(admin, dr.id, {}, key);
    const b = await pay(admin, dr.id, {}, key);
    expect(a.json().saleId).toBe(b.json().saleId);
    expect(lotQty(await lotsOf(d.p.variantId), 'L1')).toBe(50000);
  });
});

// =====================================================================================================
describe('Cách ly, thu hồi, truy vết, trả NCC, hủy hàng, kiểm kê', () => {
  it('BR-11 lô cách ly / thu hồi không bán được; nhân viên cần quản lý duyệt; thu hồi không quay lại lưu hành', async () => {
    const d = await fert('Phân A');
    await receiveLots([
      { unitId: d.unit(1), qty: 60, lotNo: 'BAD', expiry: day(60) },
      { unitId: d.unit(1), qty: 5, lotNo: 'GOOD', expiry: day(300) },
    ]);
    const bad = (await lotsOf(d.p.variantId)).find((l) => l.lotNo === 'BAD');
    await makeUser('manager', 'quanly', '4321');
    const staff = await makeUser('cashier', 'nhanvien', '1111');
    expect((await staff.post(`/lots/${bad.id}/status`, { status: 'quarantine', reason: 'Bao rách, vón cục' })).statusCode).toBe(428);
    const token = await approve(staff, 'quanly', '4321', 'lots.manage');
    const q = await staff.ok<any>('POST', `/lots/${bad.id}/status`, { status: 'quarantine', reason: 'Bao rách, vón cục' }, { 'x-approval-token': token });
    expect(q.events[0]).toMatchObject({ from: 'active', to: 'quarantine', approverName: 'quanly' });
    await openShift(admin);
    const dr = await draftWith(admin, BC[0], 10000);
    expect(dr.items[0].sellableQtyMilli).toBe(5000);
    expect((await pay(admin, dr.id)).json().code).toBe('INSUFFICIENT_VALID_STOCK');
    await admin.ok('POST', `/lots/${bad.id}/status`, { status: 'recalled', reason: 'Thông báo thu hồi của nhà sản xuất' });
    expect((await admin.post(`/lots/${bad.id}/status`, { status: 'active', reason: 'Thử đưa lại' })).json().code).toBe('LOT_RECALLED');
  });

  it('BR-12 truy vết lô: nhập từ đại lý nào, bán cho nông hộ nào, còn bao nhiêu', async () => {
    const d = await fert('Phân A');
    await receiveLots([{ unitId: d.unit(1), qty: 200, lotNo: 'TR1', expiry: day(300) }]);
    const cus = await customer('Anh Năm', { phone: '0909000111' });
    await openShift(admin);
    const dr = await draftWith(admin, BC[1], 2000);
    await admin.ok('PATCH', `/sales/drafts/${dr.id}`, { customerId: cus.id });
    const res = await pay(admin, dr.id);
    const lot = (await lotsOf(d.p.variantId))[0];
    const t = await admin.ok<any>('GET', `/lots/${lot.id}/trace`);
    expect(t.receipts[0].supplierName).toBe('Đại lý cấp 1 Test');
    expect(t.sales[0]).toMatchObject({ invoiceNo: res.json().invoiceNo, customerName: 'Anh Năm', qtyMilli: 100000 });
    expect(t.lot.qtyMilli).toBe(100000);
  });

  it('BR-14 hủy hàng cần biên bản (hình thức, người chứng kiến) và quyền; chống gửi trùng', async () => {
    const d = await fert('Phân A');
    await receiveLots([{ unitId: d.unit(1), qty: 30, lotNo: 'H1', expiry: day(10) }]);
    const lot = (await lotsOf(d.p.variantId))[0];
    const base = { type: 'disposal', reason: 'Bao ướt, vón cục', items: [{ lotId: lot.id, qtyMilli: 10000 }] };
    expect((await admin.req('POST', '/lot-docs', base, { 'idempotency-key': idem() })).json().code).toBe('DISPOSAL_MINUTES_REQUIRED');
    const staff = await makeUser('cashier', 'nhanvien', '1111');
    const full = { ...base, method: 'Chuyển đơn vị xử lý chất thải', witnesses: 'Nguyễn Văn A - Thủ kho; Trần Thị B - Quản lý' };
    expect((await staff.req('POST', '/lot-docs', full, { 'idempotency-key': idem() })).statusCode).toBe(428);
    const key = idem();
    const a = await admin.req('POST', '/lot-docs', full, { 'idempotency-key': key });
    const b = await admin.req('POST', '/lot-docs', full, { 'idempotency-key': key });
    expect(a.json().id).toBe(b.json().id);
    expect(a.json().docNo).toMatch(/^HH-/);
    expect(lotQty(await lotsOf(d.p.variantId), 'H1')).toBe(20000);
  });

  it('BR-14 + BR-31 trả đại lý theo lô (kể cả lô thu hồi) giảm nợ phải trả', async () => {
    const d = await fert('Phân A');
    await receiveLots([{ unitId: d.unit(1), qty: 30, lotNo: 'R1', expiry: day(100), cost: 10000 }]);
    expect((await admin.ok<any>('GET', `/suppliers/${supplierId}/ledger`)).supplier.payableMinor).toBe(300000);
    const lot = (await lotsOf(d.p.variantId))[0];
    await admin.ok('POST', `/lots/${lot.id}/status`, { status: 'recalled', reason: 'Thu hồi theo thông báo' });
    const r = await admin.req('POST', '/lot-docs', { type: 'supplier_return', supplierId, reason: 'Trả lô thu hồi', items: [{ lotId: lot.id, qtyMilli: 10000 }] }, { 'idempotency-key': idem() });
    expect(r.statusCode).toBe(201);
    expect(r.json().docNo).toMatch(/^TH-/);
    const led = await admin.ok<any>('GET', `/suppliers/${supplierId}/ledger`);
    expect(led.supplier.payableMinor).toBe(200000);
    expect(led.entries.map((e: any) => e.type)).toEqual(['receipt', 'return']);
  });

  it('BR-13 kiểm kê theo từng lô: chênh lệch ghi vào đúng lô', async () => {
    const d = await fert('Phân A');
    await receiveLots([
      { unitId: d.unit(1), qty: 30, lotNo: 'K1', expiry: day(100) },
      { unitId: d.unit(1), qty: 40, lotNo: 'K2', expiry: day(200) },
    ]);
    const c = await admin.ok<any>('POST', '/inventory/counts', {});
    const k1 = c.lots.find((l: any) => l.lotNo === 'K1').lotId;
    const k2 = c.lots.find((l: any) => l.lotNo === 'K2').lotId;
    expect((await admin.req('PATCH', `/inventory/counts/${c.id}/items`, { items: [{ variantId: d.p.variantId, countedQtyMilli: 1 }] })).json().code).toBe('LOT_REQUIRED');
    await admin.ok('PATCH', `/inventory/counts/${c.id}/items`, { lots: [{ lotId: k1, countedQtyMilli: 28000 }, { lotId: k2, countedQtyMilli: 41000 }] });
    const done = await admin.ok<any>('POST', `/inventory/counts/${c.id}/confirm`);
    expect(done.lots.map((l: any) => l.diffQtyMilli)).toEqual([-2000, 1000]);
  });
});

// =====================================================================================================
describe('Mùa vụ và bán chịu', () => {
  it('BR-21 + BR-23 đơn bán chịu gắn vụ đang diễn ra, hạn trả = hạn cuối vụ; chọn vụ khác hoặc ghi hạn riêng', async () => {
    await tool();
    const dx = await admin.ok<any>('POST', '/seasons', { name: 'Đông Xuân', startDate: day(-20), endDate: day(100), dueDate: day(120), active: true });
    const ht = await admin.ok<any>('POST', '/seasons', { name: 'Hè Thu', startDate: day(101), endDate: day(200), dueDate: day(220), active: true });
    expect((await admin.ok<any>('GET', '/seasons')).current.id).toBe(dx.id);
    const cus = await customer('Anh Ba');
    await openShift(admin);
    const s1 = (await sellOnCredit(admin, cus.id, '8930000009001', 1000)).json();
    expect((await admin.ok<any>('GET', `/sales/${s1.saleId}`)).seasonName).toBe('Đông Xuân');
    await sellOnCredit(admin, cus.id, '8930000009001', 2000, { seasonId: ht.id });
    await sellOnCredit(admin, cus.id, '8930000009001', 3000, { debtDueDate: day(15) });
    const items = await admin.ok<any[]>('GET', `/customers/${cus.id}/debt-items`);
    expect(items.map((i) => [i.originalMinor, i.dueDate, i.seasonName])).toEqual([
      [300000, day(15), 'Đông Xuân'],
      [100000, day(120), 'Đông Xuân'],
      [200000, day(220), 'Hè Thu'],
    ]);
    // hạn trả không được trước hôm nay; vụ ngược ngày bị từ chối
    const d = await admin.ok<any>('POST', '/sales/drafts', {});
    expect((await admin.patch(`/sales/drafts/${d.id}`, { debtDueDate: day(-1) })).statusCode).toBe(422);
    expect((await admin.post('/seasons', { name: 'Sai', startDate: day(10), endDate: day(1) })).statusCode).toBe(422);
  });

  it('BR-22 hạn mức nợ: vượt hạn mức cần quản lý duyệt PIN; nhân viên không tự đặt hạn mức', async () => {
    const t = await tool();
    const cus = await customer('Chị Tư', { creditLimitMinor: 250000 });
    await makeUser('manager', 'quanly', '9999');
    const staff = await makeUser('cashier', 'nhanvien', '1111');
    expect((await staff.post('/customers', { name: 'Khách mới', creditLimitMinor: 999999999, active: true })).statusCode).toBe(403);
    await openShift(staff);
    expect((await sellOnCredit(staff, cus.id, '8930000009001', 2000)).statusCode).toBe(201);
    const over = await sellOnCredit(staff, cus.id, '8930000009001', 1000);
    expect(over.statusCode).toBe(428);
    expect(over.json().details.permission).toBe('debt.override_limit');
    const token = await approve(staff, 'quanly', '9999', 'debt.override_limit');
    expect((await sellOnCredit(staff, cus.id, '8930000009001', 1000, {}, { 'x-approval-token': token })).statusCode).toBe(201);
    expect((await admin.ok<any>('GET', `/customers/${cus.id}`)).debtBalanceMinor).toBe(300000);
    expect(t.id).toBeTruthy();
  });
});

// =====================================================================================================
describe('Thu nợ, phí chậm trả, nông sản trừ nợ, đối chiếu', () => {
  it('BR-24 + BR-25 thu nợ bằng tiền phân bổ khoản đến hạn sớm trước; không vượt nợ; chống gửi trùng', async () => {
    await tool();
    const cus = await customer('Anh Ba');
    await openShift(admin);
    await sellOnCredit(admin, cus.id, '8930000009001', 3000, { debtDueDate: day(60) });
    await sellOnCredit(admin, cus.id, '8930000009001', 1000, { debtDueDate: day(10) });
    expect((await admin.post(`/customers/${cus.id}/debt-payments`, { amountMinor: 999999, method: 'cash' }, { 'idempotency-key': idem() })).statusCode).toBe(422);
    const key = idem();
    const a = await admin.ok<any>('POST', `/customers/${cus.id}/debt-payments`, { amountMinor: 150000, method: 'cash' }, { 'idempotency-key': key });
    const b = await admin.ok<any>('POST', `/customers/${cus.id}/debt-payments`, { amountMinor: 150000, method: 'cash' }, { 'idempotency-key': key });
    expect(b.docNo).toBe(a.docNo);
    expect(a.balanceMinor).toBe(250000);
    const all = await admin.ok<any[]>('GET', `/customers/${cus.id}/debt-items?all=1`);
    expect(all.map((i) => [i.dueDate, i.paidMinor, i.status])).toEqual([
      [day(10), 100000, 'settled'],
      [day(60), 50000, 'open'],
    ]);
  });

  it('BR-26 phí chậm trả theo cấu hình: lãi theo ngày sau ân hạn, ghi một lần, tự ghi trước khi thu nợ', async () => {
    await tool();
    await setSettings({ lateFeeMode: 'interest', lateFeeRateBp: 200, lateFeeGraceDays: 5 });
    const cus = await customer('Anh Ba');
    await openShift(admin);
    await sellOnCredit(admin, cus.id, '8930000009001', 10000, { debtDueDate: day(10) }); // 1.000.000 đ
    const start = env.clock.now;
    env.clock.now = start + 15 * DAY; // quá hạn 5 ngày = còn ân hạn
    await relogin();
    expect((await admin.ok<any>('POST', `/customers/${cus.id}/late-fees`)).feeMinor).toBe(0);
    env.clock.now = start + 16 * DAY; // quá hạn 6 ngày
    await relogin();
    const items = await admin.ok<any[]>('GET', `/customers/${cus.id}/debt-items`);
    expect(items[0]).toMatchObject({ overdueDays: 6, pendingFeeMinor: 4000, bucket: 'd1_30' });
    const r = await admin.ok<any>('POST', `/customers/${cus.id}/late-fees`);
    expect(r).toEqual({ feeMinor: 4000, balanceMinor: 1_004_000 });
    expect((await admin.ok<any>('POST', `/customers/${cus.id}/late-fees`)).feeMinor).toBe(0); // không tính trùng trong ngày
    env.clock.now = start + 19 * DAY;
    await relogin();
    // thu nợ tự ghi phí 3 ngày tiếp theo (2.000 đ) trước khi phân bổ
    const pay1 = await admin.ok<any>('POST', `/customers/${cus.id}/debt-payments`, { amountMinor: 1_006_000, method: 'bank_transfer' }, { 'idempotency-key': idem() });
    expect(pay1).toMatchObject({ feeMinor: 2000, balanceMinor: 0 });
    expect(await admin.ok<any[]>('GET', `/customers/${cus.id}/debt-items`)).toEqual([]);
    const staff = await makeUser('cashier', 'nhanvien', '1111');
    expect((await staff.post(`/customers/${cus.id}/late-fees`)).statusCode).toBe(403);
  });

  it('BR-27 nông sản trừ nợ: giá trị = số lượng × đơn giá, không vượt nợ, không đụng két tiền, không nhập kho', async () => {
    const cus = await customer('Chị Tư', { openingDebtMinor: 3_000_000 });
    await openShift(admin);
    const body = { produceName: 'Lúa tươi', qtyMilli: 500_000, unitName: 'Kg', unitPriceMinor: 7000 };
    const over = await admin.req('POST', `/customers/${cus.id}/produce-offsets`, body, { 'idempotency-key': idem() });
    expect(over.json().code).toBe('OFFSET_EXCEEDS_DEBT');
    const key = idem();
    const r = await admin.ok<any>('POST', `/customers/${cus.id}/produce-offsets`, { ...body, qtyMilli: 400_000 }, { 'idempotency-key': key });
    expect(r).toMatchObject({ amountMinor: 2_800_000, balanceMinor: 200_000 });
    expect(r.docNo).toMatch(/^NS-/);
    expect((await admin.ok<any>('POST', `/customers/${cus.id}/produce-offsets`, { ...body, qtyMilli: 400_000 }, { 'idempotency-key': key })).id).toBe(r.id);
    expect(env.ctx.db.get<any>('SELECT COUNT(*) AS n FROM debt_payments').n).toBe(0);
    expect(env.ctx.db.get<any>('SELECT COUNT(*) AS n FROM stock_movements').n).toBe(0);
    const doc = await admin.ok<any>('GET', `/produce-offsets/${r.id}`);
    expect(doc).toMatchObject({ produceName: 'Lúa tươi', qtyMilli: 400_000, unitPriceMinor: 7000 });
    const cashier = await makeUser('cashier', 'nhanvien', '1111');
    expect((await cashier.req('POST', `/customers/${cus.id}/produce-offsets`, body, { 'idempotency-key': idem() })).statusCode).toBe(403);
  });

  it('BR-28 đối chiếu công nợ: đầu kỳ + tăng − giảm = cuối kỳ, khớp số dư hiện tại', async () => {
    await tool();
    const cus = await customer('Anh Ba', { openingDebtMinor: 500_000 });
    env.clock.now += 2 * DAY;
    await relogin();
    await openShift(admin);
    await sellOnCredit(admin, cus.id, '8930000009001', 2000);
    await admin.ok('POST', `/customers/${cus.id}/debt-payments`, { amountMinor: 300_000, method: 'cash' }, { 'idempotency-key': idem() });
    const st = await admin.ok<any>('GET', `/customers/${cus.id}/statement?from=${day(-1)}&to=${day(0)}`);
    expect(st).toMatchObject({ openingMinor: 500_000, increaseMinor: 200_000, decreaseMinor: 300_000, closingMinor: 400_000, currentBalanceMinor: 400_000 });
    expect(st.openingMinor + st.increaseMinor - st.decreaseMinor).toBe(st.closingMinor);
    expect(st.entries.map((e: any) => e.type)).toEqual(['sale_debt', 'debt_payment']);
    expect(st.openItems.reduce((s: number, i: any) => s + i.outstandingMinor, 0)).toBe(400_000);
    expect((await admin.get(`/customers/${cus.id}/statement?from=2026-12-10&to=2026-12-01`)).statusCode).toBe(422);
  });

  it('BR-29 nợ quá hạn theo tuổi nợ, lọc theo vụ / vùng, xuất Excel', async () => {
    await tool();
    const a = await customer('Anh Ba', { region: 'Xã A' });
    const b = await customer('Chị Tư', { region: 'Xã B' });
    await openShift(admin);
    await sellOnCredit(admin, a.id, '8930000009001', 1000, { debtDueDate: day(5) });
    await sellOnCredit(admin, b.id, '8930000009001', 2000, { debtDueDate: day(60) });
    env.clock.now += 40 * DAY;
    await relogin();
    const r = await admin.ok<any>('GET', '/debts/overdue');
    expect(r.totals).toEqual({ not_due: 200000, d1_30: 0, d31_90: 100000, over_90: 0 });
    const only = await admin.ok<any>('GET', '/debts/overdue?onlyOverdue=1');
    expect(only.items.map((i: any) => i.customerName)).toEqual(['Anh Ba']);
    expect((await admin.ok<any>('GET', '/debts/overdue?region=' + encodeURIComponent('Xã B'))).items).toHaveLength(1);
    expect((await admin.get('/debts/overdue?format=xlsx')).headers['content-type']).toContain('spreadsheetml');
  });

  it('BR-30 điều chỉnh công nợ cần lý do + quyền; hủy đơn bán chịu đã thu một phần bị chặn', async () => {
    await tool();
    const cus = await customer('Anh Ba');
    await openShift(admin);
    const s = (await sellOnCredit(admin, cus.id, '8930000009001', 2000)).json();
    const staff = await makeUser('cashier', 'nhanvien', '1111');
    expect((await staff.post(`/customers/${cus.id}/debt-adjustments`, { amountMinor: -10000, reason: 'Giảm trừ' })).statusCode).toBe(403);
    expect((await admin.post(`/customers/${cus.id}/debt-adjustments`, { amountMinor: -10000, reason: '' })).statusCode).toBe(422);
    const adj = await admin.ok<any>('POST', `/customers/${cus.id}/debt-adjustments`, { amountMinor: -10000, reason: 'Giảm trừ bao rách' });
    expect(adj.balanceMinor).toBe(190000);
    const v = await admin.post(`/sales/${s.saleId}/void`, { reason: 'Khách trả lại' });
    expect(v.json().code).toBe('DEBT_ALREADY_COLLECTED');
    const audit = env.ctx.db.get<any>("SELECT metadata_json FROM audit_logs WHERE action = 'debt.adjust'");
    expect(audit.metadata_json).toContain('Giảm trừ bao rách');
  });

  it('BR-15 + BR-30 hủy đơn bán chịu chưa thu: khoản nợ bị hủy, số dư về 0', async () => {
    await tool();
    const cus = await customer('Anh Ba');
    await openShift(admin);
    const s = (await sellOnCredit(admin, cus.id, '8930000009001', 2000)).json();
    await admin.ok('POST', `/sales/${s.saleId}/void`, { reason: 'Nhập nhầm' });
    expect((await admin.ok<any>('GET', `/customers/${cus.id}`)).debtBalanceMinor).toBe(0);
    expect(await admin.ok<any[]>('GET', `/customers/${cus.id}/debt-items`)).toEqual([]);
  });
});

// =====================================================================================================
describe('Công nợ đại lý cấp 1 / nhà cung cấp', () => {
  it('BR-31 nhập hàng tăng nợ phải trả; trả tiền không vượt nợ, chống gửi trùng; cần quyền', async () => {
    const d = await fert('Phân A');
    await receiveLots([{ unitId: d.unit(50), qty: 10, lotNo: 'L1', expiry: day(300), cost: 700000 }]);
    let led = await admin.ok<any>('GET', `/suppliers/${supplierId}/ledger`);
    expect(led.supplier.payableMinor).toBe(7_000_000);
    expect((await admin.post(`/suppliers/${supplierId}/payments`, { amountMinor: 8_000_000, method: 'cash' }, { 'idempotency-key': idem() })).statusCode).toBe(422);
    const key = idem();
    const p1 = await admin.ok<any>('POST', `/suppliers/${supplierId}/payments`, { amountMinor: 3_000_000, method: 'bank_transfer' }, { 'idempotency-key': key });
    const p2 = await admin.ok<any>('POST', `/suppliers/${supplierId}/payments`, { amountMinor: 3_000_000, method: 'bank_transfer' }, { 'idempotency-key': key });
    expect(p2.docNo).toBe(p1.docNo);
    expect(p1.docNo).toMatch(/^CT-/);
    led = await admin.ok<any>('GET', `/suppliers/${supplierId}/ledger`);
    expect(led.supplier.payableMinor).toBe(4_000_000);
    expect((await admin.ok<any[]>('GET', '/suppliers')).find((s) => s.id === supplierId).payableMinor).toBe(4_000_000);
    const staff = await makeUser('cashier', 'nhanvien', '1111');
    expect((await staff.post(`/suppliers/${supplierId}/payments`, { amountMinor: 1000, method: 'cash' }, { 'idempotency-key': idem() })).statusCode).toBe(403);
    const s2 = await admin.ok<any>('POST', '/suppliers', { name: 'NCC có nợ cũ', active: true, openingPayableMinor: 1_500_000 });
    expect((await admin.ok<any>('GET', `/suppliers/${s2.id}/ledger`)).supplier.payableMinor).toBe(1_500_000);
  });
});

// =====================================================================================================
describe('Phân quyền, báo cáo, dữ liệu mẫu', () => {
  it('BR-19 kế toán công nợ thu nợ, nông sản trừ nợ, xem báo cáo; không bán hàng, không nhập kho', async () => {
    const cus = await customer('Chị Tư', { openingDebtMinor: 100_000 });
    const acc = await makeUser('accountant', 'ketoan', '3333');
    expect((await acc.post('/sales/drafts', {})).statusCode).toBe(403);
    expect((await acc.post('/inventory/receipts', { items: [] })).statusCode).toBe(403);
    await openShift(acc);
    expect((await acc.req('POST', `/customers/${cus.id}/debt-payments`, { amountMinor: 50_000, method: 'cash' }, { 'idempotency-key': idem() })).statusCode).toBeLessThan(300);
    expect((await acc.req('POST', `/customers/${cus.id}/produce-offsets`, { produceName: 'Bắp', qtyMilli: 10_000, unitName: 'Kg', unitPriceMinor: 5000 }, { 'idempotency-key': idem() })).statusCode).toBeLessThan(300);
    expect((await acc.get('/debts/overdue')).statusCode).toBe(200);
  });

  it('BR-17 lưu vết: bán chịu, thu nợ, nông sản trừ nợ, đổi mùa vụ đều ghi nhật ký người + thời điểm', async () => {
    await tool();
    const cus = await customer('Anh Ba');
    const s = await admin.ok<any>('POST', '/seasons', { name: 'Vụ A', startDate: day(-1), endDate: day(30), active: true });
    await admin.ok('PUT', `/seasons/${s.id}`, { name: 'Vụ A sửa', startDate: day(-1), endDate: day(40), dueDate: day(50), active: true });
    await openShift(admin);
    await sellOnCredit(admin, cus.id, '8930000009001', 1000);
    await admin.ok('POST', `/customers/${cus.id}/debt-payments`, { amountMinor: 50_000, method: 'cash' }, { 'idempotency-key': idem() });
    await admin.ok('POST', `/customers/${cus.id}/produce-offsets`, { produceName: 'Lúa', qtyMilli: 1000, unitName: 'Kg', unitPriceMinor: 7000 }, { 'idempotency-key': idem() });
    const actions = env.ctx.db.all<any>('SELECT action, actor_id, created_at FROM audit_logs').map((r) => r.action);
    expect(actions).toEqual(expect.arrayContaining(['season.create', 'season.update', 'sale.checkout', 'debt.collect', 'debt.produce_offset']));
  });

  it('BR-32 báo cáo doanh thu theo mùa vụ và vùng; tồn chậm luân chuyển', async () => {
    await tool();
    await tool('Cuốc', '8930000009002');
    await admin.ok('POST', '/seasons', { name: 'Đông Xuân', startDate: day(-10), endDate: day(100), active: true });
    const a = await customer('Anh Ba', { region: 'Xã A' });
    await openShift(admin);
    await sellOnCredit(admin, a.id, '8930000009001', 2000);
    await pay(admin, (await draftWith(admin, '8930000009001', 1000)).id);
    const from = day(-1);
    const to = day(1);
    const bySeason = await admin.ok<any[]>('GET', `/reports/revenue?groupBy=season&from=${from}&to=${to}`);
    expect(bySeason.map((r) => [r.label, r.netMinor])).toEqual([['Đông Xuân', 300000]]);
    const byRegion = await admin.ok<any[]>('GET', `/reports/revenue?groupBy=region&from=${from}&to=${to}`);
    expect(byRegion.map((r) => [r.label, r.netMinor]).sort()).toEqual([
      ['Chưa ghi vùng', 100000],
      ['Xã A', 200000],
    ]);
    const slow = await admin.ok<any[]>('GET', '/reports-slow-stock?days=30');
    expect(slow.map((r) => r.name)).toEqual(['Cuốc']);
  });

  it('BR-04 + BR-29 dữ liệu mẫu: lô cận hạn bán trước, có mùa vụ, có nợ quá hạn, có nợ đại lý', async () => {
    await env.close();
    env = await makeEnv({ sample: true });
    admin = await Client.login(env);
    const near = (await admin.ok<any>('GET', '/lots?expiry=near')).items.map((l: any) => l.lotNo);
    expect(near).toEqual(expect.arrayContaining(['NPK2401', 'SA2412']));
    expect((await admin.ok<any>('GET', '/seasons')).current.name).toBe('Đông Xuân (mẫu)');
    expect((await admin.ok<any>('GET', '/debts/overdue?onlyOverdue=1')).items).toHaveLength(1);
    const sups = await admin.ok<any[]>('GET', '/suppliers');
    expect(sups.every((s) => s.payableMinor > 0)).toBe(true);
    await openShift(admin);
    const dr = await draftWith(admin, '2000000000022', 1000); // 1 bao NPK
    expect(dr.items[0].lotPreview[0].lotNo).toBe('NPK2401');
    expect((await pay(admin, dr.id)).statusCode).toBe(201);
    supplierId = '';
  });
});
