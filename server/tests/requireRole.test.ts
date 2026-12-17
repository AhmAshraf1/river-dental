import { describe, it, expect, vi } from "vitest";
import { requireRole } from "../src/middleware/requireRole";

function run(user: any, ...roles: string[]) {
  const res: any = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  const next = vi.fn();
  requireRole(...roles)({ user } as any, res, next);
  return { res, next };
}

describe("requireRole", () => {
  it("401 when no user is attached", () => {
    const { res, next } = run(undefined, "admin");
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("403 when role does not match, naming the required roles", () => {
    const { res, next } = run({ id: "1", email: "", role: "dentist" }, "admin", "provider");
    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json.mock.calls[0][0].error).toContain("admin or provider");
    expect(next).not.toHaveBeenCalled();
  });

  it("calls next when role is among the allowed ones", () => {
    const { res, next } = run({ id: "1", email: "", role: "provider" }, "admin", "provider");
    expect(next).toHaveBeenCalledOnce();
    expect(res.status).not.toHaveBeenCalled();
  });

  it("is case-sensitive and does not treat an empty list as allow-all", () => {
    expect(run({ role: "Admin" }, "admin").next).not.toHaveBeenCalled();
    expect(run({ role: "admin" }).next).not.toHaveBeenCalled();
  });
});
