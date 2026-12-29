create extension if not exists pg_cron;
alter table public.project_items add column fee_paisa bigint check(fee_paisa between 100 and 10000000000), add column cycle_months integer not null default 1 check(cycle_months in(1,3,6,12));
grant update(fee_paisa,cycle_months) on public.project_items to authenticated;
alter table public.invoices add column plan_id uuid references public.project_items, add column cycle_end date,add column gateway_ref text unique,add unique(plan_id,due_date);
create index invoices_open_due on public.invoices(due_date) where paid_at is null;
create index leads_stage_followup on public.website_enquiries(stage,follow_up);
create index payments_report on public.studio_orders(paid_at desc,order_no desc) where state in ('Paid','Delivered');
create function studio_private.issue_cycles() returns void language sql security definer set search_path='' as $$
insert into public.invoices(project_id,reference,amount_paisa,due_date,plan_id,cycle_end)
select project_id,'BL-'||replace(gen_random_uuid()::text,'-',''),fee_paisa,due,id,(due+make_interval(months=>cycle_months))::date
from public.project_items where kind='Subscription' and not closed and fee_paisa is not null
and due<=(now() at time zone 'Asia/Dhaka')::date+7
and not exists(select from public.invoices where plan_id=project_items.id and paid_at is null)
on conflict(plan_id,due_date) do nothing
$$;
revoke all on function studio_private.issue_cycles() from public,anon,authenticated;
select cron.schedule('bhuiyanlab-renewal-invoices','10 18 * * *','select studio_private.issue_cycles()');
create function studio_private.apply_cycle() returns trigger language plpgsql security definer set search_path='' as $$
begin
if old.paid_at is not null then raise exception 'Already paid';end if;
if new.paid_at is not null then
new.paid_at=now();
if new.plan_id is not null then
update public.project_items set due=new.cycle_end where id=new.plan_id and not closed and due=new.due_date;
if not found then raise exception 'Plan changed';end if;
end if;
end if;
return new;end $$;
revoke all on function studio_private.apply_cycle() from public,anon,authenticated;
create trigger apply_paid_cycle before update of paid_at on public.invoices for each row execute function studio_private.apply_cycle();
create function studio_private.check_cycle() returns trigger language plpgsql set search_path='' as $$
begin
if (old.due<>new.due or old.closed<>new.closed) and pg_trigger_depth()=1 and exists(select from public.invoices where plan_id=old.id and paid_at is null) then raise exception 'Resolve pending invoice first';end if;
return new;end $$;
revoke all on function studio_private.check_cycle() from public,anon,authenticated;
create trigger guard_cycle before update of due,closed on public.project_items for each row execute function studio_private.check_cycle();
create or replace function public.settle_invoice(secret text,target uuid,paisa bigint,validation text) returns void language plpgsql security definer set search_path='' as $$
begin
if encode(sha256(convert_to(secret,'UTF8')),'hex') is distinct from 'd0a235f342c5cd557cb423ac7be740703d708472748aeeed9e04ba8422aca755' then raise insufficient_privilege;end if;
if validation is null or length(validation) not between 1 and 100 then raise exception 'Invalid payment';end if;
update public.invoices set paid_at=now(),gateway_ref=validation where id=target and amount_paisa=paisa and paid_at is null;
if not found and not exists(select from public.invoices where id=target and amount_paisa=paisa and gateway_ref=validation and paid_at is not null) then raise exception 'Payment mismatch';end if;
end $$;
revoke all on function public.settle_invoice(text,uuid,bigint,text) from public,authenticated;
grant execute on function public.settle_invoice(text,uuid,bigint,text) to anon;
