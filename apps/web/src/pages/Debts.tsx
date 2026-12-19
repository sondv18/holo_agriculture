// SPDX-License-Identifier: GPL-3.0-or-later
// Nợ đến hạn & quá hạn (BR-29): tuổi nợ theo hạn trả, lọc mùa vụ / vùng, xuất Excel.
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { FileSpreadsheet } from 'lucide-react';
import { api, download, errMsg } from '../lib/api.ts';
import { toast } from '../lib/store.ts';
import { t } from '../lib/i18n.ts';
import { bucketLabel, debtKindLabel, dIso, money } from '../lib/format.ts';
import { Badge, Button, Checkbox, PageHeader, Select, Stat, Table } from '../components/ui.tsx';

const BUCKETS = ['not_due', 'd1_30', 'd31_90', 'over_90'] as const;

export default function Debts() {
  const nav = useNavigate();
  const [seasonId, setSeasonId] = useState('');
  const [region, setRegion] = useState('');
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const seasons = useQuery({ queryKey: ['seasons'], queryFn: () => api.get<{ items: any[] }>('/seasons') });
  const regions = useQuery({ queryKey: ['regions'], queryFn: () => api.get<string[]>('/regions') });
  const qs = `seasonId=${encodeURIComponent(seasonId)}&region=${encodeURIComponent(region)}&onlyOverdue=${onlyOverdue ? 1 : 0}`;
  const data = useQuery({ queryKey: ['debts-overdue', qs], queryFn: () => api.get<any>(`/debts/overdue?${qs}`) });
  const d = data.data;
  const exp = () => download(`/debts/overdue?${qs}&format=xlsx`, 'no-qua-han.xlsx').catch((e) => toast(errMsg(e), 'error'));
  return (
    <div>
      <PageHeader
        title={t('Nợ đến hạn & quá hạn')}
        actions={
          <Button data-tour="debts-export" variant="outline" onClick={() => void exp()}>
            <FileSpreadsheet size={16} /> Excel
          </Button>
        }
      />
      <div data-tour="debts-filter" className="mb-4 flex flex-wrap items-center gap-3">
        <div className="w-56">
        <Select value={seasonId} onChange={(e) => setSeasonId(e.target.value)}>
          <option value="">{t('Mọi mùa vụ')}</option>
          {(seasons.data?.items ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        </div>
        <div className="w-48">
        <Select value={region} onChange={(e) => setRegion(e.target.value)}>
          <option value="">{t('Mọi vùng')}</option>
          {(regions.data ?? []).map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </Select>
        </div>
        <Checkbox checked={onlyOverdue} onChange={setOnlyOverdue} label={t('Chỉ khoản đã quá hạn')} />
      </div>
      {d && (
        <div data-tour="debts-buckets" className="mb-4 grid grid-cols-2 gap-2 lg:grid-cols-5 lg:gap-4">
          {BUCKETS.map((b) => (
            <Stat key={b} label={bucketLabel(b)} value={money(d.totals[b])} tone={b !== 'not_due' && d.totals[b] > 0 ? 'red' : undefined} />
          ))}
          <Stat label={t('Phí chậm trả tạm tính')} value={money(d.pendingFeeMinor)} sub={t('Chưa ghi sổ')} />
        </div>
      )}
      <Table
        rows={d?.items ?? []}
        rowKey={(r: any) => r.id}
        onRow={(r: any) => nav(`/customers?open=${r.customerId}`)}
        empty={t('Không có khoản nợ nào')}
        columns={[
          { key: 'c', header: t('Khách hàng'), primary: true, render: (r: any) => `${r.customerName} (${r.customerCode})` },
          { key: 'p', header: t('SĐT'), render: (r: any) => r.customerPhone ?? '' },
          { key: 'r', header: t('Vùng'), render: (r: any) => r.region ?? '' },
          { key: 'k', header: t('Khoản nợ'), render: (r: any) => `${debtKindLabel(r.kind)} ${r.docNo ?? ''}` },
          { key: 's', header: t('Mùa vụ'), render: (r: any) => r.seasonName ?? '' },
          { key: 'd', header: t('Hạn trả'), render: (r: any) => dIso(r.dueDate) },
          { key: 'o', header: t('Còn nợ'), align: 'right', render: (r: any) => money(r.outstandingMinor) },
          { key: 'f', header: t('Phí tạm tính'), align: 'right', render: (r: any) => (r.pendingFeeMinor ? money(r.pendingFeeMinor) : '') },
          {
            key: 'b',
            header: t('Tình trạng'),
            render: (r: any) => (r.bucket === 'not_due' ? <Badge>{bucketLabel(r.bucket)}</Badge> : <Badge color={r.bucket === 'd1_30' ? 'amber' : 'red'}>{t('Quá hạn {n} ngày', { n: r.overdueDays })}</Badge>),
          },
        ]}
      />
    </div>
  );
}
