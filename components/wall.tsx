"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PaintAvatar, PencilLine } from "@/components/watercolor";
import { PHOTO_BUCKET, SUPABASE_URL, getSupabase } from "@/lib/supabase";
import {
  DEFAULT_AUTHOR,
  FEED_LIMIT,
  IMAGE_TYPES,
  MAX_AUTHOR,
  isOurPhotoUrl,
  safeCreditUrl,
  validateCredit,
  MAX_CREDIT,
  MAX_CREDIT_URL,
  mergePosts,
  normalizeAuthor,
  remaining,
  timeAgo,
  validateImage,
  validateMessage,
  type Post,
} from "@/lib/wall";
import { cn } from "@/lib/utils";

const NAME_KEY = "rj-wall-name";
const BASIC_COLUMNS = "id, author, message, image_url, created_at";
const COLUMNS = `${BASIC_COLUMNS}, image_credit, image_credit_url`;

function loadName(): string {
  try {
    return window.localStorage.getItem(NAME_KEY) ?? DEFAULT_AUTHOR;
  } catch {
    return DEFAULT_AUTHOR;
  }
}
function saveName(name: string) {
  try {
    window.localStorage.setItem(NAME_KEY, name);
  } catch {
    /* storage blocked (private mode) — the name still works for this visit */
  }
}

type Status = { kind: "idle" } | { kind: "error"; text: string } | { kind: "ok"; text: string };

export function Wall() {
  const supabase = getSupabase();
  const [posts, setPosts] = useState<Post[]>([]);
  const columnsRef = useRef(COLUMNS);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const [freshIds, setFreshIds] = useState<Set<string>>(new Set());

  const [message, setMessage] = useState("");
  const [author, setAuthor] = useState(DEFAULT_AUTHOR);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [credit, setCredit] = useState("");
  const [creditUrl, setCreditUrl] = useState("");
  const [sharing, setSharing] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [now, setNow] = useState<Date | null>(null); // set in the browser only

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const ids = { msg: useId(), name: useId(), count: useId(), photo: useId(), credit: useId(), creditUrl: useId(), creditHint: useId() };

  const left = remaining(message);
  const check = validateMessage(message);
  const canShare = check.ok && !sharing && !!supabase;

  // ---- load name, keep relative times fresh ----
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read from localStorage after mount
    setAuthor(loadName());
    setNow(new Date());
    const t = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  // Remember which posts are on screen, so a post that arrives twice (our own insert
  // + Realtime) is only added and highlighted once.
  const shownIds = useRef<Set<string>>(new Set());
  useEffect(() => {
    shownIds.current = new Set(posts.map((p) => p.id));
  }, [posts]);

  const addPosts = useCallback((incoming: Post[], highlight: boolean) => {
    const added = incoming.map((p) => p.id).filter((id) => !shownIds.current.has(id));
    added.forEach((id) => shownIds.current.add(id));
    setPosts((current) => mergePosts(current, incoming));
    if (highlight && added.length) {
      setFreshIds((s) => new Set([...s, ...added]));
      window.setTimeout(() => setFreshIds((s) => new Set([...s].filter((id) => !added.includes(id)))), 2600);
    }
  }, []);

  const fetchPosts = useCallback(async () => {
    if (!supabase) return;
    const load = (columns: string) =>
      supabase.from("posts").select(columns).order("created_at", { ascending: false }).limit(FEED_LIMIT);
    let { data, error } = await load(columnsRef.current);
    // Older database without the photo-credit columns: carry on without them.
    if (error && columnsRef.current !== BASIC_COLUMNS) {
      columnsRef.current = BASIC_COLUMNS;
      ({ data, error } = await load(BASIC_COLUMNS));
    }
    if (error) {
      setLoadError("Could not load the wall. Please refresh the page.");
    } else {
      setLoadError(null);
      setPosts((current) => mergePosts(current, (data ?? []) as unknown as Post[]));
    }
    setLoading(false);
  }, [supabase]);

  // ---- first load + Realtime ----
  useEffect(() => {
    if (!supabase) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- nothing to load without Supabase
      setLoading(false);
      return;
    }
    void fetchPosts();
    const channel = supabase
      .channel("wall-posts")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "posts" }, (payload) => {
        addPosts([payload.new as Post], true);
      })
      .subscribe((state) => {
        setLive(state === "SUBSCRIBED");
        // After a reconnect, catch up on anything we missed.
        if (state === "SUBSCRIBED") void fetchPosts();
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, fetchPosts, addPosts]);

  // ---- photo picker ----
  useEffect(() => {
    if (!photo) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clear the preview when the photo is removed
      setPhotoPreview(null);
      return;
    }
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  function onPickPhoto(file: File | undefined) {
    if (!file) return;
    const ok = validateImage(file);
    if (!ok.ok) {
      setStatus({ kind: "error", text: ok.error });
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    setStatus({ kind: "idle" });
    setPhoto(file);
  }

  function removePhoto() {
    setPhoto(null);
    setCredit("");
    setCreditUrl("");
    if (fileRef.current) fileRef.current.value = "";
  }

  // ---- share ----
  async function share(e?: FormEvent) {
    e?.preventDefault();
    if (!supabase || sharing) return;
    const msg = validateMessage(message);
    if (!msg.ok) {
      setStatus({ kind: "error", text: msg.error });
      return;
    }
    const photoCredit = photo ? validateCredit(credit, creditUrl) : null;
    if (photoCredit && !photoCredit.ok) {
      setStatus({ kind: "error", text: photoCredit.error });
      return;
    }
    const name = normalizeAuthor(author);
    setSharing(true);
    setStatus({ kind: "idle" });
    try {
      let image_url: string | null = null;
      if (photo) {
        const img = validateImage(photo);
        if (!img.ok) throw new Error(img.error);
        const path = `${crypto.randomUUID()}.${img.ext}`;
        const up = await supabase.storage
          .from(PHOTO_BUCKET)
          .upload(path, photo, { contentType: photo.type, cacheControl: "31536000", upsert: false });
        if (up.error) throw new Error("The photo could not be uploaded. Please try a different image.");
        image_url = supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
      }
      const { data, error } = await supabase
        .from("posts")
        .insert({
          author: name,
          message: msg.value,
          image_url,
          // Optional credit, only sent when the visitor typed one (and only with a photo).
          ...(image_url && photoCredit?.ok && photoCredit.credit ? { image_credit: photoCredit.credit } : {}),
          ...(image_url && photoCredit?.ok && photoCredit.url ? { image_credit_url: photoCredit.url } : {}),
        })
        .select(columnsRef.current)
        .single();
      if (error || !data) throw new Error("Your post could not be shared. Please try again.");
      addPosts([data as unknown as Post], true);
      setMessage("");
      removePhoto();
      setAuthor(name);
      saveName(name);
      setStatus({ kind: "ok", text: "Shared!" });
      textareaRef.current?.focus();
    } catch (err) {
      setStatus({ kind: "error", text: err instanceof Error ? err.message : "Something went wrong." });
    } finally {
      setSharing(false);
    }
  }

  function onMessageKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      if (canShare) void share();
    }
  }

  return (
    <section aria-labelledby="wall-heading" className="min-w-0">
      {/* The visible "Wall" label lives in the profile column (as in the brief); this one is for screen readers. */}
      <h2 id="wall-heading" className="sr-only">
        Wall
      </h2>

      {!supabase && (
        <p role="alert" className="sketch-border-thin! mb-4 bg-[#fff4cc]/70 p-3 text-[16px]">
          The wall is not connected to Supabase yet. Double-click <b>2-supabase.bat</b> to set it up, then restart the
          app.
        </p>
      )}

      {/* ---------- composer ---------- */}
      <form onSubmit={share} className="sketch-border! bg-white/60 p-3 sm:p-4" aria-label="Write on the wall">
        <label htmlFor={ids.msg} className="sr-only">
          What&apos;s on your mind?
        </label>
        <Textarea
          id={ids.msg}
          ref={textareaRef}
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            if (status.kind !== "idle") setStatus({ kind: "idle" });
          }}
          onKeyDown={onMessageKeyDown}
          placeholder="What's on your mind?"
          aria-describedby={ids.count}
          aria-invalid={left < 0}
          rows={3}
          className="sketch-border-thin! min-h-[84px] resize-y bg-white/80 px-3 py-2 text-[18px] leading-snug shadow-none placeholder:text-[#9a9083] focus-visible:border-fb-blue focus-visible:ring-0 md:text-[18px]"
        />
        <p
          id={ids.count}
          aria-live="polite"
          className={cn(
            "mt-1 text-right text-[15px] tabular-nums",
            left < 0 ? "font-bold text-destructive" : "text-muted-foreground",
          )}
        >
          {left} {Math.abs(left) === 1 ? "character" : "characters"} remaining
        </p>

        {photoPreview && (
          <div className="mt-2 space-y-2.5">
            <div className="flex items-start gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen file */}
              <img
                src={photoPreview}
                alt="Selected photo preview"
                className="max-h-28 max-w-40 rounded-md border-4 border-white object-contain shadow-[0_1px_3px_rgba(0,0,0,0.25)]"
              />
              <button
                type="button"
                onClick={removePhoto}
                className="sketch-focus text-[15px] text-fb-blue-ink underline decoration-fb-blue-light underline-offset-4"
              >
                Remove photo
              </button>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label htmlFor={ids.credit} className="text-[15px] text-muted-foreground">
                  Photo credit <span className="text-[13px]">(optional)</span>
                </label>
                <Input
                  id={ids.credit}
                  value={credit}
                  maxLength={MAX_CREDIT}
                  onChange={(e) => setCredit(e.target.value)}
                  placeholder="Who took it? e.g. Juan Dela Cruz"
                  aria-describedby={ids.creditHint}
                  autoComplete="off"
                  className="sketch-border-thin! h-10 w-full bg-white/80 px-2.5 text-[16px] shadow-none focus-visible:border-fb-blue focus-visible:ring-0 md:text-[16px] mt-1 placeholder:text-[#9a9083]"
                />
              </div>
              <div>
                <label htmlFor={ids.creditUrl} className="text-[15px] text-muted-foreground">
                  Credit link <span className="text-[13px]">(optional)</span>
                </label>
                <Input
                  id={ids.creditUrl}
                  type="url"
                  inputMode="url"
                  value={creditUrl}
                  maxLength={MAX_CREDIT_URL}
                  onChange={(e) => setCreditUrl(e.target.value)}
                  placeholder="https://…"
                  aria-describedby={ids.creditHint}
                  autoComplete="off"
                  className="sketch-border-thin! h-10 w-full bg-white/80 px-2.5 text-[16px] shadow-none focus-visible:border-fb-blue focus-visible:ring-0 md:text-[16px] mt-1 placeholder:text-[#9a9083]"
                />
              </div>
            </div>
            <p id={ids.creditHint} className="text-[13px] text-muted-foreground">
              The credit stays hidden and shows only when someone points at or taps the photo.
            </p>
          </div>
        )}

        <div className="mt-2 grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2.5 sm:flex sm:flex-wrap">
          <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
            <label htmlFor={ids.name} className="shrink-0 text-[16px] text-muted-foreground">
              Your name
            </label>
            <Input
              id={ids.name}
              value={author}
              maxLength={MAX_AUTHOR}
              onChange={(e) => setAuthor(e.target.value)}
              onBlur={() => {
                const n = normalizeAuthor(author);
                setAuthor(n);
                saveName(n);
              }}
              autoComplete="nickname"
              className="sketch-border-thin! h-10 w-full bg-white/80 px-2.5 text-[17px] shadow-none focus-visible:border-fb-blue focus-visible:ring-0 sm:w-40 md:text-[17px]"
            />
          </div>

          <input
            ref={fileRef}
            id={ids.photo}
            type="file"
            accept={IMAGE_TYPES.join(",")}
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => onPickPhoto(e.target.files?.[0])}
          />
          <Button
            type="button"
            variant="ghost"
            onClick={() => fileRef.current?.click()}
            className="sketch-border-thin! sketch-focus h-10 justify-self-start bg-white/70 px-3 text-[16px] font-normal text-fb-blue-ink shadow-none hover:bg-fb-wash/40 focus-visible:ring-0"
            aria-describedby={ids.photo + "-hint"}
          >
            📷 {photo ? "Change photo" : "Add photo"}
          </Button>
          <span id={ids.photo + "-hint"} className="sr-only">
            Optional. JPG, PNG, GIF or WebP, up to 5 MB.
          </span>

          <Button
            type="submit"
            disabled={!canShare}
            className="sketch-border! sketch-focus h-10 justify-self-end border-fb-blue-ink! bg-fb-blue px-7 font-hand text-[24px] font-bold text-white shadow-none hover:bg-fb-blue-ink focus-visible:ring-0 disabled:opacity-45 sm:ml-auto"
          >
            {sharing ? "Sharing…" : "Share"}
          </Button>
        </div>

        {status.kind !== "idle" && (
          <p
            role={status.kind === "error" ? "alert" : "status"}
            className={cn("pt-2 text-[15px]", status.kind === "error" ? "text-destructive" : "text-[#3c763d]")}
          >
            {status.text}
          </p>
        )}
      </form>

      {/* ---------- feed ---------- */}
      {supabase && (
        <p className="mt-4 flex items-center justify-end gap-1.5 text-[14px] text-muted-foreground" aria-live="polite">
          <span aria-hidden className={cn("inline-block size-2.5 rounded-full", live ? "bg-[#4caf50]" : "bg-[#b9b0a3]")} />
          {live ? "Live: new posts appear by themselves" : "Connecting…"}
        </p>
      )}
      <div aria-live="polite" aria-busy={loading}>
        {loading && <p className="py-6 text-center text-muted-foreground">Loading the wall…</p>}
        {loadError && (
          <p role="alert" className="py-4 text-destructive">
            {loadError}
          </p>
        )}
        {!loading && !loadError && supabase && posts.length === 0 && (
          <p className="py-6 text-center text-muted-foreground">No posts yet. Be the first to write on the wall!</p>
        )}

        <ol aria-label="Wall posts">
          {posts.map((p, i) => (
            <li key={p.id} className={cn("rounded-md", freshIds.has(p.id) && "animate-post-in")}>
              <div className="flex gap-3 px-1 py-3.5">
                <PaintAvatar name={p.author} className="size-11 sm:size-12" />
                <article className="min-w-0 flex-1">
                  <h3 className="font-hand text-[24px] leading-none font-bold text-fb-blue-ink">{p.author}</h3>
                  <p className="mt-1 whitespace-pre-wrap break-words text-[17px] leading-snug text-ink sm:text-[18px]">
                    {p.message}
                  </p>
                  {isOurPhotoUrl(p.image_url, SUPABASE_URL) && <PostPhoto post={p} />}
                  <p className="mt-1 text-[14px] text-muted-foreground">
                    <time dateTime={p.created_at} title={new Date(p.created_at).toLocaleString()}>
                      {now ? timeAgo(p.created_at, now) : ""}
                    </time>
                  </p>
                </article>
              </div>
              <PencilLine variant={i} />
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/**
 * A post's photo. If the photo has a credit, it floats over the photo only while you
 * point at it, tap it, or tab to it, and goes away again when you move off.
 */
function PostPhoto({ post }: { post: Post }) {
  const [open, setOpen] = useState(false);
  const link = safeCreditUrl(post.image_credit_url);
  const credit = post.image_credit?.trim() || (link ? "source" : "");
  const photo = (
    // eslint-disable-next-line @next/next/no-img-element -- photos come from our public Supabase bucket
    <img
      src={post.image_url!}
      alt={`Photo shared by ${post.author}`}
      loading="lazy"
      className={cn(
        "max-h-80 max-w-full rounded-md border-[5px] border-white object-contain shadow-[0_1px_4px_rgba(0,0,0,0.22)]",
        credit ? "block" : "mt-2.5",
      )}
    />
  );
  if (!credit) return photo;

  return (
    <figure
      tabIndex={0}
      aria-label={`Photo shared by ${post.author}. Show photo credit`}
      className="group relative mt-2.5 w-fit max-w-full rounded-md outline-none sketch-focus"
      onClick={() => setOpen((o) => !o)}
      onMouseLeave={() => setOpen(false)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      {photo}
      <figcaption
        className={cn(
          "pointer-events-none invisible absolute bottom-[9px] left-[9px] max-w-[calc(100%-18px)] rounded-md bg-[rgba(30,36,46,0.8)] px-2 py-1 text-[13px] leading-tight text-white opacity-0 shadow-sm transition-[opacity,visibility] duration-150",
          "group-hover:pointer-events-auto group-hover:visible group-hover:opacity-100",
          "group-focus-within:pointer-events-auto group-focus-within:visible group-focus-within:opacity-100",
          open && "pointer-events-auto visible opacity-100",
        )}
      >
        Photo:{" "}
        {link ? (
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer nofollow ugc"
            className="underline decoration-white/60 underline-offset-2 hover:decoration-white"
            onClick={(e) => e.stopPropagation()}
          >
            {credit}
          </a>
        ) : (
          credit
        )}
      </figcaption>
    </figure>
  );
}
