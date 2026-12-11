begin;

create schema if not exists amesa_private;
revoke all on schema amesa_private from public;
grant usage on schema amesa_private to anon, authenticated;

create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  slug text unique not null check (slug ~ '^[a-z0-9][a-z0-9-]{0,62}$' and slug not in ('admin', 'assets', 'fotos', 'modelos')),
  status text not null default 'active' check (status in ('active', 'inactive', 'suspended'))
);

create table public.restaurant_owners (
  restaurant_id uuid primary key references public.restaurants(id) on delete cascade,
  email text not null check (email = lower(btrim(email)) and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
);

-- Os administradores anteriores passam a administrar somente o cardápio legado.
insert into public.restaurants(id, name, slug)
values ('20000000-0000-4000-8000-000000000001', 'Trattoria Oliva', 'oliva');

create table public.legacy_restaurant_admins (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (restaurant_id, user_id)
);

insert into public.legacy_restaurant_admins(restaurant_id, user_id)
select '20000000-0000-4000-8000-000000000001', user_id from public.menu_admins;

create table public.master_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.dishes
  add column restaurant_id uuid references public.restaurants(id) on delete cascade,
  add column photo_urls text[] not null default '{}' check (cardinality(photo_urls) <= 16);
update public.dishes set restaurant_id = '20000000-0000-4000-8000-000000000001';
alter table public.dishes alter column restaurant_id set not null;
create index dishes_restaurant_order on public.dishes(restaurant_id, sort_order, name);

alter table public.restaurants enable row level security;
alter table public.restaurant_owners enable row level security;
alter table public.legacy_restaurant_admins enable row level security;
alter table public.master_admins enable row level security;

revoke all on public.restaurants, public.restaurant_owners, public.legacy_restaurant_admins, public.master_admins from public, anon, authenticated;
grant select on public.restaurants to anon, authenticated;
grant insert, update, delete on public.restaurants to authenticated;
grant select, insert, update on public.restaurant_owners to authenticated;
grant select on public.master_admins to authenticated;

create function amesa_private.is_master()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.master_admins where user_id = (select auth.uid()))
$$;

create function amesa_private.owns_restaurant(target text, active_only boolean)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.restaurants r
    where r.id::text = target and (not active_only or r.status = 'active')
      and (
        exists (
          select 1 from public.restaurant_owners o join auth.users u on lower(u.email) = o.email
          where o.restaurant_id = r.id and u.id = (select auth.uid()) and u.email_confirmed_at is not null
        )
        or (
          not exists (select 1 from public.restaurant_owners o where o.restaurant_id = r.id)
          and exists (
            select 1 from public.legacy_restaurant_admins l
            where l.restaurant_id = r.id and l.user_id = (select auth.uid())
          )
        )
      )
  )
$$;

create function amesa_private.restaurant_is_active(target uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.restaurants where id = target and status = 'active')
$$;

revoke all on function amesa_private.is_master(), amesa_private.owns_restaurant(text, boolean),
  amesa_private.restaurant_is_active(uuid) from public, anon, authenticated;
grant execute on function amesa_private.is_master(), amesa_private.owns_restaurant(text, boolean) to authenticated;
grant execute on function amesa_private.restaurant_is_active(uuid) to anon, authenticated;

create policy "Master consulta o próprio acesso" on public.master_admins
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Restaurantes ativos" on public.restaurants
  for select to anon, authenticated using (status = 'active');
create policy "Dono consulta seu restaurante" on public.restaurants
  for select to authenticated using (amesa_private.owns_restaurant(id::text, false));
create policy "Master gerencia restaurantes" on public.restaurants
  for all to authenticated using ((select amesa_private.is_master())) with check ((select amesa_private.is_master()));
create policy "Master gerencia vínculos" on public.restaurant_owners
  for all to authenticated using ((select amesa_private.is_master())) with check ((select amesa_private.is_master()));

create function public.save_restaurant(target_id uuid, restaurant_name text, restaurant_slug text, restaurant_status text, owner_email text)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare saved_id uuid;
begin
  if not amesa_private.is_master() then
    raise insufficient_privilege using message = 'Acesso exclusivo do administrador master.';
  end if;
  if target_id is null then
    insert into public.restaurants(name, slug, status)
    values (btrim(restaurant_name), lower(btrim(restaurant_slug)), restaurant_status) returning id into saved_id;
  else
    update public.restaurants set name = btrim(restaurant_name), slug = lower(btrim(restaurant_slug)), status = restaurant_status
    where id = target_id returning id into strict saved_id;
  end if;
  if nullif(btrim(owner_email), '') is not null then
    insert into public.restaurant_owners(restaurant_id, email) values (saved_id, lower(btrim(owner_email)))
    on conflict (restaurant_id) do update set email = excluded.email;
  elsif target_id is null then
    raise check_violation using message = 'Informe o e-mail do responsável.';
  end if;
  return saved_id;
end;
$$;
revoke all on function public.save_restaurant(uuid, text, text, text, text) from public, anon, authenticated;
grant execute on function public.save_restaurant(uuid, text, text, text, text) to authenticated;

create function public.my_restaurant_access(target_id uuid)
returns boolean language sql stable security invoker set search_path = '' as $$
  select amesa_private.owns_restaurant(target_id::text, true)
$$;
revoke all on function public.my_restaurant_access(uuid) from public, anon, authenticated;
grant execute on function public.my_restaurant_access(uuid) to authenticated;

drop policy "Visitantes leem pratos publicados" on public.dishes;
drop policy "Administradores gerenciam pratos" on public.dishes;
create policy "Pratos publicados de restaurantes ativos" on public.dishes for select to anon, authenticated
  using (published and amesa_private.restaurant_is_active(restaurant_id));
create policy "Dono gerencia exclusivamente seu cardápio ativo" on public.dishes for all to authenticated
  using (amesa_private.owns_restaurant(restaurant_id::text, true))
  with check (amesa_private.owns_restaurant(restaurant_id::text, true));
-- Um dono de vários restaurantes também não pode mover pratos entre eles.
revoke update on public.dishes from authenticated;
grant update (name, description, category, price_cents, photo_url, photo_urls, published, featured,
  diameter_cm, glb_url, usdz_url, illustrative_model, sort_order) on public.dishes to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('menu-media', 'menu-media', true, 20971520, array[
  'image/jpeg', 'image/png', 'image/webp', 'model/gltf-binary', 'model/vnd.usdz+zip'
]);

create policy "Dono envia arquivos ao próprio restaurante" on storage.objects for insert to authenticated
  with check (bucket_id = 'menu-media' and amesa_private.owns_restaurant((storage.foldername(name))[1], true));
create policy "Dono localiza arquivos do próprio restaurante" on storage.objects for select to authenticated
  using (bucket_id = 'menu-media' and amesa_private.owns_restaurant((storage.foldername(name))[1], true));
create policy "Dono remove arquivos do próprio restaurante" on storage.objects for delete to authenticated
  using (bucket_id = 'menu-media' and amesa_private.owns_restaurant((storage.foldername(name))[1], true));

commit;
