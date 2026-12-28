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
 or (key='hours' and length(value)>80)
) then raise exception 'Invalid contact details'; end if;
if changes->>'email' is null or changes->>'email' !~ '^[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+[.][a-zA-Z]{2,}$' or exists(select 1 from jsonb_each(changes) where key not in ('company','credit','email','availability','headline','accent','intro','cta','web','mobile','custom','commerce','product','offer','portal','welcome','steps1','steps2','steps3','phone','whatsapp','address','hours') or jsonb_typeof(value)<>'string' or length(value#>>'{}')>400 or (trim(value#>>'{}')='' and key not in ('phone','whatsapp','address','hours'))) then raise exception 'Invalid settings';end if;
insert into public.site_versions(revision,content) values(current_row.revision,current_row.content);
update public.site_content set content=changes,revision=expected+1 where id;
return expected+1;
end $$;
revoke all on function public.publish_site(integer,jsonb) from public,anon;
grant execute on function public.publish_site(integer,jsonb) to authenticated;
