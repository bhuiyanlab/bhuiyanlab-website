create table public.billing_profiles(
 client_id uuid primary key default auth.uid() references auth.users,
 business varchar(140) not null check(length(trim(business))>0), address varchar(400) not null check(length(trim(address))>0),
 phone varchar(32) not null, reminders boolean not null default false);
alter table public.billing_profiles enable row level security;
revoke all on public.billing_profiles from public,anon,authenticated;
grant select,insert,update(business,address,phone,reminders) on public.billing_profiles to authenticated;
create policy own_profile on public.billing_profiles for all to authenticated using(client_id=(select auth.uid()));
create policy read_profiles on public.billing_profiles for select to authenticated using((select studio_private.owner_access()));

create table public.renewals(
 id uuid primary key default gen_random_uuid(),item_id uuid not null references public.project_items,
 previous_due date not null, requested_at timestamptz default now(), new_due date, unique(item_id,previous_due));
alter table public.renewals enable row level security;
revoke all on public.renewals from public,anon,authenticated;
grant select,insert(item_id,previous_due) on public.renewals to authenticated;
create policy visible_renewals on public.renewals for select to authenticated using(item_id in(select id from public.project_items));
create policy request_renewal on public.renewals for insert to authenticated with check(exists(select 1 from public.project_items i where i.id=item_id and i.kind='Subscription' and not i.closed and i.due=previous_due));
create function studio_private.renewed() returns trigger language plpgsql security definer set search_path='' as $$
begin
if new.kind='Subscription' and new.due>old.due then
 insert into public.renewals(item_id,previous_due,new_due) values(new.id,old.due,new.due)
 on conflict(item_id,previous_due) do update set new_due=excluded.new_due;
end if; return new;end $$;
revoke all on function studio_private.renewed() from public,anon,authenticated;
create trigger renewed after update of due on public.project_items for each row execute function studio_private.renewed();

alter table public.project_items add column sale_id uuid unique references public.studio_orders;
create function public.activate_plan(sale uuid,project uuid,expires date) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if not studio_private.owner_access() then raise insufficient_privilege;end if;
 insert into public.project_items(project_id,kind,title,due,sale_id)
 select p.id,'Subscription',s.product,expires,s.id from public.client_projects p join auth.users u on u.id=p.client_id
 join public.studio_orders s on lower(u.email)=lower(s.email)
 where p.id=project and s.id=sale and s.state in ('Paid','Delivered') and s.paid_at is not null and u.email_confirmed_at is not null and u.deleted_at is null and expires>current_date returning id into result;
 if result is null then raise exception 'Verify client, payment and date';end if;
 return result;
end $$;
revoke all on function public.activate_plan(uuid,uuid,date) from public,anon;
grant execute on function public.activate_plan(uuid,uuid,date) to authenticated;
create trigger log_renewal after insert or update on public.renewals for each row execute function studio_private.log_change();
create table studio_private.reminder_jobs(
 job_id uuid primary key default gen_random_uuid(), item uuid not null, due date not null,
 claimed_at timestamptz default now(),sent_at timestamptz, unique(item,due));
revoke all on studio_private.reminder_jobs from public,anon,authenticated;
create function public.claim_reminders(days_ahead int) returns table(job uuid,recipient text,renew_on date)
language sql security definer set search_path='' as $$
 with eligible as (
 select i.id,i.due,u.email from public.project_items i join public.client_projects p on p.id=i.project_id
 join public.billing_profiles b on b.client_id=p.client_id join auth.users u on u.id=b.client_id
 where b.reminders and not i.closed and i.kind='Subscription' and u.email_confirmed_at is not null and u.deleted_at is null
 and i.due between (now() at time zone 'Asia/Dhaka')::date and (now() at time zone 'Asia/Dhaka')::date+least(30,greatest(0,days_ahead))
 and not exists(select 1 from studio_private.reminder_jobs r where r.item=i.id and r.due=i.due and (r.sent_at is not null or r.claimed_at>now()-interval '2 hours'))
 order by i.due,i.id limit 10
 ), jobs as (
 insert into studio_private.reminder_jobs(item,due) select id,due from eligible
 on conflict(item,due) do update set claimed_at=now() where reminder_jobs.sent_at is null and reminder_jobs.claimed_at<=now()-interval '2 hours'
 returning job_id,item,due)
 select j.job_id,e.email::text,j.due from jobs j join eligible e on e.id=j.item
$$;
create function public.finish_reminder(target uuid) returns void language sql security definer set search_path='' as $$
update studio_private.reminder_jobs set sent_at=now() where job_id=target and sent_at is null
$$;
revoke all on function public.claim_reminders(int),public.finish_reminder(uuid) from public,anon,authenticated;
grant execute on function public.claim_reminders(int),public.finish_reminder(uuid) to service_role;
