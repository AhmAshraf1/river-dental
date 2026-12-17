import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bell, CheckCircle2, Send } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";

/**
 * Dentist notifications. Events are derived from data the portal already loads.
 * Displayed time: the real timestamp when the API has one (applied_at, bookingCreatedAt, material
 * releasedAt, checklist updatedAt, certificate issued_at); otherwise (approval, legacy rows) the moment
 * this browser FIRST noticed that state (persisted in localStorage, in-memory fallback).
 * Unread: for most events it is decided by first-noticed time, not the real time, so an event that
 * happened before the bell was last opened but only arrived afterwards (stale data) still shows as new.
 * application/certificate keep their original rule (real time). On a first-ever visit everything is
 * baselined to "already seen" so a new device is not flooded with unread items.
 */
export interface DentistCandidate {
  id: string; at: number | null; text: string; tone: "info" | "success";
  /** true: unread is decided by the real `at` (legacy rule); false/omitted: by first-noticed time. */
  unreadByAt?: boolean;
}
export interface DentistEvent { id: string; at: number; text: string; tone: "info" | "success"; unreadAt: number }

export interface EventInput {
  application?: { status?: string | null; applied_at?: string | null } | null;
  booking?: {
    bookingId?: string; bookingCreatedAt?: string | null;
    program?: { title?: string | null; status?: string | null };
    concierge?: { visa?: { id: string; item: string; done: boolean; updatedAt?: string | null }[] };
    materials?: { id: string; title: string; released?: boolean; releasedAt?: string | null }[];
  } | null;
  certificate?: { id?: string; issued_at?: string | null; pdf_url?: string | null } | null;
}

export function buildCandidates(i: EventInput): DentistCandidate[] {
  const out: DentistCandidate[] = [];
  const iso = (s?: string | null) => { if (!s) return null; const t = new Date(s).getTime(); return isNaN(t) ? null : t; };
  if (i.application) {
    out.push({ id: "app:applied", at: iso(i.application.applied_at), text: "Application submitted", tone: "info", unreadByAt: true });
    if (i.application.status === "approved") out.push({ id: "app:approved", at: null, text: "Your application was approved", tone: "success" });
  }
  const b = i.booking;
  if (b?.bookingId) {
    out.push({ id: `booking:${b.bookingId}`, at: iso(b.bookingCreatedAt), text: `Booking created: ${b.program?.title ?? "your program"}`, tone: "success" });
    for (const m of b.materials ?? []) if (m.released) out.push({ id: `mat:${m.id}`, at: iso(m.releasedAt), text: `Material released: ${m.title}`, tone: "info" });
    for (const c of b.concierge?.visa ?? []) if (c.done) out.push({ id: `chk:${c.id}`, at: iso(c.updatedAt), text: `Checklist item completed: ${c.item}`, tone: "info" });
  }
  if (i.certificate?.id) {
    out.push({
      id: `cert:${i.certificate.id}`, at: iso(i.certificate.issued_at),
      text: i.certificate.pdf_url ? "Your certificate is ready to download" : "Your certificate was issued (PDF being prepared)", tone: "success",
      unreadByAt: true,
    });
  }
  return out;
}

const memoryStore: Record<string, string> = {};
const seenKey = (userId: string) => `rd_dentist_notif_seen_${userId}`;
const obsKey = (userId: string) => `rd_dentist_notif_obs_${userId}`;

function readRaw(k: string): string | null {
  try { return localStorage.getItem(k); } catch { return memoryStore[k] ?? null; }
}
function writeRaw(k: string, v: string) {
  memoryStore[k] = v;
  try { localStorage.setItem(k, v); } catch { /* in-memory fallback already set */ }
}
function readSeen(userId: string): number {
  const n = Number(readRaw(seenKey(userId)));
  return Number.isFinite(n) && n > 0 ? n : 0;
}
function readObs(userId: string): Record<string, number> {
  try { const o = JSON.parse(readRaw(obsKey(userId)) ?? "{}"); return o && typeof o === "object" ? o : {}; } catch { return {}; }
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
} as const;

export default function NotificationsBell({ userId, candidates }: { userId: string; candidates: DentistCandidate[] }) {
  const [seen, setSeen] = useState<number>(() => readSeen(userId));
  const [obs, setObs] = useState<Record<string, number>>(() => readObs(userId));
  const [open, setOpen] = useState(false);
  const [seenAtOpen, setSeenAtOpen] = useState(0);
  const latest = useRef(0);

  useEffect(() => { setSeen(readSeen(userId)); setObs(readObs(userId)); }, [userId]);

  // Record first-observed time for events not tracked by real time; baseline everything on a first-ever visit.
  useEffect(() => {
    const missing = candidates.filter(c => !(c.unreadByAt && c.at != null) && obs[c.id] == null);
    const firstVisit = readSeen(userId) === 0;
    const now = Date.now();
    if (firstVisit) { writeRaw(seenKey(userId), String(now)); setSeen(now); }
    if (missing.length === 0) return;
    const next = { ...obs };
    for (const c of missing) next[c.id] = now;
    writeRaw(obsKey(userId), JSON.stringify(next));
    setObs(next);
  }, [candidates, userId]); // eslint-disable-line react-hooks/exhaustive-deps

  const events: DentistEvent[] = useMemo(() => {
    const out: DentistEvent[] = [];
    for (const c of candidates) {
      const at = c.at ?? obs[c.id];
      const unreadAt = c.unreadByAt && c.at != null ? c.at : obs[c.id];
      if (typeof at === "number" && typeof unreadAt === "number") out.push({ id: c.id, at, text: c.text, tone: c.tone, unreadAt });
    }
    return out.sort((a, b) => b.at - a.at).slice(0, 20);
  }, [candidates, obs]);

  const unread = useMemo(() => events.filter(e => e.unreadAt > seen).length, [events, seen]);
  latest.current = events.reduce((m, e) => Math.max(m, e.unreadAt), 0);

  const onOpenChange = useCallback((next: boolean) => {
    setOpen(next);
    if (next) {
      setSeenAtOpen(seen);
      const t = Math.max(Date.now(), latest.current);
      writeRaw(seenKey(userId), String(t));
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
              const isNew = e.unreadAt > seenAtOpen;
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
