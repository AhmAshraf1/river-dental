import { useState, useMemo } from "react";
import { useLocation, useNavigate } from "react-router";
import { Download, AlertCircle } from "lucide-react";
import { useApi } from "../../../hooks/useApi";
import { supabase } from "../../../lib/supabase";
import { API } from "../../../lib/api";
import { toCsv, downloadCsv, localDateStamp, type CsvColumn } from "../../../lib/csv";


type CertMap = Record<string, string>;

interface CertRecord {
  bookingId: string;
  certificateId: string;
  issuedAt: string;
  ceCredits: number;
}

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  "Booked":                   { bg: "#C9A84C20",  text: "#C9A84C" },
  "Pending":                  { bg: "#F3F4F6",    text: "#9CA3AF" },
  "Completed":                { bg: "#16A34A15",  text: "#16A34A" },
  "Certified":                { bg: "#16A34A15",  text: "#16A34A" },
  "Partial — Refund Pending": { bg: "#FEF2F215",  text: "#DC2626" },
};

const TABS = ["Overview", "Cohorts", "Completions", "Reports"];

const TAB_PATHS: Record<string, string> = {
  Overview:    "/dso",
  Cohorts:     "/dso/cohorts",
  Completions: "/dso/completions",
  Reports:     "/dso/reports",
};

const pathToTab: Record<string, string> = Object.fromEntries(
  Object.entries(TAB_PATHS).map(([tab, path]) => [path, tab]),
);

const slugify = (text: string) =>
  text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "cohort";

export default function DSODashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const tab = pathToTab[location.pathname.replace(/\/+$/, "") || "/"] ?? "Overview";

  const [pdfBusy,  setPdfBusy ] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const { data: profile, loading: profileLoading, error: profileError } = useApi<any>("/dso/profile");
  const { data: cohorts, loading: cohortsLoading } = useApi<any[]>("/dso/cohorts");
  const { data: certRecords } = useApi<CertRecord[]>("/dso/certificates");

  const certMap: CertMap = useMemo(
    () => Object.fromEntries((certRecords ?? []).map((c) => [c.bookingId, c.certificateId])),
    [certRecords],
  );
  const certByBooking = useMemo(
    () => new Map((certRecords ?? []).map((c) => [c.bookingId, c])),
    [certRecords],
  );

  // The PDF link needs the Bearer token, so fetch a short-lived signed URL first
  // The tab is opened synchronously in the click handler (popup blockers reject
  // window.open after an await), then pointed at the signed URL once it arrives.
  const openCertificatePdf = async (certId: string) => {
    setPdfBusy(certId);
    setPdfError(null);
    const win = window.open("", "_blank");
    if (win) win.opener = null;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`${API}/certificates/${certId}/pdf-url`, {
        headers: { Authorization: `Bearer ${session?.access_token ?? ""}` },
      });
      const json = res.ok ? await res.json() : null;
      if (!json?.url) throw new Error("no url");
      if (win) win.location.href = json.url;
      else window.location.assign(json.url);
    } catch {
      win?.close();
      setPdfError("Could not open the certificate. Please try again.");
    } finally {
      setPdfBusy(null);
    }
  };

  const downloadCohortCsv = (cohort: any) => {
    const associates: any[] = cohort.associates ?? [];
    const hasEmail = associates.some((a) => a.email);
    const columns: CsvColumn[] = [
      { key: "name",       label: "Associate" },
      ...(hasEmail ? [{ key: "email", label: "Email" }] : []),
      { key: "status",     label: "Status" },
      { key: "completion", label: "Completion" },
      { key: "cases",      label: "Cases Completed" },
      { key: "certified",  label: "Certificate Issued" },
      { key: "issuedOn",   label: "Certificate Date" },
    ];
    const rows = associates.map((a) => {
      const cert = a.bookingId ? certByBooking.get(a.bookingId) : undefined;
      return {
        name:       a.name,
        email:      a.email ?? "",
        status:     a.status ?? "",
        completion: a.completion ?? "",
        cases:      a.cases ?? "",
        certified:  cert ? "Yes" : "No",
        issuedOn:   cert ? localDateStamp(new Date(cert.issuedAt)) : "",
      };
    });
    const filename = `river-dental-${slugify(`${cohort.program} ${cohort.dates ?? ""}`)}-${localDateStamp()}.csv`;
    downloadCsv(filename, toCsv(rows, columns));
  };

  const loading = profileLoading || cohortsLoading;

  if (loading) return (
    <div className="p-10 text-center text-sm" style={{ color: "#9CA3AF" }}>
      Loading DSO portal…
    </div>
  );
  
  if (!profile || !cohorts) return (
    <div className="max-w-md mx-auto mt-20 p-6 rounded-2xl border text-center"
      style={{ borderColor: "#FECACA", background: "#FEF2F2" }}>
      <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4"
        style={{ background: "#FEE2E2" }}>
        <AlertCircle size={22} style={{ color: "#DC2626" }} />
      </div>
      <p className="font-semibold mb-1" style={{ color: "#0C1B33" }}>DSO profile not found</p>
      <p className="text-sm mb-4" style={{ color: "#6B7280" }}>
        {profileError === "404"
          ? "No DSO organisation is linked to this account. Contact the admin team to set one up."
          : "Could not connect to the server. Please check your connection and try again."}
      </p>
    </div>
  );

  const allAssociates = cohorts.flatMap((c) => c.associates);
  const booked    = allAssociates.filter((a: any) => a.status === "Booked" || a.status === "Pending").length;
  const certified = allAssociates.filter((a: any) => a.status === "Completed" || a.completion === "Certified").length;

  return (
    <div className="max-w-5xl mx-auto">
      {/* Header */}
      <div className="rounded-2xl p-5 sm:p-6 mb-6 flex items-start justify-between gap-4"
        style={{ background: "linear-gradient(135deg, #0C1B33 0%, #1A3A5C 100%)" }}>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider mb-1" style={{ color: "#C9A84C" }}>DSO Account</p>
          <h2 className="text-white mb-1" style={{ fontSize: "1.3rem", fontWeight: 700 }}>{profile.name}</h2>
          <p className="text-sm break-all" style={{ color: "rgba(255,255,255,0.55)" }} title={`${profile.contact} · ${profile.email}`}>{profile.contact} · {profile.email}</p>
        </div>
        <div className="flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center text-lg font-bold"
          style={{ background: "#C9A84C", color: "#0C1B33" }}>
          {profile.logo}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-4 gap-4 mb-6">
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
        <div className="flex overflow-x-auto border-b" style={{ borderColor: "#E8EAED" }}>
          {TABS.map((t) => (
            <button key={t} onClick={() => navigate(TAB_PATHS[t])}
              className="px-4 sm:px-5 py-3.5 min-h-11 text-sm font-semibold whitespace-nowrap border-b-2 transition-all"
              style={{
                borderBottomColor: tab === t ? "#C9A84C" : "transparent",
                color:             tab === t ? "#0C1B33" : "#9CA3AF",
                background:        tab === t ? "#FFFDF5" : "transparent",
              }}>
              {t}
            </button>
          ))}
        </div>

        <div className="p-6">
          {/* Overview */}
          {tab === "Overview" && (
            <div className="space-y-5">
              {cohorts.map((cohort: any) => {
                const completed = cohort.associates.filter((a: any) => a.status === "Completed").length;
                return (
                  <div key={cohort.id} className="rounded-xl border overflow-hidden" style={{ borderColor: "#E8EAED" }}>
                    <div className="px-5 py-3 flex items-center justify-between" style={{ background: "#F8F9FB" }}>
                      <div>
                        <p className="text-sm font-bold" style={{ color: "#0C1B33" }}>{cohort.program}</p>
                        <p className="text-xs" style={{ color: "#9CA3AF" }}>{cohort.destination} · {cohort.dates}</p>
                      </div>
                      <span className="text-xs px-3 py-1 rounded-full font-semibold"
                        style={{
                          background: completed === cohort.associates.length ? "#16A34A15" : "#C9A84C20",
                          color:      completed === cohort.associates.length ? "#16A34A"   : "#C9A84C",
                        }}>
                        {completed}/{cohort.associates.length} completed
                      </span>
                    </div>
                    <div className="divide-y" style={{ borderColor: "#F3F4F6" }}>
                      {cohort.associates.map((a: any) => {
                        const sc = STATUS_COLORS[a.status] ?? STATUS_COLORS["Pending"];
                        return (
                          <div key={a.name} className="flex flex-wrap items-center px-4 sm:px-5 py-3.5 gap-x-4 gap-y-2">
                            <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                              style={{ background: "#0C1B3315", color: "#0C1B33" }}>
                              {a.name.split(" ").slice(1).map((n: string) => n[0]).join("").slice(0, 2)}
                            </div>
                            <p className="flex-1 min-w-0 text-sm font-semibold break-words" style={{ color: "#0C1B33" }}>{a.name}</p>
                            {a.cases != null && <p className="text-xs" style={{ color: "#6B7280" }}>{a.cases} cases</p>}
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

          {/* Cohorts */}
          {tab === "Cohorts" && (
            <div className="space-y-6">
              {cohorts.map((cohort: any) => (
                <div key={cohort.id} className="rounded-xl border" style={{ borderColor: "#E8EAED" }}>
                  <div className="p-5 border-b" style={{ borderColor: "#F3F4F6", background: "#F8F9FB" }}>
                    <h3 className="text-base" style={{ color: "#0C1B33", fontWeight: 700 }}>{cohort.program}</h3>
                    <p className="text-sm mt-0.5" style={{ color: "#9CA3AF" }}>{cohort.destination} · {cohort.dates}</p>
                  </div>
                  <div className="p-5">
                    <div className="flex flex-wrap gap-2 mb-4">
                      {cohort.associates.map((a: any) => {
                        const sc = STATUS_COLORS[a.status] ?? STATUS_COLORS["Pending"];
                        return (
                          <div key={a.name} className="flex items-center gap-2 px-3 py-2 rounded-lg border" style={{ borderColor: "#E8EAED" }}>
                            <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold"
                              style={{ background: "#0C1B3315", color: "#0C1B33" }}>
                              {a.name.split(" ").slice(1).map((n: string) => n[0]).join("").slice(0, 2)}
                            </div>
                            <span className="text-xs font-medium" style={{ color: "#374151" }}>{a.name}</span>
                            <span className="text-xs px-2 py-0.5 rounded-full font-semibold" style={{ background: sc.bg, color: sc.text }}>
                              {a.status}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    <button onClick={() => downloadCohortCsv(cohort)} disabled={cohort.associates.length === 0}
                      className="text-xs px-4 py-2 min-h-10 lg:min-h-0 rounded-lg font-semibold flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                      style={{ background: "#0C1B33", color: "white" }}>
                      <Download size={11} /> Download Report
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Completions */}
          {tab === "Completions" && (
            <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "#E8EAED" }}>
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr style={{ background: "#F8F9FB" }}>
                    {["Associate", "Program", "Dates", "Cases", "Completion", "Certificate"].map((h) => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "#9CA3AF" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cohorts.flatMap((c: any) =>
                    c.associates.map((a: any) => {
                      const sc     = STATUS_COLORS[a.completion ?? a.status] ?? STATUS_COLORS["Pending"];
                      const certId = a.bookingId ? certMap[a.bookingId] : undefined;
                      return (
                        <tr key={`${c.id}-${a.name}`} className="border-t" style={{ borderColor: "#F3F4F6" }}>
                          <td className="px-4 py-3.5 font-semibold" style={{ color: "#0C1B33" }}>{a.name}</td>
                          <td className="px-4 py-3.5" style={{ color: "#6B7280" }}>{c.program}</td>
                          <td className="px-4 py-3.5" style={{ color: "#6B7280" }}>{c.dates}</td>
                          <td className="px-4 py-3.5 font-semibold" style={{ color: "#0C1B33" }}>{a.cases ?? "—"}</td>
                          <td className="px-4 py-3.5">
                            <span className="px-2.5 py-1 rounded-full text-xs font-semibold" style={{ background: sc.bg, color: sc.text }}>
                              {a.completion ?? a.status}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            {a.completion === "Certified" && certId ? (
                              <button onClick={() => openCertificatePdf(certId)} disabled={pdfBusy === certId}
                                className="flex w-fit items-center gap-1 text-xs px-3 py-1.5 min-h-10 lg:min-h-0 rounded-lg font-semibold disabled:opacity-60"
                                style={{ background: "#0C1B33", color: "white" }}>
                                <Download size={11} /> {pdfBusy === certId ? "Opening…" : "PDF"}
                              </button>
                            ) : a.completion === "Certified" ? (
                              <span className="text-xs" style={{ color: "#9CA3AF" }}>Generating…</span>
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
          )}
          {tab === "Completions" && pdfError && (
            <p role="alert" className="mt-3 text-xs font-semibold" style={{ color: "#DC2626" }}>{pdfError}</p>
          )}

          {/* Reports */}
          {tab === "Reports" && (
            <div>
              <p className="text-sm mb-5" style={{ color: "#6B7280" }}>
                Download PDF reports for individual associates or full cohorts.
              </p>
              {cohorts.map((c: any) => (
                <div key={c.id} className="flex flex-wrap sm:flex-nowrap items-center gap-3 sm:gap-4 p-4 rounded-xl border bg-white mb-3" style={{ borderColor: "#E8EAED" }}>
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold flex-shrink-0"
                    style={{ background: "#0C1B3315", color: "#0C1B33" }}>PDF</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold break-words" style={{ color: "#0C1B33" }}>{c.program} — {c.destination}</p>
                    <p className="text-xs" style={{ color: "#9CA3AF" }}>{c.associates.length} associates · {c.dates}</p>
                  </div>
                  <button onClick={() => downloadCohortCsv(c)} disabled={c.associates.length === 0}
                    className="flex items-center gap-1.5 text-xs px-4 py-2 min-h-10 lg:min-h-0 rounded-lg font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
                    style={{ background: "#0C1B33", color: "white" }}>
                    <Download size={12} /> Download
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}