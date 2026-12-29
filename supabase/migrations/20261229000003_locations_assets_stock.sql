BEGIN;

-- ============================================================================
-- Avorria Workshop: Location, Vehicle, Asset, Transfer & Stock Control Schema
-- Additive migration — preserves all existing fitout_* tables and data.
-- ============================================================================

-- 1. Locations (supports parent-child hierarchy)
CREATE TABLE IF NOT EXISTS public.fitout_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  location_type text NOT NULL DEFAULT 'other'
    CHECK (location_type IN ('mobile_workshop', 'warehouse', 'main_workshop', 'storage_unit', 'office', 'supplier', 'other')),
  reference_code text NOT NULL UNIQUE,
  description text,
  address text,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'inactive')),
  responsible_person text,
  notes text,
  parent_location_id uuid REFERENCES public.fitout_locations(id) ON DELETE SET NULL,
  qr_code text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Vehicle-specific profiles linked 1:1 with mobile_workshop locations
CREATE TABLE IF NOT EXISTS public.fitout_vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id uuid NOT NULL UNIQUE REFERENCES public.fitout_locations(id) ON DELETE CASCADE,
  vehicle_name text NOT NULL,
  vehicle_reference text NOT NULL UNIQUE,
  registration_number text,
  vehicle_type text NOT NULL DEFAULT 'Mobile Workshop Van',
  make_model text,
  vehicle_status text NOT NULL DEFAULT 'fitout_in_progress'
    CHECK (vehicle_status IN ('operational', 'fitout_in_progress', 'maintenance', 'off_road', 'retired')),
  assigned_engineer text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Vehicle Readiness Checklist Templates
CREATE TABLE IF NOT EXISTS public.fitout_vehicle_readiness_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES public.fitout_vehicles(id) ON DELETE CASCADE,
  title text NOT NULL,
  category_id uuid REFERENCES public.fitout_categories(id) ON DELETE SET NULL,
  required_qty integer NOT NULL DEFAULT 1 CHECK (required_qty > 0),
  is_essential boolean NOT NULL DEFAULT true,
  notes text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Individual Asset Register
CREATE TABLE IF NOT EXISTS public.fitout_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_tag text NOT NULL UNIQUE,
  name text NOT NULL,
  item_id uuid REFERENCES public.fitout_items(id) ON DELETE SET NULL,
  category_id uuid REFERENCES public.fitout_categories(id) ON DELETE SET NULL,
  manufacturer text,
  model text,
  serial_number text,
  purchase_date date,
  purchase_cost numeric(10,2) CHECK (purchase_cost >= 0),
  current_estimated_value numeric(10,2) CHECK (current_estimated_value >= 0),
  supplier_id uuid REFERENCES public.fitout_suppliers(id) ON DELETE SET NULL,
  warranty_expiry date,
  current_location_id uuid REFERENCES public.fitout_locations(id) ON DELETE SET NULL,
  assigned_person text,
  status text NOT NULL DEFAULT 'in_stock'
    CHECK (status IN ('in_stock', 'available', 'assigned', 'in_transit', 'under_maintenance', 'awaiting_repair', 'lost', 'retired', 'disposed')),
  condition text NOT NULL DEFAULT 'good'
    CHECK (condition IN ('new', 'excellent', 'good', 'fair', 'poor', 'damaged')),
  purchase_record_id uuid REFERENCES public.fitout_purchase_records(id) ON DELETE SET NULL,
  qr_code text UNIQUE,
  image_url text,
  additional_images jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes text,
  inspection_frequency_days integer CHECK (inspection_frequency_days > 0),
  last_inspection_date date,
  next_inspection_date date,
  maintenance_status text NOT NULL DEFAULT 'ok'
    CHECK (maintenance_status IN ('ok', 'due_soon', 'overdue', 'in_repair')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Asset Maintenance & Inspection Records
CREATE TABLE IF NOT EXISTS public.fitout_asset_maintenance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL REFERENCES public.fitout_assets(id) ON DELETE CASCADE,
  maintenance_type text NOT NULL DEFAULT 'inspection'
    CHECK (maintenance_type IN ('inspection', 'calibration', 'repair', 'service')),
  performed_date date NOT NULL DEFAULT current_date,
  next_due_date date,
  performed_by text,
  cost numeric(10,2) CHECK (cost >= 0),
  status text NOT NULL DEFAULT 'completed'
    CHECK (status IN ('completed', 'scheduled', 'in_progress')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Asset Documentation
CREATE TABLE IF NOT EXISTS public.fitout_asset_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL REFERENCES public.fitout_assets(id) ON DELETE CASCADE,
  title text NOT NULL,
  doc_type text NOT NULL DEFAULT 'other'
    CHECK (doc_type IN ('receipt', 'warranty', 'manual', 'service_record', 'inspection_cert', 'calibration_cert', 'other')),
  file_url text NOT NULL,
  storage_path text,
  mime_type text,
  file_size_bytes bigint,
  uploaded_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 7. Location-Based Bulk Stock Balances
CREATE TABLE IF NOT EXISTS public.fitout_location_stock (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES public.fitout_items(id) ON DELETE CASCADE,
  location_id uuid NOT NULL REFERENCES public.fitout_locations(id) ON DELETE CASCADE,
  quantity_on_hand integer NOT NULL DEFAULT 0 CHECK (quantity_on_hand >= 0),
  quantity_reserved integer NOT NULL DEFAULT 0 CHECK (quantity_reserved >= 0),
  min_stock_level integer NOT NULL DEFAULT 0 CHECK (min_stock_level >= 0),
  reorder_qty integer NOT NULL DEFAULT 0 CHECK (reorder_qty >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (item_id, location_id)
);

-- 8. Transfers & Transfer Line Items
CREATE TABLE IF NOT EXISTS public.fitout_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transfer_ref text NOT NULL UNIQUE,
  source_location_id uuid NOT NULL REFERENCES public.fitout_locations(id) ON DELETE RESTRICT,
  destination_location_id uuid NOT NULL REFERENCES public.fitout_locations(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'in_transit', 'completed', 'cancelled')),
  carried_out_by text,
  notes text,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (source_location_id <> destination_location_id)
);

CREATE TABLE IF NOT EXISTS public.fitout_transfer_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transfer_id uuid NOT NULL REFERENCES public.fitout_transfers(id) ON DELETE CASCADE,
  asset_id uuid REFERENCES public.fitout_assets(id) ON DELETE RESTRICT,
  item_id uuid REFERENCES public.fitout_items(id) ON DELETE RESTRICT,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (
    (asset_id IS NOT NULL AND item_id IS NULL AND quantity = 1)
    OR (item_id IS NOT NULL AND asset_id IS NULL)
  )
);

-- 9. Immutable Movement Audit Trail
CREATE TABLE IF NOT EXISTS public.fitout_movement_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transfer_id uuid REFERENCES public.fitout_transfers(id) ON DELETE SET NULL,
  transfer_ref text,
  asset_id uuid REFERENCES public.fitout_assets(id) ON DELETE SET NULL,
  item_id uuid REFERENCES public.fitout_items(id) ON DELETE SET NULL,
  source_location_id uuid REFERENCES public.fitout_locations(id) ON DELETE SET NULL,
  destination_location_id uuid REFERENCES public.fitout_locations(id) ON DELETE SET NULL,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  responsible_person text,
  previous_status text,
  new_status text,
  movement_type text NOT NULL DEFAULT 'transfer'
    CHECK (movement_type IN ('transfer', 'assignment', 'stock_adjustment', 'stocktake')),
  notes text,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

-- 10. Stock Adjustments & Stocktakes
CREATE TABLE IF NOT EXISTS public.fitout_stock_adjustments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES public.fitout_items(id) ON DELETE CASCADE,
  location_id uuid NOT NULL REFERENCES public.fitout_locations(id) ON DELETE CASCADE,
  previous_qty integer NOT NULL CHECK (previous_qty >= 0),
  adjustment_qty integer NOT NULL,
  new_qty integer NOT NULL CHECK (new_qty >= 0),
  reason text NOT NULL
    CHECK (reason IN ('increase', 'decrease', 'correction', 'damaged', 'missing', 'received', 'write_off', 'stocktake')),
  notes text,
  adjusted_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fitout_stocktakes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id uuid NOT NULL REFERENCES public.fitout_locations(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('in_progress', 'completed', 'cancelled')),
  started_by text,
  confirmed_by text,
  notes text,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.fitout_stocktake_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stocktake_id uuid NOT NULL REFERENCES public.fitout_stocktakes(id) ON DELETE CASCADE,
  item_id uuid NOT NULL REFERENCES public.fitout_items(id) ON DELETE CASCADE,
  expected_qty integer NOT NULL DEFAULT 0 CHECK (expected_qty >= 0),
  counted_qty integer NOT NULL DEFAULT 0 CHECK (counted_qty >= 0),
  discrepancy integer GENERATED ALWAYS AS (counted_qty - expected_qty) STORED,
  applied boolean NOT NULL DEFAULT false,
  notes text,
  UNIQUE (stocktake_id, item_id)
);

-- ============================================================================
-- Atomic Transfer & Stocktake RPCs
-- ============================================================================

CREATE OR REPLACE FUNCTION public.fitout_execute_transfer(
  p_transfer_id uuid,
  p_target_status text,
  p_responsible_person text DEFAULT 'pete@avorria.com'
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_transfer public.fitout_transfers%ROWTYPE;
  v_line public.fitout_transfer_items%ROWTYPE;
  v_asset public.fitout_assets%ROWTYPE;
  v_src_stock integer;
  v_new_asset_status text;
BEGIN
  IF p_target_status NOT IN ('in_transit', 'completed', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid target transfer status: %', p_target_status;
  END IF;

  SELECT * INTO v_transfer
  FROM public.fitout_transfers
  WHERE id = p_transfer_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transfer not found';
  END IF;

  IF v_transfer.status IN ('completed', 'cancelled') THEN
    RAISE EXCEPTION 'Transfer % is already % and cannot be reprocessed', v_transfer.transfer_ref, v_transfer.status;
  END IF;

  IF p_target_status = 'cancelled' THEN
    -- If cancelling an in_transit transfer, restore in_transit assets back to available
    IF v_transfer.status = 'in_transit' THEN
      UPDATE public.fitout_assets
      SET status = 'available'
      WHERE id IN (SELECT asset_id FROM public.fitout_transfer_items WHERE transfer_id = p_transfer_id AND asset_id IS NOT NULL)
        AND status = 'in_transit';
    END IF;
    UPDATE public.fitout_transfers SET status = 'cancelled' WHERE id = p_transfer_id;
    RETURN;
  END IF;

  IF p_target_status = 'in_transit' THEN
    UPDATE public.fitout_assets
    SET status = 'in_transit'
    WHERE id IN (SELECT asset_id FROM public.fitout_transfer_items WHERE transfer_id = p_transfer_id AND asset_id IS NOT NULL);

    UPDATE public.fitout_transfers SET status = 'in_transit' WHERE id = p_transfer_id;
    RETURN;
  END IF;

  -- Completing transfer atomically
  FOR v_line IN
    SELECT * FROM public.fitout_transfer_items WHERE transfer_id = p_transfer_id
  LOOP
    IF v_line.asset_id IS NOT NULL THEN
      SELECT * INTO v_asset FROM public.fitout_assets WHERE id = v_line.asset_id FOR UPDATE;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Asset % not found', v_line.asset_id;
      END IF;
      IF v_asset.current_location_id IS DISTINCT FROM v_transfer.source_location_id THEN
        RAISE EXCEPTION 'Asset % (%) is not at the source location', v_asset.name, v_asset.asset_tag;
      END IF;

      v_new_asset_status := CASE
        WHEN v_asset.status = 'in_transit' THEN CASE WHEN v_asset.assigned_person IS NOT NULL THEN 'assigned' ELSE 'available' END
        ELSE v_asset.status
      END;

      UPDATE public.fitout_assets
      SET current_location_id = v_transfer.destination_location_id,
          status = v_new_asset_status
      WHERE id = v_asset.id;

      INSERT INTO public.fitout_movement_history (
        transfer_id, transfer_ref, asset_id, source_location_id, destination_location_id,
        quantity, responsible_person, previous_status, new_status, movement_type, notes
      ) VALUES (
        v_transfer.id, v_transfer.transfer_ref, v_asset.id, v_transfer.source_location_id, v_transfer.destination_location_id,
        1, COALESCE(NULLIF(p_responsible_person, ''), v_transfer.carried_out_by, 'pete@avorria.com'),
        v_asset.status, v_new_asset_status, 'transfer', COALESCE(v_line.notes, v_transfer.notes)
      );
    ELSIF v_line.item_id IS NOT NULL THEN
      SELECT quantity_on_hand INTO v_src_stock
      FROM public.fitout_location_stock
      WHERE item_id = v_line.item_id AND location_id = v_transfer.source_location_id
      FOR UPDATE;

      IF NOT FOUND OR v_src_stock < v_line.quantity THEN
        RAISE EXCEPTION 'Insufficient stock at source location for item % (requested %, available %)',
          v_line.item_id, v_line.quantity, COALESCE(v_src_stock, 0);
      END IF;

      UPDATE public.fitout_location_stock
      SET quantity_on_hand = quantity_on_hand - v_line.quantity
      WHERE item_id = v_line.item_id AND location_id = v_transfer.source_location_id;

      INSERT INTO public.fitout_location_stock (item_id, location_id, quantity_on_hand)
      VALUES (v_line.item_id, v_transfer.destination_location_id, v_line.quantity)
      ON CONFLICT (item_id, location_id)
      DO UPDATE SET quantity_on_hand = public.fitout_location_stock.quantity_on_hand + EXCLUDED.quantity_on_hand;

      INSERT INTO public.fitout_movement_history (
        transfer_id, transfer_ref, item_id, source_location_id, destination_location_id,
        quantity, responsible_person, movement_type, notes
      ) VALUES (
        v_transfer.id, v_transfer.transfer_ref, v_line.item_id, v_transfer.source_location_id, v_transfer.destination_location_id,
        v_line.quantity, COALESCE(NULLIF(p_responsible_person, ''), v_transfer.carried_out_by, 'pete@avorria.com'),
        'transfer', COALESCE(v_line.notes, v_transfer.notes)
      );
    END IF;
  END LOOP;

  UPDATE public.fitout_transfers
  SET status = 'completed',
      completed_at = now()
  WHERE id = p_transfer_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.fitout_confirm_stocktake(
  p_stocktake_id uuid,
  p_confirmed_by text DEFAULT 'pete@avorria.com'
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_st public.fitout_stocktakes%ROWTYPE;
  v_line public.fitout_stocktake_lines%ROWTYPE;
BEGIN
  SELECT * INTO v_st FROM public.fitout_stocktakes WHERE id = p_stocktake_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Stocktake not found';
  END IF;
  IF v_st.status <> 'in_progress' THEN
    RAISE EXCEPTION 'Stocktake is already %', v_st.status;
  END IF;

  FOR v_line IN
    SELECT * FROM public.fitout_stocktake_lines WHERE stocktake_id = p_stocktake_id
  LOOP
    IF v_line.counted_qty <> v_line.expected_qty THEN
      INSERT INTO public.fitout_location_stock (item_id, location_id, quantity_on_hand)
      VALUES (v_line.item_id, v_st.location_id, v_line.counted_qty)
      ON CONFLICT (item_id, location_id)
      DO UPDATE SET quantity_on_hand = EXCLUDED.quantity_on_hand;

      INSERT INTO public.fitout_stock_adjustments (
        item_id, location_id, previous_qty, adjustment_qty, new_qty, reason, notes, adjusted_by
      ) VALUES (
        v_line.item_id, v_st.location_id, v_line.expected_qty,
        v_line.counted_qty - v_line.expected_qty, v_line.counted_qty,
        'stocktake', COALESCE(v_line.notes, 'Stocktake reconciliation'), p_confirmed_by
      );

      INSERT INTO public.fitout_movement_history (
        item_id, source_location_id, destination_location_id, quantity,
        responsible_person, movement_type, notes
      ) VALUES (
        v_line.item_id, v_st.location_id, v_st.location_id, GREATEST(1, abs(v_line.counted_qty - v_line.expected_qty)),
        p_confirmed_by, 'stocktake',
        format('Stocktake count: %s -> %s', v_line.expected_qty, v_line.counted_qty)
      );
    END IF;

    UPDATE public.fitout_stocktake_lines SET applied = true WHERE id = v_line.id;
  END LOOP;

  UPDATE public.fitout_stocktakes
  SET status = 'completed',
      confirmed_by = p_confirmed_by,
      completed_at = now()
  WHERE id = p_stocktake_id;
END;
$$;

-- ============================================================================
-- Indexes & Updated-at Triggers
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_fitout_locations_parent ON public.fitout_locations(parent_location_id);
CREATE INDEX IF NOT EXISTS idx_fitout_locations_type ON public.fitout_locations(location_type);
CREATE INDEX IF NOT EXISTS idx_fitout_assets_location ON public.fitout_assets(current_location_id);
CREATE INDEX IF NOT EXISTS idx_fitout_assets_category ON public.fitout_assets(category_id);
CREATE INDEX IF NOT EXISTS idx_fitout_assets_status ON public.fitout_assets(status);
CREATE INDEX IF NOT EXISTS idx_fitout_assets_item ON public.fitout_assets(item_id);
CREATE INDEX IF NOT EXISTS idx_fitout_loc_stock_loc ON public.fitout_location_stock(location_id);
CREATE INDEX IF NOT EXISTS idx_fitout_loc_stock_item ON public.fitout_location_stock(item_id);
CREATE INDEX IF NOT EXISTS idx_fitout_transfers_status ON public.fitout_transfers(status);
CREATE INDEX IF NOT EXISTS idx_fitout_movement_asset ON public.fitout_movement_history(asset_id);
CREATE INDEX IF NOT EXISTS idx_fitout_movement_occurred ON public.fitout_movement_history(occurred_at DESC);

DROP TRIGGER IF EXISTS trg_fitout_locations_updated_at ON public.fitout_locations;
CREATE TRIGGER trg_fitout_locations_updated_at BEFORE UPDATE ON public.fitout_locations
  FOR EACH ROW EXECUTE FUNCTION public.fitout_set_updated_at();

DROP TRIGGER IF EXISTS trg_fitout_vehicles_updated_at ON public.fitout_vehicles;
CREATE TRIGGER trg_fitout_vehicles_updated_at BEFORE UPDATE ON public.fitout_vehicles
  FOR EACH ROW EXECUTE FUNCTION public.fitout_set_updated_at();

DROP TRIGGER IF EXISTS trg_fitout_vehicle_readiness_updated_at ON public.fitout_vehicle_readiness_items;
CREATE TRIGGER trg_fitout_vehicle_readiness_updated_at BEFORE UPDATE ON public.fitout_vehicle_readiness_items
  FOR EACH ROW EXECUTE FUNCTION public.fitout_set_updated_at();

DROP TRIGGER IF EXISTS trg_fitout_assets_updated_at ON public.fitout_assets;
CREATE TRIGGER trg_fitout_assets_updated_at BEFORE UPDATE ON public.fitout_assets
  FOR EACH ROW EXECUTE FUNCTION public.fitout_set_updated_at();

DROP TRIGGER IF EXISTS trg_fitout_loc_stock_updated_at ON public.fitout_location_stock;
CREATE TRIGGER trg_fitout_loc_stock_updated_at BEFORE UPDATE ON public.fitout_location_stock
  FOR EACH ROW EXECUTE FUNCTION public.fitout_set_updated_at();

DROP TRIGGER IF EXISTS trg_fitout_transfers_updated_at ON public.fitout_transfers;
CREATE TRIGGER trg_fitout_transfers_updated_at BEFORE UPDATE ON public.fitout_transfers
  FOR EACH ROW EXECUTE FUNCTION public.fitout_set_updated_at();

-- ============================================================================
-- Owner-Only RLS Policies (matching existing fitout_* security model)
-- ============================================================================

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'fitout_locations',
    'fitout_vehicles',
    'fitout_vehicle_readiness_items',
    'fitout_assets',
    'fitout_asset_maintenance',
    'fitout_asset_documents',
    'fitout_location_stock',
    'fitout_transfers',
    'fitout_transfer_items',
    'fitout_stock_adjustments',
    'fitout_stocktakes',
    'fitout_stocktake_lines'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon;', tbl);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated;', tbl);

    EXECUTE format('DROP POLICY IF EXISTS "fitout_owner_select" ON public.%I;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "fitout_owner_insert" ON public.%I;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "fitout_owner_update" ON public.%I;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "fitout_owner_delete" ON public.%I;', tbl);

    EXECUTE format('CREATE POLICY "fitout_owner_select" ON public.%I FOR SELECT TO authenticated USING ((SELECT auth.uid()) = ''aa77a18d-64b5-4a3e-9ac1-f1c1c8767cde''::uuid);', tbl);
    EXECUTE format('CREATE POLICY "fitout_owner_insert" ON public.%I FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = ''aa77a18d-64b5-4a3e-9ac1-f1c1c8767cde''::uuid);', tbl);
    EXECUTE format('CREATE POLICY "fitout_owner_update" ON public.%I FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = ''aa77a18d-64b5-4a3e-9ac1-f1c1c8767cde''::uuid) WITH CHECK ((SELECT auth.uid()) = ''aa77a18d-64b5-4a3e-9ac1-f1c1c8767cde''::uuid);', tbl);
    EXECUTE format('CREATE POLICY "fitout_owner_delete" ON public.%I FOR DELETE TO authenticated USING ((SELECT auth.uid()) = ''aa77a18d-64b5-4a3e-9ac1-f1c1c8767cde''::uuid);', tbl);
  END LOOP;
END $$;

-- Immutable audit trail: SELECT & INSERT only (no UPDATE/DELETE)
ALTER TABLE public.fitout_movement_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fitout_movement_history FROM anon;
GRANT SELECT, INSERT ON public.fitout_movement_history TO authenticated;
DROP POLICY IF EXISTS "fitout_owner_select" ON public.fitout_movement_history;
DROP POLICY IF EXISTS "fitout_owner_insert" ON public.fitout_movement_history;
CREATE POLICY "fitout_owner_select" ON public.fitout_movement_history FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = 'aa77a18d-64b5-4a3e-9ac1-f1c1c8767cde'::uuid);
CREATE POLICY "fitout_owner_insert" ON public.fitout_movement_history FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = 'aa77a18d-64b5-4a3e-9ac1-f1c1c8767cde'::uuid);

COMMIT;
