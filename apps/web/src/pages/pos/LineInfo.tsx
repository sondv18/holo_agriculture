// SPDX-License-Identifier: GPL-3.0-or-later
// Thông tin dòng hàng (nhóm độc thuốc BVTV, lô xuất theo FEFO) và hộp mùa vụ / hạn trả nợ của đơn.
import { useQuery } from '@tanstack/react-query';
import { Sprout } from 'lucide-react';
import type { DraftDto, DraftItemDto } from '@agriculture/shared';
import { api } from '../../lib/api.ts';
import { dIso, qty, todayIso } from '../../lib/format.ts';
import { t } from '../../lib/i18n.ts';
import { Badge, Input, Select } from '../../components/ui.tsx';

/** Nhãn nhóm độc (thuốc BVTV) và lô dự kiến xuất cho một dòng hàng. */
export function LineLotInfo({ item }: { item: DraftItemDto }) {
  return (
    <>
      {item.productKind === 'pesticide' && item.toxicityGroup ? <Badge color="red">{t('Nhóm độc {g}', { g: item.toxicityGroup })}</Badge> : null}
      {item.lotPreview.map((l) => (
        <span key={l.lotNo} className={l.nearExpiry ? 'font-semibold text-amber-700' : ''} title={t('Lô xuất theo FEFO (hết hạn trước xuất trước)')}>
          {t('Lô {lot} · HSD {d}', { lot: l.lotNo, d: dIso(l.expiryDate) })} ({qty(l.qtyMilli)})
        </span>
      ))}
    </>
  );
}

/** Tồn còn bán được (hàng theo lô: chỉ lô còn hạn, đang lưu hành). */
export const lineAvailable = (it: DraftItemDto) => (it.trackLots ? it.sellableQtyMilli : it.qtyOnHandMilli);

interface SeasonLite {
  id: string;
  name: string;
  dueDate: string | null;
  active: boolean;
}

/** Mùa vụ gắn với đơn (mặc định vụ đang diễn ra) và hạn trả nợ nếu bán chịu. */
export function SeasonBox({ draft, disabled, onChange }: { draft: DraftDto; disabled?: boolean; onChange: (patch: { seasonId?: string | null; debtDueDate?: string | null }) => void }) {
  const q = useQuery({ queryKey: ['seasons', 'pos'], queryFn: () => api.get<{ items: SeasonLite[]; current: SeasonLite | null }>('/seasons?active=1'), staleTime: 60_000 });
  const current = q.data?.current ?? null;
  const effective = draft.season ?? current;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
      <div className="mb-2 flex items-center gap-1 font-semibold">
        <Sprout size={14} /> {t('Mùa vụ & hạn trả nợ')}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Select aria-label={t('Mùa vụ')} disabled={disabled} value={draft.season?.id ?? ''} onChange={(e) => onChange({ seasonId: e.target.value || null })}>
          <option value="">{current ? t('Theo ngày bán ({name})', { name: current.name }) : t('Không gắn mùa vụ')}</option>
          {(q.data?.items ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <Input
          type="date"
          aria-label={t('Hạn trả nợ')}
          disabled={disabled}
          min={todayIso()}
          value={draft.debtDueDate ?? ''}
          onChange={(e) => onChange({ debtDueDate: e.target.value || null })}
        />
      </div>
      <div className="mt-1 text-xs text-slate-500">
        {draft.debtDueDate
          ? t('Nếu bán chịu: hạn trả {d}', { d: dIso(draft.debtDueDate) })
          : effective?.dueDate
            ? t('Nếu bán chịu: hạn trả cuối vụ {d}', { d: dIso(effective.dueDate) })
            : t('Nếu bán chịu: hạn trả theo số ngày nợ mặc định')}
      </div>
    </div>
  );
}
