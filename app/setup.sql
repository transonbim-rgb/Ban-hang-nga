-- Cài đặt dữ liệu cho app Bán hàng Nga.
-- Trước khi chạy: thay email_cua_anh@gmail.com (1 chỗ, ở mục 2) bằng email anh dùng để đăng nhập app.
-- Chạy trong Supabase: SQL Editor → New query → dán toàn bộ → Run.

-- 1. Bảng dữ liệu (sản phẩm, khách, chiến dịch)
create table if not exists public.bh_items (
  id text primary key,
  col text not null check (col in ('products','convos','campaigns','settings')),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2. Chỉ email của anh được đọc/ghi (kể cả khi dùng chung dự án với app gia phả)
create or replace function public.bh_is_owner() returns boolean
language sql stable as $$
  select coalesce(auth.jwt() ->> 'email', '') = 'email_cua_anh@gmail.com'
$$;

alter table public.bh_items enable row level security;
drop policy if exists bh_owner_all on public.bh_items;
create policy bh_owner_all on public.bh_items
  for all to authenticated
  using (public.bh_is_owner()) with check (public.bh_is_owner());

-- 3. Đồng bộ tức thời giữa điện thoại và máy tính
do $$ begin
  alter publication supabase_realtime add table public.bh_items;
exception when duplicate_object then null; end $$;

-- 4. Kho lưu ảnh/video quảng cáo (riêng tư)
insert into storage.buckets (id, name, public, file_size_limit)
values ('banhang', 'banhang', false, 52428800)
on conflict (id) do nothing;

drop policy if exists bh_files_read on storage.objects;
drop policy if exists bh_files_write on storage.objects;
drop policy if exists bh_files_delete on storage.objects;
create policy bh_files_read on storage.objects for select to authenticated
  using (bucket_id = 'banhang' and public.bh_is_owner());
create policy bh_files_write on storage.objects for insert to authenticated
  with check (bucket_id = 'banhang' and public.bh_is_owner());
create policy bh_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'banhang' and public.bh_is_owner());
