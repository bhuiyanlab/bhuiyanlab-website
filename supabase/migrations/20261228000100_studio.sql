begin;
create table public.website_enquiries (
 id bigint generated always as identity primary key,
 email varchar(254) not null,
 service varchar(64) not null,
 brief varchar(900) not null check(length(trim(brief))>0),
 created_at timestamptz not null default now()
);
alter table public.website_enquiries enable row level security;
revoke all on public.website_enquiries from public, anon, authenticated;
create table public.client_projects (
 id uuid primary key default gen_random_uuid(),
 client_id uuid not null references auth.users(id),
 title text not null,
 progress smallint not null default 0 check(progress between 0 and 100),
 created_at timestamptz not null default now()
);
create index on public.client_projects(client_id);
create table public.invoices (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.client_projects(id),
 reference text unique not null,
 amount_paisa bigint not null check(amount_paisa>=0),
 due_date date not null,
 paid_at timestamptz
);
create index on public.invoices(project_id);
create table public.support_tickets (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.client_projects(id),
 title varchar(240) not null check(length(trim(title))>0),
 created_at timestamptz not null default now(),
 resolved_at timestamptz
);
create index on public.support_tickets(project_id);
alter table public.client_projects enable row level security;
alter table public.invoices enable row level security;
alter table public.support_tickets enable row level security;
revoke all on public.client_projects,public.invoices,public.support_tickets from public,anon,authenticated;
grant select on public.client_projects,public.invoices,public.support_tickets to authenticated;
grant insert(project_id,title) on public.support_tickets to authenticated;
create policy own_projects on public.client_projects for select to authenticated using (client_id=(select auth.uid()));
create policy own_invoices on public.invoices for select to authenticated using (project_id in (select id from public.client_projects));
create policy own_tickets on public.support_tickets for select to authenticated using (project_id in (select id from public.client_projects));
create policy submit_ticket on public.support_tickets for insert to authenticated with check (project_id in (select id from public.client_projects));
commit;
