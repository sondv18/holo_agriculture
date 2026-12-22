// SPDX-License-Identifier: GPL-3.0-or-later
// Excel đơn hàng hằng ngày: tùy chọn trong Sao lưu, mặc định bật, giữ 5 bản gần nhất.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { Client, createProduct, idem, makeEnv, openShift, receive, unitIdOf, type TestEnv } from './helpers.ts';
import { exportOrdersExcel, ordersExcelDir, runDailyOrdersExcel } from '../apps/server/src/application/ordersExcel.ts';

let env: TestEnv;
let admin: Client;
const DAY = 86400_000;
// exceljs là phụ thuộc của apps/server, nạp từ đó để đọc lại file đã xuất.
const ExcelJS = createRequire(new URL('../apps/server/package.json', import.meta.url))('exceljs') as typeof import('exceljs');

beforeEach(async () => {
  env = await makeEnv();
  admin = await Client.login(env);
});
afterEach(async () => {
  await env.close();
});

async function sellThree() {
  const p = await createProduct(admin, 'Găng tay bảo hộ', [{ unit: 'Cái', factor: 1, retail: 10000, wholesale: 9000, barcode: '8930000000011' }]);
  await receive(admin, p.unitIdByFactor(1), 10000, 7000);
  await openShift(admin);
  const d = await admin.ok<any>('POST', '/sales/drafts', {});
  await admin.ok('POST', `/sales/drafts/${d.id}/items`, { barcode: '8930000000011', qtyMilli: 3000 });
  const fresh = await admin.ok<any>('GET', `/sales/drafts/${d.id}`);
  const r = await admin.req(
    'POST',
    `/sales/drafts/${d.id}/checkout`,
    { expectedVersion: fresh.version, payments: [{ method: 'cash', amountMinor: 30000, tenderedMinor: 30000 }], debtMinor: 0 },
    { 'idempotency-key': idem() },
  );
  expect(r.statusCode).toBe(201);
  return r.json();
}

/** Phân bón theo lô bán chịu cho khách vùng Cái Bè, gắn vụ Đông Xuân: 2 bao từ lô K1. */
async function sellFertilizerOnCredit() {
  const supplierId = (await admin.ok<any>('POST', '/suppliers', { name: 'Đại lý cấp 1', active: true })).id;
  const p = await admin.ok<any>('POST', '/products', {
    name: 'Phân NPK 16-16-8',
    trackInventory: true,
    trackLots: true,
    productKind: 'fertilizer',
    spec: 'NPK',
    active: true,
    units: [{ unitId: await unitIdOf(admin, 'Bao'), factor: 1, isBase: true, retailPriceMinor: 780000, barcodes: ['8930000001001'], active: true }],
  });
  const rc = await admin.ok<any>('POST', '/inventory/receipts', {
    supplierId,
    supplierInvoiceNo: 'HD-001',
    items: [{ productUnitId: p.units[0].id, qtyMilli: 10_000, unitCostMinor: 600000, lotNo: 'K1', expiryDate: '2027-06-30' }],
  });
  await admin.ok('POST', `/inventory/receipts/${rc.id}/confirm`, { docChecked: true });
  await admin.ok('POST', '/seasons', { name: 'Đông Xuân', startDate: '2026-11-24', endDate: '2027-03-24', dueDate: '2027-04-13', active: true });
  const cus = (await admin.ok<any>('POST', '/customers', { name: 'Anh Ba', region: 'Cái Bè', active: true })).id;
  const d = await admin.ok<any>('POST', '/sales/drafts', {});
  await admin.ok('POST', `/sales/drafts/${d.id}/items`, { barcode: '8930000001001', qtyMilli: 2000 });
  await admin.ok('PATCH', `/sales/drafts/${d.id}`, { customerId: cus });
  const fresh = await admin.ok<any>('GET', `/sales/drafts/${d.id}`);
  const r = await admin.req('POST', `/sales/drafts/${d.id}/checkout`, { expectedVersion: fresh.version, payments: [], debtMinor: fresh.totals.totalMinor }, { 'idempotency-key': idem() });
  expect(r.statusCode, r.body).toBe(201);
}

describe('Excel đơn hàng hằng ngày', () => {
  it('mặc định bật; hôm nay chưa xuất, qua ngày xuất đúng 1 file có đơn (vùng, mùa vụ, hạn trả nợ) và dòng hàng (số lô); chạy lại không xuất trùng', async () => {
    const settings = await admin.ok<any>('GET', '/settings');
    expect(settings.backupOrdersExcel).toBe(true);
    await sellThree();
    await sellFertilizerOnCredit();
    expect(await runDailyOrdersExcel(env.ctx)).toEqual([]); // ngày đang bán chưa xuất
    env.clock.now += DAY;
    expect(await runDailyOrdersExcel(env.ctx)).toEqual(['DonHang_2026-12-14.xlsx']);
    expect(await runDailyOrdersExcel(env.ctx)).toEqual([]);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(path.join(ordersExcelDir(env.ctx), 'DonHang_2026-12-14.xlsx'));
    const orders = wb.getWorksheet('Đơn hàng')!;
    expect(orders.rowCount).toBe(3);
    const cash = orders.getRow(2);
    expect(cash.getCell(10).value).toBe(30000); // Tổng tiền
    expect(cash.getCell(13).value).toBe(''); // không nợ thì không có hạn trả
    expect(cash.getCell(14).value).toBe('Tiền mặt');
    const credit = orders.getRow(3);
    expect([4, 5, 6].map((c) => credit.getCell(c).value)).toEqual(['Anh Ba', 'Cái Bè', 'Đông Xuân']);
    expect(credit.getCell(10).value).toBe(1560000);
    expect(credit.getCell(12).value).toBe(1560000); // Ghi nợ
    expect(credit.getCell(13).value).toBe('13/04/2027'); // hạn trả = hạn cuối vụ
    const items = wb.getWorksheet('Chi tiết hàng')!;
    expect(items.rowCount).toBe(3);
    expect(items.getRow(2).getCell(3).value).toBe('Găng tay bảo hộ');
    expect(items.getRow(2).getCell(5).value).toBe(3);
    expect(items.getRow(3).getCell(3).value).toBe('Phân NPK 16-16-8');
    expect(items.getRow(3).getCell(9).value).toBe('K1 (30/06/2027)');
  });

  it('API liệt kê và tải về; thu ngân không có quyền; tên file lạ bị chặn', async () => {
    await sellThree();
    env.clock.now += DAY;
    await runDailyOrdersExcel(env.ctx);
    admin = await Client.login(env); // phiên cũ hết hạn sau khi đồng hồ qua ngày
    const list = await admin.ok<any>('GET', '/admin/orders-excel');
    expect(list.enabled).toBe(true);
    expect(list.keep).toBe(5);
    expect(list.items.map((f: any) => f.name)).toEqual(['DonHang_2026-12-14.xlsx']);
    const dl = await admin.get('/admin/orders-excel/DonHang_2026-12-14.xlsx/download');
    expect(dl.statusCode).toBe(200);
    expect(dl.headers['content-type']).toContain('spreadsheetml');
    expect((await admin.get('/admin/orders-excel/..%2Fpos.db/download')).statusCode).toBe(422);
    await admin.ok('POST', '/admin/users', { username: 'thungan', fullName: 'Thu Ngân', role: 'cashier', password: 'cashier123', pin: '5555', active: true });
    const cashier = await Client.login(env, 'thungan', 'cashier123');
    expect((await cashier.get('/admin/orders-excel')).statusCode).toBe(403);
  });

  it('giữ 5 bản gần nhất, cả ở thư mục sao lưu ngoài', async () => {
    const ext = path.join(env.dir, 'usb');
    env.ctx.setSetting('backupExternalDir', ext);
    await sellThree();
    const dir = ordersExcelDir(env.ctx);
    fs.mkdirSync(path.join(ext, 'excel'), { recursive: true });
    for (let d = 1; d <= 6; d++) {
      const n = `DonHang_2026-12-0${d}.xlsx`;
      fs.writeFileSync(path.join(dir, n), 'x');
      fs.writeFileSync(path.join(ext, 'excel', n), 'x');
    }
    fs.writeFileSync(path.join(dir, 'ghi-chu.txt'), 'không phải file Excel đơn, không được xóa');
    expect(await exportOrdersExcel(env.ctx, '20261214')).toBe('DonHang_2026-12-14.xlsx');
    const kept = fs.readdirSync(dir).filter((f) => f.startsWith('DonHang_')).sort();
    expect(kept).toEqual(['DonHang_2026-12-03.xlsx', 'DonHang_2026-12-04.xlsx', 'DonHang_2026-12-05.xlsx', 'DonHang_2026-12-06.xlsx', 'DonHang_2026-12-14.xlsx']);
    expect(fs.readdirSync(path.join(ext, 'excel')).sort()).toEqual(kept);
    expect(fs.existsSync(path.join(dir, 'ghi-chu.txt'))).toBe(true);
  });

  it('ngày không có đơn không tạo file; tắt tùy chọn thì không xuất', async () => {
    expect(await exportOrdersExcel(env.ctx, '20261214')).toBeNull();
    const s = await admin.ok<any>('GET', '/settings');
    await admin.ok('PUT', '/settings', { ...s, backupOrdersExcel: false, timezone: undefined });
    expect((await admin.ok<any>('GET', '/settings')).backupOrdersExcel).toBe(false);
    await sellThree();
    env.clock.now += DAY;
    expect(await runDailyOrdersExcel(env.ctx)).toEqual([]);
    expect(fs.readdirSync(ordersExcelDir(env.ctx))).toEqual([]);
  });
});
