import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SignOutButton } from "./SignOutButton";

const { signOut, releasePushSubscription } = vi.hoisted(() => ({
  signOut: vi.fn(),
  releasePushSubscription: vi.fn(),
}));
vi.mock("@/app/(auth)/actions", () => ({ signOut }));
vi.mock("@/lib/push/browser", () => ({ releasePushSubscription }));

beforeEach(() => {
  signOut.mockReset().mockResolvedValue(undefined);
  releasePushSubscription.mockReset();
});

async function clickSignOut() {
  const user = userEvent.setup();
  render(<SignOutButton className="" />);
  await user.click(screen.getByRole("button", { name: "Đăng xuất" }));
  await vi.waitFor(() => expect(signOut).toHaveBeenCalled());
  return signOut.mock.calls[0][0] as FormData;
}

describe("SignOutButton", () => {
  it("stops push on this device and sends its endpoint with the sign-out", async () => {
    releasePushSubscription.mockResolvedValue("https://push.example/device-1");
    const formData = await clickSignOut();
    expect(releasePushSubscription).toHaveBeenCalled();
    expect(formData.get("pushEndpoint")).toBe("https://push.example/device-1");
  });

  it("signs out normally when push isn't on here", async () => {
    releasePushSubscription.mockResolvedValue(null);
    const formData = await clickSignOut();
    expect(formData.get("pushEndpoint")).toBeNull();
  });

  it("shows that it is signing out", async () => {
    let finish: (value: string | null) => void = () => {};
    releasePushSubscription.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    const user = userEvent.setup();
    render(<SignOutButton className="" />);

    await user.click(screen.getByRole("button", { name: "Đăng xuất" }));
    expect(await screen.findByRole("button", { name: "Đang đăng xuất..." })).toBeDisabled();

    finish(null);
    await vi.waitFor(() => expect(signOut).toHaveBeenCalled());
  });
});
