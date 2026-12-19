// SPDX-License-Identifier: GPL-3.0-or-later
// Mùa vụ (BR-21): đơn bán chịu gắn vụ theo ngày bán; hạn trả nợ mặc định là hạn cuối vụ.
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { api, errMsg } from '../lib/api.ts';
import { toast, useApp } from '../lib/store.ts';
import { t } from '../lib/i18n.ts';
import { dIso, todayIso } from '../lib/format.ts';
import { Alert, Badge, Button, Checkbox, Field, Input, Modal, PageHeader, Table, Textarea } from '../components/ui.tsx';

export default function Seasons() {
  const qc = useQueryClient();
  const can = useApp((s) => s.can);
  const [edit, setEdit] = useState<any | null>(null);
  const list = useQuery({ queryKey: ['seasons'], queryFn: () => api.get<{ items: any[]; current: any | null }>('/seasons') });
  const save = async () => {
    try {
      const body = { name: edit.name, startDate: edit.startDate, endDate: edit.endDate, dueDate: edit.dueDate || null, note: edit.note || null, active: edit.active ?? true };
      if (edit.id) await api.put(`/seasons/${edit.id}`, body);
      else await api.post('/seasons', body);
      toast(t('Đã lưu mùa vụ'));
      void qc.invalidateQueries({ queryKey: ['seasons'] });
      setEdit(null);
    } catch (e) {
      toast(errMsg(e), 'error');
    }
  };
  const cur = list.data?.current;
  const today = todayIso();
  return (
    <div>
      <PageHeader
        title={t('Mùa vụ')}
        actions={
          can('seasons.manage') && (
            <Button data-tour="seasons-add" onClick={() => setEdit({ name: '', startDate: today, endDate: today, dueDate: '', active: true })}>
              <Plus size={16} /> {t('Thêm mùa vụ')}
            </Button>
          )
        }
      />
      <div data-tour="seasons-current" className="mb-3">
        <Alert kind="info">
          {cur
            ? t('Vụ hiện tại: {name}, hạn trả nợ {due}. Đơn bán chịu tự gắn vụ theo ngày bán; có thể đổi vụ hoặc hạn trả ngay trên màn bán hàng.', { name: cur.name, due: dIso(cur.dueDate) })
            : t('Chưa có vụ nào bao trùm hôm nay. Đơn bán chịu sẽ lấy hạn trả mặc định theo số ngày trong Cài đặt.')}
        </Alert>
      </div>
      <div data-tour="seasons-list">
      <Table
        rows={list.data?.items ?? []}
        rowKey={(r) => r.id}
        onRow={can('seasons.manage') ? (r) => setEdit({ ...r, dueDate: r.dueDate ?? '' }) : undefined}
        columns={[
          { key: 'c', header: t('Mã'), render: (r) => <span className="font-mono text-xs">{r.code}</span> },
          { key: 'n', header: t('Tên vụ'), primary: true, render: (r) => r.name },
          { key: 's', header: t('Bắt đầu'), render: (r) => dIso(r.startDate) },
          { key: 'e', header: t('Kết thúc'), render: (r) => dIso(r.endDate) },
          { key: 'd', header: t('Hạn trả nợ'), render: (r) => dIso(r.dueDate) },
          {
            key: 'st',
            header: '',
            render: (r) =>
              !r.active ? <Badge>{t('Ngừng')}</Badge> : cur?.id === r.id ? <Badge color="green">{t('Đang diễn ra')}</Badge> : r.endDate < today ? <Badge>{t('Đã qua')}</Badge> : null,
          },
        ]}
      />
      </div>
      {edit && (
        <Modal
          open
          onClose={() => setEdit(null)}
          title={edit.id ? t('Sửa mùa vụ') : t('Thêm mùa vụ')}
          footer={
            <>
              <Button variant="outline" onClick={() => setEdit(null)}>
                {t('Hủy')}
              </Button>
              <Button onClick={() => void save()}>{t('Lưu')}</Button>
            </>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('Tên vụ')} className="sm:col-span-2">
              <Input autoFocus value={edit.name} placeholder={t('VD: Đông Xuân 2026-2027')} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            </Field>
            <Field label={t('Ngày bắt đầu')}>
              <Input type="date" value={edit.startDate} onChange={(e) => setEdit({ ...edit, startDate: e.target.value })} />
            </Field>
            <Field label={t('Ngày kết thúc')}>
              <Input type="date" value={edit.endDate} onChange={(e) => setEdit({ ...edit, endDate: e.target.value })} />
            </Field>
            <Field label={t('Hạn trả nợ cuối vụ')} hint={t('Thường sau thu hoạch. Bỏ trống thì dùng số ngày nợ mặc định.')} className="sm:col-span-2">
              <Input type="date" value={edit.dueDate} onChange={(e) => setEdit({ ...edit, dueDate: e.target.value })} />
            </Field>
            <Field label={t('Ghi chú')} className="sm:col-span-2">
              <Textarea rows={2} value={edit.note ?? ''} onChange={(e) => setEdit({ ...edit, note: e.target.value })} />
            </Field>
            <Checkbox checked={edit.active ?? true} onChange={(v) => setEdit({ ...edit, active: v })} label={t('Đang dùng')} />
          </div>
        </Modal>
      )}
    </div>
  );
}
