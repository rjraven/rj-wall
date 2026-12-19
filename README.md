# RJ's Wall

A 2008 Facebook-style **Wall**, painted in a sketchy watercolor style. Visitors type a message, press **Share**, and it is saved in **Supabase** and shown to everyone, newest first, live.

<!-- LIVE-LINK -->
**Live demo:** https://rj-wall.vercel.app
<!-- /LIVE-LINK -->

![A posted message](screenshots/02-posted-message.png)

## Features

- **Share a message**: saved in Supabase (Postgres), and still there after a refresh.
- **Feed**: the latest 50 posts, newest first, with the author's name in bold and a short time ("now", "2m", "3h").
- **Your name** box (default "Guest"), remembered in the browser (localStorage).
- **280-character limit** with a live "N characters remaining" counter. Share is disabled when the box is empty or over the limit. Emoji count as 1, the same as the database.
- **Live feed** with Supabase Realtime: new posts appear in every open tab without a refresh, never twice.
- **Photo upload** (optional) to Supabase Storage: public bucket `wall-photos`, images only (JPG, PNG, GIF, WebP), max 5 MB.
- **Photo credit** (optional): when you add a photo you can type who took it and a link. The credit stays hidden and floats over the photo only while you point at it, tap it, or tab to it.
- Works on phone and desktop. Keyboard friendly (Tab through everything, **Ctrl+Enter** shares).
- Look: the 2008 Facebook layout (blue "wall" bar, profile column, Information box) in the same hand-painted style as my [Tic-Tac-Toe](https://github.com/rjraven/rj-tictactoe).

## Security notes (the repo is public)

- The app only uses the **public project URL** and the **anon / publishable key** (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`). These are meant for the browser. The **service_role / secret key** and the **database password** are never used or saved in any file.
- Keys live only in `.env.local`, which is blocked by `.gitignore` (together with `.vercel` and `supabase/.temp`). [`.env.example`](.env.example) shows the names with empty values.
- **Row Level Security is ON.** What a visitor can do:

  | | Read | Add | Edit | Delete |
  | --- | --- | --- | --- | --- |
  | `posts` | ✅ | ✅ (1–280 characters, not blank) | ❌ | ❌ |
  | `wall-photos` bucket | ✅ | ✅ (images only, 5 MB max) | ❌ | ❌ |

  Visitors also cannot pick a post's id or time, and a post's photo link must point to this project's `wall-photos` bucket. A photo credit is only allowed on a post with a photo (max 120 characters), and its link must be `https://`.
- **Secret scan before every push**: `4-publish.bat` and `5-update.bat` run [`scripts/secret-scan.mjs`](scripts/secret-scan.mjs) on every file Git would upload. It stops the upload if it finds anything that looks like a key, token, password, or a `.env` / `.vercel` / `supabase/.temp` file.

All database rules are in [`supabase/migrations/`](supabase/migrations).

## How to run

**Windows, the easy way (double-click, in order):**

| File | What it does |
| --- | --- |
| `1-setup.bat` | Installs Node.js, Git, GitHub CLI and Vercel CLI if missing, logs you in, runs `npm install` |
| `2-supabase.bat` | Links your free Supabase project, runs the migrations, saves the public URL + key to `.env.local` |
| `3-run-local.bat` | Runs the tests, starts the wall, opens http://localhost:3000 |
| `4-publish.bat` | First publish: tests + build, secret scan, public GitHub repo, Vercel production deploy, saves links to `LINKS.txt` |
| `5-update.bat` | After any change: tests + build, secret scan, commit + push, deploy to production |

**Any computer (terminal):**

```bash
npm install
cp .env.example .env.local      # then fill in your Supabase URL + anon key
npx supabase link --project-ref <your-project-id>
npx supabase db push            # creates the table, rules, bucket and sample posts
npm test                        # unit tests (Vitest)
npm run dev                     # http://localhost:3000
```

## Tech used

- [Next.js](https://nextjs.org) 16 (App Router) + React 19 + TypeScript
- Tailwind CSS 4 + shadcn/ui (Button, Card, Input, Textarea)
- Supabase: Postgres + Row Level Security, Realtime, Storage (`@supabase/supabase-js`)
- Vitest for unit tests
- Hand-made SVG art (watercolor and pencil filters), no image files
- Hosted on Vercel

## Project layout

```
lib/wall.ts                 rules: trim, empty check, 280 limit, image check, time-ago, merge feed
lib/wall.test.ts            unit tests for all of the above
lib/supabase.ts             Supabase client (public URL + anon key only)
components/wall.tsx         the composer and live feed
components/watercolor.tsx   painted washes, pencil lines, avatars
supabase/migrations/        table + RLS + Realtime, photo bucket + policies, 3 sample posts, photo credits
scripts/secret-scan.mjs     the pre-push secret scan (+ tests)
screenshots/                01-empty-box, 02-posted-message, 03-live-feed, 04-photo-post
```

## Screenshots

| Empty box | Live feed (second tab) | Photo post |
| --- | --- | --- |
| ![Empty box](screenshots/01-empty-box.png) | ![Live feed](screenshots/03-live-feed.png) | ![Photo post](screenshots/04-photo-post.png) |

**Photo credits:** the Toledo City photos posted on the live wall (and shown in the screenshots) are from Wikimedia Commons:
- [“View of Malubog Lake in Toledo”](https://commons.wikimedia.org/wiki/File:View_of_Malubog_Lake_in_Toledo.jpg) by Jomarliponphoto, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)
- [“Tañon Strait from Toledo City Boulevard”](https://commons.wikimedia.org/wiki/File:TanonStraitFromToledoCityBoulevard.JPG) by Oliver Nunez Jr., [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)

The profile photo is my own.

---

Built by RJ Raven Lariosa · [github.com/rjraven](https://github.com/rjraven) · made with AI help (Claude)
