import { useState, type ReactNode } from 'react';
import {
  AlertCircle,
  BarChart3,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  RotateCcw,
  ShoppingCart,
} from 'lucide-react';
import { useLabStock } from '../../context/LabStockContext';
import { ConfirmDialog } from '../common/ConfirmDialog';

export type NavTab = 'dashboard' | 'inventory' | 'restock' | 'analytics';

export interface AppShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenAddProduct: () => void;
  children: ReactNode;
}

interface NavItemConfig {
  id: NavTab;
  label: string;
  mobileLabel: string;
  Icon: typeof LayoutDashboard;
  showAlertBadge?: boolean;
}

const NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    mobileLabel: 'Ringkasan',
    Icon: LayoutDashboard,
  },
  {
    id: 'inventory',
    label: 'Daftar Stok',
    mobileLabel: 'Stok',
    Icon: Package,
  },
  {
    id: 'restock',
    label: 'Peringatan & Belanja',
    mobileLabel: 'Belanja',
    Icon: ShoppingCart,
    showAlertBadge: true,
  },
  {
    id: 'analytics',
    label: 'Riwayat & Analitik',
    mobileLabel: 'Analitik',
    Icon: BarChart3,
  },
];

export function AppShell({
  activeTab,
  onSelectTab,
  onOpenAddProduct,
  children,
}: AppShellProps) {
  const {
    mode,
    user,
    analytics,
    mutating,
    error,
    refreshData,
    signOut,
    resetDemoData,
  } = useLabStock();

  const [resetDialogOpen, setResetDialogOpen] = useState(false);

  const alertCount = analytics.kpis.lowStockAlertCount;
  const formattedAlertCount = alertCount > 99 ? '99+' : String(alertCount);
  const showMobileFab = activeTab === 'dashboard' || activeTab === 'inventory';

  const handleConfirmResetDemo = async () => {
    try {
      await resetDemoData();
      setResetDialogOpen(false);
    } catch {
      // toast handled in context
    }
  };

  const handleSignOut = () => {
    void signOut().catch(() => {
      // error toast already handled in LabStockContext
    });
  };

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 lg:flex">
      {/* ================================================================
          DESKTOP FIXED LEFT SIDEBAR (>= 1024px)
      ================================================================ */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 sticky top-0 h-dvh border-r border-slate-200 bg-white z-30">
        {/* Brand Header */}
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-100 shrink-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-white shadow-xs shadow-teal-600/20">
            <FlaskConical className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <span className="block text-base font-bold tracking-tight text-slate-900 leading-none">
              LabStock
            </span>
            <span className="mt-1 block text-[11px] font-medium text-slate-500 truncate">
              Inventaris &amp; Analitik Lab
            </span>
          </div>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Navigasi utama" className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ id, label, Icon, showAlertBadge }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 ${
                  isActive
                    ? 'border border-teal-200/70 bg-teal-50 font-semibold text-teal-700'
                    : 'border border-transparent font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-teal-600' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{label}</span>
                </span>

                {showAlertBadge && alertCount > 0 && (
                  <span
                    aria-label={`${alertCount} peringatan stok`}
                    className={`inline-flex min-w-[22px] h-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums ${
                      analytics.kpis.criticalCount > 0
                        ? 'bg-rose-600 text-white'
                        : 'bg-amber-500 text-white'
                    }`}
                  >
                    {formattedAlertCount}
                  </span>
                )}
              </button>
            );
          })}

          <div className="pt-3 mt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onOpenAddProduct}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-teal-600 px-3 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-teal-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Tambah Barang</span>
            </button>
          </div>
        </nav>

        {/* Bottom Mode & Account Card */}
        <div className="p-3 border-t border-slate-200 shrink-0">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              {mode === 'demo' ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  Mode Demo
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Supabase Live
                </span>
              )}
              <span className="text-[11px] text-slate-400 tabular-nums">
                {analytics.kpis.totalProductTypes} item
              </span>
            </div>

            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-800">
                {user?.displayName ?? 'Analis Lab'}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {user?.email ?? 'demo@labstock.local'}
              </p>
            </div>

            <div className="flex flex-col gap-1.5 pt-1 border-t border-slate-200/70">
              {mode === 'demo' && (
                <button
                  type="button"
                  onClick={() => setResetDialogOpen(true)}
                  disabled={mutating}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  <span>Reset Data Demo</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleSignOut}
                disabled={mutating}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition-colors disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{mode === 'demo' ? 'Keluar / Ganti Mode' : 'Keluar'}</span>
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* ================================================================
          MAIN COLUMN (TABLET TOP BAR + MOBILE HEADER + WORKSPACE)
      ================================================================ */}
      <div className="flex-1 min-w-0 flex flex-col min-h-dvh">
        {/* TABLET STICKY TOP NAVIGATION (768px - 1023px) */}
        <header className="hidden md:block lg:hidden sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="h-14 px-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-white">
                <FlaskConical className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <span className="font-bold text-slate-900 tracking-tight">
                  LabStock
                </span>
              </div>
              {mode === 'demo' ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                  Mode Demo
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                  Live
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 max-w-[160px] truncate">
                {user?.email}
              </span>
              {mode === 'demo' && (
                <button
                  type="button"
                  onClick={() => setResetDialogOpen(true)}
                  disabled={mutating}
                  title="Reset Data Demo"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                disabled={mutating}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </div>
          </div>

          {/* Tablet Horizontal Nav Tabs */}
          <nav
            aria-label="Navigasi tablet"
            className="px-5 flex items-center gap-1 border-t border-slate-100"
          >
            {NAV_ITEMS.map(({ id, label, Icon, showAlertBadge }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectTab(id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm transition-colors whitespace-nowrap ${
                    isActive
                      ? 'border-teal-600 font-semibold text-teal-700'
                      : 'border-transparent font-medium text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                  {showAlertBadge && alertCount > 0 && (
                    <span
                      className={`inline-flex min-w-[20px] h-[18px] items-center justify-center rounded-full px-1.5 text-[10px] font-bold tabular-nums ${
                        analytics.kpis.criticalCount > 0
                          ? 'bg-rose-600 text-white'
                          : 'bg-amber-500 text-white'
                      }`}
                    >
                      {formattedAlertCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </header>

        {/* MOBILE STICKY COMPACT HEADER (< 768px) */}
        <header className="md:hidden sticky top-0 z-30 h-14 px-4 border-b border-slate-200 bg-white/95 backdrop-blur flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-white">
              <FlaskConical className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="font-bold text-slate-900 tracking-tight text-base truncate">
              LabStock
            </span>
            {mode === 'demo' ? (
              <span className="inline-flex shrink-0 items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                Demo
              </span>
            ) : (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Live
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {mode === 'demo' && (
              <button
                type="button"
                onClick={() => setResetDialogOpen(true)}
                disabled={mutating}
                aria-label="Reset Data Demo"
                title="Reset Data Demo"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-50"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              disabled={mutating}
              aria-label="Keluar atau ganti mode"
              title="Keluar"
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-600 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* MAIN WORKSPACE CONTENT */}
        <main className="flex-1 min-w-0 w-full max-w-7xl mx-auto px-4 pt-4 pb-24 md:px-5 md:py-5 lg:px-6 xl:px-8 lg:py-6 space-y-5">
          {error && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertCircle
                  className="h-4 w-4 shrink-0 text-rose-600"
                  aria-hidden="true"
                />
                <span className="break-words">{error}</span>
              </div>
              <button
                type="button"
                onClick={() => void refreshData()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Coba Lagi</span>
              </button>
            </div>
          )}

          {children}
        </main>
      </div>

      {/* ================================================================
          MOBILE FLOATING ACTION BUTTON (+)
      ================================================================ */}
      {showMobileFab && (
        <button
          type="button"
          onClick={onOpenAddProduct}
          aria-label="Tambah Barang Baru"
          title="Tambah Barang Baru"
          className="md:hidden fixed bottom-20 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-teal-600 text-white shadow-lg shadow-teal-600/30 hover:bg-teal-700 active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/50"
        >
          <Plus className="h-6 w-6" aria-hidden="true" />
        </button>
      )}

      {/* ================================================================
          MOBILE FIXED BOTTOM NAVIGATION BAR (< 768px)
      ================================================================ */}
      <nav
        aria-label="Navigasi mobile"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 border-t border-slate-200 bg-white/95 backdrop-blur grid grid-cols-4 pb-safe"
      >
        {NAV_ITEMS.map(({ id, mobileLabel, Icon, showAlertBadge }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[11px] transition-colors ${
                isActive
                  ? 'font-semibold text-teal-600'
                  : 'font-medium text-slate-500'
              }`}
            >
              {isActive && (
                <span className="absolute top-0 h-0.5 w-8 rounded-full bg-teal-600" />
              )}
              <span className="relative flex items-center justify-center">
                <Icon className="h-5 w-5" aria-hidden="true" />
                {showAlertBadge && alertCount > 0 && (
                  <span
                    aria-label={`${alertCount} peringatan stok`}
                    className={`absolute -top-1.5 -right-2.5 flex min-w-[18px] h-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-white tabular-nums ${
                      analytics.kpis.criticalCount > 0
                        ? 'bg-rose-600'
                        : 'bg-amber-500'
                    }`}
                  >
                    {formattedAlertCount}
                  </span>
                )}
              </span>
              <span className="leading-tight truncate max-w-full px-1">
                {mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Reset Demo Confirmation Dialog */}
      <ConfirmDialog
        open={resetDialogOpen}
        title="Reset Data Demo?"
        description="Seluruh perubahan inventaris, riwayat transaksi, dan rencana belanja lokal akan dikembalikan ke data sampel awal laboratorium."
        confirmLabel="Reset Data Demo"
        cancelLabel="Batal"
        tone="danger"
        loading={mutating}
        onConfirm={() => void handleConfirmResetDemo()}
        onCancel={() => setResetDialogOpen(false)}
      />
    </div>
  );
}
