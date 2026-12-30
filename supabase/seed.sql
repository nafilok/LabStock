-- ============================================================================
-- LabStock — Idempotent Realistic Laboratory Seed Data
-- Run AFTER 001_initial_schema.sql in Supabase SQL Editor.
-- Safe to execute multiple times (uses deterministic UUIDs + ON CONFLICT DO NOTHING).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. 12 Realistic Laboratory Products
--    Covers all 4 categories (Consumable, Chemical, Medium, Others),
--    all 4 storage temperature tiers (Suhu Ruang, Chiller, Freezer -20°C, Deep Freezer -80°C),
--    and a realistic mix of SAFE (5), WARNING (3), and CRITICAL / HABIS (4).
-- ----------------------------------------------------------------------------

insert into public.products (
  id,
  name,
  sku,
  brand_supplier,
  category,
  storage_temp,
  storage_notes,
  unit,
  current_stock,
  min_stock,
  unit_price,
  expired_date,
  created_at,
  updated_at
)
values
  (
    '11111111-1111-4111-8111-000000000001',
    'Cawan Petri Steril 90 mm',
    'LAB-CON-001',
    'OneMed / PT Jayamas Medica',
    'Consumable',
    'Suhu Ruang (15–25°C)',
    'Rak A1 — Lemari Consumable Kering, jauhkan dari kelembapan',
    'pack',
    24,
    12,
    68000,
    null,
    now() - interval '95 days',
    now() - interval '2 days'
  ),
  (
    '11111111-1111-4111-8111-000000000002',
    'Spuit / Spoid Steril 5 mL',
    'LAB-CON-002',
    'Terumo Indonesia',
    'Consumable',
    'Suhu Ruang (15–25°C)',
    'Rak A2 — Laci Sampling & Injeksi Steril',
    'box',
    5,
    4,
    145000,
    (current_date + interval '14 months')::date,
    now() - interval '92 days',
    now() - interval '3 days'
  ),
  (
    '11111111-1111-4111-8111-000000000003',
    'Syringe Filter PTFE 0.22 µm',
    'LAB-CON-003',
    'Merck Millipore',
    'Consumable',
    'Suhu Ruang (15–25°C)',
    'Rak A3 — Kotak Filtrasi HPLC & Sterilisasi Larutan',
    'pack',
    2,
    5,
    420000,
    null,
    now() - interval '90 days',
    now() - interval '1 day'
  ),
  (
    '11111111-1111-4111-8111-000000000004',
    'Plastik Klip Sampel Steril 10×15 cm',
    'LAB-CON-004',
    'Whirl-Pak / PT Indolab Utama',
    'Consumable',
    'Suhu Ruang (15–25°C)',
    'Rak A4 — Area Preparasi Sampel',
    'pack',
    18,
    10,
    55000,
    null,
    now() - interval '88 days',
    now() - interval '4 days'
  ),
  (
    '11111111-1111-4111-8111-000000000005',
    'Mikropipet Tip 1000 µL Steril (Blue Tip)',
    'LAB-CON-005',
    'Eppendorf / PT Elo Karsa Utama',
    'Consumable',
    'Suhu Ruang (15–25°C)',
    'Rak A5 — Area Pipetting Molekuler',
    'box',
    10,
    8,
    165000,
    null,
    now() - interval '85 days',
    now() - interval '2 days'
  ),
  (
    '11111111-1111-4111-8111-000000000006',
    'Etanol 70% Pro Analisis',
    'LAB-CHM-001',
    'Smart-Lab Indonesia',
    'Chemical',
    'Suhu Ruang (15–25°C)',
    'Lemari B3 Tahan Api — Mudah terbakar, jauhkan dari sumber panas',
    'liter',
    6,
    10,
    85000,
    (current_date + interval '8 months')::date,
    now() - interval '94 days',
    now() - interval '1 day'
  ),
  (
    '11111111-1111-4111-8111-000000000007',
    'Natrium Klorida (NaCl) Pro Analis 500 g',
    'LAB-CHM-002',
    'Merck EMSURE',
    'Chemical',
    'Suhu Ruang (15–25°C)',
    'Rak B1 — Lemari Reagen Padat Kering, tutup rapat (higroskopis)',
    'botol',
    8,
    4,
    310000,
    (current_date + interval '18 months')::date,
    now() - interval '91 days',
    now() - interval '5 days'
  ),
  (
    '11111111-1111-4111-8111-000000000008',
    'Enzim Proteinase K (20 mg/mL)',
    'LAB-CHM-003',
    'Thermo Scientific',
    'Chemical',
    'Freezer (-20°C)',
    'Freezer Lab Molekuler Rak 2 — Hindari siklus freeze-thaw berulang',
    'mL',
    15,
    10,
    240000,
    (current_date + interval '6 months')::date,
    now() - interval '82 days',
    now() - interval '3 days'
  ),
  (
    '11111111-1111-4111-8111-000000000009',
    'Nutrient Agar (NA) Dehydrated 500 g',
    'LAB-MED-001',
    'Oxoid / Thermo Scientific',
    'Medium',
    'Suhu Pendingin / Chiller (2–8°C)',
    'Chiller Mikrobiologi Rak Tengah — Simpan kering dalam wadah tersegel',
    'botol',
    0,
    3,
    1150000,
    (current_date + interval '10 months')::date,
    now() - interval '89 days',
    now() - interval '1 day'
  ),
  (
    '11111111-1111-4111-8111-000000000010',
    'Potato Dextrose Agar (PDA) 500 g',
    'LAB-MED-002',
    'HiMedia Laboratories',
    'Medium',
    'Suhu Pendingin / Chiller (2–8°C)',
    'Chiller Mikrobiologi Rak Atas — Sertakan silica gel, rentan menggumpal',
    'botol',
    4,
    4,
    980000,
    (current_date + interval '21 days')::date,
    now() - interval '87 days',
    now() - interval '2 days'
  ),
  (
    '11111111-1111-4111-8111-000000000011',
    'Sarung Tangan Nitril Powder-Free (M)',
    'LAB-OTH-001',
    'Sensi / PT Arista Latindo',
    'Others',
    'Suhu Ruang (15–25°C)',
    'Rak C1 — Lemari APD Pintu Masuk Laboratorium',
    'box',
    16,
    8,
    95000,
    null,
    now() - interval '93 days',
    now() - interval '4 days'
  ),
  (
    '11111111-1111-4111-8111-000000000012',
    'Master Mix PCR 2× & Kontrol Referensi',
    'LAB-OTH-002',
    'Bio-Rad / PT Sciencewerke',
    'Others',
    'Deep Freezer (-80°C)',
    'Ultra-Low Freezer Box #4 — Wajib alikuot dalam tabung 1.5 mL di atas es',
    'pcs',
    3,
    5,
    680000,
    (current_date + interval '9 months')::date,
    now() - interval '80 days',
    now() - interval '1 day'
  )
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 2. 33 Stock Transactions across 3 Active Calendar Months (-2, -1, current)
--    Uses calendar-safe month offsets so charts ALWAYS show 3 populated months
--    and current-month records never spill into the future or previous month.
-- ----------------------------------------------------------------------------

with anchors as (
  select
    date_trunc('month', now()) - interval '2 months' as m2_start,
    date_trunc('month', now()) - interval '1 month'  as m1_start,
    date_trunc('month', now())                        as m0_start,
    greatest(extract(epoch from (now() - date_trunc('month', now()))), 3600) as m0_elapsed_sec
)
insert into public.stock_transactions (
  id,
  product_id,
  transaction_type,
  quantity,
  unit_price_at_time,
  notes,
  created_by,
  created_at
)
select
  t.id,
  t.product_id,
  t.transaction_type,
  t.quantity,
  t.unit_price_at_time,
  t.notes,
  null,
  t.created_at
from anchors a
cross join lateral (
  values
    -- ======================== MONTH -2 (10 transactions) ========================
    ('22222222-2222-4222-8222-000000000001'::uuid, '11111111-1111-4111-8111-000000000001'::uuid, 'IN',  20::numeric,   64000::numeric, 'Pembelian batch awal semester (harga lama)',     a.m2_start + interval '3 days 09 hours'),
    ('22222222-2222-4222-8222-000000000002'::uuid, '11111111-1111-4111-8111-000000000006'::uuid, 'IN',  18::numeric,   80000::numeric, 'Pengadaan Etanol 70% untuk sterilisasi rutin',   a.m2_start + interval '5 days 11 hours'),
    ('22222222-2222-4222-8222-000000000003'::uuid, '11111111-1111-4111-8111-000000000009'::uuid, 'IN',   4::numeric, 1100000::numeric, 'Restock Nutrient Agar kultur mikrobiologi',      a.m2_start + interval '7 days 14 hours'),
    ('22222222-2222-4222-8222-000000000004'::uuid, '11111111-1111-4111-8111-000000000011'::uuid, 'IN',  15::numeric,   90000::numeric, 'Pengadaan APD sarung tangan nitril bulanan',     a.m2_start + interval '9 days 10 hours'),
    ('22222222-2222-4222-8222-000000000005'::uuid, '11111111-1111-4111-8111-000000000003'::uuid, 'IN',   5::numeric,  405000::numeric, 'Restock syringe filter persiapan uji HPLC',      a.m2_start + interval '12 days 15 hours'),
    ('22222222-2222-4222-8222-000000000006'::uuid, '11111111-1111-4111-8111-000000000001'::uuid, 'OUT',  6::numeric,   64000::numeric, 'Praktikum isolasi koloni bakteri minggu 2',      a.m2_start + interval '15 days 13 hours'),
    ('22222222-2222-4222-8222-000000000007'::uuid, '11111111-1111-4111-8111-000000000006'::uuid, 'OUT',  5::numeric,   80000::numeric, 'Disinfeksi LAF dan meja kerja mikrobiologi',     a.m2_start + interval '18 days 16 hours'),
    ('22222222-2222-4222-8222-000000000008'::uuid, '11111111-1111-4111-8111-000000000007'::uuid, 'IN',   5::numeric,  295000::numeric, 'Pengadaan NaCl Pro Analis buffer salin',         a.m2_start + interval '20 days 09 hours'),
    ('22222222-2222-4222-8222-000000000009'::uuid, '11111111-1111-4111-8111-000000000009'::uuid, 'OUT',  2::numeric, 1100000::numeric, 'Pembuatan 60 cawan media NA untuk sampel air',   a.m2_start + interval '23 days 11 hours'),
    ('22222222-2222-4222-8222-000000000010'::uuid, '11111111-1111-4111-8111-000000000004'::uuid, 'ADJUSTMENT', 2::numeric, 55000::numeric, '[Penyesuaian: 16 -> 14 (-2)] Stock opname akhir bulan, 2 pack rusak segel', a.m2_start + interval '26 days 16 hours'),

    -- ======================== MONTH -1 (11 transactions) ========================
    ('22222222-2222-4222-8222-000000000011'::uuid, '11111111-1111-4111-8111-000000000002'::uuid, 'IN',   8::numeric,  140000::numeric, 'Pengadaan spuit steril 5 mL untuk sampling',     a.m1_start + interval '2 days 10 hours'),
    ('22222222-2222-4222-8222-000000000012'::uuid, '11111111-1111-4111-8111-000000000010'::uuid, 'IN',   5::numeric,  960000::numeric, 'Restock PDA pengujian kapang & khamir',          a.m1_start + interval '4 days 14 hours'),
    ('22222222-2222-4222-8222-000000000013'::uuid, '11111111-1111-4111-8111-000000000008'::uuid, 'IN',  12::numeric,  235000::numeric, 'Pengadaan Enzim Proteinase K ekstraksi DNA',     a.m1_start + interval '6 days 11 hours'),
    ('22222222-2222-4222-8222-000000000014'::uuid, '11111111-1111-4111-8111-000000000005'::uuid, 'IN',  12::numeric,  160000::numeric, 'Restock Blue Tip 1000 µL steril',                a.m1_start + interval '9 days 09 hours'),
    ('22222222-2222-4222-8222-000000000015'::uuid, '11111111-1111-4111-8111-000000000012'::uuid, 'IN',   4::numeric,  660000::numeric, 'Pembelian Master Mix PCR 2× batch penelitian',   a.m1_start + interval '11 days 15 hours'),
    ('22222222-2222-4222-8222-000000000016'::uuid, '11111111-1111-4111-8111-000000000003'::uuid, 'OUT',  3::numeric,  420000::numeric, 'Filtrasi larutan sampel uji kromatografi',       a.m1_start + interval '14 days 13 hours'),
    ('22222222-2222-4222-8222-000000000017'::uuid, '11111111-1111-4111-8111-000000000006'::uuid, 'OUT',  7::numeric,   85000::numeric, 'Pemakaian rutin sterilisasi alat & BSC',         a.m1_start + interval '17 days 10 hours'),
    ('22222222-2222-4222-8222-000000000018'::uuid, '11111111-1111-4111-8111-000000000002'::uuid, 'OUT',  3::numeric,  145000::numeric, 'Sampling larutan kultur klinis tim B',           a.m1_start + interval '19 days 15 hours'),
    ('22222222-2222-4222-8222-000000000019'::uuid, '11111111-1111-4111-8111-000000000004'::uuid, 'IN',  12::numeric,   55000::numeric, 'Restock plastik klip sampel steril',             a.m1_start + interval '21 days 11 hours'),
    ('22222222-2222-4222-8222-000000000020'::uuid, '11111111-1111-4111-8111-000000000011'::uuid, 'OUT',  5::numeric,   95000::numeric, 'Distribusi APD ke ruang mikrobiologi & PCR',     a.m1_start + interval '24 days 14 hours'),
    ('22222222-2222-4222-8222-000000000021'::uuid, '11111111-1111-4111-8111-000000000005'::uuid, 'ADJUSTMENT', 1::numeric, 165000::numeric, '[Penyesuaian: 13 -> 12 (-1)] Stock opname bulanan ruang molekuler', a.m1_start + interval '26 days 17 hours'),

    -- ======================== CURRENT MONTH (12 transactions) ========================
    ('22222222-2222-4222-8222-000000000022'::uuid, '11111111-1111-4111-8111-000000000001'::uuid, 'IN',  15::numeric,   68000::numeric, 'Penerimaan rencana belanja #33333333 (Cawan Petri)', a.m0_start + ((a.m0_elapsed_sec * 0.08) * interval '1 second')),
    ('22222222-2222-4222-8222-000000000023'::uuid, '11111111-1111-4111-8111-000000000007'::uuid, 'IN',   6::numeric,  310000::numeric, 'Restock NaCl Pro Analis persiapan larutan PBS',      a.m0_start + ((a.m0_elapsed_sec * 0.16) * interval '1 second')),
    ('22222222-2222-4222-8222-000000000024'::uuid, '11111111-1111-4111-8111-000000000008'::uuid, 'IN',   8::numeric,  240000::numeric, 'Tambahan Enzim Proteinase K proyek genomik',         a.m0_start + ((a.m0_elapsed_sec * 0.25) * interval '1 second')),
    ('22222222-2222-4222-8222-000000000025'::uuid, '11111111-1111-4111-8111-000000000010'::uuid, 'IN',   3::numeric,  980000::numeric, 'Pengadaan PDA tambahan uji stabilitas pangan',       a.m0_start + ((a.m0_elapsed_sec * 0.34) * interval '1 second')),
    ('22222222-2222-4222-8222-000000000026'::uuid, '11111111-1111-4111-8111-000000000011'::uuid, 'IN',  10::numeric,   95000::numeric, 'Restock sarung tangan nitril ukuran M',              a.m0_start + ((a.m0_elapsed_sec * 0.43) * interval '1 second')),
    ('22222222-2222-4222-8222-000000000027'::uuid, '11111111-1111-4111-8111-000000000012'::uuid, 'IN',   2::numeric,  680000::numeric, 'Pengadaan Master Mix PCR 2× cadangan',               a.m0_start + ((a.m0_elapsed_sec * 0.52) * interval '1 second')),
    ('22222222-2222-4222-8222-000000000028'::uuid, '11111111-1111-4111-8111-000000000009'::uuid, 'OUT',  2::numeric, 1150000::numeric, 'Pemakaian habis stok akhir Nutrient Agar batch uji', a.m0_start + ((a.m0_elapsed_sec * 0.61) * interval '1 second')),
    ('22222222-2222-4222-8222-000000000029'::uuid, '11111111-1111-4111-8111-000000000006'::uuid, 'OUT',  4::numeric,   85000::numeric, 'Pemakaian Etanol 70% sanitasi inkubator',            a.m0_start + ((a.m0_elapsed_sec * 0.70) * interval '1 second')),
    ('22222222-2222-4222-8222-000000000030'::uuid, '11111111-1111-4111-8111-000000000005'::uuid, 'OUT',  2::numeric,  165000::numeric, 'Preparasi PCR amplifikasi 96-well plate',            a.m0_start + ((a.m0_elapsed_sec * 0.78) * interval '1 second')),
    ('22222222-2222-4222-8222-000000000031'::uuid, '11111111-1111-4111-8111-000000000012'::uuid, 'OUT',  3::numeric,  680000::numeric, 'Running PCR sampel identifikasi isolat',             a.m0_start + ((a.m0_elapsed_sec * 0.86) * interval '1 second')),
    ('22222222-2222-4222-8222-000000000032'::uuid, '11111111-1111-4111-8111-000000000010'::uuid, 'OUT',  2::numeric,  980000::numeric, 'Uji cemaran kapang sampel bahan baku',               a.m0_start + ((a.m0_elapsed_sec * 0.92) * interval '1 second')),
    ('22222222-2222-4222-8222-000000000033'::uuid, '11111111-1111-4111-8111-000000000008'::uuid, 'ADJUSTMENT', 1::numeric, 240000::numeric, '[Penyesuaian: 16 -> 15 (-1)] Koreksi volume alikuot freezer -20°C', a.m0_start + ((a.m0_elapsed_sec * 0.96) * interval '1 second'))
) as t(id, product_id, transaction_type, quantity, unit_price_at_time, notes, created_at)
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 3. 3 Initial Restock Plans (PENDING, ORDERED, RECEIVED)
-- ----------------------------------------------------------------------------

insert into public.restock_plans (
  id,
  product_id,
  target_qty,
  estimated_cost,
  status,
  created_at
)
values
  (
    '33333333-3333-4333-8333-000000000001',
    '11111111-1111-4111-8111-000000000009', -- Nutrient Agar (stock 0 / Habis)
    5,
    5750000,
    'PENDING',
    now() - interval '18 hours'
  ),
  (
    '33333333-3333-4333-8333-000000000002',
    '11111111-1111-4111-8111-000000000003', -- Syringe Filter 0.22 µm (stock 2 / Kritis)
    6,
    2520000,
    'ORDERED',
    now() - interval '3 days'
  ),
  (
    '33333333-3333-4333-8333-000000000003',
    '11111111-1111-4111-8111-000000000001', -- Cawan Petri Steril 90 mm (already received)
    15,
    1020000,
    'RECEIVED',
    now() - interval '8 days'
  )
on conflict (id) do nothing;
