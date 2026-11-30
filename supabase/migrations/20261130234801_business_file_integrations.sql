alter table public.integrations drop constraint if exists integrations_status_check;
alter table public.integrations add constraint integrations_status_check
  check (status in ('connected','disconnected','syncing','error'));
alter table public.integrations
  add column if not exists last_synced_at timestamptz,
  add column if not exists last_attempt_at timestamptz,
  add column if not exists record_counts jsonb not null default '{}'::jsonb;
create unique index if not exists integrations_tenant_id_id_uidx on public.integrations(tenant_id, id);

alter table public.customers
  add column if not exists source_integration_id uuid,
  add column if not exists source_synced_at timestamptz;
alter table public.products
  add column if not exists source_integration_id uuid,
  add column if not exists source_synced_at timestamptz;
alter table public.orders
  add column if not exists source_integration_id uuid,
  add column if not exists source_synced_at timestamptz;

alter table public.customers drop constraint if exists customers_tenant_source_integration_fkey;
alter table public.customers add constraint customers_tenant_source_integration_fkey
  foreign key (tenant_id, source_integration_id) references public.integrations(tenant_id, id);
alter table public.products drop constraint if exists products_tenant_source_integration_fkey;
alter table public.products add constraint products_tenant_source_integration_fkey
  foreign key (tenant_id, source_integration_id) references public.integrations(tenant_id, id);
alter table public.orders drop constraint if exists orders_tenant_source_integration_fkey;
alter table public.orders add constraint orders_tenant_source_integration_fkey
  foreign key (tenant_id, source_integration_id) references public.integrations(tenant_id, id);

create or replace function private.prevent_integration_source_reassignment()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.source_integration_id is distinct from new.source_integration_id then
    raise exception 'A record cannot be reassigned to another data source' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.prevent_integration_source_reassignment() from public, anon, authenticated;

drop trigger if exists customers_source_is_immutable on public.customers;
create trigger customers_source_is_immutable before update of source_integration_id on public.customers
  for each row execute function private.prevent_integration_source_reassignment();
drop trigger if exists products_source_is_immutable on public.products;
create trigger products_source_is_immutable before update of source_integration_id on public.products
  for each row execute function private.prevent_integration_source_reassignment();
drop trigger if exists orders_source_is_immutable on public.orders;
create trigger orders_source_is_immutable before update of source_integration_id on public.orders
  for each row execute function private.prevent_integration_source_reassignment();

create index if not exists customers_source_idx on public.customers(tenant_id, source_integration_id);
create index if not exists products_source_idx on public.products(tenant_id, source_integration_id);
create index if not exists orders_source_idx on public.orders(tenant_id, source_integration_id);
create index if not exists customers_source_freshness_idx on public.customers(tenant_id, source_integration_id, source_synced_at);
create index if not exists products_source_freshness_idx on public.products(tenant_id, source_integration_id, source_synced_at);
create index if not exists orders_source_freshness_idx on public.orders(tenant_id, source_integration_id, source_synced_at);
