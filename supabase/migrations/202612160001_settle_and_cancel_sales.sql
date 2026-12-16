-- Liquidar y cancelar notas por cobrar.
-- settle_sale: cobra una nota ajustando cuántas piezas se vendieron de verdad
--   (p. ej. se dejaron 3 en consignación y solo se vendieron 2). Las que no se
--   vendieron regresan al inventario o se registran como merma.
-- cancel_sale: la nota deja de contar (estado "Cancelada"); opcionalmente las
--   piezas regresan al inventario.

begin;

alter table public.sales drop constraint if exists sales_status_check;
alter table public.sales
  add constraint sales_status_check
  check (status in ('Pendiente', 'Entregado', 'Cancelada'));

create or replace function public.settle_sale(
  p_sale_id text,
  p_sold jsonb,           -- [{"productId": "...", "qty": 2}, ...]; los que falten se cobran completos
  p_unsold_action text,   -- 'restock' | 'merma'
  p_payment text          -- 'Efectivo' | 'Transferencia'
)
returns public.sales
language plpgsql
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_sale public.sales%rowtype;
  v_item record;
  v_original integer;
  v_new integer;
  v_unsold integer;
  v_return integer;
  v_total numeric := 0;
  v_cost numeric := 0;
  v_sold_pieces integer := 0;
  v_items jsonb := '[]'::jsonb;
begin
  if v_user_id is null then
    raise exception 'Debes iniciar sesion.' using errcode = '28000';
  end if;

  if p_payment is null or p_payment not in ('Efectivo', 'Transferencia') then
    raise exception 'Elige cómo te pagaron.' using errcode = '22023';
  end if;

  if p_unsold_action is null or p_unsold_action not in ('restock', 'merma') then
    raise exception 'Indica qué pasó con lo que no se vendió.' using errcode = '22023';
  end if;

  if p_sold is not null and jsonb_typeof(p_sold) <> 'array' then
    raise exception 'Las cantidades no son válidas.' using errcode = '22023';
  end if;

  select * into v_sale
  from public.sales
  where id = p_sale_id and user_id = v_user_id
  for update;

  if not found then
    raise exception 'La nota no existe o no pertenece a tu cuenta.' using errcode = '22023';
  end if;

  if v_sale.status <> 'Pendiente' then
    raise exception 'Esta nota ya no está por cobrar.' using errcode = '22023';
  end if;

  for v_item in
    select entry.value as item
    from jsonb_array_elements(v_sale.items) with ordinality as entry(value, ordinality)
    order by entry.ordinality
  loop
    v_original := coalesce((v_item.item->>'qty')::integer, 0);
    v_return := coalesce((v_item.item->>'returnQty')::integer, 0);

    select coalesce(max((s.value->>'qty')::integer), v_original)
      into v_new
    from jsonb_array_elements(coalesce(p_sold, '[]'::jsonb)) as s(value)
    where s.value->>'productId' = v_item.item->>'productId';

    if v_new < 0 or v_new > v_original then
      raise exception 'No puedes cobrar más piezas de las que dejaste.' using errcode = '22023';
    end if;

    v_unsold := v_original - v_new;

    if v_unsold > 0 then
      if p_unsold_action = 'restock' then
        update public.products
        set stock = stock + v_unsold
        where id = v_item.item->>'productId'
          and user_id = v_user_id
          and track_stock;
      else
        v_return := v_return + v_unsold;
      end if;
    end if;

    if v_sale.payment <> 'Cortesía' then
      v_total := v_total + v_new * coalesce((v_item.item->>'unitPrice')::numeric, 0);
    end if;
    v_cost := v_cost + v_new * coalesce((v_item.item->>'cost')::numeric, 0);
    v_sold_pieces := v_sold_pieces + v_new;

    v_items := v_items || jsonb_build_array(
      v_item.item
        || jsonb_build_object('qty', v_new, 'returnQty', v_return)
    );
  end loop;

  if v_sold_pieces = 0 then
    raise exception 'Si no se vendió nada, cancela la nota.' using errcode = '22023';
  end if;

  update public.sales
  set items = v_items,
      total = v_total,
      cost = v_cost,
      profit = v_total - v_cost,
      payment = p_payment,
      status = 'Entregado',
      paid_at = now()
  where id = p_sale_id and user_id = v_user_id
  returning * into v_sale;

  return v_sale;
end;
$$;

create or replace function public.cancel_sale(
  p_sale_id text,
  p_restock boolean
)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_sale public.sales%rowtype;
  v_item jsonb;
begin
  if v_user_id is null then
    raise exception 'Debes iniciar sesion.' using errcode = '28000';
  end if;

  select * into v_sale
  from public.sales
  where id = p_sale_id and user_id = v_user_id
  for update;

  if not found then
    raise exception 'La nota no existe o no pertenece a tu cuenta.' using errcode = '22023';
  end if;

  if v_sale.status <> 'Pendiente' then
    raise exception 'Solo puedes cancelar notas por cobrar.' using errcode = '22023';
  end if;

  if coalesce(p_restock, false) then
    for v_item in select value from jsonb_array_elements(v_sale.items)
    loop
      update public.products
      set stock = stock + coalesce((v_item->>'qty')::integer, 0)
      where id = v_item->>'productId'
        and user_id = v_user_id
        and track_stock;
    end loop;
  end if;

  update public.sales
  set status = 'Cancelada', paid_at = null
  where id = p_sale_id and user_id = v_user_id;
end;
$$;

revoke all on function public.settle_sale(text, jsonb, text, text) from public, anon;
revoke all on function public.cancel_sale(text, boolean) from public, anon;
grant execute on function public.settle_sale(text, jsonb, text, text) to authenticated;
grant execute on function public.cancel_sale(text, boolean) to authenticated;

commit;
