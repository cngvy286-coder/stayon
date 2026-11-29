import { describe, expect, it } from "vitest";

import { profileSchema } from "./profile";

describe("profileSchema", () => {
  it("accepts a trimmed name and a real timezone", () => {
    expect(profileSchema.parse({ displayName: "  Vy  ", timezone: "Asia/Tokyo" })).toEqual({
      displayName: "Vy",
      timezone: "Asia/Tokyo",
    });
  });

  it("rejects an empty or too long name", () => {
    const empty = profileSchema.safeParse({ displayName: "   ", timezone: "Asia/Tokyo" });
    expect(empty.error?.issues[0].message).toBe("Vui lòng nhập tên hiển thị.");

    const long = profileSchema.safeParse({ displayName: "a".repeat(51), timezone: "Asia/Tokyo" });
    expect(long.error?.issues[0].message).toBe("Tên hiển thị tối đa 50 ký tự.");
  });

  it("rejects a missing or made-up timezone", () => {
    expect(
      profileSchema.safeParse({ displayName: "Vy", timezone: "" }).error?.issues[0].message,
    ).toBe("Vui lòng chọn múi giờ.");
    expect(
      profileSchema.safeParse({ displayName: "Vy", timezone: "Mars/Olympus" }).error?.issues[0]
        .message,
    ).toBe("Múi giờ không hợp lệ.");
  });
});
