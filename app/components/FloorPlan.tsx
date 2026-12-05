"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { type FloorNumber, type Room } from "../lib/mock-data";
import { useEffectiveRooms } from "../context/useEffectiveRooms";
import RoomDetailDrawer from "./RoomDetailDrawer";
import { useNewResident } from "./NewResidentContext";
import Floor1 from "./floor-plans/Floor1";
import Floor2 from "./floor-plans/Floor2";
import Floor3 from "./floor-plans/Floor3";
import Floor4 from "./floor-plans/Floor4";
import Floor5 from "./floor-plans/Floor5";
import Floor6 from "./floor-plans/Floor6";

const REAL_FLOOR_PLANS: Partial<Record<FloorNumber, { src: string; alt: string }>> = {
  1: { src: "/floor-plans/1f-plan.png", alt: "1층 실제 도면" },
  2: { src: "/floor-plans/2f-plan.png", alt: "2층 실제 도면" },
  3: { src: "/floor-plans/3f-plan.png", alt: "3층 실제 도면" },
  4: { src: "/floor-plans/4f-plan.png", alt: "4층 실제 도면" },
  5: { src: "/floor-plans/5f-plan.png", alt: "5층 실제 도면" },
  6: { src: "/floor-plans/6f-plan.png", alt: "6층 실제 도면" },
};
const FLOOR_PLAN_PDF_SRC = "/floor-plans/spacehorim-floorplan.pdf";

const STATUS_STYLE: Record<string, { dot: string; label: string; labelClass: string }> = {
  occupied: { dot: "bg-indigo-500", label: "입실 중", labelClass: "text-indigo-400" },
  vacant: { dot: "bg-emerald-500", label: "공실", labelClass: "text-emerald-400" },
  contract: { dot: "bg-rose-500", label: "계약", labelClass: "text-rose-400" },
};

export default function FloorPlan() {
  const [currentFloor, setCurrentFloor] = useState<FloorNumber>(1);
  const { effectiveRooms } = useEffectiveRooms();
  const rooms = effectiveRooms.filter((r) => r.floor === currentFloor);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [isRealPlanOpen, setIsRealPlanOpen] = useState(false);
  const currentRealPlan = REAL_FLOOR_PLANS[currentFloor];
  const openNewResident = useNewResident();

  function handleSelectRoom(room: Room) {
    if (room.status === 'vacant') {
      openNewResident(room.id);
    } else {
      setSelectedRoom(room);
    }
  }

  const renderFloor = () => {
    switch (currentFloor) {
      case 1: return <Floor1 rooms={rooms} selectedRoom={selectedRoom} onSelectRoom={handleSelectRoom} />;
      case 2: return <Floor2 rooms={rooms} selectedRoom={selectedRoom} onSelectRoom={handleSelectRoom} />;
      case 3: return <Floor3 rooms={rooms} selectedRoom={selectedRoom} onSelectRoom={handleSelectRoom} />;
      case 4: return <Floor4 rooms={rooms} selectedRoom={selectedRoom} onSelectRoom={handleSelectRoom} />;
      case 5: return <Floor5 rooms={rooms} selectedRoom={selectedRoom} onSelectRoom={handleSelectRoom} />;
      case 6: return <Floor6 rooms={rooms} selectedRoom={selectedRoom} onSelectRoom={handleSelectRoom} />;
      default: return null;
    }
  };

  return (
    <div>
      {/* Floor Plan Area */}
      <div className="flex flex-col overflow-hidden rounded-xl border border-[#2A2A2A] bg-[#111] p-3 shadow-sm sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 sm:mb-6">
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-3">
            <h2 className="w-full text-lg font-semibold text-white sm:w-auto">{currentFloor}층 도면</h2>
            {currentRealPlan && (
              <button
                onClick={() => setIsRealPlanOpen(true)}
                className="inline-flex min-h-11 items-center rounded-md border border-[#3A3A3A] bg-[#1A1A1A] px-3 py-1.5 text-sm text-gray-200 transition-colors hover:border-indigo-500/50 hover:bg-[#222] sm:min-h-0"
              >
                실제 도면 보기
              </button>
            )}
            <a
              href={FLOOR_PLAN_PDF_SRC}
              download
              className="inline-flex min-h-11 items-center rounded-md border border-[#3A3A3A] bg-[#1A1A1A] px-3 py-1.5 text-sm text-gray-200 transition-colors hover:border-indigo-500/50 hover:bg-[#222] sm:min-h-0"
            >
              도면 전체 PDF 다운로드
            </a>
          </div>

          {/* Floor Selector */}
          <div role="group" aria-label="층 선택" className="grid w-full grid-cols-6 rounded-lg border border-[#2A2A2A] bg-[#1A1A1A] p-1 sm:w-auto">
            {[1, 2, 3, 4, 5, 6].map((floor) => (
              <button
                key={floor}
                aria-pressed={currentFloor === floor}
                onClick={() => {
                  setCurrentFloor(floor as FloorNumber);
                  setSelectedRoom(null);
                }}
                className={`min-h-11 whitespace-nowrap px-1 py-1 sm:min-h-0 sm:px-3 text-sm font-medium rounded-md transition-colors ${
                  currentFloor === floor
                    ? "bg-indigo-500 text-white shadow-sm"
                    : "text-gray-400 hover:text-white hover:bg-[#2A2A2A]"
                }`}
              >
                {floor}층
              </button>
            ))}
          </div>
        </div>

        {/* 모바일에서는 도면 옆에 목록을 두면 도면이 눌리므로 아래로 쌓는다. */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-6">
          <div className="mx-auto w-full min-w-0 max-w-[1100px] lg:flex-1">
            {renderFloor()}
            {/* Legend */}
            <div className="flex gap-4 mt-3 sm:mt-6 text-sm text-gray-400 justify-center">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-indigo-500/20 border border-indigo-500" />
                <span>입실 중</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-emerald-500/20 border border-emerald-500" />
                <span>공실</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-rose-500/20 border border-rose-500" />
                <span>계약</span>
              </div>
            </div>
          </div>

          {/* 방 목록 */}
          <aside className="w-full shrink-0 overflow-hidden rounded-xl border border-[#2A2A2A] bg-[#0D0D0D] lg:w-64">
            <div className="flex items-center justify-between border-b border-[#2A2A2A] bg-[#111] px-3 py-2.5">
              <span className="text-xs font-semibold text-gray-300">{currentFloor}층 입실 현황</span>
              <span className="text-[10px] text-gray-600">{rooms.length}개</span>
            </div>
            <ul className="divide-y divide-[#1A1A1A] lg:max-h-[560px] lg:overflow-y-auto">
              {rooms.map((room) => {
                const style = STATUS_STYLE[room.status] ?? STATUS_STYLE.vacant;
                const isSelected = selectedRoom?.id === room.id;
                return (
                  <li key={room.id}>
                    <button
                      onClick={() => handleSelectRoom(room)}
                      className={`flex min-h-12 w-full items-center gap-2.5 px-3 py-2.5 lg:min-h-0 text-left transition-colors ${
                        isSelected ? "bg-indigo-500/10" : "hover:bg-[#161616]"
                      }`}
                    >
                      <span className={`h-2 w-2 shrink-0 rounded-full ${style.dot}`} />
                      <span className="w-10 shrink-0 text-sm font-bold lg:text-xs text-indigo-400">{room.id}</span>
                      <span className="min-w-0 flex-1 truncate text-sm text-gray-200 lg:text-xs">
                        {room.resident ?? <span className="text-gray-600">—</span>}
                      </span>
                      <span className={`shrink-0 text-xs font-medium lg:text-[10px] ${style.labelClass}`}>{style.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>
        </div>

      </div>

      {/* Slide-over Drawer */}
      <RoomDetailDrawer
        room={selectedRoom}
        onClose={() => setSelectedRoom(null)}
      />

      {/* 실제 도면 모달 */}
      {isRealPlanOpen && currentRealPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="relative w-full max-w-6xl rounded-2xl border border-[#2A2A2A] bg-[#111] p-4 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="w-full text-lg font-semibold text-white sm:w-auto">{currentFloor}층 실제 도면</h3>
              <button
                aria-label="실제 도면 닫기"
                onClick={() => setIsRealPlanOpen(false)}
                className="rounded-md border border-[#2A2A2A] bg-[#1A1A1A] p-2 text-gray-300 transition-colors hover:bg-[#222] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="relative max-h-[80vh] overflow-auto rounded-xl bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={currentRealPlan.src} alt={currentRealPlan.alt} className="h-auto w-full" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
