import Image from "next/image";
import { Room, RoomOverlayLabel } from "./shared";

interface FloorProps {
  rooms: Room[];
  selectedRoom: Room | null;
  onSelectRoom: (room: Room) => void;
}

// 이미지에 인쇄된 방 번호를 덮어쓰는 레이블 교정 (이미지 수정 없이 코드로 처리)
const LABEL_CORRECTIONS: { top: string; left: string; width: string; height: string; label: string }[] = [
  { top: "62%",   left: "16%",   width: "10%", height: "8%", label: "404" },
  { top: "62%",   left: "30%",   width: "9%", height: "8%", label: "405" },
  { top: "62%",   left: "50%", width: "6%", height: "8%", label: "406" },
  { top: "63%", left: "80%",   width: "6%", height: "8%", label: "407" },
];

// 실제 도면 이미지 기준 각 방의 위치 (%, 이미지 좌상단 기준)
const ROOM_OVERLAYS: { id: string; top: string; left: string; width: string; height: string; labelClass?: string }[] = [
  // 위 줄: 404, 405, 406, 407
  { id: "404", top: "55.5%", left: "14%",  width: "14%", height: "17%", labelClass: "-translate-y-5" },
  { id: "405", top: "55.5%", left: "28.5%", width: "13.5%", height: "17%" , labelClass: "-translate-y-5"},
  { id: "406", top: "55.5%", left: "43%", width: "14%", height: "17%", labelClass: "-translate-y-5" },
  { id: "407", top: "55%", left: "76.5%", width: "13%", height: "26%" , labelClass: "translate-y-7"},
  // 아래 줄: 403, 402, 401
  { id: "403", top: "81.5%", left: "24%", width: "15%", height: "17%", labelClass: "-translate-y-0 -translate-x-9"},
  { id: "402", top: "81.5%", left: "40%", width: "16%", height: "17%", labelClass: "items-end pr-1"},
  { id: "401", top: "81.5%", left: "56.5%", width: "15%",  height: "17%", labelClass: "items-start pr-1 translate-x-2"},
];

function statusColor(status: Room["status"], selected: boolean) {
  if (status === "occupied")    return selected ? "bg-indigo-500/60 border-indigo-300 border-2"   : "bg-indigo-500/20 border-indigo-400/60 hover:bg-indigo-500/35";
  if (status === "vacant")      return selected ? "bg-emerald-500/60 border-emerald-300 border-2" : "bg-emerald-500/20 border-emerald-400/60 hover:bg-emerald-500/35";
  if (status === "contract") return selected ? "bg-rose-500/60 border-rose-300 border-2"       : "bg-rose-500/20 border-rose-400/60 hover:bg-rose-500/35";
  return "";
}

export default function Floor4({ rooms, selectedRoom, onSelectRoom }: FloorProps) {
  return (
    <div className="relative w-full rounded-lg overflow-hidden border border-[#2A2A2A]">
      <Image
        src="/floor-plans/4f-plan.png"
        alt="4층 도면"
        width={1600}
        height={700}
        className="w-full h-auto block"
        priority
      />

      {LABEL_CORRECTIONS.map(({ top, left, width, height, label }) => (
        <div
          key={label}
          style={{ top, left, width, height }}
          className="absolute flex items-center justify-center bg-white/90 text-[#222] text-[10px] sm:text-[26px] font-bold leading-none rounded pointer-events-none"
        >
          {label}
        </div>
      ))}

      {ROOM_OVERLAYS.map(({ id, top, left, width, height, labelClass }) => {
        const room = rooms.find((r) => r.id === id);
        if (!room) return null;
        const isSelected = selectedRoom?.id === id;

        return (
          <button
            key={id}
            onClick={() => onSelectRoom(room)}
            style={{ top, left, width, height }}
            className={`absolute rounded border cursor-pointer transition-all duration-150 ${statusColor(room.status, isSelected)}`}>
            <RoomOverlayLabel room={room} className={labelClass} />
          </button>
        );
      })}
    </div>
  );
}
