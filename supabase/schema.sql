-- 내 서재 3차: 책·기록 테이블과 사진 저장소 (Supabase SQL Editor에서 한 번 실행)
-- 모든 행에 user_id를 두고, 행 수준 보안(RLS)으로 "로그인한 사람은 자기 행만" 읽고 쓰게 한다.
-- 지운 책·기록은 deleted_at을 채워 남겨 두어(소프트 삭제) 다른 기기에도 '지웠다'는 사실을 전한다.

create table if not exists public.books (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  title text not null,
  author text not null default '',
  pages integer,
  current_page integer not null default 0,
  color text,
  cover_url text,
  isbn text,
  added_at timestamptz,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

create table if not exists public.records (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  book_id text not null,
  quote text not null,
  note text not null default '',
  page integer,
  photo_id text,
  created_at timestamptz,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

alter table public.books enable row level security;
alter table public.records enable row level security;

-- 로그인한 사람만 이 테이블에 손댈 수 있게 한다 (어떤 행인지는 아래 RLS 규칙이 다시 막는다)
revoke all on table public.books, public.records from anon, authenticated;
grant select, insert, update, delete on table public.books, public.records to authenticated;

create policy "books: 내 것만 보기" on public.books for select to authenticated using ((select auth.uid()) = user_id);
create policy "books: 내 것만 넣기" on public.books for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "books: 내 것만 고치기" on public.books for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "books: 내 것만 지우기" on public.books for delete to authenticated using ((select auth.uid()) = user_id);

create policy "records: 내 것만 보기" on public.records for select to authenticated using ((select auth.uid()) = user_id);
create policy "records: 내 것만 넣기" on public.records for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "records: 내 것만 고치기" on public.records for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "records: 내 것만 지우기" on public.records for delete to authenticated using ((select auth.uid()) = user_id);

-- 두 기기가 거의 동시에 올릴 때, 더 오래된 내용으로 덮어쓰지 않게 막는다
create or replace function public.keep_newer_row() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.updated_at < old.updated_at then
    return null; -- 이 행은 고치지 않고 넘어간다
  end if;
  return new;
end;
$$;

create trigger books_keep_newer before update on public.books
  for each row execute function public.keep_newer_row();
create trigger records_keep_newer before update on public.records
  for each row execute function public.keep_newer_row();

-- 다른 기기에서 바꾸면 바로 알 수 있게 Realtime에 올린다
alter publication supabase_realtime add table public.books, public.records;

-- 기록 사진 저장소: 비공개 버킷, 각자 자기 폴더(user_id/사진id.jpg)만 쓴다
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

create policy "photos: 내 폴더만 보기" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos: 내 폴더에만 올리기" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos: 내 폴더만 바꾸기" on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "photos: 내 폴더만 지우기" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
