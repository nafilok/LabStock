import { useEffect, useMemo, useState } from 'react';
import {
  Filter,
  Package,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { useLabStock } from '../../context/LabStockContext';
import {
  PRODUCT_CATEGORIES,
  STORAGE_TEMPS,
  type Product,
  type ProductCategory,
  type StockStatus,
  type StorageTemp,
  type TransactionType,
} from '../../types/labstock';
import { exportInventoryToCsv } from '../../utils/csvExport';
import { exportInventoryToPdf } from '../../utils/pdfExport';
import { formatIDR } from '../../utils/formatters';
import {
  getProductAssetValue,
  getStockStatus,
  isColdStorage,
} from '../../utils/stockStatus';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { ExportMenu } from '../common/ExportMenu';
import { ProductCardList } from './ProductCardList';
import {
  ProductTable,
  type SortDirection,
  type SortField,
} from './ProductTable';
import { QuickStockModal } from './QuickStockModal';

export interface InventoryPageProps {
  initialStatusFilter?: 'ALL' | 'CRITICAL' | 'WARNING' | 'SAFE';
  highlightProductId?: string | null;
  onOpenAddProduct: () => void;
  onEditProduct: (product: Product) => void;
}

type CategoryFilter = 'ALL' | ProductCategory;
type TempFilter = 'ALL' | 'COLD_ALL' | StorageTemp;
type StatusFilter = 'ALL' | StockStatus;

const STATUS_SEVERITY_ORDER: Record<StockStatus, number> = {
  CRITICAL: 0,
  WARNING: 1,
  SAFE: 2,
};

export function InventoryPage({
  initialStatusFilter = 'ALL',
  highlightProductId = null,
  onOpenAddProduct,
  onEditProduct,
}: InventoryPageProps) {
  const { products, operatorName, loading, mutating, deleteProduct, addToast } =
    useLabStock();

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');
  const [tempFilter, setTempFilter] = useState<TempFilter>('ALL');
  const [statusFilter, setStatusFilter] =
    useState<StatusFilter>(initialStatusFilter);

  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  const [quickStockTarget, setQuickStockTarget] = useState<{
    product: Product;
    type: TransactionType;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  useEffect(() => {
    setStatusFilter(initialStatusFilter);
  }, [initialStatusFilter]);

  useEffect(() => {
    if (highlightProductId) {
      // Ensure the highlighted product is visible even if filters were previously set
      setSearchQuery('');
      setCategoryFilter('ALL');
      setTempFilter('ALL');
      setStatusFilter('ALL');
    }
  }, [highlightProductId]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    categoryFilter !== 'ALL' ||
    tempFilter !== 'ALL' ||
    statusFilter !== 'ALL';

  const handleResetFilters = () => {
    setSearchQuery('');
    setCategoryFilter('ALL');
    setTempFilter('ALL');
    setStatusFilter('ALL');
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const filteredAndSortedProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = products.filter((product) => {
      if (categoryFilter !== 'ALL' && product.category !== categoryFilter) {
        return false;
      }

      if (tempFilter === 'COLD_ALL') {
        if (!isColdStorage(product.storage_temp)) return false;
      } else if (tempFilter !== 'ALL' && product.storage_temp !== tempFilter) {
        return false;
      }

      if (statusFilter !== 'ALL') {
        const status = getStockStatus(product.current_stock, product.min_stock);
        if (status !== statusFilter) return false;
      }

      if (q) {
        const haystack = [
          product.name,
          product.sku ?? '',
          product.brand_supplier ?? '',
          product.storage_notes ?? '',
          product.category,
          product.storage_temp,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    const dir = sortDirection === 'asc' ? 1 : -1;

    return [...filtered].sort((a, b) => {
      let cmp = 0;

      switch (sortField) {
        case 'name':
          cmp = a.name.localeCompare(b.name, 'id');
          break;
        case 'category':
          cmp = a.category.localeCompare(b.category, 'id');
          break;
        case 'storage_temp':
          cmp =
            STORAGE_TEMPS.indexOf(a.storage_temp) -
            STORAGE_TEMPS.indexOf(b.storage_temp);
          break;
        case 'current_stock':
          cmp = a.current_stock - b.current_stock;
          break;
        case 'unit_price':
          cmp = a.unit_price - b.unit_price;
          break;
        case 'asset_value':
          cmp = getProductAssetValue(a) - getProductAssetValue(b);
          break;
        case 'status': {
          const stA = getStockStatus(a.current_stock, a.min_stock);
          const stB = getStockStatus(b.current_stock, b.min_stock);
          cmp = STATUS_SEVERITY_ORDER[stA] - STATUS_SEVERITY_ORDER[stB];
          if (cmp === 0) {
            cmp = a.current_stock - b.current_stock;
          }
          break;
        }
        case 'expired_date': {
          const hasA = Boolean(a.expired_date);
          const hasB = Boolean(b.expired_date);
          if (!hasA && !hasB) {
            return a.name.localeCompare(b.name, 'id');
          }
          if (!hasA) return 1;
          if (!hasB) return -1;
          cmp = a.expired_date!.localeCompare(b.expired_date!);
          break;
        }
      }

      if (cmp !== 0) return cmp * dir;
      return a.name.localeCompare(b.name, 'id');
    });
  }, [
    products,
    searchQuery,
    categoryFilter,
    tempFilter,
    statusFilter,
    sortField,
    sortDirection,
  ]);

  const filteredAssetValue = useMemo(
    () =>
      filteredAndSortedProducts.reduce(
        (sum, p) => sum + getProductAssetValue(p),
        0,
      ),
    [filteredAndSortedProducts],
  );

  const filterSummary = useMemo(() => {
    if (!hasActiveFilters) {
      return 'Seluruh Inventaris Laboratorium';
    }
    const parts: string[] = [];
    if (categoryFilter !== 'ALL') {
      parts.push(`Kategori: ${categoryFilter}`);
    }
    if (tempFilter === 'COLD_ALL') {
      parts.push('Suhu: Cold Storage');
    } else if (tempFilter !== 'ALL') {
      parts.push(`Suhu: ${tempFilter}`);
    }
    if (statusFilter !== 'ALL') {
      const statusLabel =
        statusFilter === 'CRITICAL'
          ? 'Kritis / Habis'
          : statusFilter === 'WARNING'
            ? 'Menipis'
            : 'Aman';
      parts.push(`Status: ${statusLabel}`);
    }
    if (searchQuery.trim() !== '') {
      parts.push(`Cari: "${searchQuery.trim()}"`);
    }
    return parts.join(' | ');
  }, [
    hasActiveFilters,
    categoryFilter,
    tempFilter,
    statusFilter,
    searchQuery,
  ]);

  const handleExportPdf = async () => {
    const target = filteredAndSortedProducts;
    if (target.length === 0) {
      addToast({
        type: 'warning',
        title: 'Tidak Ada Data untuk Diekspor',
        description: hasActiveFilters
          ? 'Filter aktif tidak menghasilkan barang apa pun. Reset filter untuk mengekspor seluruh inventaris.'
          : 'Tambahkan barang terlebih dahulu sebelum ekspor PDF.',
      });
      return;
    }

    try {
      await exportInventoryToPdf(target, {
        operatorName,
        filterSummary,
      });
      addToast({
        type: 'success',
        title: 'Laporan PDF Diunduh',
        description: hasActiveFilters
          ? `${target.length} item hasil filter (dari ${products.length} total barang) diunduh dalam format PDF siap cetak.`
          : `${target.length} item seluruh inventaris diunduh dalam format PDF siap cetak.`,
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Ekspor PDF Gagal',
        description:
          err instanceof Error && err.message
            ? err.message
            : 'Gagal menyiapkan dokumen PDF inventaris.',
      });
    }
  };

  const handleExportCsv = () => {
    const target = filteredAndSortedProducts;
    if (target.length === 0) {
      addToast({
        type: 'warning',
        title: 'Tidak Ada Data untuk Diekspor',
        description: hasActiveFilters
          ? 'Filter aktif tidak menghasilkan barang apa pun. Reset filter untuk mengekspor seluruh inventaris.'
          : 'Tambahkan barang terlebih dahulu sebelum ekspor CSV.',
      });
      return;
    }

    exportInventoryToCsv(target);
    addToast({
      type: 'success',
      title: 'Ekspor CSV Berhasil',
      description: hasActiveFilters
        ? `${target.length} item hasil filter (dari ${products.length} total barang) diunduh dalam format CSV.`
        : `${target.length} item seluruh inventaris diunduh dalam format CSV.`,
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteProduct(deleteTarget.id);
      setDeleteTarget(null);
    } catch {
      // Error toast is already handled by LabStockContext
    }
  };

  return (
    <section className="space-y-4 sm:space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Daftar Stok Laboratorium
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
            Kelola bahan habis pakai, reagen kimia, media kultur, suhu
            penyimpanan, dan pergerakan stok harian.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <ExportMenu
            label="Ekspor Laporan"
            count={hasActiveFilters ? filteredAndSortedProducts.length : undefined}
            disabled={filteredAndSortedProducts.length === 0}
            disabledReason={
              hasActiveFilters
                ? 'Filter aktif tidak menghasilkan barang apa pun'
                : 'Belum ada data barang untuk diekspor'
            }
            onExportPdf={handleExportPdf}
            onExportCsv={handleExportCsv}
            align="right"
          />

          <button
            type="button"
            onClick={onOpenAddProduct}
            className="hidden md:inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-teal-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tambah Barang</span>
          </button>
        </div>
      </div>

      {/* Search & Multi-Criteria Filter Card */}
      <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 sm:p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-3">
        <div className="flex flex-col lg:flex-row gap-2.5">
          {/* Search Input */}
          <div className="relative flex-1 min-w-0">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, SKU, supplier, atau rak..."
              aria-label="Cari inventaris laboratorium"
              className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-2 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* 3 Filter Selects */}
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:flex lg:items-center gap-2 shrink-0">
            <select
              aria-label="Filter kategori"
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as CategoryFilter)
              }
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600"
            >
              <option value="ALL">Semua Kategori</option>
              {PRODUCT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter suhu penyimpanan"
              value={tempFilter}
              onChange={(e) => setTempFilter(e.target.value as TempFilter)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600"
            >
              <option value="ALL">Semua Suhu</option>
              <option value="COLD_ALL">Cold Storage (Chiller / Freezer)</option>
              {STORAGE_TEMPS.map((temp) => (
                <option key={temp} value={temp}>
                  {temp}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter status stok"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600"
            >
              <option value="ALL">Semua Status</option>
              <option value="CRITICAL">Kritis / Habis</option>
              <option value="WARNING">Menipis</option>
              <option value="SAFE">Aman</option>
            </select>
          </div>
        </div>

        {/* Result Count & Mobile Sort Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600">
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Filter className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              Menampilkan{' '}
              <strong className="font-semibold text-slate-900">
                {filteredAndSortedProducts.length}
              </strong>{' '}
              dari{' '}
              <strong className="font-semibold text-slate-900">
                {products.length}
              </strong>{' '}
              barang
            </span>
            <span className="hidden sm:inline text-slate-300" aria-hidden="true">
              |
            </span>
            <span className="tabular-nums text-slate-500">
              Nilai Aset:{' '}
              <strong className="font-semibold text-slate-800">
                {formatIDR(filteredAssetValue)}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Compact Sort Selector (mobile + quick secondary sorts like expiry/status/unit price on desktop) */}
            <div className="flex items-center gap-1.5">
              <label htmlFor="inventory-sort" className="text-[11px] text-slate-500">
                Urut:
              </label>
              <select
                id="inventory-sort"
                value={`${sortField}:${sortDirection}`}
                onChange={(e) => {
                  const [f, d] = e.target.value.split(':') as [
                    SortField,
                    SortDirection,
                  ];
                  setSortField(f);
                  setSortDirection(d);
                }}
                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700"
              >
                <option value="name:asc">Nama (A–Z)</option>
                <option value="name:desc">Nama (Z–A)</option>
                <option value="category:asc">Kategori (A–Z)</option>
                <option value="category:desc">Kategori (Z–A)</option>
                <option value="storage_temp:asc">Suhu (Ruang → -80°C)</option>
                <option value="storage_temp:desc">Suhu (-80°C → Ruang)</option>
                <option value="status:asc">Status (Kritis dulu)</option>
                <option value="current_stock:asc">Stok Terendah</option>
                <option value="current_stock:desc">Stok Tertinggi</option>
                <option value="unit_price:desc">Harga Satuan Tertinggi</option>
                <option value="asset_value:desc">Nilai Aset Tertinggi</option>
                <option value="asset_value:asc">Nilai Aset Terendah</option>
                <option value="expired_date:asc">Kedaluwarsa Terdekat</option>
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-50 transition-colors"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Reset Filter</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Loading Skeleton */}
      {loading && products.length === 0 ? (
        <div className="space-y-3" aria-label="Memuat inventaris">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-24 rounded-xl border border-slate-200 bg-white p-4 animate-pulse flex items-center justify-between gap-4"
            >
              <div className="space-y-2 flex-1">
                <div className="h-4 w-48 rounded bg-slate-200/80" />
                <div className="h-3 w-32 rounded bg-slate-200/60" />
              </div>
              <div className="h-8 w-24 rounded-lg bg-slate-200/70" />
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <EmptyState
          icon={<Package className="h-6 w-6" aria-hidden="true" />}
          title="Belum ada data barang di laboratorium"
          description="Mulai catat bahan habis pakai, reagen kimia, dan media kultur untuk memantau stok serta nilai aset secara otomatis."
          action={
            <button
              type="button"
              onClick={onOpenAddProduct}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Tambah Barang Pertama</span>
            </button>
          }
        />
      ) : filteredAndSortedProducts.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" aria-hidden="true" />}
          title="Tidak ada barang yang sesuai filter"
          description="Coba ubah kata kunci pencarian atau atur ulang filter kategori, suhu penyimpanan, dan status stok."
          action={
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reset Filter</span>
            </button>
          }
        />
      ) : (
        <>
          {/* Desktop / Tablet Interactive Sortable Table */}
          <ProductTable
            products={filteredAndSortedProducts}
            sortField={sortField}
            sortDirection={sortDirection}
            onSort={handleSort}
            onQuickStock={(product, type) =>
              setQuickStockTarget({ product, type })
            }
            onEdit={onEditProduct}
            onDelete={(product) => setDeleteTarget(product)}
            highlightProductId={highlightProductId}
          />

          {/* Mobile Automatic Card View */}
          <ProductCardList
            products={filteredAndSortedProducts}
            onQuickStock={(product, type) =>
              setQuickStockTarget({ product, type })
            }
            onEdit={onEditProduct}
            onDelete={(product) => setDeleteTarget(product)}
            highlightProductId={highlightProductId}
          />
        </>
      )}

      {/* Quick Stock Movement Modal (+ / - / Opname) */}
      <QuickStockModal
        product={quickStockTarget?.product ?? null}
        initialType={quickStockTarget?.type ?? 'IN'}
        onClose={() => setQuickStockTarget(null)}
      />

      {/* Delete Product Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Hapus "${deleteTarget?.name ?? ''}"?`}
        description="Barang ini beserta seluruh riwayat transaksi dan rencana belanja yang terkait akan dihapus secara permanen."
        confirmLabel="Hapus Barang"
        cancelLabel="Batal"
        tone="danger"
        loading={mutating}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </section>
  );
}
