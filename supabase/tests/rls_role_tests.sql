-- Role/permission test suite. Creates throwaway users, exercises each role, records PASS/FAIL.
-- Run as postgres (service role). Cleanup script: rls_role_tests_cleanup.sql
create temp table t_results (n serial, test text, expected text, got text, pass boolean);
grant all on t_results to authenticated;
grant usage on sequence t_results_n_seq to authenticated;

do $$
declare
  u_admin  uuid := '00000000-0000-0000-0000-0000000000a1';
  u_owner  uuid := '00000000-0000-0000-0000-0000000000a2';
  u_contr  uuid := '00000000-0000-0000-0000-0000000000a3';
  u_viewer uuid := '00000000-0000-0000-0000-0000000000a4';
  u_derm   uuid := '00000000-0000-0000-0000-0000000000a5';
  v_edu  uuid; v_derm uuid;
  p_id uuid; a_id uuid; n int; ok boolean; msg text;
begin
  select id into v_edu  from public.verticals where slug = 'edutech';
  select id into v_derm from public.verticals where slug = 'dermatology';

  -- ---- signup gate ----
  begin
    insert into auth.users (id, email, aud, role) values (gen_random_uuid(), 'hacker@gmail.com', 'authenticated', 'authenticated');
    insert into t_results (test, expected, got, pass) values ('gmail.com signup', 'blocked', 'allowed', false);
  exception when others then
    insert into t_results (test, expected, got, pass) values ('gmail.com signup', 'blocked', 'blocked', true);
  end;

  insert into auth.users (id, email, aud, role) values
    (u_admin,  'aditya@leaderedutech.com',          'authenticated', 'authenticated'),
    (u_owner,  'test.owner@leaderedutech.com',       'authenticated', 'authenticated'),
    (u_contr,  'test.contrib@leaderedutech.com',     'authenticated', 'authenticated'),
    (u_viewer, 'test.viewer@leaderlifesciences.com', 'authenticated', 'authenticated'),
    (u_derm,   'test.derm@leaderhealthcaregroup.com','authenticated', 'authenticated');

  select count(*) into n from public.profiles where is_admin and id = u_admin;
  insert into t_results (test, expected, got, pass) values ('aditya bootstrapped as admin', '1', n::text, n = 1);
  select count(*) into n from public.profiles where is_admin;
  insert into t_results (test, expected, got, pass) values ('only 1 admin', '1', n::text, n = 1);

  -- ---- admin assigns owners ----
  perform set_config('request.jwt.claims', json_build_object('sub', u_admin, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.vertical_members (vertical_id, user_id, role) values (v_edu, u_owner, 'owner'), (v_derm, u_derm, 'owner');
  insert into t_results (test, expected, got, pass) values ('admin assigns vertical owners', 'ok', 'ok', true);
  execute 'reset role';

  -- ---- edutech owner ----
  perform set_config('request.jwt.claims', json_build_object('sub', u_owner, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.vertical_members (vertical_id, user_id, role) values (v_edu, u_contr, 'contributor');
  insert into t_results (test, expected, got, pass) values ('owner adds contributor to own vertical', 'ok', 'ok', true);
  begin
    insert into public.vertical_members (vertical_id, user_id, role) values (v_derm, u_owner, 'owner');
    insert into t_results (test, expected, got, pass) values ('edutech owner grabs dermatology', 'blocked', 'allowed', false);
  exception when others then
    insert into t_results (test, expected, got, pass) values ('edutech owner grabs dermatology', 'blocked', 'blocked', true);
  end;
  execute 'reset role';

  -- ---- contributor ----
  perform set_config('request.jwt.claims', json_build_object('sub', u_contr, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.products (vertical_id, slug, name) values (v_edu, 'booster-k1', 'Booster K1') returning id into p_id;
  insert into public.assets (vertical_id, product_id, title, asset_type, tags)
    values (v_edu, p_id, 'Booster K1 Brochure 2026', 'brochure', array['humanoid','robot']) returning id into a_id;
  insert into t_results (test, expected, got, pass) values ('contributor creates product + draft asset', 'ok', 'ok', true);
  begin
    update public.assets set status = 'approved' where id = a_id;
    insert into t_results (test, expected, got, pass) values ('contributor self-approves', 'blocked', 'allowed', false);
  exception when others then
    insert into t_results (test, expected, got, pass) values ('contributor self-approves', 'blocked', 'blocked', true);
  end;
  begin
    insert into public.assets (vertical_id, title) values (v_derm, 'sneaky');
    insert into t_results (test, expected, got, pass) values ('contributor writes to dermatology', 'blocked', 'allowed', false);
  exception when others then
    insert into t_results (test, expected, got, pass) values ('contributor writes to dermatology', 'blocked', 'blocked', true);
  end;
  insert into public.asset_versions (asset_id, version_no, storage_path, file_name, mime_type, size_bytes)
    values (a_id, 1, v_edu || '/' || a_id || '/v1-k1.pdf', 'k1.pdf', 'application/pdf', 1000);
  insert into public.asset_versions (asset_id, version_no, storage_path, file_name, mime_type, size_bytes)
    values (a_id, 1, v_edu || '/' || a_id || '/v2-k1.pdf', 'k1.pdf', 'application/pdf', 1200);
  select v.version_no into n from public.assets a join public.asset_versions v on v.id = a.current_version_id where a.id = a_id;
  insert into t_results (test, expected, got, pass) values ('versions auto-number, current = latest', '2', n::text, n = 2);
  delete from public.assets where id = a_id;
  get diagnostics n = row_count;
  insert into t_results (test, expected, got, pass) values ('contributor hard-deletes asset', '0 rows', n || ' rows', n = 0);
  begin
    insert into storage.objects (bucket_id, name) values ('assets', v_edu || '/' || a_id || '/v1-k1.pdf');
    insert into t_results (test, expected, got, pass) values ('contributor uploads file to edutech folder', 'ok', 'ok', true);
  exception when others then
    get stacked diagnostics msg = message_text;
    insert into t_results (test, expected, got, pass) values ('contributor uploads file to edutech folder', 'ok', msg, false);
  end;
  begin
    insert into storage.objects (bucket_id, name) values ('assets', v_derm || '/' || a_id || '/evil.pdf');
    insert into t_results (test, expected, got, pass) values ('contributor uploads to dermatology folder', 'blocked', 'allowed', false);
  exception when others then
    insert into t_results (test, expected, got, pass) values ('contributor uploads to dermatology folder', 'blocked', 'blocked', true);
  end;
  execute 'reset role';

  -- ---- viewer before approval ----
  perform set_config('request.jwt.claims', json_build_object('sub', u_viewer, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.assets;
  insert into t_results (test, expected, got, pass) values ('viewer sees draft', '0', n::text, n = 0);
  select count(*) into n from public.products;
  insert into t_results (test, expected, got, pass) values ('viewer sees products', '1', n::text, n = 1);
  begin
    insert into public.assets (vertical_id, title) values (v_edu, 'nope');
    insert into t_results (test, expected, got, pass) values ('viewer creates asset', 'blocked', 'allowed', false);
  exception when others then
    insert into t_results (test, expected, got, pass) values ('viewer creates asset', 'blocked', 'blocked', true);
  end;
  begin
    update public.profiles set is_admin = true where id = u_viewer;
    insert into t_results (test, expected, got, pass) values ('viewer makes self admin', 'blocked', 'allowed', false);
  exception when others then
    insert into t_results (test, expected, got, pass) values ('viewer makes self admin', 'blocked', 'blocked', true);
  end;
  update public.profiles set full_name = 'Test Viewer' where id = u_viewer;
  get diagnostics n = row_count;
  insert into t_results (test, expected, got, pass) values ('viewer edits own name', '1 row', n || ' row', n = 1);
  execute 'reset role';

  -- ---- owner approves ----
  perform set_config('request.jwt.claims', json_build_object('sub', u_owner, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  update public.assets set status = 'approved' where id = a_id;
  get diagnostics n = row_count;
  insert into t_results (test, expected, got, pass) values ('owner approves asset', '1 row', n || ' row', n = 1);
  execute 'reset role';

  -- ---- viewer after approval ----
  perform set_config('request.jwt.claims', json_build_object('sub', u_viewer, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.assets where search @@ websearch_to_tsquery('english', 'booster brochure');
  insert into t_results (test, expected, got, pass) values ('viewer finds approved asset via search', '1', n::text, n = 1);
  select count(*) into n from public.asset_versions;
  insert into t_results (test, expected, got, pass) values ('viewer sees its versions', '2', n::text, n = 2);
  select count(*) into n from storage.objects where bucket_id = 'assets';
  insert into t_results (test, expected, got, pass) values ('viewer can download file', '1', n::text, n = 1);
  select count(*) into n from public.audit_log;
  insert into t_results (test, expected, got, pass) values ('viewer reads audit log', '0', n::text, n = 0);
  execute 'reset role';

  -- ---- other vertical's owner ----
  perform set_config('request.jwt.claims', json_build_object('sub', u_derm, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  update public.assets set title = 'hijacked' where id = a_id;
  get diagnostics n = row_count;
  insert into t_results (test, expected, got, pass) values ('derm owner edits edutech asset', '0 rows', n || ' rows', n = 0);
  begin
    perform public.trash_asset(a_id);
    insert into t_results (test, expected, got, pass) values ('derm owner trashes edutech asset', 'blocked', 'allowed', false);
  exception when others then
    insert into t_results (test, expected, got, pass) values ('derm owner trashes edutech asset', 'blocked', 'blocked', true);
  end;
  execute 'reset role';

  -- ---- contributor trashes ----
  perform set_config('request.jwt.claims', json_build_object('sub', u_contr, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.trash_asset(a_id);
  insert into t_results (test, expected, got, pass) values ('contributor moves asset to trash', 'ok', 'ok', true);
  select count(*) into n from public.assets;
  insert into t_results (test, expected, got, pass) values ('contributor no longer sees trashed', '0', n::text, n = 0);
  begin
    perform public.restore_asset(a_id);
    insert into t_results (test, expected, got, pass) values ('contributor restores from trash', 'blocked', 'allowed', false);
  exception when others then
    insert into t_results (test, expected, got, pass) values ('contributor restores from trash', 'blocked', 'blocked', true);
  end;
  execute 'reset role';

  -- ---- owner: trash, restore, audit, hard delete ----
  perform set_config('request.jwt.claims', json_build_object('sub', u_owner, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.assets where deleted_at is not null;
  insert into t_results (test, expected, got, pass) values ('owner sees trash', '1', n::text, n = 1);
  perform public.restore_asset(a_id);
  select count(*) into n from public.assets where id = a_id and deleted_at is null;
  insert into t_results (test, expected, got, pass) values ('owner restores from trash', '1', n::text, n = 1);
  select count(*) into n from public.audit_log where vertical_id = v_edu;
  insert into t_results (test, expected, got, pass) values ('owner reads edutech audit trail', '>5', n::text, n > 5);
  delete from public.assets where id = a_id;
  get diagnostics n = row_count;
  insert into t_results (test, expected, got, pass) values ('owner permanently deletes', '1 row', n || ' row', n = 1);
  execute 'reset role';
  select count(*) into n from public.asset_versions where asset_id = a_id;
  insert into t_results (test, expected, got, pass) values ('versions cascade-deleted', '0', n::text, n = 0);
end $$;

select n, test, expected, got, case when pass then 'PASS' else 'FAIL' end as result from t_results order by n;
