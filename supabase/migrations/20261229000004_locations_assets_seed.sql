BEGIN;

-- ============================================================================
-- Seed Initial Avorria Locations, Sprinter 001 Vehicle & Readiness Checklist
-- Idempotent — safe to run multiple times.
-- ============================================================================

DO $$
DECLARE
  v_wh_id uuid;
  v_van1_id uuid;
  v_vehicle1_id uuid;
  c01 uuid; c03 uuid; c04 uuid; c05 uuid; c06 uuid; c07 uuid; c11 uuid; c15 uuid;
BEGIN
  IF (SELECT count(*) FROM public.fitout_locations) = 0 THEN
    -- Primary Warehouse
    INSERT INTO public.fitout_locations (
      name, location_type, reference_code, description, status, responsible_person, qr_code
    ) VALUES (
      'Avorria Main Warehouse',
      'warehouse',
      'WH-001',
      'Central Avorria equipment store, bulk consumables, and staging warehouse.',
      'active',
      'Peter Currey',
      'LOC:WH-001'
    ) RETURNING id INTO v_wh_id;

    INSERT INTO public.fitout_locations (name, location_type, reference_code, parent_location_id, responsible_person, qr_code) VALUES
      ('Tool Storage', 'storage_unit', 'WH-001-TOOLS', v_wh_id, 'Peter Currey', 'LOC:WH-001-TOOLS'),
      ('Spare Parts', 'storage_unit', 'WH-001-PARTS', v_wh_id, 'Peter Currey', 'LOC:WH-001-PARTS'),
      ('Tyres and Wheels', 'storage_unit', 'WH-001-WHEELS', v_wh_id, 'Peter Currey', 'LOC:WH-001-WHEELS'),
      ('Consumables', 'storage_unit', 'WH-001-CONS', v_wh_id, 'Peter Currey', 'LOC:WH-001-CONS'),
      ('New Equipment', 'storage_unit', 'WH-001-NEW', v_wh_id, 'Peter Currey', 'LOC:WH-001-NEW'),
      ('Equipment Awaiting Inspection', 'storage_unit', 'WH-001-INSP', v_wh_id, 'Peter Currey', 'LOC:WH-001-INSP');

    -- Avorria Sprinter 001
    INSERT INTO public.fitout_locations (
      name, location_type, reference_code, description, status, responsible_person, qr_code
    ) VALUES (
      'Avorria Sprinter 001',
      'mobile_workshop',
      'VAN-001',
      'Primary Mercedes-Benz Sprinter L3H2 mobile bicycle workshop.',
      'active',
      'Peter Currey',
      'LOC:VAN-001'
    ) RETURNING id INTO v_van1_id;

    INSERT INTO public.fitout_locations (name, location_type, reference_code, parent_location_id, responsible_person, qr_code) VALUES
      ('Main Tool Wall', 'storage_unit', 'VAN-001-WALL', v_van1_id, 'Peter Currey', 'LOC:VAN-001-WALL'),
      ('Workbench Storage', 'storage_unit', 'VAN-001-BENCH', v_van1_id, 'Peter Currey', 'LOC:VAN-001-BENCH'),
      ('Wheel Building Equipment', 'storage_unit', 'VAN-001-WHEEL', v_van1_id, 'Peter Currey', 'LOC:VAN-001-WHEEL'),
      ('Suspension Equipment', 'storage_unit', 'VAN-001-SUSP', v_van1_id, 'Peter Currey', 'LOC:VAN-001-SUSP'),
      ('Consumables Cabinet', 'storage_unit', 'VAN-001-CONS', v_van1_id, 'Peter Currey', 'LOC:VAN-001-CONS'),
      ('Electrical Storage', 'storage_unit', 'VAN-001-ELEC', v_van1_id, 'Peter Currey', 'LOC:VAN-001-ELEC');

    -- Vehicle profile for Sprinter 001
    INSERT INTO public.fitout_vehicles (
      location_id, vehicle_name, vehicle_reference, vehicle_type, make_model, vehicle_status, assigned_engineer, notes
    ) VALUES (
      v_van1_id,
      'AVORRIA SPRINTER 001',
      'VAN-001',
      'Mobile Workshop L3H2',
      'Mercedes-Benz Sprinter L3H2',
      'fitout_in_progress',
      'Peter Currey',
      'Primary mobile workshop vehicle.'
    ) RETURNING id INTO v_vehicle1_id;

    SELECT id INTO c01 FROM public.fitout_categories WHERE code = '01';
    SELECT id INTO c03 FROM public.fitout_categories WHERE code = '03';
    SELECT id INTO c04 FROM public.fitout_categories WHERE code = '04';
    SELECT id INTO c05 FROM public.fitout_categories WHERE code = '05';
    SELECT id INTO c06 FROM public.fitout_categories WHERE code = '06';
    SELECT id INTO c07 FROM public.fitout_categories WHERE code = '07';
    SELECT id INTO c11 FROM public.fitout_categories WHERE code = '11';
    SELECT id INTO c15 FROM public.fitout_categories WHERE code = '15';

    INSERT INTO public.fitout_vehicle_readiness_items (vehicle_id, title, category_id, required_qty, is_essential, sort_order) VALUES
      (v_vehicle1_id, 'Main Repair Workstand', c01, 1, true, 1),
      (v_vehicle1_id, 'Precision Torque Wrench (2-14Nm & 10-60Nm)', c03, 2, true, 2),
      (v_vehicle1_id, 'Wheel Truing & Tension Equipment', c05, 1, true, 3),
      (v_vehicle1_id, 'Hydraulic Brake Bleed Equipment (Mineral & DOT)', c06, 2, true, 4),
      (v_vehicle1_id, 'Suspension Servicing Equipment', c07, 1, true, 5),
      (v_vehicle1_id, 'Essential Drivetrain & Hand Tools', c04, 1, true, 6),
      (v_vehicle1_id, 'Cleaning & Ultrasonic Equipment', c11, 1, true, 7),
      (v_vehicle1_id, 'First Aid, Fire Extinguisher & Safety Equipment', c15, 1, true, 8);
  END IF;
END $$;

COMMIT;
