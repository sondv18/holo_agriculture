// SPDX-License-Identifier: GPL-3.0-or-later
import { normalizePhone, normalizeSearch, type CustomerInput, type SupplierInput } from '@agriculture/shared';
import type { z } from 'zod';
import type { Row } from '../db/database.ts';
import type { Actor, AppContext } from '../core/context.ts';
import { badRequest, conflict, notFound } from '../core/errors.ts';
import { uuidv7 } from '../core/ids.ts';
import { addDays } from '@agriculture/shared';
import { addSupplierLedger, createDebtItem, defaultDebtDays } from './debts.ts';
import { todayIso } from './stock.ts';

export function listCustomerGroups(ctx: AppContext) {
  return ctx.db
    .all<Row>('SELECT id, code, name, price_level FROM customer_groups WHERE store_id = ? ORDER BY code', ctx.storeId())
    .map((r) => ({ id: r.id, code: r.code, name: r.name, priceLevel: r.price_level as 'retail' | 'wholesale' }));
}

function customerDto(r: Row) {
  return {
    id: r.id as string,
    code: r.code as string,
    name: r.name as string,
    phone: r.phone as string | null,
    groupId: r.group_id as string | null,
    groupName: (r.group_name ?? null) as string | null,
    priceLevel: (r.price_level ?? 'retail') as 'retail' | 'wholesale',
    creditLimitMinor: r.credit_limit_minor as number | null,
    debtBalanceMinor: r.debt_balance_minor as number,
    taxCode: r.tax_code as string | null,
    address: r.address as string | null,
    region: (r.region ?? null) as string | null,
    farmNote: (r.farm_note ?? null) as string | null,
    note: r.note as string | null,
    active: !!r.active,
    createdAt: r.created_at as number,
  };
}
export type CustomerDto = ReturnType<typeof customerDto>;

const CUSTOMER_SELECT = `SELECT c.*, g.name AS group_name, g.price_level FROM customers c LEFT JOIN customer_groups g ON g.id = c.group_id`;

export function searchCustomers(ctx: AppContext, q: string, opts: { onlyDebt?: boolean; region?: string; limit?: number; offset?: number } = {}) {
  const where = ['c.store_id = ?'];
  const params: any[] = [ctx.storeId()];
  if (q.trim()) {
    const phone = q.replace(/\D/g, '');
    where.push('(c.search_text LIKE ? OR c.phone_normalized LIKE ? OR c.code = ?)');
    params.push(`%${normalizeSearch(q)}%`, phone.length >= 3 ? `%${phone}%` : '__none__', q.trim());
  }
  if (opts.onlyDebt) where.push('c.debt_balance_minor <> 0');
  if (opts.region) {
    where.push('c.region = ?');
    params.push(opts.region);
  }
  const total = ctx.db.get<Row>(`SELECT COUNT(*) AS c FROM customers c WHERE ${where.join(' AND ')}`, ...params)!.c as number;
  const rows = ctx.db.all<Row>(`${CUSTOMER_SELECT} WHERE ${where.join(' AND ')} ORDER BY c.active DESC, c.name LIMIT ? OFFSET ?`, ...params, Math.min(opts.limit ?? 50, 500), opts.offset ?? 0);
  return { items: rows.map(customerDto), total };
}

export function getCustomer(ctx: AppContext, id: string): CustomerDto {
  const r = ctx.db.get<Row>(`${CUSTOMER_SELECT} WHERE c.id = ? AND c.store_id = ?`, id, ctx.storeId());
  if (!r) throw notFound('Khách hàng');
  return customerDto(r);
}

export function saveCustomer(ctx: AppContext, actor: Actor, id: string | null, input: z.infer<typeof CustomerInput>): string {
  const phoneNorm = normalizePhone(input.phone);
  if (input.phone && !phoneNorm) throw badRequest('Số điện thoại không hợp lệ');
  const now = ctx.now();
  return ctx.db.tx(() => {
    if (phoneNorm) {
      const dup = ctx.db.get<Row>('SELECT name FROM customers WHERE store_id = ? AND phone_normalized = ? AND id <> ?', ctx.storeId(), phoneNorm, id ?? '');
      if (dup) throw conflict('DUPLICATE_PHONE', `Số điện thoại đã dùng cho khách "${dup.name}"`);
    }
    const search = normalizeSearch(`${input.name} ${phoneNorm ?? ''} ${input.region ?? ''}`);
    if (!id) {
      id = uuidv7();
      const code = `KH${String(ctx.nextCounter('KH')).padStart(5, '0')}`;
      ctx.db.run(
        `INSERT INTO customers(id, store_id, code, name, search_text, phone, phone_normalized, group_id, credit_limit_minor, debt_balance_minor, tax_code, address, region, farm_note, note, active, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,0,?,?,?,?,?,?,?,?)`,
        id,
        ctx.storeId(),
        code,
        input.name,
        search,
        input.phone ?? null,
        phoneNorm,
        input.groupId ?? null,
        input.creditLimitMinor ?? null,
        input.taxCode ?? null,
        input.address ?? null,
        input.region ?? null,
        input.farmNote ?? null,
        input.note ?? null,
        input.active,
        now,
        now,
      );
      if (input.openingDebtMinor && input.openingDebtMinor > 0) {
        addLedger(ctx, actor, id, 'opening', 'customer', id, input.openingDebtMinor, null, 'Nợ đầu kỳ');
        createDebtItem(ctx, { customerId: id, kind: 'opening', sourceType: 'customer', sourceId: id, docNo: 'Nợ đầu kỳ', amountMinor: input.openingDebtMinor, dueDate: addDays(todayIso(ctx), defaultDebtDays(ctx)) });
      }
      ctx.audit(actor, 'customer.create', 'customer', id, { name: input.name });
    } else {
      const r = ctx.db.run(
        `UPDATE customers SET name = ?, search_text = ?, phone = ?, phone_normalized = ?, group_id = ?, credit_limit_minor = ?, tax_code = ?, address = ?, region = ?, farm_note = ?, note = ?, active = ?, updated_at = ?
         WHERE id = ? AND store_id = ?`,
        input.name,
        search,
        input.phone ?? null,
        phoneNorm,
        input.groupId ?? null,
        input.creditLimitMinor ?? null,
        input.taxCode ?? null,
        input.address ?? null,
        input.region ?? null,
        input.farmNote ?? null,
        input.note ?? null,
        input.active,
        now,
        id,
        ctx.storeId(),
      );
      if (!r.changes) throw notFound('Khách hàng');
      ctx.audit(actor, 'customer.update', 'customer', id, { name: input.name, creditLimitMinor: input.creditLimitMinor ?? null });
    }
    ctx.outbox('customer', id, 'customer.saved', { customerId: id });
    return id;
  });
}

/** Ghi sổ nợ + cập nhật số dư cache trong cùng transaction. amount > 0 tăng nợ, < 0 giảm nợ. */
export function addLedger(
  ctx: AppContext,
  actor: Actor,
  customerId: string,
  type: 'opening' | 'sale_debt' | 'debt_payment' | 'void_reversal' | 'adjust',
  sourceType: string,
  sourceId: string,
  amountMinor: number,
  shiftId: string | null,
  note: string | null,
): number {
  if (!ctx.db.inTransaction) throw new Error('addLedger phải chạy trong transaction');
  ctx.db.run(
    'INSERT INTO customer_ledger_entries(id, store_id, customer_id, entry_type, source_type, source_id, amount_minor, shift_id, note, created_by, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
    uuidv7(),
    ctx.storeId(),
    customerId,
    type,
    sourceType,
    sourceId,
    amountMinor,
    shiftId,
    note,
    actor.userId,
    ctx.now(),
  );
  ctx.db.run('UPDATE customers SET debt_balance_minor = debt_balance_minor + ?, updated_at = ? WHERE id = ?', amountMinor, ctx.now(), customerId);
  return ctx.db.get<Row>('SELECT debt_balance_minor FROM customers WHERE id = ?', customerId)!.debt_balance_minor as number;
}

export function customerLedger(ctx: AppContext, customerId: string) {
  getCustomer(ctx, customerId);
  const rows = ctx.db.all<Row>(
    `SELECT e.*, u.full_name AS created_by_name,
       CASE e.source_type WHEN 'sale' THEN (SELECT invoice_no FROM sales WHERE id = e.source_id)
                          WHEN 'debt_payment' THEN (SELECT doc_no FROM debt_payments WHERE id = e.source_id)
                          WHEN 'produce_offset' THEN (SELECT doc_no FROM produce_offsets WHERE id = e.source_id) END AS doc_no
     FROM customer_ledger_entries e JOIN users u ON u.id = e.created_by WHERE e.customer_id = ? ORDER BY e.created_at, e.id`,
    customerId,
  );
  let bal = 0;
  return rows.map((r) => {
    bal += r.amount_minor;
    return {
      id: r.id,
      type: r.entry_type,
      sourceType: r.source_type,
      sourceId: r.source_id,
      docNo: r.doc_no,
      amountMinor: r.amount_minor,
      balanceMinor: bal,
      note: r.note,
      createdBy: r.created_by_name,
      createdAt: r.created_at,
    };
  });
}

export function getDebtPayment(ctx: AppContext, id: string) {
  const r = ctx.db.get<Row>(
    `SELECT d.*, c.name AS customer_name, c.debt_balance_minor, u.full_name AS cashier_name FROM debt_payments d
     JOIN customers c ON c.id = d.customer_id JOIN users u ON u.id = d.created_by WHERE d.id = ? AND d.store_id = ?`,
    id,
    ctx.storeId(),
  );
  if (!r) throw notFound('Phiếu thu');
  return {
    id: r.id,
    docNo: r.doc_no,
    customerName: r.customer_name,
    amountMinor: r.amount_minor,
    method: r.method,
    note: r.note,
    paidAt: r.paid_at,
    cashierName: r.cashier_name,
    balanceAfterMinor: r.debt_balance_minor,
  };
}

// ---------------- Suppliers
export function searchSuppliers(ctx: AppContext, q: string) {
  const params: any[] = [ctx.storeId()];
  let where = 'store_id = ?';
  if (q.trim()) {
    where += ' AND search_text LIKE ?';
    params.push(`%${normalizeSearch(q)}%`);
  }
  return ctx.db
    .all<Row>(`SELECT * FROM suppliers WHERE ${where} ORDER BY active DESC, name LIMIT 200`, ...params)
    .map((r) => ({ id: r.id, code: r.code, name: r.name, phone: r.phone, address: r.address, note: r.note, active: !!r.active, payableMinor: r.payable_balance_minor as number }));
}

export function saveSupplier(ctx: AppContext, actor: Actor, id: string | null, input: z.infer<typeof SupplierInput>): string {
  return ctx.db.tx(() => {
    const search = normalizeSearch(`${input.name} ${input.phone ?? ''}`);
    if (!id) {
      id = uuidv7();
      const code = `NCC${String(ctx.nextCounter('NCC')).padStart(4, '0')}`;
      ctx.db.run(
        'INSERT INTO suppliers(id, store_id, code, name, search_text, phone, address, note, active, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
        id,
        ctx.storeId(),
        code,
        input.name,
        search,
        input.phone ?? null,
        input.address ?? null,
        input.note ?? null,
        input.active,
        ctx.now(),
      );
      if (input.openingPayableMinor && input.openingPayableMinor > 0) {
        addSupplierLedger(ctx, actor, id, 'opening', 'supplier', id, null, input.openingPayableMinor, 'Nợ phải trả đầu kỳ');
      }
    } else {
      const r = ctx.db.run(
        'UPDATE suppliers SET name = ?, search_text = ?, phone = ?, address = ?, note = ?, active = ? WHERE id = ? AND store_id = ?',
        input.name,
        search,
        input.phone ?? null,
        input.address ?? null,
        input.note ?? null,
        input.active,
        id,
        ctx.storeId(),
      );
      if (!r.changes) throw notFound('Nhà cung cấp');
    }
    ctx.audit(actor, 'supplier.save', 'supplier', id, { name: input.name });
    return id;
  });
}
