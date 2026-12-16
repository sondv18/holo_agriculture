// SPDX-License-Identifier: GPL-3.0-or-later
import { formatMoney, formatQty, formatDateTime, formatDate } from '@agriculture/shared';
import { useApp } from './store.ts';
import { t } from './i18n.ts';

export const tz = () => useApp.getState().me?.store.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
export const money = (v: number | null | undefined) => (v === null || v === undefined ? '—' : formatMoney(v));
export const qty = (v: number | null | undefined) => (v === null || v === undefined ? '—' : formatQty(v));
export const dt = (v: number | null | undefined) => (v ? formatDateTime(v, tz()) : '—');
export const d = (v: number | null | undefined) => (v ? formatDate(v, tz()) : '—');

/** 'YYYY-MM-DD' theo múi giờ cửa hàng. */
export function isoDate(epoch: number): string {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(epoch);
  return p;
}
export const todayIso = () => isoDate(Date.now());
export const daysAgoIso = (n: number) => isoDate(Date.now() - n * 86400_000);
export const monthStartIso = () => todayIso().slice(0, 8) + '01';

export const ROLE_LABEL: Record<string, string> = { admin: 'Chủ cửa hàng', manager: 'Quản lý', accountant: 'Kế toán công nợ', cashier: 'Nhân viên bán hàng' };
export const METHOD_LABEL: Record<string, string> = { cash: 'Tiền mặt', bank_transfer: 'Chuyển khoản', card: 'Thẻ' };
export const PERMISSION_LABEL: Record<string, string> = {
  'sales.discount': 'Giảm giá vượt hạn mức',
  'products.price_override': 'Sửa giá bán',
  'sales.void': 'Hủy đơn',
  'debt.override_limit': 'Ghi nợ vượt hạn mức',
  'debt.sell': 'Bán ghi nợ',
  'lots.manage': 'Cách ly, thu hồi lô',
  'inventory.dispose': 'Hủy hàng',
  'inventory.supplier_return': 'Trả nhà cung cấp',
  'seasons.manage': 'Quản lý mùa vụ',
  'debt.produce': 'Nhận nông sản trừ nợ',
  'debt.late_fee': 'Tính phí chậm trả',
  'debt.adjust': 'Điều chỉnh công nợ',
  'suppliers.debt': 'Công nợ đại lý / NCC',
};
export const KIND_LABEL: Record<string, string> = { seed: 'Giống', fertilizer: 'Phân bón', pesticide: 'Thuốc BVTV', supplies: 'Vật tư', other: 'Khác' };
export const kindLabel = (k: string): string => t(KIND_LABEL[k] ?? k);
export const DEBT_KIND_LABEL: Record<string, string> = { opening: 'Nợ đầu kỳ', sale: 'Bán chịu', late_fee: 'Phí chậm trả', adjust: 'Điều chỉnh' };
export const debtKindLabel = (k: string): string => t(DEBT_KIND_LABEL[k] ?? k);
export const BUCKET_LABEL: Record<string, string> = { not_due: 'Chưa đến hạn', d1_30: 'Quá hạn 1–30 ngày', d31_90: 'Quá hạn 31–90 ngày', over_90: 'Quá hạn trên 90 ngày' };
export const bucketLabel = (k: string): string => t(BUCKET_LABEL[k] ?? k);
/** Hiển thị ngày lịch YYYY-MM-DD dạng dd/mm/yyyy. */
export const dIso = (s: string | null | undefined): string => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '—');

/** Nhãn đã dịch theo ngôn ngữ giao diện (gọi lúc render). */
export const roleLabel = (r: string): string => t(ROLE_LABEL[r] ?? r);
export const methodLabel = (m: string): string => t(METHOD_LABEL[m] ?? m);
export const permissionLabel = (p: string): string => t(PERMISSION_LABEL[p] ?? p);
