import { beforeEach, describe, expect, it, vi } from "vitest";

import { signOut } from "./actions";

const { authSignOut, deleteEq, from, redirect } = vi.hoisted(() => ({
  authSignOut: vi.fn(),
  deleteEq: vi.fn(),
  from: vi.fn(),
  redirect: vi.fn(),
}));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { signOut: authSignOut }, from }),
}));

const order: string[] = [];

beforeEach(() => {
  order.length = 0;
  authSignOut.mockReset().mockImplementation(async () => {
    order.push("signOut");
    return { error: null };
  });
  deleteEq.mockReset().mockImplementation(async () => {
    order.push("delete");
    return { error: null };
  });
  from.mockReset().mockReturnValue({ delete: () => ({ eq: deleteEq }) });
  redirect.mockReset();
});

function withEndpoint(value: string) {
  const formData = new FormData();
  formData.set("pushEndpoint", value);
  return formData;
}

describe("signOut", () => {
  it("forgets this push device first, then signs out", async () => {
    await signOut(withEndpoint("https://push.example/device-1"));
    expect(from).toHaveBeenCalledWith("push_subscriptions");
    expect(deleteEq).toHaveBeenCalledWith("endpoint", "https://push.example/device-1");
    expect(order).toEqual(["delete", "signOut"]);
    expect(redirect).toHaveBeenCalledWith("/login");
  });

  it("signs out without touching devices when there is no endpoint", async () => {
    await signOut(new FormData());
    await signOut();
    expect(from).not.toHaveBeenCalled();
    expect(authSignOut).toHaveBeenCalledTimes(2);
  });

  it("ignores an endpoint that isn't https", async () => {
    await signOut(withEndpoint("javascript:alert(1)"));
    expect(from).not.toHaveBeenCalled();
    expect(redirect).toHaveBeenCalledWith("/login");
  });

  it("still signs out when removing the device fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    deleteEq.mockResolvedValue({ error: { code: "57014" } });
    await signOut(withEndpoint("https://push.example/device-1"));
    expect(authSignOut).toHaveBeenCalled();
    expect(redirect).toHaveBeenCalledWith("/login");
  });
});
