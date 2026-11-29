alter table public.business_tenants
  add column if not exists website_url text;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users(id, display_name)
  values (new.id, nullif(btrim(coalesce(new.raw_user_meta_data ->> 'first_name', new.raw_user_meta_data ->> 'full_name')), ''))
  on conflict (id) do update set display_name = excluded.display_name;
  return new;
end;
$$;

create or replace function public.create_tenant_for_current_user_with_website(tenant_name text, website_url text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  new_tenant_id uuid := gen_random_uuid();
  cleaned_name text := btrim(tenant_name);
  cleaned_website text := btrim(website_url);
begin
  if current_user_id is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if cleaned_name is null or length(cleaned_name) < 2 or length(cleaned_name) > 100 then
    raise exception 'Business name must contain 2 to 100 characters' using errcode = '22023';
  end if;
  if cleaned_website is null or length(cleaned_website) > 2048 or cleaned_website !~* '^https?://[^[:space:]]+\.[^[:space:]]+' then
    raise exception 'A valid website URL is required' using errcode = '22023';
  end if;
  if exists (select 1 from public.tenant_memberships where user_id = current_user_id) then
    raise exception 'This account already belongs to a workspace' using errcode = '23505';
  end if;
  insert into public.users(id) values (current_user_id) on conflict (id) do nothing;
  insert into public.business_tenants(id, name, slug, environment, website_url)
  values (new_tenant_id, cleaned_name, 'ws-' || replace(new_tenant_id::text, '-', ''), 'production', cleaned_website);
  insert into public.tenant_memberships(tenant_id, user_id, role)
  values (new_tenant_id, current_user_id, 'owner');
  return new_tenant_id;
end;
$$;

revoke all on function public.create_tenant_for_current_user_with_website(text, text) from public, anon;
grant execute on function public.create_tenant_for_current_user_with_website(text, text) to authenticated;
