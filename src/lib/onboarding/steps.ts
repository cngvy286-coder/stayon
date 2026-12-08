/** What the dashboard knows about a user's first steps (Task 15.2). */
export type OnboardingFacts = {
  hasEvent: boolean;
  hasTask: boolean;
  hasFocusSession: boolean;
  /** This browser allows notifications (only known in the browser). */
  notificationsOn: boolean;
};

export type OnboardingStepId = "event" | "task" | "notifications" | "focus";

export type OnboardingStep = {
  id: OnboardingStepId;
  title: string;
  description: string;
  href: string;
  action: string;
  done: boolean;
};

export type Onboarding = {
  steps: OnboardingStep[];
  doneCount: number;
  total: number;
  complete: boolean;
};

const STEPS: readonly Omit<OnboardingStep, "done">[] = [
  {
    id: "event",
    title: "Thêm lịch đầu tiên",
    description: "Giờ học, giờ làm hay buổi tập: thêm một buổi vào Lịch tuần.",
    href: "/schedule",
    action: "Mở Lịch",
  },
  {
    id: "task",
    title: "Thêm công việc đầu tiên",
    description: "Ghi lại một việc cần làm, có thể đặt hạn chót.",
    href: "/tasks",
    action: "Mở Công việc",
  },
  {
    id: "notifications",
    title: "Bật thông báo nhắc nhở",
    description: "STAYON nhắc bạn trước giờ học và hạn chót, kể cả khi đã đóng trang.",
    href: "/settings#push-settings-title",
    action: "Bật thông báo",
  },
  {
    id: "focus",
    title: "Thử một phiên tập trung",
    description: "Bấm ▶ cạnh một việc cần làm để tập trung 25 phút.",
    href: "/tasks",
    action: "Bắt đầu",
  },
];

const DONE_BY_STEP: Record<OnboardingStepId, keyof OnboardingFacts> = {
  event: "hasEvent",
  task: "hasTask",
  notifications: "notificationsOn",
  focus: "hasFocusSession",
};

/** The getting-started checklist, each step ticked from what the user has really done. */
export function buildOnboarding(facts: OnboardingFacts): Onboarding {
  const steps = STEPS.map((step) => ({ ...step, done: facts[DONE_BY_STEP[step.id]] }));
  const doneCount = steps.filter((step) => step.done).length;
  return { steps, doneCount, total: steps.length, complete: doneCount === steps.length };
}
