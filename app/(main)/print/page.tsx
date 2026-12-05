"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { ChevronLeft, ChevronRight, Printer, Zap, X, Wrench, Users } from "lucide-react";
import {
  fetchAllCashSuccessions, fetchAllMaintenanceRecords, fetchCommonSpaces,
  type DbCashSuccession, type DbMaintenanceRecord, type DbCommonSpace,
} from "@/app/lib/supabase-data";
import { fromDbCash } from "@/app/lib/cash-succession";
import { useRooms } from "@/app/context/RoomsContext";
import { useEffectiveRooms } from "@/app/context/useEffectiveRooms";
import { type CashSuccessionRecord } from "@/app/lib/mock-data";

// ────────────── 상수 ──────────────

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

const PRINT_STYLE = `
  body{font-family:sans-serif;font-size:12px;color:#000;padding:24px;}
  h2{font-size:16px;font-weight:bold;margin-bottom:4px;}
  p{margin-bottom:16px;font-size:11px;color:#555;}
  table{width:100%;border-collapse:collapse;font-size:11px;margin-bottom:24px;}
  th,td{border:1px solid #ccc;padding:6px 8px;text-align:center;vertical-align:middle;}
  th{background:#f5f5f5;}
  @page{margin:1cm;}
`;

// ────────────── 헬퍼 ──────────────

function toDateKey(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
function getDaysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate();
}
function getFirstDayOfWeek(year: number, month: number) {
  return new Date(year, month - 1, 1).getDay();
}
function fmtMoney(n: number | undefined) {
  return `₩${(n ?? 0).toLocaleString("ko-KR")}`;
}
/** "2026-09-02" → "2026년 9월 2일" */
function fmtKoreanDate(d: string | null | undefined) {
  if (!d) return "";
  const [y, m, dd] = d.slice(0, 10).split("-");
  if (!y || !m || !dd) return d;
  return `${y}년 ${parseInt(m)}월 ${parseInt(dd)}일`;
}

/** 한 장에 들어갈 현금 승계 건수 */
const CASH_ITEMS_PER_PAGE = 4;

/** 현금 승계 안내 문구 — 건별로 함께 출력한다. */
const CASH_NOTICE = `이번달 청구요금은 현금 승계만 가능하여 호림에서 직접 납부하고 있습니다.<br/>
  다음달 부터는 임차인에게서 직접 납부하시면 됩니다.(종이 청구서 배부 예정)<br/>
  실 사용 금액(형광펜 부분)만 저희 계좌로 입금 부탁드립니다. 감사합니다.`;

/** 방 번호를 포함한 현금 승계 항목 */
type CashItem = { id: string; roomId: string; name: string; rec: CashSuccessionRecord };

/**
 * 한 건의 현금 승계를 제목 + 안내 문구 + 표로 만든다.
 * 문구는 건마다 넣되, 종이를 아끼기 위해 한 장에 CASH_ITEMS_PER_PAGE건씩 담는다.
 */
function buildCashTableHtml(item: CashItem, index: number, fallbackTitle: string): string {
  const { roomId, rec } = item;
  const td = 'style="border:1px solid #ccc;padding:6px 8px;"';
  const tdHl = 'style="border:1px solid #ccc;padding:6px 8px;background:#fffde7;"';
  const tdHlBold = 'style="border:1px solid #ccc;padding:6px 8px;background:#fffde7;font-weight:bold;"';
  const heading = fmtKoreanDate(rec.billingEnd) || fallbackTitle;
  // 한 장을 다 채우면 다음 장으로 넘긴다. 한 건이 두 장에 걸쳐 쪼개지지는 않게 한다.
  const pageBreak = index > 0 && index % CASH_ITEMS_PER_PAGE === 0 ? "page-break-before:always;" : "";
  return `
    <div style="margin-bottom:14px;page-break-inside:avoid;${pageBreak}">
      <h2 style="font-size:14px;font-weight:bold;margin:0 0 3px;">전기 현금 승계 — ${heading}</h2>
      <p style="margin:0 0 6px;font-size:10px;color:#555;line-height:1.45;">${CASH_NOTICE}</p>
      <table style="width:100%;border-collapse:collapse;font-size:11px;">
        <thead>
          <tr style="background:#f5f5f5;">
            <th ${td}>호실</th>
            <th ${td}>청구기간</th>
            <th ${td}>임대인<br/>현금승계 기간</th>
            <th ${td}>임차인<br/>실 사용 기간</th>
            <th ${td}>계좌번호</th>
            <th ${td}>비고</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td ${td} rowspan="2">${roomId}호</td>
            <td ${td}>${rec.billingStart ?? ""} ~ ${rec.billingEnd ?? ""}</td>
            <td ${td}>${rec.landlordStart ?? ""} ~ ${rec.landlordEnd ?? ""}</td>
            <td ${tdHl}>${rec.tenantStart ?? ""} ~ ${rec.tenantEnd ?? ""}</td>
            <td ${td} rowspan="2">${rec.bankName ?? ""} ${rec.accountHolder ?? ""}<br/>${rec.accountNumber ?? ""}</td>
            <td ${td} rowspan="2">${rec.paymentDate ? `<div style="font-weight:bold;margin-bottom:2px;">${rec.paymentDate}</div>` : ""}${rec.notes ?? ""}</td>
          </tr>
          <tr>
            <td ${td}>₩${(rec.totalAmount ?? 0).toLocaleString("ko-KR")}<br/><span style="color:#666;">사용량 ${rec.totalKwh ?? 0}kWh</span></td>
            <td ${td}>₩${(rec.landlordAmount ?? 0).toLocaleString("ko-KR")}<br/><span style="color:#666;">사용량 ${rec.landlordKwh ?? 0}kWh</span></td>
            <td ${tdHlBold}>₩${(rec.tenantAmount ?? 0).toLocaleString("ko-KR")}<br/><span style="color:#666;font-weight:normal;">사용량 ${rec.tenantKwh ?? 0}kWh</span></td>
          </tr>
        </tbody>
      </table>
    </div>`;
}

function printItems(items: CashItem[], title: string) {
  if (items.length === 0) return;
  const win = window.open("", "_blank");
  if (!win) return;
  win.document.head.innerHTML = `<meta charset="utf-8"><title>${title}</title><style>${PRINT_STYLE}</style>`;
  win.document.body.innerHTML = items
    .map((item, i) => buildCashTableHtml(item, i, title))
    .join("");
  win.focus();
  win.print();
}

// ────────────── 유지보수 출력 ──────────────

function printMaintenance(records: DbMaintenanceRecord[], title: string, label: (r: DbMaintenanceRecord) => string) {
  if (records.length === 0) return;
  const win = window.open("", "_blank");
  if (!win) return;
  const total = records.reduce((s, r) => s + r.amount, 0);
  const td = 'style="border:1px solid #ccc;padding:6px 8px;"';
  const rowsHtml = records
    .map((r) => `
      <tr>
        <td ${td}>${r.date}</td>
        <td ${td}>${label(r)}</td>
        <td style="border:1px solid #ccc;padding:6px 8px;text-align:left;">${r.details.join(", ")}</td>
        <td style="border:1px solid #ccc;padding:6px 8px;text-align:right;">₩${r.amount.toLocaleString("ko-KR")}</td>
      </tr>`)
    .join("");
  win.document.head.innerHTML = `<meta charset="utf-8"><title>${title}</title><style>${PRINT_STYLE}</style>`;
  win.document.body.innerHTML = `
    <h2>방 유지보수 내역 — ${title}</h2>
    <p>총 ${records.length}건 · 합계 ₩${total.toLocaleString("ko-KR")}</p>
    <table>
      <thead>
        <tr>
          <th style="border:1px solid #ccc;padding:6px 8px;">날짜</th>
          <th style="border:1px solid #ccc;padding:6px 8px;">대상</th>
          <th style="border:1px solid #ccc;padding:6px 8px;">항목</th>
          <th style="border:1px solid #ccc;padding:6px 8px;">금액</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
        <tr>
          <td style="border:1px solid #ccc;padding:6px 8px;font-weight:bold;" colspan="3">합계</td>
          <td style="border:1px solid #ccc;padding:6px 8px;text-align:right;font-weight:bold;">₩${total.toLocaleString("ko-KR")}</td>
        </tr>
      </tbody>
    </table>
  `;
  win.focus();
  win.print();
}

// ────────────── 입실 현황표 출력 ──────────────

type OccupancyRow = {
  roomId: string;
  floor: number;
  status: "occupied" | "vacant" | "contract";
  name: string;
  moveIn: string;
  moveOut: string;
  rent: string;
  dueDay: string;
};

const STATUS_LABEL: Record<OccupancyRow["status"], string> = {
  occupied: "입실중", vacant: "공실", contract: "예정",
};

function printOccupancy(rows: OccupancyRow[]) {
  const win = window.open("", "_blank");
  if (!win) return;
  const today = new Date().toISOString().slice(0, 10);
  const occupied = rows.filter((r) => r.status === "occupied").length;
  const vacant = rows.filter((r) => r.status === "vacant").length;
  const contract = rows.filter((r) => r.status === "contract").length;

  const style = `
    body{font-family:sans-serif;color:#000;padding:12px;}
    h2{font-size:14px;font-weight:bold;margin-bottom:2px;}
    p{margin-bottom:8px;font-size:9px;color:#555;}
    table{width:100%;border-collapse:collapse;font-size:9px;table-layout:fixed;}
    th,td{border:1px solid #ccc;padding:1.5px 4px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
    th{background:#f5f5f5;}
    td.name{text-align:left;}
    tr.vacant td{color:#999;}
    /* 한 장에 맞게 행 높이·글자 자동 축소 */
    @page{size:A4 portrait;margin:0.6cm;}
  `;
  const rowHtml = (r: OccupancyRow) => `
    <tr class="${r.status === "vacant" ? "vacant" : ""}">
      <td>${r.roomId}</td>
      <td class="name">${r.name}</td>
      <td>${STATUS_LABEL[r.status]}</td>
      <td>${r.moveIn}</td>
      <td>${r.moveOut}</td>
      <td style="text-align:right;">${r.rent}</td>
      <td>${r.dueDay}</td>
    </tr>`;

  win.document.head.innerHTML = `<meta charset="utf-8"><title>입실 현황표</title><style>${style}</style>`;
  win.document.body.innerHTML = `
    <h2>입실 현황표</h2>
    <p>${today} 기준 · 전체 ${rows.length}실 · 입실중 ${occupied} · 공실 ${vacant} · 예정 ${contract}</p>
    <table>
      <colgroup>
        <col style="width:9%"><col style="width:22%"><col style="width:10%">
        <col style="width:17%"><col style="width:17%"><col style="width:16%"><col style="width:9%">
      </colgroup>
      <thead>
        <tr>
          <th>호실</th><th>이름</th><th>상태</th><th>입실일</th><th>만료일</th><th>월세</th><th>납부일</th>
        </tr>
      </thead>
      <tbody>${rows.map(rowHtml).join("")}</tbody>
    </table>
  `;
  win.focus();
  win.print();
}

function PeriodNavigation({ label, unit, onPrev, onNext }: {
  label: string;
  unit: "달" | "해";
  onPrev: () => void;
  onNext: () => void;
}) {
  const buttonClass = "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-gray-400 hover:bg-[#1A1A1A] hover:text-white sm:pointer-fine:h-8 sm:pointer-fine:w-8";
  return (
    <div role="group" aria-label="기간 이동" className="flex items-center justify-between gap-2 sm:justify-center">
      <button aria-label={`이전 ${unit}`} onClick={onPrev} className={buttonClass}><ChevronLeft size={18} /></button>
      <h2 className="whitespace-nowrap text-lg font-bold text-white">{label}</h2>
      <button aria-label={`다음 ${unit}`} onClick={onNext} className={buttonClass}><ChevronRight size={18} /></button>
    </div>
  );
}

// ────────────── 날짜별 모달 ──────────────

function DayModal({ date, items, onClose }: { date: string; items: CashItem[]; onClose: () => void }) {
  const [y, m, d] = date.split("-");
  const label = `${y}년 ${parseInt(m)}월 ${parseInt(d)}일`;
  const totalTenant = items.reduce((s, i) => s + (i.rec.tenantAmount ?? 0), 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-2 sm:p-4" onClick={onClose}>
      <div
        role="dialog" aria-modal="true" aria-labelledby="cash-day-title"
        className="flex max-h-[calc(100dvh-1rem)] sm:max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#2A2A2A] bg-[#111] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-[#2A2A2A] px-3 py-2 sm:px-6 sm:py-4">
          <div>
            <h2 id="cash-day-title" className="text-base font-semibold text-white">{label} 청구 종료</h2>
            <p className="mt-0.5 text-xs text-gray-500">현금 승계 {items.length}건 · 임차인 부담 합계 {fmtMoney(totalTenant)}</p>
          </div>
          <button aria-label="청구 내역 닫기" onClick={onClose} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-[#1A1A1A] hover:text-white">
            <X size={16} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3 sm:p-6">
          {items.map((item) => (
            <div key={item.id} className="rounded-xl border border-[#2A2A2A] bg-[#0D0D0D] p-3 sm:p-4">
              <div className="mb-2 flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <span className="shrink-0 rounded-md bg-indigo-500/10 px-2 py-0.5 text-xs font-bold text-indigo-400">{item.roomId}호</span>
                  <span className="min-w-0 break-all text-sm text-white">{item.name}</span>
                </div>
                <span className="text-xs text-gray-500">
                  {item.rec.billingStart ?? "-"} ~ {item.rec.billingEnd ?? "-"}
                </span>
              </div>
              <div className="grid grid-cols-3 divide-x divide-[#2A2A2A] overflow-hidden rounded-lg border border-[#2A2A2A]">
                {[
                  { label: "임대인", value: item.rec.landlordAmount, color: "text-white" },
                  { label: "총(지로)", value: item.rec.totalAmount, color: "text-white" },
                  { label: "임차인", value: item.rec.tenantAmount, color: "text-sky-400" },
                ].map(({ label, value, color }) => (
                  <div key={label} className="px-2 py-2 text-center">
                    <p className="text-[10px] text-gray-500">{label}</p>
                    <p className={`mt-0.5 break-all text-xs font-bold ${color}`}>{fmtMoney(value)}</p>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex justify-end">
                <button
                  onClick={() => printItems([item], `${item.roomId}호`)}
                  className="flex min-h-11 items-center gap-1.5 rounded-lg border sm:pointer-fine:min-h-0 border-[#2A2A2A] bg-[#1A1A1A] px-2.5 py-1 text-[11px] text-gray-400 transition-colors hover:text-white"
                >
                  <Printer className="h-3 w-3" />개별 출력
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="shrink-0 border-t border-[#2A2A2A] p-3 sm:px-6 sm:py-4">
          <button
            onClick={() => printItems(items, label)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-400"
          >
            <Printer size={16} />
            {items.length}건 한 번에 출력
          </button>
        </div>
      </div>
    </div>
  );
}

// ────────────── 페이지 ──────────────

export default function PrintPage() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [rows, setRows] = useState<DbCashSuccession[]>([]);
  const [maintenance, setMaintenance] = useState<DbMaintenanceRecord[]>([]);
  const [commonSpaces, setCommonSpaces] = useState<DbCommonSpace[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [tab, setTab] = useState<"cash" | "maintenance" | "occupancy">("cash");
  const [maintScope, setMaintScope] = useState<"month" | "year">("month");
  const { contracts } = useRooms();
  const { effectiveRooms } = useEffectiveRooms();

  /** 입실 현황표 행 (호실 오름차순) */
  const occupancyRows = useMemo<OccupancyRow[]>(() => {
    const contractById = new Map(contracts.map((c) => [c.id, c]));
    return [...effectiveRooms]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((room) => {
        const c = room.contractId ? contractById.get(room.contractId) : undefined;
        const dueDay = c?.payment_due_day ?? (room.moveInDate ? new Date(room.moveInDate).getDate() : null);
        return {
          roomId: room.id,
          floor: room.floor,
          status: room.status,
          name: room.resident ?? "-",
          moveIn: room.moveInDate ? room.moveInDate.slice(0, 10) : "-",
          moveOut: room.moveOutDate ? room.moveOutDate.slice(0, 10) : "-",
          rent: room.monthlyRent ?? "-",
          dueDay: dueDay ? `${dueDay}일` : "-",
        };
      });
  }, [effectiveRooms, contracts]);

  const load = useCallback(async () => {
    const [cash, maint, spaces] = await Promise.all([
      fetchAllCashSuccessions(),
      fetchAllMaintenanceRecords(),
      fetchCommonSpaces(),
    ]);
    setRows(cash);
    setMaintenance(maint);
    setCommonSpaces(spaces);
  }, []);

  useEffect(() => { load(); }, [load]);

  const maintLabel = useCallback((r: DbMaintenanceRecord) => {
    if (r.common_space_id) return commonSpaces.find((s) => s.id === r.common_space_id)?.name ?? "공용 공간";
    return `${r.room_id}호`;
  }, [commonSpaces]);

  /** 선택 기간(월/연)에 해당하는 유지보수 내역 (날짜 오름차순) */
  const maintInPeriod = useMemo(() => {
    const prefix = maintScope === "month"
      ? `${year}-${String(month).padStart(2, "0")}`
      : `${year}-`;
    return maintenance
      .filter((r) => r.date.startsWith(prefix))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [maintenance, maintScope, year, month]);

  const maintTotal = useMemo(
    () => maintInPeriod.reduce((s, r) => s + r.amount, 0),
    [maintInPeriod]
  );

  const periodLabel = maintScope === "month" ? `${year}년 ${month}월` : `${year}년`;

  /** 청구 종료일(billing_end) 기준으로 그룹핑 */
  const itemsByDate = useMemo(() => {
    const contractById = new Map(contracts.map((c) => [c.id, c]));
    const map: Record<string, CashItem[]> = {};
    for (const r of rows) {
      if (!r.billing_end) continue;
      const key = r.billing_end.slice(0, 10);
      const c = contractById.get(r.contract_id);
      const item: CashItem = {
        id: r.id,
        roomId: c?.room_id ?? "-",
        name: c?.name ?? "-",
        rec: fromDbCash(r),
      };
      (map[key] ??= []).push(item);
    }
    for (const key of Object.keys(map)) {
      map[key].sort((a, b) => a.roomId.localeCompare(b.roomId));
    }
    return map;
  }, [rows, contracts]);

  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfWeek(year, month);
  const todayKey = toDateKey(now.getFullYear(), now.getMonth() + 1, now.getDate());

  const cells: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const monthItems = useMemo(() => {
    const prefix = `${year}-${String(month).padStart(2, "0")}`;
    return Object.entries(itemsByDate)
      .filter(([k]) => k.startsWith(prefix))
      .flatMap(([, v]) => v);
  }, [itemsByDate, year, month]);

  function prevMonth() {
    if (month === 1) { setYear((y) => y - 1); setMonth(12); }
    else setMonth((m) => m - 1);
  }
  function nextMonth() {
    if (month === 12) { setYear((y) => y + 1); setMonth(1); }
    else setMonth((m) => m + 1);
  }

  return (
    <main className="min-w-0 w-full space-y-4 sm:space-y-6">
      {/* 탭 */}
      <div role="group" aria-label="출력 양식" className="grid grid-cols-3 gap-1 rounded-lg border border-[#2A2A2A] bg-[#0D0D0D] p-1 sm:w-fit">
        <button
          aria-pressed={tab === "cash"}
          onClick={() => setTab("cash")}
          className={`flex min-h-11 items-center justify-center gap-1 whitespace-nowrap rounded-md px-1 py-1.5 sm:gap-1.5 sm:px-4 sm:pointer-fine:min-h-0 text-xs font-medium transition-colors ${
            tab === "cash" ? "bg-amber-500/20 text-amber-300" : "text-gray-500 hover:text-gray-300"
          }`}
        >
          <Zap className="h-3.5 w-3.5" />현금 승계
        </button>
        <button
          aria-pressed={tab === "maintenance"}
          onClick={() => setTab("maintenance")}
          className={`flex min-h-11 items-center justify-center gap-1 whitespace-nowrap rounded-md px-1 py-1.5 sm:gap-1.5 sm:px-4 sm:pointer-fine:min-h-0 text-xs font-medium transition-colors ${
            tab === "maintenance" ? "bg-violet-500/20 text-violet-300" : "text-gray-500 hover:text-gray-300"
          }`}
        >
          <Wrench className="h-3.5 w-3.5" />유지보수
        </button>
        <button
          aria-pressed={tab === "occupancy"}
          onClick={() => setTab("occupancy")}
          className={`flex min-h-11 items-center justify-center gap-1 whitespace-nowrap rounded-md px-1 py-1.5 sm:gap-1.5 sm:px-4 sm:pointer-fine:min-h-0 text-xs font-medium transition-colors ${
            tab === "occupancy" ? "bg-indigo-500/20 text-indigo-300" : "text-gray-500 hover:text-gray-300"
          }`}
        >
          <Users className="h-3.5 w-3.5" />입실 현황
        </button>
      </div>

      {tab === "cash" && (
      <div className="rounded-2xl border border-[#2A2A2A] @container bg-[#111] p-3 shadow-sm sm:p-6">
        {/* 헤더 */}
        <div className="mb-4 flex flex-col gap-3 @3xl:mb-6 @3xl:flex-row @3xl:flex-wrap @3xl:items-center @3xl:justify-between">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-amber-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">현금 승계 출력</h2>
              <p className="text-xs text-gray-500">청구 종료일을 선택하면 호실별 내역을 확인하고 출력할 수 있습니다.</p>
            </div>
          </div>

          <div className="flex flex-col gap-2 @xl:flex-row @xl:items-center @xl:justify-between">
            <button
              onClick={() => printItems(monthItems, `${year}년 ${month}월`)}
              disabled={monthItems.length === 0}
              className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg border sm:pointer-fine:min-h-0 border-[#2A2A2A] bg-[#0D0D0D] px-3 py-1.5 text-xs font-medium text-gray-400 transition-colors hover:bg-[#1A1A1A] hover:text-white disabled:opacity-40"
            >
              <Printer size={13} />
              이번 달 전체 출력 ({monthItems.length})
            </button>
            <PeriodNavigation label={`${year}년 ${month}월`} unit="달" onPrev={prevMonth} onNext={nextMonth} />
          </div>
        </div>

        {/* 요일 */}
        <div className="mb-2 grid grid-cols-7">
          {WEEKDAYS.map((day, i) => (
            <div key={day} className="py-2 text-center text-xs font-semibold"
              style={{ color: i === 0 ? "#f87171" : i === 6 ? "#60a5fa" : "#6b7280" }}>
              {day}
            </div>
          ))}
        </div>

        {/* 날짜 셀 */}
        <div className="grid grid-cols-7 gap-0.5 @2xl:gap-1">
          {cells.map((day, idx) => {
            if (!day) return <div key={idx} />;
            const dateKey = toDateKey(year, month, day);
            const dayItems = itemsByDate[dateKey] ?? [];
            const isToday = dateKey === todayKey;
            const isSun = idx % 7 === 0;
            const isSat = idx % 7 === 6;

            return (
              <button
                key={idx}
                aria-label={`${month}월 ${day}일, 현금 승계 ${dayItems.length}건`}
                aria-current={isToday ? "date" : undefined}
                onClick={() => dayItems.length > 0 && setSelectedDate(dateKey)}
                disabled={dayItems.length === 0}
                className={`flex min-h-14 min-w-0 flex-col items-center gap-1 rounded-lg border border-[#1E1E1E] px-0.5 py-2 @2xl:min-h-[120px] @2xl:items-stretch @2xl:rounded-xl @2xl:px-2 text-left transition-colors ${
                  dayItems.length > 0 ? "hover:border-indigo-500/40 hover:bg-[#161616]" : "cursor-default opacity-60"
                }`}
                style={{ backgroundColor: isToday ? "#1a1a2e" : undefined, borderColor: isToday ? "#4f46e5" : undefined }}
              >
                <span className="@2xl:mb-1 text-sm font-semibold leading-none"
                  style={{ color: isToday ? "#818cf8" : isSun ? "#f87171" : isSat ? "#60a5fa" : "#d1d5db" }}>
                  {day}
                </span>
                {dayItems.length > 0 && (
                  <span className="max-w-full rounded bg-amber-500/15 px-0.5 text-[11px] font-semibold text-amber-300 @2xl:hidden">{dayItems.length}건</span>
                )}
                <span className="hidden min-w-0 flex-1 flex-col gap-1 @2xl:flex">
                  {dayItems.slice(0, 3).map((item) => (
                    <span key={item.id} className="truncate rounded border border-amber-500/20 bg-amber-500/15 px-1.5 py-1 text-xs leading-tight text-amber-300">
                      {item.roomId}호 {item.name}
                    </span>
                  ))}
                  {dayItems.length > 3 && (
                    <span className="px-1 text-[11px] text-gray-500">+{dayItems.length - 3}건 더</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      )}

      {tab === "maintenance" && (
        <div className="rounded-2xl border border-[#2A2A2A] @container bg-[#111] p-3 shadow-sm sm:p-6">
          {/* 헤더 */}
          <div className="mb-4 flex flex-col gap-3 @3xl:mb-6 @3xl:flex-row @3xl:flex-wrap @3xl:items-center @3xl:justify-between">
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-violet-400" />
              <div>
                <h2 className="text-sm font-semibold text-white">유지보수 출력</h2>
                <p className="text-xs text-gray-500">기간을 선택해 방 유지보수 내역을 PDF로 출력합니다</p>
              </div>
            </div>

            <div className="grid grid-cols-[1fr_auto] items-center gap-2 @xl:flex @xl:flex-wrap">
              {/* 월/연 토글 */}
              <div className="flex items-center gap-1 rounded-lg border border-[#2A2A2A] bg-[#0D0D0D] p-1">
                {([["month", "월별"], ["year", "연별"]] as const).map(([key, label]) => (
                  <button
                    aria-pressed={maintScope === key}
                    key={key}
                    onClick={() => setMaintScope(key)}
                    className={`min-h-11 flex-1 whitespace-nowrap rounded-md px-2 py-1 text-xs sm:px-3 sm:pointer-fine:min-h-0 font-medium transition-colors ${
                      maintScope === key ? "bg-violet-500/20 text-violet-300" : "text-gray-500 hover:text-gray-300"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                onClick={() => printMaintenance(maintInPeriod, periodLabel, maintLabel)}
                disabled={maintInPeriod.length === 0}
                className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg border sm:pointer-fine:min-h-0 border-[#2A2A2A] bg-[#0D0D0D] px-3 py-1.5 text-xs font-medium text-gray-400 transition-colors hover:bg-[#1A1A1A] hover:text-white disabled:opacity-40"
              >
                <Printer size={13} />
                PDF 출력 ({maintInPeriod.length})
              </button>

              <div className="col-span-2">
                <PeriodNavigation
                  label={periodLabel}
                  unit={maintScope === "month" ? "달" : "해"}
                  onPrev={maintScope === "month" ? prevMonth : () => setYear((y) => y - 1)}
                  onNext={maintScope === "month" ? nextMonth : () => setYear((y) => y + 1)}
                />
              </div>
            </div>
          </div>

          {/* 표 */}
          {maintInPeriod.length === 0 ? (
            <p className="py-16 text-center text-sm text-gray-500">해당 기간에 유지보수 내역이 없습니다.</p>
          ) : (
            <div className="overflow-hidden rounded-xl border border-[#2A2A2A]">
              <table aria-label="유지보수 내역" className="block w-full text-sm @2xl:table">
                <thead className="hidden @2xl:table-header-group">
                  <tr className="border-b border-[#2A2A2A] bg-[#0D0D0D] text-xs text-gray-400">
                    <th className="@2xl:px-4 @2xl:py-2.5 text-left font-medium">날짜</th>
                    <th className="@2xl:px-4 @2xl:py-2.5 text-left font-medium">대상</th>
                    <th className="@2xl:px-4 @2xl:py-2.5 text-left font-medium">항목</th>
                    <th className="@2xl:px-4 @2xl:py-2.5 text-right font-medium">금액</th>
                  </tr>
                </thead>
                <tbody className="block @2xl:table-row-group divide-y divide-[#1E1E1E]">
                  {maintInPeriod.map((r) => (
                    <tr key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-2 gap-y-1 p-3 text-gray-200 @2xl:table-row @2xl:p-0">
                      <td className="col-start-1 row-start-2 text-xs text-gray-400 @2xl:px-4 @2xl:py-2.5 @2xl:text-sm">{r.date}</td>
                      <td className="col-start-1 row-start-1 break-words @2xl:px-4 @2xl:py-2.5">
                        <span className="font-semibold text-violet-300">{maintLabel(r)}</span>
                      </td>
                      <td className="col-span-2 row-start-3 break-words @2xl:px-4 @2xl:py-2.5">{r.details.join(", ")}</td>
                      <td className="col-start-2 row-start-1 text-right font-medium @2xl:px-4 @2xl:py-2.5">₩{r.amount.toLocaleString("ko-KR")}</td>
                    </tr>
                  ))}
                  <tr className="flex items-center justify-between gap-2 p-3 @2xl:table-row @2xl:p-0 border-t border-[#2A2A2A] bg-[#0D0D0D] font-semibold text-white">
                    <td className="@2xl:px-4 @2xl:py-2.5" colSpan={3}>합계 ({maintInPeriod.length}건)</td>
                    <td className="@2xl:px-4 @2xl:py-2.5 text-right text-violet-300">₩{maintTotal.toLocaleString("ko-KR")}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "occupancy" && (
        <div className="rounded-2xl border border-[#2A2A2A] @container bg-[#111] p-3 shadow-sm sm:p-6">
          {/* 헤더 */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-indigo-400" />
              <div>
                <h2 className="text-sm font-semibold text-white">입실 현황표</h2>
                <p className="text-xs text-gray-500">
                  오늘 기준 전체 방 현황 · 전체 {occupancyRows.length}실 · 입실중 {occupancyRows.filter((r) => r.status === "occupied").length} · 공실 {occupancyRows.filter((r) => r.status === "vacant").length} · 예정 {occupancyRows.filter((r) => r.status === "contract").length}
                </p>
              </div>
            </div>
            <button
              onClick={() => printOccupancy(occupancyRows)}
              className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg border sm:pointer-fine:min-h-0 border-[#2A2A2A] bg-[#0D0D0D] px-3 py-1.5 text-xs font-medium text-gray-400 transition-colors hover:bg-[#1A1A1A] hover:text-white"
            >
              <Printer size={13} />PDF 출력 (한 장)
            </button>
          </div>

          {/* 미리보기 표 */}
          <div className="overflow-hidden rounded-xl border border-[#2A2A2A]">
            <table aria-label="입실 현황표" className="block w-full text-sm @3xl:table">
              <thead className="hidden @3xl:table-header-group">
                <tr className="border-b border-[#2A2A2A] bg-[#0D0D0D] text-xs text-gray-400">
                  <th className="px-3 py-2 text-left font-medium">호실</th>
                  <th className="px-3 py-2 text-left font-medium">이름</th>
                  <th className="px-3 py-2 text-center font-medium">상태</th>
                  <th className="px-3 py-2 text-left font-medium">입실일</th>
                  <th className="px-3 py-2 text-left font-medium">만료일</th>
                  <th className="px-3 py-2 text-right font-medium">월세</th>
                  <th className="px-3 py-2 text-center font-medium">납부일</th>
                </tr>
              </thead>
              <tbody className="block @3xl:table-row-group divide-y divide-[#1E1E1E]">
                {occupancyRows.map((r) => (
                  <tr key={r.roomId} className={`grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-2 gap-y-1.5 p-3 @3xl:table-row @3xl:p-0 ${r.status === "vacant" ? "text-gray-600" : "text-gray-200"}`}>
                    <td className="@3xl:px-3 @3xl:py-1.5 col-start-1 row-start-1 font-semibold text-indigo-300">{r.roomId}<span className="@3xl:hidden">호</span></td>
                    <td className="col-span-2 row-start-2 break-words @3xl:px-3 @3xl:py-1.5">{r.name}</td>
                    <td className="@3xl:px-3 @3xl:py-1.5 col-start-2 row-start-1 text-right @3xl:text-center">
                      <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                        r.status === "occupied" ? "border-indigo-500/30 bg-indigo-500/10 text-indigo-300"
                        : r.status === "vacant" ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                        : "border-rose-500/30 bg-rose-500/10 text-rose-300"
                      }`}>
                        {STATUS_LABEL[r.status]}
                      </span>
                    </td>
                    <td className="text-xs @3xl:px-3 @3xl:py-1.5 @3xl:text-sm"><span className="mr-1 text-gray-400 @3xl:hidden">입실일</span>{r.moveIn}</td>
                    <td className="text-xs @3xl:px-3 @3xl:py-1.5 @3xl:text-sm"><span className="mr-1 text-gray-400 @3xl:hidden">만료일</span>{r.moveOut}</td>
                    <td className="text-xs @3xl:px-3 @3xl:py-1.5 @3xl:text-sm @3xl:text-right"><span className="mr-1 text-gray-400 @3xl:hidden">월세</span>{r.rent}</td>
                    <td className="text-xs @3xl:px-3 @3xl:py-1.5 @3xl:text-sm @3xl:text-center"><span className="mr-1 text-gray-400 @3xl:hidden">납부일</span>{r.dueDay}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedDate && (
        <DayModal
          date={selectedDate}
          items={itemsByDate[selectedDate] ?? []}
          onClose={() => setSelectedDate(null)}
        />
      )}
    </main>
  );
}
