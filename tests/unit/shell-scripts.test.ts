import { describe, expect, it } from "vitest";
import { normalizeMinimumAgeDays, resolveLastUpdatedNoticeState } from "@/shared/ui/scripts/last-updated-notice";
import { readStoredPostListMode } from "@/shared/ui/scripts/post-list-mode";

function storageWith(value: string | null): Pick<Storage, "getItem"> {
  return { getItem: () => value };
}

describe("last updated notice", () => {
  const reference = new Date("2026-12-31T12:00:00Z");

  it("counts UTC calendar days and clamps future dates to zero", () => {
    expect(resolveLastUpdatedNoticeState(new Date("2026-12-29T23:59:59Z"), 2, reference)).toEqual({
      days: 2,
      visible: true,
    });
    expect(resolveLastUpdatedNoticeState(new Date("2027-01-01T00:00:00Z"), 0, reference)).toEqual({
      days: 0,
      visible: false,
    });
  });

  it("normalizes the configured threshold", () => {
    expect(normalizeMinimumAgeDays(Number.NaN)).toBe(0);
    expect(normalizeMinimumAgeDays(-3)).toBe(0);
    expect(normalizeMinimumAgeDays(2.9)).toBe(2);
    expect(resolveLastUpdatedNoticeState(new Date("2026-12-30T08:00:00Z"), 2, reference).visible).toBe(false);
  });
});

describe("post list layout preference", () => {
  it("accepts only explicit valid modes", () => {
    expect(readStoredPostListMode(storageWith("grid"))).toBe("grid");
    expect(readStoredPostListMode(storageWith("list"))).toBe("list");
    expect(readStoredPostListMode(storageWith("dense"))).toBeNull();
    expect(readStoredPostListMode(storageWith(null))).toBeNull();
  });

  it("treats storage failures as no preference", () => {
    const broken: Pick<Storage, "getItem"> = {
      getItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readStoredPostListMode(broken)).toBeNull();
    expect(readStoredPostListMode(null)).toBeNull();
  });
});
