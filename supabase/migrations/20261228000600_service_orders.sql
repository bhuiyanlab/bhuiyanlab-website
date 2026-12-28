create table public.studio_offers(
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(trim(title)) between 2 and 100),
 description text not null check(length(trim(description)) between 4 and 500),
 price integer check(price between 1 and 100000000),
 checkout text check(checkout is null or checkout ~ '^https://[a-zA-Z0-9.-]+/' and length(checkout)<=1000 and price is not null),
 active boolean not null default true,
 created_at timestamptz not null default now()
);
insert into public.studio_offers(title,description) values
 ('Full e-commerce package','Storefront, customer accounts, admin tools and managed hosting. Tell us your needs for a subscription quote.'),
 ('Android app','Request a ready-made app or a custom Android build.'),
 ('Website development','Business websites, booking systems and client portals.'),
 ('Custom software','Discuss your workflow and get an estimate for a tailored system.');
create table public.studio_orders(
 id uuid primary key default gen_random_uuid(),
 order_no bigint generated always as identity unique,
 request_id uuid not null unique,
 email text not null check(length(email)<=254 and email ~ '^[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+[.][a-zA-Z]{2,}$'),
 contact text not null check(length(trim(contact)) between 2 and 120),
 brief text not null check(length(trim(brief)) between 3 and 1200),
 product text not null, price integer check(price between 1 and 100000000),
 checkout text check(checkout is null or checkout ~ '^https://[a-zA-Z0-9.-]+/' and length(checkout)<=1000),
 state text not null check(state in ('Requested','Quoted','Paid','Delivered','Cancelled')),
 reference text unique check(length(trim(reference)) between 3 and 100),
 delivery text check(length(trim(delivery)) between 3 and 1200),
 created_at timestamptz not null default now(), paid_at timestamptz, delivered_at timestamptz
);
create index studio_orders_buyer on public.studio_orders(email,created_at desc);
alter table public.studio_orders enable row level security;
alter table public.studio_offers enable row level security;
revoke all on public.studio_orders,public.studio_offers from anon,authenticated,public;
grant select on public.studio_offers to anon,authenticated;
grant insert(title,description,price,checkout), update(title,description,price,checkout,active) on public.studio_offers to authenticated;
grant select on public.studio_orders to authenticated;
create policy live_offers on public.studio_offers for select using(active);
create policy manage_offers on public.studio_offers to authenticated using((select studio_private.owner_access())) with check((select studio_private.owner_access()));
create function studio_private.buyer_email() returns text language sql stable security definer set search_path='' as $$
 select lower(email) from auth.users where id=auth.uid() and email_confirmed_at is not null and deleted_at is null and not is_anonymous;
$$;
revoke all on function studio_private.buyer_email() from public,anon;
grant execute on function studio_private.buyer_email() to authenticated;
create policy read_studio_orders on public.studio_orders for select to authenticated using((select studio_private.owner_access()) or email=(select studio_private.buyer_email()));
create function public.submit_order(secret text,request_key uuid,offer_id uuid,buyer text,details text,person text,shown_price integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare item public.studio_offers; sale public.studio_orders;
begin
 if encode(sha256(convert_to(secret,'UTF8')),'hex') is distinct from 'd0a235f342c5cd557cb423ac7be740703d708472748aeeed9e04ba8422aca755' then raise insufficient_privilege; end if;
 select * into item from public.studio_offers where id=offer_id and active for share;
 if not found or item.price is distinct from shown_price then raise exception 'Reload catalog';end if;
 insert into public.studio_orders(request_id,email,contact,brief,product,price,checkout,state)
 values(request_key,lower(trim(buyer)),trim(person),trim(details),item.title,item.price,item.checkout,case when item.price is null then 'Requested' else 'Quoted' end)
 on conflict(request_id) do nothing returning * into sale;
 if not found then select * into strict sale from public.studio_orders where request_id=request_key and email=lower(trim(buyer)) and product=item.title and brief=trim(details) and contact=trim(person);end if;
 return jsonb_build_object('id',sale.id,'order_no',sale.order_no,'price',sale.price,'state',sale.state,'checkout',case when sale.state='Quoted' then sale.checkout end);
end $$;
revoke all on function public.submit_order(text,uuid,uuid,text,text,text,integer) from public,authenticated;
grant execute on function public.submit_order(text,uuid,uuid,text,text,text,integer) to anon;
create function public.manage_order(target uuid,operation text,amount integer default null,link text default null,note text default null)
returns void language plpgsql security definer set search_path='' as $$
declare sale public.studio_orders;
begin
 if not studio_private.owner_access() then raise insufficient_privilege;end if;
 select * into strict sale from public.studio_orders where id=target for update;
 if operation='quote' and sale.state='Requested' and amount is not null then
 update public.studio_orders set state='Quoted',price=amount,checkout=nullif(trim(link),'') where id=target;
 elsif operation='confirm' and sale.state='Quoted' and amount=sale.price and note is not null then
 update public.studio_orders set state='Paid',paid_at=now(),reference=upper(trim(note)),checkout=null where id=target;
 elsif operation='deliver' and sale.state='Paid' and note is not null then
 update public.studio_orders set state='Delivered',delivered_at=now(),delivery=trim(note) where id=target;
 elsif operation='cancel' and sale.state in ('Requested','Quoted') then
 update public.studio_orders set state='Cancelled',checkout=null where id=target;
 else raise exception 'Invalid order change';end if;
end $$;
revoke all on function public.manage_order(uuid,text,integer,text,text) from public,anon;
grant execute on function public.manage_order(uuid,text,integer,text,text) to authenticated;
