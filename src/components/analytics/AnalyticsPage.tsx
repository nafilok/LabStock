import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  History,
  Info,
  Package,
  RotateCcw,
  Search,
  Snowflake,
  Sun,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLabStock } from '../../context/LabStockContext';
import {
  PRODUCT_CATEGORIES,
  type CategoryDistributionItem,
  type MonthlySpendingPoint,
  type ProductCategory,
  type StorageGroupDistributionItem,
  type StorageTemp,
  type StorageTierDistributionItem,
  type TransactionType,
} from '../../types/labstock';
import { computeMonthlySpending } from '../../utils/analytics';
import { exportTransactionsToCsv } from '../../utils/csvExport';
import { exportAnalyticsToPdf } from '../../utils/pdfExport';
import {
  formatCompactIDR,
  formatDateTimeID,
  formatIDR,
  formatNumber,
  formatRelativeTimeID,
} from '../../utils/formatters';
import { CategoryBadge, TransactionTypeBadge } from '../common/Badges';
import { EmptyState } from '../common/EmptyState';
import { ExportMenu } from '../common/ExportMenu';

export interface AnalyticsPageProps {
  onNavigateToInventory: () => void;
}

const CATEGORY_COLORS: Record<ProductCategory, string> = {
  Consumable: '#0D9488',
  Chemical: '#7C3AED',
  Medium: '#0891B2',
  Others: '#64748B',
};

const STORAGE_TIER_COLORS: Record<StorageTemp, string> = {
  'Suhu Ruang (15–25°C)': '#F59E0B',
  'Suhu Pendingin / Chiller (2–8°C)': '#0EA5E9',
  'Freezer (-20°C)': '#2563EB',
  'Deep Freezer (-80°C)': '#4F46E5',
};

const STORAGE_GROUP_COLORS = {
  'Suhu Ruang': '#F59E0B',
  'Suhu Pendingin / Freezer': '#0284C7',
} as const;

type CategoryMetric = 'assetValue' | 'totalStock' | 'itemCount';
type SpendChartView = 'stacked' | 'trend';
type StorageChartView = 'group' | 'tier';
type TxTypeFilter = 'ALL' | TransactionType;
type TxCategoryFilter = 'ALL' | ProductCategory;

const PAGE_SIZE = 25;

function shortenMonthLabel(label: string): string {
  const parts = label.split(' ');
  if (parts.length === 2 && parts[1].length === 4) {
    return `${parts[0]} '${parts[1].slice(2)}`;
  }
  return label;
}

interface MonthlyTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: MonthlySpendingPoint;
  }>;
}

function MonthlySpendingTooltip({ active, payload }: MonthlyTooltipProps) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  return (
    <div className="min-w-[210px] rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg">
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2">
        <span className="font-semibold text-slate-900">{point.monthLabel}</span>
        <span className="text-[11px] text-slate-500 tabular-nums">
          {point.transactionCount} transaksi IN
        </span>
      </div>
      <div className="mt-2 space-y-1.5 tabular-nums">
        {PRODUCT_CATEGORIES.map((cat) => {
          const val = point[cat];
          return (
            <div key={cat} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-slate-600">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: CATEGORY_COLORS[cat] }}
                />
                <span>{cat}</span>
              </span>
              <span
                className={
                  val > 0 ? 'font-medium text-slate-800' : 'text-slate-400'
                }
              >
                {formatIDR(val)}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex items-center justify-between gap-4 border-t border-slate-100 pt-2 font-bold text-slate-900 tabular-nums">
        <span>Total Belanja</span>
        <span>{formatIDR(point.totalSpending)}</span>
      </div>
    </div>
  );
}

interface CategoryTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: CategoryDistributionItem;
  }>;
}

function CategoryDistributionTooltip({
  active,
  payload,
}: CategoryTooltipProps) {
  const item = payload?.[0]?.payload;
  if (!active || !item) return null;

  return (
    <div className="min-w-[195px] rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg">
      <div className="flex items-center gap-2 font-semibold text-slate-900">
        <span
          className="h-2.5 w-2.5 rounded-full shrink-0"
          style={{ backgroundColor: CATEGORY_COLORS[item.category] }}
        />
        <span>{item.category}</span>
      </div>
      <div className="mt-2 space-y-1 text-slate-600 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span>Nilai Aset</span>
          <span className="font-bold text-slate-900">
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
          <span>Total Unit Stok</span>
          <span className="font-medium text-slate-800">
            {formatNumber(item.totalStock)} unit
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span>Jumlah Jenis</span>
          <span className="font-medium text-slate-800">
            {item.itemCount} barang ({item.percentageOfItems}%)
          </span>
        </div>
      </div>
    </div>
  );
}

interface StoragePieDatum {
  name: string;
  itemCount: number;
  totalStock: number;
  totalAssetValue: number;
  percentage: number;
  color: string;
}

interface StorageTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: StoragePieDatum;
  }>;
}

function StoragePieTooltip({ active, payload }: StorageTooltipProps) {
  const item = payload?.[0]?.payload;
  if (!active || !item) return null;

  return (
    <div className="min-w-[195px] rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-lg">
      <div className="flex items-center gap-2 font-semibold text-slate-900">
        <span
          className="h-2.5 w-2.5 rounded-full shrink-0"
          style={{ backgroundColor: item.color }}
        />
        <span>{item.name}</span>
      </div>
      <div className="mt-2 space-y-1 text-slate-600 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span>Jumlah Jenis</span>
          <span className="font-bold text-slate-900">
            {item.itemCount} barang ({item.percentage}%)
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span>Total Unit Stok</span>
          <span className="font-medium text-slate-800">
            {formatNumber(item.totalStock)} unit
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span>Nilai Aset</span>
          <span className="font-medium text-slate-800">
            {formatIDR(item.totalAssetValue)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function AnalyticsPage({ onNavigateToInventory }: AnalyticsPageProps) {
  const {
    operatorName,
    products,
    transactions,
    transactionsWithProduct,
    analytics,
    loading,
    addToast,
  } = useLabStock();

  // Chart interaction states
  const [spendChartView, setSpendChartView] =
    useState<SpendChartView>('stacked');
  const [monthsRange, setMonthsRange] = useState<3 | 6>(3);
  const [categoryMetric, setCategoryMetric] =
    useState<CategoryMetric>('assetValue');
  const [storageChartView, setStorageChartView] =
    useState<StorageChartView>('group');

  // Transaction History Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TxTypeFilter>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<TxCategoryFilter>('ALL');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const {
    kpis,
    categoryDistribution,
    storageGroupDistribution,
    storageTierDistribution,
  } = analytics;

  const monthlySpending = useMemo(
    () =>
      monthsRange === 3
        ? analytics.monthlySpending
        : computeMonthlySpending(transactions, products, monthsRange),
    [monthsRange, analytics.monthlySpending, transactions, products],
  );

  // Spend breakdown by category across selected months
  const periodSpendingSummary = useMemo(() => {
    const totals: Record<ProductCategory, number> = {
      Consumable: 0,
      Chemical: 0,
      Medium: 0,
      Others: 0,
    };
    let grandTotal = 0;
    let txCount = 0;

    for (const m of monthlySpending) {
      grandTotal += m.totalSpending;
      txCount += m.transactionCount;
      for (const cat of PRODUCT_CATEGORIES) {
        totals[cat] += m[cat];
      }
    }

    return {
      grandTotal,
      txCount,
      byCategory: PRODUCT_CATEGORIES.map((category) => ({
        category,
        amount: totals[category],
        percentage:
          grandTotal > 0
            ? Number(((totals[category] / grandTotal) * 100).toFixed(1))
            : 0,
      })),
    };
  }, [monthlySpending]);

  // Storage pie data based on toggle
  const storagePieData = useMemo<StoragePieDatum[]>(() => {
    if (storageChartView === 'group') {
      return storageGroupDistribution
        .filter((g: StorageGroupDistributionItem) => g.itemCount > 0)
        .map((g) => ({
          name: g.group,
          itemCount: g.itemCount,
          totalStock: g.totalStock,
          totalAssetValue: g.totalAssetValue,
          percentage: g.percentage,
          color: STORAGE_GROUP_COLORS[g.group],
        }));
    }
    return storageTierDistribution
      .filter((t: StorageTierDistributionItem) => t.itemCount > 0)
      .map((t) => ({
        name: t.shortLabel,
        itemCount: t.itemCount,
        totalStock: t.totalStock,
        totalAssetValue: t.totalAssetValue,
        percentage: t.percentage,
        color: STORAGE_TIER_COLORS[t.storage_temp],
      }));
  }, [storageChartView, storageGroupDistribution, storageTierDistribution]);

  const ambientGroup = storageGroupDistribution.find(
    (g) => g.group === 'Suhu Ruang',
  );
  const coldGroup = storageGroupDistribution.find(
    (g) => g.group === 'Suhu Pendingin / Freezer',
  );

  // Filtered Transactions
  const hasActiveTxFilters =
    searchQuery.trim() !== '' ||
    typeFilter !== 'ALL' ||
    categoryFilter !== 'ALL';

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactionsWithProduct.filter((tx) => {
      if (typeFilter !== 'ALL' && tx.transaction_type !== typeFilter) {
        return false;
      }
      if (categoryFilter !== 'ALL') {
        if (!tx.product || tx.product.category !== categoryFilter) {
          return false;
        }
      }
      if (q) {
        const haystacks = [
          tx.product?.name ?? '',
          tx.product?.sku ?? '',
          tx.notes ?? '',
          tx.transaction_type,
        ];
        return haystacks.some((h) => h.toLowerCase().includes(q));
      }
      return true;
    });
  }, [transactionsWithProduct, searchQuery, typeFilter, categoryFilter]);

  const displayedTransactions = useMemo(
    () => filteredTransactions.slice(0, visibleCount),
    [filteredTransactions, visibleCount],
  );

  const filteredInCost = useMemo(
    () =>
      filteredTransactions.reduce(
        (sum, tx) => (tx.transaction_type === 'IN' ? sum + tx.total_cost : sum),
        0,
      ),
    [filteredTransactions],
  );

  const resetTxFilters = () => {
    setSearchQuery('');
    setTypeFilter('ALL');
    setCategoryFilter('ALL');
    setVisibleCount(PAGE_SIZE);
  };

  const analyticsFilterSummary = useMemo(() => {
    const parts: string[] = [];
    if (typeFilter !== 'ALL') {
      const typeLabels: Record<TransactionType, string> = {
        IN: 'Masuk (IN)',
        OUT: 'Pemakaian (OUT)',
        ADJUSTMENT: 'Penyesuaian',
      };
      parts.push(`Tipe: ${typeLabels[typeFilter]}`);
    }
    if (categoryFilter !== 'ALL') {
      parts.push(`Kategori: ${categoryFilter}`);
    }
    if (searchQuery.trim()) {
      parts.push(`Pencarian: "${searchQuery.trim()}"`);
    }
    return parts.length > 0 ? parts.join(' | ') : 'Semua Riwayat Transaksi';
  }, [typeFilter, categoryFilter, searchQuery]);

  const handleExportAnalyticsPdf = async () => {
    if (filteredTransactions.length === 0 && products.length === 0) {
      addToast({
        type: 'warning',
        title: 'Tidak Ada Data',
        description:
          'Belum ada data analitik atau transaksi untuk diekspor ke PDF.',
      });
      return;
    }
    try {
      await exportAnalyticsToPdf(products, filteredTransactions, analytics, {
        operatorName,
        filterSummary: analyticsFilterSummary,
      });
      addToast({
        type: 'success',
        title: 'Laporan PDF Analitik Diunduh',
        description: `Ringkasan kategori & ${filteredTransactions.length} log transaksi siap dicetak.`,
      });
    } catch {
      addToast({
        type: 'error',
        title: 'Ekspor PDF Gagal',
        description:
          'Gagal menyiapkan dokumen PDF analitik. Silakan coba lagi.',
      });
    }
  };

  const handleExportTransactionsCsv = () => {
    if (filteredTransactions.length === 0) {
      addToast({
        type: 'warning',
        title: hasActiveTxFilters
          ? 'Tidak Ada Transaksi Sesuai Filter'
          : 'Riwayat Transaksi Kosong',
        description: hasActiveTxFilters
          ? 'Ubah atau reset filter transaksi untuk mengekspor CSV riwayat.'
          : 'Belum ada transaksi stok yang dapat diekspor ke CSV.',
      });
      return;
    }
    exportTransactionsToCsv(filteredTransactions);
    addToast({
      type: 'success',
      title: 'Riwayat CSV Diunduh',
      description: hasActiveTxFilters
        ? `${filteredTransactions.length} transaksi (sesuai filter) berhasil diekspor ke CSV.`
        : `Seluruh ${filteredTransactions.length} riwayat transaksi berhasil diekspor ke CSV.`,
    });
  };

  const categoryMetricConfig = {
    assetValue: {
      dataKey: 'totalAssetValue' as const,
      label: 'Nilai Aset (Rp)',
      tickFormatter: (v: number) => formatCompactIDR(v),
    },
    totalStock: {
      dataKey: 'totalStock' as const,
      label: 'Jumlah Stok (Unit)',
      tickFormatter: (v: number) => formatNumber(v),
    },
    itemCount: {
      dataKey: 'itemCount' as const,
      label: 'Jumlah Jenis Barang',
      tickFormatter: (v: number) => formatNumber(v, 0),
    },
  }[categoryMetric];

  if (loading && products.length === 0) {
    return (
      <div
        className="space-y-5"
        aria-busy="true"
        aria-label="Memuat riwayat dan analitik"
      >
        <div className="h-8 w-64 rounded-lg bg-slate-200/80 animate-pulse" />
        <div className="h-80 rounded-xl border border-slate-200 bg-white animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="h-80 rounded-xl border border-slate-200 bg-white animate-pulse" />
          <div className="h-80 rounded-xl border border-slate-200 bg-white animate-pulse" />
        </div>
        <div className="h-72 rounded-xl border border-slate-200 bg-white animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Riwayat & Analitik Laboratorium
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Analisis valuasi stok, tren pengeluaran bulanan, proporsi suhu penyimpanan, dan log transaksi historis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
          <ExportMenu
            label="Ekspor Laporan"
            count={hasActiveTxFilters ? filteredTransactions.length : undefined}
            disabled={filteredTransactions.length === 0 && products.length === 0}
            disabledReason="Belum ada data analitik atau transaksi"
            onExportPdf={handleExportAnalyticsPdf}
            onExportCsv={handleExportTransactionsCsv}
            align="right"
          />
          <button
            type="button"
            onClick={onNavigateToInventory}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-400 transition-colors"
          >
            <Package className="h-4 w-4 text-teal-600" aria-hidden="true" />
            <span>Lihat Daftar Stok</span>
            <ArrowRight
              className="h-3.5 w-3.5 text-slate-400"
              aria-hidden="true"
            />
          </button>
        </div>
      </header>

      {/* Compact Analytical Summary Strip */}
      <section
        aria-label="Ringkasan Analitik"
        className="grid grid-cols-1 sm:grid-cols-3 gap-3.5"
      >
        <div className="flex items-center gap-3.5 rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-600 border border-teal-100">
            <TrendingUp className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">
              Total Belanja ({monthsRange} Bulan Terakhir)
            </p>
            <p className="text-lg font-bold text-slate-900 tabular-nums truncate">
              {formatIDR(periodSpendingSummary.grandTotal)}
            </p>
            <p className="text-[11px] text-slate-500 tabular-nums">
              {periodSpendingSummary.txCount} transaksi restock (IN)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 border border-sky-100">
            <Wallet className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">
              Valuasi Aset Inventaris Aktif
            </p>
            <p className="text-lg font-bold text-slate-900 tabular-nums truncate">
              {formatIDR(kpis.totalAssetValue)}
            </p>
            <p className="text-[11px] text-slate-500 tabular-nums">
              {kpis.totalProductTypes} jenis ·{' '}
              {formatNumber(kpis.totalStockUnits)} unit
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
            <Snowflake className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">
              Kebutuhan Cold Storage
            </p>
            <p className="text-lg font-bold text-slate-900 tabular-nums">
              {coldGroup?.percentage ?? 0}%{' '}
              <span className="text-xs font-medium text-slate-500">
                ({coldGroup?.itemCount ?? 0} jenis)
              </span>
            </p>
            <p className="text-[11px] text-slate-500 tabular-nums">
              Suhu Ruang: {ambientGroup?.itemCount ?? 0} jenis (
              {ambientGroup?.percentage ?? 0}%)
            </p>
          </div>
        </div>
      </section>

      {/* Interactive Recharts Grid */}
      <section
        aria-label="Visualisasi Data Laboratorium"
        className="grid grid-cols-1 lg:grid-cols-2 gap-5"
      >
        {/* Chart 1 (Full Width on Desktop): Tren Pengeluaran Belanja Bulanan & Breakdown per Kategori */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] min-w-0">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900">
                Tren Pengeluaran Belanja Bulanan & Breakdown Kategori
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Dihitung dari seluruh transaksi barang masuk (IN) menggunakan harga historis saat transaksi.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* View Toggle */}
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
                <button
                  type="button"
                  onClick={() => setSpendChartView('stacked')}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    spendChartView === 'stacked'
                      ? 'bg-white text-teal-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Per Kategori
                </button>
                <button
                  type="button"
                  onClick={() => setSpendChartView('trend')}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    spendChartView === 'trend'
                      ? 'bg-white text-teal-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tren Total
                </button>
              </div>

              {/* Months Range Toggle */}
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 tabular-nums">
                {([3, 6] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMonthsRange(m)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      monthsRange === m
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {m} Bln
                  </button>
                ))}
              </div>
            </div>
          </div>

          {periodSpendingSummary.grandTotal === 0 ? (
            <div className="mt-4">
              <EmptyState
                compact
                icon={<BarChart3 className="h-6 w-6" aria-hidden="true" />}
                title="Belum ada pengeluaran belanja tercatat"
                description="Catat transaksi Restock (IN) atau selesaikan Rencana Belanja untuk melihat tren belanja bulanan."
              />
            </div>
          ) : (
            <>
              <div className="mt-4 h-[265px] sm:h-[305px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  {spendChartView === 'stacked' ? (
                    <BarChart
                      data={monthlySpending}
                      margin={{ top: 10, right: 12, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#E2E8F0"
                      />
                      <XAxis
                        dataKey="monthLabel"
                        tickFormatter={shortenMonthLabel}
                        tick={{ fontSize: 12, fill: '#475569' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tickFormatter={(v: number) => formatCompactIDR(v)}
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        axisLine={false}
                        tickLine={false}
                        width={76}
                      />
                      <Tooltip
                        content={<MonthlySpendingTooltip />}
                        cursor={{ fill: '#F1F5F9' }}
                        wrapperStyle={{ zIndex: 20 }}
                      />
                      <Bar
                        dataKey="Consumable"
                        stackId="spending"
                        fill={CATEGORY_COLORS.Consumable}
                        maxBarSize={64}
                      />
                      <Bar
                        dataKey="Chemical"
                        stackId="spending"
                        fill={CATEGORY_COLORS.Chemical}
                        maxBarSize={64}
                      />
                      <Bar
                        dataKey="Medium"
                        stackId="spending"
                        fill={CATEGORY_COLORS.Medium}
                        maxBarSize={64}
                      />
                      <Bar
                        dataKey="Others"
                        stackId="spending"
                        fill={CATEGORY_COLORS.Others}
                        radius={[6, 6, 0, 0]}
                        maxBarSize={64}
                      />
                    </BarChart>
                  ) : (
                    <ComposedChart
                      data={monthlySpending}
                      margin={{ top: 10, right: 12, left: 0, bottom: 4 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#E2E8F0"
                      />
                      <XAxis
                        dataKey="monthLabel"
                        tickFormatter={shortenMonthLabel}
                        tick={{ fontSize: 12, fill: '#475569' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tickFormatter={(v: number) => formatCompactIDR(v)}
                        tick={{ fontSize: 11, fill: '#64748B' }}
                        axisLine={false}
                        tickLine={false}
                        width={76}
                      />
                      <Tooltip
                        content={<MonthlySpendingTooltip />}
                        cursor={{ fill: '#F1F5F9' }}
                        wrapperStyle={{ zIndex: 20 }}
                      />
                      <Bar
                        dataKey="totalSpending"
                        name="Total Belanja"
                        fill="#0D9488"
                        fillOpacity={0.22}
                        stroke="#0D9488"
                        strokeWidth={1}
                        radius={[6, 6, 0, 0]}
                        maxBarSize={60}
                      />
                      <Line
                        type="monotone"
                        dataKey="totalSpending"
                        name="Tren Belanja"
                        stroke="#0F766E"
                        strokeWidth={2.5}
                        dot={{
                          r: 4,
                          fill: '#0D9488',
                          stroke: '#FFFFFF',
                          strokeWidth: 2,
                        }}
                        activeDot={{ r: 6, fill: '#0F766E' }}
                      />
                    </ComposedChart>
                  )}
                </ResponsiveContainer>
              </div>

              {/* Category Spend Share Pills */}
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5 border-t border-slate-100 pt-4">
                {periodSpendingSummary.byCategory.map((item) => (
                  <div
                    key={item.category}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5 min-w-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 truncate">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: CATEGORY_COLORS[item.category],
                          }}
                        />
                        <span className="truncate">{item.category}</span>
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500 tabular-nums shrink-0">
                        {item.percentage}%
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-slate-900 tabular-nums truncate">
                      {formatIDR(item.amount)}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Chart 2: Distribusi Stok & Nilai Aset per Kategori */}
        <div className="flex flex-col rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900">
                Distribusi Stok & Nilai Aset per Kategori
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Bandingkan valuasi aset, total unit, dan jumlah jenis barang.
              </p>
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 self-start shrink-0">
              {(
                [
                  { id: 'assetValue', label: 'Nilai (Rp)' },
                  { id: 'totalStock', label: 'Unit Stok' },
                  { id: 'itemCount', label: 'Jenis' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setCategoryMetric(m.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    categoryMetric === m.id
                      ? 'bg-white text-teal-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {products.length === 0 ? (
            <div className="mt-4 flex-1 flex items-center">
              <div className="w-full">
                <EmptyState
                  compact
                  title="Belum ada produk"
                  description="Distribusi kategori akan muncul setelah barang ditambahkan ke inventaris."
                />
              </div>
            </div>
          ) : (
            <>
              <div className="mt-4 h-[240px] sm:h-[260px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={categoryDistribution}
                    margin={{ top: 10, right: 8, left: 0, bottom: 2 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#E2E8F0"
                    />
                    <XAxis
                      dataKey="category"
                      interval={0}
                      tick={{ fontSize: 11, fill: '#475569' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={categoryMetricConfig.tickFormatter}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                      width={categoryMetric === 'assetValue' ? 58 : 42}
                    />
                    <Tooltip
                      content={<CategoryDistributionTooltip />}
                      cursor={{ fill: '#F1F5F9' }}
                      wrapperStyle={{ zIndex: 20 }}
                    />
                    <Bar
                      dataKey={categoryMetricConfig.dataKey}
                      name={categoryMetricConfig.label}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={52}
                    >
                      {categoryDistribution.map((entry) => (
                        <Cell
                          key={entry.category}
                          fill={CATEGORY_COLORS[entry.category]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Structured Legend Cards */}
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 border-t border-slate-100 pt-4">
                {categoryDistribution.map((cat) => (
                  <div
                    key={cat.category}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: CATEGORY_COLORS[cat.category],
                        }}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          {cat.category}
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {cat.itemCount} jenis ·{' '}
                          {formatNumber(cat.totalStock)} unit
                        </p>
                      </div>
                    </div>
                    <div className="text-right tabular-nums shrink-0">
                      <p className="text-xs font-bold text-slate-900">
                        {formatCompactIDR(cat.totalAssetValue)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {cat.percentageOfValue}% aset
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Chart 3: Proporsi Penyimpanan Barang Berdasarkan Suhu */}
        <div className="flex flex-col rounded-xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900">
                Proporsi Penyimpanan Berdasarkan Suhu
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Perbandingan Suhu Ruang vs Cold Storage dan rincian 4 tingkat suhu.
              </p>
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 self-start shrink-0">
              <button
                type="button"
                onClick={() => setStorageChartView('group')}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                  storageChartView === 'group'
                    ? 'bg-white text-teal-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                2 Grup Utama
              </button>
              <button
                type="button"
                onClick={() => setStorageChartView('tier')}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                  storageChartView === 'tier'
                    ? 'bg-white text-teal-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                4 Level Suhu
              </button>
            </div>
          </div>

          {products.length === 0 ? (
            <div className="mt-4 flex-1 flex items-center">
              <div className="w-full">
                <EmptyState
                  compact
                  title="Belum ada data penyimpanan"
                  description="Proporsi suhu penyimpanan akan tampil saat inventaris terisi."
                />
              </div>
            </div>
          ) : (
            <>
              {/* Split Comparison Bar: Suhu Ruang vs Cold Storage */}
              <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-amber-800 tabular-nums">
                    <Sun className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                    Suhu Ruang: {ambientGroup?.itemCount ?? 0} (
                    {ambientGroup?.percentage ?? 0}%)
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-sky-800 tabular-nums">
                    <Snowflake
                      className="h-3.5 w-3.5 text-sky-600"
                      aria-hidden="true"
                    />
                    Pendingin / Freezer: {coldGroup?.itemCount ?? 0} (
                    {coldGroup?.percentage ?? 0}%)
                  </span>
                </div>
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full bg-amber-500 transition-all"
                    style={{ width: `${ambientGroup?.percentage ?? 0}%` }}
                  />
                  <div
                    className="h-full bg-sky-600 transition-all"
                    style={{ width: `${coldGroup?.percentage ?? 0}%` }}
                  />
                </div>
              </div>

              {/* Donut Chart (No Overlapping Outer Labels) */}
              <div className="relative mt-3 h-[205px] sm:h-[220px] w-full min-w-0">
                {/* Centered Total Readout (behind Recharts tooltip layer) */}
                <div className="pointer-events-none absolute inset-0 z-0 flex flex-col items-center justify-center text-center">
                  <span className="text-xl font-bold text-slate-900 tabular-nums">
                    {products.length}
                  </span>
                  <span className="text-[11px] font-medium text-slate-500">
                    Total Jenis
                  </span>
                </div>
                <div className="relative z-10 h-full w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={storagePieData}
                        dataKey="itemCount"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius="56%"
                        outerRadius="82%"
                        paddingAngle={3}
                        startAngle={90}
                        endAngle={-270}
                        animationBegin={0}
                        animationDuration={450}
                        stroke="#FFFFFF"
                        strokeWidth={2}
                      >
                        {storagePieData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        content={<StoragePieTooltip />}
                        wrapperStyle={{ zIndex: 30 }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Companion 4-Tier Breakdown Bars */}
              <div className="mt-3 space-y-2.5 border-t border-slate-100 pt-3.5">
                {storageTierDistribution.map((tier) => (
                  <div key={tier.storage_temp} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-2 min-w-0 font-medium text-slate-700">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{
                            backgroundColor:
                              STORAGE_TIER_COLORS[tier.storage_temp],
                          }}
                        />
                        <span className="truncate">{tier.storage_temp}</span>
                      </span>
                      <span className="shrink-0 font-semibold text-slate-900 tabular-nums">
                        {tier.itemCount} item{' '}
                        <span className="font-normal text-slate-500">
                          ({tier.percentage}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${tier.percentage}%`,
                          backgroundColor:
                            STORAGE_TIER_COLORS[tier.storage_temp],
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </section>

      {/* Riwayat Transaksi Stok (stock_transactions) */}
      <section
        aria-label="Riwayat Transaksi Stok"
        className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden"
      >
        <div className="border-b border-slate-100 px-4 sm:px-5 py-4 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                <History className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Riwayat Transaksi Stok
                </h2>
                <p className="text-xs text-slate-500 tabular-nums">
                  Menampilkan {filteredTransactions.length} dari{' '}
                  {transactionsWithProduct.length} log pergerakan stok
                </p>
              </div>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200/80 bg-sky-50/70 px-2.5 py-1 text-[11px] font-medium text-sky-800 self-start sm:self-auto">
              <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Harga satuan tersimpan sesuai waktu transaksi</span>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
            {/* Search Input */}
            <div className="relative flex-1 min-w-0">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
                placeholder="Cari produk, SKU, atau catatan..."
                aria-label="Cari riwayat transaksi"
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white pl-9 pr-9 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Type Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'ALL', label: 'Semua' },
                  { id: 'IN', label: 'Masuk (IN)' },
                  { id: 'OUT', label: 'Pemakaian (OUT)' },
                  { id: 'ADJUSTMENT', label: 'Penyesuaian' },
                ] as const
              ).map((pill) => {
                const active = typeFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => {
                      setTypeFilter(pill.id);
                      setVisibleCount(PAGE_SIZE);
                    }}
                    className={`min-h-[36px] rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-teal-600 bg-teal-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            {/* Category Select + Reset */}
            <div className="flex items-center gap-2">
              <select
                aria-label="Filter kategori transaksi"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value as TxCategoryFilter);
                  setVisibleCount(PAGE_SIZE);
                }}
                className="min-h-[40px] flex-1 sm:flex-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-700 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
              >
                <option value="ALL">Semua Kategori</option>
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              {hasActiveTxFilters && (
                <button
                  type="button"
                  onClick={resetTxFilters}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {filteredTransactions.length > 0 && filteredInCost > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 tabular-nums">
              <span>
                Total belanja masuk (IN) pada hasil filter:
              </span>
              <span className="font-bold text-slate-900">
                {formatIDR(filteredInCost)}
              </span>
            </div>
          )}
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="p-4 sm:p-5">
            <EmptyState
              compact
              icon={<History className="h-6 w-6" aria-hidden="true" />}
              title="Tidak ada transaksi yang cocok"
              description={
                hasActiveTxFilters
                  ? 'Coba ubah kata kunci pencarian atau reset filter transaksi.'
                  : 'Belum ada pergerakan stok yang tercatat di sistem.'
              }
              action={
                hasActiveTxFilters ? (
                  <button
                    type="button"
                    onClick={resetTxFilters}
                    className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Reset Filter
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onNavigateToInventory}
                    className="rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                  >
                    Buka Daftar Stok
                  </button>
                )
              }
            />
          </div>
        ) : (
          <>
            {/* Desktop Table (>= 768px) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 pl-5 pr-3">Waktu</th>
                    <th className="px-3 py-3">Barang & Kategori</th>
                    <th className="px-3 py-3">Tipe</th>
                    <th className="px-3 py-3 text-right">Jumlah</th>
                    <th className="px-3 py-3 text-right">
                      Harga Satuan (Historis)
                    </th>
                    <th className="px-3 py-3 text-right">Total Biaya</th>
                    <th className="py-3 pl-3 pr-5">Catatan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {displayedTransactions.map((tx) => {
                    const isIn = tx.transaction_type === 'IN';
                    const isOut = tx.transaction_type === 'OUT';
                    const prefix = isIn ? '+' : isOut ? '-' : '±';
                    const qtyTone = isIn
                      ? 'text-emerald-700'
                      : isOut
                        ? 'text-rose-700'
                        : 'text-sky-700';

                    return (
                      <tr
                        key={tx.id}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-3.5 pl-5 pr-3 align-top whitespace-nowrap tabular-nums">
                          <p className="text-xs font-medium text-slate-800">
                            {formatDateTimeID(tx.created_at)}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {formatRelativeTimeID(tx.created_at)}
                          </p>
                        </td>

                        <td className="px-3 py-3.5 align-top">
                          <div className="space-y-1">
                            <p className="font-semibold text-slate-900">
                              {tx.product?.name ?? 'Produk Terhapus'}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {tx.product && (
                                <CategoryBadge
                                  category={tx.product.category}
                                  size="sm"
                                />
                              )}
                              {tx.product?.sku && (
                                <span className="font-mono text-[11px] text-slate-400">
                                  {tx.product.sku}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="px-3 py-3.5 align-top">
                          <TransactionTypeBadge type={tx.transaction_type} />
                        </td>

                        <td
                          className={`px-3 py-3.5 align-top text-right font-bold whitespace-nowrap tabular-nums ${qtyTone}`}
                        >
                          {prefix}
                          {formatNumber(tx.quantity)}{' '}
                          <span className="text-xs font-medium">
                            {tx.product?.unit ?? 'unit'}
                          </span>
                        </td>

                        <td className="px-3 py-3.5 align-top text-right whitespace-nowrap tabular-nums">
                          <p className="text-xs font-medium text-slate-700">
                            {formatIDR(tx.unit_price_at_time)}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            per {tx.product?.unit ?? 'unit'}
                          </p>
                        </td>

                        <td className="px-3 py-3.5 align-top text-right font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                          {formatIDR(tx.total_cost)}
                        </td>

                        <td className="py-3.5 pl-3 pr-5 align-top max-w-[260px]">
                          <p className="text-xs text-slate-600 leading-relaxed break-words">
                            {tx.notes ?? '—'}
                          </p>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List (< 768px) */}
            <div className="md:hidden divide-y divide-slate-100">
              {displayedTransactions.map((tx) => {
                const isIn = tx.transaction_type === 'IN';
                const isOut = tx.transaction_type === 'OUT';
                const prefix = isIn ? '+' : isOut ? '-' : '±';
                const qtyTone = isIn
                  ? 'text-emerald-700'
                  : isOut
                    ? 'text-rose-700'
                    : 'text-sky-700';

                return (
                  <article key={tx.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 leading-snug break-words">
                          {tx.product?.name ?? 'Produk Terhapus'}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {tx.product && (
                            <CategoryBadge
                              category={tx.product.category}
                              size="sm"
                            />
                          )}
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            {formatDateTimeID(tx.created_at)}
                          </span>
                        </div>
                      </div>
                      <TransactionTypeBadge type={tx.transaction_type} />
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-lg border border-slate-200/80 bg-slate-50/80 px-3 py-2 tabular-nums">
                      <div>
                        <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
                          Jumlah
                        </p>
                        <p className={`text-xs font-bold ${qtyTone}`}>
                          {prefix}
                          {formatNumber(tx.quantity)}{' '}
                          {tx.product?.unit ?? 'unit'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
                          Harga Hist.
                        </p>
                        <p className="text-xs font-medium text-slate-700">
                          {formatIDR(tx.unit_price_at_time)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
                          Total
                        </p>
                        <p className="text-xs font-bold text-slate-900">
                          {formatIDR(tx.total_cost)}
                        </p>
                      </div>
                    </div>

                    {tx.notes && (
                      <p className="text-xs text-slate-600 leading-relaxed break-words">
                        {tx.notes}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>

            {/* Load More Footer */}
            {filteredTransactions.length > displayedTransactions.length && (
              <div className="flex items-center justify-center border-t border-slate-100 bg-slate-50/60 px-4 py-3">
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 tabular-nums"
                >
                  <span>
                    Tampilkan Lebih Banyak (
                    {filteredTransactions.length - displayedTransactions.length}{' '}
                    tersisa)
                  </span>
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
