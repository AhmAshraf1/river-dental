import { useState, useEffect } from "react";
import { useLocation } from "react-router";
import {
  Calendar, CreditCard, BookOpen,
  CheckCircle2, Clock, AlertCircle, Download,
  Award, Shield, Plane, Phone, Briefcase
} from "lucide-react";
import { useApi, apiCall } from "../../../hooks/useApi";
import { supabase } from "../../../lib/supabase";
import { API } from "../../../lib/api";
import ProgramTimeline from "../../components/dentist/ProgramTimeline";
import NotificationsBell, { buildCandidates } from "../../components/dentist/NotificationsBell";
import SupportRequest from "../../components/dentist/SupportRequest";


const TABS = [
  { id: "overview",   label: "Overview",            icon: Calendar   },
  { id: "programs",   label: "My Programs",          icon: Briefcase  },
  { id: "commitment", label: "Clinical Commitment",  icon: Shield     },
  { id: "payment",    label: "Payment",              icon: CreditCard },
  { id: "concierge",  label: "Concierge",            icon: Plane      },
  { id: "materials",  label: "Materials",            icon: BookOpen   },
  { id: "report",     label: "My Report",            icon: Award      },
];

const pathToTab: Record<string, string> = {
  "/dentist":            "overview",
  "/dentist/program":    "overview",
  "/dentist/programs":   "programs",
  "/dentist/commitment": "commitment",
  "/dentist/payment":    "payment",
  "/dentist/concierge":  "concierge",
  "/dentist/materials":  "materials",
  "/dentist/report":     "report",
};

function NoBookingState({ name, applicationStatus }: { name: string; applicationStatus?: string }) {
  const isApproved = applicationStatus === "approved";
  return (
    <div className="max-w-2xl mx-auto">
      <div className="rounded-2xl p-8 mb-6 text-center"
        style={{ background: "linear-gradient(135deg, #0C1B33 0%, #1A3A5C 100%)" }}>
        <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "#C9A84C" }}>
          Welcome to River Dental Training
        </p>
        <h2 className="text-white mb-2" style={{ fontSize: "1.4rem", fontWeight: 700 }}>
          Welcome{name ? `, ${name}` : ""} 👋
        </h2>
        <p className="text-sm" style={{ color: "rgba(255,255,255,0.6)" }}>
          Your portal is ready — you just need an active booking to unlock all features.
        </p>
      </div>

      <div className="rounded-2xl border p-5 sm:p-7 mb-5 text-center" style={{ background: "white", borderColor: "#E8EAED" }}>
        <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5"
          style={{ background: "#FEF3C7" }}>
          <Clock size={28} style={{ color: "#D97706" }} />
        </div>
        <h3 className="mb-2" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.1rem" }}>
          No Active Booking Yet
        </h3>
        <p className="text-sm mb-6 max-w-md mx-auto" style={{ color: "#6B7280", lineHeight: 1.7 }}>
          Once the admin approves your application and creates your booking, your full dashboard will appear here automatically.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-6 text-left">
          {[
            { step: "01", label: "Apply",           desc: "Submit your application",      done: true  },
            { step: "02", label: "Admin Approval",  desc: "Team reviews within 48hrs",    done: isApproved },
            { step: "03", label: "Portal Unlocked", desc: "Booking details appear here",  done: false },
          ].map((s) => (
            <div key={s.step} className="p-4 rounded-xl border"
              style={{ borderColor: s.done ? "#BBF7D0" : "#E8EAED", background: s.done ? "#F0FDF4" : "#F8F9FB" }}>
              <div className="flex items-center gap-2 mb-2">
                <span className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                  style={{ background: s.done ? "#16A34A" : "#E8EAED", color: s.done ? "white" : "#9CA3AF" }}>
                  {s.done ? "✓" : s.step}
                </span>
                <p className="text-xs font-bold" style={{ color: s.done ? "#16A34A" : "#0C1B33" }}>{s.label}</p>
              </div>
              <p className="text-xs" style={{ color: "#9CA3AF" }}>{s.desc}</p>
            </div>
          ))}
        </div>

        <a href="/apply"
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all hover:opacity-90"
          style={{ background: "#1A3A6B", color: "white" }}>
          Apply for a Program
        </a>
      </div>
    </div>
  );
}

/**
 * Opens a certificate PDF in a new tab. The PDF link needs the Bearer token, so a
 * short-lived signed URL is fetched first. The window is opened synchronously (before
 * any await) so popup blockers allow it, then pointed at the URL once it is known.
 * Pass a certId directly, or a bookingId to look the certificate up first.
 */
async function openCertificatePdf(by: { certId?: string; bookingId?: string }): Promise<boolean> {
  const win = window.open("", "_blank");
  if (!win) return false;
  try {
    const { data: { session } } = await supabase.auth.getSession();
    const headers = { Authorization: `Bearer ${session?.access_token ?? ""}` };

    let certId = by.certId;
    if (!certId) {
      const res = await fetch(`${API}/certificates/booking/${by.bookingId}`, { headers });
      if (!res.ok) throw new Error(`certificate ${res.status}`);
      certId = (await res.json())?.id;
    }
    if (!certId) throw new Error("certificate id missing");

    const res = await fetch(`${API}/certificates/${certId}/pdf-url`, { headers });
    if (!res.ok) throw new Error(`pdf-url ${res.status}`);
    const { url } = await res.json();

    win.opener = null;
    win.location.href = url;
    return true;
  } catch {
    win.close();
    return false;
  }
}

type ProgramRow = {
  bookingId: string;
  programTitle: string;
  destination: string;
  dates: string;
  status: string;
  paymentStatus: string;
  startDate: string | null;
  daysUntil: number | null;
  hasCertificate: boolean;
};

const PAST_STATUSES = new Set(["completed", "cancelled"]);

const STATUS_STYLE: Record<string, { bg: string; color: string; label: string }> = {
  pending:   { bg: "#FEF3C7",   color: "#D97706", label: "Pending"   },
  booked:    { bg: "#0E749015", color: "#0E7490", label: "Booked"    },
  active:    { bg: "#F0FDF4",   color: "#16A34A", label: "Active"    },
  completed: { bg: "#0C1B3315", color: "#0C1B33", label: "Completed" },
  cancelled: { bg: "#FEE2E2",   color: "#DC2626", label: "Cancelled" },
};

/** Sorts by startDate; rows with no known date always go last. dir 1 = ascending, -1 = descending. */
const byStartDate = (dir: 1 | -1) => (a: ProgramRow, b: ProgramRow) => {
  if (!a.startDate && !b.startDate) return 0;
  if (!a.startDate) return 1;
  if (!b.startDate) return -1;
  return dir * a.startDate.localeCompare(b.startDate);
};

function ProgramCard({ row, isCurrent, busy, onDownload }: {
  row: ProgramRow;
  isCurrent: boolean;
  busy: boolean;
  onDownload: (bookingId: string) => void;
}) {
  const st = STATUS_STYLE[row.status] ?? { bg: "#E8EAED", color: "#6B7280", label: row.status };
  const showDays = typeof row.daysUntil === "number" && row.daysUntil >= 0;

  return (
    <div className="p-4 sm:p-5 rounded-xl border flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4"
      style={{ borderColor: "#E8EAED", background: "white" }}>
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2 mb-0.5">
          <p className="text-sm font-bold break-words" style={{ color: "#0C1B33" }}>{row.programTitle}</p>
          {isCurrent && (
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
              style={{ background: "#C9A84C25", color: "#8A6D1F" }}>Current</span>
          )}
        </div>
        <p className="text-xs break-words" style={{ color: "#6B7280" }}>{row.destination}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs" style={{ color: "#9CA3AF" }}>
          <span>{row.dates || "Dates TBC"}</span>
          {showDays && (
            <span className="font-semibold" style={{ color: "#0C1B33" }}>
              {row.daysUntil === 0 ? "Today" : `in ${row.daysUntil} day${row.daysUntil === 1 ? "" : "s"}`}
            </span>
          )}
          <span>Payment: {row.paymentStatus || "—"}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end flex-shrink-0">
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full"
          style={{ background: st.bg, color: st.color }}>{st.label}</span>
        {row.hasCertificate && (
          <button onClick={() => onDownload(row.bookingId)} disabled={busy}
            className="flex items-center gap-1.5 text-xs px-3 py-2 min-h-10 sm:min-h-0 rounded-lg font-semibold disabled:opacity-60"
            style={{ background: "#0C1B33", color: "white" }}>
            <Download size={12} /> {busy ? "Opening…" : "Download certificate"}
          </button>
        )}
      </div>
    </div>
  );
}

function MyPrograms({ currentBookingId }: { currentBookingId?: string }) {
  const { data, loading, error, refetch } = useApi<ProgramRow[]>("/bookings/me/all");
  const [busyId,    setBusyId   ] = useState<string | null>(null);
  const [certError, setCertError] = useState<string | null>(null);

  const rows     = data ?? [];
  const upcoming = rows.filter((r) => !PAST_STATUSES.has(r.status)).sort(byStartDate(1));
  const past     = rows.filter((r) =>  PAST_STATUSES.has(r.status)).sort(byStartDate(-1));

  const downloadForBooking = async (bookingId: string) => {
    setBusyId(bookingId);
    setCertError(null);
    const ok = await openCertificatePdf({ bookingId });
    setBusyId(null);
    if (!ok) setCertError("Could not open the certificate. If pop-ups are blocked, allow them for this site and try again.");
  };

  if (loading && !data) return (
    <div className="p-8 text-center text-sm" style={{ color: "#9CA3AF" }}>Loading your programs…</div>
  );

  if (error) return (
    <div className="p-5 rounded-xl border text-center" style={{ borderColor: "#FECACA", background: "#FEF2F2" }}>
      <p className="text-sm mb-3" style={{ color: "#6B7280" }}>Could not load your programs. Please check your connection and try again.</p>
      <button onClick={refetch} className="text-xs font-semibold px-4 py-2 rounded-lg" style={{ background: "#0C1B33", color: "white" }}>
        Try again
      </button>
    </div>
  );

  if (rows.length === 0) return (
    <div className="p-6 sm:p-8 rounded-xl border text-center" style={{ borderColor: "#E8EAED", background: "#F8F9FB" }}>
      <Briefcase size={32} className="mx-auto mb-3" style={{ color: "#C9A84C" }} />
      <h3 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700 }}>No programs yet</h3>
      <p className="text-sm mb-5" style={{ color: "#6B7280" }}>Programs you book will be listed here.</p>
      <a href="/apply"
        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all hover:opacity-90"
        style={{ background: "#1A3A6B", color: "white" }}>
        Apply for a Program
      </a>
    </div>
  );

  const renderGroup = (title: string, list: ProgramRow[], emptyText: string) => (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>{title}</p>
      {list.length === 0 ? (
        <p className="text-sm p-4 rounded-xl border" style={{ borderColor: "#E8EAED", color: "#9CA3AF" }}>{emptyText}</p>
      ) : (
        <div className="space-y-3">
          {list.map((r) => (
            <ProgramCard key={r.bookingId} row={r}
              isCurrent={r.bookingId === currentBookingId}
              busy={busyId === r.bookingId}
              onDownload={downloadForBooking} />
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      {certError && (
        <p className="text-xs p-3 rounded-lg" style={{ background: "#FEF2F2", color: "#DC2626" }}>{certError}</p>
      )}
      {renderGroup("Upcoming & current", upcoming, "No upcoming programs.")}
      {past.length > 0 && renderGroup("Past", past, "")}
    </div>
  );
}

export default function DentistDashboard() {
  const location = useLocation();
  const [tab, setTab] = useState(pathToTab[location.pathname] ?? "overview");
  const { data: me } = useApi<any>("/auth/me");
  const { data: booking, loading: bookingLoading, error } = useApi<any>("/bookings/me");
  const { data: application, loading: applicationLoading } = useApi<any>("/applications/me");

  // Local checklist state for optimistic updates
  const [checklist, setChecklist] = useState<{ id: string; item: string; done: boolean }[]>([]);

  // Certificate — fetched only when report tab opens
  const [cert,        setCert       ] = useState<any>(null);
  const [certLoading, setCertLoading] = useState(false);

  useEffect(() => {
    setTab(pathToTab[location.pathname] ?? "overview");
  }, [location.pathname]);

  // Sync checklist from API response into local state
  useEffect(() => {
    if (booking?.concierge?.visa) {
      setChecklist(booking.concierge.visa);
    }
  }, [booking]);

  useEffect(() => {
    if (!booking?.bookingId) return;
    (async () => {
      setCertLoading(true);
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) { setCertLoading(false); return; }
      try {
        const res = await fetch(`${API}/certificates/booking/${booking.bookingId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setCert(res.ok ? await res.json() : null);
      } catch { setCert(null); }
      finally  { setCertLoading(false); }
    })();
  }, [booking?.bookingId]);

  const downloadCertificate = () => {
    if (cert?.id) openCertificatePdf({ certId: cert.id });
  };

  // Optimistic checklist toggle — updates local state immediately, then calls API
  const toggleChecklist = async (itemId: string, done: boolean) => {
    if (!booking?.bookingId) return;
    // Update local state immediately for instant feedback
    setChecklist(prev =>
      prev.map(c => c.id === itemId ? { ...c, done: !done } : c)
    );
    const res = await apiCall("PUT", `/bookings/${booking.bookingId}/checklist/${itemId}`, { is_done: !done });
    if (!res.ok) {
      // Revert on error
      setChecklist(prev => 
        prev.map(c => c.id === itemId ? { ...c, done: done } : c)
      );
    }
  };

  const loading = bookingLoading || applicationLoading;
  if (loading) return (
    <div className="p-10 text-center text-sm" style={{ color: "#9CA3AF" }}>
      Loading your portal…
    </div>
  );
  
  // 404 = no booking yet → friendly empty state
  if (error === "404" || !booking) {
    // Past programs stay reachable even without an active booking
    if (tab === "programs") return (
      <div className="max-w-4xl mx-auto bg-white rounded-2xl border p-6" style={{ borderColor: "#E8EAED" }}>
        <MyPrograms />
      </div>
    );
    const name = me ? `${me.firstName ?? ""} ${me.lastName ?? ""}`.trim() : "";
    return <NoBookingState name={name} applicationStatus={application?.status} />;
  }
  
  // Other error = network/server problem → show what went wrong
  if (error) return (
    <div className="max-w-md mx-auto mt-20 p-6 rounded-2xl border text-center"
      style={{ borderColor: "#FECACA", background: "#FEF2F2" }}>
      <AlertCircle size={32} className="mx-auto mb-3" style={{ color: "#DC2626" }} />
      <p className="font-semibold mb-1" style={{ color: "#0C1B33" }}>Connection error</p>
      <p className="text-sm mb-3" style={{ color: "#6B7280" }}>
        Could not reach the server. Please check your connection and try again.
      </p>
      <p className="text-xs font-mono p-2 rounded" style={{ background: "#FEE2E2", color: "#DC2626" }}>
        {error}
      </p>
    </div>
  );
  
  const candidates = buildCandidates({ application, booking, certificate: cert });
  const prog     = booking.program;
  const payment  = booking.payment;
  const daysLeft = prog.daysUntil ?? "—";

  return (
    <div className="max-w-4xl mx-auto">
      {/* Welcome Banner */}
      <div
        className="rounded-2xl p-5 sm:p-6 mb-6 flex flex-wrap items-start justify-between gap-4"
        style={{ background: "linear-gradient(135deg, #0C1B33 0%, #1A3A5C 100%)" }}
      >
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: "#C9A84C" }}>Welcome back</p>
          <h2 className="text-white mb-1" style={{ fontSize: "1.3rem", fontWeight: 700 }}>{booking.name}</h2>
          <p className="text-sm" style={{ color: "rgba(255,255,255,0.65)" }}>
            {prog.title} · {prog.destination}
          </p>
        </div>
        <div className="sm:text-right flex-shrink-0 flex items-start gap-3 sm:justify-end">
          {me?.id && <NotificationsBell userId={me.id} candidates={candidates} />}
          <div>
          <div className="px-4 py-1.5 rounded-full text-sm font-bold" style={{ background: "#C9A84C", color: "#0C1B33" }}>
            {daysLeft} Days Until Program
          </div>
          <p className="text-xs mt-1.5" style={{ color: "rgba(255,255,255,0.5)" }}>{prog.dates}</p>
          </div>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          { label: "Program",    val: prog.title,       sub: `${daysLeft} days`,                         color: "#0E7490" },
          { label: "Location",   val: prog.destination, sub: prog.clinic,                                color: "#C9A84C" },
          { label: "Instructor", val: prog.instructor,  sub: "Lead Instructor",                          color: "#7C3AED" },
          { label: "Payment",    val: payment.status,   sub: `$${payment.remaining?.toLocaleString()} remaining`, color: "#16A34A" },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-xl p-4 border" style={{ borderColor: "#E8EAED" }}>
            <p className="text-xs mb-1 uppercase tracking-wider font-semibold" style={{ color: "#9CA3AF" }}>{s.label}</p>
            <p className="text-sm font-bold truncate" style={{ color: s.color }}>{s.val}</p>
            <p className="text-xs truncate" style={{ color: "#9CA3AF" }}>{s.sub}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-2xl border overflow-hidden" style={{ borderColor: "#E8EAED" }}>
        <div className="flex overflow-x-auto border-b" style={{ borderColor: "#E8EAED" }}>
          {TABS.map((t) => {
            const Icon   = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className="flex items-center gap-1.5 px-4 py-3.5 min-h-11 text-xs font-semibold whitespace-nowrap border-b-2 transition-all"
                style={{
                  borderBottomColor: active ? "#C9A84C" : "transparent",
                  color:             active ? "#0C1B33" : "#9CA3AF",
                  background:        active ? "#FFFDF5" : "transparent",
                }}
              >
                <Icon size={13} /> {t.label}
              </button>
            );
          })}
        </div>

        <div className="p-6">
          {/* OVERVIEW */}
          {tab === "overview" && (
            <div className="space-y-5">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="p-5 rounded-xl border" style={{ background: "#F8F9FB", borderColor: "#E8EAED" }}>
                  <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>Program Details</p>
                  {[
                    { label: "Program",     val: prog.title       },
                    { label: "Procedure",   val: prog.subtitle    },
                    { label: "Destination", val: prog.destination },
                    { label: "Clinic",      val: prog.clinic      },
                    { label: "Instructor",  val: prog.instructor  },
                    { label: "Dates",       val: prog.dates       },
                    { label: "Status",      val: prog.status      },
                  ].map((r) => (
                    <div key={r.label} className="flex justify-between py-2 text-sm border-b" style={{ borderColor: "#F3F4F6" }}>
                      <span style={{ color: "#9CA3AF" }}>{r.label}</span>
                      <span className="text-right break-words min-w-0" style={{ color: "#0C1B33", fontWeight: 500 }}>{r.val ?? "—"}</span>
                    </div>
                  ))}
                </div>

                <div className="space-y-4">
                  <div className="p-5 rounded-xl text-center" style={{ background: "linear-gradient(135deg, #0C1B33, #1A3A5C)", color: "white" }}>
                    <p className="text-xs uppercase tracking-wider mb-2" style={{ color: "#C9A84C" }}>Program Countdown</p>
                    <p className="text-5xl font-bold" style={{ color: "#C9A84C" }}>{daysLeft}</p>
                    <p className="text-sm mt-1" style={{ color: "rgba(255,255,255,0.6)" }}>days until departure</p>
                    <p className="text-xs mt-2" style={{ color: "rgba(255,255,255,0.4)" }}>{prog.dates}</p>
                  </div>

                  <div className="p-5 rounded-xl border" style={{ background: "#F8F9FB", borderColor: "#E8EAED" }}>
                    <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>Checklist Progress</p>
                    {/* Uses local checklist state */}
                    {checklist.map((item) => (
                      <button key={item.id}
                        onClick={() => toggleChecklist(item.id, item.done)}
                        className="flex items-center gap-2 py-2.5 lg:py-1.5 min-h-10 lg:min-h-0 text-sm w-full text-left hover:opacity-80 transition-opacity">
                        {item.done
                          ? <CheckCircle2 size={14} style={{ color: "#16A34A", flexShrink: 0 }} />
                          : <Clock        size={14} style={{ color: "#F59E0B", flexShrink: 0 }} />}
                        <span style={{ color: item.done ? "#374151" : "#9CA3AF" }}>{item.item}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <ProgramTimeline application={application} bookingStatus={prog.status} bookingCreatedAt={booking.bookingCreatedAt} checklist={checklist} certificate={cert} />
              <SupportRequest bookingId={booking.bookingId} />
            </div>
          )}

          {/* MY PROGRAMS */}
          {tab === "programs" && <MyPrograms currentBookingId={booking.bookingId} />}

          {/* CLINICAL COMMITMENT */}
          {tab === "commitment" && (
            <div className="space-y-5">
              <div className="p-5 rounded-xl border" style={{ background: "#F8F9FB", borderColor: "#E8EAED" }}>
                <p className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: "#9CA3AF" }}>Case Types Agreed</p>
                <div className="flex flex-wrap gap-2">
                  {(booking.clinicalCommitment?.caseTypes ?? []).map((c: string) => (
                    <span key={c} className="px-3 py-1 rounded-full text-sm font-semibold" style={{ background: "#0E749015", color: "#0E7490" }}>{c}</span>
                  ))}
                </div>
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="p-5 rounded-xl border text-center" style={{ borderColor: "#E8EAED" }}>
                  <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "#9CA3AF" }}>Minimum Case Guarantee</p>
                  <p className="text-4xl font-bold" style={{ color: "#0C1B33" }}>{booking.clinicalCommitment?.minimumCases ?? "—"}</p>
                  <p className="text-xs mt-1" style={{ color: "#9CA3AF" }}>cases (guaranteed in writing)</p>
                </div>
                <div className="p-5 rounded-xl border text-center" style={{ borderColor: "#E8EAED" }}>
                  <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "#9CA3AF" }}>Expected Case Exposure</p>
                  <p className="text-4xl font-bold" style={{ color: "#C9A84C" }}>{booking.clinicalCommitment?.expectedCases ?? "—"}</p>
                  <p className="text-xs mt-1" style={{ color: "#9CA3AF" }}>cases (typical program)</p>
                </div>
              </div>
              {booking.clinicalCommitment?.disclaimer && (
                <div className="p-5 rounded-xl flex gap-3" style={{ background: "#FFF7ED", border: "1px solid #FED7AA" }}>
                  <AlertCircle size={16} className="flex-shrink-0 mt-0.5" style={{ color: "#D97706" }} />
                  <div>
                    <p className="text-sm font-semibold mb-1" style={{ color: "#92400E" }}>Variability Disclaimer</p>
                    <p className="text-sm" style={{ color: "#78350F" }}>{booking.clinicalCommitment.disclaimer}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PAYMENT */}
          {tab === "payment" && (
            <div className="space-y-5">
              <div className="grid sm:grid-cols-3 gap-4">
                {[
                  { label: "Program Total",    val: `$${payment.total?.toLocaleString()}`,     color: "#0C1B33" },
                  { label: "Deposit Paid",     val: `$${payment.deposit?.toLocaleString()}`,   color: "#16A34A" },
                  { label: "Balance Remaining",val: `$${payment.remaining?.toLocaleString()}`, color: "#D97706" },
                ].map((s) => (
                  <div key={s.label} className="p-5 rounded-xl border text-center" style={{ borderColor: "#E8EAED" }}>
                    <p className="text-xs uppercase tracking-wider mb-2" style={{ color: "#9CA3AF" }}>{s.label}</p>
                    <p className="text-2xl font-bold" style={{ color: s.color }}>{s.val}</p>
                  </div>
                ))}
              </div>
              <div className="p-5 rounded-xl border" style={{ background: "#F8F9FB", borderColor: "#E8EAED" }}>
                <p className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: "#9CA3AF" }}>Payment Timeline</p>
                {[
                  { label: "Deposit paid", date: payment.depositDate, done: true,  amount: `$${payment.deposit?.toLocaleString()}`   },
                  { label: "Balance due",  date: payment.dueDate,     done: false, amount: `$${payment.remaining?.toLocaleString()}` },
                ].map((item) => (
                  <div key={item.label} className="flex items-center gap-4 py-3 border-b" style={{ borderColor: "#F3F4F6" }}>
                    <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                      style={{ background: item.done ? "#16A34A15" : "#F59E0B15" }}>
                      {item.done
                        ? <CheckCircle2 size={16} style={{ color: "#16A34A" }} />
                        : <Clock        size={16} style={{ color: "#F59E0B" }} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold" style={{ color: "#0C1B33" }}>{item.label}</p>
                      <p className="text-xs"               style={{ color: "#9CA3AF" }}>{item.date}</p>
                    </div>
                    <p className="font-bold" style={{ color: item.done ? "#16A34A" : "#D97706" }}>{item.amount}</p>
                  </div>
                ))}
              </div>
              {payment.remaining > 0 && (
                <div className="p-5 rounded-xl flex flex-wrap items-start justify-between gap-4" style={{ background: "#FFF7ED", border: "1px solid #FED7AA" }}>
                  <div>
                    <p className="text-sm font-semibold mb-1" style={{ color: "#92400E" }}>Balance Payment Due</p>
                    <p className="text-sm" style={{ color: "#78350F" }}>
                      Remaining balance of <strong>${payment.remaining?.toLocaleString()}</strong> is due by <strong>{payment.dueDate}</strong>.
                    </p>
                  </div>
                  <p className="flex-shrink-0 max-w-xs text-xs font-semibold" style={{ color: "#78350F" }}>
                    Our team will email you the payment details and a secure payment link.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* CONCIERGE */}
          {tab === "concierge" && (
            <div className="space-y-5">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="p-5 rounded-xl border" style={{ background: "#F8F9FB", borderColor: "#E8EAED" }}>
                  <p className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: "#9CA3AF" }}>Visa & Travel Checklist</p>
                  {/* Uses local checklist state with optimistic toggle */}
                  {checklist.map((v) => (
                    <button key={v.id}
                      onClick={() => toggleChecklist(v.id, v.done)}
                      className="flex items-center gap-3 py-2.5 min-h-10 text-sm border-b w-full text-left hover:opacity-80 transition-opacity"
                      style={{ borderColor: "#F3F4F6" }}>
                      <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0"
                        style={{ background: v.done ? "#16A34A15" : "#E8EAED" }}>
                        {v.done
                          ? <CheckCircle2 size={12} style={{ color: "#16A34A" }} />
                          : <span className="w-2 h-2 rounded-full block" style={{ background: "#D1D5DB" }} />}
                      </div>
                      <span style={{ color: v.done ? "#374151" : "#9CA3AF" }}>{v.item}</span>
                      {!v.done && (
                        <span className="ml-auto text-xs px-2 py-0.5 rounded-full"
                          style={{ background: "#FEF3C7", color: "#D97706" }}>Pending</span>
                      )}
                    </button>
                  ))}
                </div>
                <div className="space-y-4">
                  <div className="p-5 rounded-xl border" style={{ borderColor: "#E8EAED" }}>
                    <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>Accommodation</p>
                    <p className="text-sm font-semibold" style={{ color: "#0C1B33" }}>{booking.concierge?.accommodation ?? "—"}</p>
                    <div className="mt-2 space-y-1">
                      <p className="text-xs" style={{ color: "#6B7280" }}>Check-in: <strong style={{ color: "#0C1B33" }}>{booking.concierge?.checkIn ?? "—"}</strong></p>
                      <p className="text-xs" style={{ color: "#6B7280" }}>Check-out: <strong style={{ color: "#0C1B33" }}>{booking.concierge?.checkOut ?? "—"}</strong></p>
                    </div>
                  </div>
                  <div className="p-5 rounded-xl border" style={{ borderColor: "#E8EAED" }}>
                    <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "#9CA3AF" }}>Airport Transfer</p>
                    <p className="text-sm flex items-start gap-2" style={{ color: "#374151" }}>
                      <CheckCircle2 size={14} className="mt-0.5 flex-shrink-0" style={{ color: "#16A34A" }} />
                      {booking.concierge?.transfer ?? "—"}
                    </p>
                  </div>
                  {booking.concierge?.whatsapp && (
                    <div className="p-5 rounded-xl border" style={{ background: "#F0FDF4", borderColor: "#BBF7D0" }}>
                      <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "#166534" }}>24/7 Concierge Line</p>
                      <div className="flex items-center gap-2">
                        <Phone size={16} style={{ color: "#16A34A" }} />
                        <p className="text-sm font-semibold" style={{ color: "#15803D" }}>{booking.concierge.whatsapp}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <SupportRequest bookingId={booking.bookingId} />
            </div>
          )}

          {/* MATERIALS */}
          {tab === "materials" && (
            <div className="space-y-3">
              <p className="text-sm mb-4" style={{ color: "#6B7280" }}>Pre-program materials are released progressively. Download all available documents before arrival.</p>
              {(booking.materials ?? []).map((m: any) => (
                <div key={m.id} className="flex flex-wrap sm:flex-nowrap items-center gap-3 sm:gap-4 p-4 rounded-xl border transition-all"
                  style={{ borderColor: "#E8EAED", background: m.released ? "white" : "#F8F9FB", opacity: m.released ? 1 : 0.6 }}>
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold flex-shrink-0"
                    style={{ background: m.released ? "#0C1B3315" : "#E8EAED", color: m.released ? "#0C1B33" : "#9CA3AF" }}>
                    PDF
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold break-words" style={{ color: m.released ? "#0C1B33" : "#9CA3AF" }}>{m.title}</p>
                    <p className="text-xs" style={{ color: "#9CA3AF" }}>{m.type} · {m.size}</p>
                  </div>
                  {m.released ? (
                    <a href={m.fileUrl} target="_blank" rel="noreferrer"
                      className="flex items-center gap-1.5 text-xs px-3 py-1.5 min-h-10 lg:min-h-0 rounded-lg font-semibold"
                      style={{ background: "#0C1B33", color: "white" }}>
                      <Download size={12} /> Download
                    </a>
                  ) : (
                    <span className="text-xs px-3 py-1.5 rounded-lg" style={{ background: "#E8EAED", color: "#9CA3AF" }}>Not yet available</span>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* REPORT */}
          {tab === "report" && (
            <div>
              {certLoading ? (
                <div className="p-8 text-center text-sm" style={{ color: "#9CA3AF" }}>Loading…</div>
              ) : cert ? (
                <>
                  <div className="p-5 sm:p-8 rounded-xl text-center mb-5" style={{ background: "#F0FDF4", border: "2px solid #BBF7D0" }}>
                    <Award size={40} className="mx-auto mb-3" style={{ color: "#C9A84C" }} />
                    <h3 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700 }}>Certificate of Completion</h3>
                    {(() => {
                      const summary = cert.case_summary ? JSON.parse(cert.case_summary) : {};
                      return (
                        <>
                          <p className="text-xs mb-1" style={{ color: "#9CA3AF" }}>
                            Cert ID: {cert.id?.slice(0, 8).toUpperCase()} · {cert.ce_credits} CE Credits · {summary.actual_cases ?? "—"} Cases
                          </p>
                          <p className="text-xs mb-5" style={{ color: "#9CA3AF" }}>
                            Issued {new Date(cert.issued_at).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}
                          </p>
                        </>
                      );
                    })()}
                    {cert.pdf_url ? (
                      <button onClick={downloadCertificate}
                        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold"
                        style={{ background: "#0C1B33", color: "white" }}>
                        <Download size={14} /> Download Certificate PDF
                      </button>
                    ) : (
                      <p className="text-xs font-semibold" style={{ color: "#B7791F" }}>
                        Your certificate PDF is being prepared. We will email you as soon as it is ready.
                      </p>
                    )}
                  </div>
                  <div className="p-5 rounded-xl border" style={{ borderColor: "#E8EAED", background: "#F8F9FB" }}>
                    <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>What You Received</p>
                    {["Case log summary with procedure codes", `CE certificate (${cert.ce_credits} credits)`, "Instructor evaluation & feedback", "Program completion letter", "Digital badge for LinkedIn"].map((item) => (
                      <div key={item} className="flex items-start gap-2 py-2 text-sm" style={{ color: "#374151" }}>
                        <CheckCircle2 size={14} className="mt-0.5 flex-shrink-0" style={{ color: "#C9A84C" }} /> {item}
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <div className="p-5 sm:p-8 rounded-xl text-center mb-5" style={{ background: "#F8F9FB", border: "2px dashed #E8EAED" }}>
                    <Award size={40} className="mx-auto mb-3" style={{ color: "#C9A84C" }} />
                    <h3 className="mb-2" style={{ color: "#0C1B33", fontWeight: 700 }}>Post-Program Report</h3>
                    <p className="text-sm" style={{ color: "#9CA3AF" }}>
                      Your case log summary, CE documentation, and completion certificate will appear here within 72 hours of program completion.
                    </p>
                    <div className="inline-flex items-center gap-2 mt-4 px-4 py-2 rounded-full text-xs font-semibold" style={{ background: "#FEF3C7", color: "#D97706" }}>
                      <Clock size={12} /> Program not yet completed{typeof daysLeft === "number" ? ` — ${daysLeft} days remaining` : ""}
                    </div>
                  </div>
                  <div className="p-5 rounded-xl border" style={{ borderColor: "#E8EAED", background: "#F8F9FB" }}>
                    <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "#9CA3AF" }}>What You'll Receive</p>
                    {["Case log summary with procedure codes", "CE certificate (ADA recognized)", "Instructor evaluation & feedback", "Program completion letter", "Digital badge for LinkedIn"].map((item) => (
                      <div key={item} className="flex items-start gap-2 py-2 text-sm" style={{ color: "#374151" }}>
                        <CheckCircle2 size={14} className="mt-0.5 flex-shrink-0" style={{ color: "#C9A84C" }} /> {item}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}