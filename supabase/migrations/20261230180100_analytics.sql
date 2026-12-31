begin;
create table studio_private.analytics_settings(
 singleton boolean primary key default true check(singleton),
 since timestamptz not null default '-infinity'
);
insert into studio_private.analytics_settings default values;
create table studio_private.owner_networks(address inet primary key, expires_at timestamptz not null);
revoke all on studio_private.analytics_settings,studio_private.owner_networks from public,anon,authenticated;
alter table public.studio_visits
 add column ip_address inet default nullif(current_setting('studio.visitor_ip',true),'')::inet,
 add column referrer_host text default nullif(current_setting('studio.referrer',true),''),
 add column detail text default nullif(current_setting('studio.detail',true),''),
 add column browser text default nullif(current_setting('studio.browser',true),'');
create function public.exclude_owner_visits(current_visit uuid default null) returns void
language plpgsql security definer set search_path='' as $$
begin
 if studio_private.owner_access() is not true then raise insufficient_privilege;end if;
 delete from studio_private.owner_networks where expires_at<=now();
 insert into studio_private.owner_networks(address,expires_at)
 select distinct ip,now()+interval '7 days' from auth.sessions
 where user_id=auth.uid() and ip is not null and coalesce(refreshed_at,created_at)>now()-interval '7 days'
 and (not_after is null or not_after>now())
 on conflict(address) do update set expires_at=excluded.expires_at;
 if current_visit is not null then
 delete from public.studio_visits where visit=current_visit and happened_at>now()-interval '24 hours';
 end if;
end $$;
create function public.reset_visitor_counts() returns void
language plpgsql security definer set search_path='' as $$
begin
 if studio_private.owner_access() is not true then raise insufficient_privilege;end if;
 update studio_private.analytics_settings set since=clock_timestamp();
end $$;
create function studio_private.report_start() returns timestamptz
language sql stable security definer set search_path='' as $$
 select since from studio_private.analytics_settings where singleton
$$;
grant execute on function studio_private.report_start() to authenticated;
alter policy owner_reports on public.studio_visits using
 ((select studio_private.owner_access()) and happened_at>(select studio_private.report_start()) and happened_at>=now()-interval '30 days');
revoke all on function public.exclude_owner_visits(uuid),public.reset_visitor_counts() from public,anon;
grant execute on function public.exclude_owner_visits(uuid),public.reset_visitor_counts() to authenticated;
-- Reuse the server-secret check and retention logic in the existing writer.
create function public.record_visit_detail(secret text,session_id uuid,event_name text,area text,origin_name text,device_kind text,visitor_ip inet,hostname text,agent_name text,event_detail text default null)
returns void language plpgsql security definer set search_path='' as $$
begin
 perform set_config('studio.visitor_ip',coalesce(host(visitor_ip),''),true);
 perform set_config('studio.referrer',left(hostname,180),true);
 perform set_config('studio.detail',left(event_detail,100),true);
 perform set_config('studio.browser',left(agent_name,64),true);
 perform public.record_visit(secret,session_id,event_name,area,origin_name,device_kind);
end $$;
create function studio_private.skip_owner() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from studio_private.owner_networks where address=new.ip_address and expires_at>now()) then return null;end if;
 return new;
end $$;
create trigger skip_owner before insert on public.studio_visits for each row execute function studio_private.skip_owner();
revoke all on function public.record_visit_detail(text,uuid,text,text,text,text,inet,text,text,text) from public;
grant execute on function public.record_visit_detail(text,uuid,text,text,text,text,inet,text,text,text) to anon,authenticated;
commit;
