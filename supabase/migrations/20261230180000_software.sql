begin;
alter table public.studio_offers add column platform text
 check (platform is null or (platform in ('Windows','Android') and price is not null and price>0));
insert into storage.buckets(id,name,public,file_size_limit)
 values ('studio-installers','studio-installers',false,52428800);
create policy studio_upload on storage.objects for insert to authenticated
 with check (bucket_id='studio-installers' and (select studio_private.owner_access()));
create table public.software_releases(
 offer_id uuid references public.studio_offers(id),
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(trim(title)) between 2 and 100),
 description text not null check(length(trim(description)) between 4 and 500),
 platform text not null check(platform in ('Android','Windows')),
 version text not null check(length(trim(version)) between 1 and 32),
 path text unique not null check(path ~ '^[a-f0-9-]{36}\.(apk|exe|msi)$' and ((platform='Android')=(right(path,4)='.apk'))),
 bytes integer not null check(bytes between 1 and 52428800),
 checksum text not null check(checksum ~ '^[a-f0-9]{64}$'),
 active boolean not null default true, created_at timestamptz not null default now()
);
create table public.download_receipts(
 id uuid primary key default gen_random_uuid(),
 release_id uuid not null references public.software_releases,
 name text not null check(length(trim(name)) between 2 and 80),
 email text not null check(length(email) between 5 and 254),
 requested_at timestamptz not null default now(),
 confirmed_at timestamptz
);
create index receipts_recent on public.download_receipts(requested_at desc);
alter table public.software_releases enable row level security;
alter table public.download_receipts enable row level security;
revoke all on public.software_releases,public.download_receipts from public,anon,authenticated;
grant select on public.software_releases to anon,authenticated;
grant insert,update(active) on public.software_releases to authenticated;
grant select on public.download_receipts to authenticated;
grant select on public.software_releases to service_role;
grant select,insert,update on public.download_receipts to service_role;
create policy published on public.software_releases for select using(active);
create policy manage_releases on public.software_releases for all to authenticated
 using((select studio_private.owner_access())) with check((select studio_private.owner_access()));
create policy owner_receipts on public.download_receipts for select to authenticated
 using((select studio_private.owner_access()));
-- Retain the exact product link even if a title changes or two titles match.
alter table public.studio_orders add column offer_id uuid references public.studio_offers(id);
do $patch$
declare original text; revised text;
begin
 original:=pg_get_functiondef('public.submit_order(text,uuid,uuid,text,text,text,integer)'::regprocedure);
 revised:=replace(original,'insert into public.studio_orders(request_id,','insert into public.studio_orders(offer_id,request_id,');
 if revised=original or position('values(request_key,' in revised)=0 then
   raise exception 'Review the current submit_order signature before migrating';
 end if;
 execute replace(revised,'values(request_key,','values(item.id,request_key,');
end $patch$;
create index paid_per_offer on public.studio_orders(offer_id) where paid_at is not null;
create index received_per_release on public.download_receipts(release_id) where confirmed_at is not null;
-- Only aggregate counts are public. No contact, purchase or receipt identifiers.
create view public.software_totals with (security_barrier=true) as
 with received as (
 select coalesce(a.offer_id,a.id) product_id,count(*) downloads
 from public.software_releases a join public.download_receipts r on a.id=r.release_id
 where r.confirmed_at is not null group by coalesce(a.offer_id,a.id)
 ), sales as (
 select offer_id as product_id,count(*) orders from public.studio_orders
 where offer_id is not null and paid_at is not null and state in ('Paid','Delivered') group by offer_id
 )
 select product_id,coalesce(downloads,0) downloads,coalesce(orders,0) orders
 from received full join sales using(product_id);
revoke all on public.software_totals from public,anon,authenticated;
grant select on public.software_totals to anon,authenticated;
commit;
