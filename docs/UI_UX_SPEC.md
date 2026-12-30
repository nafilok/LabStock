# LabStock — UI/UX Design Specification

**Product:** LabStock — Sistem Manajemen Inventaris & Analitik Belanja Laboratorium  
**Language:** Bahasa Indonesia (clinical/laboratory tone, IDR `Rp` currency formatting)  
**Target Devices:** Adaptive Desktop (`≥ 1024px`), Tablet (`768px–1023px`), and Mobile (`< 768px`)  
**Tech Stack:** React + TypeScript + Tailwind CSS + `lucide-react` + `recharts`

This document is the authoritative UI/UX contract for `ui-core` and `ui-analytics`, and serves as the Phase 3 Visual QA checklist.

---

## 1. Aesthetic Direction — "Clean Clinical UI"

LabStock should feel like precision laboratory instrumentation: airy, legible under fluorescent lab lighting, calm under high data density, and unmistakable when a stock or temperature condition needs action.

### 1.1 Color System & Surface Tokens

| Role | Hex | Tailwind Utility | Usage |
| :--- | :--- | :--- | :--- |
| Canvas Primary | `#F8FAFC` | `bg-slate-50` | Main application workspace background |
| Canvas Subtle | `#F1F5F9` | `bg-slate-100` | Nested inset panels, muted pills, secondary hover surfaces |
| Card / Surface | `#FFFFFF` | `bg-white` | Cards, sidebar, modals, table surfaces, sticky headers |
| Hairline Border | `#E2E8F0` | `border-slate-200` | 1px dividers, card outlines, table row separators |
| Input Border | `#CBD5E1` | `border-slate-300` | Text inputs, selects, outline buttons |
| Text Primary | `#0F172A` | `text-slate-900` | Headings, product names, KPI values |
| Text Secondary | `#334155` | `text-slate-700` | Body copy, table cell values, form labels |
| Text Muted | `#64748B` | `text-slate-500` | Subtitles, SKUs, timestamps, chart axes, helper copy |
| Brand Primary (Medical Teal) | `#0D9488` | `bg-teal-600` / `text-teal-600` | Primary CTA buttons, active nav highlight, focus ring |
| Brand Primary Hover | `#0F766E` | `hover:bg-teal-700` | Primary CTA hover state |
| Brand Primary Soft | `#F0FDFA` | `bg-teal-50 text-teal-700 border-teal-200` | Active nav background, subtle clinical accents |
| Clinical Accent (Sky) | `#0284C7` | `bg-sky-600` / `text-sky-600` | Secondary info highlights, `ORDERED` workflow accents, asset value KPI |

**Elevation & Corner Radius:**
- **Standard Card:** `bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.04)]`
- **Interactive / Hover Card:** add `hover:border-slate-300 transition-colors`
- **Modals & Popovers:** `bg-white rounded-2xl border border-slate-200 shadow-xl` over backdrop `bg-slate-900/40 backdrop-blur-[2px]`
- **Inputs & Buttons:** `rounded-lg` (`8px`), focus ring `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600`
- **Status & Metadata Pills:** `rounded-full px-2.5 py-0.5 text-xs font-medium`

### 1.2 Typography & Numeric Discipline

- **Font Stack:** `'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif` for UI; `ui-monospace, SFMono-Regular, Menlo, monospace` (`font-mono`) for SKUs.
- **Hierarchy:**
  - Page Title: `text-xl sm:text-2xl font-bold tracking-tight text-slate-900`
  - Section Heading: `text-base font-semibold text-slate-900`
  - KPI Value: `text-xl sm:text-2xl font-bold tracking-tight text-slate-900 tabular-nums`
  - Table Header: `text-[11px] font-semibold uppercase tracking-wider text-slate-500`
  - Body / Table Cell: `text-sm text-slate-700`
  - Micro Metadata / Captions: `text-xs text-slate-500`
- **Mandatory `tabular-nums`:** Apply `tabular-nums` to **every** stock quantity, minimum stock, IDR price, asset value, badge counter, and chart figure so columns align vertically and live steppers never jitter.

### 1.3 Semantic Stock Status Colors (WCAG AA Compliant)

Formula source of truth (`src/utils/stockStatus.ts`):
- `CRITICAL`: `current_stock <= 0 || current_stock < min_stock`
- `WARNING`: `current_stock >= min_stock && current_stock <= min_stock * 1.25`
- `SAFE`: `current_stock > min_stock * 1.25`

| Status | Indonesian Label | Badge Classes | Solid Indicator | Icon (`lucide-react`) |
| :--- | :--- | :--- | :--- | :--- |
| `SAFE` | **Aman** | `bg-emerald-50 text-emerald-700 border border-emerald-200` | `#10B981` (`bg-emerald-500`) | `CheckCircle2` |
| `WARNING` | **Menipis** | `bg-amber-50 text-amber-800 border border-amber-200` | `#F59E0B` (`bg-amber-500`) | `AlertTriangle` |
| `CRITICAL` (`> 0`) | **Kritis** | `bg-rose-50 text-rose-700 border border-rose-200` | `#EF4444` (`bg-rose-500`) | `AlertOctagon` |
| `CRITICAL` (`=== 0`) | **Habis** | `bg-rose-100 text-rose-800 border border-rose-300 font-semibold` | `#DC2626` (`bg-rose-600`) | `XCircle` |

> Note: `text-amber-800` on `bg-amber-50`, `text-emerald-700` on `bg-emerald-50`, and `text-rose-700`/`800` on `bg-rose-50`/`100` all exceed WCAG AA 4.5:1 contrast.

**Expiry Secondary Tag (only shown when `expired_date` is set and expiring/expired):**
- Expired: `bg-rose-100 text-rose-800 border border-rose-200` + `CalendarX2` (`Kedaluwarsa`)
- Expiring `≤ 30 hari`: `bg-amber-50 text-amber-800 border border-amber-200` + `CalendarClock` (`Exp ≤30h`)
- Normal (`> 30 hari`): plain `text-xs text-slate-500` (`Exp DD MMM YYYY`)

### 1.4 Storage Temperature Visual Badges

Exact match to `StorageTemp` enum values:

| Enum Value (`storage_temp`) | Compact Label (Mobile/Tight) | Badge Classes | Icon (`lucide-react`) | Chart Hex |
| :--- | :--- | :--- | :--- | :--- |
| `Suhu Ruang (15–25°C)` | `Ruang 15–25°C` | `bg-amber-50/80 text-amber-800 border border-amber-200/90` | `Sun` (`text-amber-600`) | `#F59E0B` |
| `Suhu Pendingin / Chiller (2–8°C)` | `Chiller 2–8°C` | `bg-sky-50 text-sky-700 border border-sky-200` | `ThermometerSnowflake` (`text-sky-600`) | `#0EA5E9` |
| `Freezer (-20°C)` | `Freezer -20°C` | `bg-blue-50 text-blue-700 border border-blue-200` | `Snowflake` (`text-blue-600`) | `#2563EB` |
| `Deep Freezer (-80°C)` | `Deep -80°C` | `bg-indigo-50 text-indigo-800 border border-indigo-200` + bold `-80°C` accent | `Snowflake` (`text-indigo-600`) | `#4F46E5` |

### 1.5 Category & Transaction Badges

**Product Categories (`ProductCategory`):**

| Category | Badge Classes | Icon (`lucide-react`) | Chart Hex |
| :--- | :--- | :--- | :--- |
| `Consumable` | `bg-teal-50 text-teal-700 border border-teal-200` | `Package` | `#0D9488` |
| `Chemical` | `bg-violet-50 text-violet-700 border border-violet-200` | `FlaskConical` | `#7C3AED` |
| `Medium` | `bg-cyan-50 text-cyan-700 border border-cyan-200` | `TestTubes` | `#0891B2` |
| `Others` | `bg-slate-100 text-slate-700 border border-slate-200` | `Boxes` | `#64748B` |

**Transaction Types (`TransactionType`):**
- `IN` (**Masuk / Restock**): `bg-emerald-50 text-emerald-700 border border-emerald-200` + `ArrowDownLeft`
- `OUT` (**Pemakaian**): `bg-rose-50 text-rose-700 border border-rose-200` + `ArrowUpRight`
- `ADJUSTMENT` (**Penyesuaian**): `bg-sky-50 text-sky-700 border border-sky-200` + `SlidersHorizontal`

**Restock Plan Statuses (`RestockStatus`):**
- `PENDING` (**Menunggu**): `bg-amber-50 text-amber-800 border border-amber-200` + `Clock`
- `ORDERED` (**Dipesan**): `bg-sky-50 text-sky-700 border border-sky-200` + `Truck`
- `RECEIVED` (**Diterima**): `bg-emerald-50 text-emerald-700 border border-emerald-200` + `CheckCircle2`

---

## 2. Adaptive Layout & Breakpoint Contract

### 2.1 Primary Navigation Structure (4 Destinations)

| View ID | Desktop & Tablet Label | Mobile Bottom Nav Label | Lucide Icon | Badge |
| :--- | :--- | :--- | :--- | :--- |
| `dashboard` | `Dashboard` | `Ringkasan` | `LayoutDashboard` | — |
| `inventory` | `Daftar Stok` | `Stok` | `Package` | — |
| `alerts` | `Peringatan & Belanja` | `Belanja` | `ShoppingCart` | Count of `CRITICAL + WARNING` items (`> 0`) in rose pill `bg-rose-600 text-white` |
| `analytics` | `Riwayat & Analitik` | `Analitik` | `BarChart3` | — |

### 2.2 Desktop (`≥ 1024px`, `lg:`)

- **Shell:** Flex row (`min-h-screen bg-slate-50`).
- **Fixed Left Sidebar (`hidden lg:flex lg:flex-col w-64 shrink-0 sticky top-0 h-screen bg-white border-r border-slate-200`):**
  - **Brand Header (`h-16 px-5 flex items-center gap-3 border-b border-slate-100`):** Medical teal rounded square (`w-9 h-9 rounded-lg bg-teal-600 text-white flex items-center justify-center`) with `FlaskConical` icon, wordmark `LabStock` (`font-bold text-slate-900 tracking-tight`), micro-subtitle `Inventaris & Analitik Lab`.
  - **Nav Stack (`flex-1 p-3 space-y-1`):** 4 full-width buttons (`px-3 py-2.5 rounded-lg text-sm flex items-center justify-between`). Active: `bg-teal-50 text-teal-700 font-semibold border border-teal-200/60`. Inactive: `text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium`.
  - **Bottom Account & Mode Card (`p-3 border-t border-slate-200`):** Compact rounded panel (`bg-slate-50 rounded-xl p-3 border border-slate-200/80`) showing:
    - Mode pill: `Mode Demo` (`bg-amber-50 text-amber-800 border-amber-200`) or `Supabase Live` (`bg-emerald-50 text-emerald-700 border-emerald-200` with live dot).
    - User email/name (`truncate text-xs font-medium text-slate-700`).
    - Compact actions: `Keluar` (returns to Auth screen / signs out) and, in Demo mode, subtle `Reset Demo` button.
- **Main Workspace (`flex-1 min-w-0`):** Centered container `max-w-7xl mx-auto px-6 xl:px-8 py-6 space-y-6`.
- **Grids:** 4-column KPI strip (`lg:grid-cols-4`), interactive sortable table on `Daftar Stok`, 2-column analytics grid (`lg:grid-cols-2`, with full-width primary spending chart or clean 2–3 card balanced composition).

### 2.3 Tablet (`768px – 1023px`, `md:`)

- **No squished sidebar:** Left sidebar stays `hidden lg:flex`.
- **Sticky Top Navigation Bar (`hidden md:block lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200`):**
  - Top row (`h-14 px-5 flex items-center justify-between`): LabStock brand on left; mode pill + user label + `Keluar` button on right.
  - Tab bar row (`px-5 flex items-center gap-1 border-t border-slate-100`): 4 horizontal tabs with icon, label, alert badge, and `border-b-2 border-teal-600 text-teal-700` active indicator.
- **Workspace:** `max-w-5xl mx-auto px-5 py-5 space-y-5`, 2-column KPI grid (`md:grid-cols-2`), horizontal-scroll-safe table or clean compact table layout.

### 2.4 Mobile (`< 768px`)

- **Zero Horizontal Overflow Rule (Strict):** Across ALL 4 views and ALL modals, `document.documentElement.scrollWidth <= window.innerWidth` at `390px` width. Never render raw wide HTML tables on `< 768px`.
- **Compact Sticky Top Header (`md:hidden sticky top-0 z-30 h-14 px-4 bg-white/95 backdrop-blur border-b border-slate-200 flex items-center justify-between`):**
  - Left: Compact teal logo mark + `LabStock` + current page title or compact mode pill (`Demo` / `Live`).
  - Right: Compact `Reset Demo` (if demo, icon button) and `Keluar` icon button (`min-h-[40px] min-w-[40px]`).
- **Workspace Content Padding:** `px-4 pt-4 pb-24 space-y-4` — `pb-24` (`96px`) guarantees full scroll clearance past both the `h-16` bottom bar and the FAB.
- **Fixed Bottom Navigation Bar (`md:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-white/95 backdrop-blur border-t border-slate-200 grid grid-cols-4 pb-[env(safe-area-inset-bottom)]`):**
  - Each tab is a full-cell button (`flex flex-col items-center justify-center gap-1 min-h-[48px] relative`).
  - Active: `text-teal-600 font-semibold` with subtle top `2px` teal indicator pill (`w-8 h-0.5 bg-teal-600 rounded-full absolute top-0`).
  - Inactive: `text-slate-500`.
  - Alert counter badge anchored cleanly to top-right of the `Belanja` icon (`-top-1 -right-2.5 min-w-[18px] h-[18px] px-1 text-[10px]`).
- **Floating Action Button (FAB):**
  - Visible on `Daftar Stok` and `Dashboard` (`md:hidden fixed bottom-20 right-4 z-30 h-14 w-14 rounded-full bg-teal-600 hover:bg-teal-700 active:scale-95 text-white shadow-lg shadow-teal-600/30 flex items-center justify-center transition-transform`).
  - `aria-label="Tambah Barang Baru"`, contains `Plus` (`w-6 h-6`).
  - Placed strictly at `bottom-20 right-4` (`80px` from bottom = `16px` gap above `h-16` bottom nav).

---

## 3. View & Component Interaction Specifications

### 3.1 Auth Screen & Interactive Demo Entry

- **Layout:** Centered clinical workspace (`min-h-screen bg-slate-50 flex items-center justify-center p-4`).
  - Desktop (`lg:`): Split 2-column card (`max-w-4xl w-full grid lg:grid-cols-5 rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-white`):
    - Left brand panel (`lg:col-span-2 bg-gradient-to-br from-teal-700 via-teal-800 to-slate-900 text-white p-8 flex flex-col justify-between`): LabStock logo, headline *"Kendali Penuh Inventaris & Anggaran Lab"*, 3 concise capability bullets (Suhu Penyimpanan 4-Level, Peringatan Stok Kritis Otomatis, Analitik Pengeluaran IDR).
    - Right auth panel (`lg:col-span-3 p-6 sm:p-8`): Mode switcher (`Masuk` / `Daftar Akun`), Email & Password fields, show/hide password toggle, primary medical teal submit button.
  - Mobile: Compact LabStock header directly above the white card.
- **Demo Mode Callout (Always Accessible, Transparent Status):**
  - Divider `atau` followed by a clear secondary button: **`Coba Mode Demo Interaktif`** (`w-full py-2.5 px-4 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 font-semibold text-sm flex items-center justify-center gap-2`).
  - When `!isSupabaseConfigured`: Display a calm informational badge/banner (`bg-sky-50 border border-sky-200 text-sky-800 rounded-xl p-3 text-xs`) explaining: *"Konfigurasi Supabase belum aktif di environment ini. Gunakan Mode Demo Interaktif untuk mencoba seluruh fitur dengan data sampel laboratorium lokal."* Disable or clearly note Supabase login inputs when unconfigured so users never hit confusing network errors.

### 3.2 Dashboard (`Ringkasan`)

1. **Header Row:** Title `Dashboard Laboratorium`, date subtitle in Indonesian (`Kamis, ...`), and desktop quick buttons (`+ Tambah Barang`, `Ekspor CSV`).
2. **4 KPI Cards (`grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-4`):**
   - **Total Jenis Barang:** Count (`tabular-nums`), subtext `X cold storage`. Icon: `Package` in `bg-teal-50 text-teal-600`.
   - **Total Nilai Aset Stok:** `formatIDR` (on narrow mobile `< 400px` use `text-lg` or `formatCompactIDR` with full `formatIDR` in subtitle so it never overflows card width!). Icon: `Wallet` in `bg-sky-50 text-sky-600`.
   - **Stok Menipis / Kritis:** Combined count, subtext `X Kritis · Y Menipis` in colored micro-labels. Clicking navigates to `Peringatan & Belanja`. Icon: `AlertTriangle` in `bg-rose-50 text-rose-600` (or emerald if `0`).
   - **Pengeluaran Bulan Ini:** Total IDR from `'IN'` transactions in the current month, subtext `X transaksi restock`. Clicking navigates to `Riwayat & Analitik`. Icon: `TrendingUp` in `bg-indigo-50 text-indigo-600`.
3. **Priority Alerts Banner:**
   - Displayed directly beneath the KPI grid whenever `CRITICAL + WARNING > 0`.
   - Visual framing: White card with left `4px` rose accent strip (`border-l-4 border-l-rose-500 border border-slate-200 rounded-xl overflow-hidden`).
   - Header (`px-4 py-3 bg-rose-50/50 border-b border-slate-100 flex items-center justify-between`): Title `Peringatan Stok Prioritas`, count pills (`X Kritis`, `Y Menipis`), link `Kelola Semua →`.
   - Items list (sorted: `Habis` → `Kritis` → `Menipis`, capped at 5 rows on Dashboard):
     - Shows status badge, product name, compact temperature badge, `current_stock / min_stock unit` (`tabular-nums`).
     - Right-side 1-click action:
       - If NO active (`PENDING` or `ORDERED`) restock plan exists for this product: button **`+ Rencana Belanja`** (`bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium px-3 py-1.5 rounded-lg min-h-[36px]`), immediately creates a `PENDING` plan using `getSuggestedRestockQty` + toast feedback.
       - If an active plan ALREADY exists: clean pill **`Sudah di Rencana`** (`bg-slate-100 text-slate-600 border border-slate-200 text-xs font-medium px-2.5 py-1.5 rounded-lg flex items-center gap-1` with `Check` icon).
   - If `CRITICAL + WARNING === 0`: Compact positive banner (`bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 flex items-center gap-3`) saying *"Semua stok laboratorium berada pada level aman."*
4. **Quick Insights Row (`grid-cols-1 lg:grid-cols-2 gap-5`):**
   - Mini preview of **Tren Pengeluaran Bulanan** and **Proporsi Suhu Penyimpanan** (or **Kategori Stok**), each with a header link `Lihat Analitik →`.

### 3.3 Daftar Stok (`Inventory`)

1. **Toolbar Card:**
   - Search box (`Cari nama, SKU, supplier, atau lokasi...`) with leading `Search` icon and trailing clear `X` button.
   - 3 clean filter dropdowns (grid on mobile `grid-cols-1 sm:grid-cols-3`, inline flex on desktop):
     - `Kategori` (`Semua`, `Consumable`, `Chemical`, `Medium`, `Others`)
     - `Suhu Penyimpanan` (`Semua`, plus 4 exact `StorageTemp` strings)
     - `Status Stok` (`Semua`, `Kritis / Habis`, `Menipis`, `Aman`)
   - Result summary line (`Menampilkan X dari Y barang`) + `Reset Filter` link when filtered + `Ekspor CSV` button (`Download` icon) + desktop `+ Tambah Barang` primary teal button.
2. **Desktop Interactive Sortable Table (`hidden md:block`):**
   - Sortable headers (toggle `asc`/`desc` with active teal icon): `Produk`, `Kategori`, `Penyimpanan`, `Stok`, `Nilai Aset`.
   - Columns:
     - **Produk:** Name (`font-semibold text-slate-900`), SKU (`font-mono text-xs text-slate-500`), Brand/Supplier, and Expiry badge (if expiring/expired).
     - **Kategori:** Category pill badge.
     - **Penyimpanan:** Temperature visual badge + `storage_notes` (`text-xs text-slate-500 mt-1 line-clamp-1`, full text in `title`).
     - **Stok & Status:** Status badge + `current_stock unit` (`font-semibold tabular-nums`) vs `Min: min_stock` + `4px` horizontal progress bar (`w-24 bg-slate-100 rounded-full overflow-hidden`, fill colored by status).
     - **Harga & Nilai:** `formatIDR(unit_price) / unit` (muted) + `formatIDR(current_stock * unit_price)` (`font-semibold text-slate-900 tabular-nums`).
     - **Aksi:** Inline compact group:
       - `-` button (`w-8 h-8 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100`, **disabled** when `current_stock === 0` with `opacity-40 cursor-not-allowed`, `title="Catat Pemakaian"`).
       - `+` button (`w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100`, `title="Catat Restock"`).
       - `Edit` icon button (`Pencil`, `w-8 h-8 rounded-lg text-slate-600 hover:bg-slate-100`).
       - `Hapus` icon button (`Trash2`, `w-8 h-8 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50`).
3. **Mobile Automatic Card View (`md:hidden`, `space-y-3`):**
   - Each product renders as a structured clinical card (`bg-white rounded-xl border border-slate-200 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]`):
     - **Row 1 (Identity & Status):** Product Name (`text-[15px] font-semibold text-slate-900 leading-snug`) on left + Stock Status Badge (`shrink-0`) on right. Below name: SKU (`font-mono text-xs`) · Brand/Supplier (`text-xs text-slate-500`).
     - **Row 2 (Badges & Storage Notes):** `flex flex-wrap gap-1.5 mt-2.5` containing Category badge, Temperature badge, and optional Expiry badge. Below badges (if `storage_notes`): `MapPin` icon + note text (`text-xs text-slate-500 mt-1.5`).
     - **Row 3 (Stock Ratio & Valuation):** `grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-slate-100`:
       - Left: Label `Stok / Min`, value **`{current_stock} / {min_stock} {unit}`** (`text-sm font-bold tabular-nums`), plus `4px` status progress bar (`mt-1.5`).
       - Right (`text-right`): Label `Harga · Nilai Aset`, unit price (`text-xs text-slate-500 tabular-nums`), and bold asset value (`text-sm font-bold text-slate-900 tabular-nums`).
     - **Row 4 (Touch-Friendly Action Bar):** `flex items-center gap-2 mt-3.5 pt-3 border-t border-slate-100`:
       - **`-` Pakai** (`flex-1 min-h-[42px] rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-semibold text-sm flex items-center justify-center gap-1.5 active:scale-[0.98]`, strictly `disabled` & `opacity-40` when `current_stock === 0`).
       - **`+` Restock** (`flex-1 min-h-[42px] rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold text-sm flex items-center justify-center gap-1.5 active:scale-[0.98]`).
       - **`Edit`** (`min-h-[42px] min-w-[42px] px-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 flex items-center justify-center`, `aria-label="Edit barang"`).
       - **`Hapus`** (`min-h-[42px] min-w-[42px] rounded-lg bg-white border border-slate-200 text-slate-400 hover:text-rose-600 flex items-center justify-center`, `aria-label="Hapus barang"`).

### 3.4 Quick `+` (Restock) & `-` (Pemakaian) Stock Movement Modal

- Triggered from table or mobile card `+` / `-` buttons (and supports switching to `Penyesuaian / Opname` tab inside the modal).
- **Modal Structure:** Centered dialog on `sm+` (`max-w-md w-full`), clean bottom-aligned sheet on `< sm` (`rounded-t-2xl sm:rounded-2xl`).
- **Contents:**
  1. Product header: Product name, current stock pill (`Stok saat ini: X unit`), temperature badge.
  2. Mode segmented tabs: `+ Restock (IN)` (emerald active), `- Pemakaian (OUT)` (rose active, disabled if `current_stock === 0`), `Penyesuaian` (sky active).
  3. **Quick Quantity Chips:** Fast 1-tap presets (`1`, `2`, `5`, `10` — for `OUT`, disable chips exceeding `current_stock`) + custom numeric input (`text-lg font-semibold tabular-nums`).
  4. **Live Stock Preview Card (`bg-slate-50 border border-slate-200 rounded-xl p-3.5`):**
     - Visual before → after counter: `{current_stock} {unit}` `→` **`{projected_stock} {unit}`** (`tabular-nums`) with live resulting status badge (`Menipis → Aman`).
     - Shows `Harga Satuan Saat Transaksi` (pre-filled with `product.unit_price`, editable for `IN`) and live **`Total Nilai Transaksi`** (`formatIDR(qty * price)`).
  5. Optional `Catatan` field (`placeholder="Contoh: Pemakaian praktikum biokimia / PO #104"`).
  6. Submit button colored semantically (Emerald for `IN`, Rose for `OUT`, Teal for `ADJUSTMENT`), disabled when quantity is invalid or `OUT` exceeds `current_stock`.
- **Feedback:** Immediate non-blocking **Toast Notification** confirming exact delta and resulting stock (e.g., `"Pemakaian -2 box Sarung Tangan Nitril dicatat (Sisa: 8 box)"`).

### 3.5 Add / Edit Product Modal & Delete Confirmation

- **Product Form Modal:** `max-w-2xl w-full max-h-[90vh] flex flex-col rounded-2xl` with sticky header, scrollable 2-column form body (`grid-cols-1 sm:grid-cols-2 gap-4`), and sticky footer (`Batal` + `Simpan Barang`).
- Temperature selector should clearly display all 4 exact `StorageTemp` options with their temperature ranges.
- Numeric inputs (`current_stock`, `min_stock`, `unit_price`) disallow negatives (`min={0}`) and show live computed `Estimasi Nilai Aset` and `Status Stok` preview inside the form.
- **Delete Confirmation Modal:** Compact `max-w-sm` dialog naming the product and warning that associated transactions/restock plans will also be removed, with `Batal` and rose `Hapus Barang` button.

### 3.6 Peringatan & Belanja (`Alerts & Restock Planner`)

1. **Prominent Top Cost Summary Card (Sticky on desktop or anchored top of view):**
   - Clean clinical highlight card (`bg-gradient-to-r from-teal-700 to-teal-800 text-white rounded-2xl p-5 shadow-sm` OR crisp white card with teal top/left accent `bg-white border-2 border-teal-600/25 rounded-2xl p-5` — prefer **high-craft clinical white + teal accent** or **deep medical teal** with crystal-clear contrast):
     - Primary KPI: **`Total Estimasi Biaya Belanja`** (sum of `estimated_cost` for active `PENDING` + `ORDERED` plans) in large `tabular-nums` IDR (`text-2xl sm:text-3xl font-bold`).
     - Breakdown pills: `Menunggu (PENDING): X item · Rp ...` | `Dipesan (ORDERED): Y item · Rp ...` | `Diterima: Z item`.
     - Right-side CTA: **`Ekspor Rencana CSV`** (`Download` icon).
2. **Urgent Alerts Section (`Perlu Perhatian`):**
   - Lists all `CRITICAL` and `WARNING` products sorted by severity.
   - Displays current vs min stock, suggested order qty (`getSuggestedRestockQty`), estimated line cost, and 1-click **`+ Rencana Belanja`** button (switches to **`Sudah di Rencana`** badge once added).
3. **Restock Planner List (`Rencana Belanja`):**
   - Filter pills: `Semua`, `Menunggu`, `Dipesan`, `Diterima` + button `+ Tambah Manual` (allows planning restock for any product, even if currently `SAFE`).
   - Each Restock Card / Row displays:
     - Product name, category & temperature micro-badges, current stock context (`Stok: 2 / min 5 botol`).
     - **3-Step Workflow Stepper:** `Menunggu (PENDING)` → `Dipesan (ORDERED)` → `Diterima (RECEIVED)` with active step highlighted and completed steps checked.
     - **Inline Target Qty Stepper** (active when `PENDING` or `ORDERED`): Touch-friendly `−` (`min-w-[36px] min-h-[36px]`), editable numeric input, `+` (`min-w-[36px] min-h-[36px]`) + unit label. Adjusting qty immediately recalculates line `estimated_cost` and updates the top **Total Estimasi Biaya Belanja**.
     - **Action Buttons:**
       - When `PENDING`: `Tandai Dipesan` (sky outline/solid), `Terima Barang` (emerald), `Hapus` (trash icon).
       - When `ORDERED`: **`Terima Barang`** (primary emerald button with `PackageCheck` icon), `Hapus`.
       - When `RECEIVED`: Locked emerald completion indicator (`Diterima & Masuk Stok`).
4. **Receive Confirmation Modal (`Konfirmasi Penerimaan Barang`):**
   - Explicitly informs the user: *"Menandai rencana belanja ini sebagai **Diterima (RECEIVED)** akan secara otomatis menambahkan **+{target_qty} {unit}** ke stok **{product.name}** dan mencatat transaksi **Restock (IN)** di riwayat & analitik pengeluaran."*
   - Editable `Harga Satuan Aktual (IDR)` (default `product.unit_price`), live total cost display, optional `Catatan Penerimaan`, and confirm button `Konfirmasi & Perbarui Stok`.

### 3.7 Riwayat & Analitik (`History & Spending Analytics`)

1. **Analytics Chart Grid (`grid-cols-1 lg:grid-cols-2 gap-5`):**
   - **Chart 1 — Tren Pengeluaran Bulanan (Full-width `lg:col-span-2` or prominent card):**
     - Recharts `BarChart` showing monthly spending from `'IN'` transactions across active months (3–6 months).
     - Toggle pill in card header: `Total Bulanan` vs `Per Kategori` (stacked bars using exact Section 1.5 Category hex colors).
     - Grid: `<CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />`.
     - Y-Axis: `formatCompactIDR` (`Rp 2,5 jt`), `fontSize={12}`, `fill="#64748B"`, `axisLine={false}`, `tickLine={false}`.
     - Custom Tooltip: crisp white elevated card (`bg-white border border-slate-200 rounded-xl shadow-lg p-3 text-xs`) with formatted full IDR (`formatIDR`) and `tabular-nums`.
   - **Chart 2 — Distribusi Stok & Nilai Aset per Kategori:**
     - Recharts `BarChart` (horizontal or vertical) or Donut `PieChart` with interactive metric switcher (`Nilai Aset (IDR)` vs `Jumlah Item / Unit`), using exact Category hex palette (`#0D9488`, `#7C3AED`, `#0891B2`, `#64748B`) and structured below-chart legend table showing exact numbers (never overlapping pie leader-line labels!).
   - **Chart 3 — Proporsi Suhu Penyimpanan:**
     - Top summary bar comparing **Suhu Ruang** vs **Cold Storage (Chiller / Freezer / Deep Freezer)** percentages (`isColdStorage`), paired with a Recharts Donut `PieChart` (innerRadius `55%`, outerRadius `80%`, `paddingAngle={3}`) showing all 4 exact temperature tiers with Section 1.4 colors (`#F59E0B`, `#0EA5E9`, `#2563EB`, `#4F46E5`) and a crisp side/bottom legend list with item counts & `%`.
   - **Strict Recharts Responsiveness Rules:**
     - Every chart parent container MUST have `min-w-0` and an explicit fixed height wrapper (e.g., `h-[260px] sm:h-[300px] w-full`) around `<ResponsiveContainer width="100%" height="100%">`.
     - Never render pie slice outer text labels on mobile — always use a responsive flex/grid legend beneath the chart plus hover/tap tooltip.
     - Keep X-axis month ticks concise (`Okt 26`, `Nov 26`, `Des 26`) so ticks never collide at `390px`.
2. **Riwayat Transaksi Stok (Transaction History Log):**
   - Filter bar: Search by product/notes + Type segmented filter (`Semua`, `Masuk (IN)`, `Keluar (OUT)`, `Penyesuaian`).
   - **Desktop Table (`hidden md:block`):** Columns `Waktu`, `Produk`, `Tipe`, `Jumlah`, `Harga Satuan`, `Total Biaya`, `Catatan`. Quantities prefixed `+` (emerald) for `IN`, `-` (rose) for `OUT`, `±` (sky) for `ADJUSTMENT`, all `tabular-nums`.
   - **Mobile Cards (`md:hidden`):** Compact 3-line cards (Row 1: Product name + Type badge; Row 2: Delta qty + Total IDR `tabular-nums`; Row 3: Timestamp + Notes).

### 3.8 Toast Notifications, Loading, Empty & Error States

- **Toasts:** Max 3 stacked, auto-dismiss `3500ms` with manual `X` close.
  - Desktop: `fixed top-5 right-5 z-50 w-80`
  - Mobile: `fixed top-16 inset-x-4 z-50` (clear of both sticky header and bottom nav!).
- **Loading State:** Neutral clinical skeleton pulse cards/rows matching layout geometry (`bg-slate-200/70 animate-pulse rounded-lg`).
- **Empty States:** Centered dashed-border clinical box (`border border-dashed border-slate-300 rounded-xl p-8 text-center`) with muted Lucide icon (`w-10 h-10 text-slate-300`), clear Indonesian heading + subtext, and single recovery CTA (e.g., `Reset Filter` or `+ Tambah Barang Pertama`).
- **Error Banner:** Dismissible `bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-3 text-sm` with `AlertCircle` icon and `Coba Lagi` button.

---

## 4. Accessibility & Micro-Interaction Checklist

- Contrast: All text and status badges meet WCAG AA (`≥ 4.5:1`).
- Touch Targets: Mobile interactive elements (`+`, `-`, Edit, Delete, Bottom Nav, FAB, Stepper buttons) are minimum `40px × 40px` (`42px–48px` preferred).
- Semantics & ARIA:
  - Icon-only buttons MUST include `aria-label` (in Indonesian) and `title`.
  - Modals MUST use `role="dialog" aria-modal="true"`, close on `Escape` and backdrop click, and trap/return focus cleanly.
  - Disabled `-` buttons at `current_stock === 0` MUST set real HTML `disabled` attribute (not just CSS opacity).
- Motion: Subtle, clinical transitions (`150ms–200ms ease-out`). No gratuitous bounce or flashy animations.

---

## 5. Phase 3 Visual QA & UI/UX Peer Review Checklist

Used during live browser inspection at **Desktop (`1440×900`)**, **Tablet (`768×1024`)**, and **Mobile (`390×844`)**.

### A. Desktop Inspection (`1440×900`)
- [ ] Auth screen renders cleanly with Email/Password form + transparent Demo Mode entry.
- [ ] Fixed `256px` left sidebar displays branding, 4 nav items, live rose alert counter badge, and bottom mode/account card with zero clipping.
- [ ] Dashboard KPI grid displays 4 balanced cards with aligned `tabular-nums` and valid IDR formatting (`Rp ...`).
- [ ] Priority Alerts Banner cleanly separates `Habis`/`Kritis` vs `Menipis`, 1-click `+ Rencana Belanja` updates state to `Sudah di Rencana` immediately with toast.
- [ ] Daftar Stok sortable table displays all columns cleanly, Temperature & Category badges are visually distinct and legible, `-` button is disabled when `current_stock === 0`.
- [ ] Quick `+`/`-` modal shows live stock & status preview, enforces `OUT <= current_stock`, logs transaction, and updates KPIs/alerts.
- [ ] Restock Planner displays sticky/prominent **Total Estimasi Biaya Belanja**, inline qty stepper updates totals live, and `Terima Barang` shows confirmation modal before incrementing stock + logging `'IN'`.
- [ ] Analytics charts (Monthly Spending, Category Distribution, Storage Temperature Proportion) render crisp axes, IDR tooltips, and non-overlapping legends; Transaction History table displays live updates.
- [ ] CSV export buttons trigger clean downloads for both Inventory and Restock Plans.

### B. Mobile Inspection (`390×844`)
- [ ] **Zero horizontal overflow** (`document.documentElement.scrollWidth <= window.innerWidth`) verified on Dashboard, Daftar Stok, Peringatan & Belanja, and Riwayat & Analitik.
- [ ] Compact sticky top header (`h-14`) and fixed Bottom Navigation Bar (`h-16`) align cleanly with active states and readable alert badge.
- [ ] FAB (`+`) sits cleanly at `bottom-20 right-4` with zero overlap against bottom nav or last list item (verified by scrolling to bottom).
- [ ] Daftar Stok renders in Card View showing name, category badge, temperature badge + storage notes, stock status & `stock/min` ratio, unit price & asset value, and touch-friendly `≥ 40px` `+`, `-` (disabled at 0), and Edit buttons.
- [ ] All modals (Add/Edit Product, Quick Stock Movement, Receive Confirmation) fit within `390×844` with scrollable body and accessible submit buttons.
- [ ] Recharts charts on `390×844` have zero clipped/overlapping axis ticks or legends and readable tap tooltips.
- [ ] Toast notifications appear cleanly below top header and never collide with bottom nav.

### C. Screenshot Evidence Protocol (Phase 3)
- Capture desktop (`1440×900`) and mobile (`390×844`) screenshots under `<appData>/brain/<conversation-id>/`.
- Report screenshots on the swarm board using the format: `Screenshot: <absolute path> | <max 10 words describing what was verified/changed>`.
