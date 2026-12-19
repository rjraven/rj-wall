import { describe, expect, it } from "vitest";
import {
  DEFAULT_AUTHOR,
  MAX_MESSAGE,
  charCount,
  isOurPhotoUrl,
  safeCreditUrl,
  validateCredit,
  mergePosts,
  normalizeAuthor,
  remaining,
  timeAgo,
  validateImage,
  validateMessage,
  type Post,
} from "./wall";

describe("validateMessage", () => {
  it("trims spaces before saving", () => {
    expect(validateMessage("  hello Cebu!  ")).toEqual({ ok: true, value: "hello Cebu!" });
  });

  it("rejects an empty message", () => {
    expect(validateMessage("")).toMatchObject({ ok: false, reason: "empty" });
  });

  it("rejects a message that is only spaces / new lines", () => {
    expect(validateMessage("   \n\t  ")).toMatchObject({ ok: false, reason: "empty" });
  });

  it("accepts exactly 280 characters", () => {
    const msg = "a".repeat(MAX_MESSAGE);
    expect(validateMessage(msg)).toEqual({ ok: true, value: msg });
  });

  it("rejects 281 characters", () => {
    expect(validateMessage("a".repeat(281))).toMatchObject({ ok: false, reason: "too_long" });
  });

  it("counts emoji as one character, like Postgres char_length", () => {
    const msg = "🥭".repeat(MAX_MESSAGE); // 560 UTF-16 units, but 280 characters
    expect(charCount(msg)).toBe(280);
    expect(validateMessage(msg).ok).toBe(true);
    expect(validateMessage(msg + "🥥")).toMatchObject({ ok: false, reason: "too_long" });
  });
});

describe("remaining", () => {
  it("counts down from 280", () => {
    expect(remaining("")).toBe(280);
    expect(remaining("hello")).toBe(275);
    expect(remaining("a".repeat(280))).toBe(0);
    expect(remaining("a".repeat(281))).toBe(-1);
  });
});

describe("normalizeAuthor", () => {
  it("defaults to Guest", () => {
    expect(normalizeAuthor("")).toBe(DEFAULT_AUTHOR);
    expect(normalizeAuthor("   ")).toBe(DEFAULT_AUTHOR);
    expect(normalizeAuthor(null)).toBe(DEFAULT_AUTHOR);
  });

  it("trims and squashes spaces", () => {
    expect(normalizeAuthor("  RJ   Raven ")).toBe("RJ Raven");
  });

  it("cuts very long names to 40 characters", () => {
    expect(normalizeAuthor("x".repeat(60))).toHaveLength(40);
  });
});

describe("validateImage", () => {
  it("accepts images up to 5 MB", () => {
    expect(validateImage({ type: "image/png", size: 1000 })).toEqual({ ok: true, ext: "png" });
    expect(validateImage({ type: "image/jpeg", size: 5 * 1024 * 1024 })).toEqual({ ok: true, ext: "jpg" });
  });

  it("rejects files over 5 MB", () => {
    expect(validateImage({ type: "image/png", size: 5 * 1024 * 1024 + 1 }).ok).toBe(false);
  });

  it("rejects non-images", () => {
    expect(validateImage({ type: "application/pdf", size: 100 }).ok).toBe(false);
    expect(validateImage({ type: "image/svg+xml", size: 100 }).ok).toBe(false);
    expect(validateImage({ type: "", size: 100 }).ok).toBe(false);
  });

  it("rejects empty files", () => {
    expect(validateImage({ type: "image/png", size: 0 }).ok).toBe(false);
  });
});

describe("timeAgo", () => {
  const now = new Date("2026-12-19T12:00:00Z");
  const ago = (ms: number) => new Date(now.getTime() - ms);

  it('shows "now" for under a minute (and for tiny clock differences)', () => {
    expect(timeAgo(ago(0), now)).toBe("now");
    expect(timeAgo(ago(59_000), now)).toBe("now");
    expect(timeAgo(ago(-5_000), now)).toBe("now");
  });

  it("shows minutes, hours and days", () => {
    expect(timeAgo(ago(2 * 60_000), now)).toBe("2m");
    expect(timeAgo(ago(59 * 60_000), now)).toBe("59m");
    expect(timeAgo(ago(3 * 3_600_000), now)).toBe("3h");
    expect(timeAgo(ago(2 * 86_400_000), now)).toBe("2d");
  });

  it("shows a date after a week", () => {
    expect(timeAgo(new Date("2026-12-01T12:00:00Z"), now)).toBe("Dec 1");
    expect(timeAgo(new Date("2025-06-15T12:00:00Z"), now)).toBe("Jun 15, 2025");
  });

  it("accepts ISO strings from the database", () => {
    expect(timeAgo("2026-12-19T11:57:00Z", now)).toBe("3m");
  });
});

describe("mergePosts", () => {
  const post = (id: string, minute: number): Post => ({
    id,
    author: "Guest",
    message: `post ${id}`,
    image_url: null,
    created_at: new Date(Date.UTC(2026, 11, 19, 12, minute)).toISOString(),
  });

  it("puts the newest first", () => {
    const merged = mergePosts([post("a", 1), post("b", 2)], [post("c", 3)]);
    expect(merged.map((p) => p.id)).toEqual(["c", "b", "a"]);
  });

  it("never shows the same post twice (own insert + Realtime)", () => {
    const merged = mergePosts([post("a", 1)], [post("a", 1), post("a", 1)]);
    expect(merged).toHaveLength(1);
  });

  it("keeps at most 50 posts", () => {
    const many = Array.from({ length: 60 }, (_, i) => post(String(i), i));
    expect(mergePosts([], many)).toHaveLength(50);
  });
});

describe("isOurPhotoUrl", () => {
  const base = "https://abcd.supabase.co";
  it("allows photos from our wall-photos bucket", () => {
    expect(isOurPhotoUrl(`${base}/storage/v1/object/public/wall-photos/x.png`, base)).toBe(true);
  });
  it("blocks other links", () => {
    expect(isOurPhotoUrl("https://evil.example/x.png", base)).toBe(false);
    expect(isOurPhotoUrl(`${base}/storage/v1/object/public/other/x.png`, base)).toBe(false);
    expect(isOurPhotoUrl(`${base}/storage/v1/object/public/wall-photos/../x.png`, base)).toBe(false);
    expect(isOurPhotoUrl(null, base)).toBe(false);
  });
});

describe("safeCreditUrl", () => {
  it("keeps https links", () => {
    expect(safeCreditUrl("https://commons.wikimedia.org/wiki/File:X.jpg")).toBe("https://commons.wikimedia.org/wiki/File:X.jpg");
  });
  it("drops anything else", () => {
    expect(safeCreditUrl("javascript:alert(1)")).toBeNull();
    expect(safeCreditUrl("http://example.com")).toBeNull();
    expect(safeCreditUrl("not a link")).toBeNull();
    expect(safeCreditUrl(null)).toBeNull();
  });
});

describe("validateCredit", () => {
  it("allows leaving both empty", () => {
    expect(validateCredit("", "")).toEqual({ ok: true, credit: null, url: null });
    expect(validateCredit("   ", "  ")).toEqual({ ok: true, credit: null, url: null });
  });
  it("cleans up the credit text", () => {
    expect(validateCredit("  Juan   Dela Cruz ", "")).toEqual({ ok: true, credit: "Juan Dela Cruz", url: null });
  });
  it("accepts an https link, with or without a name", () => {
    expect(validateCredit("Juan", "https://example.com/photo")).toEqual({ ok: true, credit: "Juan", url: "https://example.com/photo" });
    expect(validateCredit("", "https://example.com/photo")).toEqual({ ok: true, credit: null, url: "https://example.com/photo" });
  });
  it("rejects bad links and long credits", () => {
    expect(validateCredit("Juan", "javascript:alert(1)").ok).toBe(false);
    expect(validateCredit("Juan", "http://example.com").ok).toBe(false);
    expect(validateCredit("Juan", "example.com").ok).toBe(false);
    expect(validateCredit("Juan", "https://exa mple.com").ok).toBe(false);
    expect(validateCredit("a".repeat(121), "").ok).toBe(false);
    expect(validateCredit("a".repeat(120), "").ok).toBe(true);
  });
});
