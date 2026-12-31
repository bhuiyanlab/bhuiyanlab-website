begin;
create table public.search_settings(
 id smallint primary key check(id=1),
 title text not null default '' check(length(title)<=100),
 description text not null default '' check(length(description)<=300),
 google text not null default '' check(google ~ '^[a-zA-Z0-9_-]{0,180}$'),
 bing text not null default '' check(bing ~ '^[a-zA-Z0-9_-]{0,180}$'),
 profiles text not null default '' check(length(profiles)<=2000),
 overrides jsonb not null default '{}' check(jsonb_typeof(overrides)='object'),
 revision int not null default 1
);
insert into public.search_settings(id) values (1);
alter table public.search_settings enable row level security;
revoke all on public.search_settings from public,anon,authenticated;
grant select on public.search_settings to anon,authenticated;
grant update on public.search_settings to authenticated;
create policy search_public on public.search_settings for select using(true);
create policy search_editor on public.search_settings for update to authenticated
 using((select studio_private.owner_access())) with check((select studio_private.owner_access()));
commit;
