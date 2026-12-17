import { vi } from "vitest";

export type Result = { data?: any; error?: { message: string } | null; count?: number | null };

/**
 * Programmable fake database. Each awaited query (or .single()/.maybeSingle())
 * consumes the next result queued for its table, FIFO. Empty queue => { data: null, error: null }.
 * Every executed query is recorded in `db.calls` for assertions.
 */
class FakeDb {
  private queues = new Map<string, Result[]>();
  private rpcResults = new Map<string, Result[]>();
  calls: { table: string; op: string; payload?: any; filters: [string, any[]][] }[] = [];
  users = new Map<string, { id: string; email?: string }>(); // token -> auth user
  signIn: { data: any; error: any } = { data: { user: null, session: null }, error: { message: "Invalid login credentials" } };
  createUser: { data: any; error: any } = { data: { user: { id: "new-user" } }, error: null };
  signedUpload: { data: any; error: any } = { data: { path: "p", token: "t" }, error: null };
  /** auth.admin.updateUserById / resetPasswordForEmail results; getUserById answers from `bannedUntil`. */
  updateUser: { data: any; error: any } = { data: { user: {} }, error: null };
  resetPassword: { data: any; error: any } = { data: {}, error: null };
  bannedUntil = new Map<string, string | null>(); // auth user id -> banned_until

  reset() {
    this.updateUser = { data: { user: {} }, error: null };
    this.resetPassword = { data: {}, error: null };
    this.bannedUntil.clear();
    fakeSupabase.auth.admin.updateUserById.mockClear();
    fakeSupabase.auth.resetPasswordForEmail.mockClear();
    this.queues.clear();
    this.rpcResults.clear();
    this.calls = [];
    this.users.clear();
    this.signIn = { data: { user: null, session: null }, error: { message: "Invalid login credentials" } };
    this.createUser = { data: { user: { id: "new-user" } }, error: null };
    this.signedUpload = { data: { path: "p", token: "t" }, error: null };
  }

  /** Queue result(s) for a table. */
  queue(table: string, ...results: Result[]) {
    const q = this.queues.get(table) ?? [];
    q.push(...results);
    this.queues.set(table, q);
  }

  next(table: string): Result {
    const r = this.queues.get(table)?.shift();
    return { data: null, error: null, ...(r ?? {}) };
  }

  /** Register a bearer token as a signed-in user with the given role (queues the users-role lookup lazily via `roles`). */
  roles = new Map<string, string | null>();
  loginAs(token: string, role: string | null, id = `id-${token}`) {
    this.users.set(token, { id, email: `${token}@example.com` });
    this.roles.set(id, role);
    return `Bearer ${token}`;
  }

  callsFor(table: string, op?: string) {
    return this.calls.filter(c => c.table === table && (!op || c.op === op));
  }
}

export const db = new FakeDb();

export const sendEmailMock = vi.fn(async (..._args: any[]) => null);

function builder(table: string) {
  const call = { table, op: "select", payload: undefined as any, filters: [] as [string, any[]][] };
  let isAuthRoleLookup = false;
  const resolve = (): Result => {
    db.calls.push(call);
    // Auth middleware looks up `users.role` by id; answer from loginAs() unless the test queued something.
    if (isAuthRoleLookup) {
      const idFilter = call.filters.find(f => f[0] === "eq" && f[1][0] === "id");
      const id = idFilter?.[1][1];
      if (db.roles.has(id)) {
        const role = db.roles.get(id);
        return { data: role ? { role } : null, error: null };
      }
    }
    return db.next(table);
  };
  const b: any = {
    then: (ok: any, bad: any) => Promise.resolve(resolve()).then(ok, bad),
  };
  for (const m of ["insert", "update", "delete", "upsert"]) {
    b[m] = (payload?: any) => { call.op = m; call.payload = payload; return b; };
  }
  b.select = (cols?: string, _opts?: any) => {
    if (cols === "role") isAuthRoleLookup = true;
    return b;
  };
  for (const m of ["eq", "neq", "in", "gte", "lte", "gt", "lt", "ilike", "like", "is", "not", "or", "contains", "match", "filter"]) {
    b[m] = (...args: any[]) => { call.filters.push([m, args]); return b; };
  }
  for (const m of ["order", "limit", "range", "returns", "abortSignal"]) b[m] = () => b;
  b.single = () => b;
  b.maybeSingle = () => b;
  return b;
}

export const fakeSupabase = {
  from: (table: string) => builder(table),
  rpc: (fn: string, args?: any) => {
    db.calls.push({ table: `rpc:${fn}`, op: "rpc", payload: args, filters: [] });
    return Promise.resolve(db.next(`rpc:${fn}`));
  },
  auth: {
    getUser: async (token: string) => {
      const user = db.users.get(token);
      return user ? { data: { user }, error: null } : { data: { user: null }, error: { message: "invalid jwt" } };
    },
    signInWithPassword: async (_creds: any) => db.signIn,
    admin: {
      createUser: vi.fn(async (_args: any) => db.createUser),
      signOut: vi.fn(async () => ({ error: null })),
      updateUserById: vi.fn(async (_id: string, _attrs: any) => db.updateUser),
      getUserById: vi.fn(async (id: string) => ({
        data: { user: { id, banned_until: db.bannedUntil.get(id) ?? null } }, error: null,
      })),
    },
    resetPasswordForEmail: vi.fn(async (_email: string, _opts?: any) => db.resetPassword),
  },
  storage: {
    from: (_bucket: string) => ({
      createSignedUploadUrl: vi.fn(async (_path: string) => db.signedUpload),
      createSignedUrl: vi.fn(async (_path: string, _ttl: number) => ({ data: { signedUrl: "http://signed.test/x" }, error: null })),
    }),
  },
};
