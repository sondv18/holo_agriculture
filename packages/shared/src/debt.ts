// SPDX-License-Identifier: GPL-3.0-or-later
// Công nợ theo mùa vụ: hàm thuần dùng chung máy chủ + giao diện + test.
// Ngày là ngày lịch YYYY-MM-DD theo múi giờ cửa hàng; tiền là số nguyên đồng.
import { daysBetween } from './lot.ts';
import { BP_SCALE, divRoundHalfUp } from './money.ts';

/** Cộng n ngày vào một ngày lịch YYYY-MM-DD. */
export function addDays(iso: string, n: number): string {
  const t = Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) + n * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

export interface SeasonLite {
  id: string;
  startDate: string;
  endDate: string;
  dueDate: string | null;
  active: boolean;
}

/** BR-21: mùa vụ mặc định của ngày bán = vụ đang dùng có khoảng ngày chứa ngày đó (vụ bắt đầu muộn nhất). */
export function seasonForDate<T extends SeasonLite>(seasons: T[], date: string): T | null {
  const hit = seasons.filter((s) => s.active && s.startDate <= date && date <= s.endDate);
  hit.sort((a, b) => (a.startDate < b.startDate ? 1 : a.startDate > b.startDate ? -1 : 0));
  return hit[0] ?? null;
}

/** BR-23: hạn trả nợ = hạn ghi trên đơn, nếu không có thì hạn cuối vụ, nếu không có thì ngày bán + số ngày mặc định. */
export function resolveDueDate(input: { explicit?: string | null; seasonDue?: string | null; saleDate: string; defaultDays: number }): string {
  if (input.explicit) return input.explicit;
  if (input.seasonDue && input.seasonDue >= input.saleDate) return input.seasonDue;
  return addDays(input.saleDate, input.defaultDays);
}

export interface OpenDebt {
  id: string;
  dueDate: string;
  createdAt: number;
  outstandingMinor: number;
}

/** BR-25: tiền thu / nông sản trừ nợ phân bổ vào khoản đến hạn sớm nhất trước (cùng hạn thì khoản ghi trước). */
export function allocatePayment(items: OpenDebt[], amountMinor: number): { allocations: { id: string; amountMinor: number }[]; unallocatedMinor: number } {
  const open = items
    .filter((i) => i.outstandingMinor > 0)
    .sort((a, b) => (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1)));
  const allocations: { id: string; amountMinor: number }[] = [];
  let left = amountMinor;
  for (const i of open) {
    if (left <= 0) break;
    const take = Math.min(left, i.outstandingMinor);
    allocations.push({ id: i.id, amountMinor: take });
    left -= take;
  }
  return { allocations, unallocatedMinor: left };
}

export type LateFeeMode = 'none' | 'interest' | 'penalty';
export interface LateFeeConfig {
  mode: LateFeeMode;
  /** Phần vạn: 100 = 1 %. Lãi: %/tháng (tháng tính 30 ngày). Phạt: % số tiền quá hạn, một lần. */
  rateBp: number;
  graceDays: number;
}

/**
 * BR-26: phí chậm trả của một khoản nợ, tính tới ngày asOf.
 * - Chỉ tính khi đã qua hạn trả + số ngày ân hạn; qua ân hạn thì lãi tính từ ngày hạn trả.
 * - chargedUntil: ngày đã tính phí tới (lần trước); không tính lại khoảng đã tính.
 * - interest: dư nợ × tỷ lệ/tháng × số ngày / 30, làm tròn đồng.
 * - penalty: một lần dư nợ × tỷ lệ; đã phạt (chargedUntil có giá trị) thì không phạt nữa.
 */
export function lateFee(cfg: LateFeeConfig, debt: { outstandingMinor: number; dueDate: string; chargedUntil: string | null }, asOf: string): { feeMinor: number; chargedUntil: string | null; days: number } {
  const none = { feeMinor: 0, chargedUntil: debt.chargedUntil, days: 0 };
  if (cfg.mode === 'none' || cfg.rateBp <= 0 || debt.outstandingMinor <= 0) return none;
  if (daysBetween(debt.dueDate, asOf) <= cfg.graceDays) return none;
  if (cfg.mode === 'penalty') {
    if (debt.chargedUntil) return none;
    const fee = Number(divRoundHalfUp(BigInt(debt.outstandingMinor) * BigInt(cfg.rateBp), BigInt(BP_SCALE)));
    return { feeMinor: fee, chargedUntil: asOf, days: daysBetween(debt.dueDate, asOf) };
  }
  const from = debt.chargedUntil && debt.chargedUntil > debt.dueDate ? debt.chargedUntil : debt.dueDate;
  const days = daysBetween(from, asOf);
  if (days <= 0) return none;
  const fee = Number(divRoundHalfUp(BigInt(debt.outstandingMinor) * BigInt(cfg.rateBp) * BigInt(days), BigInt(BP_SCALE) * 30n));
  return { feeMinor: fee, chargedUntil: asOf, days };
}

/** BR-29: nhóm tuổi nợ theo số ngày quá hạn. */
export type AgingBucket = 'not_due' | 'd1_30' | 'd31_90' | 'over_90';
export function agingBucket(dueDate: string, today: string): AgingBucket {
  const late = daysBetween(dueDate, today);
  if (late <= 0) return 'not_due';
  if (late <= 30) return 'd1_30';
  if (late <= 90) return 'd31_90';
  return 'over_90';
}

/** BR-27: giá trị nông sản trừ nợ = số lượng (milli) × đơn giá, làm tròn đồng. */
export function produceValue(qtyMilli: number, unitPriceMinor: number): number {
  return Number(divRoundHalfUp(BigInt(qtyMilli) * BigInt(unitPriceMinor), 1000n));
}
