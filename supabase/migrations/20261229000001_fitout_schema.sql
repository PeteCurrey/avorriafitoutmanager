BEGIN;

-- Additive schema for Avorria Workshop Fitout Manager
-- All objects are prefixed with fitout_ to avoid any collision with existing tables.

CREATE OR REPLACE FUNCTION public.fitout_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.fitout_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fitout_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  installation_status text NOT NULL DEFAULT 'not_started'
    CHECK (installation_status IN ('not_started', 'in_progress', 'installed', 'verified')),
  storage_notes text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fitout_suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  website text,
  account_reference text,
  contact_info text,
  purchasing_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fitout_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  category_id uuid NOT NULL REFERENCES public.fitout_categories(id) ON DELETE RESTRICT,
  subcategory text,
  manufacturer text,
  model_sku text,
  required_qty integer NOT NULL DEFAULT 1 CHECK (required_qty >= 0),
  owned_qty integer NOT NULL DEFAULT 0 CHECK (owned_qty >= 0),
  ordered_qty integer NOT NULL DEFAULT 0 CHECK (ordered_qty >= 0),
  outstanding_qty integer GENERATED ALWAYS AS (GREATEST(0, required_qty - owned_qty - ordered_qty)) STORED,
  status text NOT NULL DEFAULT 'not_acquired'
    CHECK (status IN ('not_acquired', 'partially_acquired', 'owned', 'ordered', 'not_required')),
  priority text NOT NULL DEFAULT 'essential'
    CHECK (priority IN ('essential', 'important', 'advanced')),
  estimated_unit_price numeric(10,2) CHECK (estimated_unit_price >= 0),
  actual_unit_price numeric(10,2) CHECK (actual_unit_price >= 0),
  supplier_id uuid REFERENCES public.fitout_suppliers(id) ON DELETE SET NULL,
  supplier_url text,
  zone_id uuid REFERENCES public.fitout_zones(id) ON DELETE SET NULL,
  storage_location text,
  purchase_date date,
  notes text,
  image_url text,
  is_consumable boolean NOT NULL DEFAULT false,
  is_specialist boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fitout_purchase_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES public.fitout_items(id) ON DELETE CASCADE,
  supplier_id uuid REFERENCES public.fitout_suppliers(id) ON DELETE SET NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  received_qty integer NOT NULL DEFAULT 0 CHECK (received_qty >= 0 AND received_qty <= quantity),
  unit_price numeric(10,2) NOT NULL CHECK (unit_price >= 0),
  purchase_status text NOT NULL DEFAULT 'ordered'
    CHECK (purchase_status IN ('ordered', 'partially_received', 'received', 'cancelled')),
  order_reference text,
  purchase_date date NOT NULL DEFAULT current_date,
  received_date date,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fitout_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  zone_id uuid REFERENCES public.fitout_zones(id) ON DELETE SET NULL,
  priority text NOT NULL DEFAULT 'essential'
    CHECK (priority IN ('essential', 'important', 'advanced')),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'in_progress', 'completed', 'blocked')),
  target_date date,
  completion_date date,
  notes text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.fitout_reconcile_item_qty(
  p_item_id uuid,
  p_delta_owned integer,
  p_delta_ordered integer,
  p_unit_price numeric DEFAULT NULL,
  p_event_date date DEFAULT NULL,
  p_apply_price boolean DEFAULT false
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_item public.fitout_items%ROWTYPE;
  v_new_owned integer;
  v_new_ordered integer;
  v_new_status text;
BEGIN
  SELECT * INTO v_item FROM public.fitout_items WHERE id = p_item_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  v_new_owned := GREATEST(0, v_item.owned_qty + p_delta_owned);
  v_new_ordered := GREATEST(0, v_item.ordered_qty + p_delta_ordered);

  IF v_item.status = 'not_required' THEN
    v_new_status := 'not_required';
  ELSIF v_new_owned >= v_item.required_qty AND v_item.required_qty > 0 THEN
    v_new_status := 'owned';
  ELSIF v_new_owned > 0 THEN
    v_new_status := 'partially_acquired';
  ELSIF v_new_ordered > 0 THEN
    v_new_status := 'ordered';
  ELSE
    v_new_status := 'not_acquired';
  END IF;

  UPDATE public.fitout_items
  SET
    owned_qty = v_new_owned,
    ordered_qty = v_new_ordered,
    status = v_new_status,
    actual_unit_price = CASE WHEN p_apply_price AND p_unit_price IS NOT NULL THEN p_unit_price ELSE actual_unit_price END,
    purchase_date = CASE
      WHEN p_apply_price AND p_event_date IS NOT NULL THEN p_event_date
      WHEN p_event_date IS NOT NULL THEN COALESCE(purchase_date, p_event_date)
      ELSE purchase_date
    END
  WHERE id = p_item_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.fitout_sync_item_from_purchase()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_old_owned integer := 0;
  v_old_ordered integer := 0;
  v_new_owned integer := 0;
  v_new_ordered integer := 0;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.purchase_status <> 'cancelled' THEN
      v_new_owned := NEW.received_qty;
      v_new_ordered := GREATEST(0, NEW.quantity - NEW.received_qty);
      PERFORM public.fitout_reconcile_item_qty(
        NEW.item_id,
        v_new_owned,
        v_new_ordered,
        NEW.unit_price,
        COALESCE(NEW.received_date, NEW.purchase_date),
        NEW.purchase_status IN ('partially_received', 'received')
      );
    END IF;
    RETURN NEW;

  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.purchase_status <> 'cancelled' THEN
      v_old_owned := OLD.received_qty;
      v_old_ordered := GREATEST(0, OLD.quantity - OLD.received_qty);
      PERFORM public.fitout_reconcile_item_qty(OLD.item_id, -v_old_owned, -v_old_ordered);
    END IF;
    RETURN OLD;

  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.purchase_status <> 'cancelled' THEN
      v_old_owned := OLD.received_qty;
      v_old_ordered := GREATEST(0, OLD.quantity - OLD.received_qty);
    END IF;
    IF NEW.purchase_status <> 'cancelled' THEN
      v_new_owned := NEW.received_qty;
      v_new_ordered := GREATEST(0, NEW.quantity - NEW.received_qty);
    END IF;

    IF OLD.item_id <> NEW.item_id THEN
      IF v_old_owned <> 0 OR v_old_ordered <> 0 THEN
        PERFORM public.fitout_reconcile_item_qty(OLD.item_id, -v_old_owned, -v_old_ordered);
      END IF;
      IF v_new_owned <> 0 OR v_new_ordered <> 0 OR NEW.purchase_status IN ('partially_received', 'received') THEN
        PERFORM public.fitout_reconcile_item_qty(
          NEW.item_id,
          v_new_owned,
          v_new_ordered,
          NEW.unit_price,
          COALESCE(NEW.received_date, NEW.purchase_date),
          NEW.purchase_status IN ('partially_received', 'received')
        );
      END IF;
    ELSE
      IF (v_new_owned - v_old_owned) <> 0
         OR (v_new_ordered - v_old_ordered) <> 0
         OR NEW.purchase_status IN ('partially_received', 'received') THEN
        PERFORM public.fitout_reconcile_item_qty(
          NEW.item_id,
          v_new_owned - v_old_owned,
          v_new_ordered - v_old_ordered,
          NEW.unit_price,
          COALESCE(NEW.received_date, NEW.purchase_date),
          NEW.purchase_status IN ('partially_received', 'received')
        );
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  RETURN NULL;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_fitout_items_category ON public.fitout_items(category_id);
CREATE INDEX IF NOT EXISTS idx_fitout_items_zone ON public.fitout_items(zone_id);
CREATE INDEX IF NOT EXISTS idx_fitout_items_supplier ON public.fitout_items(supplier_id);
CREATE INDEX IF NOT EXISTS idx_fitout_items_status ON public.fitout_items(status);
CREATE INDEX IF NOT EXISTS idx_fitout_items_priority ON public.fitout_items(priority);
CREATE INDEX IF NOT EXISTS idx_fitout_purchases_item ON public.fitout_purchase_records(item_id);
CREATE INDEX IF NOT EXISTS idx_fitout_purchases_supplier ON public.fitout_purchase_records(supplier_id);
CREATE INDEX IF NOT EXISTS idx_fitout_tasks_zone ON public.fitout_tasks(zone_id);

DROP TRIGGER IF EXISTS trg_fitout_zones_updated_at ON public.fitout_zones;
CREATE TRIGGER trg_fitout_zones_updated_at
  BEFORE UPDATE ON public.fitout_zones
  FOR EACH ROW EXECUTE FUNCTION public.fitout_set_updated_at();

DROP TRIGGER IF EXISTS trg_fitout_suppliers_updated_at ON public.fitout_suppliers;
CREATE TRIGGER trg_fitout_suppliers_updated_at
  BEFORE UPDATE ON public.fitout_suppliers
  FOR EACH ROW EXECUTE FUNCTION public.fitout_set_updated_at();

DROP TRIGGER IF EXISTS trg_fitout_items_updated_at ON public.fitout_items;
CREATE TRIGGER trg_fitout_items_updated_at
  BEFORE UPDATE ON public.fitout_items
  FOR EACH ROW EXECUTE FUNCTION public.fitout_set_updated_at();

DROP TRIGGER IF EXISTS trg_fitout_purchases_updated_at ON public.fitout_purchase_records;
CREATE TRIGGER trg_fitout_purchases_updated_at
  BEFORE UPDATE ON public.fitout_purchase_records
  FOR EACH ROW EXECUTE FUNCTION public.fitout_set_updated_at();

DROP TRIGGER IF EXISTS trg_fitout_purchases_sync_item ON public.fitout_purchase_records;
CREATE TRIGGER trg_fitout_purchases_sync_item
  AFTER INSERT OR UPDATE OR DELETE ON public.fitout_purchase_records
  FOR EACH ROW EXECUTE FUNCTION public.fitout_sync_item_from_purchase();

DROP TRIGGER IF EXISTS trg_fitout_tasks_updated_at ON public.fitout_tasks;
CREATE TRIGGER trg_fitout_tasks_updated_at
  BEFORE UPDATE ON public.fitout_tasks
  FOR EACH ROW EXECUTE FUNCTION public.fitout_set_updated_at();

ALTER TABLE public.fitout_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fitout_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fitout_suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fitout_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fitout_purchase_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fitout_tasks ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.fitout_categories FROM anon;
REVOKE ALL ON public.fitout_zones FROM anon;
REVOKE ALL ON public.fitout_suppliers FROM anon;
REVOKE ALL ON public.fitout_items FROM anon;
REVOKE ALL ON public.fitout_purchase_records FROM anon;
REVOKE ALL ON public.fitout_tasks FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.fitout_categories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.fitout_zones TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.fitout_suppliers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.fitout_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.fitout_purchase_records TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.fitout_tasks TO authenticated;

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'fitout_categories',
    'fitout_zones',
    'fitout_suppliers',
    'fitout_items',
    'fitout_purchase_records',
    'fitout_tasks'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "fitout_owner_select" ON public.%I;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "fitout_owner_insert" ON public.%I;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "fitout_owner_update" ON public.%I;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "fitout_owner_delete" ON public.%I;', tbl);

    EXECUTE format(
      'CREATE POLICY "fitout_owner_select" ON public.%I FOR SELECT TO authenticated USING ((SELECT auth.uid()) = ''aa77a18d-64b5-4a3e-9ac1-f1c1c8767cde''::uuid);',
      tbl
    );
    EXECUTE format(
      'CREATE POLICY "fitout_owner_insert" ON public.%I FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = ''aa77a18d-64b5-4a3e-9ac1-f1c1c8767cde''::uuid);',
      tbl
    );
    EXECUTE format(
      'CREATE POLICY "fitout_owner_update" ON public.%I FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = ''aa77a18d-64b5-4a3e-9ac1-f1c1c8767cde''::uuid) WITH CHECK ((SELECT auth.uid()) = ''aa77a18d-64b5-4a3e-9ac1-f1c1c8767cde''::uuid);',
      tbl
    );
    EXECUTE format(
      'CREATE POLICY "fitout_owner_delete" ON public.%I FOR DELETE TO authenticated USING ((SELECT auth.uid()) = ''aa77a18d-64b5-4a3e-9ac1-f1c1c8767cde''::uuid);',
      tbl
    );
  END LOOP;
END $$;

COMMIT;
