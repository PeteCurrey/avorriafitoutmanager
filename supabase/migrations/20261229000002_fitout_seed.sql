BEGIN;

-- 1. Seed 16 Workshop Categories
INSERT INTO public.fitout_categories (code, name, description, sort_order) VALUES
  ('01', 'Repair Stands & Workholding', 'Professional repair stands, clamps, wheel holders, dummy hubs, and frame fixtures.', 1),
  ('02', 'Hex, Torx & General Hand Tools', 'Metric hex, Torx, P-handle tools, ratchets, sockets, spanners, pliers, and measuring tools.', 2),
  ('03', 'Torque Tools', 'Precision torque wrenches, adjustable torque drivers, bits, crowfoot adapters, and calibration.', 3),
  ('04', 'Drivetrain & Transmission', 'Chain tools, cassette/freewheel tools, bottom bracket tools, crank extractors, and alignment gauges.', 4),
  ('05', 'Wheel Building & Truing', 'Truing stands, dishing gauges, spoke tension meters, spoke wrenches, and hub service tools.', 5),
  ('06', 'Hydraulic Brakes', 'Mineral oil and DOT bleed kits, syringes, piston presses, rotor tools, and disc facing sets.', 6),
  ('07', 'Suspension & Fork Servicing', 'Shock pumps, vice blocks, seal drivers, suspension sockets, oil measurement, and damper tools.', 7),
  ('08', 'Headset, Frame & Bearing Servicing', 'Headset presses, cup removers, crown race tools, bearing pullers, routing kits, and frame prep.', 8),
  ('09', 'Tyres & Tubeless', 'Tyre levers, tubeless boosters, sealant injectors, valve core tools, plug kits, and pressure gauges.', 9),
  ('10', 'E-bike & Electronic Diagnostics', 'Shimano/Bosch/SRAM AXS diagnostics, multimeters, e-bike lockring tools, and battery-safe storage.', 10),
  ('11', 'Cleaning & Workshop Maintenance', 'Ultrasonic cleaners, parts washers, brushes, drivetrain cleaners, microfibre cloths, and degreasers.', 11),
  ('12', 'Consumables & Workshop Supplies', 'Greases, assembly compounds, threadlockers, lubes, oils, brake fluids, cables, pads, and PPE.', 12),
  ('13', 'Electrical & Van Utilities', 'Air compressor, hoses, power distribution, battery chargers, lighting, laptop, and internet.', 13),
  ('14', 'Workshop Storage & Fitout', 'Tool drawers, shadow boards, wall storage, parts organisers, workbench, wheel racks, and restraints.', 14),
  ('15', 'Health, Safety & Waste', 'First aid, fire extinguisher, eye/hearing protection, spill kits, waste fluid and chemical storage.', 15),
  ('16', 'Advanced Specialist Equipment', 'Precision measurement, advanced bearing tooling, specialist suspension, frame prep, and carbon tools.', 16)
ON CONFLICT (code) DO NOTHING;

-- 2. Seed 9 Sprinter Workshop Zones
INSERT INTO public.fitout_zones (code, name, description, installation_status, storage_notes, sort_order) VALUES
  ('Z1', 'Main Work Area', 'Primary workbench, repair stand mounting zone, and open floor service bay inside Sprinter L3H2.', 'not_started', 'Rear-to-mid kerbside/offside primary service corridor.', 1),
  ('Z2', 'Hand Tool Storage', 'Lockable tool drawers, P-handle racks, and shadow boards for daily hand and torque tools.', 'not_started', 'Upper drawer bank and shadow board above workbench.', 2),
  ('Z3', 'Drivetrain Station', 'Dedicated drawer and pegboard section for chain, cassette, crank, BB, and derailleur alignment tools.', 'not_started', 'Mid-bank drawer 2 and adjacent wall rail.', 3),
  ('Z4', 'Wheel Building Station', 'Bench-mounted truing stand, dishing gauge, tension meter, and spoke/nipple storage.', 'not_started', 'Forward bench section with removable truing stand mount.', 4),
  ('Z5', 'Hydraulic Servicing Station', 'Segregated mineral oil and DOT fluid bleed kits, syringes, hose cutters, and rotor tools.', 'not_started', 'Sealed chemical-resistant drawer with drip tray.', 5),
  ('Z6', 'Suspension Servicing Station', 'Vice, soft jaws, seal drivers, shock pumps, oil measuring cylinders, and damper tooling.', 'not_started', 'Bench vice zone with dedicated suspension tool tray.', 6),
  ('Z7', 'Parts & Consumables', 'Small parts organisers, Tilt bins, cables, housing, brake pads, sealants, and lubricants.', 'not_started', 'Modular Euro-bin racking and labelled parts cases.', 7),
  ('Z8', 'Electrical & Utilities', 'Inverter/battery bank, 240V/12V distribution, compressor, air reel, lighting, and diagnostic laptop.', 'not_started', 'Bulkhead electrical cabinet and under-bench compressor bay.', 8),
  ('Z9', 'Health & Safety', 'First aid kit, fire extinguisher, PPE, spill kit, waste fluid containers, and Li-ion fire-safe box.', 'not_started', 'Rear door immediate-access safety station and vented cabinet.', 9)
ON CONFLICT (code) DO NOTHING;

-- 3. Seed Fitout Checklist Tasks (idempotent)
DO $$
DECLARE
  z1 uuid; z2 uuid; z3 uuid; z4 uuid; z5 uuid; z6 uuid; z7 uuid; z8 uuid; z9 uuid;
BEGIN
  IF (SELECT count(*) FROM public.fitout_tasks) = 0 THEN
    SELECT id INTO z1 FROM public.fitout_zones WHERE code = 'Z1';
    SELECT id INTO z2 FROM public.fitout_zones WHERE code = 'Z2';
    SELECT id INTO z3 FROM public.fitout_zones WHERE code = 'Z3';
    SELECT id INTO z4 FROM public.fitout_zones WHERE code = 'Z4';
    SELECT id INTO z5 FROM public.fitout_zones WHERE code = 'Z5';
    SELECT id INTO z6 FROM public.fitout_zones WHERE code = 'Z6';
    SELECT id INTO z7 FROM public.fitout_zones WHERE code = 'Z7';
    SELECT id INTO z8 FROM public.fitout_zones WHERE code = 'Z8';
    SELECT id INTO z9 FROM public.fitout_zones WHERE code = 'Z9';

    INSERT INTO public.fitout_tasks (title, zone_id, priority, status, notes, sort_order) VALUES
      ('Confirm Sprinter L3H2 workbench dimensions and load rating', z1, 'essential', 'pending', 'Measure wheel arch clearances and rear door swing before fabrication.', 1),
      ('Confirm internal and external repair stand mounting positions', z1, 'essential', 'pending', 'Verify floor plate and rear-door/awning working envelope.', 2),
      ('Install heavy-duty lockable drawer systems', z2, 'essential', 'pending', 'Ensure positive-latch transit locks on every drawer.', 3),
      ('Install tool shadow boards with custom foam inserts', z2, 'important', 'pending', 'Cut high-contrast shadow foam for instant missing-tool check.', 4),
      ('Install wheel storage racks and transit restraints', z4, 'essential', 'pending', 'Accommodate 700c road, gravel, and 29er MTB wheels safely.', 5),
      ('Install 12V/240V electrical distribution and RCD protection', z8, 'essential', 'pending', 'Include shore power inlet, inverter, and circuit breakers.', 6),
      ('Install air compressor and retractable hose reel', z8, 'essential', 'pending', 'Use anti-vibration mounts and accessible drain valve.', 7),
      ('Install high-CRI overhead and task work lighting', z8, 'essential', 'pending', 'Minimum 4000K-5000K shadow-free illumination over bench.', 8),
      ('Install secure small parts organisers and Euro-bin racking', z7, 'essential', 'pending', 'Latching bins to prevent spill during transit.', 9),
      ('Install segregated hydraulic & chemical storage cabinet', z5, 'essential', 'pending', 'Separate mineral oil and DOT fluid zones with spill tray.', 10),
      ('Install sealed waste fluid and used-oil containers', z9, 'essential', 'pending', 'Labelled UN-approved containers with funnel dock.', 11),
      ('Install first aid kit, fire extinguisher, and PPE station', z9, 'essential', 'pending', 'Mount immediately inside rear doors for rapid access.', 12),
      ('Install Li-ion e-bike battery fire-safe storage box', z9, 'important', 'pending', 'Ventilated or fire-rated containment for customer batteries.', 13),
      ('Test all electrical systems under full workshop load', z8, 'essential', 'pending', 'Test compressor, ultrasonic cleaner, and chargers simultaneously.', 14),
      ('Test all transit restraints and drawer latches on road trial', z1, 'essential', 'pending', 'Zero rattle or movement under hard braking.', 15),
      ('Complete final workshop readiness and safety inspection', z1, 'essential', 'pending', 'Sign off all zones prior to first client deployment.', 16);
  END IF;
END $$;

-- 4. Seed 212 Inventory Records across all 16 Categories (idempotent)
DO $$
DECLARE
  c01 uuid; c02 uuid; c03 uuid; c04 uuid; c05 uuid; c06 uuid; c07 uuid; c08 uuid;
  c09 uuid; c10 uuid; c11 uuid; c12 uuid; c13 uuid; c14 uuid; c15 uuid; c16 uuid;
  z1 uuid; z2 uuid; z3 uuid; z4 uuid; z5 uuid; z6 uuid; z7 uuid; z8 uuid; z9 uuid;
BEGIN
  IF (SELECT count(*) FROM public.fitout_items) = 0 THEN
    SELECT id INTO c01 FROM public.fitout_categories WHERE code = '01';
    SELECT id INTO c02 FROM public.fitout_categories WHERE code = '02';
    SELECT id INTO c03 FROM public.fitout_categories WHERE code = '03';
    SELECT id INTO c04 FROM public.fitout_categories WHERE code = '04';
    SELECT id INTO c05 FROM public.fitout_categories WHERE code = '05';
    SELECT id INTO c06 FROM public.fitout_categories WHERE code = '06';
    SELECT id INTO c07 FROM public.fitout_categories WHERE code = '07';
    SELECT id INTO c08 FROM public.fitout_categories WHERE code = '08';
    SELECT id INTO c09 FROM public.fitout_categories WHERE code = '09';
    SELECT id INTO c10 FROM public.fitout_categories WHERE code = '10';
    SELECT id INTO c11 FROM public.fitout_categories WHERE code = '11';
    SELECT id INTO c12 FROM public.fitout_categories WHERE code = '12';
    SELECT id INTO c13 FROM public.fitout_categories WHERE code = '13';
    SELECT id INTO c14 FROM public.fitout_categories WHERE code = '14';
    SELECT id INTO c15 FROM public.fitout_categories WHERE code = '15';
    SELECT id INTO c16 FROM public.fitout_categories WHERE code = '16';

    SELECT id INTO z1 FROM public.fitout_zones WHERE code = 'Z1';
    SELECT id INTO z2 FROM public.fitout_zones WHERE code = 'Z2';
    SELECT id INTO z3 FROM public.fitout_zones WHERE code = 'Z3';
    SELECT id INTO z4 FROM public.fitout_zones WHERE code = 'Z4';
    SELECT id INTO z5 FROM public.fitout_zones WHERE code = 'Z5';
    SELECT id INTO z6 FROM public.fitout_zones WHERE code = 'Z6';
    SELECT id INTO z7 FROM public.fitout_zones WHERE code = 'Z7';
    SELECT id INTO z8 FROM public.fitout_zones WHERE code = 'Z8';
    SELECT id INTO z9 FROM public.fitout_zones WHERE code = 'Z9';

    INSERT INTO public.fitout_items (
      name, description, category_id, subcategory, manufacturer, model_sku,
      required_qty, priority, estimated_unit_price, zone_id, storage_location,
      is_consumable, is_specialist, notes
    ) VALUES
    -- 01. Repair Stands & Workholding (10 items)
    ('Deluxe Single Arm Repair Stand', 'Heavy-duty shop repair stand for floor plate or van mounting.', c01, 'Repair Stands', 'Park Tool', 'PRS-3.3-2', 1, 'essential', 420.00, z1, 'Main floor mount', false, false, NULL),
    ('Bench Mount Repair Stand', 'Compact bench-mounted repair stand for internal van workbench.', c01, 'Repair Stands', 'Park Tool', 'PRS-4.2-2', 1, 'important', 295.00, z1, 'Workbench edge mount', false, false, NULL),
    ('Team Issue Portable Repair Stand', 'Lightweight portable stand for trackside or driveway work.', c01, 'Repair Stands', 'Park Tool', 'PRS-25', 1, 'important', 340.00, z1, 'Rear door stowage', false, false, NULL),
    ('Micro-Adjust Repair Stand Clamp', 'Replacement/spare professional micro-adjust clamp.', c01, 'Clamps & Adaptors', 'Park Tool', '100-3D', 1, 'advanced', 145.00, z1, 'Stand mount', false, false, NULL),
    ('Dummy Hub / Chain Keeper', 'Rear dropout dummy hub for chain tensioning during wheel removal.', c01, 'Dummy Hubs', 'Park Tool', 'DH-1', 2, 'essential', 22.00, z1, 'Bench pegboard', false, false, NULL),
    ('Handlebar Holder', 'Secures handlebars and front wheel while bike is in repair stand.', c01, 'Frame Holding', 'Park Tool', 'HBH-3', 1, 'essential', 45.00, z1, 'Stand post', false, false, NULL),
    ('Work Tray for Repair Stand', 'Attachable parts and tool tray for PRS-3.3 stand.', c01, 'Stand Accessories', 'Park Tool', '106', 1, 'important', 48.00, z1, 'Stand post', false, false, NULL),
    ('Wheel Holder / Axle Vice', 'Bench-mounted wheel holder for cassette and hub work.', c01, 'Wheel Holders', 'Park Tool', 'WH-1', 1, 'essential', 85.00, z4, 'Wheel bench', false, false, NULL),
    ('Axle & Spindle Vice Inserts', 'Soft aluminium jaw inserts for clamping hubs and axles safely.', c01, 'Component Fixtures', 'Park Tool', 'AV-5', 1, 'essential', 38.00, z6, 'Bench vice', false, false, NULL),
    ('Thru-Axle Frame Fork Dummy Adapter', '12mm/15mm thru-axle dummy adapter for modern disc frames.', c01, 'Dummy Hubs', 'Generic Specification', NULL, 1, 'essential', 28.00, z1, 'Bench pegboard', false, false, NULL),

    -- 02. Hex, Torx & General Hand Tools (22 items)
    ('PK-5 Professional Tool Kit (Reference Starter Kit)', '88-piece master mechanic tool kit reference. Track individually or acquire as base kit.', c02, 'Reference Kits', 'Park Tool', 'PK-5', 1, 'important', 1650.00, z2, 'Drawer bank 1-3', false, false, 'Reference starter kit — do not double-count owned individual tools.'),
    ('L-Shaped Hex Wrench Set (1.5-10mm)', 'Professional metric ball-end hex wrench set with holder.', c02, 'Hex Keys', 'Park Tool', 'HXS-1.2', 1, 'essential', 42.00, z2, 'Shadow board', false, false, NULL),
    ('P-Handle Hex Wrench Set (2-10mm)', 'Ergonomic P-handle metric hex set with wall rack.', c02, 'P-Handle Tools', 'Park Tool', 'PH-1.2', 1, 'essential', 95.00, z2, 'Shadow board', false, false, NULL),
    ('Fold-Up Hex Wrench Set', 'Compact fold-up metric hex keys for portable use.', c02, 'Hex Keys', 'Park Tool', 'AWS-10', 1, 'important', 16.00, z2, 'Portable pouch', false, false, NULL),
    ('Torx Compatible Wrench Set (T6-T40)', 'L-shaped Torx-compatible star wrench set.', c02, 'Torx Keys', 'Park Tool', 'TWS-1', 1, 'essential', 44.00, z2, 'Drawer 1', false, false, NULL),
    ('P-Handle Torx Compatible Set', 'Ergonomic P-handle Torx set (T6-T40) with holder.', c02, 'P-Handle Tools', 'Park Tool', 'PH-T1.2', 1, 'important', 98.00, z2, 'Shadow board', false, false, NULL),
    ('3/8" Drive Ratchet', 'Fine-tooth reversible 3/8-inch drive ratchet.', c02, 'Ratchets', 'Park Tool', 'SWR-8', 1, 'essential', 48.00, z2, 'Drawer 1', false, false, NULL),
    ('1/4" Drive Micro Ratchet', 'Compact 1/4-inch drive ratchet for tight frame clearances.', c02, 'Ratchets', 'Generic Specification', NULL, 1, 'essential', 32.00, z2, 'Drawer 1', false, false, NULL),
    ('Socket and Bit Set (3/8" Drive)', 'Comprehensive hex, Torx, and socket set for bicycle components.', c02, 'Socket Sets', 'Park Tool', 'SBS-3.2', 1, 'essential', 125.00, z2, 'Drawer 1', false, false, NULL),
    ('Metric Combination Wrench Set (6-17mm)', 'Workshop metric combination spanner set.', c02, 'Spanners', 'Park Tool', 'MW-SET.2', 1, 'essential', 110.00, z2, 'Drawer 1', false, false, NULL),
    ('Adjustable Spanner (12-inch)', 'Heavy-duty adjustable wrench for large fittings.', c02, 'Adjustable Spanners', 'Park Tool', 'PAW-12', 1, 'essential', 36.00, z2, 'Drawer 1', false, false, NULL),
    ('Adjustable Spanner (6-inch)', 'Compact adjustable wrench for tight spaces.', c02, 'Adjustable Spanners', 'Park Tool', 'PAW-6', 1, 'important', 22.00, z2, 'Drawer 1', false, false, NULL),
    ('Shop Screwdriver Set', 'Phillips and flat-blade workshop screwdrivers.', c02, 'Screwdrivers', 'Park Tool', 'SD-SET', 1, 'essential', 46.00, z2, 'Shadow board', false, false, NULL),
    ('Needle Nose Pliers', 'Precision long-nose pliers for cable and small parts handling.', c02, 'Pliers', 'Park Tool', 'NP-6', 1, 'essential', 24.00, z2, 'Drawer 1', false, false, NULL),
    ('Diagonal Wire Cutters', 'Side-cutting pliers for zip ties and cotter pins.', c02, 'Pliers', 'Park Tool', 'SP-7', 1, 'essential', 24.00, z2, 'Drawer 1', false, false, NULL),
    ('Slip Joint Pliers', 'General-purpose slip-joint workshop pliers.', c02, 'Pliers', 'Park Tool', 'LP-7', 1, 'important', 24.00, z2, 'Drawer 1', false, false, NULL),
    ('External & Internal Circlip Pliers Set', 'Convertible precision snap-ring pliers with angled tips.', c02, 'Circlip Pliers', 'Generic Specification', NULL, 1, 'essential', 48.00, z2, 'Drawer 1', false, false, NULL),
    ('Utility Pick & Seal Hook Set', 'Multi-angle O-ring and seal pick set.', c02, 'Picks', 'Park Tool', 'UP-SET', 1, 'essential', 24.00, z2, 'Drawer 1', false, false, NULL),
    ('Shop Hammer (Dual-Head)', 'Steel and replaceable nylon-faced workshop hammer.', c02, 'Hammers & Mallets', 'Park Tool', 'HMR-8', 1, 'essential', 42.00, z2, 'Drawer 2', false, false, NULL),
    ('Dead-Blow Rubber Mallet', 'Non-marring dead-blow mallet for crank and press work.', c02, 'Hammers & Mallets', 'Generic Specification', NULL, 1, 'essential', 26.00, z2, 'Drawer 2', false, false, NULL),
    ('Retractable Utility Knife & Blades', 'Heavy-duty utility knife for packaging and workshop prep.', c02, 'Knives', 'Generic Specification', NULL, 1, 'essential', 14.00, z2, 'Drawer 1', false, false, NULL),
    ('Digital Vernier Caliper (150mm)', '0.01mm resolution digital caliper for seatposts, axles, and bearings.', c02, 'Measuring', 'Park Tool', 'DC-1', 1, 'essential', 55.00, z2, 'Drawer 1 case', false, false, NULL),

    -- 03. Torque Tools (8 items)
    ('Ratcheting Click-Type Torque Wrench (2-14Nm)', '3/8" drive precision torque wrench for cockpit, stem, and carbon parts.', c03, 'Torque Wrenches', 'Park Tool', 'TW-5.2', 1, 'essential', 125.00, z2, 'Torque foam tray', false, false, NULL),
    ('Ratcheting Click-Type Torque Wrench (10-60Nm)', '3/8" drive high-range torque wrench for BBs, cassettes, and pedals.', c03, 'Torque Wrenches', 'Park Tool', 'TW-6.2', 1, 'essential', 140.00, z2, 'Torque foam tray', false, false, NULL),
    ('Adjustable Torque Driver (4-6Nm)', 'T-handle presettable torque limiter for rapid cockpit assembly.', c03, 'Torque Drivers', 'Park Tool', 'ATD-1.2', 1, 'essential', 75.00, z2, 'Torque foam tray', false, false, NULL),
    ('Beam-Type Torque Wrench (0-14Nm)', 'Backup/verification beam torque wrench that never loses calibration.', c03, 'Torque Wrenches', 'Park Tool', 'TW-1.2', 1, 'important', 52.00, z2, 'Torque foam tray', false, false, NULL),
    ('Torque Bit Extension & Adapter Set', 'Long-reach 3/8" hex/Torx bits for deep-recessed frame bolts.', c03, 'Torque Bits', 'Generic Specification', NULL, 1, 'essential', 35.00, z2, 'Torque foam tray', false, false, NULL),
    ('Crowfoot Flare Nut Adapter Set (8-19mm)', '3/8" drive crowfoot wrenches for hydraulic compression nuts at torque.', c03, 'Crowfoot Adapters', 'Generic Specification', NULL, 1, 'important', 55.00, z5, 'Hydraulic drawer', false, false, NULL),
    ('Digital Torque Adapter (3/8" Drive)', 'Inline digital torque tester for quick calibration spot-checks.', c03, 'Calibration', 'Generic Specification', NULL, 1, 'advanced', 68.00, z2, 'Torque foam tray', false, true, NULL),
    ('Annual Torque Calibration Service Allocation', 'Annual UKAS/traceable calibration log for TW-5.2 and TW-6.2.', c03, 'Calibration', 'Generic Specification', NULL, 1, 'important', 90.00, z2, 'Compliance log', false, false, 'Schedule annual recalibration.'),

    -- 04. Drivetrain & Transmission (20 items)
    ('Master Chain Tool (5-12 Speed)', 'Shop-grade chain breaker compatible with 5-13 speed and Campagnolo.', c04, 'Chain Tools', 'Park Tool', 'CT-4.3', 1, 'essential', 88.00, z3, 'Drivetrain drawer', false, false, NULL),
    ('Shop Chain Tool (Backup / Portable)', 'Compact screw-type shop chain tool.', c04, 'Chain Tools', 'Park Tool', 'CT-3.3', 1, 'important', 42.00, z3, 'Drivetrain drawer', false, false, NULL),
    ('Master Link Pliers', 'Dual-action pliers for installing and removing chain quick links.', c04, 'Master Link Pliers', 'Park Tool', 'MLP-1.2', 1, 'essential', 22.00, z3, 'Drivetrain drawer', false, false, NULL),
    ('Precision Chain Wear Indicator', 'Drop-in chain wear gauge for 0.5% and 0.75% wear (5-12 speed).', c04, 'Chain Wear', 'Park Tool', 'CC-4.2', 2, 'essential', 18.00, z3, 'Drivetrain drawer', false, false, NULL),
    ('Cassette Pliers', 'One-handed cassette holding pliers for 9-52T cassettes.', c04, 'Chain Whips', 'Park Tool', 'CP-1.2', 1, 'essential', 46.00, z3, 'Drivetrain drawer', false, false, NULL),
    ('Shop Chain Whip (5-12 Speed)', 'Traditional chain whip for cassette and fixed cog work.', c04, 'Chain Whips', 'Park Tool', 'SR-12.2', 1, 'important', 44.00, z3, 'Drivetrain drawer', false, false, NULL),
    ('Cassette Lockring Tool (Shimano/SRAM)', '12-spline lockring tool with 5mm guide pin.', c04, 'Cassette Tools', 'Park Tool', 'FR-5.2G', 1, 'essential', 14.00, z3, 'Drivetrain drawer', false, false, NULL),
    ('Cassette Lockring Tool (12mm Thru-Axle)', 'Lockring tool with 12mm guide pin for thru-axle hubs.', c04, 'Cassette Tools', 'Park Tool', 'FR-5.2GT', 1, 'essential', 16.00, z3, 'Drivetrain drawer', false, false, NULL),
    ('Campagnolo Cassette & Rotor Lockring Tool', '12-spline Campagnolo cassette and AFS rotor lockring tool.', c04, 'Cassette Tools', 'Park Tool', 'FR-11', 1, 'important', 16.00, z3, 'Drivetrain drawer', false, false, NULL),
    ('Freewheel Remover (12-Spline)', 'Standard 12-spline freewheel remover.', c04, 'Freewheel Tools', 'Park Tool', 'FR-1.3', 1, 'important', 12.00, z3, 'Drivetrain drawer', false, false, NULL),
    ('Compact Crank Puller', 'Universal crank extractor for square taper, ISIS, and Octalink.', c04, 'Crank Tools', 'Park Tool', 'CWP-7', 1, 'essential', 22.00, z3, 'Drivetrain drawer', false, false, NULL),
    ('Hollowtech II Crank Cap Tool', 'Preload cap tool for Shimano Hollowtech II crankarms.', c04, 'Crank Tools', 'Park Tool', 'BBT-10.2', 1, 'essential', 18.00, z3, 'Drivetrain drawer', false, false, NULL),
    ('Bottom Bracket Tool (16-Notch 44mm)', 'Aluminium CNC cup tool for Shimano Hollowtech II / SRAM GXP.', c04, 'Bottom Bracket Tools', 'Park Tool', 'BBT-69.4', 1, 'essential', 38.00, z3, 'Drivetrain drawer', false, false, NULL),
    ('Bottom Bracket Tool (12-Notch 46mm)', 'CNC cup tool for SRAM DUB, Race Face Cinch, Rotor.', c04, 'Bottom Bracket Tools', 'Park Tool', 'BBT-79.3', 1, 'essential', 38.00, z3, 'Drivetrain drawer', false, false, NULL),
    ('Bottom Bracket Tool (16-Notch 39mm / 41mm)', 'CNC cup tools for Shimano Dura-Ace / Ultegra BBR60 & BB9000.', c04, 'Bottom Bracket Tools', 'Park Tool', 'BBT-59.3', 1, 'essential', 38.00, z3, 'Drivetrain drawer', false, false, NULL),
    ('20-Spline Cartridge Bottom Bracket Tool', '3/8" drive 20-spline tool for Shimano/ISIS cartridge BBs.', c04, 'Bottom Bracket Tools', 'Park Tool', 'BBT-32', 1, 'important', 22.00, z3, 'Drivetrain drawer', false, false, NULL),
    ('Chainring Nut Wrench', 'Slotted chainring bolt back-holder tool.', c04, 'Chainring Tools', 'Park Tool', 'CNW-2', 1, 'essential', 12.00, z3, 'Drivetrain drawer', false, false, NULL),
    ('Derailleur Hanger Alignment Gauge (Precision)', 'Shop-grade derailleur hanger alignment gauge with swivel handle.', c04, 'Derailleur Tools', 'Park Tool', 'DAG-3', 1, 'essential', 125.00, z3, 'Drivetrain wall rail', false, false, NULL),
    ('Derailleur Hanger Alignment Gauge (Standard)', 'Standard DAG-2.2 alignment gauge (backup / second bike).', c04, 'Derailleur Tools', 'Park Tool', 'DAG-2.2', 1, 'advanced', 95.00, z3, 'Drivetrain wall rail', false, false, NULL),
    ('Shimano Di2 E-Tube Wire Tool', 'Dedicated plug insertion/removal tool for Di2 EW-SD50/SD300.', c04, 'Electronic Shifting', 'Park Tool', 'EW-1', 1, 'essential', 18.00, z3, 'Electronic pouch', false, false, NULL),

    -- 05. Wheel Building & Truing (14 items)
    ('Professional Wheel Truing Stand', 'Shop-grade wheel truing stand accommodating up to 29"+boost hubs.', c05, 'Truing Stands', 'Park Tool', 'TS-2.3', 1, 'essential', 385.00, z4, 'Wheel bench', false, true, NULL),
    ('Tilting Truing Stand Base', 'Heavy-duty tilting base for TS-2.3 truing stand.', c05, 'Truing Stands', 'Park Tool', 'TSB-2.2', 1, 'important', 72.00, z4, 'Wheel bench', false, false, NULL),
    ('Thru-Axle Adapter Set for Truing Stand', '12mm, 15mm, and 20mm thru-axle adapters for TS-2.3.', c05, 'Truing Stands', 'Park Tool', 'TS-2TA.3', 1, 'essential', 48.00, z4, 'Wheel bench', false, false, NULL),
    ('Wheel Alignment / Dishing Gauge', 'Precision wheel dishing gauge for 24"-29" and 700c wheels.', c05, 'Dishing Gauges', 'Park Tool', 'WAG-4', 1, 'essential', 78.00, z4, 'Wheel wall rack', false, false, NULL),
    ('Spoke Tension Meter', 'Calibrated spoke tension meter with conversion chart.', c05, 'Tension Meters', 'Park Tool', 'TM-1', 1, 'essential', 92.00, z4, 'Wheel drawer', false, false, NULL),
    ('Spoke Wrench — Black (3.23mm)', '4-sided precision spoke wrench for DT Swiss / Sapim nipples.', c05, 'Spoke Wrenches', 'Park Tool', 'SW-0', 1, 'essential', 12.00, z4, 'Wheel drawer', false, false, NULL),
    ('Spoke Wrench — Green (3.30mm)', '4-sided precision spoke wrench for 0.130" nipples.', c05, 'Spoke Wrenches', 'Park Tool', 'SW-1', 1, 'essential', 12.00, z4, 'Wheel drawer', false, false, NULL),
    ('Spoke Wrench — Red (3.45mm)', '4-sided precision spoke wrench for 0.136" nipples.', c05, 'Spoke Wrenches', 'Park Tool', 'SW-2', 1, 'essential', 12.00, z4, 'Wheel drawer', false, false, NULL),
    ('Spoke Wrench — Blue (3.96mm)', 'Precision spoke wrench for oversize nipples.', c05, 'Spoke Wrenches', 'Park Tool', 'SW-3', 1, 'important', 12.00, z4, 'Wheel drawer', false, false, NULL),
    ('Bladed Spoke Holder', 'Multi-slot aero/bladed spoke anti-windup holder.', c05, 'Bladed Spoke Tools', 'Park Tool', 'BSH-4', 1, 'essential', 18.00, z4, 'Wheel drawer', false, false, NULL),
    ('Spoke Nipple Driver', 'Fast-spin nipple driver for deep-section rims and wheel builds.', c05, 'Nipple Drivers', 'Park Tool', 'ND-1', 1, 'important', 28.00, z4, 'Wheel drawer', false, false, NULL),
    ('Internal Nipple Driver (3.2mm / 5.5mm Hex)', 'Long-reach internal nipple wrench for aero carbon rims.', c05, 'Wheel Accessories', 'Generic Specification', NULL, 1, 'important', 24.00, z4, 'Wheel drawer', false, false, NULL),
    ('Cone Wrench Set (13-18mm)', 'Thin-profile shop cone wrenches for cup-and-cone hubs.', c05, 'Hub Service', 'Park Tool', 'SCW-SET.3', 1, 'essential', 85.00, z4, 'Wheel drawer', false, false, NULL),
    ('Spoke & Bearing Ruler', 'Stainless steel spoke length, bearing, and cotter gauge.', c05, 'Wheel Measurement', 'Park Tool', 'SBC-1', 1, 'important', 16.00, z4, 'Wheel drawer', false, false, NULL),

    -- 06. Hydraulic Brakes (13 items)
    ('Mineral Oil Hydraulic Brake Bleed Kit', 'Complete shop-grade mineral oil bleed kit (Shimano, Magura, Tektro).', c06, 'Bleed Kits', 'Park Tool', 'BKM-1', 1, 'essential', 125.00, z5, 'Mineral oil bin', false, false, 'Keep strictly segregated from DOT fluid tools.'),
    ('DOT Fluid Hydraulic Brake Bleed Kit', 'Complete shop-grade DOT bleed kit (SRAM, Avid, Hope, Hayes).', c06, 'Bleed Kits', 'Park Tool', 'BKD-1', 1, 'essential', 125.00, z5, 'DOT fluid bin', false, false, 'Keep strictly segregated from mineral oil tools.'),
    ('Shimano Bleed Funnel & Stopper Set', 'Dedicated Shimano road and MTB bleed funnel with adapter.', c06, 'Bleed Accessories', 'Generic Specification', NULL, 2, 'essential', 15.00, z5, 'Mineral oil bin', false, false, NULL),
    ('SRAM Bleeding Edge Adapter & Syringe', 'Dedicated SRAM Bleeding Edge fitting for Guide/Code/Level/AXS.', c06, 'Bleed Accessories', 'Generic Specification', NULL, 1, 'essential', 28.00, z5, 'DOT fluid bin', false, false, NULL),
    ('Universal Caliper Bleed Blocks (2-Piston & 4-Piston)', 'Assorted bleed blocks to protect ceramic pistons during bleeding.', c06, 'Bleed Blocks', 'Generic Specification', NULL, 4, 'essential', 6.00, z5, 'Hydraulic drawer', false, false, NULL),
    ('Hydraulic Brake Piston Press', 'Wedge-shaped piston spreader for resetting hydraulic calipers.', c06, 'Piston Press', 'Park Tool', 'PP-1.2', 1, 'essential', 24.00, z5, 'Hydraulic drawer', false, false, NULL),
    ('Rotor Truing Fork', 'Precision dual-slot disc brake rotor truing tool.', c06, 'Rotor Tools', 'Park Tool', 'DT-2', 1, 'essential', 22.00, z5, 'Hydraulic drawer', false, false, NULL),
    ('Disc Rotor Alignment Gauge / Straightener', 'Heavy-duty adjustable rotor truing wrench.', c06, 'Rotor Tools', 'Generic Specification', NULL, 1, 'important', 26.00, z5, 'Hydraulic drawer', false, false, NULL),
    ('Hydraulic Hose Cutter', 'Clean perpendicular guillotine cutter for hydraulic brake hose.', c06, 'Hose Cutters', 'Park Tool', 'HBT-1', 1, 'essential', 58.00, z5, 'Hydraulic drawer', false, false, NULL),
    ('Barb & Olive Press Tool', 'Dedicated press for inserting hose barbs without damaging hose.', c06, 'Barb Installation', 'Generic Specification', NULL, 1, 'essential', 34.00, z5, 'Hydraulic drawer', false, false, NULL),
    ('Disc Brake Mount Facing Set', 'Precision IS/Post/Flat Mount disc brake facing tool set.', c06, 'Mount Facing', 'Park Tool', 'DT-5.2', 1, 'advanced', 540.00, z5, 'Specialist case', false, true, NULL),
    ('Segregated Bleed Syringe Spare Pack (Mineral & DOT)', 'Color-coded spare syringes and silicone hoses.', c06, 'Syringes', 'Generic Specification', NULL, 2, 'essential', 18.00, z5, 'Hydraulic drawer', false, false, NULL),
    ('Dedicated Sealed Mineral / DOT Storage Cases', 'Twin latched chemical-resistant cases preventing cross-contamination.', c06, 'Hydraulic Storage', 'Generic Specification', NULL, 2, 'essential', 28.00, z5, 'Hydraulic station', false, false, NULL),

    -- 07. Suspension & Fork Servicing (15 items)
    ('High-Pressure Digital Shock Pump (300 PSI)', 'Accurate digital shock pump with zero-loss bleed valve.', c07, 'Shock Pumps', 'Generic Specification', NULL, 1, 'essential', 55.00, z6, 'Suspension drawer', false, false, NULL),
    ('Analogue Backup Shock Pump (300 PSI)', 'Reliable analogue shock pump for backup verification.', c07, 'Shock Pumps', 'Generic Specification', NULL, 1, 'important', 38.00, z6, 'Suspension drawer', false, false, NULL),
    ('Suspension Shaft & Stanchion Vice Blocks', 'Multi-diameter CNC aluminium soft vice blocks for shock shafts.', c07, 'Vice Blocks', 'Generic Specification', NULL, 1, 'essential', 42.00, z6, 'Bench vice', false, false, NULL),
    ('Fork Dust Seal Driver Set (30/32/34/35/36/38/40mm)', 'Complete set of non-marring fork wiper seal drivers.', c07, 'Seal Drivers', 'Generic Specification', NULL, 1, 'essential', 85.00, z6, 'Suspension tray', false, true, NULL),
    ('Chamferless Suspension Top Cap Socket Set (24-32mm)', '6-point flat-face sockets for Fox and RockShox alloy top caps.', c07, 'Suspension Sockets', 'Generic Specification', NULL, 1, 'essential', 65.00, z6, 'Suspension tray', false, false, NULL),
    ('Fox / RockShox Damper Cartridge Spanners', 'Thin-wall pin and flat spanners for damper servicing.', c07, 'Suspension Spanners', 'Generic Specification', NULL, 1, 'important', 48.00, z6, 'Suspension tray', false, true, NULL),
    ('Graduated Oil Measuring Syringes & Beakers (10-250ml)', 'Chemical-resistant syringes and graduated cylinders for fork bath oil.', c07, 'Oil Measurement', 'Generic Specification', NULL, 1, 'essential', 28.00, z6, 'Suspension tray', false, false, NULL),
    ('Precision Digital Bench Scale (0.1g)', 'Digital scale for measuring exact oil weights and component weights.', c07, 'Digital Scales', 'Generic Specification', NULL, 1, 'important', 32.00, z6, 'Suspension drawer', false, false, NULL),
    ('Silicone Suspension Service Mat', 'Raised-edge magnetic oil-resistant bench mat.', c07, 'Service Mats', 'Generic Specification', NULL, 1, 'essential', 28.00, z6, 'Workbench', false, false, NULL),
    ('Oil Drain & Collection Pan (5L)', 'Shallow low-profile oil drain pan for lower-leg servicing.', c07, 'Oil Collection', 'Generic Specification', NULL, 1, 'essential', 18.00, z6, 'Under bench', false, false, NULL),
    ('Deep-Reach Internal Circlip Pliers (90-deg & Straight)', 'Long-reach snap-ring pliers for fork air-spring assemblies.', c07, 'Circlip Pliers', 'Generic Specification', NULL, 1, 'essential', 36.00, z6, 'Suspension tray', false, false, NULL),
    ('Plastic Non-Marring Seal Pick Set', 'Delrin/nylon picks to remove quad-rings and o-rings without scratching.', c07, 'Pick Sets', 'Generic Specification', NULL, 1, 'essential', 16.00, z6, 'Suspension tray', false, false, NULL),
    ('IFP Depth Gauge & Nitrogen/Air Adapter', 'Rear shock IFP depth setting gauge and IFP needle adapter.', c07, 'Damper Tools', 'Generic Specification', NULL, 1, 'advanced', 75.00, z6, 'Specialist case', false, true, NULL),
    ('Rear Shock Eyelet Bushing Press Tool', 'DU bushing and mounting hardware press/extractor.', c07, 'Bushing Tools', 'Generic Specification', NULL, 1, 'important', 42.00, z6, 'Suspension tray', false, false, NULL),
    ('Strap Wrench for Shock Air Cans', 'Non-marring rubber strap wrench for rear shock air sleeves.', c07, 'Suspension Spanners', 'Generic Specification', NULL, 1, 'essential', 18.00, z6, 'Suspension tray', false, false, NULL),

    -- 08. Headset, Frame & Bearing Servicing (16 items)
    ('Headset & Bearing Cup Press', 'Heavy-duty shop press for 1", 1-1/8", 1-1/4", and 1.5" headsets.', c08, 'Headset Presses', 'Park Tool', 'HHP-2', 1, 'essential', 175.00, z1, 'Frame prep drawer', false, true, NULL),
    ('Headset Cup Remover (1" & 1-1/8")', 'Flared steel cup remover.', c08, 'Cup Removers', 'Park Tool', 'RT-1', 1, 'essential', 32.00, z1, 'Frame prep drawer', false, false, NULL),
    ('Oversized Headset Cup Remover (1-1/4" & 1.5")', 'Flared steel cup remover for tapered/oversize headtubes.', c08, 'Cup Removers', 'Park Tool', 'RT-2', 1, 'essential', 36.00, z1, 'Frame prep drawer', false, false, NULL),
    ('Adjustable Crown Race Puller', 'Universal fork crown race extractor without marring fork crown.', c08, 'Crown Race Tools', 'Park Tool', 'CRP-2', 1, 'important', 195.00, z1, 'Frame prep drawer', false, true, NULL),
    ('Crown Race Setting System', 'Slide-hammer crown race setter with 1" and 1-1/8" inserts.', c08, 'Crown Race Tools', 'Park Tool', 'CRS-1', 1, 'essential', 72.00, z1, 'Frame prep drawer', false, false, NULL),
    ('1.5" Crown Race Setter Adapter', 'Extension and 1.5" tapered crown race setting insert.', c08, 'Crown Race Tools', 'Park Tool', 'CRS-15.2', 1, 'essential', 48.00, z1, 'Frame prep drawer', false, false, NULL),
    ('Hub Bearing Press Set', 'Precision drift and press kit for cartridge hub bearings.', c08, 'Bearing Presses', 'Park Tool', 'HBP-1', 1, 'essential', 195.00, z4, 'Wheel drawer', false, true, NULL),
    ('Press-Fit Bottom Bracket Bearing Press & Extractor', 'Complete BB86/BB92/BB30/PF30/T47 press and drift kit.', c08, 'BB Bearing Tools', 'Generic Specification', NULL, 1, 'essential', 145.00, z3, 'Frame prep drawer', false, true, NULL),
    ('Blind Bearing Puller Slide-Hammer Kit (8-32mm)', 'Expanding collet blind bearing extractor set for hubs and pivots.', c08, 'Bearing Pullers', 'Generic Specification', NULL, 1, 'essential', 135.00, z6, 'Frame prep drawer', false, true, NULL),
    ('Suspension Pivot Bearing Press Kit', 'Small-diameter drifts for full-suspension frame linkage bearings.', c08, 'Suspension Bearings', 'Generic Specification', NULL, 1, 'important', 110.00, z6, 'Suspension tray', false, true, NULL),
    ('Internal Cable Routing Kit', 'Magnetic internal cable, Di2 wire, and hydraulic hose routing kit.', c08, 'Cable Routing', 'Park Tool', 'IR-1.3', 1, 'essential', 72.00, z3, 'Drivetrain drawer', false, false, NULL),
    ('Oversized Saw Guide (Carbon & Alloy)', 'Wide-slot steerer and seatmast cutting guide.', c08, 'Cutting Guides', 'Park Tool', 'SG-7.2', 1, 'essential', 58.00, z1, 'Bench vice', false, false, NULL),
    ('Carbon-Specific Hacksaw Blade & Frame', '300mm hacksaw with tungsten-carbide grit/32TPI carbon blades.', c08, 'Cutting Blades', 'Park Tool', 'SAW-1', 1, 'essential', 42.00, z1, 'Wall rack', false, false, NULL),
    ('Star Nut Setter (1" & 1-1/8")', 'Threadless steerer star-fangled nut setter.', c08, 'Star Nut Setters', 'Park Tool', 'TNS-1', 1, 'essential', 24.00, z1, 'Frame prep drawer', false, false, NULL),
    ('Cable and Housing Cutter', 'Cold-forged cable and outer housing cutter with crimper.', c08, 'Cable Cutters', 'Park Tool', 'CN-10', 1, 'essential', 38.00, z3, 'Drivetrain drawer', false, false, NULL),
    ('Bottom Bracket Tap & Face Set', 'BSA/Italian BB shell thread chasing and facing kit.', c08, 'Thread & Facing', 'Generic Specification', NULL, 1, 'advanced', 480.00, z1, 'Specialist case', false, true, NULL),

    -- 09. Tyres & Tubeless (11 items)
    ('Workshop Tyre Lever Pair (Heavy-Duty)', 'Composite workshop tyre levers for tight road/MTB beads.', c09, 'Tyre Levers', 'Park Tool', 'TL-4.2', 3, 'essential', 6.00, z7, 'Tyre drawer', false, false, NULL),
    ('Steel-Core Heavy-Duty Tyre Levers', 'Forged steel-core levers for stubborn downhill/e-bike tyres.', c09, 'Tyre Levers', 'Park Tool', 'TL-6.2', 1, 'essential', 18.00, z7, 'Tyre drawer', false, false, NULL),
    ('Tyre Seating Pliers', 'Wide-jaw pliers for seating difficult tubeless beads.', c09, 'Tyre Fitting', 'Park Tool', 'PTS-1', 1, 'important', 42.00, z7, 'Tyre drawer', false, false, NULL),
    ('Tubeless Air Tank / Booster Chamber', 'Standalone pressurised tubeless bead-seating tank (if compressor offline).', c09, 'Tubeless Boosters', 'Generic Specification', NULL, 1, 'important', 65.00, z4, 'Wheel station', false, false, NULL),
    ('Shop Inflator Head (Compressor Attachment)', 'Presta/Schrader workshop inflator with pressure gauge and bleed.', c09, 'Compressors', 'Park Tool', 'INF-2', 1, 'essential', 115.00, z8, 'Air hose reel', false, false, NULL),
    ('Tubeless Sealant Injector', '100ml syringe with valve-core-bypass tubing for clean sealant fill.', c09, 'Sealant Injectors', 'Park Tool', 'TSI-1', 1, 'essential', 24.00, z7, 'Tyre drawer', false, false, NULL),
    ('Valve Core Tool (Presta & Schrader)', 'Machined valve core removal tool.', c09, 'Valve Core Tools', 'Park Tool', 'VC-1', 2, 'essential', 10.00, z7, 'Tyre drawer', false, false, NULL),
    ('Workshop Tubeless Tyre Plug Kit', 'Aluminium insertion fork and reamer for tubeless punctures.', c09, 'Plug Kits', 'Generic Specification', NULL, 1, 'essential', 22.00, z7, 'Tyre drawer', false, false, NULL),
    ('Digital Tyre Pressure Gauge (0-160 PSI)', '0.1 PSI resolution digital gauge for road, gravel, and MTB.', c09, 'Pressure Gauges', 'Generic Specification', NULL, 1, 'essential', 32.00, z4, 'Wheel drawer', false, false, NULL),
    ('Workshop Floor Track Pump', 'High-volume/high-pressure alloy floor pump with rebuildable head.', c09, 'Floor Pumps', 'Park Tool', 'PFP-8', 1, 'essential', 62.00, z1, 'Rear door clip', false, false, NULL),
    ('Tyre Bead Lubricant Applicator Bottle', 'Refillable soapy-solution brush bottle for seating tight beads.', c09, 'Tyre Fitting', 'Generic Specification', NULL, 1, 'important', 8.00, z7, 'Tyre drawer', false, false, NULL),

    -- 10. E-bike & Electronic Diagnostics (10 items)
    ('Shimano STEPS Diagnostic Interface (SM-PCE02)', 'PC linkage diagnostic device for Shimano STEPS & Di2 firmware.', c10, 'Shimano Diagnostics', 'Shimano', 'SM-PCE02', 1, 'essential', 210.00, z8, 'Diagnostic case', false, true, NULL),
    ('Bosch eBike Diagnostic Dongle & Service Cable', 'Dealer diagnostic interface for Bosch Smart System & BES2.', c10, 'Bosch Diagnostics', 'Bosch', NULL, 1, 'important', 260.00, z8, 'Diagnostic case', false, true, 'Requires dealer registration.'),
    ('SRAM AXS Battery Charger & Multi-Bay Dock', 'USB-C multi-bay SRAM AXS battery charger for workshop.', c10, 'SRAM AXS', 'SRAM', NULL, 1, 'essential', 75.00, z8, 'Charging shelf', false, false, NULL),
    ('True-RMS Digital Multimeter', 'Auto-ranging multimeter for e-bike battery voltage and continuity.', c10, 'Multimeters', 'Generic Specification', NULL, 1, 'essential', 48.00, z8, 'Electrical drawer', false, false, NULL),
    ('E-Bike Motor Lockring Tool Set (Bosch/Shimano/Brose)', 'Dedicated spider/chainring lockring sockets for major e-bike motors.', c10, 'E-Bike Lockrings', 'Generic Specification', NULL, 1, 'essential', 75.00, z3, 'Drivetrain drawer', false, false, NULL),
    ('Non-Contact Voltage & Continuity Tester', 'Quick electrical fault probe for 12V van and e-bike harnesses.', c10, 'Electrical Inspection', 'Generic Specification', NULL, 1, 'important', 24.00, z8, 'Electrical drawer', false, false, NULL),
    ('Shimano EW-SD300 / SD50 Adapter & Dummy Plugs', 'Diagnostic extension cables for isolating Di2/STEPS faults.', c10, 'Manufacturer Adapters', 'Generic Specification', NULL, 1, 'important', 35.00, z8, 'Diagnostic case', false, false, NULL),
    ('Fire-Rated Li-Ion E-Bike Battery Storage Box', 'Thermal-lined, vented steel containment box for charging/storage.', c10, 'Battery Storage', 'Generic Specification', NULL, 1, 'essential', 220.00, z9, 'Safety cabinet', false, true, NULL),
    ('Insulated VDE Screwdriver & Plier Set (1000V)', 'Insulated hand tools for safe e-bike battery/controller work.', c10, 'Electrical Inspection', 'Generic Specification', NULL, 1, 'important', 55.00, z8, 'Electrical drawer', false, false, NULL),
    ('Di2 USB Charging Cables (EW-EC300 & SM-BCR2)', 'Workshop charging leads for 11-speed and 12-speed Di2.', c10, 'Electronic Charging', 'Shimano', NULL, 1, 'essential', 55.00, z8, 'Charging shelf', false, false, NULL),

    -- 11. Cleaning & Workshop Maintenance (11 items)
    ('Heated Ultrasonic Parts Cleaner (6L)', 'Stainless steel 6L heated ultrasonic bath for chains, cassettes, and small parts.', c11, 'Ultrasonic Cleaner', 'Generic Specification', NULL, 1, 'essential', 185.00, z1, 'Bench recess', false, true, NULL),
    ('Chain Scrubber (Workshop Grade)', 'Replaceable-brush chain cleaning machine.', c11, 'Drivetrain Cleaning', 'Park Tool', 'CM-25', 1, 'essential', 92.00, z7, 'Cleaning tray', false, false, NULL),
    ('GearClean Drivetrain Brush', 'Dual-ended curved cassette and derailleur brush.', c11, 'Brushes', 'Park Tool', 'GSC-1', 2, 'essential', 8.00, z7, 'Cleaning tray', false, false, NULL),
    ('Workshop Brush Kit (4-Piece)', 'Frame, wheel, detail, and drivetrain brush set.', c11, 'Brushes', 'Park Tool', 'BCB-4.2', 1, 'essential', 28.00, z7, 'Cleaning tray', false, false, NULL),
    ('Stainless Steel Magnetic Parts Trays', 'Heavy-duty magnetic trays for bolts and bearings during strip-down.', c11, 'Cleaning Trays', 'Park Tool', 'MB-1', 3, 'essential', 14.00, z1, 'Workbench', false, false, NULL),
    ('Pressurised Pump Sprayer (1.5L, Chemical-Resistant)', 'Viton-seal pump sprayer for degreaser and bike wash.', c11, 'Parts Cleaning', 'Generic Specification', NULL, 2, 'essential', 18.00, z7, 'Cleaning bin', false, false, NULL),
    ('Heavy-Duty Microfibre Cloths (Pack of 24)', 'Lint-free workshop microfibre cloths (colour-coded for frame vs drivetrain).', c11, 'Cloths', 'Generic Specification', NULL, 2, 'essential', 24.00, z7, 'Cloth bin', true, false, NULL),
    ('Biodegradable Citrus Drivetrain Degreaser (5L)', 'Bulk workshop degreaser for ultrasonic bath and chain scrubber.', c11, 'Chemicals', 'Generic Specification', NULL, 2, 'essential', 32.00, z7, 'Chemical shelf', true, false, NULL),
    ('Bike Wash Concentrate (5L)', 'pH-neutral frame and component wash concentrate.', c11, 'Chemicals', 'Generic Specification', NULL, 1, 'important', 28.00, z7, 'Chemical shelf', true, false, NULL),
    ('Precision Needle Lubricant Applicator Bottles', 'Empty 30ml fine-tip bottles for controlled chain and pivot oiling.', c11, 'Applicators', 'Generic Specification', NULL, 4, 'important', 3.00, z7, 'Lube tray', false, false, NULL),
    ('Workshop Dustpan, Brush & Cordless Hand Vac', 'Compact 18V/12V workshop vacuum for keeping Sprinter floor spotless.', c11, 'Maintenance', 'Generic Specification', NULL, 1, 'essential', 85.00, z1, 'Rear cupboard', false, false, NULL),

    -- 12. Consumables & Workshop Supplies (28 items)
    ('Polylube 1000 Polyurea Grease (450g Tub)', 'Waterproof workshop bearing and assembly grease.', c12, 'Greases', 'Park Tool', 'PPL-2', 2, 'essential', 22.00, z7, 'Consumables shelf', true, false, NULL),
    ('High-Performance PTFE / Marine Bearing Grease', 'Low-friction waterproof grease for hub and BB bearings.', c12, 'Greases', 'Generic Specification', NULL, 1, 'essential', 18.00, z7, 'Consumables shelf', true, false, NULL),
    ('Anti-Seize Compound (113g)', 'Copper/aluminium-safe anti-seize for pedals, titanium, and BBs.', c12, 'Assembly Compounds', 'Park Tool', 'ASC-1', 1, 'essential', 16.00, z7, 'Consumables shelf', true, false, NULL),
    ('Carbon Assembly Compound (113g)', 'Friction-enhancing grit paste for carbon seatposts and bars.', c12, 'Carbon Paste', 'Park Tool', 'SAC-2', 2, 'essential', 16.00, z7, 'Consumables shelf', true, false, NULL),
    ('Medium-Strength Blue Threadlocker (10ml)', 'Removable anaerobic threadlocker for rotor, stem, and pivot bolts.', c12, 'Threadlockers', 'Park Tool', 'TLR-1', 2, 'essential', 14.00, z7, 'Consumables shelf', true, false, NULL),
    ('Retaining Compound (Green, Press-Fit)', 'Bearing retaining compound for worn press-fit BB shells.', c12, 'Threadlockers', 'Park Tool', 'RC-1', 1, 'important', 18.00, z7, 'Consumables shelf', true, false, NULL),
    ('Dry & Wet Condition Chain Lubricants', 'Workshop bottles of dry ceramic and wet condition chain lube.', c12, 'Chain Lubricants', 'Generic Specification', NULL, 2, 'essential', 16.00, z7, 'Lube tray', true, false, NULL),
    ('Hot-Melt Chain Wax & Slow-Cooker Setup', 'Dedicated wax pot and PTFE/paraffin chain wax blocks for performance builds.', c12, 'Chain Lubricants', 'Generic Specification', NULL, 1, 'advanced', 65.00, z3, 'Bench recess', true, false, NULL),
    ('Suspension Fork Bath Oils (5wt, 10wt, 15wt, 20wt Gold)', 'Assorted OEM-spec suspension damper and lower-leg bath oils.', c12, 'Suspension Oils', 'Generic Specification', NULL, 4, 'essential', 22.00, z6, 'Chemical cabinet', true, false, NULL),
    ('Dynamic Suspension Seal Grease (Slick Honey / SRAM Butter)', 'Low-stiction elastomer-safe grease for fork seals and dropper posts.', c12, 'Greases', 'Generic Specification', NULL, 2, 'essential', 18.00, z6, 'Suspension tray', true, false, NULL),
    ('Shimano Hydraulic Mineral Oil (1L)', 'Genuine Shimano mineral oil for hydraulic road/MTB brakes.', c12, 'Brake Fluids', 'Shimano', NULL, 2, 'essential', 28.00, z5, 'Mineral oil bin', true, false, NULL),
    ('DOT 5.1 Hydraulic Brake Fluid (500ml)', 'Fresh sealed DOT 5.1 fluid for SRAM/Hope systems.', c12, 'Brake Fluids', 'Generic Specification', NULL, 2, 'essential', 14.00, z5, 'DOT fluid bin', true, false, NULL),
    ('Isopropyl Alcohol 99.9% (5L)', 'Pure IPA for rotor cleaning, suspension prep, and frame degreasing.', c12, 'Solvents', 'Generic Specification', NULL, 1, 'essential', 24.00, z7, 'Chemical cabinet', true, false, NULL),
    ('Aerosol Disc Brake Cleaner (500ml)', 'Fast-evaporating residue-free disc brake cleaner.', c12, 'Brake Cleaners', 'Generic Specification', NULL, 4, 'essential', 7.00, z5, 'Chemical cabinet', true, false, NULL),
    ('Cable End Caps (Alloy, Pack of 500)', 'Black and silver inner cable crimp end caps.', c12, 'Cable Hardware', 'Generic Specification', NULL, 1, 'essential', 12.00, z7, 'Small parts case 1', true, false, NULL),
    ('Gear & Brake Housing Ferrules (4mm & 5mm)', 'Sealed alloy and brass cable housing ferrules.', c12, 'Cable Hardware', 'Generic Specification', NULL, 2, 'essential', 14.00, z7, 'Small parts case 1', true, false, NULL),
    ('Stainless Polished Gear Inner Cables (Box of 50)', 'Slick stainless road/MTB shift inner cables.', c12, 'Inner Cables', 'Generic Specification', NULL, 1, 'essential', 85.00, z7, 'Cable rack', true, false, NULL),
    ('Stainless Polished Brake Inner Cables (Box of 50)', 'Road and MTB stainless brake inner cables.', c12, 'Inner Cables', 'Generic Specification', NULL, 1, 'essential', 85.00, z7, 'Cable rack', true, false, NULL),
    ('Compressionless Shift & Brake Housing (30m Workshop Boxes)', '4mm shift housing and 5mm compressionless brake housing rolls.', c12, 'Outer Housing', 'Generic Specification', NULL, 2, 'essential', 55.00, z7, 'Cable dispenser', true, false, NULL),
    ('Hydraulic Brake Hose Bulk Roll (SM-BH90 & SRAM)', 'Workshop bulk rolls of Shimano BH90 and SRAM hydraulic hose.', c12, 'Hydraulic Hose', 'Generic Specification', NULL, 2, 'essential', 75.00, z5, 'Hydraulic station', true, false, NULL),
    ('Barbs & Olives Assortment (Shimano BH90/BH59 & SRAM)', 'Organised compartment box of genuine barbs and olives.', c12, 'Barbs & Olives', 'Generic Specification', NULL, 1, 'essential', 65.00, z5, 'Small parts case 2', true, false, NULL),
    ('Tubeless Presta Valves (44mm/60mm/80mm Assortment)', 'Alloy tubeless valves with removable cores (10 pairs).', c12, 'Tubeless Supplies', 'Generic Specification', NULL, 1, 'essential', 85.00, z7, 'Tyre drawer', true, false, NULL),
    ('Tubeless Tyre Sealant (5L Workshop Bottle)', 'Ammonia-free latex tubeless sealant.', c12, 'Tubeless Supplies', 'Generic Specification', NULL, 1, 'essential', 65.00, z7, 'Chemical shelf', true, false, NULL),
    ('Tubeless Tyre Plugs Refill (Thin & Thick Strips)', 'Refill pack of vulcanised tubeless repair strips.', c12, 'Tyre Plugs', 'Generic Specification', NULL, 2, 'essential', 10.00, z7, 'Tyre drawer', true, false, NULL),
    ('Workshop Disc Brake Pad Assortment (Shimano & SRAM)', 'Fast-moving resin and sintered brake pads for common calipers.', c12, 'Brake Pads', 'Generic Specification', NULL, 1, 'essential', 180.00, z7, 'Parts bin 4', true, false, NULL),
    ('Chain Quick Links (10/11/12-Speed Assortment)', 'Reusable and single-use master links across Shimano/SRAM/KMC.', c12, 'Quick Links', 'Generic Specification', NULL, 1, 'essential', 75.00, z7, 'Small parts case 3', true, false, NULL),
    ('Stainless M4/M5/M6 Bolt & Washer Assortment', 'A2/A4 stainless bottle cage, stem, rotor, and caliper bolts.', c12, 'Fasteners', 'Generic Specification', NULL, 1, 'essential', 45.00, z7, 'Small parts case 4', true, false, NULL),
    ('Heavy-Duty Nitrile Workshop Gloves (Boxes of 100, M/L/XL)', 'Powder-free black nitrile gloves (6mil+).', c12, 'Gloves & Towels', 'Generic Specification', NULL, 6, 'essential', 12.00, z7, 'Glove dispenser', true, false, NULL),

    -- 13. Electrical & Van Utilities (12 items)
    ('Quiet Oil-Free Air Compressor (24L, <62dB)', 'Low-noise oil-free compressor sized for van electrical system.', c13, 'Compressor', 'Generic Specification', NULL, 1, 'essential', 240.00, z8, 'Under-bench bay', false, false, NULL),
    ('Retractable 10m Air Hose Reel & Quick Couplers', 'Overhead or bench-edge retractable air reel with PCL/Euro couplers.', c13, 'Air Hose', 'Generic Specification', NULL, 1, 'essential', 68.00, z8, 'Upper bulkhead', false, false, NULL),
    ('2000W Pure Sine Wave Inverter & LiFePO4 Battery System', 'Auxiliary leisure battery bank, DC-DC charger, and shore hookup.', c13, 'Power Distribution', 'Generic Specification', NULL, 1, 'essential', 1450.00, z8, 'Electrical cabinet', false, true, NULL),
    ('240V RCD Consumer Unit & 6-Way Bench PDU', 'Surge-protected bench power rail with USB-C PD ports.', c13, 'Power Distribution', 'Generic Specification', NULL, 1, 'essential', 95.00, z8, 'Workbench backsplash', false, false, NULL),
    ('High-CRI LED Overhead Strip Lighting (12V)', '4000K-5000K dimmable workshop ceiling and under-cabinet LED strips.', c13, 'Work Lighting', 'Generic Specification', NULL, 4, 'essential', 35.00, z8, 'Ceiling & bench', false, false, NULL),
    ('Magnetic Rechargeable LED Inspection Lamp', 'Articulated high-CRI inspection lamp for frame internals and calipers.', c13, 'Inspection Lighting', 'Generic Specification', NULL, 2, 'essential', 42.00, z8, 'Charging dock', false, false, NULL),
    ('Workshop Diagnostic Laptop', 'Dedicated ruggedised laptop for Shimano/Bosch diagnostics and records.', c13, 'Diagnostic Hardware', 'Generic Specification', NULL, 1, 'essential', 650.00, z8, 'Lockable laptop drawer', false, false, NULL),
    ('Workshop Tablet & Rugged Case', 'Tablet for mobile job sheets, workshop fitout manager, and photos.', c13, 'Diagnostic Hardware', 'Generic Specification', NULL, 1, 'important', 380.00, z8, 'Magnetic dock', false, false, NULL),
    ('Mobile 5G/4G Roof-Antenna Wi-Fi Router', 'Dual-SIM mobile router for reliable connectivity at client sites.', c13, 'Internet', 'Generic Specification', NULL, 1, 'essential', 220.00, z8, 'Electrical cabinet', false, false, NULL),
    ('Heavy-Duty 25m Shore Power Extension Reel (16A CEE)', 'Arctic-grade external power hookup lead with RCD.', c13, 'Extension Leads', 'Generic Specification', NULL, 1, 'essential', 65.00, z8, 'Rear floor locker', false, false, NULL),
    ('Multi-Chemistry Smart Battery Charger Dock', 'Centralised charging station for cordless tools, lamps, and AXS.', c13, 'Charging', 'Generic Specification', NULL, 1, 'important', 75.00, z8, 'Charging shelf', false, false, NULL),
    ('Cable Management Trunking & Grommet Kit', 'Slotted cable ducting for clean van wiring routing.', c13, 'Cable Management', 'Generic Specification', NULL, 1, 'important', 35.00, z8, 'Electrical cabinet', false, false, NULL),

    -- 14. Workshop Storage & Fitout (12 items)
    ('Heavy-Duty Ball-Bearing Tool Drawer Cabinet (7-Drawer)', 'Transit-latching steel tool chest bolted to van floor.', c14, 'Tool Drawers', 'Generic Specification', NULL, 2, 'essential', 480.00, z2, 'Offside bench base', false, false, NULL),
    ('High-Contrast Dual-Layer Shadow Foam Sheets', 'CNC/cuttable black-over-sage/grey foam for drawer tool control.', c14, 'Shadow Boards', 'Generic Specification', NULL, 8, 'important', 24.00, z2, 'All tool drawers', false, false, NULL),
    ('Louvred Wall Pegboard & Hook System', 'Steel pegboard panels mounted above workbench for P-handles & gauges.', c14, 'Wall Storage', 'Generic Specification', NULL, 2, 'essential', 75.00, z2, 'Offside upper wall', false, false, NULL),
    ('Modular Latching Small Parts Organisers (6-Pack)', 'Transparent-lid latching cases in slide-out rack.', c14, 'Parts Organisers', 'Generic Specification', NULL, 1, 'essential', 180.00, z7, 'Parts rack', false, false, NULL),
    ('Lockable High-Value Diagnostics & Torque Cabinet', 'Keyed-alike lockable steel cabinet for diagnostics & torque wrenches.', c14, 'Lockable Storage', 'Generic Specification', NULL, 1, 'essential', 195.00, z2, 'Upper bulkhead', false, false, NULL),
    ('Hardwood / Phenolic-Topped Workshop Workbench (2000mm)', 'Custom-fitted 2m workbench with raised rear lip and vice plate.', c14, 'Workbench', 'Generic Specification', NULL, 1, 'essential', 450.00, z1, 'Offside main bay', false, false, NULL),
    ('125mm Swivel Bench Vice with Soft Jaws', 'Bolted engineer vice with magnetic aluminium/nylon soft jaws.', c14, 'Workbench', 'Generic Specification', NULL, 1, 'essential', 135.00, z6, 'Workbench front', false, false, NULL),
    ('Euro-Bin Transit Racking & 16 Bins', 'Ratchet-retained Euro-container shelving for bulk consumables.', c14, 'Parts Bins', 'Generic Specification', NULL, 1, 'essential', 260.00, z7, 'Kerbside racking', false, false, NULL),
    ('Padded Overhead / Wall Wheel Storage Rack (4-Wheel)', 'Cushioned wheel hooks with Velcro transit straps.', c14, 'Wheel Storage', 'Generic Specification', NULL, 1, 'essential', 95.00, z4, 'Rear upper wall', false, false, NULL),
    ('Internal Bike Transit Restraint System (Fork-Mount + Straps)', 'L-track floor rail with thru-axle fork mounts for customer bikes.', c14, 'Bike Restraints', 'Generic Specification', NULL, 2, 'essential', 110.00, z1, 'Central floor L-track', false, false, NULL),
    ('Clean vs Dirty Zone Bin & Cloth System', 'Separate sealed dirty-rag bin and clean-towel dispenser.', c14, 'Clean/Dirty Storage', 'Generic Specification', NULL, 1, 'essential', 45.00, z7, 'Rear door area', false, false, NULL),
    ('Stackable Component Tear-Down Trays (Set of 6)', 'Numbered/labelled job trays to keep individual bike parts separated.', c14, 'Component Trays', 'Generic Specification', NULL, 1, 'essential', 42.00, z1, 'Under-bench shelf', false, false, NULL),

    -- 15. Health, Safety & Waste (10 items)
    ('BS 8599-1 Medium Workplace First Aid Kit + Eyewash', 'Compliant mobile workshop first aid kit with saline eyewash pods.', c15, 'First Aid', 'Generic Specification', NULL, 1, 'essential', 42.00, z9, 'Rear door station', false, false, NULL),
    ('2kg CO2 / ABC Powder Fire Extinguisher & Bracket', 'Vehicle-bracketed fire extinguisher suitable for electrical/liquid fires.', c15, 'Fire Safety', 'Generic Specification', NULL, 1, 'essential', 48.00, z9, 'Rear door station', false, false, NULL),
    ('EN166 Anti-Fog Safety Glasses (3 Pairs)', 'Clear wrap-around eye protection for grinding, cutting, and fluids.', c15, 'Eye Protection', 'Generic Specification', NULL, 3, 'essential', 9.00, z9, 'PPE hook', false, false, NULL),
    ('SNR 30dB Ear Defenders', 'Hearing protection for compressor and cutting operations.', c15, 'Hearing Protection', 'Generic Specification', NULL, 1, 'important', 22.00, z9, 'PPE hook', false, false, NULL),
    ('FFP3 Carbon-Dust Respirator Masks (Box of 10)', 'P3 valved respirators for carbon steerer cutting and solvent work.', c15, 'PPE', 'Generic Specification', NULL, 1, 'essential', 28.00, z9, 'PPE cabinet', true, false, NULL),
    ('Chemical & Oil Spill Kit (20L)', 'Absorbent socks, pads, and disposal bags for brake/fork oil spills.', c15, 'Spill Kits', 'Generic Specification', NULL, 1, 'essential', 34.00, z9, 'Safety floor locker', false, false, NULL),
    ('UN-Approved Sealed Waste Oil & Fluid Jerrycans (2x 10L)', 'Dedicated labelled waste containers for mineral oil, fork oil, and DOT.', c15, 'Waste Fluid', 'Generic Specification', NULL, 2, 'essential', 22.00, z9, 'Safety floor locker', false, false, NULL),
    ('Lockable COSHH / Flammable Chemical Cabinet (Compact)', 'Bunded steel cabinet for IPA, degreasers, brake cleaner, and aerosols.', c15, 'Chemical Storage', 'Generic Specification', NULL, 1, 'essential', 185.00, z9, 'Rear kerbside', false, false, NULL),
    ('Thermal Runaway Fire Blanket (E-Bike / Li-Ion)', 'High-temp fibreglass fire blanket for lithium battery emergencies.', c15, 'Battery Safety', 'Generic Specification', NULL, 1, 'important', 65.00, z9, 'Rear door station', false, false, NULL),
    ('Workshop Safety, COSHH & High-Voltage Signage Pack', 'Clear internal labelling for chemical, electrical, and PPE zones.', c15, 'Safety Signage', 'Generic Specification', NULL, 1, 'essential', 18.00, z9, 'Bulkhead & doors', false, false, NULL),

    -- 16. Advanced Specialist Equipment (8 items)
    ('Dial Indicator Gauge & Truing Stand Mount', '0.01mm dial indicator for carbon rim radial/lateral precision truing.', c16, 'Precision Measurement', 'Park Tool', 'TS-2Di', 1, 'advanced', 145.00, z4, 'Specialist case', false, true, NULL),
    ('Frame & Fork Alignment Gauge', 'Precision gauge for checking rear triangle and dropout symmetry.', c16, 'Frame Preparation', 'Park Tool', 'FAG-2', 1, 'advanced', 115.00, z1, 'Wall rack', false, true, NULL),
    ('Carbon Steerer Vacuum Extraction Shroud', 'Dust-extraction attachment for cutting carbon steerers cleanly.', c16, 'Carbon Servicing', 'Generic Specification', NULL, 1, 'advanced', 45.00, z1, 'Bench vice', false, true, NULL),
    ('Vacuum Bleed Pump for Suspension Dampers', 'Electronic/manual vacuum bleeder for RockShox Charger / Fox Grip2.', c16, 'Specialist Suspension', 'Generic Specification', NULL, 1, 'advanced', 240.00, z6, 'Specialist case', false, true, NULL),
    ('Spoke Thread Rolling Machine', 'Benchtop spoke threader for custom-length wheel builds.', c16, 'Wheel Building', 'Generic Specification', NULL, 1, 'advanced', 380.00, z4, 'Specialist case', false, true, NULL),
    ('Ceramic Bearing Extraction & Press Drift Add-On', 'Ultra-precision tolerance drifts for CeramicSpeed / Enduro XD-15.', c16, 'Advanced Bearing', 'Generic Specification', NULL, 1, 'advanced', 120.00, z4, 'Specialist case', false, true, NULL),
    ('Campagnolo Ultra-Torque & Power-Torque Puller Kit', 'Dedicated Campagnolo crank bearing puller and 10mm long hex bit.', c16, 'Manufacturer Specific', 'Park Tool', 'CBP-8', 1, 'advanced', 195.00, z3, 'Specialist case', false, true, NULL),
    ('T47 / BSA30 / CeramicSpeed Oversize BB Wrench', 'Multi-standard CNC alloy wrench for T47 internal/external cups.', c16, 'Manufacturer Specific', 'Generic Specification', NULL, 1, 'important', 42.00, z3, 'Drivetrain drawer', false, true, NULL);
  END IF;
END $$;

COMMIT;
