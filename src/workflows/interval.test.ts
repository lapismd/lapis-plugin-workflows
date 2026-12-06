import { describe, expect, it } from "vitest";
import { formatInterval, intervalSeconds } from "./interval";

describe("check intervals", () => {
  it("reads seconds, minutes and hours", () => {
    expect(intervalSeconds("30s")).toBe(30);
    expect(intervalSeconds("5m")).toBe(300);
    expect(intervalSeconds("2h")).toBe(7200);
    expect(intervalSeconds("soon")).toBeUndefined();
    expect(intervalSeconds(undefined)).toBeUndefined();
  });

  it("writes the largest exact unit", () => {
    expect(formatInterval(300)).toBe("5m");
    expect(formatInterval(7200)).toBe("2h");
    expect(formatInterval(90)).toBe("90s");
    expect(formatInterval(0)).toBe("1s");
  });
});
