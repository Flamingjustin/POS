create table public.site_layouts (
  id smallint primary key default 1 check (id = 1),
  layout jsonb not null check (jsonb_typeof(layout) = 'object' and pg_column_size(layout) <= 50000),
  updated_at timestamptz not null default now()
);

alter table public.site_layouts enable row level security;
revoke all on public.site_layouts from public, anon, authenticated;
grant select on public.site_layouts to anon, authenticated;
grant insert, update, delete on public.site_layouts to authenticated;

create policy "Anyone can read the published UI layout"
  on public.site_layouts for select to anon, authenticated
  using (true);

create policy "Admins can manage the published UI layout"
  on public.site_layouts for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'site_layouts'
    ) then
    alter publication supabase_realtime add table public.site_layouts;
  end if;
end;
$$;
