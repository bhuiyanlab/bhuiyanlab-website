alter table public.studio_orders add column reported_reference text;
create function public.report_payment(target uuid,receipt_key uuid,transaction_ref text) returns void language plpgsql security definer set search_path='' as $$
begin
if transaction_ref is null or trim(transaction_ref) !~ '^[A-Za-z0-9._-]{3,80}$' then raise exception 'Check reference';end if;
update public.studio_orders set reported_reference=trim(transaction_ref)
where id=target and request_id=receipt_key and state='Quoted' and reported_reference is null;
if not found then raise exception 'Order unavailable or submitted';end if;
end $$;
revoke all on function public.report_payment(uuid,uuid,text) from public;
grant execute on function public.report_payment(uuid,uuid,text) to anon,authenticated;
