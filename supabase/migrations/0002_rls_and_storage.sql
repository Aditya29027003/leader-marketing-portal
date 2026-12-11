-- Leader Marketing Portal - Layer 1: row-level security + storage
-- Roles:  Admin (global) | Owner (per vertical) | Contributor (per vertical) | Viewer (every signed-in employee)

alter table public.allowed_domains  enable row level security;
alter table public.bootstrap_admins enable row level security;
alter table public.profiles         enable row level security;
alter table public.verticals        enable row level security;
alter table public.vertical_members enable row level security;
alter table public.products         enable row level security;
alter table public.assets           enable row level security;
alter table public.asset_versions   enable row level security;
alter table public.audit_log        enable row level security;

-- Nothing is readable by anonymous visitors.
revoke all on all tables in schema public from anon;

-- ---------- Config tables: admin only ----------
create policy "admins manage allowed domains" on public.allowed_domains
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admins manage bootstrap admins" on public.bootstrap_admins
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- Profiles ----------
create policy "employees can see the directory" on public.profiles
  for select to authenticated using (true);
create policy "users edit own profile, admins edit any" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()))
  with check (id = (select auth.uid()) or (select public.is_admin()));

-- ---------- Verticals ----------
create policy "employees can see verticals" on public.verticals
  for select to authenticated using (true);
create policy "admins create verticals" on public.verticals
  for insert to authenticated with check ((select public.is_admin()));
create policy "admins update verticals" on public.verticals
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admins delete verticals" on public.verticals
  for delete to authenticated using ((select public.is_admin()));

-- ---------- Vertical members ----------
create policy "employees can see who runs each vertical" on public.vertical_members
  for select to authenticated using (true);
create policy "owners add members" on public.vertical_members
  for insert to authenticated with check (public.can_manage_vertical(vertical_id));
create policy "owners change member roles" on public.vertical_members
  for update to authenticated
  using (public.can_manage_vertical(vertical_id)) with check (public.can_manage_vertical(vertical_id));
create policy "owners remove members" on public.vertical_members
  for delete to authenticated using (public.can_manage_vertical(vertical_id));

-- ---------- Products ----------
create policy "employees can see products" on public.products
  for select to authenticated using (true);
create policy "editors create products" on public.products
  for insert to authenticated with check (public.can_edit_vertical(vertical_id));
create policy "editors update products" on public.products
  for update to authenticated
  using (public.can_edit_vertical(vertical_id)) with check (public.can_edit_vertical(vertical_id));
create policy "owners delete products" on public.products
  for delete to authenticated using (public.can_manage_vertical(vertical_id));

-- ---------- Assets ----------
-- Viewers: approved, not trashed. Editors: everything live in their vertical. Owners: also the trash.
create policy "see assets per role" on public.assets
  for select to authenticated using (
    (deleted_at is null and status = 'approved')
    or (deleted_at is null and public.can_edit_vertical(vertical_id))
    or (deleted_at is not null and public.can_manage_vertical(vertical_id))
  );
create policy "editors create assets" on public.assets
  for insert to authenticated with check (public.can_edit_vertical(vertical_id));
-- Editors can edit and move to trash; restore from trash is owner-only (trashed rows are only visible to owners).
create policy "editors update assets" on public.assets
  for update to authenticated
  using (public.can_edit_vertical(vertical_id)) with check (public.can_edit_vertical(vertical_id));
create policy "owners permanently delete assets" on public.assets
  for delete to authenticated using (public.can_manage_vertical(vertical_id));

-- ---------- Asset versions (visibility follows the parent asset) ----------
create policy "see versions of visible assets" on public.asset_versions
  for select to authenticated using (
    exists (select 1 from public.assets a where a.id = asset_id)
  );
create policy "editors upload versions" on public.asset_versions
  for insert to authenticated with check (
    exists (select 1 from public.assets a where a.id = asset_id and public.can_edit_vertical(a.vertical_id))
  );
create policy "owners delete versions" on public.asset_versions
  for delete to authenticated using (
    exists (select 1 from public.assets a where a.id = asset_id and public.can_manage_vertical(a.vertical_id))
  );

-- ---------- Audit log: read-only, owners see their vertical, admins see all ----------
create policy "owners read their audit trail" on public.audit_log
  for select to authenticated using (
    (select public.is_admin()) or (vertical_id is not null and public.can_manage_vertical(vertical_id))
  );
revoke insert, update, delete on public.audit_log from authenticated;

-- ---------- Lock down trigger-only functions ----------
revoke execute on function public.handle_new_user()              from public, anon, authenticated;
revoke execute on function public.write_audit()                  from public, anon, authenticated;
revoke execute on function public.asset_versions_before_insert() from public, anon, authenticated;
revoke execute on function public.asset_versions_after_insert()  from public, anon, authenticated;
revoke execute on function public.is_admin()                     from public, anon;
revoke execute on function public.my_vertical_role(uuid)         from public, anon;
revoke execute on function public.can_edit_vertical(uuid)        from public, anon;
revoke execute on function public.can_manage_vertical(uuid)      from public, anon;
grant  execute on function public.is_admin()                     to authenticated;
grant  execute on function public.my_vertical_role(uuid)         to authenticated;
grant  execute on function public.can_edit_vertical(uuid)        to authenticated;
grant  execute on function public.can_manage_vertical(uuid)      to authenticated;

-- ---------- Storage ----------
-- Private bucket. Path convention: {vertical_id}/{asset_id}/{uuid}-{file_name}
-- 50 MB cap = Supabase free-tier limit; raise when we upgrade / move to R2.
insert into storage.buckets (id, name, public, file_size_limit)
values ('assets', 'assets', false, 52428800);

-- Download: only if the file belongs to an asset version the user can see (RLS on asset_versions applies).
create policy "download visible asset files" on storage.objects
  for select to authenticated using (
    bucket_id = 'assets'
    and exists (select 1 from public.asset_versions v where v.storage_path = storage.objects.name)
  );
-- Upload: only into a vertical folder you can edit, under an asset of that vertical.
create policy "editors upload into their vertical" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'assets'
    and exists (
      select 1 from public.assets a
      where a.id::text = (storage.foldername(name))[2]
        and a.vertical_id::text = (storage.foldername(name))[1]
        and public.can_edit_vertical(a.vertical_id)
    )
  );
-- Files are immutable (new upload = new version). Owners can remove files.
create policy "owners delete files" on storage.objects
  for delete to authenticated using (
    bucket_id = 'assets'
    and exists (
      select 1 from public.verticals vt
      where vt.id::text = (storage.foldername(name))[1]
        and public.can_manage_vertical(vt.id)
    )
  );
