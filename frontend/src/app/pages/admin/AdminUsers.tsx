import { useEffect, useState } from "react";
import { Search, ChevronLeft, ChevronRight } from "lucide-react";
import { useApi } from "../../../hooks/useApi";
import { apiCallCoded, MIGRATION_MSG } from "../../../lib/apiCode";
import { useAuth } from "../../../context/AuthContext";
import AppModal from "../../components/ui/AppModal";

interface UserRow {
  id: string; firstName: string | null; lastName: string | null; email: string; role: string;
  phone: string | null; country: string | null; createdAt: string;
  /** null = unknown (auth lookup failed or skipped) */
  disabled: boolean | null;
}
const fullName = (u: { firstName: string | null; lastName: string | null }) => `${u.firstName ?? ""} ${u.lastName ?? ""}`.trim();
interface UsersResp { items: UserRow[]; total: number }

const PAGE = 25;
const ROLES = ["dentist", "dso", "provider", "admin"] as const;
const ROLE_COLORS: Record<string, { bg: string; text: string }> = {
  dentist:  { bg: "#0E749015", text: "#0E7490" },
  dso:      { bg: "#7C3AED15", text: "#7C3AED" },
  provider: { bg: "#C9A84C25", text: "#8A6D1F" },
  admin:    { bg: "#6D28D915", text: "#6D28D9" },
};
const inputCls = "w-full px-3 py-2.5 text-sm rounded-lg border outline-none focus:border-[#C9A84C]";
const inputSty = { borderColor: "#E8EAED", color: "#0C1B33", background: "white" };

type Action = { kind: "role" | "disable" | "enable" | "reset"; user: UserRow } | null;

export default function AdminUsers() {
  const { user: me } = useAuth();
  const [role, setRole] = useState("");
  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [offset, setOffset] = useState(0);
  const [action, setAction] = useState<Action>(null);
  const [newRole, setNewRole] = useState("dentist");
  const [busy, setBusy] = useState(false);
  const [modalErr, setModalErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const t = setTimeout(() => { setQ(qInput.trim()); setOffset(0); }, 350);
    return () => clearTimeout(t);
  }, [qInput]);

  const params = new URLSearchParams({ limit: String(PAGE), offset: String(offset) });
  if (role) params.set("role", role);
  if (q) params.set("q", q);
  const { data, loading, error, refetch } = useApi<UsersResp>(`/admin/users?${params}`);
  const items = data?.items ?? [];
  const total = data?.total ?? 0;

  const open = (kind: NonNullable<Action>["kind"], user: UserRow) => {
    setAction({ kind, user }); setModalErr(null);
    if (kind === "role") setNewRole(user.role);
  };

  const confirm = async () => {
    if (!action || busy) return;
    const { kind, user } = action;
    setBusy(true); setModalErr(null);
    let res;
    if (kind === "role") res = await apiCallCoded("PUT", `/admin/users/${user.id}/role`, { role: newRole });
    else if (kind === "disable") res = await apiCallCoded("PUT", `/admin/users/${user.id}/disable`);
    else if (kind === "enable") res = await apiCallCoded("PUT", `/admin/users/${user.id}/enable`);
    else res = await apiCallCoded("POST", `/admin/users/${user.id}/reset-password`);
    setBusy(false);
    if (!res.ok) {
      setModalErr(res.code === "SELF" ? "You cannot change your own account this way."
        : res.code === "MIGRATION_REQUIRED" ? MIGRATION_MSG : res.error ?? "Action failed.");
      return;
    }
    const name = fullName(user) || user.email;
    setNotice({ ok: true, text:
      kind === "role" ? `${name} is now ${newRole}.`
      : kind === "disable" ? `${name} was disabled.`
      : kind === "enable" ? `${name} was enabled.`
      : `Password reset link sent to ${user.email}.` });
    setAction(null);
    refetch();
  };

  const titles = { role: "Change role", disable: "Disable account", enable: "Enable account", reset: "Send reset link" } as const;
  const isSelf = !!action && action.user.id === me?.id;

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-6">
        <h1 className="mb-1" style={{ color: "#0C1B33", fontWeight: 700, fontSize: "1.2rem" }}>Users</h1>
        <p className="text-sm" style={{ color: "#9CA3AF" }}>Manage roles and access for every account. {total ? `${total} total.` : ""}</p>
      </div>

      {notice && (
        <div role="status" className="mb-4 p-3 rounded-lg text-sm flex justify-between gap-3"
          style={{ background: notice.ok ? "#F0FDF4" : "#FEF2F2", color: notice.ok ? "#15803D" : "#DC2626" }}>
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="text-xs font-semibold underline">Dismiss</button>
        </div>
      )}

      <div className="bg-white rounded-xl border p-4 mb-5 flex flex-wrap gap-3 items-center" style={{ borderColor: "#E8EAED" }}>
        <div className="flex items-center gap-2 flex-1 min-w-48 border rounded-lg px-3 py-2 min-h-10 lg:min-h-0" style={{ borderColor: "#E8EAED" }}>
          <Search size={14} style={{ color: "#9CA3AF" }} />
          <input type="search" aria-label="Search users by name or email" placeholder="Search name or email…"
            className="flex-1 text-sm outline-none rounded" style={{ color: "#0C1B33" }}
            value={qInput} onChange={(e) => setQInput(e.target.value)} />
        </div>
        <div>
          <label htmlFor="users-role" className="sr-only">Filter by role</label>
          <select id="users-role" value={role} onChange={(e) => { setRole(e.target.value); setOffset(0); }}
            className="px-3 py-2 min-h-10 lg:min-h-0 text-sm rounded-lg border bg-white" style={{ borderColor: "#E8EAED", color: "#0C1B33" }}>
            <option value="">All roles</option>
            {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
      </div>

      <div className="bg-white rounded-2xl border overflow-hidden" style={{ borderColor: "#E8EAED" }}>
        {loading && !data ? (
          <div className="p-10 text-center text-sm" style={{ color: "#9CA3AF" }}>Loading users…</div>
        ) : error ? (
          <div className="p-10 text-center text-sm" style={{ color: "#DC2626" }}>Could not load users ({error}).</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm" style={{ color: "#9CA3AF" }}>No users match these filters.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr style={{ background: "#F8F9FB" }}>
                  {["Name", "Email", "Role", "Country", "Joined", "Status", "Actions"].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "#9CA3AF" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((u) => {
                  const rc = ROLE_COLORS[u.role] ?? { bg: "#F3F4F6", text: "#6B7280" };
                  const self = u.id === me?.id;
                  const btn = "text-xs px-2.5 py-1.5 min-h-10 lg:min-h-0 rounded-lg font-semibold";
                  return (
                    <tr key={u.id} className="border-t" style={{ borderColor: "#F3F4F6", opacity: u.disabled ? 0.65 : 1 }}>
                      <td className="px-4 py-3 font-semibold" style={{ color: "#0C1B33" }}>
                        {fullName(u) || "—"}{self && <span className="ml-1 text-xs font-normal" style={{ color: "#9CA3AF" }}>(you)</span>}
                      </td>
                      <td className="px-4 py-3 text-xs break-all" style={{ color: "#6B7280" }}>{u.email}</td>
                      <td className="px-4 py-3">
                        <span className="text-xs px-2 py-0.5 rounded-full font-semibold" style={{ background: rc.bg, color: rc.text }}>{u.role}</span>
                      </td>
                      <td className="px-4 py-3 text-xs" style={{ color: "#6B7280" }}>{u.country ?? "—"}</td>
                      <td className="px-4 py-3 text-xs" style={{ color: "#9CA3AF" }}>{u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}</td>
                      <td className="px-4 py-3">
                        <span className="text-xs px-2.5 py-1 rounded-full font-semibold"
                          style={{ background: u.disabled ? "#FEF2F2" : u.disabled === null ? "#F3F4F6" : "#16A34A15", color: u.disabled ? "#DC2626" : u.disabled === null ? "#6B7280" : "#16A34A" }}>
                          {u.disabled ? "Disabled" : u.disabled === null ? "Unknown" : "Active"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <button type="button" disabled={self} onClick={() => open("role", u)} className={`${btn} disabled:opacity-40`} style={{ background: "#0C1B3315", color: "#0C1B33" }}>Role</button>
                          {u.disabled
                            ? <button type="button" onClick={() => open("enable", u)} className={btn} style={{ background: "#16A34A15", color: "#16A34A" }}>Enable</button>
                            : <button type="button" disabled={self} onClick={() => open("disable", u)} className={`${btn} disabled:opacity-40`} style={{ background: "#FEF2F2", color: "#DC2626" }}>Disable</button>}
                          <button type="button" onClick={() => open("reset", u)} className={btn} style={{ background: "#EFF6FF", color: "#2563EB" }}>Reset link</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {total > PAGE && (
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-t text-xs" style={{ borderColor: "#F3F4F6", color: "#6B7280" }}>
            <span>{offset + 1}–{Math.min(offset + PAGE, total)} of {total}</span>
            <div className="flex gap-2">
              <button type="button" aria-label="Previous page" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}
                className="p-2 min-h-10 min-w-10 lg:min-h-0 lg:min-w-0 rounded-lg border disabled:opacity-40" style={{ borderColor: "#E8EAED" }}><ChevronLeft size={14} /></button>
              <button type="button" aria-label="Next page" disabled={offset + PAGE >= total} onClick={() => setOffset(offset + PAGE)}
                className="p-2 min-h-10 min-w-10 lg:min-h-0 lg:min-w-0 rounded-lg border disabled:opacity-40" style={{ borderColor: "#E8EAED" }}><ChevronRight size={14} /></button>
            </div>
          </div>
        )}
      </div>

      <AppModal
        open={!!action} onClose={() => setAction(null)} busy={busy} size="sm"
        title={action ? titles[action.kind] : ""}
        description={action ? [fullName(action.user), action.user.email].filter(Boolean).join(" · ") : undefined}
        footer={({ requestClose }) => (
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button type="button" onClick={requestClose} disabled={busy} className="px-5 py-2 min-h-10 lg:min-h-0 rounded-lg text-sm border" style={{ borderColor: "#E8EAED", color: "#6B7280" }}>Cancel</button>
            <button type="button" onClick={confirm} disabled={busy || isSelf && action?.kind === "role" || (action?.kind === "role" && newRole === action.user.role)}
              className="px-5 py-2 min-h-10 lg:min-h-0 rounded-lg text-sm font-semibold disabled:opacity-50"
              style={{ background: action?.kind === "disable" ? "#DC2626" : "#0C1B33", color: "white" }}>
              {busy ? "Working…" : "Confirm"}
            </button>
          </div>
        )}
      >
        {action?.kind === "role" && (
          <>
            <label htmlFor="user-new-role" className="block text-xs font-semibold mb-1.5 uppercase tracking-wide" style={{ color: "#6B7280" }}>New role</label>
            <select id="user-new-role" value={newRole} onChange={(e) => setNewRole(e.target.value)} className={inputCls} style={inputSty}>
              {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <p className="text-xs mt-3 p-3 rounded-lg" style={{ background: "#FEF3C7", color: "#92400E" }}>
              Changing a role changes which portal and data this person can access immediately. Admin grants full control of the platform.
            </p>
          </>
        )}
        {action?.kind === "disable" && <p className="text-sm" style={{ color: "#4B5563" }}>This user will no longer be able to sign in. You can enable the account again later.</p>}
        {action?.kind === "enable" && <p className="text-sm" style={{ color: "#4B5563" }}>This user will be able to sign in again.</p>}
        {action?.kind === "reset" && <p className="text-sm" style={{ color: "#4B5563" }}>Send a password reset link to {action.user.email}?</p>}
        {modalErr && <p role="alert" className="text-sm mt-3" style={{ color: "#DC2626" }}>{modalErr}</p>}
      </AppModal>
    </div>
  );
}
