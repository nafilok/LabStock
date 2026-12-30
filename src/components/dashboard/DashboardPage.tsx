import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BellRing,
  CheckCircle2,
  Download,
  History,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLabStock } from '../../context/LabStockContext';
import type {
  CategoryDistributionItem,
  Product,
  ProductCategory,
} from '../../types/labstock';
import { exportInventoryToCsv } from '../../utils/csvExport';
import {
  formatCompactIDR,
  formatDateTimeID,
  formatIDR,
  formatNumber,
  formatRelativeTimeID,
} from '../../utils/formatters';
import {
  getStockStatus,
  getSuggestedRestockQty,
  isColdStorage,
} from '../../utils/stockStatus';
import {
  CategoryBadge,
  ExpiryBadge,
  StatusBadge,
  TemperatureBadge,
  TransactionTypeBadge,
} from '../common/Badges';
import { EmptyState } from '../common/EmptyState';

export interface DashboardPageProps {
  onNavigate: (
    tab: 'dashboard' | 'inventory' | 'restock' | 'analytics',
    options?: { statusFilter?: 'ALL' | 'CRITICAL' | 'WARNING' | 'SAFE' },
  ) => void;
  onOpenAddProduct: () => void;
}

const CATEGORY_CHART_COLORS: Record<ProductCategory, string> = {
  Consumable: '#0D9488',
  Chemical: '#7C3AED',
  Medium: '#0891B2',
  Others: '#64748B',
};

interface CategoryPreviewTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: CategoryDistributionItem;
  }>;
}

function CategoryPreviewTooltip({
  active,
  payload,
}: CategoryPreviewTooltipProps) {
  const item = payload?.[0]?.payload;
  if (!active || !item) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg">
      <div className="flex items-center gap-2 font-semibold text-slate-900">
        <span
          className="h-2.5 w-2.5 rounded-full shrink-0"
          style={{ backgroundColor: CATEGORY_CHART_COLORS[item.category] }}
        />
        <span>{item.category}</span>
      </div>
      <div className="mt-2 space-y-1 text-slate-600 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span>Nilai Aset</span>
          <span className="font-semibold text-slate-900">
            {formatIDR(item.totalAssetValue)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span>Porsi Nilai</span>
          <span className="font-medium text-slate-800">
            {item.percentageOfValue}%
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span>Jenis / Unit</span>
          <span className="font-medium text-slate-800">
            {item.itemCount} jenis · {formatNumber(item.totalStock, 0)} unit
          </span>
        </div>
      </div>
    </div>
  );
}

function getStockBarPercent(currentStock: number, minStock: number): number {
  if (minStock <= 0) {
    return currentStock > 0 ? 100 : 0;
  }
  const targetRef = minStock * 1.5;
  return Math.max(0, Math.min(100, Math.round((currentStock / targetRef) * 100)));
}

function getStockBarColor(status: 'SAFE' | 'WARNING' | 'CRITICAL'): string {
  if (status === 'CRITICAL') return 'bg-rose-500';
  if (status === 'WARNING') return 'bg-amber-500';
  return 'bg-emerald-500';
}

export function DashboardPage({
  onNavigate,
  onOpenAddProduct,
}: DashboardPageProps) {
  const {
    products,
    transactionsWithProduct,
    activeRestockProductIds,
    analytics,
    loading,
    mutating,
    error,
    refreshData,
    createRestockPlan,
    addToast,
  } = useLabStock();

  const [addingProductId, setAddingProductId] = useState<string | null>(null);

  const { kpis, categoryDistribution, priorityProducts } = analytics;

  const todayLabel = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date());
    } catch {
      return 'Ringkasan Harian Laboratorium';
    }
  }, []);

  const coldStorageCount = useMemo(
    () => products.filter((p) => isColdStorage(p.storage_temp)).length,
    [products],
  );

  const activeCategoryCount = useMemo(
    () => categoryDistribution.filter((c) => c.itemCount > 0).length,
    [categoryDistribution],
  );

  const currentMonthInCount = useMemo(() => {
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();
    return transactionsWithProduct.filter((tx) => {
      if (tx.transaction_type !== 'IN') return false;
      const d = new Date(tx.created_at);
      return (
        !Number.isNaN(d.getTime()) &&
        d.getFullYear() === curYear &&
        d.getMonth() === curMonth
      );
    }).length;
  }, [transactionsWithProduct]);

  const recentTransactions = useMemo(
    () => transactionsWithProduct.slice(0, 5),
    [transactionsWithProduct],
  );

  const displayedAlerts = useMemo(
    () => priorityProducts.slice(0, 6),
    [priorityProducts],
  );

  const handleQuickAddToRestock = async (product: Product) => {
    if (addingProductId || mutating || activeRestockProductIds.has(product.id)) {
      return;
    }
    const suggestedQty = getSuggestedRestockQty(
      product.current_stock,
      product.min_stock,
    );
    setAddingProductId(product.id);
    try {
      await createRestockPlan({
        product_id: product.id,
        target_qty: suggestedQty,
        estimated_cost: suggestedQty * product.unit_price,
        status: 'PENDING',
      });
    } catch {
      // Toast handled by context
    } finally {
      setAddingProductId(null);
    }
  };

  const handleExportInventory = () => {
    if (products.length === 0) {
      addToast({
        type: 'warning',
        title: 'Tidak Ada Data',
        description: 'Belum ada barang di inventaris untuk diekspor ke CSV.',
      });
      return;
    }
    exportInventoryToCsv(products);
    addToast({
      type: 'success',
      title: 'Ekspor CSV Berhasil',
      description: `${products.length} data barang inventaris telah diunduh.`,
    });
  };

  if (loading && products.length === 0) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Memuat dashboard">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-2">
            <div className="h-7 w-56 rounded-lg bg-slate-200/80 animate-pulse" />
            <div className="h-4 w-44 rounded-lg bg-slate-200/60 animate-pulse" />
          </div>
          <div className="flex gap-2">
            <div className="h-10 w-28 rounded-lg bg-slate-200/70 animate-pulse" />
            <div className="h-10 w-36 rounded-lg bg-slate-200/80 animate-pulse" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-32 rounded-xl border border-slate-200 bg-white p-4 animate-pulse space-y-3"
            >
              <div className="h-4 w-28 rounded bg-slate-200/80" />
              <div className="h-7 w-36 rounded bg-slate-200" />
              <div className="h-3.5 w-40 rounded bg-slate-100" />
            </div>
          ))}
        </div>
        <div className="h-56 rounded-xl border border-slate-200 bg-white animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="h-72 rounded-xl border border-slate-200 bg-white animate-pulse" />
          <div className="h-72 rounded-xl border border-slate-200 bg-white animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Dashboard Laboratorium
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-slate-500">
            <span>{todayLabel}</span>
            {kpis.pendingRestockCount > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-300">
                  •
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('restock')}
                  className="inline-flex items-center gap-1 font-medium text-teal-700 hover:text-teal-800 hover:underline"
                >
                  <ShoppingCart className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="tabular-nums">
                    {kpis.pendingRestockCount} rencana belanja aktif
                  </span>
                </button>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportInventory}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 hover:border-slate-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
          >
            <Download className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddProduct}
            className="hidden md:inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-teal-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tambah Barang</span>
          </button>
        </div>
      </header>

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
              aria-hidden="true"
            />
            <span className="break-words">{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void refreshData()}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Coba Lagi</span>
          </button>
        </div>
      )}

      {/* 4 KPI Summary Cards */}
      <section
        aria-label="Ringkasan Indikator Utama"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4"
      >
        {/* KPI 1: Total Jenis Barang */}
        <button
          type="button"
          onClick={() => onNavigate('inventory', { statusFilter: 'ALL' })}
          className="group text-left bg-white rounded-xl border border-slate-200/90 p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-teal-300 hover:shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Jenis Barang
            </p>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-teal-100 bg-teal-50 text-teal-600">
              <Package className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {formatNumber(kpis.totalProductTypes, 0)}
            </span>
            <span className="text-xs font-medium text-slate-500">jenis</span>
          </div>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            <span className="font-medium text-slate-700">
              {formatNumber(kpis.totalStockUnits, 0)} unit
            </span>{' '}
            · {activeCategoryCount} kategori · {coldStorageCount} cold storage
          </p>
        </button>

        {/* KPI 2: Total Nilai Aset Stok */}
        <button
          type="button"
          onClick={() => onNavigate('analytics')}
          className="group text-left bg-white rounded-xl border border-slate-200/90 p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-sky-300 hover:shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Nilai Aset Stok
            </p>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-sky-100 bg-sky-50 text-sky-600">
              <Wallet className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-2.5">
            <span className="block text-xl sm:text-2xl font-bold tracking-tight text-slate-900 tabular-nums break-words">
              {formatIDR(kpis.totalAssetValue)}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">
            Estimasi valuasi inventaris aktif ({formatCompactIDR(kpis.totalAssetValue)})
          </p>
        </button>

        {/* KPI 3: Item Menipis / Kritis */}
        <div
          onClick={() => onNavigate('restock')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onNavigate('restock');
            }
          }}
          role="button"
          tabIndex={0}
          className={`group text-left bg-white rounded-xl border p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 ${
            kpis.criticalCount > 0
              ? 'border-rose-200/90 hover:border-rose-300'
              : kpis.warningCount > 0
                ? 'border-amber-200/90 hover:border-amber-300'
                : 'border-slate-200/90 hover:border-emerald-300'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Menipis / Kritis
            </p>
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                kpis.criticalCount > 0
                  ? 'border-rose-100 bg-rose-50 text-rose-600'
                  : kpis.warningCount > 0
                    ? 'border-amber-100 bg-amber-50 text-amber-600'
                    : 'border-emerald-100 bg-emerald-50 text-emerald-600'
              }`}
            >
              {kpis.lowStockAlertCount > 0 ? (
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              )}
            </div>
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {formatNumber(kpis.lowStockAlertCount, 0)}
            </span>
            <span className="text-xs font-medium text-slate-500">
              item perlu perhatian
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNavigate('inventory', { statusFilter: 'CRITICAL' });
              }}
              className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 tabular-nums transition-colors"
              title="Filter barang kritis di Daftar Stok"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
              {kpis.criticalCount} Kritis
              {kpis.outOfStockCount > 0 ? ` (${kpis.outOfStockCount} habis)` : ''}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNavigate('inventory', { statusFilter: 'WARNING' });
              }}
              className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 tabular-nums transition-colors"
              title="Filter barang menipis di Daftar Stok"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              {kpis.warningCount} Menipis
            </button>
          </div>
        </div>

        {/* KPI 4: Pengeluaran Belanja Bulan Berjalan */}
        <button
          type="button"
          onClick={() => onNavigate('analytics')}
          className="group text-left bg-white rounded-xl border border-slate-200/90 p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-indigo-300 hover:shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Belanja Bulan Ini
            </p>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-indigo-100 bg-indigo-50 text-indigo-600">
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <div className="mt-2.5">
            <span className="block text-xl sm:text-2xl font-bold tracking-tight text-slate-900 tabular-nums break-words">
              {formatIDR(kpis.monthlySpendingCurrent)}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
            {kpis.monthlySpendingPrevious > 0 &&
            kpis.monthlySpendingDeltaPct !== null ? (
              <span
                className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                  kpis.monthlySpendingDeltaPct > 0
                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                    : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                }`}
              >
                {kpis.monthlySpendingDeltaPct >= 0 ? (
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
                )}
                {kpis.monthlySpendingDeltaPct > 0 ? '+' : ''}
                {kpis.monthlySpendingDeltaPct}% vs bln lalu
              </span>
            ) : null}
            <span className="text-slate-500 tabular-nums">
              {currentMonthInCount} transaksi masuk
            </span>
          </div>
        </button>
      </section>

      {/* Banner / Panel Peringatan Prioritas (Smart Alerts) */}
      <section aria-label="Peringatan Stok Prioritas">
        {priorityProducts.length > 0 ? (
          <div
            className={`overflow-hidden rounded-xl border border-slate-200/90 border-l-4 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${
              kpis.criticalCount > 0
                ? 'border-l-rose-500'
                : 'border-l-amber-500'
            }`}
          >
            {/* Banner Header */}
            <div
              className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 border-b border-slate-100 px-4 sm:px-5 py-3.5 ${
                kpis.criticalCount > 0 ? 'bg-rose-50/45' : 'bg-amber-50/45'
              }`}
            >
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    kpis.criticalCount > 0
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {kpis.criticalCount > 0 ? (
                    <AlertOctagon className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <BellRing className="h-4 w-4" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                    Peringatan Stok Prioritas
                  </h2>
                  <p className="text-xs text-slate-600">
                    Diurutkan dari stok habis & kritis hingga mendekati batas minimum.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {kpis.criticalCount > 0 && (
                  <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 tabular-nums">
                    {kpis.criticalCount} Kritis
                  </span>
                )}
                {kpis.warningCount > 0 && (
                  <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 tabular-nums">
                    {kpis.warningCount} Menipis
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onNavigate('restock')}
                  className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-teal-700 hover:text-teal-800 hover:underline ml-1"
                >
                  <span>Kelola Semua di Peringatan & Belanja</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Alert Rows */}
            <ul className="divide-y divide-slate-100">
              {displayedAlerts.map((product) => {
                const status = getStockStatus(
                  product.current_stock,
                  product.min_stock,
                );
                const suggestedQty = getSuggestedRestockQty(
                  product.current_stock,
                  product.min_stock,
                );
                const inPlan = activeRestockProductIds.has(product.id);
                const isAdding = addingProductId === product.id;
                const fillPct = getStockBarPercent(
                  product.current_stock,
                  product.min_stock,
                );

                return (
                  <li
                    key={product.id}
                    className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-4 sm:px-5 py-3.5 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge
                          status={status}
                          currentStock={product.current_stock}
                          size="sm"
                        />
                        <span className="text-sm font-semibold text-slate-900 break-words">
                          {product.name}
                        </span>
                        {product.sku && (
                          <span className="font-mono text-[11px] text-slate-400">
                            {product.sku}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <TemperatureBadge temp={product.storage_temp} compact />
                        <CategoryBadge category={product.category} size="sm" />
                        <ExpiryBadge expiredDate={product.expired_date} />
                      </div>
                    </div>

                    {/* Stock Ratio + Price + Action */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between md:justify-end gap-3 sm:gap-5 shrink-0">
                      <div className="flex items-center gap-4">
                        <div className="min-w-[112px]">
                          <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
                            <span
                              className={`font-bold ${
                                status === 'CRITICAL'
                                  ? 'text-rose-700'
                                  : 'text-amber-800'
                              }`}
                            >
                              {formatNumber(product.current_stock)} {product.unit}
                            </span>
                            <span className="text-slate-500">
                              min {formatNumber(product.min_stock)}
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full ${getStockBarColor(status)}`}
                              style={{ width: `${fillPct}%` }}
                            />
                          </div>
                        </div>

                        <div className="text-right tabular-nums">
                          <div className="text-xs font-semibold text-slate-800">
                            {formatIDR(product.unit_price)}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            per {product.unit}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {inPlan ? (
                          <button
                            type="button"
                            onClick={() => onNavigate('restock')}
                            title="Sudah masuk daftar rencana belanja aktif — klik untuk kelola"
                            className="inline-flex w-full sm:w-auto min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-100 transition-colors"
                          >
                            <CheckCircle2
                              className="h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Sudah di Rencana</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleQuickAddToRestock(product)}
                            disabled={mutating || isAdding}
                            title={`Tambah saran beli ${suggestedQty} ${product.unit} (${formatIDR(suggestedQty * product.unit_price)})`}
                            className="inline-flex w-full sm:w-auto min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-teal-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 disabled:opacity-60 disabled:cursor-not-allowed"
                          >
                            {isAdding ? (
                              <Loader2
                                className="h-3.5 w-3.5 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>+ Rencana Belanja</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            {priorityProducts.length > displayedAlerts.length && (
              <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-4 sm:px-5 py-2.5 text-xs text-slate-600">
                <span className="tabular-nums">
                  Menampilkan {displayedAlerts.length} dari{' '}
                  {priorityProducts.length} barang prioritas
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('restock')}
                  className="font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                >
                  Lihat semua →
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 sm:px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-sm font-semibold text-emerald-900">
                  Semua stok laboratorium berada pada level aman.
                </p>
                <p className="text-xs text-emerald-800/80">
                  Tidak ada barang yang kehabisan atau mendekati batas minimum saat ini.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('restock')}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
            >
              <span>Buka Perencana Belanja</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </section>

      {/* Compact Analytics Preview + Recent Transactions Feed */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left: Quick Asset Value per Category Chart */}
        <div className="flex flex-col bg-white rounded-xl border border-slate-200/90 p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900">
                Nilai Aset per Kategori
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Sebaran valuasi stok aktif berdasarkan kategori laboratorium
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline"
            >
              <span>Lihat Analitik</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {products.length === 0 ? (
            <div className="mt-4 flex-1 flex items-center">
              <div className="w-full">
                <EmptyState
                  compact
                  title="Belum ada data inventaris"
                  description="Tambahkan barang laboratorium untuk melihat distribusi nilai aset per kategori."
                  action={
                    <button
                      type="button"
                      onClick={onOpenAddProduct}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Tambah Barang</span>
                    </button>
                  }
                />
              </div>
            </div>
          ) : (
            <>
              <div className="mt-4 h-[230px] sm:h-[248px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={categoryDistribution}
                    margin={{ top: 8, right: 12, left: 0, bottom: 2 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#E2E8F0"
                    />
                    <XAxis
                      dataKey="category"
                      tick={{ fontSize: 12, fill: '#475569' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v: number) => formatCompactIDR(v)}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                      width={74}
                    />
                    <Tooltip
                      content={<CategoryPreviewTooltip />}
                      cursor={{ fill: '#F1F5F9' }}
                    />
                    <Bar
                      dataKey="totalAssetValue"
                      name="Nilai Aset"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={48}
                    >
                      {categoryDistribution.map((entry) => (
                        <Cell
                          key={entry.category}
                          fill={CATEGORY_CHART_COLORS[entry.category]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Compact Legend Summary Grid */}
              <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3.5">
                {categoryDistribution.map((cat) => (
                  <div
                    key={cat.category}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-50/80 px-2.5 py-2 border border-slate-100 min-w-0"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: CATEGORY_CHART_COLORS[cat.category],
                        }}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-800">
                          {cat.category}
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {cat.itemCount} jenis · {cat.percentageOfValue}%
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-slate-900 tabular-nums shrink-0">
                      {formatCompactIDR(cat.totalAssetValue)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Right: Quick Recent Transactions Feed */}
        <div className="flex flex-col bg-white rounded-xl border border-slate-200/90 p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900">
                Aktivitas Stok Terbaru
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                5 pergerakan stok terakhir (Masuk, Pemakaian, Penyesuaian)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline"
            >
              <span>Riwayat & Analitik</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="mt-4 flex-1 flex items-center">
              <div className="w-full">
                <EmptyState
                  compact
                  icon={<History className="h-6 w-6" aria-hidden="true" />}
                  title="Belum ada transaksi stok"
                  description="Catat restock (+) atau pemakaian (-) di Daftar Stok untuk melihat riwayat aktivitas."
                  action={
                    <button
                      type="button"
                      onClick={() => onNavigate('inventory')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <span>Buka Daftar Stok</span>
                    </button>
                  }
                />
              </div>
            </div>
          ) : (
            <ul className="mt-4 flex-1 divide-y divide-slate-100">
              {recentTransactions.map((tx) => {
                const isIn = tx.transaction_type === 'IN';
                const isOut = tx.transaction_type === 'OUT';
                const qtyPrefix = isIn ? '+' : isOut ? '-' : '±';
                const qtyTone = isIn
                  ? 'text-emerald-700'
                  : isOut
                    ? 'text-rose-700'
                    : 'text-sky-700';

                return (
                  <li
                    key={tx.id}
                    className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <TransactionTypeBadge type={tx.transaction_type} />
                        <span
                          title={formatDateTimeID(tx.created_at)}
                          className="text-[11px] text-slate-400 tabular-nums"
                        >
                          {formatRelativeTimeID(tx.created_at)}
                        </span>
                      </div>
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {tx.product?.name ?? 'Produk Terhapus'}
                      </p>
                      {tx.notes && (
                        <p className="truncate text-xs text-slate-500">
                          {tx.notes}
                        </p>
                      )}
                    </div>

                    <div className="shrink-0 text-right tabular-nums">
                      <p className={`text-sm font-bold ${qtyTone}`}>
                        {qtyPrefix}
                        {formatNumber(tx.quantity)}{' '}
                        <span className="text-xs font-medium">
                          {tx.product?.unit ?? 'unit'}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatIDR(tx.total_cost)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Quick Action Footer */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <Package className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span>Kelola Daftar Stok</span>
            </button>
            <button
              type="button"
              onClick={onOpenAddProduct}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-50 border border-teal-200 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-100 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tambah Barang Baru</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
