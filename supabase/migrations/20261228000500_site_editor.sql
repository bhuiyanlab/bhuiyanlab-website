create table public.site_content (
 id boolean primary key default true check(id),
 revision int not null default 1,
 content jsonb not null default '{}' check(jsonb_typeof(content)='object' and octet_length(content::text)<=16000)
);
insert into public.site_content default values;
create table public.site_versions (
 revision int primary key,
 content jsonb not null,
 saved_at timestamptz not null default now()
);
alter table public.site_versions enable row level security;
alter table public.site_content enable row level security;
revoke all on public.site_versions,public.site_content from public,anon,authenticated;
grant select on public.site_content to anon,authenticated;
grant select on public.site_versions to authenticated;
create policy published_content on public.site_content for select to anon,authenticated using(true);
create policy owner_versions on public.site_versions for select to authenticated using((select studio_private.owner_access()));
create function public.publish_site(expected integer,changes jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare current_row public.site_content;
begin
if not studio_private.owner_access() then raise insufficient_privilege; end if;
select * into current_row from public.site_content where id for update;
if expected is distinct from current_row.revision then raise exception 'Revision conflict';end if;
if changes->>'email' is null or changes->>'email' !~ '^[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+[.][a-zA-Z]{2,}$' or exists(select 1 from jsonb_each(changes) where key not in ('company','credit','email','availability','headline','accent','intro','cta','web','mobile','custom','commerce','product','offer','portal','welcome','steps1','steps2','steps3') or jsonb_typeof(value)<>'string' or length(trim(value#>>'{}')) not between 1 and 400) then raise exception 'Invalid settings';end if;
insert into public.site_versions(revision,content) values(current_row.revision,current_row.content);
update public.site_content set content=changes,revision=expected+1 where id;
return expected+1;
end $$;
revoke all on function public.publish_site(integer,jsonb) from public,anon;
grant execute on function public.publish_site(integer,jsonb) to authenticated;
grant update(progress,title) on public.client_projects to authenticated;
create policy edit_progress on public.client_projects for update to authenticated using((select studio_private.owner_access())) with check((select studio_private.owner_access()) and length(trim(title)) between 1 and 180);
create function public.create_project(client_email text,project_title text) returns uuid language plpgsql security definer set search_path='' as $$
declare client uuid; result uuid;
begin
if not studio_private.owner_access() then raise insufficient_privilege; end if;
select id into client from auth.users where lower(email)=lower(trim(client_email)) and email_confirmed_at is not null and deleted_at is null and id<>auth.uid();
if client is null or length(trim(project_title)) not between 1 and 180 then raise exception 'Verified client and project title required'; end if;
insert into public.client_projects(client_id,title) values(client,trim(project_title)) returning id into result;
return result;
end $$;
revoke all on function public.create_project(text,text) from public,anon;
grant execute on function public.create_project(text,text) to authenticated;
