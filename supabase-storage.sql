-- Хранилище картинок. Выполните один раз: Supabase → SQL Editor → New query → вставить → Run.
-- Картинки (аватарки, креативы, логотипы, фото сегментов) лежат в файлах, а в базе остаются только ссылки.
-- Так база не раздувается, а трафик не тратится на картинки при каждом входе.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hub-images', 'hub-images', true, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Загружать и менять файлы могут только вошедшие сотрудники
drop policy if exists "hub images read" on storage.objects;
drop policy if exists "hub images insert" on storage.objects;
drop policy if exists "hub images update" on storage.objects;
drop policy if exists "hub images delete" on storage.objects;
create policy "hub images read" on storage.objects for select to authenticated using (bucket_id = 'hub-images');
create policy "hub images insert" on storage.objects for insert to authenticated with check (bucket_id = 'hub-images');
create policy "hub images update" on storage.objects for update to authenticated using (bucket_id = 'hub-images') with check (bucket_id = 'hub-images');
create policy "hub images delete" on storage.objects for delete to authenticated using (bucket_id = 'hub-images');
