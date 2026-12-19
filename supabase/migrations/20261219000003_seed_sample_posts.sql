-- RJ's Wall: three friendly sample posts so the wall is not empty on day one.
-- Only added if the wall has no posts yet.

insert into public.posts (author, message, created_at)
select author, message, now() - age
from (values
  ('Jomar', 'Fixed a bug at 2am, made two more. Still counts as progress, right? Kape first, then commit.', interval '3 hours'),
  ('Bea',   'Cebu traffic is just a loading spinner you can drive in. At least the lechon was worth it!', interval '45 minutes'),
  ('Paolo', 'Me: "I''ll only push one small change." Also me: 14 files changed. Hello from Toledo City!', interval '5 minutes')
) as seed(author, message, age)
where not exists (select 1 from public.posts);
