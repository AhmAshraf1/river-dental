import { useState } from "react";
import { useApi, apiCall } from "../../../hooks/useApi";
import ReasonDialog from "../../components/ui/ReasonDialog";

type Tab = "route" | "proposals" | "projects" | "earnings";

const TABS: { id: Tab; label: string }[] = [
  { id: "route",     label: "Route Requests" },
  { id: "proposals", label: "Proposals" },
  { id: "projects",  label: "Projects" },
  { id: "earnings",  label: "Earnings" },
];

const PILL: Record<string, { bg: string; text: string }> = {
  pending_admin_review: { bg: "#FEF3C7", text: "#D97706" },
  sent_to_applicant:    { bg: "#EFF6FF", text: "#2563EB" },
  accepted:             { bg: "#16A34A15", text: "#16A34A" },
  rejected_by_admin:    { bg: "#FEF2F2", text: "#DC2626" },
  withdrawn:            { bg: "#F3F4F6", text: "#6B7280" },
  awaiting_admin:       { bg: "#FEF3C7", text: "#D97706" },
  awaiting_applicant:   { bg: "#EFF6FF", text: "#2563EB" },
  confirmed:            { bg: "#16A34A15", text: "#16A34A" },
  completed:            { bg: "#0C1B3315", text: "#0C1B33" },
  cancelled:            { bg: "#FEF2F2", text: "#DC2626" },
  declined:             { bg: "#FEF2F2", text: "#DC2626" },
  expired:              { bg: "#F3F4F6", text: "#6B7280" },
  pending:              { bg: "#FEF3C7", text: "#D97706" },
  paid:                 { bg: "#16A34A15", text: "#16A34A" },
};

const one = (v: any) => (Array.isArray(v) ? v[0] : v);
const label = (s: string) => s.replace(/_/g, " ");

function Pill({ value }: { value: string }) {
  const c = PILL[value] ?? { bg: "#F3F4F6", text: "#6B7280" };
  return (
    <span className="text-xs px-2.5 py-1 rounded-full font-semibold capitalize" style={{ background: c.bg, color: c.text }}>
      {label(value)}
    </span>
  );
}

function Table({ heads, children, empty }: { heads: string[]; children: React.ReactNode; empty?: string }) {
  const rows = Array.isArray(children) ? children.length : children ? 1 : 0;
  if (!rows) return <div className="p-8 text-center text-sm" style={{ color: "#9CA3AF" }}>{empty ?? "Nothing here yet."}</div>;
  return (
    <div className="overflow-x-auto rounded-xl border bg-white" style={{ borderColor: "#E8EAED" }}>
      <table className="w-full min-w-[720px] text-sm">
        <thead>
          <tr style={{ background: "#F8F9FB" }}>
            {heads.map((h) => (
              <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "#9CA3AF" }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

const btn = (bg: string, color: string) => ({ background: bg, color } as const);

export default function AdminProviderPipeline() {
  const [tab, setTab] = useState<Tab>("route");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const { data: leads }                  = useApi<any[]>("/admin/leads?status=approved");
  const { data: providers }              = useApi<any[]>("/admin/providers");
  const { data: proposals, refetch: rProposals } = useApi<any[]>("/admin/proposals");
  const { data: projects,  refetch: rProjects }  = useApi<any[]>("/admin/projects");
  const { data: earnings,  refetch: rEarnings }  = useApi<any[]>("/admin/earnings");

  const [leadId, setLeadId] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [reasonFor, setReasonFor] = useState<{ kind: "cancel" | "reject"; id: string } | null>(null);

  const act = async (key: string, method: "POST" | "PUT", path: string, body?: object, after?: () => void, ok?: string) => {
    setBusy(key); setMsg(null);
    const res = await apiCall(method, path, body);
    setBusy(null);
    if (res.ok) { setMsg(ok ?? "Done."); after?.(); } else setMsg(res.error ?? "Action failed.");
    return res.ok;
  };

  const refreshAll = () => { rProposals(); rProjects(); rEarnings(); };

  const route = () =>
    act("route", "POST", `/admin/applications/${leadId}/route-to-providers`, { provider_ids: picked },
      () => { setPicked([]); setLeadId(""); }, "Request routed. Providers were notified by email.");

  const cancelProject = (id: string) => setReasonFor({ kind: "cancel", id });

  return (
    <div className="p-0 sm:p-6 max-w-6xl mx-auto">
      <h1 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.4rem" }}>Provider Pipeline</h1>
      <p className="text-sm mb-5" style={{ color: "#9CA3AF" }}>
        Route approved leads to providers, review their proposals, then confirm and complete projects.
      </p>

      <div className="flex gap-2 mb-4 flex-wrap">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => { setTab(t.id); setMsg(null); }}
            className="px-4 py-2 min-h-10 lg:min-h-0 rounded-lg text-xs font-semibold"
            style={tab === t.id ? btn("#0C1B33", "white") : btn("#F3F4F6", "#6B7280")}>
            {t.label}
          </button>
        ))}
      </div>

      {msg && (
        <div className="mb-4 p-3 rounded-lg text-xs" style={{ background: "#F8F9FB", border: "1px solid #E8EAED", color: "#374151" }}>{msg}</div>
      )}

      {tab === "route" && (
        <div className="p-5 rounded-xl border bg-white" style={{ borderColor: "#E8EAED" }}>
          <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "#9CA3AF" }}>1. Approved lead</p>
          <select aria-label="Approved lead" value={leadId} onChange={(e) => setLeadId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border text-sm mb-5" style={{ borderColor: "#E8EAED" }}>
            <option value="">Select a lead…</option>
            {(leads ?? []).map((l) => (
              <option key={l.id} value={l.id}>
                {l.first_name} {l.last_name} · {l.procedure_interest ?? "—"} · {l.country ?? "—"}
              </option>
            ))}
          </select>

          <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: "#9CA3AF" }}>2. Providers</p>
          <div className="grid sm:grid-cols-2 gap-2 mb-5">
            {(providers ?? []).length === 0 && <p className="text-xs" style={{ color: "#9CA3AF" }}>No providers yet. Approve a provider application first.</p>}
            {(providers ?? []).map((p) => (
              <label key={p.id} className="flex items-center gap-2 p-3 rounded-lg border text-sm cursor-pointer" style={{ borderColor: "#E8EAED" }}>
                <input type="checkbox" checked={picked.includes(p.id)}
                  onChange={(e) => setPicked((cur) => e.target.checked ? [...cur, p.id] : cur.filter((x) => x !== p.id))} />
                <span style={{ color: "#0C1B33", fontWeight: 500 }}>{p.name}</span>
                <span className="text-xs" style={{ color: "#9CA3AF" }}>{p.country ?? ""}</span>
              </label>
            ))}
          </div>
          <button onClick={route} disabled={!leadId || picked.length === 0 || busy === "route"}
            className="px-5 py-2.5 rounded-lg text-xs font-semibold"
            style={{ ...btn("#0C1B33", "white"), opacity: !leadId || picked.length === 0 ? 0.5 : 1 }}>
            {busy === "route" ? "Routing…" : `Route to ${picked.length} provider${picked.length === 1 ? "" : "s"}`}
          </button>
        </div>
      )}

      {tab === "proposals" && (
        <Table heads={["Provider", "Request", "Price", "Dates", "Status", ""]} empty="No proposals yet.">
          {(proposals ?? []).map((p) => {
            const prov = one(p.providers); const req = one(p.provider_requests);
            return (
              <tr key={p.id} className="border-t" style={{ borderColor: "#F3F4F6" }}>
                <td className="px-4 py-3 font-semibold" style={{ color: "#0C1B33" }}>{prov?.name ?? "—"}</td>
                <td className="px-4 py-3 text-xs" style={{ color: "#6B7280" }}>{req?.specialty ?? "—"} · {req?.country ?? "—"}</td>
                <td className="px-4 py-3 font-semibold">{p.currency} {Number(p.pricing).toLocaleString()}</td>
                <td className="px-4 py-3 text-xs" style={{ color: "#6B7280" }}>{p.proposed_dates}</td>
                <td className="px-4 py-3"><Pill value={p.status} /></td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  {p.status === "pending_admin_review" && (
                    <>
                      <button disabled={busy === `a${p.id}`} className="text-xs font-semibold px-3 py-1.5 min-h-10 lg:min-h-0 rounded-lg mr-2" style={btn("#16A34A", "white")}
                        onClick={() => act(`a${p.id}`, "PUT", `/admin/proposals/${p.id}/approve`, undefined, refreshAll, "Proposal sent to the applicant.")}>Approve</button>
                      <button disabled={busy === `r${p.id}`} className="text-xs font-semibold px-3 py-1.5 min-h-10 lg:min-h-0 rounded-lg" style={btn("#FEF2F2", "#DC2626")}
                        onClick={() => setReasonFor({ kind: "reject", id: p.id })}>Reject</button>
                    </>
                  )}
                </td>
              </tr>
            );
          })}
        </Table>
      )}

      {tab === "projects" && (
        <Table heads={["Provider", "Applicant", "Value", "Start", "Status", ""]} empty="No projects yet.">
          {(projects ?? []).map((p) => {
            const prov = one(p.providers); const u = one(p.users);
            const final = ["completed", "cancelled", "declined", "expired"].includes(p.status);
            return (
              <tr key={p.id} className="border-t" style={{ borderColor: "#F3F4F6" }}>
                <td className="px-4 py-3 font-semibold" style={{ color: "#0C1B33" }}>{prov?.name ?? "—"}</td>
                <td className="px-4 py-3 text-xs" style={{ color: "#6B7280" }}>{u ? `${u.first_name ?? ""} ${u.last_name ?? ""}`.trim() : "—"}</td>
                <td className="px-4 py-3 font-semibold">${Number(p.value ?? 0).toLocaleString()}</td>
                <td className="px-4 py-3 text-xs" style={{ color: "#9CA3AF" }}>{p.start_date ?? "TBD"}</td>
                <td className="px-4 py-3"><Pill value={p.status} /></td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  {p.status === "awaiting_applicant" && (
                    <button disabled={busy === `c${p.id}`} className="text-xs font-semibold px-3 py-1.5 min-h-10 lg:min-h-0 rounded-lg mr-2" style={btn("#16A34A", "white")}
                      onClick={() => act(`c${p.id}`, "PUT", `/admin/projects/${p.id}/confirm`, {}, refreshAll, "Project confirmed.")}>Applicant accepted</button>
                  )}
                  {p.status === "confirmed" && (
                    <button disabled={busy === `d${p.id}`} className="text-xs font-semibold px-3 py-1.5 min-h-10 lg:min-h-0 rounded-lg mr-2" style={btn("#0C1B33", "white")}
                      onClick={() => act(`d${p.id}`, "PUT", `/admin/projects/${p.id}/complete`, undefined, refreshAll, "Project completed and earning recorded.")}>Mark completed</button>
                  )}
                  {!final && (
                    <button disabled={busy === `x${p.id}`} className="text-xs font-semibold px-3 py-1.5 min-h-10 lg:min-h-0 rounded-lg" style={btn("#FEF2F2", "#DC2626")}
                      onClick={() => cancelProject(p.id)}>Cancel</button>
                  )}
                </td>
              </tr>
            );
          })}
        </Table>
      )}

      {tab === "earnings" && (
        <Table heads={["Provider", "Period", "Amount", "Status", ""]} empty="No earnings recorded yet. They appear when a project is marked completed.">
          {(earnings ?? []).map((e) => (
            <tr key={e.id} className="border-t" style={{ borderColor: "#F3F4F6" }}>
              <td className="px-4 py-3 font-semibold" style={{ color: "#0C1B33" }}>{one(e.providers)?.name ?? "—"}</td>
              <td className="px-4 py-3 text-xs" style={{ color: "#6B7280" }}>{e.period ?? "—"}</td>
              <td className="px-4 py-3 font-semibold">${Number(e.amount ?? 0).toLocaleString()}</td>
              <td className="px-4 py-3"><Pill value={e.paid_status} /></td>
              <td className="px-4 py-3 text-right">
                {e.paid_status !== "paid" && (
                  <button disabled={busy === `p${e.id}`} className="text-xs font-semibold px-3 py-1.5 min-h-10 lg:min-h-0 rounded-lg" style={btn("#16A34A", "white")}
                    onClick={() => act(`p${e.id}`, "PUT", `/admin/earnings/${e.id}/paid`, undefined, rEarnings, "Marked as paid.")}>Mark paid</button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}
      <ReasonDialog
        open={reasonFor?.kind === "cancel"}
        onClose={() => setReasonFor(null)}
        title="Cancel project"
        message="Reason for cancelling (shown to the provider, max 500 characters)."
        required maxLength={500} destructive confirmLabel="Cancel project"
        onConfirm={async (reason) => {
          const id = reasonFor!.id;
          const done = await act(`x${id}`, "PUT", `/admin/projects/${id}/cancel`, { reason }, refreshAll, "Project cancelled.");
          if (done) setReasonFor(null); // on failure keep the dialog (and the typed reason) open
        }}
      />
      <ReasonDialog
        open={reasonFor?.kind === "reject"}
        onClose={() => setReasonFor(null)}
        title="Reject proposal"
        message="Optionally add a reason (emailed to the provider). Close this dialog to keep the proposal pending."
        maxLength={2000} destructive confirmLabel="Reject proposal"
        onConfirm={async (note) => {
          const id = reasonFor!.id;
          const done = await act(`r${id}`, "PUT", `/admin/proposals/${id}/reject`, note ? { admin_notes: note.slice(0, 2000) } : {}, refreshAll, "Proposal rejected.");
          if (done) setReasonFor(null); // on failure keep the dialog (and the typed reason) open
        }}
      />
    </div>
  );
}
