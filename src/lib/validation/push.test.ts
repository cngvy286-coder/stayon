import { describe, expect, it } from "vitest";

import { pushEndpointSchema, pushSubscriptionSchema } from "./push";

const valid = {
  endpoint: "https://fcm.googleapis.com/fcm/send/abc:DEF-123",
  keys: {
    p256dh:
      "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM",
    auth: "tBHItJI5svbpez7KI4CCXg",
  },
};

describe("pushSubscriptionSchema", () => {
  it("accepts what the browser gives", () => {
    expect(pushSubscriptionSchema.safeParse(valid).success).toBe(true);
  });

  it("only allows https endpoints", () => {
    expect(pushEndpointSchema.safeParse("http://push.example.com/x").success).toBe(false);
    expect(pushEndpointSchema.safeParse("javascript:alert(1)").success).toBe(false);
    expect(pushEndpointSchema.safeParse("not a url").success).toBe(false);
  });

  it("rejects missing or odd keys", () => {
    expect(pushSubscriptionSchema.safeParse({ endpoint: valid.endpoint }).success).toBe(false);
    expect(
      pushSubscriptionSchema.safeParse({ ...valid, keys: { ...valid.keys, auth: "" } }).success,
    ).toBe(false);
    expect(
      pushSubscriptionSchema.safeParse({ ...valid, keys: { ...valid.keys, p256dh: "a b<c>" } })
        .success,
    ).toBe(false);
  });

  it("rejects very long endpoints", () => {
    const endpoint = `https://push.example.com/${"a".repeat(2048)}`;
    expect(pushEndpointSchema.safeParse(endpoint).success).toBe(false);
  });
});
