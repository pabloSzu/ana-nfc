-- El pedido queda separado de los datos públicos de la mascota.
create table public.tag_inventory (
  landing_id uuid primary key references public.landings(id) on delete cascade,
  approved boolean not null default false,
  sale text not null default 'free' check (sale in ('free','reserved','sold')),
  order_ref text not null default '' check (length(order_ref) <= 60 and (sale <> 'free' or order_ref = '')),
  revision integer not null default 1
);
alter table public.tag_inventory enable row level security;
revoke all on public.tag_inventory from anon, authenticated, public;
grant select on public.tag_inventory to authenticated, service_role;
create policy inventory_owner on public.tag_inventory for select to authenticated using (
  public.is_staff() and exists (select 1 from public.landings l where l.id = landing_id and l.owner_id = auth.uid())
);

-- Cambios desde el laboratorio invalidan la revisión sin perder el pedido.
create function public.invalidate_tag_review() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'landings' then
    insert into public.tag_inventory(landing_id) values (new.id)
    on conflict (landing_id) do update set approved = false, revision = tag_inventory.revision + 1;
  else
    insert into public.tag_inventory(landing_id)
    select id from public.landings where batch_id = new.id and id = any(new.tag_print_reopened_ids)
      and not (id = any(old.tag_print_reopened_ids))
    on conflict (landing_id) do update set approved = false, revision = tag_inventory.revision + 1;
    update public.landings set tag_print_failed = false where batch_id = new.id
      and id = any(new.tag_print_reopened_ids) and tag_print_failed;
  end if;
  return new;
end $$;
revoke all on function public.invalidate_tag_review() from public, anon, authenticated;
create trigger inventory_failure after update of tag_print_failed on public.landings
for each row when (new.batch_id is not null and old.tag_print_failed is distinct from new.tag_print_failed)
execute function public.invalidate_tag_review();
create trigger inventory_reopened after update of tag_print_reopened_ids on public.tag_batches
for each row execute function public.invalidate_tag_review();

create function public.review_tag(p_id uuid, p_revision integer, p_quality text, p_sale text, p_ref text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  batch public.tag_batches%rowtype;
  rev integer;
begin
  if auth.uid() is null or not public.is_staff() or p_quality is null or p_quality not in ('pending','good','bad') then return null; end if;
  select b.* into batch from public.tag_batches b join public.landings l on l.batch_id=b.id
    where l.id=p_id and b.owner_id=auth.uid() and b.archived_at is null and b.tag_print_setup is not null
      and not (p_id = any(b.tag_print_reopened_ids)) for update of b;
  if not found then return null; end if;
  perform 1 from public.landings where id=p_id and batch_id=batch.id and owner_id=auth.uid()
    and activated_at is null for update;
  if not found then return null; end if;
  select revision into rev from public.tag_inventory where landing_id=p_id;
  if coalesce(rev,0) is distinct from p_revision then return null; end if;
  update public.landings set tag_print_failed=(p_quality='bad')
    where id=p_id and tag_print_failed is distinct from (p_quality='bad');
  insert into public.tag_inventory(landing_id, approved, sale, order_ref)
    values(p_id,p_quality='good',p_sale,trim(p_ref))
    on conflict (landing_id) do update set approved=excluded.approved, sale=excluded.sale,
      order_ref=excluded.order_ref, revision=tag_inventory.revision+1 returning revision into rev;
  return rev;
end $$;
revoke all on function public.review_tag(uuid,integer,text,text,text) from public,anon;
grant execute on function public.review_tag(uuid,integer,text,text,text) to authenticated;
