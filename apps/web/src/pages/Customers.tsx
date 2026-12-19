// SPDX-License-Identifier: GPL-3.0-or-later
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, HandCoins, Percent, Plus, Printer, Scale, Wheat } from 'lucide-react';
import { api, errMsg, newIdemKey } from '../lib/api.ts';
import { bucketLabel, daysAgoIso, debtKindLabel, dIso, dt, money, todayIso } from '../lib/format.ts';
import { QtyInput } from '../components/ui.tsx';
import { printUrl } from '../lib/print.ts';
import { t } from '../lib/i18n.ts';
import { toast, useApp } from '../lib/store.ts';
import { SaleDetail } from './Sales.tsx';
import { Alert, Badge, Button, Checkbox, Field, Input, Modal, MoneyInput, PageHeader, Pager, Select, Table, Tabs, Textarea } from '../components/ui.tsx';

export default function Customers() {
  const can = useApp((s) => s.can);
  const [q, setQ] = useState('');
  const [onlyDebt, setOnlyDebt] = useState(false);
  const [region, setRegion] = useState('');
  const [offset, setOffset] = useState(0);
  const regions = useQuery({ queryKey: ['regions'], queryFn: () => api.get<string[]>('/regions') });
  const [edit, setEdit] = useState<any | 'new' | null>(null);
  // Mở thẳng chi tiết khách khi đi từ trang Nợ đến hạn (?open=<id>).
  const [view, setView] = useState<string | null>(() => new URLSearchParams(location.search).get('open'));
  const list = useQuery({
    queryKey: ['customers', q, onlyDebt, region, offset],
    queryFn: () => api.get<{ items: any[]; total: number }>(`/customers?q=${encodeURIComponent(q)}&onlyDebt=${onlyDebt ? 1 : 0}&region=${encodeURIComponent(region)}&limit=50&offset=${offset}`),
  });
  return (
    <div>
      <PageHeader
        title={t('Nông hộ & công nợ')}
        actions={
          can('customers.write') && (
            <Button data-tour="customers-add" onClick={() => setEdit('new')}>
              <Plus size={16} /> {t('Thêm khách')}
            </Button>
          )
        }
      />
      <div data-tour="customers-filter" className="mb-3 flex flex-wrap items-center gap-3">
        <Input
          className="w-72"
          placeholder={t('Tên, SĐT, mã khách…')}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOffset(0);
          }}
        />
        <Select className="w-48" value={region} onChange={(e) => { setRegion(e.target.value); setOffset(0); }}>
          <option value="">{t('Mọi vùng')}</option>
          {(regions.data ?? []).map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </Select>
        <Checkbox checked={onlyDebt} onChange={setOnlyDebt} label={t('Chỉ khách đang nợ')} />
      </div>
      <div data-tour="customers-list">
      <Table
        rows={list.data?.items ?? []}
        rowKey={(r) => r.id}
        onRow={(r) => setView(r.id)}
        columns={[
          { key: 'c', header: t('Mã'), render: (r) => <span className="font-mono text-xs">{r.code}</span> },
          { key: 'n', header: t('Tên khách'), primary: true, render: (r) => <span className="font-medium">{r.name}</span> },
          { key: 'p', header: t('SĐT'), render: (r) => r.phone ?? '' },
          { key: 'r', header: t('Vùng'), render: (r) => r.region ?? '' },
          { key: 'g', header: t('Nhóm'), render: (r) => (r.priceLevel === 'wholesale' ? <Badge color="blue">{r.groupName}</Badge> : r.groupName) },
          { key: 'l', header: t('Hạn mức nợ'), align: 'right', render: (r) => (r.creditLimitMinor === null ? t('Không giới hạn') : money(r.creditLimitMinor)) },
          { key: 'd', header: t('Đang nợ'), align: 'right', render: (r) => <span className={r.debtBalanceMinor > 0 ? 'font-bold text-red-600' : ''}>{money(r.debtBalanceMinor)}</span> },
        ]}
      />
      </div>
      <Pager total={list.data?.total ?? 0} limit={50} offset={offset} onChange={setOffset} />
      {edit && <CustomerForm customer={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />}
      {view && (
        <CustomerDetail
          id={view}
          onClose={() => setView(null)}
          onEdit={(c) => {
            setView(null);
            setEdit(c);
          }}
        />
      )}
    </div>
  );
}

function CustomerForm({ customer, onClose }: { customer: any | null; onClose: () => void }) {
  const qc = useQueryClient();
  const can = useApp((s) => s.can);
  const groups = useQuery({ queryKey: ['customer-groups'], queryFn: () => api.get<any[]>('/customer-groups') });
  const [f, setF] = useState({
    name: customer?.name ?? '',
    phone: customer?.phone ?? '',
    groupId: customer?.groupId ?? '',
    address: customer?.address ?? '',
    region: customer?.region ?? '',
    farmNote: customer?.farmNote ?? '',
    taxCode: customer?.taxCode ?? '',
    note: customer?.note ?? '',
    active: customer?.active ?? true,
  });
  const [limited, setLimited] = useState(customer ? customer.creditLimitMinor !== null : false);
  const [limit, setLimit] = useState<number | null>(customer?.creditLimitMinor ?? 0);
  const [opening, setOpening] = useState<number | null>(0);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const canLimit = can('debt.override_limit');
  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      const body: any = { ...f, phone: f.phone || null, groupId: f.groupId || null, address: f.address || null, region: f.region.trim() || null, farmNote: f.farmNote.trim() || null, taxCode: f.taxCode || null, note: f.note || null };
      if (canLimit) body.creditLimitMinor = limited ? (limit ?? 0) : null;
      else if (customer) body.creditLimitMinor = customer.creditLimitMinor;
      if (!customer && opening && canLimit) body.openingDebtMinor = opening;
      if (customer) await api.put(`/customers/${customer.id}`, body);
      else await api.post('/customers', body);
      toast(t('Đã lưu khách hàng'));
      void qc.invalidateQueries({ queryKey: ['customers'] });
      void qc.invalidateQueries({ queryKey: ['customer'] });
      onClose();
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal
      open
      onClose={onClose}
      title={customer ? t('Sửa khách: {name}', { name: customer.name }) : t('Thêm khách hàng')}
      footer={
        <Button onClick={() => void save()} loading={busy} disabled={!f.name.trim()}>
          {t('Lưu')}
        </Button>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('Tên khách *')} className="sm:col-span-2">
          <Input autoFocus value={f.name} onChange={set('name')} />
        </Field>
        <Field label={t('Số điện thoại')}>
          <Input value={f.phone} onChange={set('phone')} />
        </Field>
        <Field label={t('Nhóm giá')}>
          <Select value={f.groupId} onChange={set('groupId')}>
            <option value="">{t('Mặc định')}</option>
            {groups.data?.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Địa chỉ')} className="sm:col-span-2">
          <Input value={f.address} onChange={set('address')} />
        </Field>
        <Field label={t('Vùng / xã / ấp')}>
          <Input value={f.region} onChange={set('region')} />
        </Field>
        <Field label={t('Cây trồng, diện tích')}>
          <Input value={f.farmNote} onChange={set('farmNote')} placeholder={t('Ví dụ: lúa 2 ha')} />
        </Field>
        <Field label={t('Mã số thuế')}>
          <Input value={f.taxCode} onChange={set('taxCode')} />
        </Field>
        <div className="pt-6">{customer && <Checkbox checked={f.active} onChange={(v) => setF({ ...f, active: v })} label={t('Đang giao dịch')} />}</div>
        <div className="sm:col-span-2">
          <Checkbox checked={limited} disabled={!canLimit} onChange={setLimited} label={t('Giới hạn hạn mức nợ')} />
          {limited && <MoneyInput value={limit} onChange={setLimit} disabled={!canLimit} className="mt-2" />}
          {!canLimit && <div className="mt-1 text-xs text-slate-500">{t('Chỉ quản lý được đặt hạn mức nợ.')}</div>}
        </div>
        {!customer && canLimit && (
          <Field label={t('Nợ đầu kỳ (nếu khách đang nợ từ trước)')} className="sm:col-span-2">
            <MoneyInput value={opening} onChange={setOpening} />
          </Field>
        )}
        <Field label={t('Ghi chú')} className="sm:col-span-2">
          <Textarea rows={2} value={f.note} onChange={set('note')} />
        </Field>
        {err && (
          <div className="sm:col-span-2">
            <Alert kind="error">{err}</Alert>
          </div>
        )}
      </div>
    </Modal>
  );
}

const LEDGER_TYPE: Record<string, string> = { sale_debt: 'Bán ghi nợ', debt_payment: 'Thu nợ', void_reversal: 'Hủy đơn', opening: 'Nợ đầu kỳ', adjust: 'Điều chỉnh' };
const ledgerLabel = (r: any) => (r.sourceType === 'produce_offset' ? t('Nông sản trừ nợ') : r.sourceType === 'late_fee' ? t('Phí chậm trả') : t(LEDGER_TYPE[r.type] ?? r.type));

function CustomerDetail({ id, onClose, onEdit }: { id: string; onClose: () => void; onEdit: (c: any) => void }) {
  const can = useApp((s) => s.can);
  const qc = useQueryClient();
  const [tab, setTab] = useState<'items' | 'ledger' | 'sales'>('items');
  const [paying, setPaying] = useState(false);
  const [produce, setProduce] = useState(false);
  const [adjust, setAdjust] = useState(false);
  const [stmt, setStmt] = useState(false);
  const items = useQuery({ queryKey: ['customer-items', id], queryFn: () => api.get<any[]>(`/customers/${id}/debt-items`) });
  const pendingFee = (items.data ?? []).reduce((s, i) => s + i.pendingFeeMinor, 0);
  const postFees = async () => {
    try {
      const r = await api.post<any>(`/customers/${id}/late-fees`);
      toast(r.feeMinor ? t('Đã ghi phí chậm trả {v}', { v: money(r.feeMinor) }) : t('Không có phí chậm trả cần ghi'));
      for (const k of ['customer', 'customer-ledger', 'customer-items', 'customers']) void qc.invalidateQueries({ queryKey: [k] });
    } catch (e) {
      toast(errMsg(e), 'error');
    }
  };
  const [sale, setSale] = useState<string | null>(null);
  const c = useQuery({ queryKey: ['customer', id], queryFn: () => api.get<any>(`/customers/${id}`) });
  const ledger = useQuery({ queryKey: ['customer-ledger', id], queryFn: () => api.get<any[]>(`/customers/${id}/ledger`) });
  const sales = useQuery({ queryKey: ['customer-sales', id], queryFn: () => api.get<any[]>(`/customers/${id}/sales`), enabled: tab === 'sales' });
  const d = c.data;
  return (
    <Modal
      open
      size="xl"
      onClose={onClose}
      title={d ? `${d.name} (${d.code})` : t('Khách hàng')}
      footer={
        d && (
          <div data-tour="customer-actions" className="flex flex-wrap justify-end gap-2">
            {can('customers.write') && (
              <Button variant="outline" onClick={() => onEdit(d)}>
                {t('Sửa thông tin')}
              </Button>
            )}
            <Button variant="outline" onClick={() => setStmt(true)}>
              <FileText size={16} /> {t('In đối chiếu công nợ')}
            </Button>
            {can('debt.adjust') && (
              <Button variant="outline" onClick={() => setAdjust(true)}>
                <Scale size={16} /> {t('Điều chỉnh nợ')}
              </Button>
            )}
            {can('debt.late_fee') && pendingFee > 0 && (
              <Button variant="outline" onClick={() => void postFees()}>
                <Percent size={16} /> {t('Ghi phí chậm trả {v}', { v: money(pendingFee) })}
              </Button>
            )}
            {can('debt.produce') && d.debtBalanceMinor > 0 && (
              <Button variant="outline" onClick={() => setProduce(true)}>
                <Wheat size={16} /> {t('Nông sản trừ nợ')}
              </Button>
            )}
            {can('debt.collect') && d.debtBalanceMinor > 0 && (
              <Button onClick={() => setPaying(true)}>
                <HandCoins size={16} /> {t('Thu nợ')}
              </Button>
            )}
          </div>
        )
      }
    >
      {d && (
        <>
          <div data-tour="customer-detail" className="mb-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg bg-red-50 p-3">
              <div className="text-xs text-slate-500">{t('Đang nợ')}</div>
              <div className="text-2xl font-bold text-red-600 tabular">{money(d.debtBalanceMinor)}</div>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="text-xs text-slate-500">{t('Hạn mức')}</div>
              <div className="text-xl font-semibold tabular">{d.creditLimitMinor === null ? t('Không giới hạn') : money(d.creditLimitMinor)}</div>
            </div>
            <div className="rounded-lg bg-slate-50 p-3 text-sm">
              <div>{d.phone ?? t('Chưa có SĐT')}</div>
              <div className="text-slate-500">{d.address ?? ''}</div>
              <div className="text-slate-500">{[d.region, d.farmNote].filter(Boolean).join(' · ')}</div>
              <div className="text-slate-500">{d.groupName}</div>
            </div>
          </div>
          <Tabs
            value={tab}
            onChange={setTab}
            items={[
              { value: 'items', label: t('Khoản nợ & hạn trả') },
              { value: 'ledger', label: t('Sổ công nợ') },
              { value: 'sales', label: t('Lịch sử mua hàng') },
            ]}
          />
          {tab === 'items' ? (
            <>
              {pendingFee > 0 && <Alert kind="warn">{t('Phí chậm trả tạm tính tới hôm nay: {v} (chưa ghi sổ; tự ghi khi thu nợ).', { v: money(pendingFee) })}</Alert>}
              <Table
                rows={items.data ?? []}
                rowKey={(r) => r.id}
                empty={t('Không có khoản nợ đang mở')}
                columns={[
                  { key: 'k', header: t('Loại'), render: (r) => debtKindLabel(r.kind) },
                  { key: 'n', header: t('Chứng từ'), render: (r) => <span className="font-mono text-xs">{r.docNo ?? ''}</span> },
                  { key: 's', header: t('Mùa vụ'), render: (r) => r.seasonName ?? '' },
                  { key: 'o', header: t('Nợ gốc'), align: 'right', render: (r) => money(r.originalMinor) },
                  { key: 'p', header: t('Đã trả'), align: 'right', render: (r) => money(r.paidMinor) },
                  { key: 'r', header: t('Còn nợ'), align: 'right', render: (r) => <b>{money(r.outstandingMinor)}</b> },
                  { key: 'd', header: t('Hạn trả'), render: (r) => dIso(r.dueDate) },
                  {
                    key: 'b',
                    header: t('Tình trạng'),
                    render: (r) => <Badge color={r.bucket === 'not_due' ? 'green' : r.bucket === 'd1_30' ? 'amber' : 'red'}>{r.bucket === 'not_due' ? bucketLabel(r.bucket) : t('Quá hạn {n} ngày', { n: r.overdueDays })}</Badge>,
                  },
                  { key: 'f', header: t('Phí tạm tính'), align: 'right', render: (r) => (r.pendingFeeMinor ? money(r.pendingFeeMinor) : '') },
                ]}
              />
            </>
          ) : tab === 'ledger' ? (
            <Table
              rows={ledger.data ?? []}
              rowKey={(r) => r.id}
              columns={[
                { key: 't', header: t('Thời gian'), render: (r) => dt(r.createdAt) },
                { key: 'k', header: t('Loại'), render: (r) => ledgerLabel(r) },
                { key: 'd', header: t('Chứng từ'), render: (r) => <span className="font-mono text-xs">{r.docNo}</span> },
                { key: 'a', header: t('Phát sinh'), align: 'right', render: (r) => <span className={r.amountMinor > 0 ? 'text-red-600' : 'text-emerald-600'}>{(r.amountMinor > 0 ? '+' : '') + money(r.amountMinor)}</span> },
                { key: 'b', header: t('Dư nợ'), align: 'right', render: (r) => <b>{money(r.balanceMinor)}</b> },
                { key: 'n', header: t('Ghi chú'), render: (r) => <span className="text-xs">{r.note ?? ''}</span> },
                {
                  key: 'p',
                  header: '',
                  render: (r) =>
                    r.sourceType === 'debt_payment' ? (
                      <button className="text-slate-500 hover:text-brand-700" title={t('In phiếu thu')} onClick={() => void printUrl(`/print/debt/${r.sourceId}`)}>
                        <Printer size={14} />
                      </button>
                    ) : null,
                },
              ]}
            />
          ) : (
            <Table
              rows={sales.data ?? []}
              rowKey={(r) => r.id}
              onRow={(r) => setSale(r.id)}
              columns={[
                { key: 'n', header: t('Số phiếu'), render: (r) => <span className="font-mono">{r.invoiceNo}</span> },
                { key: 't', header: t('Thời gian'), render: (r) => dt(r.soldAt) },
                { key: 'v', header: t('Tổng'), align: 'right', render: (r) => money(r.totalMinor) },
                { key: 'd', header: t('Ghi nợ'), align: 'right', render: (r) => (r.debtMinor ? money(r.debtMinor) : '') },
                { key: 's', header: '', render: (r) => (r.status === 'voided' ? <Badge color="red">{t('Đã hủy')}</Badge> : null) },
              ]}
            />
          )}
        </>
      )}
      {paying && d && <DebtPayment customer={d} pendingFee={pendingFee} onClose={() => setPaying(false)} />}
      {produce && d && <ProduceOffset customer={d} onClose={() => setProduce(false)} />}
      {adjust && d && <DebtAdjust customer={d} onClose={() => setAdjust(false)} />}
      {stmt && d && <StatementDialog customer={d} onClose={() => setStmt(false)} />}
      {sale && <SaleDetail id={sale} onClose={() => setSale(null)} />}
    </Modal>
  );
}

function DebtPayment({ customer, pendingFee, onClose }: { customer: any; pendingFee: number; onClose: () => void }) {
  const qc = useQueryClient();
  const [amount, setAmount] = useState<number | null>(customer.debtBalanceMinor);
  const [method, setMethod] = useState<'cash' | 'bank_transfer'>('cash');
  const [note, setNote] = useState('');
  const [print, setPrint] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [key] = useState(newIdemKey());
  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api.post<any>(`/customers/${customer.id}/debt-payments`, { amountMinor: amount, method, note: note || null }, { headers: { 'Idempotency-Key': key } });
      toast(t('Đã thu {amount} · còn nợ {balance}', { amount: money(amount), balance: money(r.balanceMinor) }));
      for (const k of ['customer', 'customer-ledger', 'customer-items', 'customers', 'shift-current']) void qc.invalidateQueries({ queryKey: [k] });
      if (print) void printUrl(`/print/debt/${r.id}`);
      onClose();
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open
      size="sm"
      onClose={onClose}
      title={t('Thu nợ: {name}', { name: customer.name })}
      footer={
        <Button onClick={() => void submit()} loading={busy} disabled={!amount || amount > customer.debtBalanceMinor + pendingFee}>
          {t('Xác nhận thu')}
        </Button>
      }
    >
      <div className="space-y-3">
        <div className="text-sm">
          {t('Đang nợ:')} <b className="text-red-600">{money(customer.debtBalanceMinor)}</b>
          {pendingFee > 0 && <div className="text-amber-700">{t('Cộng phí chậm trả tạm tính {v}, ghi sổ khi xác nhận thu.', { v: money(pendingFee) })}</div>}
        </div>
        <Field label={t('Số tiền thu')}>
          <MoneyInput autoFocus value={amount} onChange={setAmount} className="h-12 text-xl" />
        </Field>
        <Field label={t('Hình thức')}>
          <Select value={method} onChange={(e) => setMethod(e.target.value as any)}>
            <option value="cash">{t('Tiền mặt')}</option>
            <option value="bank_transfer">{t('Chuyển khoản')}</option>
          </Select>
        </Field>
        <Field label={t('Ghi chú')}>
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <Checkbox checked={print} onChange={setPrint} label={t('In phiếu thu')} />
        <div className="text-xs text-slate-500">{t('Cần có ca đang mở. Tiền mặt thu nợ được cộng vào két của ca.')}</div>
        {err && <Alert kind="error">{err}</Alert>}
      </div>
    </Modal>
  );
}

function ProduceOffset({ customer, onClose }: { customer: any; onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ produceName: '', unitName: 'Kg', note: '' });
  const [qtyMilli, setQty] = useState<number | null>(null);
  const [price, setPrice] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [key] = useState(newIdemKey());
  const value = qtyMilli && price ? Math.round((qtyMilli * price) / 1000) : 0;
  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api.post<any>(`/customers/${customer.id}/produce-offsets`, { ...f, note: f.note || null, qtyMilli, unitPriceMinor: price }, { headers: { 'Idempotency-Key': key } });
      toast(t('Đã trừ nợ {amount} bằng nông sản · còn nợ {balance}', { amount: money(r.amountMinor), balance: money(r.balanceMinor) }));
      for (const k of ['customer', 'customer-ledger', 'customer-items', 'customers']) void qc.invalidateQueries({ queryKey: [k] });
      onClose();
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open
      size="sm"
      onClose={onClose}
      title={t('Nông sản trừ nợ: {name}', { name: customer.name })}
      footer={
        <Button onClick={() => void submit()} loading={busy} disabled={!f.produceName.trim() || !qtyMilli || !price || value > customer.debtBalanceMinor}>
          {t('Ghi nhận trừ nợ')}
        </Button>
      }
    >
      <div className="space-y-3">
        <Field label={t('Nông sản')}>
          <Input autoFocus value={f.produceName} placeholder={t('Ví dụ: lúa tươi, bắp hạt')} onChange={(e) => setF({ ...f, produceName: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label={t('Số lượng')}>
            <QtyInput value={qtyMilli} onChange={setQty} />
          </Field>
          <Field label={t('Đơn vị')}>
            <Input value={f.unitName} onChange={(e) => setF({ ...f, unitName: e.target.value })} />
          </Field>
        </div>
        <Field label={t('Đơn giá quy đổi')}>
          <MoneyInput value={price} onChange={setPrice} />
        </Field>
        <div className="text-sm">
          {t('Giá trị trừ nợ:')} <b>{money(value)}</b> / {t('đang nợ')} {money(customer.debtBalanceMinor)}
        </div>
        <Field label={t('Ghi chú')}>
          <Textarea rows={2} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        </Field>
        <div className="text-xs text-slate-500">{t('Chỉ ghi nhận giá trị nông sản để trừ nợ; phần mềm không quản lý kho nông sản và không cộng tiền vào két.')}</div>
        {err && <Alert kind="error">{err}</Alert>}
      </div>
    </Modal>
  );
}

function DebtAdjust({ customer, onClose }: { customer: any; onClose: () => void }) {
  const qc = useQueryClient();
  const [dir, setDir] = useState<'down' | 'up'>('down');
  const [amount, setAmount] = useState<number | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      const r = await api.post<any>(`/customers/${customer.id}/debt-adjustments`, { amountMinor: dir === 'down' ? -(amount ?? 0) : (amount ?? 0), reason });
      toast(t('Đã điều chỉnh · còn nợ {balance}', { balance: money(r.balanceMinor) }));
      for (const k of ['customer', 'customer-ledger', 'customer-items', 'customers']) void qc.invalidateQueries({ queryKey: [k] });
      onClose();
    } catch (e) {
      toast(errMsg(e), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open size="sm" onClose={onClose} title={t('Điều chỉnh công nợ')} footer={<Button loading={busy} disabled={!amount || reason.trim().length < 3} onClick={() => void submit()}>{t('Xác nhận')}</Button>}>
      <div className="space-y-3">
        <Select value={dir} onChange={(e) => setDir(e.target.value as any)}>
          <option value="down">{t('Giảm nợ')}</option>
          <option value="up">{t('Tăng nợ')}</option>
        </Select>
        <Field label={t('Số tiền')}>
          <MoneyInput autoFocus value={amount} onChange={setAmount} />
        </Field>
        <Field label={t('Lý do (bắt buộc)')}>
          <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}

function StatementDialog({ customer, onClose }: { customer: any; onClose: () => void }) {
  const [from, setFrom] = useState(daysAgoIso(90));
  const [to, setTo] = useState(todayIso());
  return (
    <Modal
      open
      size="sm"
      onClose={onClose}
      title={t('In đối chiếu công nợ')}
      footer={
        <Button
          disabled={!from || !to || from > to}
          onClick={() => {
            void printUrl(`/print/statement/${customer.id}?from=${from}&to=${to}`);
            onClose();
          }}
        >
          <Printer size={16} /> {t('In')}
        </Button>
      }
    >
      <div className="grid grid-cols-2 gap-2">
        <Field label={t('Từ ngày')}>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label={t('Đến ngày')}>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
      </div>
    </Modal>
  );
}
