'use client';

import { useMemo, useState, useEffect, type CSSProperties } from 'react';
import styles from './stats.module.css';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { type MaintenanceRecord } from '@/app/lib/mock-data';
import { useEffectiveRooms } from '@/app/context/useEffectiveRooms';
import { useRooms } from '@/app/context/RoomsContext';
import RoomListModal, { type RoomModalType } from '@/app/components/RoomListModal';
import { fetchAllMaintenanceRecords, fetchAllRentPayments, fetchCommonSpaces, type DbRentPayment, type DbCommonSpace } from '@/app/lib/supabase-data';

// ──────────── 헬퍼 ────────────

function fmtWon(n: number) {
  if (n >= 100_000_000) return `${(n / 100_000_000).toFixed(1)}억`;
  if (n >= 10_000) return `${Math.round(n / 10_000)}만`;
  return n.toLocaleString();
}
function fmtWonFull(n: number) {
  return `₩${n.toLocaleString('ko-KR')}`;
}

// ──────────── 타입 ────────────

type MonthData = {
  label: string;
  year: number;
  month: number;
  value: number;
  color: string;
  isCurrent: boolean;
  // 방별 납부 내역
  rows: { id: string; resident: string; roomType: string; rent: number; status: '납부 완료' | '납부 예정' | '미납' }[];
};

// ──────────── 컴포넌트: MonthDetailModal ────────────

const STATUS_STYLE: Record<string, { badge: string; dot: string }> = {
  '납부 완료': { badge: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30', dot: '#22c55e' },
  '납부 예정': { badge: 'bg-amber-500/20 text-amber-400 border-amber-500/30',       dot: '#f59e0b' },
  '미납':      { badge: 'bg-rose-500/20 text-rose-400 border-rose-500/30',           dot: '#f43f5e' },
};

type StatusFilter = '전체' | '납부 완료' | '납부 예정' | '미납';

function MonthDetailModal({ months, initialIdx, onClose }: { months: MonthData[]; initialIdx: number; onClose: () => void }) {
  const [idx, setIdx] = useState(initialIdx);
  const [filter, setFilter] = useState<StatusFilter>('전체');
  const m = months[idx];

  const paidCount    = m.rows.filter(r => r.status === '납부 완료').length;
  const upcomingCount = m.rows.filter(r => r.status === '납부 예정').length;
  const overdueCount  = m.rows.filter(r => r.status === '미납').length;

  const filtered = filter === '전체' ? m.rows : m.rows.filter(r => r.status === filter);

  const FILTERS: { label: StatusFilter; count: number; style: string; activeStyle: string }[] = [
    { label: '전체',    count: m.rows.length, style: 'border-[#2A2A2A] text-gray-500', activeStyle: 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30' },
    { label: '납부 완료', count: paidCount,    style: 'border-[#2A2A2A] text-gray-500', activeStyle: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
    { label: '납부 예정', count: upcomingCount, style: 'border-[#2A2A2A] text-gray-500', activeStyle: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
    { label: '미납',    count: overdueCount,  style: 'border-[#2A2A2A] text-gray-500', activeStyle: 'bg-rose-500/20 text-rose-400 border-rose-500/30' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-2 sm:p-4" onClick={onClose}>
      <div
        role="dialog" aria-modal="true" aria-labelledby="month-detail-title"
        className="relative flex w-full max-w-2xl flex-col rounded-2xl border border-[#2A2A2A] bg-[#111] shadow-2xl max-h-[calc(100dvh-1rem)] overflow-hidden sm:max-h-[90dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#2A2A2A] px-3 py-1.5 sm:px-6">
          <h2 id="month-detail-title" className="font-semibold text-white">월별 납부 상세</h2>
          <button aria-label="월별 납부 상세 닫기" onClick={onClose} className="grid size-11 place-items-center rounded-lg text-gray-400 hover:bg-[#1A1A1A] hover:text-white">
            <X size={16} />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain">
          <div role="group" aria-label="상세 조회 월" className="grid grid-cols-6 gap-1 border-b border-[#2A2A2A] p-2 sm:px-6">
            {months.map((mo, i) => (
              <button
                key={i}
                aria-pressed={i === idx}
                onClick={() => { setIdx(i); setFilter('전체'); }}
                className={`min-h-11 whitespace-nowrap rounded-lg px-0.5 py-1 text-xs font-semibold transition-colors ${
                  i === idx ? 'bg-indigo-500 text-white' : 'text-gray-400 hover:bg-[#1A1A1A] hover:text-white'
                }`}
              >
                {mo.label}
              </button>
            ))}
          </div>

          {/* 요약 */}
          <div className="grid grid-cols-3 border-b border-[#2A2A2A] shrink-0">
            {[
              { label: '납부 완료', count: paidCount,     color: '#22c55e' },
              { label: '납부 예정', count: upcomingCount, color: '#f59e0b' },
              { label: '미납',     count: overdueCount,  color: '#f43f5e' },
            ].map(({ label, count, color }) => (
              <div key={label} className="flex flex-col items-center py-2 sm:py-4 gap-0.5">
                <span className="text-2xl font-bold" style={{ color }}>{count}</span>
                <span className="text-xs text-gray-500">{label}</span>
              </div>
            ))}
          </div>

          {/* 필터 탭 */}
          <div role="group" aria-label="납부 상태 필터" className="grid grid-cols-2 gap-1.5 px-3 py-2 sm:grid-cols-4 sm:px-6 border-b border-[#2A2A2A] shrink-0">
            {FILTERS.map((f) => (
              <button
                key={f.label}
                aria-pressed={filter === f.label}
                onClick={() => setFilter(f.label)}
                className={`min-h-11 rounded-lg border px-2 py-1 text-xs font-semibold transition-colors ${
                  filter === f.label ? f.activeStyle : `${f.style} hover:text-gray-300`
                }`}
              >
                {f.label} {f.count}
              </button>
            ))}
          </div>

          {/* 테이블 */}
          <table aria-label="호실별 월세" className="block w-full text-sm sm:table">
            <thead className="sticky top-0 hidden bg-[#0E0E0E] sm:table-header-group">
              <tr className="text-xs text-gray-500 border-b border-[#2A2A2A]">
                <th className="px-6 py-3 text-left font-medium">호실</th>
                <th className="px-4 py-3 text-left font-medium">입실자</th>
                <th className="px-4 py-3 text-left font-medium">방 유형</th>
                <th className="px-4 py-3 text-right font-medium">월세</th>
                <th className="px-6 py-3 text-right font-medium">납부 상태</th>
              </tr>
            </thead>
            <tbody className="block sm:table-row-group">
              {filtered.length === 0 ? (
                <tr className="block sm:table-row">
                  <td colSpan={5} className="block sm:table-cell py-10 text-center text-sm text-gray-500">해당 상태의 호실이 없습니다.</td>
                </tr>
              ) : (
                filtered.map((row, i) => (
                  <tr key={`${row.id}-${i}`} className={`grid grid-cols-[minmax(0,1fr)_auto] gap-1 p-3 sm:table-row sm:p-0 border-b border-[#1A1A1A] ${i % 2 === 0 ? 'bg-[#0C0C0C]' : 'bg-[#0A0A0A]'}`}>
                    <td className="col-start-1 row-start-1 sm:px-6 sm:py-3 font-semibold text-white">{row.id}호</td>
                    <td className="col-start-1 row-start-2 break-words sm:px-4 sm:py-3 text-gray-300">{row.resident}</td>
                    <td className="col-span-2 row-start-3 break-words sm:px-4 sm:py-3 text-xs text-gray-400">{row.roomType}</td>
                    <td className="col-start-2 row-start-2 sm:px-4 sm:py-3 text-right font-medium text-white">{fmtWonFull(row.rent)}</td>
                    <td className="col-start-2 row-start-1 sm:px-6 sm:py-3 text-right">
                      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[row.status].badge}`}>
                        <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: STATUS_STYLE[row.status].dot }} />
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="flex items-center flex-wrap justify-between gap-2 border-t border-[#2A2A2A] px-3 py-2 sm:px-6 sm:py-4 shrink-0">
          <span className="text-sm text-gray-400">총 {filtered.length}개 호실</span>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-400">합계</span>
            <span className="text-xl font-bold text-white">{fmtWonFull(filtered.reduce((s, r) => s + r.rent, 0))}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ──────────── 컴포넌트: DonutChart ────────────

function DonutChart({ segments }: { segments: { label: string; value: number; color: string }[] }) {
  const total = segments.reduce((s, seg) => s + seg.value, 0);
  if (total === 0) return <p className="py-8 text-center text-sm text-gray-400">해당 월의 납부 내역이 없습니다.</p>;
  const cx = 80, cy = 80;
  const percentages = segments.map(seg => seg.value / total * 100);
  return (
    <div className="flex flex-col items-center justify-center gap-3 @sm:flex-row @sm:gap-6">
      <svg viewBox="0 0 160 160" className="size-32 shrink-0 @sm:size-40" role="img" aria-label={`전체 ${total}건`}>
        {segments.map((seg, i) => (
          <circle key={seg.label} cx={cx} cy={cy} r={60} fill="none" stroke={seg.color} strokeWidth={22}
            pathLength={100} strokeDasharray={`${percentages[i]} ${100 - percentages[i]}`}
            strokeDashoffset={-percentages.slice(0, i).reduce((sum, percent) => sum + percent, 0)}
            transform="rotate(-90 80 80)" />
        ))}
        <text x={cx} y={cy - 6} textAnchor="middle" fill="#fff" fontSize={20} fontWeight="bold">{total}</text>
        <text x={cx} y={cy + 12} textAnchor="middle" fill="#6b7280" fontSize={11}>전체</text>
      </svg>
      <div className="flex w-full max-w-56 flex-col gap-2 @sm:w-auto">
        {segments.map((seg) => (
          <div key={seg.label} className="flex items-center gap-2">
            <div className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
            <span className="text-sm text-gray-300">{seg.label}</span>
            <span className="ml-auto pl-4 text-sm font-bold text-white">{seg.value}</span>
            <span className="text-xs text-gray-500 w-8 text-right">{Math.round((seg.value / total) * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ──────────── 컴포넌트: BarChart (세로, 클릭 가능) ────────────

function BarChart({ data, height = 140, onBarClick }: {
  data: MonthData[];
  height?: number;
  onBarClick?: (idx: number) => void;
}) {
  const max = Math.max(...data.map(d => d.value), 1);
  const Row = onBarClick ? 'button' : 'div';
  return (
    <div className={styles.chart} style={{ '--chart-height': `${height}px` } as CSSProperties}>
      {data.map((d, i) => (
        <Row
          key={d.month}
          aria-label={onBarClick ? `${d.year}년 ${d.label} 예상 수입 상세` : undefined}
          onClick={onBarClick ? () => onBarClick(i) : undefined}
          className={`${styles.barRow} group`}
        >
          <span className={`${styles.amount} text-xs font-semibold text-white`}>{fmtWon(d.value)}</span>
          <span className={styles.bar} style={{
            '--bar-width': `${100 * d.value / max}%`,
            '--bar-height': `${(height - 32) * d.value / max}px`,
            backgroundColor: d.color,
          } as CSSProperties} />
          <span className={`${styles.month} text-xs text-gray-400`}>{d.label}</span>
        </Row>
      ))}
    </div>
  );
}

function YearNavigation({ year, setYear }: { year: number; setYear: (year: number) => void }) {
  const control = 'grid size-11 place-items-center rounded-lg text-gray-400 hover:bg-[#1A1A1A] hover:text-white';
  return (
    <div className="flex items-center gap-1">
      <button aria-label="이전 해" onClick={() => setYear(year - 1)} className={control}><ChevronLeft size={16} /></button>
      <span className="whitespace-nowrap text-sm font-semibold text-white">{year}년</span>
      <button aria-label="다음 해" onClick={() => setYear(year + 1)} className={control}><ChevronRight size={16} /></button>
    </div>
  );
}

// ──────────── 컴포넌트: 월별 유지보수 지출 추이 ────────────

function MaintenanceTrend() {
  const [year, setYear] = useState(new Date().getFullYear());
  const [records, setRecords] = useState<{ date: string; amount: number }[]>([]);

  useEffect(() => {
    fetchAllMaintenanceRecords()
      .then((rows) => setRecords(rows.map((r) => ({ date: r.date, amount: r.amount }))))
      .catch(console.error);
  }, []);

  const now = new Date();
  const monthly: MonthData[] = Array.from({ length: 12 }, (_, i) => {
    const m = i + 1;
    const value = records
      .filter((r) => {
        const [y, mm] = r.date.split('-').map(Number);
        return y === year && mm === m;
      })
      .reduce((s, r) => s + r.amount, 0);
    const isCurrent = year === now.getFullYear() && m === now.getMonth() + 1;
    return {
      label: `${m}월`, year, month: m, value,
      color: isCurrent ? '#a78bfa' : '#7c3aed',
      isCurrent, rows: [],
    };
  });

  const total = monthly.reduce((s, d) => s + d.value, 0);

  return (
    <div className="@container min-w-0 rounded-xl border border-[#2A2A2A] bg-[#111] p-3 sm:p-6 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-white">월별 유지보수 지출 추이</h2>
          <p className="mt-0.5 text-xs text-gray-500">{year}년 합계 <span className="font-semibold text-violet-300">₩{total.toLocaleString('ko-KR')}</span></p>
        </div>
        <YearNavigation year={year} setYear={setYear} />
      </div>
      <BarChart data={monthly} height={160} />
    </div>
  );
}

// ──────────── 컴포넌트: MaintenanceGrid ────────────

const DETAIL_COLOR: Record<string, string> = {
  '도배':       'bg-violet-500/20 text-violet-300 border-violet-500/30',
  '매트리스교체': 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  '에어컨청소':  'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
  '전구교체':   'bg-amber-500/20 text-amber-300 border-amber-500/30',
  '장판교체':   'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  '화장실청소':  'bg-rose-500/20 text-rose-300 border-rose-500/30',
};
const MONTHS = ['1월','2월','3월','4월','5월','6월','7월','8월','9월','10월','11월','12월'];

function MaintenanceGrid() {
  const { effectiveRooms } = useEffectiveRooms();
  const [year, setYear] = useState(new Date().getFullYear());
  // 대상 키(방 id 또는 공용 공간 id) → 기록
  const [allRecords, setAllRecords] = useState<Record<string, MaintenanceRecord[]>>({});
  const [commonSpaces, setCommonSpaces] = useState<DbCommonSpace[]>([]);

  useEffect(() => {
    Promise.all([fetchAllMaintenanceRecords(), fetchCommonSpaces()]).then(([recs, spaces]) => {
      const grouped: Record<string, MaintenanceRecord[]> = {};
      for (const r of recs) {
        const key = r.common_space_id ?? r.room_id;
        if (!key) continue;
        grouped[key] = [...(grouped[key] ?? []), { id: r.id, date: r.date, amount: r.amount, details: r.details }];
      }
      setAllRecords(grouped);
      setCommonSpaces(spaces);
    }).catch(console.error);
  }, []);

  function hasYearData(key: string) {
    return (allRecords[key] ?? []).some(r => r.date.startsWith(String(year)));
  }

  // 방(있는 것) + 공용 공간(있는 것)을 행으로
  const rows: { key: string; label: string }[] = [
    ...effectiveRooms.filter(room => hasYearData(room.id)).map(room => ({ key: room.id, label: `${room.id}호` })),
    ...commonSpaces.filter(s => hasYearData(s.id)).map(s => ({ key: s.id, label: s.name })),
  ];

  function recordsFor(key: string, month: number) {
    return (allRecords[key] ?? []).filter(r => {
      const [y, m] = r.date.split('-').map(Number);
      return y === year && m === month;
    });
  }

  function yearTotal(key: string) {
    return (allRecords[key] ?? [])
      .filter(r => r.date.startsWith(String(year)))
      .reduce((s, r) => s + r.amount, 0);
  }

  const grandTotal = rows.reduce((s, row) => s + yearTotal(row.key), 0);

  return (
    <div className="@container min-w-0 rounded-xl border border-[#2A2A2A] bg-[#111] shadow-sm overflow-hidden">
      {/* 헤더 */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2A2A] px-3 py-3 sm:px-6 sm:py-4">
        <div>
          <h2 className="text-base font-semibold text-white">연간 유지보수 현황</h2>
          <p className="mt-0.5 text-xs text-gray-500">방 · 공용 공간 유지보수 및 비품 교체 이력</p>
        </div>
        <YearNavigation year={year} setYear={setYear} />
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-14 text-center">
          <p className="text-sm text-gray-500">{year}년 유지보수 기록이 없습니다.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table aria-label="연간 유지보수 기록" className="block w-full text-sm @5xl:table @5xl:min-w-[900px]">
            <thead className="hidden @5xl:table-header-group">
              <tr className="border-b border-[#2A2A2A] bg-[#0E0E0E]">
                <th className="sticky left-0 z-10 bg-[#0E0E0E] w-16 px-4 py-3 text-left text-xs font-semibold text-gray-500">대상</th>
                {MONTHS.map(m => (
                  <th key={m} className="px-2 py-3 text-center text-xs font-semibold text-gray-500 min-w-[80px]">{m}</th>
                ))}
                <th className="px-3 py-3 text-right text-xs font-semibold text-gray-500 min-w-[90px]">합계</th>
              </tr>
            </thead>
            <tbody className="block @5xl:table-row-group">
              {rows.map((row, ri) => (
                <tr key={row.key} className={`grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2 p-3 @5xl:table-row @5xl:p-0 border-b border-[#1A1A1A] ${ri % 2 === 0 ? 'bg-[#0C0C0C]' : 'bg-[#0A0A0A]'}`}>
                  <td className="col-start-1 row-start-1 break-words font-semibold text-gray-200 @5xl:sticky @5xl:left-0 @5xl:z-10 @5xl:px-4 @5xl:py-2"
                    style={{ backgroundColor: ri % 2 === 0 ? '#0C0C0C' : '#0A0A0A' }}>
                    {row.label}
                  </td>
                  {MONTHS.map((month, mi) => {
                    const recs = recordsFor(row.key, mi + 1);
                    return (
                      <td key={mi} className={`col-span-2 align-top @5xl:table-cell @5xl:px-1.5 @5xl:py-2 ${recs.length ? 'grid grid-cols-[2.5rem_minmax(0,1fr)] gap-2' : 'hidden'}`}>
                        <span className="py-1.5 text-xs text-gray-400 @5xl:hidden">{month}</span>
                        {recs.length > 0 && (
                          <div className="flex flex-col gap-1">
                            {recs.map((rec, i) => (
                              <div key={i} className="rounded-lg border border-[#2A2A2A] bg-[#161616] px-2 py-1.5">
                                <div className="mb-1 text-xs text-gray-400 @5xl:text-[10px]">{rec.date.slice(8)}일 · ₩{(rec.amount / 10000).toFixed(0)}만</div>
                                <div className="flex flex-wrap gap-0.5">
                                  {rec.details.map(d => (
                                    <span key={d} className={`break-all rounded border px-1 py-0.5 text-xs @5xl:text-[9px] font-medium ${DETAIL_COLOR[d] ?? 'bg-gray-500/20 text-gray-400 border-gray-500/30'}`}>
                                      {d}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                    );
                  })}
                  <td className="col-start-2 row-start-1 @5xl:px-3 @5xl:py-2 text-right align-top text-sm font-semibold text-emerald-400 whitespace-nowrap">
                    ₩{yearTotal(row.key).toLocaleString('ko-KR')}
                  </td>
                </tr>
              ))}
              {/* 총합 */}
              <tr className="flex items-center justify-between @5xl:table-row border-t-2 border-[#2A2A2A] bg-[#0E0E0E]">
                <td className="sticky left-0 z-10 bg-[#0E0E0E] px-4 py-2.5 text-sm font-bold text-white">총합</td>
                <td colSpan={12} className="hidden @5xl:table-cell" />
                <td className="px-3 py-2.5 text-right text-sm font-bold text-emerald-400 whitespace-nowrap">
                  ₩{grandTotal.toLocaleString('ko-KR')}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ──────────── 컴포넌트: StatCard ────────────

function StatCard({ title, value, subtitle, color }: { title: string; value: string; subtitle?: string; color?: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-[#2A2A2A] bg-[#111] p-3 shadow-sm sm:p-5">
      <p className="text-sm text-gray-400">{title}</p>
      <p className="mt-2 text-2xl sm:text-3xl font-bold" style={{ color: color ?? '#fff' }}>{value}</p>
      {subtitle && <p className="mt-1 text-xs text-gray-500">{subtitle}</p>}
    </div>
  );
}

// ──────────── Main Page ────────────

export default function StatsPage() {
  const { effectiveRooms, stats } = useEffectiveRooms();
  const { contracts } = useRooms();
  const [activeModal, setActiveModal] = useState<RoomModalType>(null);
  const [detailIdx, setDetailIdx] = useState<number | null>(null);
  const [paymentMonthIdx, setPaymentMonthIdx] = useState(5);
  const [allRentPayments, setAllRentPayments] = useState<DbRentPayment[]>([]);

  useEffect(() => {
    fetchAllRentPayments().then(setAllRentPayments).catch(console.error);
  }, []);

  // contract_id → room_id 맵
  const contractRoomMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of contracts) m.set(c.id, c.room_id);
    return m;
  }, [contracts]);

  // `${roomId}|${YYYY-MM}` → DbRentPayment 맵
  const rentPaymentLookup = useMemo(() => {
    const m = new Map<string, DbRentPayment>();
    for (const rp of allRentPayments) {
      const roomId = contractRoomMap.get(rp.contract_id);
      if (roomId) m.set(`${roomId}|${rp.month}`, rp);
    }
    return m;
  }, [allRentPayments, contractRoomMap]);

  // 월별 수입 (최근 6개월) — 실제 rent_payments 연동
  const monthlyRevenue: MonthData[] = useMemo(() => {
    const now = new Date();
    const nowYear = now.getFullYear();
    const nowMonth = now.getMonth() + 1;

    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
      const y = d.getFullYear();
      const mo = d.getMonth() + 1;
      const isCurrent = y === nowYear && mo === nowMonth;
      const monthStr = `${y}-${String(mo).padStart(2, '0')}`;
      const firstDay = `${monthStr}-01`;
      const lastDay = new Date(y, mo, 0).toISOString().slice(0, 10);

      // 해당 월에 활성 계약 찾기
      const activeContracts = contracts.filter(c => {
        if (c.status !== 'scheduled' && c.status !== 'completed') return false;
        const moveIn = c.actual_move_in_date;
        const moveOut = c.actual_move_out_date;
        if (!moveIn || moveIn > lastDay) return false;
        if (moveOut && moveOut < firstDay) return false;
        return true;
      });

      const rows = activeContracts.map(c => {
        const rp = rentPaymentLookup.get(`${c.room_id}|${monthStr}`);
        let status: '납부 완료' | '납부 예정' | '미납';
        let rent = c.monthly_rent ?? 0;
        if (rp) {
          status = rp.status === 'paid' ? '납부 완료' : rp.status === 'overdue' ? '미납' : '납부 예정';
          rent = rp.amount;
        } else {
          const isPast = y < nowYear || (y === nowYear && mo < nowMonth);
          status = isPast ? '납부 예정' : '납부 예정';
        }
        return {
          id: c.room_id,
          resident: c.name,
          roomType: effectiveRooms.find(r => r.id === c.room_id)?.roomType ?? '',
          rent,
          status,
        };
      });

      const total = rows.reduce((s, r) => s + r.rent, 0);
      return {
        label: `${mo}월`,
        year: y,
        month: mo,
        value: total,
        color: isCurrent ? '#6366f1' : '#3b82f655',
        isCurrent,
        rows,
      };
    });
  }, [contracts, rentPaymentLookup, effectiveRooms]);

  const thisMonthRevenue = monthlyRevenue[monthlyRevenue.length - 1]?.value ?? 0;
  const overdueCount = allRentPayments.filter(rp => {
    const monthStr = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    return rp.month === monthStr && rp.status === 'overdue';
  }).length;

  const modalRooms = activeModal ? effectiveRooms.filter((r) => r.status === activeModal) : [];

  return (
    <main className="w-full space-y-6">
      {/* 현황 카드 */}
      <div className="grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-4">
        {([
          { key: null,                        title: "총 방 개수",   value: `${stats.totalRooms}개`,    subtitle: "전체 관리 방" },
          { key: "occupied" as RoomModalType, title: "총 입실자 수", value: `${stats.occupiedRooms}명`, subtitle: `${stats.occupancyRate}% 입실률` },
          { key: "vacant"   as RoomModalType, title: "현재 공실",   value: `${stats.vacantRooms}개`,   subtitle: "즉시 입실 가능" },
          { key: "contract" as RoomModalType, title: "계약",        value: `${stats.contractRooms}개`, subtitle: "계약 진행 방" },
        ] as const).map((stat) => {
          const kind = stat.key;
          const Tile = kind ? 'button' : 'div';
          return (
            <Tile key={stat.title} onClick={kind ? () => setActiveModal(kind) : undefined}
              className={`min-w-0 rounded-xl border border-[#2A2A2A] bg-[#111] p-3 text-left shadow-sm sm:p-6 ${kind ? 'hover:bg-[#161616]' : ''}`}>
              <span className="block text-sm font-medium text-gray-400">{stat.title}</span>
              <span className="mt-2 block text-2xl font-bold text-white sm:text-3xl">{stat.value}</span>
              <span className="mt-1 block text-xs text-gray-500 sm:text-sm">{stat.subtitle}</span>
            </Tile>
          );
        })}
      </div>

      {/* 요약 카드 */}
      <div className="grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-4">
        <StatCard title="전체 방" value={`${stats.totalRooms}개`} subtitle="관리 호실 수" />
        <StatCard title="입실률" value={`${stats.occupancyRate}%`} subtitle={`${stats.occupiedRooms}명 입실 중`} color="#818cf8" />
        <StatCard title="이번 달 예상 수입" value={fmtWon(thisMonthRevenue)} subtitle="입실 중 호실 기준" color="#4ade80" />
        <StatCard title="미납" value={`${overdueCount}건`} subtitle="즉시 연락 필요" color={overdueCount > 0 ? '#f87171' : '#4ade80'} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
        {/* 납부 상태 */}
        <div className="@container min-w-0 rounded-xl border border-[#2A2A2A] bg-[#111] p-3 sm:p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-white">납부 상태 현황</h2>
            <div className="flex items-center gap-2">
              {/* 월 네비게이션 */}
              <div className="flex items-center gap-0.5">
                <button
                  aria-label="이전 달"
                  onClick={() => setPaymentMonthIdx(i => Math.max(0, i - 1))}
                  disabled={paymentMonthIdx === 0}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded text-gray-400 hover:text-white disabled:opacity-30 transition-colors"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="min-w-[60px] text-center text-xs font-semibold text-gray-300">
                  {monthlyRevenue[paymentMonthIdx]?.year}년 {monthlyRevenue[paymentMonthIdx]?.month}월
                </span>
                <button
                  aria-label="다음 달"
                  onClick={() => setPaymentMonthIdx(i => Math.min(monthlyRevenue.length - 1, i + 1))}
                  disabled={paymentMonthIdx === monthlyRevenue.length - 1}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded text-gray-400 hover:text-white disabled:opacity-30 transition-colors"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
              <button
                onClick={() => setDetailIdx(paymentMonthIdx)}
                className="min-h-11 whitespace-nowrap rounded-lg border border-[#2A2A2A] bg-[#1A1A1A] px-2 py-1.5 text-xs font-medium text-gray-300 hover:border-indigo-500/50 hover:text-white transition-colors"
              >
                자세히 보기
              </button>
            </div>
          </div>
          <DonutChart segments={[
            { label: '납부 완료', value: monthlyRevenue[paymentMonthIdx]?.rows.filter(r => r.status === '납부 완료').length ?? 0, color: '#22c55e' },
            { label: '납부 예정', value: monthlyRevenue[paymentMonthIdx]?.rows.filter(r => r.status === '납부 예정').length ?? 0, color: '#f59e0b' },
            { label: '미납',     value: monthlyRevenue[paymentMonthIdx]?.rows.filter(r => r.status === '미납').length ?? 0,     color: '#f43f5e' },
          ]} />
        </div>

        {/* 월별 수입 추이 */}
        <div className="@container min-w-0 rounded-xl border border-[#2A2A2A] bg-[#111] p-3 sm:p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-white">월별 예상 수입 추이</h2>
          <button
            onClick={() => setDetailIdx(monthlyRevenue.length - 1)}
            className="min-h-11 whitespace-nowrap rounded-lg border border-[#2A2A2A] bg-[#1A1A1A] px-2 py-1.5 text-xs font-medium text-gray-300 hover:border-indigo-500/50 hover:text-white transition-colors"
          >
            자세히 보기
          </button>
        </div>
        <BarChart data={monthlyRevenue} height={160} onBarClick={(i) => setDetailIdx(i)} />
        <p className="mt-2 text-center text-[11px] text-gray-600">막대를 선택하면 해당 월 상세를 볼 수 있습니다.</p>
        </div>
      </div>

      {/* 월별 유지보수 지출 추이 */}
      <MaintenanceTrend />

      {/* 연간 유지보수 현황 */}
      <MaintenanceGrid />

      <RoomListModal type={activeModal} rooms={modalRooms} onClose={() => setActiveModal(null)} />

      {/* 월별 상세 모달 */}
      {detailIdx !== null && (
        <MonthDetailModal
          months={monthlyRevenue}
          initialIdx={detailIdx}
          onClose={() => setDetailIdx(null)}
        />
      )}
    </main>
  );
}
