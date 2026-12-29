revoke all on function public.settle_invoice(text,uuid,bigint,text) from anon;
grant execute on function public.settle_invoice(text,uuid,bigint,text) to service_role;
