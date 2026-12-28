create table public.studio_visits(
 id bigint generated always as identity primary key,
 happened_at timestamptz not null default now(),
 visit uuid not null, action text not null, region text not null, source text not null, device text not null
);
create index studio_visits_time on public.studio_visits(happened_at desc);
alter table public.studio_visits enable row level security;
revoke all on public.studio_visits from public,anon,authenticated;
grant select on public.studio_visits to authenticated;
create policy owner_reports on public.studio_visits for select to authenticated using ((select studio_private.owner_access()));
create function public.record_visit(secret text,session_id uuid,event_name text,area text,origin_name text,device_kind text)
returns void language plpgsql security definer set search_path='' as $$
begin
if encode(sha256(convert_to(secret,'UTF8')),'hex') is distinct from 'd0a235f342c5cd557cb423ac7be740703d708472748aeeed9e04ba8422aca755' then raise insufficient_privilege; end if;
delete from public.studio_visits where happened_at < now()-interval '30 days';
insert into public.studio_visits(visit,action,region,source,device)
values(session_id,left(event_name,40),left(area,90),left(origin_name,80),left(device_kind,12));
end $$;
revoke all on function public.record_visit(text,uuid,text,text,text,text) from public,authenticated;
grant execute on function public.record_visit(text,uuid,text,text,text,text) to anon;
