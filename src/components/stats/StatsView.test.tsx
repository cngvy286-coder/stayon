import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { type StatsTask, buildTaskStats } from "@/lib/stats/taskStats";

import { BarChart } from "./BarChart";
import { StatsView } from "./StatsView";

const VN = "Asia/Ho_Chi_Minh";
const vn = (local: string) => new Date(`${local}:00+07:00`).toISOString();
const NOW = new Date(vn("2026-12-04T10:00"));
const done = (local: string, extra: Partial<StatsTask> = {}): StatsTask => ({
  status: "done",
  priority: "medium",
  due_at: null,
  completed_at: vn(local),
  ...extra,
});

describe("BarChart", () => {
  it("reads each column as label and value", () => {
    render(
      <BarChart
        title="7 ngày qua"
        unit="việc xong"
        bars={[
          { label: "T5", description: "T5 03/12", value: 0 },
          { label: "T6", description: "Hôm nay 04/12", value: 3, highlight: true },
        ]}
      />,
    );
    const list = screen.getByRole("list", { name: "7 ngày qua" });
    expect(within(list).getByLabelText("Hôm nay 04/12: 3 việc xong")).toBeInTheDocument();
    expect(within(list).getByLabelText("T5 03/12: 0 việc xong")).toBeInTheDocument();
  });
});

describe("StatsView", () => {
  it("invites the user to finish tasks when there is no data yet", () => {
    const stats = buildTaskStats(
      [{ status: "todo", priority: "high", due_at: vn("2026-12-01T09:00"), completed_at: null }],
      NOW,
      VN,
    );
    render(<StatsView stats={stats} />);
    expect(screen.getByText("Chưa có gì để thống kê")).toBeInTheDocument();
    expect(screen.getByText(/1 việc quá hạn/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Đến Công việc" })).toHaveAttribute("href", "/tasks");
    expect(screen.queryByRole("list", { name: "7 ngày qua" })).not.toBeInTheDocument();
  });

  it("shows the tiles, both charts and the priority split", () => {
    const stats = buildTaskStats(
      [
        done("2026-12-04T08:00", { priority: "high", due_at: vn("2026-12-04T09:00") }),
        done("2026-12-03T08:00", { priority: "high" }),
        done("2026-11-26T08:00", { priority: "low", due_at: vn("2026-11-25T08:00") }),
      ],
      NOW,
      VN,
    );
    render(<StatsView stats={stats} />);

    expect(screen.getByText("2 việc")).toBeInTheDocument(); // done this week
    expect(screen.getByText("+1 so với tuần trước")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument(); // on time: 1 of 2
    expect(screen.getByText("2 ngày")).toBeInTheDocument(); // streak
    expect(screen.getByText("Không có việc quá hạn")).toBeInTheDocument();

    expect(screen.getByLabelText("Hôm nay 04/12: 1 việc xong")).toBeInTheDocument();
    expect(screen.getByLabelText("Tuần này 30/11 – 06/12/2026: 2 việc xong")).toBeInTheDocument();

    expect(screen.getByRole("progressbar", { name: "Ưu tiên Cao" })).toHaveAttribute(
      "aria-valuenow",
      "67",
    );
    expect(screen.getByText("2 việc · 67%")).toBeInTheDocument();
  });

  it("shows a falling week with a minus sign", () => {
    const stats = buildTaskStats([done("2026-11-25T08:00"), done("2026-11-26T08:00")], NOW, VN);
    render(<StatsView stats={stats} />);
    expect(screen.getByText("−2 so với tuần trước")).toBeInTheDocument();
  });
});
