-- Leader Marketing Portal - Layer 1: core schema
-- Verticals -> Products -> Assets -> Asset versions, plus users, roles, audit.

create extension if not exists pg_trgm with schema extensions;

-- ---------- Enums ----------
create type public.vertical_role as enum ('owner', 'contributor');
create type public.asset_type as enum (
  'brochure', 'datasheet', 'image', 'video', 'presentation',
  'certificate', 'manual', 'case_study', 'other'
);
create type public.asset_status as enum ('draft', 'approved', 'archived');

-- ---------- Access config ----------
create table public.allowed_domains (
  domain text primary key check (domain = lower(domain)),
  created_at timestamptz not null default now()
);

create table public.bootstrap_admins (
  email text primary key check (email = lower(email))
);

-- ---------- Users ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- Catalog ----------
create table public.verticals (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Everyone in the company is a Viewer by default; this table only holds elevated roles.
create table public.vertical_members (
  vertical_id uuid not null references public.verticals (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.vertical_role not null,
  added_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (vertical_id, user_id)
);
create index vertical_members_user_idx on public.vertical_members (user_id);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  vertical_id uuid not null references public.verticals (id) on delete restrict,
  slug text not null check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  description text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (vertical_id, slug)
);
create index products_vertical_idx on public.products (vertical_id);

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  vertical_id uuid not null references public.verticals (id) on delete restrict,
  product_id uuid references public.products (id) on delete set null, -- null = vertical-wide asset
  title text not null,
  description text,
  asset_type public.asset_type not null default 'other',
  status public.asset_status not null default 'draft',
  tags text[] not null default '{}',
  expires_at timestamptz,
  current_version_id uuid,
  search tsvector,
  created_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,          -- soft delete (trash)
  deleted_by uuid references public.profiles (id) on delete set null
);
create index assets_vertical_idx on public.assets (vertical_id);
create index assets_product_idx on public.assets (product_id);
create index assets_status_idx on public.assets (status) where deleted_at is null;
create index assets_search_idx on public.assets using gin (search);
create index assets_tags_idx on public.assets using gin (tags);
create index assets_title_trgm_idx on public.assets using gin (title extensions.gin_trgm_ops);

create table public.asset_versions (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.assets (id) on delete cascade,
  version_no int not null check (version_no > 0),
  storage_path text not null unique,
  file_name text not null,
  mime_type text,
  size_bytes bigint check (size_bytes >= 0),
  checksum text,
  notes text,
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (asset_id, version_no)
);
create index asset_versions_asset_idx on public.asset_versions (asset_id);

alter table public.assets
  add constraint assets_current_version_fk
  foreign key (current_version_id) references public.asset_versions (id) on delete set null;

-- ---------- Audit ----------
create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  vertical_id uuid references public.verticals (id) on delete set null,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_log_vertical_idx on public.audit_log (vertical_id, created_at desc);
create index audit_log_entity_idx on public.audit_log (entity_type, entity_id);

-- ---------- Permission helpers (used by RLS) ----------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select p.is_admin from public.profiles p where p.id = auth.uid()), false);
$$;

create or replace function public.my_vertical_role(v uuid)
returns public.vertical_role language sql stable security definer set search_path = '' as $$
  select m.role from public.vertical_members m where m.vertical_id = v and m.user_id = auth.uid();
$$;

-- owner or contributor (or admin): can add/edit assets & products
create or replace function public.can_edit_vertical(v uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin() or public.my_vertical_role(v) is not null;
$$;

-- owner (or admin): can approve, hard delete, manage members
create or replace function public.can_manage_vertical(v uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_admin() or public.my_vertical_role(v) = 'owner';
$$;

-- ---------- Triggers ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger verticals_updated_at before update on public.verticals
  for each row execute function public.set_updated_at();
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();
create trigger assets_updated_at before update on public.assets
  for each row execute function public.set_updated_at();

-- Signup gate: only company domains; create profile; bootstrap admins.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(new.email);
  v_domain text := split_part(lower(new.email), '@', 2);
begin
  if not exists (select 1 from public.allowed_domains d where d.domain = v_domain) then
    raise exception 'Sign-up is restricted to Leader company email addresses';
  end if;
  insert into public.profiles (id, email, full_name, is_admin)
  values (
    new.id,
    v_email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(v_email, '@', 1)),
    exists (select 1 from public.bootstrap_admins b where b.email = v_email)
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Non-admins cannot change is_admin or their email on profiles.
create or replace function public.guard_profile_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.is_admin is distinct from old.is_admin or new.email is distinct from old.email)
     and not public.is_admin()
     and auth.uid() is not null then
    raise exception 'Only admins can change admin status or email';
  end if;
  return new;
end $$;

create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

-- Assets: stamp authorship, maintain search vector, enforce owner-only approval.
create or replace function public.assets_before_write()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(auth.uid(), new.created_by);
  end if;
  new.updated_by := coalesce(auth.uid(), new.updated_by);

  -- Only vertical owners/admins can approve or archive
  if auth.uid() is not null
     and new.status in ('approved', 'archived')
     and (tg_op = 'INSERT' or new.status is distinct from old.status)
     and not public.can_manage_vertical(new.vertical_id) then
    raise exception 'Only the vertical owner can approve or archive assets';
  end if;

  -- Moving an asset to another vertical requires edit rights on the target too (RLS check handles it),
  -- and the product must belong to the same vertical.
  if new.product_id is not null and not exists (
    select 1 from public.products p where p.id = new.product_id and p.vertical_id = new.vertical_id
  ) then
    raise exception 'Product does not belong to this vertical';
  end if;

  if new.deleted_at is not null and (tg_op = 'INSERT' or old.deleted_at is null) then
    new.deleted_by := coalesce(auth.uid(), new.deleted_by);
  elsif new.deleted_at is null then
    new.deleted_by := null;
  end if;

  new.search :=
      setweight(to_tsvector('english', coalesce(new.title, '')), 'A')
   || setweight(to_tsvector('english', array_to_string(new.tags, ' ')), 'B')
   || setweight(to_tsvector('english', coalesce(new.description, '')), 'C');
  return new;
end $$;

create trigger assets_before_write before insert or update on public.assets
  for each row execute function public.assets_before_write();

-- Versions: auto-number, stamp uploader, point asset at newest version.
create or replace function public.asset_versions_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.uploaded_by := coalesce(auth.uid(), new.uploaded_by);
  select coalesce(max(v.version_no), 0) + 1 into new.version_no
    from public.asset_versions v where v.asset_id = new.asset_id;
  return new;
end $$;

create trigger asset_versions_before_insert before insert on public.asset_versions
  for each row execute function public.asset_versions_before_insert();

create or replace function public.asset_versions_after_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.assets set current_version_id = new.id where id = new.asset_id;
  return new;
end $$;

create trigger asset_versions_after_insert after insert on public.asset_versions
  for each row execute function public.asset_versions_after_insert();

-- Generic audit trigger
create or replace function public.write_audit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  rec jsonb := to_jsonb(coalesce(new, old));
  v_vertical uuid;
  v_action text := lower(tg_op);
begin
  if tg_table_name = 'asset_versions' then
    select a.vertical_id into v_vertical from public.assets a where a.id = (rec ->> 'asset_id')::uuid;
  else
    v_vertical := (rec ->> 'vertical_id')::uuid;
  end if;

  if tg_table_name = 'assets' and tg_op = 'UPDATE' then
    if old.deleted_at is null and new.deleted_at is not null then v_action := 'trash';
    elsif old.deleted_at is not null and new.deleted_at is null then v_action := 'restore';
    elsif old.status is distinct from new.status then v_action := 'status:' || new.status::text;
    end if;
  end if;

  insert into public.audit_log (actor_id, action, entity_type, entity_id, vertical_id, details)
  values (
    auth.uid(),
    v_action,
    tg_table_name,
    case when tg_table_name = 'vertical_members' then (rec ->> 'user_id')::uuid else (rec ->> 'id')::uuid end,
    v_vertical,
    case when tg_op = 'UPDATE' then jsonb_build_object('before', to_jsonb(old) - 'search', 'after', to_jsonb(new) - 'search')
         else rec - 'search' end
  );
  return coalesce(new, old);
end $$;

create trigger audit_assets after insert or update or delete on public.assets
  for each row execute function public.write_audit();
create trigger audit_asset_versions after insert or delete on public.asset_versions
  for each row execute function public.write_audit();
create trigger audit_products after insert or update or delete on public.products
  for each row execute function public.write_audit();
create trigger audit_vertical_members after insert or update or delete on public.vertical_members
  for each row execute function public.write_audit();

-- ---------- Seed ----------
insert into public.allowed_domains (domain) values
  ('leaderedutech.com'), ('leaderlifesciences.com'), ('leaderhealthcaregroup.com');

insert into public.bootstrap_admins (email) values ('aditya@leaderedutech.com');

insert into public.verticals (slug, name) values
  ('edutech', 'Edutech'),
  ('simulation', 'Simulation'),
  ('dermatology', 'Dermatology'),
  ('medical', 'Medical Division'),
  ('life-sciences', 'Life Sciences');
