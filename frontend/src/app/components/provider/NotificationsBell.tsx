import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bell, CheckCircle2, Send, XCircle } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import type { ProviderEvent } from "./RequestTimeline";

const memoryStore: Record<string, string> = {};
const keyFor = (userId: string) => `rd_provider_notif_seen_${userId}`;

function readSeen(userId: string): number {
  const k = keyFor(userId);
  let raw: string | null = null;
  try { raw = localStorage.getItem(k); } catch { raw = memoryStore[k] ?? null; }
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : 0;
}
function writeSeen(userId: string, t: number) {
  const k = keyFor(userId);
  memoryStore[k] = String(t);
  try { localStorage.setItem(k, String(t)); } catch { /* in-memory fallback already set */ }
}

export function relativeTime(at: number, now = Date.now()): string {
  const s = Math.round((now - at) / 1000);
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} d ago`;
  return new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

const TONE = {
  info:    { Icon: Send,         color: "#1A3A6B", bg: "#1A3A6B15" },
  success: { Icon: CheckCircle2, color: "#16A34A", bg: "#16A34A15" },
  danger:  { Icon: XCircle,      color: "#DC2626", bg: "#FEF2F2" },
} as const;

export default function NotificationsBell({ userId, events }: { userId: string; events: ProviderEvent[] }) {
  const [seen, setSeen] = useState<number>(() => readSeen(userId));
  const [open, setOpen] = useState(false);
  const [seenAtOpen, setSeenAtOpen] = useState(0);
  const latest = useRef(0);

  useEffect(() => { setSeen(readSeen(userId)); }, [userId]);

  const unread = useMemo(() => events.filter(e => e.at > seen).length, [events, seen]);
  latest.current = events.reduce((m, e) => Math.max(m, e.at), 0);

  const onOpenChange = useCallback((next: boolean) => {
    setOpen(next);
    if (next) {
      setSeenAtOpen(seen);           // keep unread highlight while the panel is open
      const t = Math.max(Date.now(), latest.current);
      writeSeen(userId, t);
      setSeen(t);
    }
  }, [seen, userId]);

  const label = unread > 0 ? `Notifications, ${unread} unread` : "Notifications, no unread updates";

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <button type="button" aria-label={label}
          className="relative w-10 h-10 rounded-full flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A84C]"
          style={{ background: "rgba(255,255,255,0.1)", color: "white" }}>
          <Bell size={18} aria-hidden="true" />
          {unread > 0 && (
            <span aria-hidden="true"
              className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center"
              style={{ background: "#C9A84C", color: "#0C1B33" }}>
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={12} className="p-0 w-[min(22rem,calc(100vw-2rem))] overflow-hidden">
        <div className="px-4 py-3 border-b" style={{ borderColor: "#E8EAED" }}>
          <p className="text-sm font-semibold" style={{ color: "#0C1B33" }}>Updates</p>
        </div>
        {events.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm" style={{ color: "#9CA3AF" }}>No updates yet</p>
        ) : (
          <ul className="max-h-80 overflow-y-auto m-0 p-0 list-none">
            {events.map(e => {
              const { Icon, color, bg } = TONE[e.tone];
              const isNew = e.at > seenAtOpen;
              return (
                <li key={e.id} className="flex items-start gap-3 px-4 py-3 border-b last:border-b-0"
                  style={{ borderColor: "#F3F4F6", background: isNew ? "#FFFDF5" : "white" }}>
                  <span className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: bg }}>
                    <Icon size={14} style={{ color }} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm break-words" style={{ color: "#0C1B33" }}>{e.text}</p>
                    <p className="text-xs mt-0.5" style={{ color: "#9CA3AF" }}>{relativeTime(e.at)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
