import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ACCOUNT_EXCEL_URL, ACCOUNT_EXPORT_URL, AccountDataSettings } from "./AccountDataSettings";

describe("AccountDataSettings", () => {
  it("offers Excel and JSON downloads for the user's data", () => {
    render(<AccountDataSettings />);

    expect(screen.getByRole("region", { name: "Dữ liệu của bạn" })).toBeInTheDocument();
    const excel = screen.getByRole("link", { name: "Tải bản Excel" });
    expect(excel).toHaveAttribute("href", ACCOUNT_EXCEL_URL);
    expect(excel).toHaveAttribute("download");
    const json = screen.getByRole("link", { name: "Tải bản JSON" });
    expect(json).toHaveAttribute("href", ACCOUNT_EXPORT_URL);
    expect(json).toHaveAttribute("download");
  });
});
