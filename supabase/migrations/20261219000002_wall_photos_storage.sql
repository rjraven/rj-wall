-- RJ's Wall: public photo bucket "wall-photos".
-- Anyone can view and upload photos; images only (JPG, PNG, GIF, WebP), max 5 MB.
-- Nobody can change or delete photos through the API (no update/delete policies).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'wall-photos',
  'wall-photos',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/gif', 'image/webp']
)
on conflict (id) do update
  set public             = excluded.public,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Anyone can view wall photos" on storage.objects;
create policy "Anyone can view wall photos"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'wall-photos');

drop policy if exists "Anyone can upload wall photos" on storage.objects;
create policy "Anyone can upload wall photos"
  on storage.objects for insert
  to anon, authenticated
  with check (
    bucket_id = 'wall-photos'
    and lower(storage.extension(name)) in ('jpg', 'jpeg', 'png', 'gif', 'webp')
  );
