-- Avorria Workshop: supplier orders, and the tables Sam (the AI stores manager) needs.
-- Only adds to what is there. Safe to run more than once.
BEGIN;

CREATE TABLE IF NOT EXISTS public.fitout_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  number bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  supplier_id uuid REFERENCES public.fitout_suppliers(id) ON DELETE SET NULL,
  supplier_name text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'placed')),
  order_reference text,
  placed_date date,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fitout_order_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.fitout_orders(id) ON DELETE CASCADE,
  item_id uuid NOT NULL REFERENCES public.fitout_items(id) ON DELETE CASCADE,
  product_name text,
  sku text,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price numeric(10,2) CHECK (unit_price >= 0),
  price_source text NOT NULL DEFAULT 'estimate' CHECK (price_source IN ('web', 'last_paid', 'estimate', 'owner')),
  url text,
  note text,
  offers jsonb NOT NULL DEFAULT '[]'::jsonb,
  checked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_fitout_order_lines_order ON public.fitout_order_lines(order_id);
CREATE INDEX IF NOT EXISTS idx_fitout_order_lines_item ON public.fitout_order_lines(item_id);

ALTER TABLE public.fitout_purchase_records
  ADD COLUMN IF NOT EXISTS order_id uuid REFERENCES public.fitout_orders(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_fitout_purchases_order ON public.fitout_purchase_records(order_id);

CREATE TABLE IF NOT EXISTS public.fitout_ai_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  model text NOT NULL DEFAULT 'gpt-6.2-sol',
  notes text NOT NULL DEFAULT '' CHECK (length(notes) <= 20000),
  daily_cap_pence integer NOT NULL DEFAULT 300 CHECK (daily_cap_pence BETWEEN 0 AND 100000),
  monthly_cap_pence integer NOT NULL DEFAULT 2500 CHECK (monthly_cap_pence BETWEEN 0 AND 100000),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.fitout_ai_settings (id) VALUES (true) ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS public.fitout_ai_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job text NOT NULL,
  model text NOT NULL,
  cost_pence integer NOT NULL CHECK (cost_pence >= 0),
  settled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_fitout_ai_usage_created ON public.fitout_ai_usage(created_at);

DROP TRIGGER IF EXISTS trg_fitout_orders_updated_at ON public.fitout_orders;
CREATE TRIGGER trg_fitout_orders_updated_at BEFORE UPDATE ON public.fitout_orders
  FOR EACH ROW EXECUTE FUNCTION public.fitout_set_updated_at();
DROP TRIGGER IF EXISTS trg_fitout_ai_settings_updated_at ON public.fitout_ai_settings;
CREATE TRIGGER trg_fitout_ai_settings_updated_at BEFORE UPDATE ON public.fitout_ai_settings
  FOR EACH ROW EXECUTE FUNCTION public.fitout_set_updated_at();

-- Owner only, the same as every other fitout table.
DO $$
DECLARE
  tbl text;
  owner_check constant text := '((SELECT auth.uid()) = ''aa77a18d-64b5-4a3e-9ac1-f1c1c8767cde''::uuid)';
BEGIN
  FOREACH tbl IN ARRAY ARRAY['fitout_orders', 'fitout_order_lines', 'fitout_ai_settings', 'fitout_ai_usage']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon', tbl);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "fitout_owner_all" ON public.%I', tbl);
    EXECUTE format('CREATE POLICY "fitout_owner_all" ON public.%I FOR ALL TO authenticated USING %s WITH CHECK %s', tbl, owner_check, owner_check);
  END LOOP;
END $$;

-- Finds a supplier by name whatever the capitals, or adds it.
CREATE OR REPLACE FUNCTION public.fitout_supplier_for(p_name text, p_website text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  v_name text := btrim(coalesce(p_name, ''));
  v_id uuid;
BEGIN
  IF v_name = '' THEN RETURN NULL; END IF;
  SELECT id INTO v_id FROM public.fitout_suppliers WHERE lower(name) = lower(v_name) LIMIT 1;
  IF v_id IS NULL THEN
    INSERT INTO public.fitout_suppliers (name, website) VALUES (v_name, p_website) RETURNING id INTO v_id;
  END IF;
  RETURN v_id;
END $$;

-- Saves a set of drafts, one per supplier. All of them or none.
CREATE OR REPLACE FUNCTION public.fitout_save_drafts(p_orders jsonb)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  o jsonb;
  v_id uuid;
  v_count integer := 0;
BEGIN
  FOR o IN SELECT * FROM jsonb_array_elements(p_orders)
  LOOP
    INSERT INTO public.fitout_orders (supplier_id, supplier_name)
    VALUES (nullif(o->>'supplier_id', '')::uuid, coalesce(o->>'supplier_name', ''))
    RETURNING id INTO v_id;
    INSERT INTO public.fitout_order_lines (order_id, item_id, product_name, sku, quantity, unit_price, price_source, url, note, offers, checked_at)
    SELECT v_id, l.item_id, l.product_name, l.sku, l.quantity, l.unit_price, coalesce(l.price_source, 'estimate'), l.url, l.note, coalesce(l.offers, '[]'::jsonb), l.checked_at
    FROM jsonb_to_recordset(o->'lines') AS l(item_id uuid, product_name text, sku text, quantity integer, unit_price numeric, price_source text, url text, note text, offers jsonb, checked_at timestamptz);
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END $$;

-- Moves a draft line to another supplier's draft, making or clearing up drafts as needed.
CREATE OR REPLACE FUNCTION public.fitout_move_order_line(p_line_id uuid, p_supplier_id uuid, p_supplier_name text, p_patch jsonb DEFAULT '{}'::jsonb)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  v_from uuid;
  v_to uuid;
BEGIN
  SELECT o.id INTO v_from FROM public.fitout_order_lines l JOIN public.fitout_orders o ON o.id = l.order_id
  WHERE l.id = p_line_id AND o.status = 'draft' FOR UPDATE OF o;
  IF v_from IS NULL THEN RAISE EXCEPTION 'That order has already been placed.'; END IF;

  SELECT id INTO v_to FROM public.fitout_orders
  WHERE status = 'draft'
    AND ((p_supplier_id IS NOT NULL AND supplier_id = p_supplier_id) OR lower(supplier_name) = lower(p_supplier_name))
  ORDER BY number LIMIT 1;
  IF v_to IS NULL THEN
    INSERT INTO public.fitout_orders (supplier_id, supplier_name) VALUES (p_supplier_id, p_supplier_name) RETURNING id INTO v_to;
  END IF;

  UPDATE public.fitout_order_lines SET
    order_id = v_to,
    product_name = CASE WHEN p_patch ? 'product_name' THEN p_patch->>'product_name' ELSE product_name END,
    sku = CASE WHEN p_patch ? 'sku' THEN p_patch->>'sku' ELSE sku END,
    unit_price = CASE WHEN p_patch ? 'unit_price' THEN (p_patch->>'unit_price')::numeric ELSE unit_price END,
    price_source = coalesce(p_patch->>'price_source', price_source),
    url = CASE WHEN p_patch ? 'url' THEN p_patch->>'url' ELSE url END,
    note = CASE WHEN p_patch ? 'note' THEN p_patch->>'note' ELSE note END
  WHERE id = p_line_id;

  IF v_from <> v_to THEN
    DELETE FROM public.fitout_orders o WHERE o.id = v_from
      AND NOT EXISTS (SELECT 1 FROM public.fitout_order_lines l WHERE l.order_id = v_from);
  END IF;
END $$;

-- The owner has placed this order. Records each line as a purchase, once only.
CREATE OR REPLACE FUNCTION public.fitout_place_order(p_order_id uuid, p_reference text, p_date date, p_website text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  v_order public.fitout_orders%ROWTYPE;
  v_supplier uuid;
BEGIN
  SELECT * INTO v_order FROM public.fitout_orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'That order no longer exists.'; END IF;
  IF v_order.status <> 'draft' THEN RAISE EXCEPTION 'That order is already marked as placed.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.fitout_order_lines WHERE order_id = p_order_id) THEN RAISE EXCEPTION 'That order has nothing on it.'; END IF;
  IF EXISTS (SELECT 1 FROM public.fitout_order_lines WHERE order_id = p_order_id AND unit_price IS NULL) THEN
    RAISE EXCEPTION 'Add a price to every line first.';
  END IF;
  v_supplier := coalesce(v_order.supplier_id, public.fitout_supplier_for(v_order.supplier_name, p_website));
  IF v_supplier IS NULL THEN RAISE EXCEPTION 'Choose a supplier first.'; END IF;

  INSERT INTO public.fitout_purchase_records (item_id, supplier_id, quantity, unit_price, purchase_status, order_reference, purchase_date, order_id)
  SELECT item_id, v_supplier, quantity, unit_price, 'ordered', nullif(btrim(coalesce(p_reference, '')), ''), p_date, p_order_id
  FROM public.fitout_order_lines WHERE order_id = p_order_id ORDER BY created_at, id;

  UPDATE public.fitout_items i SET
    supplier_id = v_supplier,
    supplier_url = coalesce(l.url, i.supplier_url)
  FROM public.fitout_order_lines l WHERE l.order_id = p_order_id AND l.item_id = i.id;

  UPDATE public.fitout_orders SET status = 'placed', supplier_id = v_supplier,
    order_reference = nullif(btrim(coalesce(p_reference, '')), ''), placed_date = p_date
  WHERE id = p_order_id;
END $$;

-- Puts delivered units into a location, with the usual history.
CREATE OR REPLACE FUNCTION public.fitout_put_in_place(p_item_id uuid, p_location_id uuid, p_quantity integer, p_notes text)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  v_now integer;
  v_by text := coalesce(auth.jwt()->>'email', 'owner');
BEGIN
  IF p_location_id IS NULL OR p_quantity <= 0 THEN RETURN; END IF;
  INSERT INTO public.fitout_location_stock AS s (item_id, location_id, quantity_on_hand) VALUES (p_item_id, p_location_id, p_quantity)
  ON CONFLICT (item_id, location_id) DO UPDATE SET quantity_on_hand = s.quantity_on_hand + EXCLUDED.quantity_on_hand
  RETURNING s.quantity_on_hand INTO v_now;
  INSERT INTO public.fitout_stock_adjustments (item_id, location_id, previous_qty, adjustment_qty, new_qty, reason, notes, adjusted_by)
  VALUES (p_item_id, p_location_id, v_now - p_quantity, p_quantity, v_now, 'received', p_notes, v_by);
  INSERT INTO public.fitout_movement_history (item_id, destination_location_id, quantity, responsible_person, movement_type, notes)
  VALUES (p_item_id, p_location_id, p_quantity, v_by, 'stock_adjustment', p_notes);
END $$;

-- Everything still due on an order has arrived.
CREATE OR REPLACE FUNCTION public.fitout_receive_order(p_order_id uuid, p_location_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  p public.fitout_purchase_records%ROWTYPE;
  v_count integer := 0;
BEGIN
  FOR p IN SELECT * FROM public.fitout_purchase_records
    WHERE order_id = p_order_id AND purchase_status IN ('ordered', 'partially_received') ORDER BY id FOR UPDATE
  LOOP
    UPDATE public.fitout_purchase_records SET received_qty = quantity, purchase_status = 'received', received_date = current_date WHERE id = p.id;
    PERFORM public.fitout_put_in_place(p.item_id, p_location_id, p.quantity - p.received_qty, 'Delivery received');
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END $$;

-- Records a checked invoice, receipt, delivery note or order confirmation. All of it or none.
-- Lines already on order are updated, not added a second time.
CREATE OR REPLACE FUNCTION public.fitout_record_paperwork(p_doc jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  l jsonb;
  p public.fitout_purchase_records%ROWTYPE;
  v_supplier uuid := coalesce(nullif(p_doc->>'supplier_id', '')::uuid, public.fitout_supplier_for(p_doc->>'supplier_name'));
  v_ref text := nullif(btrim(coalesce(p_doc->>'reference', '')), '');
  v_date date := coalesce((p_doc->>'date')::date, current_date);
  v_arrived boolean := (p_doc->>'arrived')::boolean;
  v_place uuid := nullif(p_doc->>'location_id', '')::uuid;
  v_item uuid;
  v_qty integer;
  v_left integer;
  v_take integer;
  v_price numeric;
  v_matched integer := 0;
  v_added integer := 0;
BEGIN
  IF jsonb_array_length(p_doc->'lines') = 0 THEN RAISE EXCEPTION 'There is nothing to record.'; END IF;
  FOR l IN SELECT * FROM jsonb_array_elements(p_doc->'lines')
  LOOP
    v_item := nullif(l->>'item_id', '')::uuid;
    v_qty := (l->>'quantity')::integer;
    v_price := (l->>'unit_price')::numeric;
    IF v_qty IS NULL OR v_qty < 1 THEN RAISE EXCEPTION 'Check the quantities.'; END IF;
    IF v_item IS NULL THEN
      INSERT INTO public.fitout_items (name, category_id, model_sku, required_qty, estimated_unit_price, priority, is_consumable, supplier_id)
      VALUES (btrim(l->>'name'), (l->>'category_id')::uuid, nullif(l->>'sku', ''), v_qty, v_price, 'important', coalesce((l->>'is_consumable')::boolean, false), v_supplier)
      RETURNING id INTO v_item;
    END IF;

    v_left := v_qty;
    FOR p IN SELECT * FROM public.fitout_purchase_records
      WHERE item_id = v_item AND purchase_status IN ('ordered', 'partially_received')
        AND (supplier_id IS NULL OR v_supplier IS NULL OR supplier_id = v_supplier)
        -- An order confirmation must not be mistaken for a different, older order.
        AND (v_arrived OR order_reference IS NULL OR order_reference = v_ref)
      ORDER BY (order_reference IS NOT DISTINCT FROM v_ref) DESC, purchase_date, id FOR UPDATE
    LOOP
      EXIT WHEN v_left <= 0;
      v_take := least(v_left, p.quantity - p.received_qty);
      IF v_arrived THEN
        UPDATE public.fitout_purchase_records SET
          received_qty = p.received_qty + v_take,
          purchase_status = CASE WHEN p.received_qty + v_take >= p.quantity THEN 'received' ELSE 'partially_received' END,
          received_date = v_date, unit_price = coalesce(v_price, p.unit_price), supplier_id = coalesce(p.supplier_id, v_supplier),
          order_reference = coalesce(p.order_reference, v_ref)
        WHERE id = p.id;
      ELSE
        UPDATE public.fitout_purchase_records SET
          unit_price = coalesce(v_price, p.unit_price), supplier_id = coalesce(p.supplier_id, v_supplier),
          order_reference = coalesce(v_ref, p.order_reference)
        WHERE id = p.id;
      END IF;
      v_left := v_left - v_take;
      v_matched := v_matched + 1;
    END LOOP;

    IF v_left > 0 THEN
      INSERT INTO public.fitout_purchase_records (item_id, supplier_id, quantity, received_qty, unit_price, purchase_status, order_reference, purchase_date, received_date)
      SELECT v_item, v_supplier, v_left, CASE WHEN v_arrived THEN v_left ELSE 0 END,
        coalesce(v_price, i.actual_unit_price, i.estimated_unit_price, 0),
        CASE WHEN v_arrived THEN 'received' ELSE 'ordered' END, v_ref, v_date, CASE WHEN v_arrived THEN v_date END
      FROM public.fitout_items i WHERE i.id = v_item;
      v_added := v_added + 1;
    END IF;
    IF v_arrived THEN PERFORM public.fitout_put_in_place(v_item, v_place, v_qty, 'Delivery received'); END IF;
    UPDATE public.fitout_items SET supplier_id = coalesce(supplier_id, v_supplier) WHERE id = v_item;
  END LOOP;
  RETURN jsonb_build_object('matched', v_matched, 'added', v_added);
END $$;

-- Sets money aside before the AI does anything, so two jobs at once can't pass the limit.
CREATE OR REPLACE FUNCTION public.fitout_ai_start(p_job text, p_estimate_pence integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  s public.fitout_ai_settings%ROWTYPE;
  v_today integer;
  v_month integer;
  v_id uuid;
BEGIN
  SELECT * INTO s FROM public.fitout_ai_settings FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sam''s settings are missing.'; END IF;
  SELECT coalesce(sum(cost_pence) FILTER (WHERE created_at >= date_trunc('day', now())), 0), coalesce(sum(cost_pence), 0)
  INTO v_today, v_month FROM public.fitout_ai_usage WHERE created_at >= date_trunc('month', now());
  IF v_today + p_estimate_pence > s.daily_cap_pence THEN RETURN jsonb_build_object('refused', 'Sam has reached today''s spending limit. You can raise it in Settings.'); END IF;
  IF v_month + p_estimate_pence > s.monthly_cap_pence THEN RETURN jsonb_build_object('refused', 'Sam has reached this month''s spending limit. You can raise it in Settings.'); END IF;
  INSERT INTO public.fitout_ai_usage (job, model, cost_pence) VALUES (p_job, s.model, p_estimate_pence) RETURNING id INTO v_id;
  RETURN jsonb_build_object('id', v_id, 'model', s.model, 'notes', s.notes);
END $$;

CREATE OR REPLACE FUNCTION public.fitout_ai_finish(p_id uuid, p_cost_pence integer)
RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  UPDATE public.fitout_ai_usage SET cost_pence = p_cost_pence, settled = true WHERE id = p_id AND NOT settled;
$$;

DO $$
DECLARE
  f text;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'fitout_supplier_for(text, text)', 'fitout_save_drafts(jsonb)', 'fitout_move_order_line(uuid, uuid, text, jsonb)',
    'fitout_place_order(uuid, text, date, text)', 'fitout_put_in_place(uuid, uuid, integer, text)', 'fitout_receive_order(uuid, uuid)',
    'fitout_record_paperwork(jsonb)', 'fitout_ai_start(text, integer)', 'fitout_ai_finish(uuid, integer)'
  ]
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
COMMIT;
