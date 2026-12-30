import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  AlertCircle,
  BarChart3,
  Check,
  Database,
  FlaskConical,
  LayoutDashboard,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  ShoppingCart,
  User,
  X,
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

function SupabaseInfoModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full sm:max-w-[440px] max-h-[90dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-slate-200/90 bg-white shadow-2xl shadow-slate-900/15 overflow-hidden"
      >
        <div className="px-5 pt-5 pb-4 sm:px-6 sm:pt-6 shrink-0">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-200/80 bg-sky-50 text-sky-600">
              <Database className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1 pt-0.5">
              <h2
                id={titleId}
                className="text-[15px] sm:text-base font-semibold text-slate-900 leading-snug"
              >
                Hubungkan Database Supabase
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Saat ini aplikasi berjalan di Mode Lokal (browser).
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup informasi Supabase"
              title="Tutup"
              className="-mt-1 -mr-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <p className="mt-3 text-sm text-slate-600 leading-relaxed">
            Untuk sinkronisasi data antar perangkat (misal 1–2 anggota tim lab)
            secara real-time tanpa login rumit, tambahkan kredensial proyek
            Supabase Anda di file{' '}
            <code className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800">
              .env
            </code>
            :
          </p>

          <pre className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-slate-900 p-3 font-mono text-xs text-teal-200 leading-relaxed">
{`SUPABASE_URL=https://proyek-anda.supabase.co
SUPABASE_ANON_KEY=kunci-anon-supabase-anda`}
          </pre>

          <ol className="mt-3 space-y-1.5 text-xs text-slate-600 list-decimal list-inside leading-relaxed">
            <li>
              Jalankan skema{' '}
              <code className="font-mono text-[11px] text-slate-800">
                supabase/migrations/001_initial_schema.sql
              </code>{' '}
              di SQL Editor Supabase.
            </li>
            <li>
              Simpan variabel di atas ke file{' '}
              <code className="font-mono text-[11px] text-slate-800">.env</code>{' '}
              (lihat{' '}
              <code className="font-mono text-[11px] text-slate-800">
                .env.example
              </code>
              ).
            </li>
            <li>
              Muat ulang server aplikasi — status akan otomatis berubah menjadi{' '}
              <strong className="text-emerald-700">Supabase Aktif</strong>.
            </li>
          </ol>
        </div>

        <div className="flex justify-end border-t border-slate-200/80 bg-slate-50 px-5 sm:px-6 pt-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[40px] w-full sm:w-auto items-center justify-center rounded-lg bg-teal-600 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
          >
            Mengerti
          </button>
        </div>
      </div>
    </div>
  );
}

export function AppShell({
  activeTab,
  onSelectTab,
  onOpenAddProduct,
  children,
}: AppShellProps) {
  const {
    mode,
    operatorName,
    setOperatorName,
    analytics,
    mutating,
    error,
    refreshData,
    resetDemoData,
  } = useLabStock();

  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [supabaseInfoOpen, setSupabaseInfoOpen] = useState(false);
  const [editingOperator, setEditingOperator] = useState(false);
  const [operatorDraft, setOperatorDraft] = useState(operatorName);
  const operatorInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setOperatorDraft(operatorName);
  }, [operatorName]);

  useEffect(() => {
    if (editingOperator) {
      const rafId = window.requestAnimationFrame(() => {
        operatorInputRef.current?.focus();
        operatorInputRef.current?.select();
      });
      return () => window.cancelAnimationFrame(rafId);
    }
  }, [editingOperator]);

  const alertCount = analytics.kpis.lowStockAlertCount;
  const formattedAlertCount = alertCount > 99 ? '99+' : String(alertCount);
  const showMobileFab = activeTab === 'dashboard' || activeTab === 'inventory';

  const handleSaveOperator = (event?: FormEvent) => {
    event?.preventDefault();
    const cleaned = operatorDraft.trim();
    setOperatorName(cleaned || 'Tim Lab');
    setEditingOperator(false);
  };

  const handleCancelOperator = () => {
    setOperatorDraft(operatorName);
    setEditingOperator(false);
  };

  const handleConfirmResetDemo = async () => {
    try {
      await resetDemoData();
      setResetDialogOpen(false);
    } catch {
      // toast handled in context
    }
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
        <nav
          aria-label="Navigasi utama"
          className="flex-1 p-3 space-y-1 overflow-y-auto"
        >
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

        {/* Bottom Small-Team Workspace & Mode Card */}
        <div className="p-3 border-t border-slate-200 shrink-0">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              {mode === 'demo' ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  Mode Lokal
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Supabase Aktif
                </span>
              )}
              <span className="text-[11px] text-slate-400 tabular-nums">
                {analytics.kpis.totalProductTypes} item
              </span>
            </div>

            {/* Editable Operator Name Row */}
            <div>
              <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-400 mb-1">
                Operator Lab
              </span>
              {editingOperator ? (
                <form
                  onSubmit={handleSaveOperator}
                  className="flex items-center gap-1"
                >
                  <input
                    ref={operatorInputRef}
                    type="text"
                    maxLength={32}
                    value={operatorDraft}
                    onChange={(e) => setOperatorDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        handleCancelOperator();
                      }
                    }}
                    aria-label="Nama operator lab"
                    placeholder="Tim Lab"
                    className="min-w-0 flex-1 rounded-md border border-teal-400 bg-white px-2 py-1 text-xs font-medium text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/30"
                  />
                  <button
                    type="submit"
                    aria-label="Simpan nama operator"
                    title="Simpan"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-teal-600 text-white hover:bg-teal-700"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelOperator}
                    aria-label="Batal ubah nama operator"
                    title="Batal"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:bg-slate-100"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </form>
              ) : (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/70 bg-white px-2.5 py-1.5">
                  <span className="flex items-center gap-1.5 min-w-0">
                    <User
                      className="h-3.5 w-3.5 shrink-0 text-teal-600"
                      aria-hidden="true"
                    />
                    <span className="truncate text-xs font-semibold text-slate-800">
                      {operatorName}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingOperator(true)}
                    aria-label="Ubah nama operator"
                    title="Ubah nama operator"
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                  >
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            {/* Local Mode Controls */}
            {mode === 'demo' && (
              <div className="flex flex-col gap-1.5 pt-1.5 border-t border-slate-200/70">
                <button
                  type="button"
                  onClick={() => setResetDialogOpen(true)}
                  disabled={mutating}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-50"
                >
                  <RotateCcw
                    className="h-3.5 w-3.5 text-slate-500"
                    aria-hidden="true"
                  />
                  <span>Reset Data Awal</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSupabaseInfoOpen(true)}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200/80 bg-transparent px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:border-sky-200 hover:bg-sky-50 hover:text-sky-700 transition-colors"
                >
                  <Database className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Info Supabase</span>
                </button>
              </div>
            )}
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
              <span className="font-bold text-slate-900 tracking-tight">
                LabStock
              </span>
              {mode === 'demo' ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                  Mode Lokal
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Supabase Aktif
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {editingOperator ? (
                <form
                  onSubmit={handleSaveOperator}
                  className="flex items-center gap-1"
                >
                  <input
                    type="text"
                    maxLength={32}
                    value={operatorDraft}
                    onChange={(e) => setOperatorDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') handleCancelOperator();
                    }}
                    aria-label="Nama operator lab"
                    className="w-32 rounded-md border border-teal-400 bg-white px-2 py-1 text-xs font-medium text-slate-900 focus-visible:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Simpan nama operator"
                    className="flex h-7 w-7 items-center justify-center rounded-md bg-teal-600 text-white hover:bg-teal-700"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelOperator}
                    aria-label="Batal"
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingOperator(true)}
                  title="Klik untuk ubah nama operator"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  <User className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" />
                  <span className="max-w-[120px] truncate">{operatorName}</span>
                  <Pencil className="h-3 w-3 text-slate-400" aria-hidden="true" />
                </button>
              )}

              {mode === 'demo' && (
                <>
                  <button
                    type="button"
                    onClick={() => setSupabaseInfoOpen(true)}
                    title="Info koneksi Supabase"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-sky-200 hover:bg-sky-50 hover:text-sky-700"
                  >
                    <Database className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Supabase</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setResetDialogOpen(true)}
                    disabled={mutating}
                    title="Reset Data Awal"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                </>
              )}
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
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                Lokal
              </span>
            ) : (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Supabase
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            {mode === 'demo' ? (
              <>
                <button
                  type="button"
                  onClick={() => setSupabaseInfoOpen(true)}
                  aria-label="Info koneksi Supabase"
                  title="Info Supabase"
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-500 hover:bg-sky-50 hover:text-sky-700"
                >
                  <Database className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setResetDialogOpen(true)}
                  disabled={mutating}
                  aria-label="Reset Data Awal"
                  title="Reset Data Awal"
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 max-w-[120px]">
                <User className="h-3 w-3 shrink-0 text-teal-600" aria-hidden="true" />
                <span className="truncate">{operatorName}</span>
              </span>
            )}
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
        className="md:hidden fixed bottom-0 inset-x-0 z-40 min-h-[4rem] h-[calc(4rem+env(safe-area-inset-bottom,0px))] pb-[env(safe-area-inset-bottom,0px)] border-t border-slate-200 bg-white/95 backdrop-blur grid grid-cols-4"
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

      {/* Reset Local Data Confirmation Dialog */}
      <ConfirmDialog
        open={resetDialogOpen}
        title="Reset Data Awal?"
        description="Seluruh perubahan inventaris, riwayat transaksi, dan rencana belanja lokal akan dikembalikan ke data sampel awal laboratorium."
        confirmLabel="Reset Data Awal"
        cancelLabel="Batal"
        tone="danger"
        loading={mutating}
        onConfirm={() => void handleConfirmResetDemo()}
        onCancel={() => setResetDialogOpen(false)}
      />

      {/* Supabase Connection Info Modal */}
      <SupabaseInfoModal
        open={supabaseInfoOpen}
        onClose={() => setSupabaseInfoOpen(false)}
      />
    </div>
  );
}
