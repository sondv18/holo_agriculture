// SPDX-License-Identifier: GPL-3.0-or-later
// Đại lý cấp 1 / nhà cung cấp: hồ sơ + công nợ phải trả (nhập hàng tăng nợ, trả hàng / trả tiền giảm nợ).
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Wallet } from 'lucide-react';
import { api, errMsg, newIdemKey } from '../lib/api.ts';
import { toast, useApp } from '../lib/store.ts';
import { t } from '../lib/i18n.ts';
import { dt, money } from '../lib/format.ts';
import { Badge, Button, Checkbox, Field, Input, Modal, MoneyInput, PageHeader, Select, Table, Textarea } from '../components/ui.tsx';

const ENTRY_LABEL: Record<string, string> = { opening: 'Nợ đầu kỳ', receipt: 'Nhập hàng', payment: 'Trả tiền', return: 'Trả hàng', adjust: 'Điều chỉnh' };

export default function Suppliers() {
  const qc = useQueryClient();
  const can = useApp((s) => s.can);
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState<any | null>(null);
  const [view, setView] = useState<any | null>(null);
  const list = useQuery({ queryKey: ['suppliers', q], queryFn: () => api.get<any[]>(`/suppliers?q=${encodeURIComponent(q)}`) });
  const save = async () => {
    try {
      const body = { name: edit.name, phone: edit.phone || null, address: edit.address || null, note: edit.note || null, active: edit.active ?? true, openingPayableMinor: edit.id ? undefined : edit.openingPayableMinor || undefined };
      if (edit.id) await api.put(`/suppliers/${edit.id}`, body);
      else await api.post('/suppliers', body);
      toast(t('Đã lưu nhà cung cấp'));
      void qc.invalidateQueries({ queryKey: ['suppliers'] });
      setEdit(null);
    } catch (e) {
      toast(errMsg(e), 'error');
    }
  };
  const total = (list.data ?? []).reduce((s, r) => s + (r.payableMinor ?? 0), 0);
  return (
    <div>
      <PageHeader
        title={t('Đại lý & nhà cung cấp')}
        actions={
          can('inventory.receive') && (
            <Button onClick={() => setEdit({ name: '', active: true })}>
              <Plus size={16} /> {t('Thêm nhà cung cấp')}
            </Button>
          )
        }
      />
      <div data-tour="suppliers-filter" className="mb-3 flex flex-wrap items-center gap-3">
        <Input className="w-72" placeholder={t('Tìm…')} value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="text-sm text-slate-500">{t('Tổng nợ phải trả: {v}', { v: money(total) })}</span>
      </div>
      <div data-tour="suppliers-list">
      <Table
        rows={list.data ?? []}
        rowKey={(r) => r.id}
        onRow={(r) => setView(r)}
        columns={[
          { key: 'c', header: t('Mã'), render: (r) => <span className="font-mono text-xs">{r.code}</span> },
          { key: 'n', header: t('Tên'), primary: true, render: (r) => r.name },
          { key: 'p', header: t('SĐT'), render: (r) => r.phone ?? '' },
          { key: 'a', header: t('Địa chỉ'), render: (r) => r.address ?? '' },
          { key: 'd', header: t('Nợ phải trả'), align: 'right', render: (r) => <span className={r.payableMinor > 0 ? 'font-semibold text-red-600' : ''}>{money(r.payableMinor)}</span> },
          { key: 's', header: '', render: (r) => (!r.active ? <Badge>{t('Ngừng')}</Badge> : null) },
        ]}
      />
      </div>
      {view && <SupplierDebt supplier={view} onClose={() => setView(null)} onEdit={can('inventory.receive') ? () => { setEdit(view); setView(null); } : undefined} />}
      {edit && (
        <Modal open onClose={() => setEdit(null)} title={edit.id ? t('Sửa nhà cung cấp') : t('Thêm nhà cung cấp')} footer={<Button onClick={() => void save()} disabled={!edit.name?.trim()}>{t('Lưu')}</Button>}>
          <div className="space-y-3">
            <Field label={t('Tên *')}>
              <Input autoFocus value={edit.name ?? ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            </Field>
            <Field label={t('Số điện thoại')}>
              <Input value={edit.phone ?? ''} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} />
            </Field>
            <Field label={t('Địa chỉ')}>
              <Input value={edit.address ?? ''} onChange={(e) => setEdit({ ...edit, address: e.target.value })} />
            </Field>
            <Field label={t('Ghi chú')}>
              <Textarea rows={2} value={edit.note ?? ''} onChange={(e) => setEdit({ ...edit, note: e.target.value })} />
            </Field>
            {!edit.id && (
              <Field label={t('Nợ phải trả đầu kỳ')}>
                <MoneyInput value={edit.openingPayableMinor ?? null} onChange={(v) => setEdit({ ...edit, openingPayableMinor: v })} />
              </Field>
            )}
            {edit.id && <Checkbox checked={edit.active} onChange={(v) => setEdit({ ...edit, active: v })} label={t('Đang giao dịch')} />}
          </div>
        </Modal>
      )}
    </div>
  );
}

function SupplierDebt({ supplier, onClose, onEdit }: { supplier: any; onClose: () => void; onEdit?: () => void }) {
  const qc = useQueryClient();
  const can = useApp((s) => s.can);
  const led = useQuery({ queryKey: ['supplier-ledger', supplier.id], queryFn: () => api.get<any>(`/suppliers/${supplier.id}/ledger`) });
  const [pay, setPay] = useState<{ amount: number | null; method: string; note: string; key: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const payable = led.data?.supplier.payableMinor ?? supplier.payableMinor;
  const doPay = async () => {
    if (!pay?.amount) return;
    setBusy(true);
    try {
      const r = await api.post<any>(`/suppliers/${supplier.id}/payments`, { amountMinor: pay.amount, method: pay.method, note: pay.note || null }, { headers: { 'Idempotency-Key': pay.key } });
      toast(t('Đã trả {v}, số phiếu {no}', { v: money(pay.amount), no: r.docNo }));
      setPay(null);
      void qc.invalidateQueries({ queryKey: ['supplier-ledger', supplier.id] });
      void qc.invalidateQueries({ queryKey: ['suppliers'] });
    } catch (e) {
      toast(errMsg(e), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open
      size="lg"
      onClose={onClose}
      title={`${supplier.name} · ${t('Nợ phải trả')}: ${money(payable)}`}
      footer={
        <>
          {onEdit && (
            <Button variant="secondary" onClick={onEdit}>
              {t('Sửa thông tin')}
            </Button>
          )}
          {can('suppliers.debt') && payable > 0 && (
            <Button onClick={() => setPay({ amount: payable, method: 'bank_transfer', note: '', key: newIdemKey() })}>
              <Wallet size={16} /> {t('Trả tiền nhà cung cấp')}
            </Button>
          )}
        </>
      }
    >
      <Table
        rows={[...(led.data?.entries ?? [])].reverse()}
        rowKey={(r: any) => r.id}
        empty={t('Chưa có phát sinh công nợ')}
        columns={[
          { key: 't', header: t('Thời điểm'), render: (r: any) => dt(r.createdAt) },
          { key: 'k', header: t('Loại'), render: (r: any) => t(ENTRY_LABEL[r.type] ?? r.type) },
          { key: 'n', header: t('Chứng từ'), render: (r: any) => <span className="font-mono text-xs">{r.docNo ?? ''}</span> },
          { key: 'a', header: t('Phát sinh'), align: 'right', render: (r: any) => <span className={r.amountMinor < 0 ? 'text-emerald-600' : ''}>{money(r.amountMinor)}</span> },
          { key: 'b', header: t('Còn nợ'), align: 'right', render: (r: any) => money(r.balanceMinor) },
          { key: 'o', header: t('Ghi chú'), render: (r: any) => r.note ?? '' },
        ]}
      />
      {pay && (
        <Modal open size="sm" onClose={() => setPay(null)} title={t('Trả tiền nhà cung cấp')} footer={<Button loading={busy} onClick={() => void doPay()} disabled={!pay.amount}>{t('Xác nhận')}</Button>}>
          <div className="space-y-3">
            <Field label={t('Số tiền')}>
              <MoneyInput autoFocus value={pay.amount} onChange={(v) => setPay({ ...pay, amount: v })} />
            </Field>
            <Field label={t('Hình thức')}>
              <Select value={pay.method} onChange={(e) => setPay({ ...pay, method: e.target.value })}>
                <option value="bank_transfer">{t('Chuyển khoản')}</option>
                <option value="cash">{t('Tiền mặt')}</option>
              </Select>
            </Field>
            <Field label={t('Ghi chú')}>
              <Input value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} />
            </Field>
          </div>
        </Modal>
      )}
    </Modal>
  );
}
