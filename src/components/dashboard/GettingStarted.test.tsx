import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GettingStarted, ONBOARDING_HIDDEN_KEY } from "./GettingStarted";

const NONE = { hasEvent: false, hasTask: false, hasFocusSession: false };
const ALL = { hasEvent: true, hasTask: true, hasFocusSession: true };

function setPermission(permission: NotificationPermission) {
  vi.stubGlobal("Notification", { permission });
}

beforeEach(() => {
  localStorage.clear();
  setPermission("default");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("GettingStarted", () => {
  it("shows the four steps with links for a new user", () => {
    render(<GettingStarted data={NONE} />);

    const card = screen.getByRole("region", { name: "Bắt đầu với STAYON" });
    expect(within(card).getByText("Đã xong 0/4 bước", { exact: false })).toBeInTheDocument();
    expect(within(card).getAllByRole("listitem")).toHaveLength(4);
    expect(within(card).getByRole("link", { name: "Mở Lịch →" })).toHaveAttribute(
      "href",
      "/schedule",
    );
    expect(within(card).getByRole("link", { name: "Bật thông báo →" })).toHaveAttribute(
      "href",
      "/settings#push-settings-title",
    );
    expect(within(card).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
  });

  it("ticks steps from data and from the browser's notification permission", () => {
    setPermission("granted");
    render(<GettingStarted data={{ ...NONE, hasEvent: true }} />);

    expect(screen.getByText("Đã xong 2/4 bước", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("Thêm lịch đầu tiên")).toHaveTextContent("(đã xong)");
    expect(screen.getByText("Bật thông báo nhắc nhở")).toHaveTextContent("(đã xong)");
    expect(screen.getByText("Thêm công việc đầu tiên")).toHaveTextContent("(chưa xong)");
    expect(screen.queryByRole("link", { name: "Mở Lịch →" })).not.toBeInTheDocument();
  });

  it("hides for good on this browser after 'Ẩn hướng dẫn'", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<GettingStarted data={NONE} />);

    await user.click(screen.getByRole("button", { name: "Ẩn hướng dẫn" }));
    expect(screen.queryByRole("region", { name: "Bắt đầu với STAYON" })).not.toBeInTheDocument();
    expect(localStorage.getItem(ONBOARDING_HIDDEN_KEY)).toBe("1");

    unmount();
    render(<GettingStarted data={NONE} />);
    expect(screen.queryByRole("region", { name: "Bắt đầu với STAYON" })).not.toBeInTheDocument();
  });

  it("celebrates once when every step is done, then stays hidden", () => {
    setPermission("granted");
    const { unmount } = render(<GettingStarted data={ALL} />);

    expect(screen.getByRole("region", { name: "Bạn đã sẵn sàng 🎉" })).toBeInTheDocument();
    expect(localStorage.getItem(ONBOARDING_HIDDEN_KEY)).toBe("1");

    unmount();
    render(<GettingStarted data={ALL} />);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("works where the browser has no notifications", () => {
    vi.stubGlobal("Notification", undefined);
    render(<GettingStarted data={NONE} />);

    expect(screen.getByText("Bật thông báo nhắc nhở")).toHaveTextContent("(chưa xong)");
  });
});
