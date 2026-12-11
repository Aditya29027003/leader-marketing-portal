-- Trash/restore go through RPCs: a direct UPDATE that hides the row from the editor fails RLS,
-- and these functions make the permission rule explicit.
create or replace function public.trash_asset(p_asset_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_vertical uuid;
begin
  select vertical_id into v_vertical from public.assets where id = p_asset_id and deleted_at is null;
  if v_vertical is null then raise exception 'Asset not found'; end if;
  if not public.can_edit_vertical(v_vertical) then raise exception 'Not allowed to trash this asset'; end if;
  update public.assets set deleted_at = now() where id = p_asset_id;
end $$;

create or replace function public.restore_asset(p_asset_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_vertical uuid;
begin
  select vertical_id into v_vertical from public.assets where id = p_asset_id and deleted_at is not null;
  if v_vertical is null then raise exception 'Asset not in trash'; end if;
  if not public.can_manage_vertical(v_vertical) then raise exception 'Only the vertical owner can restore'; end if;
  update public.assets set deleted_at = null where id = p_asset_id;
end $$;

revoke execute on function public.trash_asset(uuid)   from public, anon;
revoke execute on function public.restore_asset(uuid) from public, anon;
grant  execute on function public.trash_asset(uuid)   to authenticated;
grant  execute on function public.restore_asset(uuid) to authenticated;
