import { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  Loader2,
  Lock,
  Minus,
  PackageCheck,
  Plus,
  RotateCcw,
  ShoppingCart,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useLabStock } from '../../context/LabStockContext';
import type {
  Product,
  RestockPlanWithProduct,
  RestockStatus,
} from '../../types/labstock';
import { exportRestockPlansToCsv } from '../../utils/csvExport';
import { exportRestockPlansToPdf } from '../../utils/pdfExport';
import {
  formatDateTimeID,
  formatIDR,
  formatNumber,
} from '../../utils/formatters';
import {
  getExpiryStatus,
  getStockStatus,
  getSuggestedRestockQty,
} from '../../utils/stockStatus';
import {
  CategoryBadge,
  ExpiryBadge,
  RestockStatusBadge,
  StatusBadge,
  TemperatureBadge,
} from '../common/Badges';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { EmptyState } from '../common/EmptyState';
import { ExportMenu } from '../common/ExportMenu';

export interface AlertsRestockPageProps {
  onNavigateToInventory: (productId?: string) => void;
}

type AlertFilter = 'ALL' | 'CRITICAL' | 'WARNING' | 'EXPIRING';
type PlanStatusFilter = 'ALL' | RestockStatus;
type SectionView = 'BOTH' | 'ALERTS' | 'PLANNER';

interface PlanQtyStepperProps {
  plan: RestockPlanWithProduct;
  disabled: boolean;
  onUpdateQty: (
    plan: RestockPlanWithProduct,
    nextQty: number,
  ) => Promise<boolean>;
}

function PlanQtyStepper({ plan, disabled, onUpdateQty }: PlanQtyStepperProps) {
  const [draft, setDraft] = useState<string>(String(plan.target_qty));

  useEffect(() => {
    setDraft(String(plan.target_qty));
  }, [plan.target_qty]);

  const commitDraft = async () => {
    const trimmed = draft.trim();
    if (trimmed === '') {
      setDraft(String(plan.target_qty));
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setDraft(String(plan.target_qty));
      return;
    }
    const normalized = Number.isInteger(parsed)
      ? parsed
      : Math.round(parsed * 100) / 100;
    if (normalized !== plan.target_qty) {
      setDraft(String(normalized));
      const ok = await onUpdateQty(plan, normalized);
      if (!ok) {
        setDraft(String(plan.target_qty));
      }
    }
  };

  const handleStep = async (delta: number) => {
    if (delta < 0 && plan.target_qty <= 1) return;
    const nextQty =
      delta < 0
        ? Math.max(1, Math.round((plan.target_qty + delta) * 100) / 100)
        : Math.round((plan.target_qty + delta) * 100) / 100;
    if (nextQty === plan.target_qty) return;
    setDraft(String(nextQty));
    const ok = await onUpdateQty(plan, nextQty);
    if (!ok) {
      setDraft(String(plan.target_qty));
    }
  };

  const unitLabel = plan.product?.unit ?? 'unit';

  return (
    <div className="inline-flex items-center gap-1.5">
      <div className="inline-flex items-center rounded-lg border border-slate-300 bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => void handleStep(-1)}
          disabled={disabled || plan.target_qty <= 1}
          aria-label={`Kurangi target beli ${plan.product?.name ?? 'barang'}`}
          title="Kurangi 1"
          className="flex h-9 w-9 items-center justify-center text-slate-600 hover:bg-slate-100 active:bg-slate-200 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <input
          type="number"
          min={0.01}
          step="any"
          inputMode="decimal"
          aria-label={`Target jumlah beli ${plan.product?.name ?? 'barang'}`}
          value={draft}
          disabled={disabled}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => void commitDraft()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.currentTarget.blur();
            }
          }}
          className="h-9 w-16 border-x border-slate-200 bg-white text-center text-sm font-semibold text-slate-900 tabular-nums focus:outline-none focus:bg-teal-50/40 disabled:bg-slate-50"
        />
        <button
          type="button"
          onClick={() => void handleStep(1)}
          disabled={disabled}
          aria-label={`Tambah target beli ${plan.product?.name ?? 'barang'}`}
          title="Tambah 1"
          className="flex h-9 w-9 items-center justify-center text-slate-600 hover:bg-slate-100 active:bg-slate-200 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
      <span className="text-xs font-medium text-slate-500">{unitLabel}</span>
    </div>
  );
}

function WorkflowStepper({ status }: { status: RestockStatus }) {
  const stepIndex =
    status === 'PENDING' ? 0 : status === 'ORDERED' ? 1 : 2;
  const steps = [
    { key: 'PENDING', label: 'Menunggu' },
    { key: 'ORDERED', label: 'Dipesan' },
    { key: 'RECEIVED', label: 'Diterima' },
  ] as const;

  return (
    <div
      className="flex items-center gap-1 text-[11px]"
      aria-label={`Tahap alur: ${steps[stepIndex].label}`}
    >
      {steps.map((step, idx) => {
        const isDone = idx < stepIndex || status === 'RECEIVED';
        const isCurrent = idx === stepIndex && status !== 'RECEIVED';
        return (
          <div key={step.key} className="flex items-center gap-1">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
                isDone
                  ? 'bg-emerald-50 text-emerald-700'
                  : isCurrent
                    ? step.key === 'ORDERED'
                      ? 'bg-sky-50 text-sky-700 ring-1 ring-sky-200'
                      : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                    : 'bg-slate-100 text-slate-400'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isDone
                    ? 'bg-emerald-500'
                    : isCurrent
                      ? step.key === 'ORDERED'
                        ? 'bg-sky-500'
                        : 'bg-amber-500'
                      : 'bg-slate-300'
                }`}
              />
              <span>{step.label}</span>
            </span>
            {idx < steps.length - 1 && (
              <span className="text-slate-300" aria-hidden="true">
                ›
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function getStockBarPercent(currentStock: number, minStock: number): number {
  if (minStock <= 0) {
    return currentStock > 0 ? 100 : 0;
  }
  return Math.max(
    0,
    Math.min(100, Math.round((currentStock / (minStock * 1.5)) * 100)),
  );
}

export function AlertsRestockPage({
  onNavigateToInventory,
}: AlertsRestockPageProps) {
  const {
    operatorName,
    products,
    restockPlansWithProduct,
    activeRestockProductIds,
    loading,
    mutating,
    createRestockPlan,
    updateRestockPlan,
    deleteRestockPlan,
    receiveRestockPlan,
    addToast,
  } = useLabStock();

  const [sectionView, setSectionView] = useState<SectionView>('BOTH');
  const [alertFilter, setAlertFilter] = useState<AlertFilter>('ALL');
  const [planStatusFilter, setPlanStatusFilter] =
    useState<PlanStatusFilter>('ALL');

  // Inline manual add product selector
  const [showManualAdd, setShowManualAdd] = useState(false);
  const [manualProductId, setManualProductId] = useState<string>('');
  const [manualQty, setManualQty] = useState<string>('5');
  const [manualSubmitting, setManualSubmitting] = useState(false);

  // Per-row busy indicators
  const [addingAlertProductId, setAddingAlertProductId] = useState<
    string | null
  >(null);
  const [updatingPlanId, setUpdatingPlanId] = useState<string | null>(null);

  // Receive confirmation modal state (keyed by ID to always read latest live plan)
  const [receivingPlanId, setReceivingPlanId] = useState<string | null>(null);
  const [receiveUnitPrice, setReceiveUnitPrice] = useState<string>('');
  const [receivePriceError, setReceivePriceError] = useState<string | null>(
    null,
  );
  const [receiveNotes, setReceiveNotes] = useState<string>('');
  const [receiveSubmitting, setReceiveSubmitting] = useState(false);

  // Delete confirmation modal state (keyed by ID to always read latest live plan)
  const [deletingPlanId, setDeletingPlanId] = useState<string | null>(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  const receivingPlan = useMemo(
    () =>
      receivingPlanId
        ? (restockPlansWithProduct.find((p) => p.id === receivingPlanId) ??
          null)
        : null,
    [receivingPlanId, restockPlansWithProduct],
  );

  const deletingPlan = useMemo(
    () =>
      deletingPlanId
        ? (restockPlansWithProduct.find((p) => p.id === deletingPlanId) ?? null)
        : null,
    [deletingPlanId, restockPlansWithProduct],
  );

  // Alert items (Critical, Warning, or Expiring/Expired)
  const alertDataset = useMemo(() => {
    const items = products.map((product) => {
      const stockStatus = getStockStatus(
        product.current_stock,
        product.min_stock,
      );
      const expiryStatus = getExpiryStatus(product.expired_date);
      const isStockAlert =
        stockStatus === 'CRITICAL' || stockStatus === 'WARNING';
      const isExpiryAlert =
        expiryStatus === 'EXPIRED' || expiryStatus === 'EXPIRING_SOON';
      return {
        product,
        stockStatus,
        expiryStatus,
        isStockAlert,
        isExpiryAlert,
      };
    });

    const allAlerts = items
      .filter((item) => item.isStockAlert || item.isExpiryAlert)
      .sort((a, b) => {
        const rank = (entry: (typeof items)[number]) => {
          if (entry.product.current_stock <= 0) return 0;
          if (entry.stockStatus === 'CRITICAL') return 1;
          if (entry.expiryStatus === 'EXPIRED') return 2;
          if (entry.stockStatus === 'WARNING') return 3;
          return 4; // EXPIRING_SOON
        };
        const diff = rank(a) - rank(b);
        if (diff !== 0) return diff;
        return a.product.name.localeCompare(b.product.name, 'id');
      });

    return {
      all: allAlerts,
      criticalCount: allAlerts.filter((i) => i.stockStatus === 'CRITICAL')
        .length,
      warningCount: allAlerts.filter((i) => i.stockStatus === 'WARNING').length,
      expiringCount: allAlerts.filter((i) => i.isExpiryAlert).length,
    };
  }, [products]);

  const filteredAlerts = useMemo(() => {
    switch (alertFilter) {
      case 'CRITICAL':
        return alertDataset.all.filter((i) => i.stockStatus === 'CRITICAL');
      case 'WARNING':
        return alertDataset.all.filter((i) => i.stockStatus === 'WARNING');
      case 'EXPIRING':
        return alertDataset.all.filter((i) => i.isExpiryAlert);
      default:
        return alertDataset.all;
    }
  }, [alertDataset, alertFilter]);

  // Restock plan aggregates
  const planSummary = useMemo(() => {
    let pendingCount = 0;
    let pendingCost = 0;
    let orderedCount = 0;
    let orderedCost = 0;
    let receivedCount = 0;
    let receivedCost = 0;

    for (const plan of restockPlansWithProduct) {
      const cost = Math.max(0, plan.estimated_cost);
      if (plan.status === 'PENDING') {
        pendingCount += 1;
        pendingCost += cost;
      } else if (plan.status === 'ORDERED') {
        orderedCount += 1;
        orderedCost += cost;
      } else {
        receivedCount += 1;
        receivedCost += cost;
      }
    }

    return {
      pendingCount,
      pendingCost,
      orderedCount,
      orderedCost,
      receivedCount,
      receivedCost,
      activeCount: pendingCount + orderedCount,
      activeCost: pendingCost + orderedCost,
      totalCount: restockPlansWithProduct.length,
    };
  }, [restockPlansWithProduct]);

  const filteredPlans = useMemo(() => {
    const base =
      planStatusFilter === 'ALL'
        ? restockPlansWithProduct
        : restockPlansWithProduct.filter((p) => p.status === planStatusFilter);

    const orderRank: Record<RestockStatus, number> = {
      PENDING: 0,
      ORDERED: 1,
      RECEIVED: 2,
    };

    return [...base].sort((a, b) => {
      const statusDiff = orderRank[a.status] - orderRank[b.status];
      if (statusDiff !== 0) return statusDiff;
      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });
  }, [restockPlansWithProduct, planStatusFilter]);

  const selectedManualProduct = useMemo(
    () => products.find((p) => p.id === manualProductId) ?? null,
    [products, manualProductId],
  );

  // Initialize manual selector when opened
  useEffect(() => {
    if (!showManualAdd || products.length === 0) return;
    if (!manualProductId || !products.some((p) => p.id === manualProductId)) {
      const preferred =
        products.find((p) => !activeRestockProductIds.has(p.id)) ?? products[0];
      setManualProductId(preferred.id);
      setManualQty(
        String(
          getSuggestedRestockQty(preferred.current_stock, preferred.min_stock),
        ),
      );
    }
  }, [showManualAdd, products, manualProductId, activeRestockProductIds]);

  const handleSelectManualProduct = (nextId: string) => {
    setManualProductId(nextId);
    const prod = products.find((p) => p.id === nextId);
    if (prod) {
      setManualQty(
        String(getSuggestedRestockQty(prod.current_stock, prod.min_stock)),
      );
    }
  };

  const handleManualAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedManualProduct || manualSubmitting || mutating) return;
    const trimmedQty = manualQty.trim();
    const qty = trimmedQty === '' ? Number.NaN : Number(trimmedQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      addToast({
        type: 'warning',
        title: 'Jumlah Tidak Valid',
        description: 'Target jumlah pembelian harus lebih dari 0.',
      });
      return;
    }

    const normalizedQty = Number.isInteger(qty)
      ? qty
      : Math.round(qty * 100) / 100;

    setManualSubmitting(true);
    try {
      await createRestockPlan({
        product_id: selectedManualProduct.id,
        target_qty: normalizedQty,
        estimated_cost: normalizedQty * selectedManualProduct.unit_price,
        status: 'PENDING',
      });
      setShowManualAdd(false);
    } catch {
      // Context handles error toast
    } finally {
      setManualSubmitting(false);
    }
  };

  const handleAddAlertToPlan = async (product: Product) => {
    if (
      addingAlertProductId ||
      mutating ||
      activeRestockProductIds.has(product.id)
    ) {
      return;
    }
    const suggestedQty = getSuggestedRestockQty(
      product.current_stock,
      product.min_stock,
    );
    setAddingAlertProductId(product.id);
    try {
      await createRestockPlan({
        product_id: product.id,
        target_qty: suggestedQty,
        estimated_cost: suggestedQty * product.unit_price,
        status: 'PENDING',
      });
    } catch {
      // Handled by context
    } finally {
      setAddingAlertProductId(null);
    }
  };

  const handleUpdatePlanQty = async (
    plan: RestockPlanWithProduct,
    nextQty: number,
  ): Promise<boolean> => {
    if (plan.status === 'RECEIVED' || mutating) return false;
    setUpdatingPlanId(plan.id);
    try {
      const unitPrice = plan.product?.unit_price ?? 0;
      await updateRestockPlan(plan.id, {
        target_qty: nextQty,
        estimated_cost:
          unitPrice > 0
            ? nextQty * unitPrice
            : plan.target_qty > 0
              ? Math.round((plan.estimated_cost / plan.target_qty) * nextQty)
              : 0,
      });
      return true;
    } catch {
      // Context toast
      return false;
    } finally {
      setUpdatingPlanId(null);
    }
  };

  const handleUpdatePlanStatus = async (
    plan: RestockPlanWithProduct,
    nextStatus: 'PENDING' | 'ORDERED',
  ) => {
    if (plan.status === 'RECEIVED' || mutating) return;
    setUpdatingPlanId(plan.id);
    try {
      await updateRestockPlan(plan.id, { status: nextStatus });
    } catch {
      // Context toast
    } finally {
      setUpdatingPlanId(null);
    }
  };

  const openReceiveModal = (plan: RestockPlanWithProduct) => {
    if (plan.status === 'RECEIVED' || mutating) return;
    setReceivingPlanId(plan.id);
    const defaultPrice =
      plan.product?.unit_price ??
      (plan.target_qty > 0 ? Math.round(plan.estimated_cost / plan.target_qty) : 0);
    setReceiveUnitPrice(String(defaultPrice));
    setReceivePriceError(null);
    setReceiveNotes('');
  };

  const handleConfirmReceive = async () => {
    if (
      !receivingPlan ||
      receivingPlan.status === 'RECEIVED' ||
      receiveSubmitting ||
      mutating
    ) {
      return;
    }
    const trimmedPrice = receiveUnitPrice.trim();
    if (trimmedPrice === '') {
      setReceivePriceError('Harga satuan aktual wajib diisi (minimal Rp 0).');
      addToast({
        type: 'warning',
        title: 'Harga Aktual Wajib Diisi',
        description: 'Masukkan harga satuan aktual (Rp 0 atau lebih).',
      });
      return;
    }
    const parsedPrice = Number(trimmedPrice);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setReceivePriceError('Harga satuan aktual harus berupa angka ≥ 0.');
      addToast({
        type: 'warning',
        title: 'Harga Aktual Tidak Valid',
        description: 'Harga satuan aktual harus berupa angka 0 atau lebih.',
      });
      return;
    }

    setReceivePriceError(null);
    setReceiveSubmitting(true);
    try {
      await receiveRestockPlan(receivingPlan.id, {
        actualUnitPrice: parsedPrice,
        notes: receiveNotes.trim() || null,
      });
      setReceivingPlanId(null);
      setReceiveNotes('');
    } catch {
      // Context toast
    } finally {
      setReceiveSubmitting(false);
    }
  };

  const handleConfirmDeletePlan = async () => {
    if (!deletingPlan || deleteSubmitting || mutating) return;
    setDeleteSubmitting(true);
    try {
      await deleteRestockPlan(deletingPlan.id);
      setDeletingPlanId(null);
    } catch {
      // Context toast
    } finally {
      setDeleteSubmitting(false);
    }
  };

  const restockFilterSummary = useMemo(() => {
    switch (planStatusFilter) {
      case 'PENDING':
        return 'Status: Menunggu (PENDING)';
      case 'ORDERED':
        return 'Status: Dipesan (ORDERED)';
      case 'RECEIVED':
        return 'Status: Diterima (RECEIVED)';
      default:
        return 'Semua Rencana Belanja';
    }
  }, [planStatusFilter]);

  const handleExportPlansPdf = async () => {
    const isFiltered = planStatusFilter !== 'ALL';
    if (filteredPlans.length === 0) {
      addToast({
        type: 'warning',
        title: isFiltered
          ? 'Tidak Ada Rencana Sesuai Filter'
          : 'Daftar Rencana Kosong',
        description: isFiltered
          ? 'Ubah filter status rencana belanja untuk mengekspor laporan yang tersedia.'
          : 'Belum ada rencana belanja untuk diekspor ke PDF.',
      });
      return;
    }
    try {
      await exportRestockPlansToPdf(filteredPlans, {
        operatorName,
        filterSummary: restockFilterSummary,
      });
      addToast({
        type: 'success',
        title: 'Laporan PDF Rencana Diunduh',
        description: isFiltered
          ? `${filteredPlans.length} rencana belanja (${restockFilterSummary}) siap dicetak dalam format PDF.`
          : `Seluruh ${filteredPlans.length} rencana belanja siap dicetak dalam format PDF.`,
      });
    } catch {
      addToast({
        type: 'error',
        title: 'Ekspor PDF Gagal',
        description:
          'Gagal menyiapkan dokumen PDF rencana belanja. Silakan coba lagi.',
      });
    }
  };

  const handleExportPlans = () => {
    const isFiltered = planStatusFilter !== 'ALL';
    if (filteredPlans.length === 0) {
      addToast({
        type: 'warning',
        title: isFiltered
          ? 'Tidak Ada Rencana Sesuai Filter'
          : 'Daftar Rencana Kosong',
        description: isFiltered
          ? 'Ubah filter status rencana belanja untuk mengekspor data yang tersedia.'
          : 'Belum ada rencana belanja untuk diekspor ke CSV.',
      });
      return;
    }
    exportRestockPlansToCsv(filteredPlans);
    addToast({
      type: 'success',
      title: 'Rencana Belanja Diekspor',
      description: isFiltered
        ? `${filteredPlans.length} rencana belanja (sesuai filter ${planStatusFilter}) berhasil diunduh sebagai CSV.`
        : `Seluruh ${filteredPlans.length} rencana belanja berhasil diunduh sebagai CSV.`,
    });
  };

  const receivePreviewPrice = useMemo(() => {
    const trimmed = receiveUnitPrice.trim();
    if (trimmed === '') return null;
    const n = Number(trimmed);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }, [receiveUnitPrice]);

  if (loading && products.length === 0) {
    return (
      <div
        className="space-y-5"
        aria-busy="true"
        aria-label="Memuat peringatan dan rencana belanja"
      >
        <div className="h-8 w-64 rounded-lg bg-slate-200/80 animate-pulse" />
        <div className="h-40 rounded-2xl border border-slate-200 bg-white animate-pulse" />
        <div className="h-64 rounded-xl border border-slate-200 bg-white animate-pulse" />
        <div className="h-64 rounded-xl border border-slate-200 bg-white animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Peringatan & Perencana Belanja
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500">
            Tindak lanjuti barang kritis/kedaluwarsa dan kelola estimasi anggaran pengadaan lab.
          </p>
        </div>

        {/* Section Focus Switcher */}
        <div
          role="tablist"
          aria-label="Tampilan bagian"
          className="inline-flex rounded-xl border border-slate-200 bg-white p-1 self-start sm:self-auto"
        >
          {(
            [
              { id: 'BOTH', label: 'Semua' },
              {
                id: 'ALERTS',
                label: `Peringatan (${alertDataset.all.length})`,
              },
              {
                id: 'PLANNER',
                label: `Rencana (${planSummary.totalCount})`,
              },
            ] as const
          ).map((tab) => {
            const active = sectionView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSectionView(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors tabular-nums ${
                  active
                    ? 'bg-teal-50 text-teal-700 border border-teal-200/80'
                    : 'text-slate-600 hover:text-slate-900 border border-transparent'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Prominent Total Estimasi Biaya Belanja Summary Card */}
      <section
        aria-label="Ringkasan Total Estimasi Biaya Belanja"
        className="rounded-2xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.06)]"
      >
        <div className="rounded-t-2xl bg-gradient-to-r from-teal-700 via-teal-700 to-teal-800 px-5 py-4 sm:px-6 sm:py-5 text-white">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-100">
                <ShoppingCart className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Total Estimasi Biaya Belanja Aktif</span>
              </div>
              <p className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight tabular-nums break-words">
                {formatIDR(planSummary.activeCost)}
              </p>
              <p className="mt-1 text-xs text-teal-100/90 tabular-nums">
                Akumulasi {planSummary.activeCount} rencana aktif (
                {planSummary.pendingCount} Menunggu + {planSummary.orderedCount}{' '}
                Dipesan)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowManualAdd((prev) => !prev)}
                disabled={products.length === 0}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-teal-800 shadow-xs hover:bg-teal-50 transition-colors disabled:opacity-50"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Tambah Barang ke Rencana</span>
              </button>
              <div className="text-slate-900">
                <ExportMenu
                  label="Ekspor Rencana"
                  count={
                    planStatusFilter !== 'ALL' ? filteredPlans.length : undefined
                  }
                  disabled={filteredPlans.length === 0}
                  disabledReason={
                    planStatusFilter !== 'ALL'
                      ? 'Tidak ada rencana pada filter status ini'
                      : 'Belum ada rencana belanja'
                  }
                  onExportPdf={handleExportPlansPdf}
                  onExportCsv={handleExportPlans}
                  align="right"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Status Breakdown Strip */}
        <div className="rounded-b-2xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 bg-white">
          <div className="flex items-center justify-between gap-3 px-5 py-3.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700 border border-amber-200/70">
                <Clock className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">
                  Menunggu (PENDING)
                </p>
                <p className="text-sm font-bold text-slate-900 tabular-nums">
                  {formatIDR(planSummary.pendingCost)}
                </p>
              </div>
            </div>
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 tabular-nums shrink-0">
              {planSummary.pendingCount} item
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 px-5 py-3.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700 border border-sky-200/70">
                <Truck className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">
                  Dipesan (ORDERED)
                </p>
                <p className="text-sm font-bold text-slate-900 tabular-nums">
                  {formatIDR(planSummary.orderedCost)}
                </p>
              </div>
            </div>
            <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700 tabular-nums shrink-0">
              {planSummary.orderedCount} item
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 px-5 py-3.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">
                  Diterima (RECEIVED)
                </p>
                <p className="text-sm font-bold text-slate-900 tabular-nums">
                  {formatIDR(planSummary.receivedCost)}
                </p>
              </div>
            </div>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 tabular-nums shrink-0">
              {planSummary.receivedCount} selesai
            </span>
          </div>
        </div>
      </section>

      {/* Collapsible Manual Add Product to Restock Plan Form */}
      {showManualAdd && (
        <form
          onSubmit={handleManualAddSubmit}
          noValidate
          className="rounded-xl border border-teal-200 bg-teal-50/40 p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Tambah Barang Lain ke Rencana Belanja
              </h2>
              <p className="text-xs text-slate-600">
                Pilih barang inventaris mana saja untuk dijadwalkan pengadaan ulang.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowManualAdd(false)}
              aria-label="Tutup form tambah rencana"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-white hover:text-slate-700"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-6">
              <label
                htmlFor="manual-restock-product"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Pilih Barang Laboratorium
              </label>
              <select
                id="manual-restock-product"
                value={manualProductId}
                onChange={(e) => handleSelectManualProduct(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
              >
                {products.map((p) => {
                  const hasPlan = activeRestockProductIds.has(p.id);
                  return (
                    <option key={p.id} value={p.id}>
                      {p.name} — Stok {p.current_stock}/{p.min_stock} {p.unit} (
                      {formatIDR(p.unit_price)})
                      {hasPlan ? ' • Sudah ada rencana aktif' : ''}
                    </option>
                  );
                })}
              </select>
              {selectedManualProduct &&
                activeRestockProductIds.has(selectedManualProduct.id) && (
                  <p className="mt-1 text-[11px] font-medium text-amber-800">
                    Catatan: Barang ini sudah memiliki rencana belanja aktif di bawah; menyimpan akan menambahkan entri rencana baru.
                  </p>
                )}
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="manual-restock-qty"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Target Beli ({selectedManualProduct?.unit ?? 'unit'})
              </label>
              <input
                id="manual-restock-qty"
                type="number"
                min={0.01}
                step="any"
                inputMode="decimal"
                required
                value={manualQty}
                onChange={(e) => setManualQty(e.target.value)}
                className="w-full min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 tabular-nums focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
              />
            </div>

            <div className="md:col-span-3 flex flex-col gap-1">
              <span className="text-xs text-slate-600 tabular-nums">
                Estimasi:{' '}
                <strong className="text-slate-900">
                  {formatIDR(
                    Math.max(0, Number(manualQty) || 0) *
                      (selectedManualProduct?.unit_price ?? 0),
                  )}
                </strong>
              </span>
              <button
                type="submit"
                disabled={manualSubmitting || mutating || !selectedManualProduct}
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 transition-colors disabled:opacity-60"
              >
                {manualSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Plus className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Simpan ke Rencana</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* SECTION A: Peringatan Stok & Kedaluwarsa */}
      {(sectionView === 'BOTH' || sectionView === 'ALERTS') && (
        <section
          aria-label="Peringatan Stok dan Kedaluwarsa"
          className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden"
        >
          <div className="border-b border-slate-100 px-4 sm:px-5 py-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600 border border-rose-200/80">
                  <AlertOctagon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Peringatan Stok & Kedaluwarsa
                  </h2>
                  <p className="text-xs text-slate-500">
                    Item yang berada di bawah batas aman atau mendekati tanggal kedaluwarsa (≤30 hari).
                  </p>
                </div>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  {
                    id: 'ALL',
                    label: 'Semua Peringatan',
                    count: alertDataset.all.length,
                    activeClass:
                      'bg-slate-900 text-white border-slate-900',
                  },
                  {
                    id: 'CRITICAL',
                    label: 'Kritis / Habis',
                    count: alertDataset.criticalCount,
                    activeClass:
                      'bg-rose-600 text-white border-rose-600',
                  },
                  {
                    id: 'WARNING',
                    label: 'Menipis',
                    count: alertDataset.warningCount,
                    activeClass:
                      'bg-amber-600 text-white border-amber-600',
                  },
                  {
                    id: 'EXPIRING',
                    label: 'Mendekati Kedaluwarsa',
                    count: alertDataset.expiringCount,
                    activeClass:
                      'bg-indigo-600 text-white border-indigo-600',
                  },
                ] as const
              ).map((pill) => {
                const isActive = alertFilter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setAlertFilter(pill.id)}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors tabular-nums ${
                      isActive
                        ? pill.activeClass
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>{pill.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[11px] ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-white text-slate-600 border border-slate-200'
                      }`}
                    >
                      {pill.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {filteredAlerts.length === 0 ? (
            <div className="p-4 sm:p-5">
              <EmptyState
                compact
                icon={
                  alertFilter === 'EXPIRING' ? (
                    <CalendarClock className="h-6 w-6 text-emerald-500" />
                  ) : (
                    <CheckCircle2 className="h-6 w-6 text-emerald-500" />
                  )
                }
                title="Tidak ada peringatan untuk kategori ini"
                description={
                  alertFilter === 'ALL'
                    ? 'Seluruh barang laboratorium saat ini memiliki stok aman dan masa simpan terkendali.'
                    : 'Coba pilih filter "Semua Peringatan" untuk memeriksa kategori peringatan lainnya.'
                }
                action={
                  alertFilter !== 'ALL' ? (
                    <button
                      type="button"
                      onClick={() => setAlertFilter('ALL')}
                      className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Tampilkan Semua Peringatan
                    </button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {filteredAlerts.map(({ product, stockStatus }) => {
                const suggestedQty = getSuggestedRestockQty(
                  product.current_stock,
                  product.min_stock,
                );
                const estimatedLineCost = suggestedQty * product.unit_price;
                const inPlan = activeRestockProductIds.has(product.id);
                const isAdding = addingAlertProductId === product.id;
                const pct = getStockBarPercent(
                  product.current_stock,
                  product.min_stock,
                );

                return (
                  <li
                    key={product.id}
                    className="p-4 sm:px-5 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
                      {/* Identity & Badges */}
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge
                            status={stockStatus}
                            currentStock={product.current_stock}
                            size="sm"
                          />
                          <button
                            type="button"
                            onClick={() => onNavigateToInventory(product.id)}
                            className="inline-flex items-center gap-1 text-left text-sm font-semibold text-slate-900 hover:text-teal-700 hover:underline break-words"
                            title="Buka item di Daftar Stok"
                          >
                            <span>{product.name}</span>
                            <ExternalLink
                              className="h-3.5 w-3.5 shrink-0 text-slate-400"
                              aria-hidden="true"
                            />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                          {product.sku && (
                            <span className="font-mono">{product.sku}</span>
                          )}
                          {product.brand_supplier && (
                            <>
                              {product.sku && <span aria-hidden="true">·</span>}
                              <span>{product.brand_supplier}</span>
                            </>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <CategoryBadge
                            category={product.category}
                            size="sm"
                          />
                          <TemperatureBadge
                            temp={product.storage_temp}
                            compact
                          />
                          <ExpiryBadge expiredDate={product.expired_date} />
                        </div>
                      </div>

                      {/* Stock Progress & Suggested Reorder */}
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5 lg:justify-end shrink-0">
                        <div className="grid grid-cols-2 sm:flex sm:items-center gap-3 sm:gap-5">
                          {/* Stock Bar */}
                          <div className="min-w-[124px]">
                            <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
                              <span
                                className={`font-bold ${
                                  stockStatus === 'CRITICAL'
                                    ? 'text-rose-700'
                                    : stockStatus === 'WARNING'
                                      ? 'text-amber-800'
                                      : 'text-emerald-700'
                                }`}
                              >
                                {formatNumber(product.current_stock)}{' '}
                                {product.unit}
                              </span>
                              <span className="text-slate-500">
                                min {formatNumber(product.min_stock)}
                              </span>
                            </div>
                            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${
                                  stockStatus === 'CRITICAL'
                                    ? 'bg-rose-500'
                                    : stockStatus === 'WARNING'
                                      ? 'bg-amber-500'
                                      : 'bg-emerald-500'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>

                          {/* Suggested Reorder & Est Cost */}
                          <div className="text-right tabular-nums">
                            <p className="text-xs font-semibold text-slate-900">
                              Saran: +{formatNumber(suggestedQty)}{' '}
                              {product.unit}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Est. {formatIDR(estimatedLineCost)}
                            </p>
                          </div>
                        </div>

                        {/* CTA */}
                        <div className="shrink-0">
                          {inPlan ? (
                            <span className="inline-flex w-full sm:w-auto min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-700">
                              <CheckCircle2
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Sudah di Rencana</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => void handleAddAlertToPlan(product)}
                              disabled={mutating || isAdding}
                              className="inline-flex w-full sm:w-auto min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-teal-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                              {isAdding ? (
                                <Loader2
                                  className="h-3.5 w-3.5 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <ShoppingCart
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              )}
                              <span>+ Masuk Rencana Belanja</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* SECTION B: Perencana Belanja (Restock Planner) */}
      {(sectionView === 'BOTH' || sectionView === 'PLANNER') && (
        <section
          aria-label="Perencana Belanja"
          className="rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden"
        >
          <div className="border-b border-slate-100 px-4 sm:px-5 py-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-600 border border-teal-200/80">
                  <ClipboardList className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Perencana Belanja (Restock Planner)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Ubah jumlah target beli secara langsung, pantau status pesanan, lalu terima barang untuk menambah stok otomatis.
                  </p>
                </div>
              </div>
            </div>

            {/* Status Filter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'ALL', label: 'Semua', count: planSummary.totalCount },
                  {
                    id: 'PENDING',
                    label: 'Menunggu',
                    count: planSummary.pendingCount,
                  },
                  {
                    id: 'ORDERED',
                    label: 'Dipesan',
                    count: planSummary.orderedCount,
                  },
                  {
                    id: 'RECEIVED',
                    label: 'Diterima',
                    count: planSummary.receivedCount,
                  },
                ] as const
              ).map((tab) => {
                const isActive = planStatusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPlanStatusFilter(tab.id)}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors tabular-nums ${
                      isActive
                        ? 'border-teal-600 bg-teal-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 text-[11px] ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-white text-slate-600 border border-slate-200'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {filteredPlans.length === 0 ? (
            <div className="p-4 sm:p-5">
              <EmptyState
                compact
                icon={<ShoppingCart className="h-6 w-6" aria-hidden="true" />}
                title={
                  planStatusFilter === 'ALL'
                    ? 'Belum ada rencana belanja'
                    : `Tidak ada rencana berstatus ${
                        planStatusFilter === 'PENDING'
                          ? 'Menunggu'
                          : planStatusFilter === 'ORDERED'
                            ? 'Dipesan'
                            : 'Diterima'
                      }`
                }
                description="Tambahkan item dari Peringatan Stok di atas atau klik tombol Tambah Barang ke Rencana."
                action={
                  planStatusFilter !== 'ALL' ? (
                    <button
                      type="button"
                      onClick={() => setPlanStatusFilter('ALL')}
                      className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Lihat Semua Status
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowManualAdd(true)}
                      disabled={products.length === 0}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Tambah Barang ke Rencana</span>
                    </button>
                  )
                }
              />
            </div>
          ) : (
            <>
              {/* Desktop Table (>= 1024px) */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 pl-5 pr-3">Barang & Penyimpanan</th>
                      <th className="px-3 py-3">Stok Saat Ini</th>
                      <th className="px-3 py-3">Alur Status</th>
                      <th className="px-3 py-3">Target Beli</th>
                      <th className="px-3 py-3 text-right">Estimasi Biaya</th>
                      <th className="py-3 pl-3 pr-5 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredPlans.map((plan) => {
                      const prod = plan.product;
                      const isLocked = plan.status === 'RECEIVED';
                      const isBusy = mutating || updatingPlanId === plan.id;

                      return (
                        <tr
                          key={plan.id}
                          className={`transition-colors ${
                            isLocked
                              ? 'bg-slate-50/50'
                              : 'hover:bg-slate-50/80'
                          }`}
                        >
                          {/* Product Info */}
                          <td className="py-3.5 pl-5 pr-3 align-top">
                            <div className="space-y-1.5">
                              {prod ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onNavigateToInventory(prod.id)
                                  }
                                  className="inline-flex items-center gap-1 text-left font-semibold text-slate-900 hover:text-teal-700 hover:underline"
                                >
                                  <span>{prod.name}</span>
                                </button>
                              ) : (
                                <span className="font-semibold text-slate-500">
                                  Produk Terhapus
                                </span>
                              )}
                              <div className="flex flex-wrap items-center gap-1.5">
                                {prod && (
                                  <>
                                    <CategoryBadge
                                      category={prod.category}
                                      size="sm"
                                    />
                                    <TemperatureBadge
                                      temp={prod.storage_temp}
                                      compact
                                    />
                                  </>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-400 tabular-nums">
                                Dibuat {formatDateTimeID(plan.created_at)}
                              </p>
                            </div>
                          </td>

                          {/* Current Stock */}
                          <td className="px-3 py-3.5 align-top tabular-nums">
                            {prod ? (
                              <div className="space-y-1">
                                <StatusBadge
                                  status={getStockStatus(
                                    prod.current_stock,
                                    prod.min_stock,
                                  )}
                                  currentStock={prod.current_stock}
                                  size="sm"
                                />
                                <p className="text-xs font-semibold text-slate-800">
                                  {formatNumber(prod.current_stock)} {prod.unit}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  Min: {formatNumber(prod.min_stock)}{' '}
                                  {prod.unit}
                                </p>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>

                          {/* Workflow Status */}
                          <td className="px-3 py-3.5 align-top">
                            <div className="space-y-1.5">
                              <RestockStatusBadge status={plan.status} />
                              <WorkflowStepper status={plan.status} />
                            </div>
                          </td>

                          {/* Inline Editable Qty */}
                          <td className="px-3 py-3.5 align-top">
                            {isLocked ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-slate-700 tabular-nums">
                                {formatNumber(plan.target_qty)}{' '}
                                <span className="text-xs font-normal text-slate-500">
                                  {prod?.unit ?? 'unit'}
                                </span>
                              </span>
                            ) : (
                              <PlanQtyStepper
                                plan={plan}
                                disabled={isBusy}
                                onUpdateQty={handleUpdatePlanQty}
                              />
                            )}
                          </td>

                          {/* Estimated / Realized Cost */}
                          <td className="px-3 py-3.5 align-top text-right tabular-nums">
                            <p className="font-bold text-slate-900">
                              {formatIDR(plan.estimated_cost)}
                            </p>
                            {prod && (
                              <p className="mt-0.5 text-[11px] text-slate-500">
                                {isLocked
                                  ? `@ ${formatIDR(
                                      plan.target_qty > 0
                                        ? plan.estimated_cost / plan.target_qty
                                        : prod.unit_price,
                                    )}/${prod.unit} (aktual)`
                                  : `@ ${formatIDR(prod.unit_price)}/${prod.unit}`}
                              </p>
                            )}
                          </td>

                          {/* Actions */}
                          <td className="py-3.5 pl-3 pr-5 align-top text-right">
                            {isLocked ? (
                              <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700">
                                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Diterima — Stok Diperbarui</span>
                              </span>
                            ) : (
                              <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                {plan.status === 'PENDING' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleUpdatePlanStatus(
                                        plan,
                                        'ORDERED',
                                      )
                                    }
                                    disabled={isBusy}
                                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100 transition-colors disabled:opacity-50"
                                  >
                                    <Truck
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                    <span>Tandai Dipesan</span>
                                  </button>
                                )}

                                {plan.status === 'ORDERED' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleUpdatePlanStatus(
                                        plan,
                                        'PENDING',
                                      )
                                    }
                                    disabled={isBusy}
                                    title="Kembalikan status ke Menunggu"
                                    aria-label="Kembalikan ke Menunggu"
                                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors disabled:opacity-50"
                                  >
                                    <RotateCcw
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => openReceiveModal(plan)}
                                  disabled={isBusy || !prod}
                                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 transition-colors disabled:opacity-50"
                                >
                                  <PackageCheck
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>Tandai Diterima</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setDeletingPlanId(plan.id)}
                                  disabled={isBusy}
                                  aria-label={`Hapus rencana belanja ${prod?.name ?? ''}`}
                                  title="Hapus rencana"
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 transition-colors disabled:opacity-50"
                                >
                                  <Trash2
                                    className="h-4 w-4"
                                    aria-hidden="true"
                                  />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile & Tablet Card List (< 1024px) */}
              <div className="lg:hidden divide-y divide-slate-100">
                {filteredPlans.map((plan) => {
                  const prod = plan.product;
                  const isLocked = plan.status === 'RECEIVED';
                  const isBusy = mutating || updatingPlanId === plan.id;

                  return (
                    <article
                      key={plan.id}
                      className={`p-4 space-y-3 ${
                        isLocked ? 'bg-slate-50/50' : 'bg-white'
                      }`}
                    >
                      {/* Row 1: Product & Status */}
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="min-w-0 flex-1">
                          {prod ? (
                            <button
                              type="button"
                              onClick={() => onNavigateToInventory(prod.id)}
                              className="text-left text-sm font-semibold text-slate-900 hover:text-teal-700 hover:underline leading-snug break-words"
                            >
                              {prod.name}
                            </button>
                          ) : (
                            <p className="text-sm font-semibold text-slate-500">
                              Produk Terhapus
                            </p>
                          )}
                          <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                            {prod
                              ? `Stok saat ini: ${formatNumber(prod.current_stock)} / min ${formatNumber(prod.min_stock)} ${prod.unit}`
                              : formatDateTimeID(plan.created_at)}
                          </p>
                        </div>
                        <RestockStatusBadge status={plan.status} />
                      </div>

                      {/* Workflow Stepper & Badges */}
                      <div className="space-y-2">
                        <WorkflowStepper status={plan.status} />
                        {prod && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <CategoryBadge category={prod.category} size="sm" />
                            <TemperatureBadge
                              temp={prod.storage_temp}
                              compact
                            />
                          </div>
                        )}
                      </div>

                      {/* Qty & Estimated Cost Box */}
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3">
                        <div>
                          <p className="text-[11px] font-medium text-slate-500 mb-1">
                            Target Beli
                          </p>
                          {isLocked ? (
                            <p className="text-sm font-bold text-slate-900 tabular-nums">
                              {formatNumber(plan.target_qty)}{' '}
                              {prod?.unit ?? 'unit'}
                            </p>
                          ) : (
                            <PlanQtyStepper
                              plan={plan}
                              disabled={isBusy}
                              onUpdateQty={handleUpdatePlanQty}
                            />
                          )}
                        </div>
                        <div className="text-right tabular-nums">
                          <p className="text-[11px] font-medium text-slate-500">
                            {isLocked ? 'Biaya Aktual' : 'Estimasi Biaya'}
                          </p>
                          <p className="text-base font-bold text-slate-900">
                            {formatIDR(plan.estimated_cost)}
                          </p>
                          {prod && (
                            <p className="text-[11px] text-slate-500">
                              {isLocked
                                ? `@ ${formatIDR(
                                    plan.target_qty > 0
                                      ? plan.estimated_cost / plan.target_qty
                                      : prod.unit_price,
                                  )}/${prod.unit} (aktual)`
                                : `@ ${formatIDR(prod.unit_price)}/${prod.unit}`}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Workflow Actions */}
                      {isLocked ? (
                        <div className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold text-emerald-700">
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Diterima — Stok Diperbarui</span>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          {plan.status === 'PENDING' && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleUpdatePlanStatus(plan, 'ORDERED')
                              }
                              disabled={isBusy}
                              className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-100 disabled:opacity-50"
                            >
                              <Truck className="h-4 w-4" aria-hidden="true" />
                              <span>Tandai Dipesan</span>
                            </button>
                          )}

                          {plan.status === 'ORDERED' && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleUpdatePlanStatus(plan, 'PENDING')
                              }
                              disabled={isBusy}
                              aria-label="Kembalikan ke Menunggu"
                              title="Kembalikan ke Menunggu"
                              className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                            >
                              <RotateCcw
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => openReceiveModal(plan)}
                            disabled={isBusy || !prod}
                            className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <PackageCheck
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                            <span>Tandai Diterima</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeletingPlanId(plan.id)}
                            disabled={isBusy}
                            aria-label={`Hapus rencana ${prod?.name ?? ''}`}
                            title="Hapus rencana"
                            className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </section>
      )}

      {/* Receive Confirmation Modal (Atomic RECEIVED -> Stock + IN Transaction) */}
      <ConfirmDialog
        open={Boolean(receivingPlan)}
        title="Konfirmasi Penerimaan Barang"
        description="Menandai rencana ini sebagai Diterima (RECEIVED) akan otomatis menambah stok produk dan mencatat transaksi Masuk (IN) pada riwayat & analitik pengeluaran."
        confirmLabel="Konfirmasi & Perbarui Stok"
        cancelLabel="Batal"
        tone="success"
        loading={receiveSubmitting || mutating}
        onConfirm={() => void handleConfirmReceive()}
        onCancel={() => {
          if (!receiveSubmitting && !mutating) {
            setReceivingPlanId(null);
          }
        }}
      >
        {receivingPlan && receivingPlan.product && (
          <div className="space-y-4">
            {/* Projected Stock Summary */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Barang Diterima
                </p>
                <p className="text-sm font-semibold text-slate-900">
                  {receivingPlan.product.name}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200/80 tabular-nums">
                <div>
                  <p className="text-[11px] font-medium text-slate-500">
                    Jumlah Masuk
                  </p>
                  <p className="text-sm font-bold text-emerald-700">
                    +{formatNumber(receivingPlan.target_qty)}{' '}
                    {receivingPlan.product.unit}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-slate-500">
                    Proyeksi Stok Baru
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-slate-500">
                      {formatNumber(receivingPlan.product.current_stock)} →
                    </span>
                    <span className="text-sm font-bold text-slate-900">
                      {formatNumber(
                        receivingPlan.product.current_stock +
                          receivingPlan.target_qty,
                      )}{' '}
                      {receivingPlan.product.unit}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200/80 text-xs">
                <span className="text-slate-500">Status setelah diterima</span>
                <StatusBadge
                  status={getStockStatus(
                    receivingPlan.product.current_stock +
                      receivingPlan.target_qty,
                    receivingPlan.product.min_stock,
                  )}
                  currentStock={
                    receivingPlan.product.current_stock +
                    receivingPlan.target_qty
                  }
                  size="sm"
                />
              </div>
            </div>

            {/* Editable Actual Unit Price */}
            <div>
              <label
                htmlFor="receive-actual-price"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Harga Satuan Aktual (IDR / {receivingPlan.product.unit})
              </label>
              <input
                id="receive-actual-price"
                type="number"
                min={0}
                step={500}
                value={receiveUnitPrice}
                disabled={receiveSubmitting || mutating}
                onChange={(e) => {
                  setReceiveUnitPrice(e.target.value);
                  if (receivePriceError) setReceivePriceError(null);
                }}
                aria-invalid={Boolean(receivePriceError)}
                className={`w-full min-h-[42px] rounded-lg border bg-white px-3 py-2 text-sm font-semibold text-slate-900 tabular-nums focus:outline-none focus:ring-2 disabled:bg-slate-50 ${
                  receivePriceError
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/30'
                    : 'border-slate-300 focus:border-teal-600 focus:ring-teal-500/30'
                }`}
              />
              {receivePriceError && (
                <p className="mt-1 text-xs font-medium text-rose-600">
                  {receivePriceError}
                </p>
              )}
              <div className="mt-1.5 flex items-center justify-between text-xs tabular-nums">
                <span className="text-slate-500">
                  Total nilai transaksi masuk (IN):
                </span>
                <span className="font-bold text-slate-900">
                  {receivePreviewPrice === null
                    ? '—'
                    : formatIDR(receivingPlan.target_qty * receivePreviewPrice)}
                </span>
              </div>
            </div>

            {/* Optional Notes */}
            <div>
              <label
                htmlFor="receive-notes"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Catatan Penerimaan (Opsional)
              </label>
              <input
                id="receive-notes"
                type="text"
                value={receiveNotes}
                disabled={receiveSubmitting || mutating}
                onChange={(e) => setReceiveNotes(e.target.value)}
                placeholder="Contoh: No. Faktur PO-2026-042 / Batch lot #A12"
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/30 disabled:bg-slate-50"
              />
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-800">
              <AlertTriangle
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>
                Status <strong>RECEIVED</strong> bersifat final untuk menjaga integritas audit stok.
              </span>
            </div>
          </div>
        )}
      </ConfirmDialog>

      {/* Delete Plan Confirmation Modal */}
      <ConfirmDialog
        open={Boolean(deletingPlan)}
        title="Hapus Rencana Belanja?"
        description={
          deletingPlan
            ? `Rencana pembelian ${deletingPlan.product?.name ?? 'item ini'} sebanyak ${formatNumber(deletingPlan.target_qty)} ${deletingPlan.product?.unit ?? 'unit'} akan dihapus dari daftar rencana.`
            : undefined
        }
        confirmLabel="Hapus Rencana"
        cancelLabel="Batal"
        tone="danger"
        loading={deleteSubmitting || mutating}
        onConfirm={() => void handleConfirmDeletePlan()}
        onCancel={() => {
          if (!deleteSubmitting && !mutating) {
            setDeletingPlanId(null);
          }
        }}
      />
    </div>
  );
}
