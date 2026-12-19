// Pure helpers for RJ's Wall (no React, no Supabase) so they are easy to test.

export const MAX_MESSAGE = 280;
export const MAX_AUTHOR = 40;
export const DEFAULT_AUTHOR = "Guest";
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"] as const;
export const FEED_LIMIT = 50;

/**
 * Count characters the same way Postgres char_length() does (Unicode code points),
 * so an emoji counts as 1 in the app AND in the database check.
 */
export function charCount(text: string): number {
  return Array.from(text).length;
}

/** "N characters remaining" — can go negative when over the limit. */
export function remaining(raw: string): number {
  return MAX_MESSAGE - charCount(raw);
}

export type MessageCheck =
  | { ok: true; value: string }
  | { ok: false; reason: "empty" | "too_long"; error: string };

/** Trim, then check: not empty and at most 280 characters. */
export function validateMessage(raw: string): MessageCheck {
  const value = raw.trim();
  if (charCount(value) === 0) return { ok: false, reason: "empty", error: "Write something first." };
  if (charCount(raw) > MAX_MESSAGE || charCount(value) > MAX_MESSAGE) {
    return { ok: false, reason: "too_long", error: `Keep it to ${MAX_MESSAGE} characters or less.` };
  }
  return { ok: true, value };
}

/** Clean the "Your name" box: trim, squash spaces, max 40 characters, default "Guest". */
export function normalizeAuthor(raw: string | null | undefined): string {
  const cleaned = (raw ?? "").replace(/\s+/g, " ").trim();
  if (!cleaned) return DEFAULT_AUTHOR;
  return Array.from(cleaned).slice(0, MAX_AUTHOR).join("");
}

export type ImageCheck = { ok: true; ext: string } | { ok: false; error: string };

/** Only real image types, max 5 MB. */
export function validateImage(file: { type: string; size: number }): ImageCheck {
  const ext = { "image/jpeg": "jpg", "image/png": "png", "image/gif": "gif", "image/webp": "webp" }[file.type];
  if (!ext) return { ok: false, error: "Please choose a JPG, PNG, GIF or WebP image." };
  if (file.size <= 0) return { ok: false, error: "That image file is empty." };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: "That image is over 5 MB. Please choose a smaller one." };
  return { ok: true, ext };
}

/**
 * Facebook-style short time: "now", "5m", "3h", "2d", then a date like "Dec 3"
 * (with the year if it is not this year).
 */
export function timeAgo(date: Date | string, now: Date = new Date()): string {
  const then = typeof date === "string" ? new Date(date) : date;
  const seconds = Math.floor((now.getTime() - then.getTime()) / 1000);
  if (!Number.isFinite(seconds)) return "";
  if (seconds < 60) return "now"; // also covers small clock differences (future times)
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  const sameYear = then.getFullYear() === now.getFullYear();
  return then.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

export interface Post {
  id: string;
  author: string;
  message: string;
  image_url: string | null;
  created_at: string;
  /** Photo credit, e.g. "Jomarliponphoto · CC BY-SA 4.0". Only the site owner sets it. */
  image_credit?: string | null;
  /** The photo's source page. */
  image_credit_url?: string | null;
}

/**
 * Add new posts to the feed without duplicates (a post can arrive both from our own
 * insert and from Realtime), newest first, at most 50.
 */
export function mergePosts(current: Post[], incoming: Post[], limit = FEED_LIMIT): Post[] {
  const byId = new Map<string, Post>();
  for (const p of [...incoming, ...current]) if (!byId.has(p.id)) byId.set(p.id, p);
  return [...byId.values()]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, limit);
}

/** Only show photos that live in our own public "wall-photos" bucket. */
export function isOurPhotoUrl(url: string | null | undefined, supabaseUrl: string | undefined): boolean {
  if (!url || !supabaseUrl) return false;
  const base = `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/wall-photos/`;
  return url.startsWith(base) && !url.slice(base.length).includes("..");
}

export const MAX_CREDIT = 120;
export const MAX_CREDIT_URL = 300;

export type CreditResult =
  | { ok: true; credit: string | null; url: string | null }
  | { ok: false; error: string };

/**
 * Optional photo credit typed by the visitor. Both parts may be left empty.
 * The link must be a full https:// address.
 */
export function validateCredit(rawCredit: string, rawUrl: string): CreditResult {
  const credit = rawCredit.replace(/\s+/g, " ").trim();
  const urlText = rawUrl.trim();
  if (charCount(credit) > MAX_CREDIT) {
    return { ok: false, error: `The photo credit can be at most ${MAX_CREDIT} characters.` };
  }
  if (!urlText) return { ok: true, credit: credit || null, url: null };
  if (urlText.length > MAX_CREDIT_URL || /[\s<>"]/.test(urlText)) {
    return { ok: false, error: "The credit link doesn't look right. Use a full https:// link." };
  }
  const url = safeCreditUrl(urlText);
  if (!url) return { ok: false, error: "The credit link must start with https://" };
  return { ok: true, credit: credit || null, url };
}

/** A credit link is only used if it is a plain https:// address. */
export function safeCreditUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" ? u.href : null;
  } catch {
    return null;
  }
}
