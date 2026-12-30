# LabStock — Manajemen Inventaris & Analitik Belanja Laboratorium

**LabStock** adalah aplikasi web *full-stack* yang dirancang ringkas dan langsung pakai untuk tim laboratorium internal (1–2 pengguna, tanpa layar login rumit): mencakup manajemen inventaris, pemantauan kondisi suhu penyimpanan bahan/reagen, peringatan stok cerdas, perencanaan pembelian (*restock planner*), dan analitik pengeluaran bulanan berbasis **React + TypeScript + Tailwind CSS + Recharts + Supabase PostgreSQL**.

---

## Fitur Utama

### 1. Akses Langsung untuk Tim Lab Kecil & Antarmuka Adaptif
- **Tanpa Gerbang Login Email**: Buka aplikasi dan langsung kelola stok laboratorium. Label operator ringan (default `Tim Lab`) dapat diubah langsung dari sidebar dan tersimpan di browser.
- **Desktop (`≥ 1024px`)**: Navigasi *sidebar* tetap di sisi kiri (`Dashboard`, `Daftar Stok`, `Peringatan & Belanja` dengan *badge* jumlah peringatan, `Riwayat & Analitik`), tabel inventaris 6 kolom yang dapat diurutkan (*sortable*), dan grid analitik multi-kolom.
- **Tablet (`768px – 1023px`)**: Header navigasi tab horizontal yang lapang tanpa *sidebar* sempit.
- **Mobile (`< 768px`)**: Header ringkas, *Bottom Navigation Bar* ramah ibu jari, *Floating Action Button* (`+`) untuk tambah barang cepat, dan konversi otomatis tabel menjadi **Card View** tanpa *horizontal scroll*.

### 2. Pemantauan Stok & Kondisi Suhu Penyimpanan
- Manajemen penuh barang laboratorium (`Consumable`, `Chemical`, `Medium`, `Others`) dengan SKU, merek/supplier, satuan (`pcs`, `box`, `pack`, `botol`, `mL`, `gram`, `liter`), harga satuan (IDR), nilai aset otomatis (`current_stock × unit_price`), dan tanggal kedaluwarsa.
- Klasifikasi suhu penyimpanan dengan penanda visual jelas:
  - `Suhu Ruang (15–25°C)`
  - `Suhu Pendingin / Chiller (2–8°C)`
  - `Freezer (-20°C)`
  - `Deep Freezer (-80°C)`
- Pencarian multi-kriteria (nama, SKU, supplier, catatan rak/penyimpanan) dan filter gabungan (kategori, suhu penyimpanan, status stok).

### 3. Peringatan Cerdas (*Smart Alerts*) & Ambang Batas Stok
Status setiap barang dihitung otomatis menggunakan formula konsisten di seluruh aplikasi:

| Status | Label UI | Formula |
| :--- | :--- | :--- |
| `CRITICAL` | **Habis / Kritis** | `current_stock <= 0 \|\| current_stock < min_stock` |
| `WARNING` | **Menipis** | `current_stock >= min_stock && current_stock <= min_stock * 1.25` |
| `SAFE` | **Aman** | `current_stock > min_stock * 1.25` |

Selain status stok, LabStock juga menandai bahan yang sudah kedaluwarsa (`EXPIRED`) maupun yang akan kedaluwarsa dalam ≤ 30 hari (`EXPIRING_SOON`).

### 4. Pergerakan Stok Cepat & Riwayat Harga Historis
- Aksi cepat **Barang Masuk (`IN`)**, **Pemakaian (`OUT`)**, dan **Penyesuaian / Opname (`ADJUSTMENT`)** dengan proteksi stok non-negatif.
- Setiap transaksi menyimpan `unit_price_at_time` dan `total_cost = quantity × unit_price_at_time` sehingga histori pengeluaran tetap akurat meskipun harga katalog barang berubah di masa depan.

### 5. Perencana Belanja (*Restock Planner*)
- Tambah barang kritis/menipis ke daftar rencana belanja hanya dalam 1 klik dengan rekomendasi jumlah pembelian otomatis.
- Kalkulasi *real-time* **Total Estimasi Biaya Belanja** untuk item berstatus `PENDING` dan `ORDERED`.
- Alur kerja terstruktur: `PENDING` → `ORDERED` → `RECEIVED`. Saat ditandai `RECEIVED`, stok barang bertambah otomatis dan transaksi `IN` tercatat secara atomik (terproteksi dari penerimaan ganda maupun perubahan ulang).

### 6. Analitik Interaktif (Recharts) & Ekspor Laporan (PDF & CSV)
- **KPI Ringkasan**: Total Jenis Barang, Total Nilai Aset Stok (IDR), Jumlah Item Menipis/Kritis, dan Total Pengeluaran Bulan Berjalan (dari transaksi `IN`).
- **Visualisasi Recharts**:
  - Distribusi stok & nilai aset per kategori (`Consumable`, `Chemical`, `Medium`, `Others`).
  - Tren pengeluaran belanja bulanan & *breakdown* per kategori (berdasarkan transaksi `IN`).
  - Proporsi penyimpanan berdasarkan suhu (`Suhu Ruang` vs `Suhu Pendingin / Freezer` serta rincian 4 tingkat suhu).
- **Ekspor PDF Siap Cetak (Disarankan)** & **Ekspor CSV (UTF-8 BOM)**:
  - **Laporan PDF (A4 Landscape, Kontras Tinggi)**: Dirancang rapi dan mudah dibaca untuk laporan resmi maupun cetak, lengkap dengan kop laporan, 4 kartu ringkasan KPI, tabel status berwarna kontras, baris total keseluruhan, nomor halaman, dan kolom tanda tangan penanggung jawab laboratorium (tersedia untuk Daftar Stok, Rencana Belanja, dan Analitik & Riwayat Transaksi).
  - **Data CSV (UTF-8 BOM)**: Ekspor data mentah inventaris, rencana belanja, dan riwayat transaksi siap buka di Microsoft Excel / Google Sheets.

---

## Tech Stack

- **Frontend**: React 18, TypeScript 5, Vite 6
- **Styling & Ikon**: Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React
- **Visualisasi & Laporan**: Recharts, jsPDF (`jspdf` + `jspdf-autotable`, dimuat secara *lazy* saat ekspor)
- **Backend & Database**: Supabase (`@supabase/supabase-js`, PostgreSQL, Row Level Security, PL/pgSQL RPC)

---

## Struktur Folder

```text
LabStock/
├── docs/
│   └── UI_UX_SPEC.md                      # Spesifikasi desain Clean Clinical UI & checklist QA
├── supabase/
│   ├── migrations/
│   │   └── 001_initial_schema.sql         # Tabel, index, trigger, RLS & fungsi RPC atomik
│   └── seed.sql                           # Data awal idempoten (12 produk, 33 transaksi 3 bulan, 3 rencana)
├── src/
│   ├── components/
│   │   ├── analytics/                     # Grafik Recharts & log riwayat transaksi
│   │   ├── common/                        # Badges, ConfirmDialog, EmptyState, ToastContainer
│   │   ├── dashboard/                     # KPI summary, banner peringatan prioritas & ringkasan
│   │   ├── inventory/                     # Tabel desktop, kartu mobile, form CRUD & modal stok cepat
│   │   ├── layout/                        # AppShell adaptif (Sidebar / Tablet Tabs / Bottom Nav + FAB)
│   │   └── restock/                       # Peringatan stok & Perencana Belanja (Restock Planner)
│   ├── context/
│   │   └── LabStockContext.tsx            # State global, pemilihan mode otomatis & label operator
│   ├── data/
│   │   └── seedData.ts                    # Cermin data seed TypeScript untuk Mode Lokal
│   ├── lib/
│   │   └── supabase.ts                    # Inisialisasi client Supabase & deteksi konfigurasi env
│   ├── services/
│   │   ├── repository.ts                  # Kontrak interface LabStockRepository
│   │   ├── supabaseRepository.ts          # Implementasi produksi (PostgREST + RPC)
│   │   └── demoRepository.ts              # Implementasi Mode Lokal (localStorage)
│   ├── types/
│   │   └── labstock.ts                    # Tipe domain & konstanta enum
│   ├── utils/
│   │   ├── analytics.ts                   # Agregasi KPI, kategori, belanja bulanan & suhu
│   │   ├── csvExport.ts                   # Generator & pengunduh CSV UTF-8 BOM (stok, belanja & transaksi)
│   │   ├── formatters.ts                  # Format IDR, angka & tanggal Indonesia
│   │   ├── pdfExport.ts                   # Generator laporan PDF A4 Landscape kontras tinggi (lazy jsPDF)
│   │   └── stockStatus.ts                 # Formula status stok, rekomendasi restock & kedaluwarsa
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── .env.example
├── package.json
└── vite.config.ts
```

---

## Panduan Setup Supabase (Mode Cloud / Multi-Perangkat)

LabStock tidak memerlukan akun email/password untuk penggunaan internal tim kecil. Cukup sambungkan ke database Supabase agar data tersinkronisasi antara laptop dan ponsel anggota lab.

### 1. Buat Proyek Supabase
Buat proyek baru di [Supabase Dashboard](https://supabase.com/dashboard), lalu salin **Project URL** dan **anon public key** dari menu **Project Settings → API**.

### 2. Jalankan Skema Database (`001_initial_schema.sql`)
Buka **SQL Editor** di Supabase Dashboard, salin seluruh isi file [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql), lalu klik **Run**.

Skema ini membuat:
- **3 Tabel Utama**:
  - `public.products` — dilengkapi *trigger* `trg_products_set_updated_at` untuk memperbarui `updated_at` otomatis.
  - `public.stock_transactions` — memiliki kolom generated `total_cost = quantity * unit_price_at_time` (`STORED`) dan `ON DELETE CASCADE` ke `products`. Untuk transaksi `ADJUSTMENT`, `quantity` menyimpan nilai perubahan absolut (`> 0`) dan arah penyesuaian dicatat terstruktur di `notes` (`[Penyesuaian: lama -> baru (+/-selisih)]`).
  - `public.restock_plans` — dilengkapi *trigger* `trg_restock_plans_prevent_received_mutation` agar rencana yang sudah `RECEIVED` bersifat *immutable*.
- **Row Level Security (RLS)**: Diaktifkan pada ketiga tabel dengan kebijakan akses langsung bagi tim internal (`to anon, authenticated` dengan `using (true)` / `with check (true)`). Jika suatu saat aplikasi dikembangkan ke penggunaan publik/komersial, tersedia komentar di file SQL untuk memperketat kebijakan kembali ke `to authenticated` (`auth.uid() is not null`).
- **Fungsi RPC Atomik (`SECURITY INVOKER`)**:
  - `public.record_stock_movement(p_product_id, p_transaction_type, p_quantity, p_unit_price?, p_notes?, p_adjustment_target?)` — mengunci baris produk dengan `FOR UPDATE`, mencegah stok negatif saat `OUT`, memperbarui `products.current_stock`, dan mencatat baris transaksi secara atomik.
  - `public.receive_restock_plan(p_plan_id, p_actual_unit_price?, p_notes?)` — mengunci baris rencana dan produk dengan `FOR UPDATE`, menolak penerimaan ulang jika status sudah `RECEIVED`, memperbarui status menjadi `RECEIVED`, menambah `products.current_stock`, dan mencatat transaksi `IN` secara atomik.
  - Hak eksekusi `PUBLIC` dicabut (`REVOKE EXECUTE ... FROM PUBLIC`) dan diberikan kepada peran `anon, authenticated`.

### 3. (Opsional) Masukkan Data Awal (`seed.sql`)
Untuk mengisi laboratorium contoh (12 produk lintas 4 kategori & 4 tingkat suhu penyimpanan, 33 transaksi dinamis selama 3 bulan aktif, serta 3 rencana belanja), jalankan [`supabase/seed.sql`](supabase/seed.sql) di SQL Editor. Skrip bersifat **idempoten** (`ON CONFLICT (id) DO NOTHING`) sehingga aman dijalankan berulang kali.

### 4. Konfigurasi Variabel Lingkungan (`.env`)
Salin `.env.example` menjadi `.env` di root proyek:

```bash
cp .env.example .env
```

Isi kredensial proyek Supabase Anda:

```env
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key
```

Setelah `.env` diisi dan server dimulai ulang, LabStock **otomatis aktif dalam Mode Supabase** dan langsung menampilkan data dari PostgreSQL Anda.

> **Catatan Konfigurasi Vite**: `vite.config.ts` mengatur `envPrefix: ['VITE_', 'SUPABASE_']`, sehingga `SUPABASE_URL` dan `SUPABASE_ANON_KEY` dibaca langsung oleh frontend. `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` juga didukung otomatis sebagai *fallback*.

---

## Menjalankan Secara Lokal

Prasyarat: **Node.js 18+** (disarankan Node 20/24 LTS) dan **npm**.

```bash
# 1. Pasang dependensi
npm install

# 2. Jalankan server pengembangan (http://localhost:5173)
npm run dev

# 3. Pemeriksaan tipe TypeScript
npm run typecheck

# 4. Build produksi
npm run build

# 5. Pratinjau hasil build produksi
npm run preview
```

---

## Mode Lokal Otomatis (Tanpa Setup `.env`)

Jika file `.env` belum dikonfigurasi atau kredensial Supabase masih berupa *placeholder*, LabStock **langsung membuka Dashboard dalam Mode Lokal** tanpa layar login:

1. Data awal realistis (12 produk laboratorium, histori transaksi 3 bulan, dan 3 rencana belanja) otomatis dimuat dan disimpan di `localStorage` browser Anda.
2. Seluruh fitur (CRUD produk, pergerakan stok `+`/`-`/Opname dengan validasi stok non-negatif, perencana belanja `PENDING → ORDERED → RECEIVED`, grafik Recharts, serta ekspor CSV) bekerja penuh dengan aturan bisnis yang identik dengan backend Supabase.
3. Gunakan tombol **Reset Data Awal** di sidebar/header untuk mengembalikan data contoh kapan saja, atau klik **Info Supabase** untuk melihat panduan singkat menghubungkan database cloud saat dibutuhkan.
