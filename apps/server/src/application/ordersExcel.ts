// SPDX-License-Identifier: GPL-3.0-or-later
// Xuất Excel danh sách đơn hằng ngày, cất cạnh bản sao lưu (tùy chọn trong Sao lưu, mặc định bật).
// File Excel đọc được bằng Excel/Google Sheets mà không cần phần mềm: phòng khi máy hỏng hoặc cần đối chiếu nhanh.
//
// KHUÔN CHUNG cho các app HOLO: phần riêng của từng ngành chỉ là hàm dailyOrderSheets() bên dưới
// (đơn là gì, cột nào). Phần còn lại (lịch xuất, tên file, giữ 5 bản, chép ra thư mục ngoài, tải về) giữ nguyên.
import fs from 'node:fs';
import path from 'node:path';
import { businessDate, zonedDateToEpoch } from '@agriculture/shared';
import type { AppContext } from '../core/context.ts';
import { badRequest, notFound } from '../core/errors.ts';
import type { Row } from '../db/database.ts';
import { backupDir, externalBackupDir } from './backup.ts';
import { sheetToXlsx } from './io.ts';
import type { Sheet } from './reports.ts';

/** Số file Excel giữ lại (mỗi nơi lưu). */
export const ORDERS_EXCEL_KEEP = 5;
/** Khi máy tắt nhiều ngày, lúc bật lại xuất bù tối đa từng này ngày gần nhất. */
const CATCH_UP_DAYS = ORDERS_EXCEL_KEEP;
const PREFIX = 'DonHang_';
const NAME_RE = /^DonHang_\d{4}-\d{2}-\d{2}\.xlsx$/;

export function ordersExcelEnabled(ctx: AppContext): boolean {
  return ctx.getSetting<boolean>('backupOrdersExcel', true);
}

export function ordersExcelDir(ctx: AppContext): string {
  const d = path.join(backupDir(ctx), 'excel');
  fs.mkdirSync(d, { recursive: true });
  return d;
}

const dashed = (day: string) => `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6, 8)}`;
const fileName = (day: string) => `${PREFIX}${dashed(day)}.xlsx`;

/** Ngày kinh doanh (YYYYMMDD) cách hôm nay `back` ngày, theo múi giờ cửa hàng. */
function dayBefore(ctx: AppContext, back: number): string {
  const tz = ctx.tz();
  const today = zonedDateToEpoch(businessDate(ctx.now(), tz), tz);
  // Lùi từng ngày theo giờ cửa hàng (an toàn với giờ mùa hè): lấy giữa trưa ngày trước rồi tính lại ngày.
  return businessDate(today - back * 86400_000 + 12 * 3600_000, tz);
}

const METHOD: Record<string, string> = { cash: 'Tiền mặt', bank_transfer: 'Chuyển khoản', card: 'Thẻ' };
/** 'YYYY-MM-DD' -> 'dd/mm/yyyy' (ngày lưu dạng chữ, không theo múi giờ). */
const vnDate = (v: unknown) => {
  const m = /^(\d{4})-?(\d{2})-?(\d{2})$/.exec(String(v ?? ''));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
};

/**
 * PHẦN RIÊNG TỪNG APP: các trang tính cho đơn của một ngày kinh doanh.
 * HOLO Agriculture: Đơn hàng (đơn bán vật tư trong ngày, cả đơn đã hủy; kèm vùng, mùa vụ và hạn trả của phần bán chịu)
 * + Chi tiết hàng (mỗi dòng hàng một dòng, kèm số lô/hạn dùng đã xuất cho hàng theo lô).
 */
export function dailyOrderSheets(ctx: AppContext, day: string): Sheet[] {
  const sid = ctx.storeId();
  const orders = ctx.db.all<Row>(
    `SELECT s.id, s.invoice_no, s.sold_at, s.status, s.customer_name_snapshot, s.region_snapshot, se.name AS season_name, u.full_name AS cashier_name,
            s.gross_minor, s.discount_minor, s.total_minor, s.paid_minor, s.debt_minor, s.note, s.void_reason,
            (SELECT GROUP_CONCAT(p.method, ', ') FROM payments p WHERE p.sale_id = s.id AND p.kind = 'payment') AS methods,
            (SELECT MIN(di.due_date) FROM debt_items di WHERE di.source_type = 'sale' AND di.source_id = s.id AND di.kind = 'sale') AS due_date
     FROM sales s JOIN users u ON u.id = s.cashier_id LEFT JOIN seasons se ON se.id = s.season_id
     WHERE s.store_id = ? AND s.business_date = ? ORDER BY s.sold_at`,
    sid,
    day,
  );
  const items = ctx.db.all<Row>(
    `SELECT s.invoice_no, i.sku_snapshot, i.name_snapshot, i.unit_name_snapshot, i.qty_milli, i.unit_price_minor,
            i.discount_minor + i.allocated_order_discount_minor AS discount_minor, i.line_total_minor, s.status,
            (SELECT GROUP_CONCAT(l.lot_no_snapshot || '|' || l.expiry_snapshot, ',') FROM sale_item_lots l WHERE l.sale_item_id = i.id) AS lots
     FROM sale_items i JOIN sales s ON s.id = i.sale_id
     WHERE s.store_id = ? AND s.business_date = ? ORDER BY s.sold_at, i.sort_order`,
    sid,
    day,
  );
  return [
    {
      title: 'Đơn hàng',
      columns: [
        { key: 'invoiceNo', header: 'Số phiếu' },
        { key: 'soldAt', header: 'Giờ bán', type: 'datetime' },
        { key: 'status', header: 'Trạng thái' },
        { key: 'customer', header: 'Khách hàng' },
        { key: 'region', header: 'Vùng' },
        { key: 'season', header: 'Mùa vụ' },
        { key: 'cashier', header: 'Thu ngân' },
        { key: 'gross', header: 'Tiền hàng', type: 'money' },
        { key: 'discount', header: 'Giảm giá', type: 'money' },
        { key: 'total', header: 'Tổng tiền', type: 'money' },
        { key: 'paid', header: 'Đã trả', type: 'money' },
        { key: 'debt', header: 'Ghi nợ', type: 'money' },
        { key: 'dueDate', header: 'Hạn trả nợ' },
        { key: 'methods', header: 'Hình thức' },
        { key: 'note', header: 'Ghi chú' },
      ],
      rows: orders.map((o) => ({
        invoiceNo: o.invoice_no,
        soldAt: o.sold_at,
        status: o.status === 'voided' ? 'Đã hủy' : 'Hoàn tất',
        customer: o.customer_name_snapshot ?? '',
        region: o.region_snapshot ?? '',
        season: o.season_name ?? '',
        cashier: o.cashier_name,
        gross: o.gross_minor,
        discount: o.discount_minor,
        total: o.total_minor,
        paid: o.paid_minor,
        debt: o.debt_minor,
        dueDate: (o.debt_minor as number) > 0 ? vnDate(o.due_date) : '',
        methods: String(o.methods ?? '')
          .split(', ')
          .filter(Boolean)
          .map((m) => METHOD[m] ?? m)
          .join(', '),
        note: o.status === 'voided' ? o.void_reason ?? '' : o.note ?? '',
      })),
    },
    {
      title: 'Chi tiết hàng',
      columns: [
        { key: 'invoiceNo', header: 'Số phiếu' },
        { key: 'sku', header: 'Mã hàng' },
        { key: 'name', header: 'Tên hàng' },
        { key: 'unit', header: 'Đơn vị' },
        { key: 'qty', header: 'Số lượng', type: 'qty' },
        { key: 'price', header: 'Đơn giá', type: 'money' },
        { key: 'discount', header: 'Giảm giá', type: 'money' },
        { key: 'total', header: 'Thành tiền', type: 'money' },
        { key: 'lots', header: 'Số lô (hạn dùng)' },
        { key: 'status', header: 'Trạng thái' },
      ],
      rows: items.map((i) => ({
        invoiceNo: i.invoice_no,
        sku: i.sku_snapshot,
        name: i.name_snapshot,
        unit: i.unit_name_snapshot,
        qty: i.qty_milli,
        price: i.unit_price_minor,
        discount: i.discount_minor,
        total: i.line_total_minor,
        lots: String(i.lots ?? '')
          .split(',')
          .filter(Boolean)
          .map((x) => {
            const [no, exp] = x.split('|');
            return exp ? `${no} (${vnDate(exp)})` : no;
          })
          .join(', '),
        status: i.status === 'voided' ? 'Đã hủy' : 'Hoàn tất',
      })),
    },
  ];
}

function prune(dir: string): void {
  const files = fs
    .readdirSync(dir)
    .filter((f) => NAME_RE.test(f))
    .sort()
    .reverse();
  for (const f of files.slice(ORDERS_EXCEL_KEEP)) fs.rmSync(path.join(dir, f), { force: true });
}

/** Ghi file Excel của một ngày (ghi đè nếu đã có). Ngày không có đơn thì không tạo file. Trả tên file hoặc null. */
export async function exportOrdersExcel(ctx: AppContext, day: string): Promise<string | null> {
  const sheets = dailyOrderSheets(ctx, day);
  if (sheets.every((s) => s.rows.length === 0)) return null;
  const name = fileName(day);
  const buf = await sheetToXlsx(ctx, sheets);
  const dir = ordersExcelDir(ctx);
  fs.writeFileSync(path.join(dir, name), buf);
  prune(dir);
  const ext = externalBackupDir(ctx);
  if (ext) {
    try {
      const extDir = path.join(ext, 'excel');
      fs.mkdirSync(extDir, { recursive: true });
      fs.copyFileSync(path.join(dir, name), path.join(extDir, name));
      prune(extDir);
    } catch (e) {
      ctx.setMeta('last_orders_excel_error', (e as Error).message);
    }
  }
  return name;
}

/**
 * Gọi định kỳ (cùng nhịp sao lưu hằng ngày). Xuất các ngày đã kết thúc chưa xuất, tối đa CATCH_UP_DAYS ngày gần nhất.
 * Ngày hôm nay chưa xuất vì còn đang bán.
 */
export async function runDailyOrdersExcel(ctx: AppContext): Promise<string[]> {
  if (!ordersExcelEnabled(ctx)) return [];
  const yesterday = dayBefore(ctx, 1);
  const last = ctx.getMeta('orders_excel_last_day') ?? '';
  if (last >= yesterday) return [];
  const done: string[] = [];
  for (let back = CATCH_UP_DAYS; back >= 1; back--) {
    const day = dayBefore(ctx, back);
    if (day <= last) continue;
    const name = await exportOrdersExcel(ctx, day);
    if (name) done.push(name);
  }
  ctx.setMeta('orders_excel_last_day', yesterday);
  return done;
}

export function listOrdersExcel(ctx: AppContext) {
  const dir = ordersExcelDir(ctx);
  return fs
    .readdirSync(dir)
    .filter((f) => NAME_RE.test(f))
    .sort()
    .reverse()
    .map((f) => {
      const st = fs.statSync(path.join(dir, f));
      return { name: f, size: st.size, createdAt: st.mtimeMs };
    });
}

export function readOrdersExcel(ctx: AppContext, name: string): Buffer {
  if (!NAME_RE.test(name)) throw badRequest('Tên file không hợp lệ');
  const f = path.join(ordersExcelDir(ctx), name);
  if (!fs.existsSync(f)) throw notFound('File');
  return fs.readFileSync(f);
}
