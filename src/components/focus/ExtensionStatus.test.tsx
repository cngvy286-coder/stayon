import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EXTENSION_CHECK_MS } from "@/hooks/useExtensionStatus";
import { extensionPong } from "@/lib/focus/extensionSignal";
import { EXTENSION_GUIDE_URL } from "@/lib/focus/extensionGuide";

import { ExtensionStatus } from "./ExtensionStatus";

/** What the extension's content script posts back to the page. */
function answerFromExtension(data: unknown = extensionPong("0.2.0")) {
  window.dispatchEvent(
    new MessageEvent("message", { data, source: window, origin: window.location.origin }),
  );
}

const INSTALLED = "Tiện ích STAYON Focus đang hoạt động trên trình duyệt này.";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("ExtensionStatus", () => {
  it("shows nothing while checking", () => {
    const { container } = render(<ExtensionStatus />);
    expect(container).toBeEmptyDOMElement();
  });

  it("says the extension is active when it answers, without the install banner", () => {
    render(<ExtensionStatus />);
    act(() => answerFromExtension());
    act(() => vi.advanceTimersByTime(EXTENSION_CHECK_MS));

    expect(screen.getByRole("status")).toHaveTextContent(INSTALLED);
    expect(screen.queryByRole("link", { name: "Cách cài tiện ích" })).not.toBeInTheDocument();
  });

  it("shows how to install it when nothing answers", () => {
    render(<ExtensionStatus />);
    act(() => vi.advanceTimersByTime(EXTENSION_CHECK_MS));

    expect(screen.getByRole("link", { name: "Cách cài tiện ích" })).toHaveAttribute(
      "href",
      EXTENSION_GUIDE_URL,
    );
    expect(screen.queryByText(INSTALLED)).not.toBeInTheDocument();
  });

  it("still switches to active when the answer comes late", () => {
    render(<ExtensionStatus />);
    act(() => vi.advanceTimersByTime(EXTENSION_CHECK_MS * 3));
    act(() => answerFromExtension());

    expect(screen.getByRole("status")).toHaveTextContent(INSTALLED);
  });

  it("ignores messages that are not the extension's answer", () => {
    render(<ExtensionStatus />);
    act(() => answerFromExtension({ source: "stayon-web", type: "extension-ping" }));
    act(() => vi.advanceTimersByTime(EXTENSION_CHECK_MS));

    expect(screen.queryByText(INSTALLED)).not.toBeInTheDocument();
  });
});
