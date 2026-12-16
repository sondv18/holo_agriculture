// SPDX-License-Identifier: GPL-3.0-or-later
// In A4: biên bản đối chiếu công nợ nông hộ trong một khoảng ngày (BR-28).
import { useEffect } from 'react';
import { useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api.ts';
import { debtKindLabel, dIso, dt, money } from '../lib/format.ts';
import { autoPrint } from '../lib/print.ts';
import { t } from '../lib/i18n.ts';
import { useStoreSettings } from './PrintShell.tsx';

const TYPE: Record<string, string> = { sale_debt: 'Bán chịu', debt_payment: 'Thu nợ', void_reversal: 'Hủy đơn', opening: 'Nợ đầu kỳ', adjust: 'Điều chỉnh' };

export default function PrintStatement() {
  const { id } = useParams();
  const sp = new URLSearchParams(location.search);
  const from = sp.get('from') ?? '';
  const to = sp.get('to') ?? '';
  const q = useQuery({ queryKey: ['print-statement', id, from, to], queryFn: () => api.get<any>(`/customers/${id}/statement?from=${from}&to=${to}`) });
  const s = useStoreSettings();
  const d = q.data;
  const ready = !!d && !!s.data;
  useEffect(() => {
    if (ready) autoPrint();
  }, [ready]);
  if (q.error) return <div style={{ padding: 24 }}>{String((q.error as Error).message)}</div>;
  if (!ready) return null;
  const label = (e: any) => (e.sourceType === 'produce_offset' ? t('Nông sản trừ nợ') : e.sourceType === 'late_fee' ? t('Phí chậm trả') : t(TYPE[e.type] ?? e.type));
  return (
    <div className="a4">
      <style>{`
        @page { size: A4; margin: 15mm; }
        html, body, #root { height: auto; background: #fff; }
        .a4 { font-family: 'Times New Roman', serif; font-size: 13px; color: #000; line-height: 1.45; }
        .a4 table { width: 100%; border-collapse: collapse; margin: 8px 0; }
        .a4 th, .a4 td { border: 1px solid #000; padding: 3px 5px; vertical-align: top; }
        .a4 th { font-weight: bold; text-align: center; }
        .a4 .r { text-align: right; white-space: nowrap; }
        .a4 .c { text-align: center; }
        .a4 h1 { font-size: 18px; font-weight: bold; text-align: center; margin: 12px 0 2px; }
        .a4 h2 { font-size: 14px; font-weight: bold; margin: 12px 0 2px; }
        @media screen { body { background: #e2e8f0; } .a4 { background: #fff; width: 180mm; margin: 16px auto; padding: 15mm; box-shadow: 0 1px 4px rgba(0,0,0,.2); } }
      `}</style>
      <div>
        <b>{s.data.name}</b>
        {s.data.address && <div>{s.data.address}</div>}
        {s.data.phone && <div>{t('ĐT: {phone}', { phone: s.data.phone })}</div>}
      </div>
      <h1>{t('BIÊN BẢN ĐỐI CHIẾU CÔNG NỢ')}</h1>
      <div className="c">{t('Từ ngày {from} đến ngày {to}', { from: dIso(d.from), to: dIso(d.to) })}</div>
      <p>
        {t('Khách hàng: {name}', { name: `${d.customer.name} (${d.customer.code})` })}
        {d.customer.phone ? ` · ${t('ĐT: {phone}', { phone: d.customer.phone })}` : ''}
        <br />
        {[d.customer.address, d.customer.region].filter(Boolean).join(', ')}
      </p>
      <table>
        <tbody>
          <tr>
            <td>{t('Nợ đầu kỳ')}</td>
            <td className="r">{money(d.openingMinor)}</td>
            <td>{t('Phát sinh tăng')}</td>
            <td className="r">{money(d.increaseMinor)}</td>
          </tr>
          <tr>
            <td>{t('Phát sinh giảm')}</td>
            <td className="r">{money(d.decreaseMinor)}</td>
            <td>
              <b>{t('Nợ cuối kỳ')}</b>
            </td>
            <td className="r">
              <b>{money(d.closingMinor)}</b>
            </td>
          </tr>
        </tbody>
      </table>
      <h2>{t('Chi tiết phát sinh')}</h2>
      <table>
        <thead>
          <tr>
            <th>{t('Ngày')}</th>
            <th>{t('Chứng từ')}</th>
            <th>{t('Nội dung')}</th>
            <th>{t('Mùa vụ')}</th>
            <th>{t('Tăng')}</th>
            <th>{t('Giảm')}</th>
            <th>{t('Dư nợ')}</th>
          </tr>
        </thead>
        <tbody>
          {d.entries.length === 0 && (
            <tr>
              <td colSpan={7} className="c">
                {t('Không có phát sinh trong kỳ')}
              </td>
            </tr>
          )}
          {d.entries.map((e: any) => (
            <tr key={e.id}>
              <td>{dt(e.createdAt)}</td>
              <td>{e.docNo ?? ''}</td>
              <td>
                {e.note && e.sourceType !== 'sale' ? (e.note.startsWith(label(e)) ? e.note : `${label(e)} · ${e.note}`) : label(e)}
              </td>
              <td>{e.seasonName ?? ''}</td>
              <td className="r">{e.amountMinor > 0 ? money(e.amountMinor) : ''}</td>
              <td className="r">{e.amountMinor < 0 ? money(-e.amountMinor) : ''}</td>
              <td className="r">{money(e.balanceMinor)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>{t('Các khoản nợ còn lại tại ngày in')}</h2>
      <table>
        <thead>
          <tr>
            <th>{t('Khoản nợ')}</th>
            <th>{t('Mùa vụ')}</th>
            <th>{t('Hạn trả')}</th>
            <th>{t('Còn nợ')}</th>
            <th>{t('Quá hạn (ngày)')}</th>
          </tr>
        </thead>
        <tbody>
          {d.openItems.map((i: any) => (
            <tr key={i.id}>
              <td>
                {debtKindLabel(i.kind)} {i.docNo ?? ''}
              </td>
              <td>{i.seasonName ?? ''}</td>
              <td className="c">{dIso(i.dueDate)}</td>
              <td className="r">{money(i.outstandingMinor)}</td>
              <td className="c">{i.overdueDays || ''}</td>
            </tr>
          ))}
          <tr>
            <td colSpan={3} className="r">
              <b>{t('Tổng còn nợ')}</b>
            </td>
            <td className="r">
              <b>{money(d.currentBalanceMinor)}</b>
            </td>
            <td />
          </tr>
        </tbody>
      </table>
      {d.pendingFeeMinor > 0 && <p>{t('Phí chậm trả tạm tính tới ngày in (chưa ghi sổ): {v}', { v: money(d.pendingFeeMinor) })}</p>}
      <p>{t('Đề nghị quý khách kiểm tra, xác nhận số liệu trên. Nếu có chênh lệch xin báo lại cửa hàng để đối chiếu.')}</p>
      <div style={{ display: 'flex', justifyContent: 'space-around', marginTop: 24, textAlign: 'center' }}>
        <div>
          <b>{t('Khách hàng xác nhận')}</b>
          <br />
          <i>{t('(Ký, ghi rõ họ tên)')}</i>
        </div>
        <div>
          <b>{t('Đại diện cửa hàng')}</b>
          <br />
          <i>{t('(Ký, ghi rõ họ tên)')}</i>
        </div>
      </div>
    </div>
  );
}
