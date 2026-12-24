// SPDX-License-Identifier: GPL-3.0-or-later
// Lô & hạn dùng: tồn theo lô, cận hạn/hết hạn, cách ly/thu hồi, truy vết lô.
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { Download, Search } from 'lucide-react';
import { api, download, errMsg } from '../lib/api.ts';
import { dIso, dt, money, qty } from '../lib/format.ts';
import { toast, useApp } from '../lib/store.ts';
import { t, viDates } from '../lib/i18n.ts';
import { Alert, Badge, Button, Field, Input, Modal, PageHeader, Select, Stat, Table, Tabs, Textarea } from '../components/ui.tsx';

type Filter = 'attention' | 'near' | 'expired' | 'all';
type LotStatus = 'active' | 'quarantine' | 'recalled';

export const LOT_STATUS: Record<LotStatus, [string, 'green' | 'amber' | 'red']> = {
  active: ['Lưu hành', 'green'],
  quarantine: ['Cách ly', 'amber'],
  recalled: ['Thu hồi', 'red'],
};

export function ExpiryBadge({ state, daysLeft }: { state: string; daysLeft: number }) {
  if (state === 'expired') return <Badge color="red">{t('Hết hạn {n} ngày', { n: -daysLeft })}</Badge>;
  if (state === 'near') return <Badge color="amber">{t('Còn {n} ngày', { n: daysLeft })}</Badge>;
  return <span className="text-xs text-slate-500">{t('Còn {n} ngày', { n: daysLeft })}</span>;
}

export default function Lots() {
  const [filter, setFilter] = useState<Filter>('attention');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const qs = `${filter === 'all' ? '' : `expiry=${filter}`}&q=${encodeURIComponent(q)}&status=${status}`;
  const list = useQuery({ queryKey: ['lots', qs], queryFn: () => api.get<any>(`/lots?${qs}`) });
  const sum = useQuery({ queryKey: ['lots-summary'], queryFn: () => api.get<any>('/lots/summary') });
  return (
    <div>
      <PageHeader
        title={t('Lô & hạn dùng')}
        actions={
          <Button data-tour="lots-export" variant="outline" onClick={() => void download(`/lots?${qs}&format=xlsx`, 'ton-theo-lo.xlsx')}>
            <Download size={16} /> {t('Xuất Excel')}
          </Button>
        }
      />
      <div data-tour="lots-stats" className="mb-3 grid gap-3 sm:grid-cols-3">
        <Stat label={t('Lô hết hạn còn tồn')} value={sum.data?.expiredLots ?? '—'} tone={sum.data?.expiredLots ? 'red' : undefined} sub={t('Không bán được, cần trả NCC hoặc hủy')} />
        <Stat label={t('Lô cận hạn')} value={sum.data?.nearExpiryLots ?? '—'} sub={t('Hết hạn trong {n} ngày tới', { n: sum.data?.nearExpiryDays ?? 90 })} />
        <Stat label={t('Lô cách ly / thu hồi')} value={sum.data?.blockedLots ?? '—'} sub={t('Đang chặn bán')} />
      </div>
      <div data-tour="lots-filter" className="mb-3 flex flex-wrap items-center gap-2">
        <Tabs
          value={filter}
          onChange={setFilter}
          items={[
            { value: 'attention', label: t('Cần chú ý') },
            { value: 'near', label: t('Cận hạn') },
            { value: 'expired', label: t('Hết hạn') },
            { value: 'all', label: t('Tất cả lô còn tồn') },
          ]}
        />
        <div className="relative">
          <Search size={16} className="absolute left-2.5 top-2.5 text-slate-400" />
          <Input className="w-64 pl-8" placeholder={t('Tên hàng, hoạt chất, số lô…')} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select className="w-40" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">{t('Mọi trạng thái')}</option>
          {(Object.keys(LOT_STATUS) as LotStatus[]).map((k) => (
            <option key={k} value={k}>
              {t(LOT_STATUS[k][0])}
            </option>
          ))}
        </Select>
      </div>
      <div data-tour="lots-list">
      <Table
        rows={list.data?.items ?? []}
        rowKey={(r: any) => r.id}
        onRow={(r: any) => setOpen(r.id)}
        empty={t('Không có lô nào')}
        columns={[
          {
            key: 'n',
            primary: true,
            header: t('Mặt hàng'),
            render: (r: any) => (
              <div>
                <div className="font-medium">{r.name}</div>
                <div className="text-xs text-slate-500">{[r.sku, r.activeIngredient, r.spec].filter(Boolean).join(' · ')}</div>
              </div>
            ),
          },
          { key: 'l', header: t('Số lô'), render: (r: any) => <span className="font-mono">{r.lotNo}</span> },
          { key: 'e', header: t('Hạn dùng'), render: (r: any) => dIso(r.expiryDate) },
          { key: 'd', header: t('Tình trạng'), render: (r: any) => <ExpiryBadge state={r.expiryState} daysLeft={r.daysLeft} /> },
          { key: 's', header: t('Trạng thái lô'), render: (r: any) => <Badge color={LOT_STATUS[r.status as LotStatus][1]}>{t(LOT_STATUS[r.status as LotStatus][0])}</Badge> },
          { key: 'q', header: t('Tồn'), align: 'right', render: (r: any) => `${qty(r.qtyMilli)} ${r.unitName}` },
          { key: 'v', header: t('Giá trị'), align: 'right', render: (r: any) => money(r.valueMinor) },
        ]}
      />
      </div>
      {list.data && (
        <div className="mt-2 text-right text-sm text-slate-600">
          {t('Tổng giá trị')}: <b>{money(list.data.totalValueMinor)}</b>
        </div>
      )}
      {open && <LotDetail id={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function LotDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const can = useApp((s) => s.can);
  const trace = useQuery({ queryKey: ['lot-trace', id], queryFn: () => api.get<any>(`/lots/${id}/trace`), enabled: can('reports.view') });
  const lotQ = useQuery({ queryKey: ['lot', id], queryFn: () => api.get<any>(`/lots/${id}`) });
  const lot = trace.data?.lot ?? lotQ.data;
  const [to, setTo] = useState<LotStatus | null>(null);
  const [reason, setReason] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const change = async () => {
    if (!to) return;
    setErr(null);
    setBusy(true);
    try {
      await api.post(`/lots/${id}/status`, { status: to, reason });
      toast(t('Đã cập nhật trạng thái lô'));
      setTo(null);
      setReason('');
      void qc.invalidateQueries({ queryKey: ['lots'] });
      void qc.invalidateQueries({ queryKey: ['lots-summary'] });
      void qc.invalidateQueries({ queryKey: ['lot-trace', id] });
      void qc.invalidateQueries({ queryKey: ['lot', id] });
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  if (!lot) return null;
  return (
    <Modal open size="xl" onClose={onClose} title={t('Lô {lot} · {name}', { lot: lot.lotNo, name: lot.name })}>
      <div className="space-y-4 text-sm">
        <div className="grid gap-2 sm:grid-cols-4">
          <Info label={t('Hạn dùng')} value={<>{dIso(lot.expiryDate)} <ExpiryBadge state={lot.expiryState} daysLeft={lot.daysLeft} /></>} />
          <Info label={t('Ngày sản xuất')} value={viDates(lot.mfgDate ?? '—')} />
          <Info label={t('Tồn')} value={`${qty(lot.qtyMilli)} ${lot.unitName}`} />
          <Info label={t('Trạng thái lô')} value={<Badge color={LOT_STATUS[lot.status as LotStatus][1]}>{t(LOT_STATUS[lot.status as LotStatus][0])}</Badge>} />
        </div>
        {lot.statusReason && <Alert kind="warn">{t('Lý do')}: {lot.statusReason}</Alert>}

        {can('inventory.read') && (
          <div className="flex flex-wrap gap-2">
            {lot.status === 'active' && (
              <Button size="sm" variant="outline" onClick={() => setTo('quarantine')}>
                {t('Cách ly lô')}
              </Button>
            )}
            {lot.status === 'quarantine' && (
              <Button size="sm" variant="outline" onClick={() => setTo('active')}>
                {t('Đưa lại lưu hành')}
              </Button>
            )}
            {lot.status !== 'recalled' && (
              <Button size="sm" variant="outline" onClick={() => setTo('recalled')}>
                {t('Thu hồi lô')}
              </Button>
            )}
            {lot.qtyMilli > 0 && (
              <>
                <Button size="sm" variant="outline" onClick={() => nav(`/lot-docs?type=supplier_return&lot=${lot.id}`)}>
                  {t('Trả nhà cung cấp')}
                </Button>
                <Button size="sm" variant="outline" onClick={() => nav(`/lot-docs?type=disposal&lot=${lot.id}`)}>
                  {t('Hủy hàng')}
                </Button>
              </>
            )}
          </div>
        )}
        {to && (
          <div className="space-y-2 rounded-md border border-slate-200 p-3">
            <div className="font-semibold">{to === 'quarantine' ? t('Cách ly lô') : to === 'recalled' ? t('Thu hồi lô') : t('Đưa lại lưu hành')}</div>
            {to === 'recalled' && <Alert kind="warn">{t('Lô đã thu hồi không thể đưa lại lưu hành. Tồn của lô chỉ còn trả nhà cung cấp hoặc hủy.')}</Alert>}
            <Field label={t('Lý do (số công văn, mô tả)')}>
              <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setTo(null)}>
                {t('Hủy')}
              </Button>
              <Button loading={busy} disabled={reason.trim().length < 3} onClick={() => void change()}>
                {t('Xác nhận')}
              </Button>
            </div>
          </div>
        )}
        {err && <Alert kind="error">{err}</Alert>}

        {trace.data && (
          <div className="space-y-3">
            <h3 className="font-semibold">{t('Truy vết lô')}</h3>
            <Section title={t('Nhập kho')}>
              {trace.data.receipts.map((r: any) => (
                <div key={r.receiptId}>
                  {r.receiptNo} · {dt(r.at)} · {r.supplierName ?? '—'} {r.supplierInvoiceNo ? `(${r.supplierInvoiceNo})` : ''} · <b>{qty(r.qtyMilli)}</b>
                </div>
              ))}
            </Section>
            <Section title={t('Đã bán ({n})', { n: qty(trace.data.soldMilli) })}>
              {trace.data.sales.map((s: any) => (
                <div key={s.saleId} className={s.status === 'voided' ? 'text-slate-400 line-through' : ''}>
                  {s.invoiceNo} · {dt(s.soldAt)} · {s.customerName ?? t('Khách lẻ')} {s.phone ? `· ${s.phone}` : ''} · <b>{qty(s.qtyMilli)}</b>
                </div>
              ))}
            </Section>
            <Section title={t('Trả nhà cung cấp / hủy')}>
              {trace.data.docs.map((d: any) => (
                <div key={d.docId}>
                  {d.docNo} · {dt(d.at)} · {d.type === 'disposal' ? t('Hủy hàng') : t('Trả nhà cung cấp')} · {d.reason} · <b>{qty(d.qtyMilli)}</b>
                </div>
              ))}
            </Section>
            {lot.events?.length > 0 && (
              <Section title={t('Lịch sử trạng thái')}>
                {lot.events.map((e: any, i: number) => (
                  <div key={i}>
                    {dt(e.at)} · {t(LOT_STATUS[e.from as LotStatus][0])} → {t(LOT_STATUS[e.to as LotStatus][0])} · {e.reason} · {e.actorName}
                    {e.approverName ? ` (${t('duyệt')}: ${e.approverName})` : ''}
                  </div>
                ))}
              </Section>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

function Info({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-md bg-slate-50 p-2">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const arr = Array.isArray(children) ? children : [children];
  return (
    <div>
      <div className="mb-1 text-xs font-semibold uppercase text-slate-500">{title}</div>
      <div className="space-y-0.5 rounded-md border border-slate-200 p-2 text-xs">{arr.length ? children : <span className="text-slate-400">{t('Không có')}</span>}</div>
    </div>
  );
}
