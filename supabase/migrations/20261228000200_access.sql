begin;
create schema if not exists studio_private;
revoke all on schema studio_private from public;
grant usage on schema studio_private to authenticated;
create function studio_private.owner_access() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users where id=auth.uid() and email='bhuiyanlab@gmail.com' and email_confirmed_at is not null and deleted_at is null and not is_anonymous);
$$;
revoke all on function studio_private.owner_access() from public;
grant execute on function studio_private.owner_access() to authenticated;
create function public.studio_owner() returns boolean language sql stable security invoker set search_path='' as $$ select studio_private.owner_access() $$;
revoke all on function public.studio_owner() from public,anon;
grant execute on function public.studio_owner() to authenticated;
grant select on public.website_enquiries to authenticated;
grant update(resolved_at) on public.support_tickets to authenticated;
create policy studio_enquiries on public.website_enquiries for select to authenticated using ((select studio_private.owner_access()));
create policy studio_projects on public.client_projects for select to authenticated using ((select studio_private.owner_access()));
create policy studio_invoices on public.invoices for select to authenticated using ((select studio_private.owner_access()));
create policy studio_tickets on public.support_tickets for select to authenticated using ((select studio_private.owner_access()));
create policy resolve_ticket on public.support_tickets for update to authenticated using ((select studio_private.owner_access())) with check ((select studio_private.owner_access()));
commit;
