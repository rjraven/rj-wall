-- RJ's Wall: the posts table, Row Level Security, and Realtime.
-- Visitors (the "anon" role) may READ and ADD posts. Nobody may edit or delete them.

create table if not exists public.posts (
  id          uuid        primary key default gen_random_uuid(),
  author      text        not null default 'Guest'
                          check (char_length(btrim(author)) between 1 and 40),
  message     text        not null
                          check (char_length(message) between 1 and 280
                                 and char_length(btrim(message)) >= 1),
  image_url   text        null
                          check (image_url is null
                                 or image_url ~ '^https://[a-z0-9.-]+/storage/v1/object/public/wall-photos/[A-Za-z0-9._/-]+$'),
  created_at  timestamptz not null default now()
);

comment on table public.posts is 'Messages on RJ''s Wall. Public read + insert, no update/delete.';

-- The feed asks for the newest 50 posts.
create index if not exists posts_created_at_idx on public.posts (created_at desc);

-- ---------- Row Level Security ----------
alter table public.posts enable row level security;

drop policy if exists "Anyone can read posts" on public.posts;
create policy "Anyone can read posts"
  on public.posts for select
  to anon, authenticated
  using (true);

drop policy if exists "Anyone can add a post" on public.posts;
create policy "Anyone can add a post"
  on public.posts for insert
  to anon, authenticated
  with check (
    char_length(message) between 1 and 280
    and char_length(btrim(message)) >= 1
    and char_length(btrim(author)) between 1 and 40
  );

-- No UPDATE or DELETE policies = nobody can edit or delete posts through the API.
-- Belt and braces: also take the table-level permissions away.
revoke update, delete, truncate on public.posts from anon, authenticated;

-- Visitors must not pick their own id or time.
revoke insert on public.posts from anon, authenticated;
grant select on public.posts to anon, authenticated;
grant insert (author, message, image_url) on public.posts to anon, authenticated;

-- ---------- Realtime ----------
-- Send new posts to everyone who has the page open.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'posts'
     ) then
    alter publication supabase_realtime add table public.posts;
  end if;
end
$$;
