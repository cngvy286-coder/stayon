import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { SystemCheck as SystemCheckResult } from "@/lib/data/systemCheck";

import { SystemCheck } from "./SystemCheck";

const ready: SystemCheckResult = {
  problems: 0,
  groups: [
    { title: "Database (migration)", items: [{ id: "tasks", label: "Công việc", status: "ok" }] },
    {
      title: "Tự kiểm tay",
      items: [
        {
          id: "smtp",
          label: "Gửi email qua Gmail SMTP",
          status: "manual",
          fix: "Bật SMTP.",
          guide: { label: "Hướng dẫn email", href: "https://example.com/email" },
        },
      ],
    },
  ],
};

describe("SystemCheck", () => {
  it("says everything is ready and still lists what to check by hand", () => {
    render(<SystemCheck check={ready} />);

    expect(screen.getByRole("heading", { name: "Kiểm tra hệ thống" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Mọi thứ tự kiểm được đều đã sẵn sàng");
    expect(screen.getByText("✓ Sẵn sàng")).toBeInTheDocument();
    expect(screen.getByText("Tự kiểm tay", { selector: "span" })).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Hướng dẫn email ↗" });
    expect(link).toHaveAttribute("href", "https://example.com/email");
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("counts the problems and shows how to fix each one", () => {
    render(
      <SystemCheck
        check={{
          problems: 2,
          groups: [
            {
              title: "Database (migration)",
              items: [
                {
                  id: "task-repeat",
                  label: "Công việc lặp lại",
                  status: "missing",
                  fix: "Chạy file add_task_repeat.sql.",
                },
                { id: "events", label: "Thời khóa biểu", status: "unknown", fix: "Tải lại trang." },
              ],
            },
          ],
        }}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Còn 2 mục cần sửa.");
    expect(screen.getByText("✕ Cần sửa")).toBeInTheDocument();
    expect(screen.getByText("? Chưa rõ")).toBeInTheDocument();
    expect(screen.getByText("Chạy file add_task_repeat.sql.")).toBeInTheDocument();
  });
});
