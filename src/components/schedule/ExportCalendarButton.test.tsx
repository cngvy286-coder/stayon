import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ExportCalendarButton } from "./ExportCalendarButton";

describe("ExportCalendarButton", () => {
  it("links to the .ics download with a hint on importing it", () => {
    render(<ExportCalendarButton />);
    const link = screen.getByRole("link", { name: /Tải lịch \(\.ics\)/ });
    expect(link).toHaveAttribute("href", "/api/calendar/export");
    expect(link).toHaveAttribute("download", "stayon.ics");
    expect(link).toHaveAccessibleDescription(/Google Calendar/);
  });
});
