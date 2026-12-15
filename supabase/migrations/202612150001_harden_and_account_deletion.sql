-- 15 dic 2026 · aplicada a mano en el SQL Editor de producción.

-- 1) Funciones internas fuera de la API (los triggers siguen funcionando)
revoke execute on function public.capture_user_milestone(uuid, text, jsonb) from public, anon, authenticated;
revoke execute on function public.capture_confirmed_user_milestone() from public, anon, authenticated;
revoke execute on function public.capture_first_product_milestone() from public, anon, authenticated;
revoke execute on function public.capture_first_sale_milestone() from public, anon, authenticated;
revoke execute on function public.sync_profile_into_confirmed_milestone() from public, anon, authenticated;

-- 2) Un solo juego de reglas por tabla, solo con sesión, auth.uid() evaluado una vez
drop policy if exists "Allow all actions for owners on clients" on public.clients;
drop policy if exists "Allow all actions for owners on products" on public.products;
drop policy if exists "Allow all actions for owners on sales" on public.sales;
do $$
declare t text;
begin
  foreach t in array array['clients','products','sales'] loop
    execute format('drop policy if exists %I on public.%I', t||'_select_own', t);
    execute format('drop policy if exists %I on public.%I', t||'_insert_own', t);
    execute format('drop policy if exists %I on public.%I', t||'_update_own', t);
    execute format('drop policy if exists %I on public.%I', t||'_delete_own', t);
    execute format('create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t||'_select_own', t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t||'_insert_own', t);
    execute format('create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t||'_update_own', t);
    execute format('create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t||'_delete_own', t);
  end loop;
end $$;
drop policy if exists "Users can read their product costings" on public.product_costings;
drop policy if exists "Users can insert their product costings" on public.product_costings;
drop policy if exists "Users can update their product costings" on public.product_costings;
drop policy if exists "Users can delete their product costings" on public.product_costings;
create policy "Users can read their product costings" on public.product_costings for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can insert their product costings" on public.product_costings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update their product costings" on public.product_costings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users can delete their product costings" on public.product_costings for delete to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Allow authenticated inserts on feedback" on public.feedback;
create policy "Allow authenticated inserts on feedback" on public.feedback for insert to authenticated with check (true);

-- 3) Poder borrar una cuenta: sus datos se borran con ella
alter table public.products drop constraint products_user_id_fkey,
  add constraint products_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade;
alter table public.clients drop constraint clients_user_id_fkey,
  add constraint clients_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade;
alter table public.sales drop constraint sales_user_id_fkey,
  add constraint sales_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade;
-- Sigue sin poderse borrar un cliente con ventas, pero ya no bloquea borrar la cuenta completa
alter table public.sales drop constraint sales_client_id_fkey,
  add constraint sales_client_id_fkey foreign key (user_id, client_id) references public.clients(user_id, id) on delete no action;

-- 4) Índices para las llaves foráneas
create index if not exists feedback_user_id_idx on public.feedback (user_id);
create index if not exists sales_user_client_idx on public.sales (user_id, client_id);
