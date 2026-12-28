create or replace function studio_private.owner_access() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users u where u.id=auth.uid() and email='bhuiyanlab@gmail.com' and email_confirmed_at is not null and deleted_at is null and not is_anonymous
 and ((auth.jwt()->>'aal')='aal2' or not exists(select 1 from auth.mfa_factors f where f.user_id=u.id and f.status='verified')));
$$;
