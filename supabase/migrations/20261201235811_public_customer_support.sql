-- Public support uses the existing conversation tables. Session hashes are
-- server-only credentials; RLS remains member-only and is not weakened.
alter table public.business_tenants add column if not exists public_support_slug text;
update public.business_tenants
  set public_support_slug = 'support-' || replace(gen_random_uuid()::text, '-', '')
  where public_support_slug is null;
alter table public.business_tenants
  alter column public_support_slug set default ('support-' || replace(gen_random_uuid()::text, '-', '')),
  alter column public_support_slug set not null;
create unique index if not exists business_tenants_public_support_slug_idx
  on public.business_tenants (public_support_slug);

alter table public.conversations
  add column if not exists public_session_hash text,
  add column if not exists public_session_expires_at timestamptz;

create unique index if not exists conversations_public_session_idx
  on public.conversations (tenant_id, id, public_session_hash)
  where public_session_hash is not null;

create table if not exists private.public_support_rate_limits (
  tenant_id uuid not null references public.business_tenants(id) on delete cascade,
  key_hash text not null,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0,
  primary key (tenant_id, key_hash)
);
revoke all on private.public_support_rate_limits from public, anon, authenticated;

create or replace function public.consume_public_support_rate_limit(p_tenant_id uuid, p_key_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  allowed boolean;
begin
  if p_key_hash !~ '^[0-9a-f]{64}$' then return false; end if;
  insert into private.public_support_rate_limits(tenant_id, key_hash, window_started_at, request_count)
  values (p_tenant_id, p_key_hash, now(), 1)
  on conflict (tenant_id, key_hash) do update
    set window_started_at = case when private.public_support_rate_limits.window_started_at < now() - interval '1 minute' then now() else private.public_support_rate_limits.window_started_at end,
        request_count = case when private.public_support_rate_limits.window_started_at < now() - interval '1 minute' then 1 else private.public_support_rate_limits.request_count + 1 end;
  select request_count <= 20 into allowed from private.public_support_rate_limits where tenant_id = p_tenant_id and key_hash = p_key_hash;
  return coalesce(allowed, false);
end;
$$;
revoke all on function public.consume_public_support_rate_limit(uuid, text) from public, anon, authenticated;
grant execute on function public.consume_public_support_rate_limit(uuid, text) to service_role;

-- Public callers never receive Supabase access. The server uses its service
-- role client to call this strictly tenant-filtered, read-only search function.
create or replace function public.match_public_document_chunks(
  query_embedding extensions.vector(768), target_tenant uuid,
  match_count integer default 5, match_threshold double precision default 0.35
)
returns table (chunk_id uuid, document_id uuid, document_name text, page_number integer, section_name text, content text, similarity double precision)
language sql stable security definer set search_path = ''
as $$
  select c.id, c.document_id, d.name, c.page_number, c.section_name, c.content,
         (1 - (c.embedding OPERATOR(extensions.<=>) query_embedding))::double precision
  from public.document_chunks c
  join public.documents d on d.id = c.document_id and d.tenant_id = c.tenant_id
  join public.business_tenants t on t.id = c.tenant_id and t.environment = 'production'
  where c.tenant_id = target_tenant and d.deleted_at is null and d.status = 'ready'
    and c.embedding is not null
    and (1 - (c.embedding OPERATOR(extensions.<=>) query_embedding)) >= match_threshold
  order by c.embedding OPERATOR(extensions.<=>) query_embedding
  limit least(greatest(match_count, 1), 10);
$$;
revoke all on function public.match_public_document_chunks(extensions.vector, uuid, integer, double precision) from public, anon, authenticated;
grant execute on function public.match_public_document_chunks(extensions.vector, uuid, integer, double precision) to service_role;
