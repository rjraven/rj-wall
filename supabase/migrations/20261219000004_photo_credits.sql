-- Optional photo credits that appear only when you point at (or tap) a photo.
--
-- Two optional columns on posts:
--   image_credit      who took the photo, e.g. "Jomarliponphoto · CC BY-SA 4.0" (max 120 characters)
--   image_credit_url  a link to the photo's source page (https only, max 300 characters)
--
-- Visitors may fill them in when they post a photo, or leave them empty.
-- A credit is only allowed on a post that has a photo. Nobody can change them later
-- (UPDATE stays revoked).

alter table public.posts add column if not exists image_credit text null;
alter table public.posts add column if not exists image_credit_url text null;

do $$
begin
  alter table public.posts
    add constraint posts_image_credit_length
    check (image_credit is null or char_length(btrim(image_credit)) between 1 and 120);
exception when duplicate_object then null;
end $$;

do $$
begin
  alter table public.posts
    add constraint posts_image_credit_url_https
    check (image_credit_url is null or (image_credit_url ~ '^https://[^[:space:]<>"]+$' and char_length(image_credit_url) <= 300));
exception when duplicate_object then null;
end $$;

do $$
begin
  alter table public.posts
    add constraint posts_image_credit_needs_photo
    check ((image_credit is null and image_credit_url is null) or image_url is not null);
exception when duplicate_object then null;
end $$;

-- Visitors may add these two columns when they post (still no UPDATE or DELETE).
grant insert (image_credit, image_credit_url) on public.posts to anon, authenticated;

-- Move the credits of the two Toledo photos out of the message text.
update public.posts
set message = regexp_replace(message, '\s*Photo: Jomarliponphoto, CC BY-SA 4\.0 \(Wikimedia Commons\)\s*$', ''),
    image_credit = 'Jomarliponphoto · CC BY-SA 4.0',
    image_credit_url = 'https://commons.wikimedia.org/wiki/File:View_of_Malubog_Lake_in_Toledo.jpg'
where message like 'Malubog Lake%Photo: Jomarliponphoto, CC BY-SA 4.0 (Wikimedia Commons)'
  and image_url is not null;

update public.posts
set message = regexp_replace(message, '\s*Photo: Oliver Nunez Jr\., CC BY 3\.0 \(Wikimedia Commons\)\s*$', ''),
    image_credit = 'Oliver Nunez Jr. · CC BY 3.0',
    image_credit_url = 'https://commons.wikimedia.org/wiki/File:TanonStraitFromToledoCityBoulevard.JPG'
where message like 'Sunset walk%Photo: Oliver Nunez Jr., CC BY 3.0 (Wikimedia Commons)'
  and image_url is not null;
