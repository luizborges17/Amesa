begin;

create table public.menu_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table public.dishes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  description text not null check (length(btrim(description)) between 1 and 600),
  category text not null check (length(btrim(category)) between 1 and 60),
  price_cents integer not null check (price_cents between 0 and 99999999),
  photo_url text not null check (photo_url ~ '^(https?://[^[:space:]]+|/[^/[:space:]][^[:space:]]*)$'),
  published boolean not null default false,
  featured boolean not null default false,
  diameter_cm numeric(5,2) check (diameter_cm > 0),
  glb_url text check (glb_url ~ '^(https?://[^[:space:]]+|/[^/[:space:]][^[:space:]]*)$'),
  usdz_url text check (usdz_url ~ '^(https?://[^[:space:]]+|/[^/[:space:]][^[:space:]]*)$'),
  illustrative_model boolean not null default true,
  sort_order integer not null default 0 check (sort_order >= 0),
  check ((glb_url is null and usdz_url is null) or diameter_cm is not null)
);

create index dishes_published_order on public.dishes (sort_order, name) where published;

alter table public.menu_admins enable row level security;
alter table public.dishes enable row level security;

revoke all on public.menu_admins, public.dishes from public, anon, authenticated;
grant select on public.menu_admins to authenticated;
grant select on public.dishes to anon, authenticated;
grant insert, update, delete on public.dishes to authenticated;

create policy "Usuário consulta seu próprio acesso"
  on public.menu_admins for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Visitantes leem pratos publicados"
  on public.dishes for select to anon, authenticated
  using (published);

create policy "Administradores gerenciam pratos"
  on public.dishes for all to authenticated
  using (exists (select 1 from public.menu_admins where user_id = (select auth.uid())))
  with check (exists (select 1 from public.menu_admins where user_id = (select auth.uid())));

commit;
