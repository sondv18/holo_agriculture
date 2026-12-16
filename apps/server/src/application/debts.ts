// SPDX-License-Identifier: GPL-3.0-or-later
// Mùa vụ + công nợ nông hộ theo khoản (hạn trả cuối vụ, phí chậm trả, nông sản trừ nợ, đối chiếu)
// + công nợ phải trả đại lý cấp 1 / nhà cung cấp.
// Mọi ghi chép chạy trong ctx.db.tx() và ghi audit. Tiền số nguyên đồng; ngày lịch YYYY-MM-DD.
import {
  agingBucket,
  allocatePayment,
  lateFee,
  produceValue,
  seasonForDate,
  zonedDateToEpoch,
  type AgingBucket,
  type LateFeeConfig,
  type ProduceOffsetInput,
  type SeasonInput,
} from '@agriculture/shared';
import type { Row } from '../db/database.ts';
import { requirePerm, type Actor, type AppContext } from '../core/context.ts';
import { AppError, badRequest, conflict, notFound } from '../core/errors.ts';
import { uuidv7 } from '../core/ids.ts';
import { addLedger, getCustomer } from './partners.ts';
import { requireOpenShift } from './shifts.ts';
import { todayIso } from './stock.ts';

// ======================================================================= Mùa vụ
export interface SeasonDto {
  id: string;
  code: string;
  name: string;
  startDate: string;
  endDate: string;
  dueDate: string | null;
  note: string | null;
  active: boolean;
}
function seasonDto(r: Row): SeasonDto {
  return { id: r.id, code: r.code, name: r.name, startDate: r.start_date, endDate: r.end_date, dueDate: r.due_date, note: r.note, active: !!r.active };
}

export function listSeasons(ctx: AppContext, opts: { activeOnly?: boolean } = {}): SeasonDto[] {
  return ctx.db
    .all<Row>(`SELECT * FROM seasons WHERE store_id = ? ${opts.activeOnly ? 'AND active = 1' : ''} ORDER BY start_date DESC, code DESC`, ctx.storeId())
    .map(seasonDto);
}

export function getSeason(ctx: AppContext, id: string): SeasonDto {
  const r = ctx.db.get<Row>('SELECT * FROM seasons WHERE id = ? AND store_id = ?', id, ctx.storeId());
  if (!r) throw notFound('Mùa vụ');
  return seasonDto(r);
}

/** BR-21: vụ mặc định của ngày hôm nay. */
export function currentSeason(ctx: AppContext): SeasonDto | null {
  return seasonForDate(listSeasons(ctx, { activeOnly: true }), todayIso(ctx));
}

export function saveSeason(ctx: AppContext, actor: Actor, id: string | null, input: SeasonInput): string {
  requirePerm(actor, 'seasons.manage');
  return ctx.db.tx(() => {
    const now = ctx.now();
    if (!id) {
      id = uuidv7();
      const code = `MV${String(ctx.nextCounter('MV')).padStart(3, '0')}`;
      ctx.db.run(
        'INSERT INTO seasons(id, store_id, code, name, start_date, end_date, due_date, note, active, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
        id,
        ctx.storeId(),
        code,
        input.name,
        input.startDate,
        input.endDate,
        input.dueDate ?? null,
        input.note ?? null,
        input.active,
        now,
        now,
      );
      ctx.audit(actor, 'season.create', 'season', id, input);
    } else {
      const before = getSeason(ctx, id);
      ctx.db.run(
        'UPDATE seasons SET name = ?, start_date = ?, end_date = ?, due_date = ?, note = ?, active = ?, updated_at = ? WHERE id = ? AND store_id = ?',
        input.name,
        input.startDate,
        input.endDate,
        input.dueDate ?? null,
        input.note ?? null,
        input.active,
        now,
        id,
        ctx.storeId(),
      );
      // Đổi hạn trả cuối vụ KHÔNG tự đổi hạn của các khoản nợ đã ghi (đã chốt theo đơn).
      ctx.audit(actor, 'season.update', 'season', id, { before, after: input });
    }
    return id;
  });
}

// ======================================================================= Khoản nợ
export function lateFeeConfig(ctx: AppContext): LateFeeConfig {
  return {
    mode: ctx.getSetting<LateFeeConfig['mode']>('lateFeeMode', 'none'),
    rateBp: ctx.getSetting<number>('lateFeeRateBp', 0),
    graceDays: ctx.getSetting<number>('lateFeeGraceDays', 0),
  };
}

export function defaultDebtDays(ctx: AppContext): number {
  return ctx.getSetting<number>('defaultDebtDays', 120);
}

/** Ghi một khoản nợ mới (tăng nợ). Gọi ngay sau addLedger dương, trong cùng transaction. */
export function createDebtItem(
  ctx: AppContext,
  input: { customerId: string; kind: 'opening' | 'sale' | 'late_fee' | 'adjust'; sourceType: string; sourceId: string; seasonId?: string | null; docNo?: string | null; amountMinor: number; dueDate: string },
): string {
  if (!ctx.db.inTransaction) throw new Error('createDebtItem phải chạy trong transaction');
  const id = uuidv7();
  ctx.db.run(
    `INSERT INTO debt_items(id, store_id, customer_id, kind, source_type, source_id, season_id, doc_no, original_minor, paid_minor, due_date, status, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,0,?,'open',?)`,
    id,
    ctx.storeId(),
    input.customerId,
    input.kind,
    input.sourceType,
    input.sourceId,
    input.seasonId ?? null,
    input.docNo ?? null,
    input.amountMinor,
    input.dueDate,
    ctx.now(),
  );
  return id;
}

/** BR-25: phân bổ một khoản giảm nợ vào các khoản mở, hạn sớm trước. Phần dư (trả trước) không phân bổ. */
export function allocateToDebts(ctx: AppContext, customerId: string, sourceType: string, sourceId: string, amountMinor: number): { id: string; amountMinor: number }[] {
  const items = ctx.db.all<Row>("SELECT id, due_date, created_at, original_minor - paid_minor AS outstanding FROM debt_items WHERE customer_id = ? AND status = 'open'", customerId);
  const { allocations } = allocatePayment(
    items.map((i) => ({ id: i.id, dueDate: i.due_date, createdAt: i.created_at, outstandingMinor: i.outstanding })),
    amountMinor,
  );
  for (const a of allocations) {
    ctx.db.run('INSERT INTO debt_allocations(id, debt_item_id, source_type, source_id, amount_minor, created_at) VALUES (?,?,?,?,?,?)', uuidv7(), a.id, sourceType, sourceId, a.amountMinor, ctx.now());
    ctx.db.run("UPDATE debt_items SET paid_minor = paid_minor + ?, status = CASE WHEN paid_minor + ? >= original_minor THEN 'settled' ELSE status END WHERE id = ?", a.amountMinor, a.amountMinor, a.id);
  }
  return allocations;
}

/** Hủy đơn bán chịu: khoản nợ của đơn bị hủy; đã thu một phần thì không cho hủy (phải lập phiếu điều chỉnh). */
export function cancelSaleDebt(ctx: AppContext, saleId: string): void {
  const it = ctx.db.get<Row>("SELECT id, paid_minor FROM debt_items WHERE source_type = 'sale' AND source_id = ? AND status <> 'cancelled'", saleId);
  if (!it) return;
  if (it.paid_minor > 0) throw conflict('DEBT_ALREADY_COLLECTED', 'Đơn bán chịu đã được thu nợ một phần, không hủy được. Hãy lập điều chỉnh công nợ.');
  ctx.db.run("UPDATE debt_items SET status = 'cancelled' WHERE id = ?", it.id);
}

/**
 * BR-26: ghi phí chậm trả tới hôm nay cho mọi khoản quá hạn của khách (mỗi khoản một khoản nợ phí mới, đến hạn ngay).
 * Gọi lặp lại trong ngày không ghi thêm (đã tính tới hôm nay). Trả tổng phí đã ghi.
 */
export function accrueLateFees(ctx: AppContext, actor: Actor, customerId: string): number {
  if (!ctx.db.inTransaction) throw new Error('accrueLateFees phải chạy trong transaction');
  const cfg = lateFeeConfig(ctx);
  if (cfg.mode === 'none' || cfg.rateBp <= 0) return 0;
  const today = todayIso(ctx);
  const items = ctx.db.all<Row>(
    "SELECT id, doc_no, kind, due_date, fee_charged_until, original_minor - paid_minor AS outstanding FROM debt_items WHERE customer_id = ? AND status = 'open' AND kind <> 'late_fee' ORDER BY due_date, created_at",
    customerId,
  );
  let total = 0;
  for (const it of items) {
    const r = lateFee(cfg, { outstandingMinor: it.outstanding, dueDate: it.due_date, chargedUntil: it.fee_charged_until }, today);
    if (r.feeMinor <= 0) {
      if (r.chargedUntil !== it.fee_charged_until) ctx.db.run('UPDATE debt_items SET fee_charged_until = ? WHERE id = ?', r.chargedUntil, it.id);
      continue;
    }
    ctx.db.run('UPDATE debt_items SET fee_charged_until = ? WHERE id = ?', r.chargedUntil, it.id);
    const note = `${cfg.mode === 'interest' ? 'Lãi chậm trả' : 'Phạt chậm trả'} ${it.doc_no ?? ''} (${r.days} ngày)`.replace('  ', ' ');
    addLedger(ctx, actor, customerId, 'adjust', 'late_fee', it.id, r.feeMinor, null, note);
    createDebtItem(ctx, { customerId, kind: 'late_fee', sourceType: 'late_fee', sourceId: it.id, docNo: it.doc_no, amountMinor: r.feeMinor, dueDate: today });
    total += r.feeMinor;
  }
  if (total > 0) ctx.audit(actor, 'debt.late_fee', 'customer', customerId, { totalMinor: total, mode: cfg.mode, rateBp: cfg.rateBp, asOf: today });
  return total;
}

/** Ghi phí chậm trả thủ công (nút “Tính phí chậm trả” ở hồ sơ khách). */
export function postLateFees(ctx: AppContext, actor: Actor, customerId: string): { feeMinor: number; balanceMinor: number } {
  requirePerm(actor, 'debt.late_fee');
  return ctx.db.tx(() => {
    getCustomer(ctx, customerId);
    const fee = accrueLateFees(ctx, actor, customerId);
    return { feeMinor: fee, balanceMinor: getCustomer(ctx, customerId).debtBalanceMinor };
  });
}

export interface DebtItemDto {
  id: string;
  kind: string;
  docNo: string | null;
  seasonId: string | null;
  seasonName: string | null;
  originalMinor: number;
  paidMinor: number;
  outstandingMinor: number;
  dueDate: string;
  overdueDays: number;
  bucket: AgingBucket;
  /** Phí chậm trả tạm tính tới hôm nay, CHƯA ghi sổ. */
  pendingFeeMinor: number;
  status: string;
  createdAt: number;
}

export function listDebtItems(ctx: AppContext, customerId: string, opts: { includeClosed?: boolean } = {}): DebtItemDto[] {
  const today = todayIso(ctx);
  const cfg = lateFeeConfig(ctx);
  return ctx.db
    .all<Row>(
      `SELECT d.*, s.name AS season_name FROM debt_items d LEFT JOIN seasons s ON s.id = d.season_id
       WHERE d.customer_id = ? ${opts.includeClosed ? '' : "AND d.status = 'open'"} ORDER BY d.due_date, d.created_at`,
      customerId,
    )
    .map((r) => itemDto(r, today, cfg));
}

function itemDto(r: Row, today: string, cfg: LateFeeConfig): DebtItemDto {
  const outstanding = r.original_minor - r.paid_minor;
  const fee = r.status === 'open' && r.kind !== 'late_fee' ? lateFee(cfg, { outstandingMinor: outstanding, dueDate: r.due_date, chargedUntil: r.fee_charged_until }, today).feeMinor : 0;
  const overdue = Math.max(0, Math.round((Date.parse(today) - Date.parse(r.due_date)) / 86_400_000));
  return {
    id: r.id,
    kind: r.kind,
    docNo: r.doc_no,
    seasonId: r.season_id,
    seasonName: r.season_name ?? null,
    originalMinor: r.original_minor,
    paidMinor: r.paid_minor,
    outstandingMinor: outstanding,
    dueDate: r.due_date,
    overdueDays: r.status === 'open' ? overdue : 0,
    bucket: r.status === 'open' ? agingBucket(r.due_date, today) : 'not_due',
    pendingFeeMinor: fee,
    status: r.status,
    createdAt: r.created_at,
  };
}

// ======================================================================= Thu nợ
/** BR-24 + BR-25 + BR-26: thu nợ bằng tiền (cần ca mở), ghi phí chậm trả tới hôm nay trước rồi phân bổ. */
export function collectDebtCash(
  ctx: AppContext,
  actor: Actor,
  customerId: string,
  input: { amountMinor: number; method: 'cash' | 'bank_transfer'; note?: string | null },
  idempotencyKey: string,
): { id: string; docNo: string; balanceMinor: number; feeMinor: number } {
  requirePerm(actor, 'debt.collect');
  if (!idempotencyKey || idempotencyKey.length < 8) throw badRequest('Thiếu Idempotency-Key');
  return ctx.db.tx(() => {
    const prev = ctx.db.get<Row>('SELECT result_json FROM idempotency_keys WHERE key = ? AND scope = ?', idempotencyKey, 'debt_payment');
    if (prev) return JSON.parse(prev.result_json);
    const shift = requireOpenShift(ctx);
    getCustomer(ctx, customerId);
    const fee = accrueLateFees(ctx, actor, customerId);
    const c = getCustomer(ctx, customerId);
    if (input.amountMinor > c.debtBalanceMinor) throw badRequest(`Số tiền thu lớn hơn số nợ hiện tại (${c.debtBalanceMinor})`);
    const id = uuidv7();
    const docNo = ctx.nextDocNo('TN');
    ctx.db.run(
      'INSERT INTO debt_payments(id, store_id, customer_id, doc_no, shift_id, method, amount_minor, note, paid_at, created_by, idempotency_key) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      id,
      ctx.storeId(),
      customerId,
      docNo,
      shift.id,
      input.method,
      input.amountMinor,
      input.note ?? null,
      ctx.now(),
      actor.userId,
      idempotencyKey,
    );
    const balance = addLedger(ctx, actor, customerId, 'debt_payment', 'debt_payment', id, -input.amountMinor, shift.id, input.note ?? null);
    const allocations = allocateToDebts(ctx, customerId, 'debt_payment', id, input.amountMinor);
    ctx.audit(actor, 'debt.collect', 'customer', customerId, { amount: input.amountMinor, method: input.method, docNo, allocations });
    ctx.outbox('debt_payment', id, 'debt.collected', { customerId, amountMinor: input.amountMinor });
    ctx.touchTxnTime(ctx.now());
    const result = { id, docNo, balanceMinor: balance, feeMinor: fee };
    ctx.db.run('INSERT INTO idempotency_keys(key, scope, result_json, created_at) VALUES (?,?,?,?)', idempotencyKey, 'debt_payment', JSON.stringify(result), ctx.now());
    return result;
  });
}

/** BR-27: ghi nhận nông sản trừ nợ (chỉ giá trị quy đổi, không nhập kho, không đụng két tiền). */
export function offsetWithProduce(ctx: AppContext, actor: Actor, customerId: string, input: ProduceOffsetInput, idempotencyKey: string) {
  requirePerm(actor, 'debt.produce');
  if (!idempotencyKey || idempotencyKey.length < 8) throw badRequest('Thiếu Idempotency-Key');
  return ctx.db.tx(() => {
    const prev = ctx.db.get<Row>('SELECT id, doc_no, amount_minor FROM produce_offsets WHERE idempotency_key = ?', idempotencyKey);
    if (prev) return { id: prev.id as string, docNo: prev.doc_no as string, amountMinor: prev.amount_minor as number, balanceMinor: getCustomer(ctx, customerId).debtBalanceMinor, feeMinor: 0 };
    getCustomer(ctx, customerId);
    const amount = produceValue(input.qtyMilli, input.unitPriceMinor);
    if (amount <= 0) throw badRequest('Giá trị nông sản phải lớn hơn 0');
    const fee = accrueLateFees(ctx, actor, customerId);
    const c = getCustomer(ctx, customerId);
    if (amount > c.debtBalanceMinor) {
      throw new AppError(400, 'OFFSET_EXCEEDS_DEBT', `Giá trị nông sản (${amount}) lớn hơn số nợ hiện tại (${c.debtBalanceMinor})`, { amountMinor: amount, debtMinor: c.debtBalanceMinor });
    }
    const id = uuidv7();
    const docNo = ctx.nextDocNo('NS');
    const season = currentSeason(ctx);
    ctx.db.run(
      `INSERT INTO produce_offsets(id, store_id, customer_id, doc_no, season_id, produce_name, qty_milli, unit_name, unit_price_minor, amount_minor, note, created_by, created_at, idempotency_key)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      id,
      ctx.storeId(),
      customerId,
      docNo,
      season?.id ?? null,
      input.produceName,
      input.qtyMilli,
      input.unitName,
      input.unitPriceMinor,
      amount,
      input.note ?? null,
      actor.userId,
      ctx.now(),
      idempotencyKey,
    );
    const balance = addLedger(ctx, actor, customerId, 'debt_payment', 'produce_offset', id, -amount, null, `Nông sản trừ nợ: ${input.produceName}`);
    const allocations = allocateToDebts(ctx, customerId, 'produce_offset', id, amount);
    ctx.audit(actor, 'debt.produce_offset', 'customer', customerId, { docNo, ...input, amountMinor: amount, allocations });
    return { id, docNo, amountMinor: amount, balanceMinor: balance, feeMinor: fee };
  });
}

/** BR-30: điều chỉnh công nợ có lý do (tăng: thêm khoản đến hạn ngay; giảm: phân bổ như thu nợ). */
export function adjustDebt(ctx: AppContext, actor: Actor, customerId: string, input: { amountMinor: number; reason: string }) {
  requirePerm(actor, 'debt.adjust');
  return ctx.db.tx(() => {
    const c = getCustomer(ctx, customerId);
    if (input.amountMinor < 0 && -input.amountMinor > c.debtBalanceMinor) throw badRequest('Điều chỉnh giảm lớn hơn số nợ hiện tại');
    const id = uuidv7();
    const balance = addLedger(ctx, actor, customerId, 'adjust', 'debt_adjust', id, input.amountMinor, null, input.reason);
    if (input.amountMinor > 0) createDebtItem(ctx, { customerId, kind: 'adjust', sourceType: 'debt_adjust', sourceId: id, amountMinor: input.amountMinor, dueDate: todayIso(ctx) });
    else allocateToDebts(ctx, customerId, 'debt_adjust', id, -input.amountMinor);
    ctx.audit(actor, 'debt.adjust', 'customer', customerId, input);
    return { balanceMinor: balance };
  });
}

export function getProduceOffset(ctx: AppContext, id: string) {
  const r = ctx.db.get<Row>(
    `SELECT p.*, c.name AS customer_name, c.debt_balance_minor, u.full_name AS created_by_name FROM produce_offsets p
     JOIN customers c ON c.id = p.customer_id JOIN users u ON u.id = p.created_by WHERE p.id = ? AND p.store_id = ?`,
    id,
    ctx.storeId(),
  );
  if (!r) throw notFound('Phiếu nông sản trừ nợ');
  return {
    id: r.id,
    docNo: r.doc_no,
    customerName: r.customer_name,
    produceName: r.produce_name,
    qtyMilli: r.qty_milli,
    unitName: r.unit_name,
    unitPriceMinor: r.unit_price_minor,
    amountMinor: r.amount_minor,
    note: r.note,
    createdAt: r.created_at,
    createdBy: r.created_by_name,
  };
}

// ======================================================================= Đối chiếu công nợ
/** BR-28: biên bản đối chiếu công nợ trong khoảng ngày [from, to]: số dư đầu kỳ, phát sinh, cuối kỳ, khoản còn mở. */
export function customerStatement(ctx: AppContext, customerId: string, from: string, to: string) {
  const c = getCustomer(ctx, customerId);
  if (from > to) throw badRequest('Từ ngày sau đến ngày');
  const tz = ctx.tz();
  const start = zonedDateToEpoch(from, tz);
  const end = zonedDateToEpoch(to, tz) + 86_400_000;
  const opening = (ctx.db.get<Row>('SELECT COALESCE(SUM(amount_minor),0) AS s FROM customer_ledger_entries WHERE customer_id = ? AND created_at < ?', customerId, start)!.s as number) ?? 0;
  const rows = ctx.db.all<Row>(
    `SELECT e.*,
       CASE e.source_type WHEN 'sale' THEN (SELECT invoice_no FROM sales WHERE id = e.source_id)
                          WHEN 'debt_payment' THEN (SELECT doc_no FROM debt_payments WHERE id = e.source_id)
                          WHEN 'produce_offset' THEN (SELECT doc_no FROM produce_offsets WHERE id = e.source_id) END AS doc_no,
       CASE e.source_type WHEN 'sale' THEN (SELECT s2.name FROM sales sa LEFT JOIN seasons s2 ON s2.id = sa.season_id WHERE sa.id = e.source_id) END AS season_name
     FROM customer_ledger_entries e WHERE e.customer_id = ? AND e.created_at >= ? AND e.created_at < ? ORDER BY e.created_at, e.id`,
    customerId,
    start,
    end,
  );
  let bal = opening;
  let increase = 0;
  let decrease = 0;
  const entries = rows.map((r) => {
    bal += r.amount_minor;
    if (r.amount_minor > 0) increase += r.amount_minor;
    else decrease -= r.amount_minor;
    return { id: r.id, type: r.entry_type, sourceType: r.source_type, docNo: r.doc_no, seasonName: r.season_name ?? null, note: r.note, amountMinor: r.amount_minor, balanceMinor: bal, createdAt: r.created_at };
  });
  const items = listDebtItems(ctx, customerId);
  return {
    customer: { id: c.id, code: c.code, name: c.name, phone: c.phone, address: c.address, region: c.region },
    from,
    to,
    openingMinor: opening,
    increaseMinor: increase,
    decreaseMinor: decrease,
    closingMinor: bal,
    entries,
    openItems: items,
    pendingFeeMinor: items.reduce((s, i) => s + i.pendingFeeMinor, 0),
    lateFee: lateFeeConfig(ctx),
    currentBalanceMinor: c.debtBalanceMinor,
  };
}

/** BR-29: danh sách nợ quá hạn / theo tuổi nợ của cả cửa hàng. */
export function overdueReport(ctx: AppContext, opts: { seasonId?: string; region?: string; onlyOverdue?: boolean } = {}) {
  const today = todayIso(ctx);
  const cfg = lateFeeConfig(ctx);
  const where = ["d.store_id = ?", "d.status = 'open'"];
  const params: any[] = [ctx.storeId()];
  if (opts.seasonId) {
    where.push('d.season_id = ?');
    params.push(opts.seasonId);
  }
  if (opts.region) {
    where.push('c.region = ?');
    params.push(opts.region);
  }
  if (opts.onlyOverdue) {
    where.push('d.due_date < ?');
    params.push(today);
  }
  const rows = ctx.db.all<Row>(
    `SELECT d.*, s.name AS season_name, c.name AS customer_name, c.code AS customer_code, c.phone AS customer_phone, c.region
     FROM debt_items d JOIN customers c ON c.id = d.customer_id LEFT JOIN seasons s ON s.id = d.season_id
     WHERE ${where.join(' AND ')} ORDER BY d.due_date, c.name`,
    ...params,
  );
  const items = rows.map((r) => ({ ...itemDto(r, today, cfg), customerId: r.customer_id as string, customerName: r.customer_name as string, customerCode: r.customer_code as string, customerPhone: r.customer_phone as string | null, region: r.region as string | null }));
  const totals: Record<AgingBucket, number> = { not_due: 0, d1_30: 0, d31_90: 0, over_90: 0 };
  for (const i of items) totals[i.bucket] += i.outstandingMinor;
  return { today, items, totals, pendingFeeMinor: items.reduce((s, i) => s + i.pendingFeeMinor, 0) };
}

/** Bất biến công nợ (kiểm tra / test): số dư = Σ sổ; Σ dư khoản mở = số dư (khi khách không trả trước). */
export function reconcileDebts(ctx: AppContext): { customerId: string; balance: number; ledger: number; openItems: number }[] {
  const rows = ctx.db.all<Row>(
    `SELECT c.id, c.debt_balance_minor AS balance,
       (SELECT COALESCE(SUM(amount_minor),0) FROM customer_ledger_entries e WHERE e.customer_id = c.id) AS ledger,
       (SELECT COALESCE(SUM(original_minor - paid_minor),0) FROM debt_items d WHERE d.customer_id = c.id AND d.status = 'open') AS open_items
     FROM customers c WHERE c.store_id = ?`,
    ctx.storeId(),
  );
  return rows
    .filter((r) => r.balance !== r.ledger || (r.balance >= 0 && r.open_items !== r.balance))
    .map((r) => ({ customerId: r.id, balance: r.balance, ledger: r.ledger, openItems: r.open_items }));
}

// ======================================================================= Công nợ đại lý / NCC
export function addSupplierLedger(
  ctx: AppContext,
  actor: Actor,
  supplierId: string,
  type: 'opening' | 'receipt' | 'payment' | 'return' | 'adjust',
  sourceType: string,
  sourceId: string,
  docNo: string | null,
  amountMinor: number,
  note: string | null,
): number {
  if (!ctx.db.inTransaction) throw new Error('addSupplierLedger phải chạy trong transaction');
  ctx.db.run(
    'INSERT INTO supplier_ledger_entries(id, store_id, supplier_id, entry_type, source_type, source_id, doc_no, amount_minor, note, created_by, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
    uuidv7(),
    ctx.storeId(),
    supplierId,
    type,
    sourceType,
    sourceId,
    docNo,
    amountMinor,
    note,
    actor.userId,
    ctx.now(),
  );
  ctx.db.run('UPDATE suppliers SET payable_balance_minor = payable_balance_minor + ? WHERE id = ?', amountMinor, supplierId);
  return ctx.db.get<Row>('SELECT payable_balance_minor FROM suppliers WHERE id = ?', supplierId)!.payable_balance_minor as number;
}

function supplierRow(ctx: AppContext, id: string): Row {
  const s = ctx.db.get<Row>('SELECT * FROM suppliers WHERE id = ? AND store_id = ?', id, ctx.storeId());
  if (!s) throw notFound('Nhà cung cấp');
  return s;
}

export function supplierLedger(ctx: AppContext, supplierId: string) {
  const s = supplierRow(ctx, supplierId);
  const rows = ctx.db.all<Row>(
    'SELECT e.*, u.full_name AS created_by_name FROM supplier_ledger_entries e JOIN users u ON u.id = e.created_by WHERE e.supplier_id = ? ORDER BY e.created_at, e.id',
    supplierId,
  );
  let bal = 0;
  return {
    supplier: { id: s.id as string, code: s.code as string, name: s.name as string, payableMinor: s.payable_balance_minor as number },
    entries: rows.map((r) => {
      bal += r.amount_minor;
      return { id: r.id, type: r.entry_type, docNo: r.doc_no, amountMinor: r.amount_minor, balanceMinor: bal, note: r.note, createdBy: r.created_by_name, createdAt: r.created_at };
    }),
  };
}

/** BR-31: trả tiền đại lý / NCC: không vượt số đang nợ, chống gửi trùng. */
export function paySupplier(ctx: AppContext, actor: Actor, supplierId: string, input: { amountMinor: number; method: 'cash' | 'bank_transfer'; note?: string | null }, idempotencyKey: string) {
  requirePerm(actor, 'suppliers.debt');
  if (!idempotencyKey || idempotencyKey.length < 8) throw badRequest('Thiếu Idempotency-Key');
  return ctx.db.tx(() => {
    const prev = ctx.db.get<Row>('SELECT id, doc_no FROM supplier_payments WHERE idempotency_key = ?', idempotencyKey);
    if (prev) return { id: prev.id as string, docNo: prev.doc_no as string, payableMinor: supplierRow(ctx, supplierId).payable_balance_minor as number };
    const s = supplierRow(ctx, supplierId);
    if (input.amountMinor > s.payable_balance_minor) throw badRequest(`Số tiền trả lớn hơn số đang nợ nhà cung cấp (${s.payable_balance_minor})`);
    const id = uuidv7();
    const docNo = ctx.nextDocNo('CT');
    ctx.db.run(
      'INSERT INTO supplier_payments(id, store_id, supplier_id, doc_no, method, amount_minor, note, paid_at, created_by, idempotency_key) VALUES (?,?,?,?,?,?,?,?,?,?)',
      id,
      ctx.storeId(),
      supplierId,
      docNo,
      input.method,
      input.amountMinor,
      input.note ?? null,
      ctx.now(),
      actor.userId,
      idempotencyKey,
    );
    const bal = addSupplierLedger(ctx, actor, supplierId, 'payment', 'supplier_payment', id, docNo, -input.amountMinor, input.note ?? null);
    ctx.audit(actor, 'supplier.pay', 'supplier', supplierId, { docNo, amount: input.amountMinor, method: input.method });
    return { id, docNo, payableMinor: bal };
  });
}

export function adjustSupplierDebt(ctx: AppContext, actor: Actor, supplierId: string, input: { amountMinor: number; reason: string }) {
  requirePerm(actor, 'suppliers.debt');
  return ctx.db.tx(() => {
    supplierRow(ctx, supplierId);
    const id = uuidv7();
    const bal = addSupplierLedger(ctx, actor, supplierId, 'adjust', 'supplier_adjust', id, null, input.amountMinor, input.reason);
    ctx.audit(actor, 'supplier.debt_adjust', 'supplier', supplierId, input);
    return { payableMinor: bal };
  });
}

export function reconcileSuppliers(ctx: AppContext) {
  return ctx.db.all<Row>(
    `SELECT s.id, s.payable_balance_minor AS balance, (SELECT COALESCE(SUM(amount_minor),0) FROM supplier_ledger_entries e WHERE e.supplier_id = s.id) AS ledger
     FROM suppliers s WHERE s.store_id = ? AND s.payable_balance_minor <> (SELECT COALESCE(SUM(amount_minor),0) FROM supplier_ledger_entries e WHERE e.supplier_id = s.id)`,
    ctx.storeId(),
  );
}

export function regions(ctx: AppContext): string[] {
  return ctx.db
    .all<Row>("SELECT DISTINCT region FROM customers WHERE store_id = ? AND region IS NOT NULL AND region <> '' ORDER BY region", ctx.storeId())
    .map((r) => r.region as string);
}
