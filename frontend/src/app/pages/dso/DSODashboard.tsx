import { useState, useEffect } from "react";
import { Download } from "lucide-react";
import { DSO_PROFILE } from "../../data/mockData";
import { supabase } from "../../../lib/supabase";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:3001";
const dso  = DSO_PROFILE;

// ── Normalised associate shape ─────────────────────────────────────────────
// DSO_PROFILE.cohorts has two array shapes (cases: null vs cases: number).
// Flattening them produces a union that TypeScript can't narrow safely.
// This interface collapses both into a single consistent type.
interface Associate {
  name:       string;
  status:     string;
  cases:      number | null;
  completion: string | null;
  bookingId?: string;          // present once Phase 5 API replaces mock
}

interface Cohort {
  id:          string;
  program:     string;
  destination: string;
  dates:       string;
  associates:  Associate[];
}

// Cast once at the top — every consumer below works with Associate[]
const cohorts = dso.cohorts as unknown as Cohort[];

// ── Cert ID map: bookingId → certificate UUID ──────────────────────────────
type CertMap = Record<string, string>;

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  "Booked":                   { bg: "#C9A84C20",  text: "#C9A84C" },
  "Pending":                  { bg: "#F3F4F6",    text: "#9CA3AF" },
  "Completed":                { bg: "#16A34A15",  text: "#16A34A" },
  "Certified":                { bg: "#16A34A15",  text: "#16A34A" },
  "Partial — Refund Pending": { bg: "#FEF2F215",  text: "#DC2626" },
};

const TABS = ["Overview", "Cohorts", "Completions", "Reports"];

export default function DSODashboard() {
  const [tab,     setTab    ] = useState("Overview");
  const [certMap, setCertMap] = useState<CertMap>({});

  // ── Fetch cert IDs for all certified associates when Completions opens ───
  useEffect(() => {
    if (tab !== "Completions") return;

    const certifiedBookingIds = cohorts
      .flatMap((c) => c.associates)
      .filter((a): a is Associate & { bookingId: string } =>
        a.completion === "Certified" && !!a.bookingId
      )
      .map((a) => a.bookingId);

    if (certifiedBookingIds.length === 0) return;

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      const token = session?.access_token;
      if (!token) return;

      const results = await Promise.allSettled(
        certifiedBookingIds.map((bookingId) =>
          fetch(`${API}/certificates/booking/${bookingId}`, {
            headers: { Authorization: `Bearer ${token}` },
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((cert: { id: string } | null) =>
              cert ? { bookingId, certId: cert.id } : null
            )
            .catch(() => null)
        )
      );

      const map: CertMap = {};
      for (const r of results) {
        if (r.status === "fulfilled" && r.value) {
          map[r.value.bookingId] = r.value.certId;
        }
      }
      setCertMap(map);
    });
  }, [tab]);

  const allAssociates = cohorts.flatMap((c) => c.associates);
  const booked    = allAssociates.filter((a) => a.status === "Booked" || a.status === "Pending").length;
  const certified = allAssociates.filter((a) => a.status === "Completed" || a.completion === "Certified").length;

  return (
    <div className="max-w-5xl mx-auto">
      {/* Header Card */}
      <div
        className="rounded-2xl p-6 mb-6 flex items-start justify-between gap-4"
        style={{ background: "linear-gradient(135deg, #0C1B33 0%, #1A3A5C 100%)" }}
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: "#C9A84C" }}>DSO Account</p>
          <h2 className="text-white mb-1" style={{ fontSize: "1.3rem", fontWeight: 700 }}>{dso.name}</h2>
          <p className="text-sm" style={{ color: "rgba(255,255,255,0.55)" }}>{dso.contact} · {dso.email}</p>
        </div>
        <div
          className="flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center text-lg font-bold"
          style={{ background: "#C9A84C", color: "#0C1B33" }}
        >
          {dso.logo}
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          { label: "Total Associates",  val: allAssociates.length, color: "#0C1B33" },
          { label: "Active Cohorts",    val: cohorts.length,       color: "#C9A84C" },
          { label: "Upcoming / Booked", val: booked,               color: "#0E7490" },
          { label: "Certified",         val: certified,            color: "#16A34A" },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-xl p-4 border" style={{ borderColor: "#E8EAED" }}>
            <p className="text-xs uppercase tracking-wider mb-1 font-semibold" style={{ color: "#9CA3AF" }}>{s.label}</p>
            <p className="text-2xl font-bold" style={{ color: s.color }}>{s.val}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-2xl border overflow-hidden" style={{ borderColor: "#E8EAED" }}>
        <div className="flex border-b" style={{ borderColor: "#E8EAED" }}>
          {TABS.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className="px-5 py-3.5 text-sm font-semibold border-b-2 transition-all"
              style={{
                borderBottomColor: tab === t ? "#C9A84C" : "transparent",
                color:             tab === t ? "#0C1B33" : "#9CA3AF",
                background:        tab === t ? "#FFFDF5" : "transparent",
              }}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="p-6">
          {/* ── Overview ── */}
          {tab === "Overview" && (
            <div className="space-y-5">
              {cohorts.map((cohort) => {
                const completed = cohort.associates.filter((a) => a.status === "Completed").length;
                return (
                  <div key={cohort.id} className="rounded-xl border overflow-hidden" style={{ borderColor: "#E8EAED" }}>
                    <div className="px-5 py-3 flex items-center justify-between" style={{ background: "#F8F9FB" }}>
                      <div>
                        <p className="text-sm font-bold" style={{ color: "#0C1B33" }}>{cohort.program}</p>
                        <p className="text-xs" style={{ color: "#9CA3AF" }}>{cohort.destination} · {cohort.dates}</p>
                      </div>
                      <span
                        className="text-xs px-3 py-1 rounded-full font-semibold"
                        style={{
                          background: completed === cohort.associates.length ? "#16A34A15" : "#C9A84C20",
                          color:      completed === cohort.associates.length ? "#16A34A"   : "#C9A84C",
                        }}
                      >
                        {completed}/{cohort.associates.length} completed
                      </span>
                    </div>
                    <div className="divide-y" style={{ borderColor: "#F3F4F6" }}>
                      {cohort.associates.map((a) => {
                        const sc = STATUS_COLORS[a.status] ?? STATUS_COLORS["Pending"];
                        return (
                          <div key={a.name} className="flex items-center px-5 py-3.5 gap-4">
                            <div
                              className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                              style={{ background: "#0C1B3315", color: "#0C1B33" }}
                            >
                              {a.name.split(" ").slice(1).map((n) => n[0]).join("").slice(0, 2)}
                            </div>
                            <p className="flex-1 text-sm font-semibold" style={{ color: "#0C1B33" }}>{a.name}</p>
                            {a.cases != null && (
                              <p className="text-xs" style={{ color: "#6B7280" }}>{a.cases} cases</p>
                            )}
                            <span className="text-xs px-2.5 py-1 rounded-full font-semibold" style={{ background: sc.bg, color: sc.text }}>
                              {a.status}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ── Cohorts ── */}
          {tab === "Cohorts" && (
            <div className="space-y-6">
              {cohorts.map((cohort) => (
                <div key={cohort.id} className="rounded-xl border" style={{ borderColor: "#E8EAED" }}>
                  <div className="p-5 border-b" style={{ borderColor: "#F3F4F6", background: "#F8F9FB" }}>
                    <h3 className="text-base" style={{ color: "#0C1B33", fontWeight: 700 }}>{cohort.program}</h3>
                    <p className="text-sm mt-0.5" style={{ color: "#9CA3AF" }}>{cohort.destination} · {cohort.dates}</p>
                  </div>
                  <div className="p-5">
                    <div className="flex flex-wrap gap-2 mb-4">
                      {cohort.associates.map((a) => {
                        const sc = STATUS_COLORS[a.status] ?? STATUS_COLORS["Pending"];
                        return (
                          <div key={a.name} className="flex items-center gap-2 px-3 py-2 rounded-lg border" style={{ borderColor: "#E8EAED" }}>
                            <div
                              className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold"
                              style={{ background: "#0C1B3315", color: "#0C1B33" }}
                            >
                              {a.name.split(" ").slice(1).map((n) => n[0]).join("").slice(0, 2)}
                            </div>
                            <span className="text-xs font-medium" style={{ color: "#374151" }}>{a.name}</span>
                            <span className="text-xs px-2 py-0.5 rounded-full font-semibold" style={{ background: sc.bg, color: sc.text }}>
                              {a.status}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex gap-2">
                      <button className="text-xs px-4 py-2 rounded-lg font-semibold" style={{ background: "#0C1B3310", color: "#0C1B33" }}>
                        View Details
                      </button>
                      <button className="text-xs px-4 py-2 rounded-lg font-semibold flex items-center gap-1.5" style={{ background: "#0C1B33", color: "white" }}>
                        <Download size={11} /> Download Report
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ── Completions ── */}
          {tab === "Completions" && (
            <div>
              <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "#E8EAED" }}>
                <table className="w-full text-sm">
                  <thead>
                    <tr style={{ background: "#F8F9FB" }}>
                      {["Associate", "Program", "Program Dates", "Cases", "Completion", "Certificate"].map((h) => (
                        <th
                          key={h}
                          className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider"
                          style={{ color: "#9CA3AF" }}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {cohorts.flatMap((c) =>
                      c.associates.map((a: Associate) => {
                        const sc     = STATUS_COLORS[a.completion ?? a.status] ?? STATUS_COLORS["Pending"];
                        const certId = a.bookingId ? certMap[a.bookingId] : undefined;

                        return (
                          <tr key={`${c.id}-${a.name}`} className="border-t" style={{ borderColor: "#F3F4F6" }}>
                            <td className="px-4 py-3.5 font-semibold" style={{ color: "#0C1B33" }}>{a.name}</td>
                            <td className="px-4 py-3.5"               style={{ color: "#6B7280" }}>{c.program}</td>
                            <td className="px-4 py-3.5"               style={{ color: "#6B7280" }}>{c.dates}</td>
                            <td className="px-4 py-3.5 font-semibold" style={{ color: "#0C1B33" }}>{a.cases ?? "—"}</td>
                            <td className="px-4 py-3.5">
                              <span
                                className="px-2.5 py-1 rounded-full text-xs font-semibold"
                                style={{ background: sc.bg, color: sc.text }}
                              >
                                {a.completion ?? a.status}
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              {a.completion === "Certified" && certId ? (
                                <a
                                  href={`${API}/certificates/${certId}/pdf`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg font-semibold"
                                  style={{ background: "#0C1B33", color: "white" }}
                                >
                                  <Download size={11} /> PDF
                                </a>
                              ) : a.completion === "Certified" ? (
                                <span className="text-xs" style={{ color: "#9CA3AF" }}>Generating...</span>
                              ) : (
                                <span className="text-xs" style={{ color: "#9CA3AF" }}>Not issued</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── Reports ── */}
          {tab === "Reports" && (
            <div>
              <p className="text-sm mb-5" style={{ color: "#6B7280" }}>
                Download PDF reports for individual associates or full cohorts for HR, credentialing, and performance tracking.
              </p>
              <div className="space-y-3">
                {[
                  { title: "Full Organization Report",            sub: "All associates — all programs",     date: "Generated Feb 10, 2026" },
                  { title: "Implant Placement Cohort — Jan 2026", sub: "3 associates · Medellín, Colombia", date: "Generated Jan 25, 2026" },
                  { title: "Associate Report: Dr. Alex Rivera",   sub: "Certified · 8 cases",              date: "Generated Jan 25, 2026" },
                  { title: "Associate Report: Dr. Priya Nair",    sub: "Certified · 7 cases",              date: "Generated Jan 25, 2026" },
                ].map((r) => (
                  <div key={r.title} className="flex items-center gap-4 p-4 rounded-xl border bg-white" style={{ borderColor: "#E8EAED" }}>
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold flex-shrink-0"
                      style={{ background: "#0C1B3315", color: "#0C1B33" }}
                    >
                      PDF
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-semibold" style={{ color: "#0C1B33" }}>{r.title}</p>
                      <p className="text-xs"               style={{ color: "#9CA3AF" }}>{r.sub} · {r.date}</p>
                    </div>
                    <button
                      className="flex items-center gap-1.5 text-xs px-4 py-2 rounded-lg font-semibold"
                      style={{ background: "#0C1B33", color: "white" }}
                    >
                      <Download size={12} /> Download
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}