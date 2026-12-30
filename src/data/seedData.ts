import type {
  Product,
  RestockPlan,
  StockTransaction,
  UserProfile,
} from '../types/labstock';
import { toISODateLocal } from '../utils/formatters';

export const DEMO_USER: UserProfile = {
  id: 'demo-lab-analyst-0001',
  email: 'analis@labstock.demo',
  displayName: 'Dr. Nadia Pratama',
  roleLabel: 'Analis Lab (Mode Demo)',
  isDemo: true,
};

function daysAgoIso(days: number, now: Date): string {
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();
}

function hoursAgoIso(hours: number, now: Date): string {
  return new Date(now.getTime() - hours * 60 * 60 * 1000).toISOString();
}

function addDaysDateOnly(days: number, now: Date): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  return toISODateLocal(d);
}

function addMonthsDateOnly(months: number, now: Date): string {
  const d = new Date(now.getFullYear(), now.getMonth() + months, now.getDate());
  return toISODateLocal(d);
}

/**
 * Generates a timestamp guaranteed to fall inside the target calendar month:
 * - monthsAgo === 0: interpolated between start of current month and `now`
 * - monthsAgo > 0: placed on the specified day & hour of that past month
 */
function timestampInMonth(
  monthsAgo: number,
  dayOrFraction: number,
  hour: number,
  now: Date,
): string {
  if (monthsAgo === 0) {
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
    const elapsedMs = Math.max(
      now.getTime() - startOfMonth.getTime(),
      60 * 60 * 1000,
    );
    const ts = new Date(startOfMonth.getTime() + elapsedMs * dayOrFraction);
    return ts.toISOString();
  }

  const target = new Date(
    now.getFullYear(),
    now.getMonth() - monthsAgo,
    dayOrFraction,
    hour,
    15,
    0,
  );
  return target.toISOString();
}

export interface SeedDataset {
  products: Product[];
  transactions: StockTransaction[];
  restockPlans: RestockPlan[];
}

export function createSeedData(referenceDate: Date = new Date()): SeedDataset {
  const now = referenceDate;

  const products: Product[] = [
    {
      id: '11111111-1111-4111-8111-000000000001',
      name: 'Cawan Petri Steril 90 mm',
      sku: 'LAB-CON-001',
      brand_supplier: 'OneMed / PT Jayamas Medica',
      category: 'Consumable',
      storage_temp: 'Suhu Ruang (15–25°C)',
      storage_notes:
        'Rak A1 — Lemari Consumable Kering, jauhkan dari kelembapan',
      unit: 'pack',
      current_stock: 24,
      min_stock: 12,
      unit_price: 68000,
      expired_date: null,
      created_at: daysAgoIso(95, now),
      updated_at: daysAgoIso(2, now),
    },
    {
      id: '11111111-1111-4111-8111-000000000002',
      name: 'Spuit / Spoid Steril 5 mL',
      sku: 'LAB-CON-002',
      brand_supplier: 'Terumo Indonesia',
      category: 'Consumable',
      storage_temp: 'Suhu Ruang (15–25°C)',
      storage_notes: 'Rak A2 — Laci Sampling & Injeksi Steril',
      unit: 'box',
      current_stock: 5,
      min_stock: 4,
      unit_price: 145000,
      expired_date: addMonthsDateOnly(14, now),
      created_at: daysAgoIso(92, now),
      updated_at: daysAgoIso(3, now),
    },
    {
      id: '11111111-1111-4111-8111-000000000003',
      name: 'Syringe Filter PTFE 0.22 µm',
      sku: 'LAB-CON-003',
      brand_supplier: 'Merck Millipore',
      category: 'Consumable',
      storage_temp: 'Suhu Ruang (15–25°C)',
      storage_notes: 'Rak A3 — Kotak Filtrasi HPLC & Sterilisasi Larutan',
      unit: 'pack',
      current_stock: 2,
      min_stock: 5,
      unit_price: 420000,
      expired_date: null,
      created_at: daysAgoIso(90, now),
      updated_at: daysAgoIso(1, now),
    },
    {
      id: '11111111-1111-4111-8111-000000000004',
      name: 'Plastik Klip Sampel Steril 10×15 cm',
      sku: 'LAB-CON-004',
      brand_supplier: 'Whirl-Pak / PT Indolab Utama',
      category: 'Consumable',
      storage_temp: 'Suhu Ruang (15–25°C)',
      storage_notes: 'Rak A4 — Area Preparasi Sampel',
      unit: 'pack',
      current_stock: 18,
      min_stock: 10,
      unit_price: 55000,
      expired_date: null,
      created_at: daysAgoIso(88, now),
      updated_at: daysAgoIso(4, now),
    },
    {
      id: '11111111-1111-4111-8111-000000000005',
      name: 'Mikropipet Tip 1000 µL Steril (Blue Tip)',
      sku: 'LAB-CON-005',
      brand_supplier: 'Eppendorf / PT Elo Karsa Utama',
      category: 'Consumable',
      storage_temp: 'Suhu Ruang (15–25°C)',
      storage_notes: 'Rak A5 — Area Pipetting Molekuler',
      unit: 'box',
      current_stock: 10,
      min_stock: 8,
      unit_price: 165000,
      expired_date: null,
      created_at: daysAgoIso(85, now),
      updated_at: daysAgoIso(2, now),
    },
    {
      id: '11111111-1111-4111-8111-000000000006',
      name: 'Etanol 70% Pro Analisis',
      sku: 'LAB-CHM-001',
      brand_supplier: 'Smart-Lab Indonesia',
      category: 'Chemical',
      storage_temp: 'Suhu Ruang (15–25°C)',
      storage_notes:
        'Lemari B3 Tahan Api — Mudah terbakar, jauhkan dari sumber panas',
      unit: 'liter',
      current_stock: 6,
      min_stock: 10,
      unit_price: 85000,
      expired_date: addMonthsDateOnly(8, now),
      created_at: daysAgoIso(94, now),
      updated_at: daysAgoIso(1, now),
    },
    {
      id: '11111111-1111-4111-8111-000000000007',
      name: 'Natrium Klorida (NaCl) Pro Analis 500 g',
      sku: 'LAB-CHM-002',
      brand_supplier: 'Merck EMSURE',
      category: 'Chemical',
      storage_temp: 'Suhu Ruang (15–25°C)',
      storage_notes:
        'Rak B1 — Lemari Reagen Padat Kering, tutup rapat (higroskopis)',
      unit: 'botol',
      current_stock: 8,
      min_stock: 4,
      unit_price: 310000,
      expired_date: addMonthsDateOnly(18, now),
      created_at: daysAgoIso(91, now),
      updated_at: daysAgoIso(5, now),
    },
    {
      id: '11111111-1111-4111-8111-000000000008',
      name: 'Enzim Proteinase K (20 mg/mL)',
      sku: 'LAB-CHM-003',
      brand_supplier: 'Thermo Scientific',
      category: 'Chemical',
      storage_temp: 'Freezer (-20°C)',
      storage_notes:
        'Freezer Lab Molekuler Rak 2 — Hindari siklus freeze-thaw berulang',
      unit: 'mL',
      current_stock: 15,
      min_stock: 10,
      unit_price: 240000,
      expired_date: addMonthsDateOnly(6, now),
      created_at: daysAgoIso(82, now),
      updated_at: daysAgoIso(3, now),
    },
    {
      id: '11111111-1111-4111-8111-000000000009',
      name: 'Nutrient Agar (NA) Dehydrated 500 g',
      sku: 'LAB-MED-001',
      brand_supplier: 'Oxoid / Thermo Scientific',
      category: 'Medium',
      storage_temp: 'Suhu Pendingin / Chiller (2–8°C)',
      storage_notes:
        'Chiller Mikrobiologi Rak Tengah — Simpan kering dalam wadah tersegel',
      unit: 'botol',
      current_stock: 0,
      min_stock: 3,
      unit_price: 1150000,
      expired_date: addMonthsDateOnly(10, now),
      created_at: daysAgoIso(89, now),
      updated_at: daysAgoIso(1, now),
    },
    {
      id: '11111111-1111-4111-8111-000000000010',
      name: 'Potato Dextrose Agar (PDA) 500 g',
      sku: 'LAB-MED-002',
      brand_supplier: 'HiMedia Laboratories',
      category: 'Medium',
      storage_temp: 'Suhu Pendingin / Chiller (2–8°C)',
      storage_notes:
        'Chiller Mikrobiologi Rak Atas — Sertakan silica gel, rentan menggumpal',
      unit: 'botol',
      current_stock: 4,
      min_stock: 4,
      unit_price: 980000,
      expired_date: addDaysDateOnly(21, now),
      created_at: daysAgoIso(87, now),
      updated_at: daysAgoIso(2, now),
    },
    {
      id: '11111111-1111-4111-8111-000000000011',
      name: 'Sarung Tangan Nitril Powder-Free (M)',
      sku: 'LAB-OTH-001',
      brand_supplier: 'Sensi / PT Arista Latindo',
      category: 'Others',
      storage_temp: 'Suhu Ruang (15–25°C)',
      storage_notes: 'Rak C1 — Lemari APD Pintu Masuk Laboratorium',
      unit: 'box',
      current_stock: 16,
      min_stock: 8,
      unit_price: 95000,
      expired_date: null,
      created_at: daysAgoIso(93, now),
      updated_at: daysAgoIso(4, now),
    },
    {
      id: '11111111-1111-4111-8111-000000000012',
      name: 'Master Mix PCR 2× & Kontrol Referensi',
      sku: 'LAB-OTH-002',
      brand_supplier: 'Bio-Rad / PT Sciencewerke',
      category: 'Others',
      storage_temp: 'Deep Freezer (-80°C)',
      storage_notes:
        'Ultra-Low Freezer Box #4 — Wajib alikuot dalam tabung 1.5 mL di atas es',
      unit: 'pcs',
      current_stock: 3,
      min_stock: 5,
      unit_price: 680000,
      expired_date: addMonthsDateOnly(9, now),
      created_at: daysAgoIso(80, now),
      updated_at: daysAgoIso(1, now),
    },
  ];

  const tx = (
    id: string,
    product_id: string,
    transaction_type: StockTransaction['transaction_type'],
    quantity: number,
    unit_price_at_time: number,
    notes: string,
    created_at: string,
  ): StockTransaction => ({
    id,
    product_id,
    transaction_type,
    quantity,
    unit_price_at_time,
    total_cost: quantity * unit_price_at_time,
    notes,
    created_by: DEMO_USER.id,
    created_at,
  });

  const transactions: StockTransaction[] = [
    // ======================== MONTH -2 (10 transactions) ========================
    tx('22222222-2222-4222-8222-000000000001', '11111111-1111-4111-8111-000000000001', 'IN', 20, 64000, 'Pembelian batch awal semester (harga lama)', timestampInMonth(2, 4, 9, now)),
    tx('22222222-2222-4222-8222-000000000002', '11111111-1111-4111-8111-000000000006', 'IN', 18, 80000, 'Pengadaan Etanol 70% untuk sterilisasi rutin', timestampInMonth(2, 6, 11, now)),
    tx('22222222-2222-4222-8222-000000000003', '11111111-1111-4111-8111-000000000009', 'IN', 4, 1100000, 'Restock Nutrient Agar kultur mikrobiologi', timestampInMonth(2, 8, 14, now)),
    tx('22222222-2222-4222-8222-000000000004', '11111111-1111-4111-8111-000000000011', 'IN', 15, 90000, 'Pengadaan APD sarung tangan nitril bulanan', timestampInMonth(2, 10, 10, now)),
    tx('22222222-2222-4222-8222-000000000005', '11111111-1111-4111-8111-000000000003', 'IN', 5, 405000, 'Restock syringe filter persiapan uji HPLC', timestampInMonth(2, 13, 15, now)),
    tx('22222222-2222-4222-8222-000000000006', '11111111-1111-4111-8111-000000000001', 'OUT', 6, 64000, 'Praktikum isolasi koloni bakteri minggu 2', timestampInMonth(2, 16, 13, now)),
    tx('22222222-2222-4222-8222-000000000007', '11111111-1111-4111-8111-000000000006', 'OUT', 5, 80000, 'Disinfeksi LAF dan meja kerja mikrobiologi', timestampInMonth(2, 19, 16, now)),
    tx('22222222-2222-4222-8222-000000000008', '11111111-1111-4111-8111-000000000007', 'IN', 5, 295000, 'Pengadaan NaCl Pro Analis buffer salin', timestampInMonth(2, 21, 9, now)),
    tx('22222222-2222-4222-8222-000000000009', '11111111-1111-4111-8111-000000000009', 'OUT', 2, 1100000, 'Pembuatan 60 cawan media NA untuk sampel air', timestampInMonth(2, 24, 11, now)),
    tx('22222222-2222-4222-8222-000000000010', '11111111-1111-4111-8111-000000000004', 'ADJUSTMENT', 2, 55000, '[Penyesuaian: 16 -> 14 (-2)] Stock opname akhir bulan, 2 pack rusak segel', timestampInMonth(2, 27, 16, now)),

    // ======================== MONTH -1 (11 transactions) ========================
    tx('22222222-2222-4222-8222-000000000011', '11111111-1111-4111-8111-000000000002', 'IN', 8, 140000, 'Pengadaan spuit steril 5 mL untuk sampling', timestampInMonth(1, 3, 10, now)),
    tx('22222222-2222-4222-8222-000000000012', '11111111-1111-4111-8111-000000000010', 'IN', 5, 960000, 'Restock PDA pengujian kapang & khamir', timestampInMonth(1, 5, 14, now)),
    tx('22222222-2222-4222-8222-000000000013', '11111111-1111-4111-8111-000000000008', 'IN', 12, 235000, 'Pengadaan Enzim Proteinase K ekstraksi DNA', timestampInMonth(1, 7, 11, now)),
    tx('22222222-2222-4222-8222-000000000014', '11111111-1111-4111-8111-000000000005', 'IN', 12, 160000, 'Restock Blue Tip 1000 µL steril', timestampInMonth(1, 10, 9, now)),
    tx('22222222-2222-4222-8222-000000000015', '11111111-1111-4111-8111-000000000012', 'IN', 4, 660000, 'Pembelian Master Mix PCR 2× batch penelitian', timestampInMonth(1, 12, 15, now)),
    tx('22222222-2222-4222-8222-000000000016', '11111111-1111-4111-8111-000000000003', 'OUT', 3, 420000, 'Filtrasi larutan sampel uji kromatografi', timestampInMonth(1, 15, 13, now)),
    tx('22222222-2222-4222-8222-000000000017', '11111111-1111-4111-8111-000000000006', 'OUT', 7, 85000, 'Pemakaian rutin sterilisasi alat & BSC', timestampInMonth(1, 18, 10, now)),
    tx('22222222-2222-4222-8222-000000000018', '11111111-1111-4111-8111-000000000002', 'OUT', 3, 145000, 'Sampling larutan kultur klinis tim B', timestampInMonth(1, 20, 15, now)),
    tx('22222222-2222-4222-8222-000000000019', '11111111-1111-4111-8111-000000000004', 'IN', 12, 55000, 'Restock plastik klip sampel steril', timestampInMonth(1, 22, 11, now)),
    tx('22222222-2222-4222-8222-000000000020', '11111111-1111-4111-8111-000000000011', 'OUT', 5, 95000, 'Distribusi APD ke ruang mikrobiologi & PCR', timestampInMonth(1, 25, 14, now)),
    tx('22222222-2222-4222-8222-000000000021', '11111111-1111-4111-8111-000000000005', 'ADJUSTMENT', 1, 165000, '[Penyesuaian: 13 -> 12 (-1)] Stock opname bulanan ruang molekuler', timestampInMonth(1, 27, 17, now)),

    // ======================== CURRENT MONTH (12 transactions) ========================
    tx('22222222-2222-4222-8222-000000000022', '11111111-1111-4111-8111-000000000001', 'IN', 15, 68000, 'Penerimaan rencana belanja #33333333 (Cawan Petri)', timestampInMonth(0, 0.08, 9, now)),
    tx('22222222-2222-4222-8222-000000000023', '11111111-1111-4111-8111-000000000007', 'IN', 6, 310000, 'Restock NaCl Pro Analis persiapan larutan PBS', timestampInMonth(0, 0.16, 10, now)),
    tx('22222222-2222-4222-8222-000000000024', '11111111-1111-4111-8111-000000000008', 'IN', 8, 240000, 'Tambahan Enzim Proteinase K proyek genomik', timestampInMonth(0, 0.25, 11, now)),
    tx('22222222-2222-4222-8222-000000000025', '11111111-1111-4111-8111-000000000010', 'IN', 3, 980000, 'Pengadaan PDA tambahan uji stabilitas pangan', timestampInMonth(0, 0.34, 14, now)),
    tx('22222222-2222-4222-8222-000000000026', '11111111-1111-4111-8111-000000000011', 'IN', 10, 95000, 'Restock sarung tangan nitril ukuran M', timestampInMonth(0, 0.43, 10, now)),
    tx('22222222-2222-4222-8222-000000000027', '11111111-1111-4111-8111-000000000012', 'IN', 2, 680000, 'Pengadaan Master Mix PCR 2× cadangan', timestampInMonth(0, 0.52, 13, now)),
    tx('22222222-2222-4222-8222-000000000028', '11111111-1111-4111-8111-000000000009', 'OUT', 2, 1150000, 'Pemakaian habis stok akhir Nutrient Agar batch uji', timestampInMonth(0, 0.61, 15, now)),
    tx('22222222-2222-4222-8222-000000000029', '11111111-1111-4111-8111-000000000006', 'OUT', 4, 85000, 'Pemakaian Etanol 70% sanitasi inkubator', timestampInMonth(0, 0.7, 11, now)),
    tx('22222222-2222-4222-8222-000000000030', '11111111-1111-4111-8111-000000000005', 'OUT', 2, 165000, 'Preparasi PCR amplifikasi 96-well plate', timestampInMonth(0, 0.78, 14, now)),
    tx('22222222-2222-4222-8222-000000000031', '11111111-1111-4111-8111-000000000012', 'OUT', 3, 680000, 'Running PCR sampel identifikasi isolat', timestampInMonth(0, 0.86, 16, now)),
    tx('22222222-2222-4222-8222-000000000032', '11111111-1111-4111-8111-000000000010', 'OUT', 2, 980000, 'Uji cemaran kapang sampel bahan baku', timestampInMonth(0, 0.92, 10, now)),
    tx('22222222-2222-4222-8222-000000000033', '11111111-1111-4111-8111-000000000008', 'ADJUSTMENT', 1, 240000, '[Penyesuaian: 16 -> 15 (-1)] Koreksi volume alikuot freezer -20°C', timestampInMonth(0, 0.96, 16, now)),
  ].sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );

  const restockPlans: RestockPlan[] = [
    {
      id: '33333333-3333-4333-8333-000000000001',
      product_id: '11111111-1111-4111-8111-000000000009',
      target_qty: 5,
      estimated_cost: 5750000,
      status: 'PENDING',
      created_at: hoursAgoIso(18, now),
    },
    {
      id: '33333333-3333-4333-8333-000000000002',
      product_id: '11111111-1111-4111-8111-000000000003',
      target_qty: 6,
      estimated_cost: 2520000,
      status: 'ORDERED',
      created_at: daysAgoIso(3, now),
    },
    {
      id: '33333333-3333-4333-8333-000000000003',
      product_id: '11111111-1111-4111-8111-000000000001',
      target_qty: 15,
      estimated_cost: 1020000,
      status: 'RECEIVED',
      created_at: daysAgoIso(8, now),
    },
  ];

  return { products, transactions, restockPlans };
}
