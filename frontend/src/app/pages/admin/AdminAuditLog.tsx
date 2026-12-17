import { Fragment, useState, useEffect } from "react";
import { ChevronDown, ChevronRight, AlertTriangle } from "lucide-react";
import { useApi } from "../../../hooks/useApi";

const PAGE_SIZE = 50;
const ENTITIES = [
  "bookings", "programs", "leads", "reps", "commissions", "provider-applications",
  "case-logs", "refunds", "certificates", "provider-pipeline",
];

interface AuditRow {
  id: string;
  created_at: string;
  actor_id: string | null;
  actor_role: string | null;
  action: string;
  entity: string | null;
  entity_id: string | null;
  status: number | null;
  changes: Record<string, unknown> | null;
  ip: string | null;
  request_id: string | null;
}

interface AuditResponse { items: AuditRow[]; total: number; notInstalled?: boolean }

export default function AdminAuditLog() {
  const [entity, setEntity] = useState("");
  const [search, setSearch] = useState("");
  const [from,   setFrom  ] = useState("");
  const [to,     setTo    ] = useState("");
  const [page,   setPage  ] = useState(0);
  const [open,   setOpen  ] = useState<string | null>(null);
  const [query,  setQuery ] = useState("");
  // Debounce the free-text search so typing does not fire a request per key
  useEffect(() => { const t = setTimeout(() => setQuery(search.trim()), 350); return () => clearTimeout(t); }, [search]);

  const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(page * PAGE_SIZE) });
  if (entity)        params.set("entity", entity);
  if (query)         params.set("action", query);
  if (from)          params.set("from", from);
  if (to)            params.set("to", to);

  const { data, loading, error } = useApi<AuditResponse>(`/admin/audit-logs?${params.toString()}`);
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const reset = <T,>(setter: (v: T) => void) => (v: T) => { setter(v); setPage(0); };
  const inputCls = "px-3 py-2 rounded-lg border text-sm bg-white";
  const inputStyle = { borderColor: "#E5E7EB", color: "#0C1B33" };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold" style={{ color: "#0C1B33" }}>Audit Log</h1>
        <p className="text-sm" style={{ color: "#6B7280" }}>Read-only record of changes made by admins.</p>
      </div>

      {data?.notInstalled && (
        <div className="flex items-start gap-2 rounded-lg p-3 text-sm" style={{ background: "#FFFBEB", border: "1px solid #C9A84C", color: "#92400E" }}>
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>Run migration <code>0005_audit_log.sql</code> in Supabase to enable the audit log.</span>
        </div>
      )}

      <div className="flex flex-wrap gap-3 items-end [&_input]:max-w-full [&_select]:max-w-full">
        <select aria-label="Filter by entity" className={inputCls} style={inputStyle} value={entity} onChange={(e) => reset(setEntity)(e.target.value)}>
          <option value="">All entities</option>
          {ENTITIES.map((e) => <option key={e} value={e}>{e}</option>)}
        </select>
        <input type="search" aria-label="Search audit log actions" className={inputCls} style={inputStyle} placeholder="Search action…" value={search}
               onChange={(e) => reset(setSearch)(e.target.value)} />
        <label className="text-xs" style={{ color: "#6B7280" }}>From
          <input type="date" className={`${inputCls} block mt-1`} style={inputStyle} value={from}
                 onChange={(e) => reset(setFrom)(e.target.value)} />
        </label>
        <label className="text-xs" style={{ color: "#6B7280" }}>To
          <input type="date" className={`${inputCls} block mt-1`} style={inputStyle} value={to}
                 onChange={(e) => reset(setTo)(e.target.value)} />
        </label>
      </div>

      {error && <div className="text-sm" style={{ color: "#DC2626" }}>Failed to load audit log ({error}).</div>}

      <div className="bg-white rounded-xl border overflow-x-auto" style={{ borderColor: "#E5E7EB" }}>
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="text-left text-xs uppercase" style={{ background: "#F9FAFB", color: "#6B7280" }}>
              <th className="p-3 w-8" />
              <th className="p-3">Time</th>
              <th className="p-3">Actor</th>
              <th className="p-3">Role</th>
              <th className="p-3">Action</th>
              <th className="p-3">Entity</th>
              <th className="p-3">ID</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={8} className="p-8 text-center" style={{ color: "#9CA3AF" }}>Loading…</td></tr>
            )}
            {!loading && items.length === 0 && (
              <tr><td colSpan={8} className="p-8 text-center" style={{ color: "#9CA3AF" }}>
                {data?.notInstalled ? "Audit log is not installed yet." : "No audit entries match these filters."}
              </td></tr>
            )}
            {!loading && items.map((r) => {
              const expanded = open === r.id;
              return (
                <Fragment key={r.id}>
                  <tr className="border-t cursor-pointer hover:bg-gray-50" style={{ borderColor: "#F3F4F6" }}
                      onClick={() => setOpen(expanded ? null : r.id)}>
                    <td className="p-1">
                      <button type="button" aria-expanded={expanded} aria-label={expanded ? "Collapse audit entry" : "Expand audit entry"}
                              onClick={(e) => { e.stopPropagation(); setOpen(expanded ? null : r.id); }}
                              className="min-w-10 lg:min-w-6 min-h-10 lg:min-h-6 inline-flex items-center justify-center rounded-lg hover:bg-gray-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C9A84C]">
                        {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                      </button>
                    </td>
                    <td className="p-3 whitespace-nowrap">{new Date(r.created_at).toLocaleString()}</td>
                    <td className="p-3 font-mono text-xs">{r.actor_id ? r.actor_id.slice(0, 8) : "—"}</td>
                    <td className="p-3">{r.actor_role ?? "—"}</td>
                    <td className="p-3 font-mono text-xs">{r.action}</td>
                    <td className="p-3">{r.entity ?? "—"}</td>
                    <td className="p-3 font-mono text-xs">{r.entity_id ? r.entity_id.slice(0, 8) : "—"}</td>
                    <td className="p-3">{r.status ?? "—"}</td>
                  </tr>
                  {expanded && (
                    <tr style={{ background: "#F9FAFB" }}>
                      <td />
                      <td colSpan={7} className="p-3">
                        <div className="text-xs mb-2 break-all" style={{ color: "#6B7280" }}>
                          IP: {r.ip ?? "—"} · Request: {r.request_id ?? "—"} · Entity ID: {r.entity_id ?? "—"}
                        </div>
                        <pre className="text-xs p-3 rounded-lg overflow-x-auto max-w-[calc(100vw-4rem)] sm:max-w-none" style={{ background: "#0C1B33", color: "#E5E7EB" }}>
                          {r.changes ? JSON.stringify(r.changes, null, 2) : "No body recorded."}
                        </pre>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm" style={{ color: "#6B7280" }}>
        <span>{total} entr{total === 1 ? "y" : "ies"}</span>
        <div className="flex items-center gap-2">
          <button disabled={page === 0} onClick={() => setPage(page - 1)}
                  className="px-3 py-2 min-h-10 lg:min-h-0 rounded-lg border disabled:opacity-40" style={{ borderColor: "#E5E7EB" }}>Previous</button>
          <span>Page {page + 1} of {pages}</span>
          <button disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}
                  className="px-3 py-2 min-h-10 lg:min-h-0 rounded-lg border disabled:opacity-40" style={{ borderColor: "#E5E7EB" }}>Next</button>
        </div>
      </div>
    </div>
  );
}
