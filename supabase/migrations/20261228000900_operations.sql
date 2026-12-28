alter table public.website_enquiries add column stage text not null default 'New' check(stage in ('New','Contacted','Proposal','Won','Lost')), add column follow_up date,add column notes varchar(1200);
grant update(stage,follow_up,notes) on public.website_enquiries to authenticated;
create policy manage_leads on public.website_enquiries for update to authenticated using ((select studio_private.owner_access()));
create table public.project_items(
 id uuid primary key default gen_random_uuid(),project_id uuid not null references public.client_projects,
 kind text not null check(kind in ('Task','Subscription')),title varchar(150) not null check(length(trim(title))>0),
 due date not null,closed boolean not null default false);
create index items_project on public.project_items(project_id);
alter table public.project_items enable row level security;
revoke all on public.project_items from public,anon,authenticated;
grant select,insert(project_id,kind,title,due),update(due,closed) on public.project_items to authenticated;
create policy visible_items on public.project_items for select to authenticated using(project_id in (select id from public.client_projects));
create policy manage_items on public.project_items for all to authenticated using((select studio_private.owner_access()));
create table public.ticket_replies(
 id uuid primary key default gen_random_uuid(), ticket_id uuid not null references public.support_tickets,
 body varchar(1800) not null check(length(trim(body))>0), staff boolean not null default studio_private.owner_access(),sent timestamptz not null default now());
create index replies_ticket on public.ticket_replies(ticket_id,sent);
alter table public.ticket_replies enable row level security;
revoke all on public.ticket_replies from public,anon,authenticated;
grant select,insert(ticket_id,body) on public.ticket_replies to authenticated;
create policy read_thread on public.ticket_replies for select to authenticated using(ticket_id in (select id from public.support_tickets));
create policy reply_thread on public.ticket_replies for insert to authenticated with check(ticket_id in (select id from public.support_tickets where resolved_at is null));
alter table public.invoices add constraint valid_reference check(length(trim(reference)) between 1 and 64) not valid;
grant insert(project_id,reference,amount_paisa,due_date),update(paid_at) on public.invoices to authenticated;
create policy manage_billing on public.invoices for all to authenticated using((select studio_private.owner_access()));
create table public.activity_log(id bigint generated always as identity primary key, happened timestamptz default now(),actor uuid,entity text,operation text,record_id text);
alter table public.activity_log enable row level security;
revoke all on public.activity_log from public,anon,authenticated;
grant select on public.activity_log to authenticated;
create policy owner_log on public.activity_log for select to authenticated using((select studio_private.owner_access()));
create function studio_private.log_change() returns trigger language plpgsql security definer set search_path='' as $$
begin
insert into public.activity_log(actor,entity,operation,record_id) values(auth.uid(),tg_table_name,tg_op,new.id::text);
return new;
end $$;
revoke all on function studio_private.log_change() from public,anon,authenticated;
do $$ declare t text;
begin
foreach t in array array['project_items','website_enquiries','invoices','support_tickets','ticket_replies','client_projects','studio_orders','studio_offers','site_content'] loop
execute format('create trigger record_change after insert or update on public.%I for each row execute function studio_private.log_change()',t);
end loop;
end $$;
create or replace function public.publish_site(expected integer,changes jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare current_row public.site_content;
begin
if not studio_private.owner_access() then raise insufficient_privilege; end if;
select * into current_row from public.site_content where id for update;
if expected is distinct from current_row.revision then raise exception 'Revision conflict';end if;
if exists (
 select 1 from jsonb_each_text(changes) where
 (key in ('phone','whatsapp') and value<>'' and value !~ '^[+][1-9][0-9]{6,14}$')
 or (key in ('facebook','linkedin') and value<>'' and (length(value)>250 or value !~ ('^https://(www[.])?'||key||'[.]com/[^[:space:]]+$')))
 or (key='hours' and length(value)>80)
) then raise exception 'Invalid contact details'; end if;
if changes->>'email' is null or changes->>'email' !~ '^[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+[.][a-zA-Z]{2,}$' or exists(select 1 from jsonb_each(changes) where key not in ('company','credit','email','availability','headline','accent','intro','cta','web','mobile','custom','commerce','product','offer','portal','welcome','steps1','steps2','steps3','phone','whatsapp','address','hours','facebook','linkedin') or jsonb_typeof(value)<>'string' or length(value#>>'{}')>400 or (trim(value#>>'{}')='' and key not in ('phone','whatsapp','address','hours','facebook','linkedin'))) then raise exception 'Invalid settings';end if;
insert into public.site_versions(revision,content) values(current_row.revision,current_row.content);
update public.site_content set content=changes,revision=expected+1 where id;
return expected+1;
end $$;
revoke all on function public.publish_site(integer,jsonb) from public,anon;
grant execute on function public.publish_site(integer,jsonb) to authenticated;
