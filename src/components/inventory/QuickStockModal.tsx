import { useEffect, useId, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Loader2,
  Minus,
  Plus,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useLabStock } from '../../context/LabStockContext';
import type { Product, TransactionType } from '../../types/labstock';
import { formatIDR, formatNumber } from '../../utils/formatters';
import { getStockStatus } from '../../utils/stockStatus';
import { StatusBadge, TemperatureBadge } from '../common/Badges';

export interface QuickStockModalProps {
  product: Product | null;
  initialType: TransactionType;
  onClose: () => void;
}

const QUICK_QTY_CHIPS = [1, 2, 5, 10] as const;

export function QuickStockModal({
  product,
  initialType,
  onClose,
}: QuickStockModalProps) {
  const { recordStockMovement, mutating } = useLabStock();
  const titleId = useId();

  const [txType, setTxType] = useState<TransactionType>(initialType);
  const [quantity, setQuantity] = useState<string>('1');
  const [adjustmentTarget, setAdjustmentTarget] = useState<string>('0');
  const [unitPrice, setUnitPrice] = useState<string>('0');
  const [notes, setNotes] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!product) return;
    const safeInitialType: TransactionType =
      initialType === 'OUT' && product.current_stock <= 0 ? 'IN' : initialType;
    setTxType(safeInitialType);
    const defaultQty =
      safeInitialType === 'OUT' && product.current_stock < 1 && product.current_stock > 0
        ? product.current_stock
        : 1;
    setQuantity(String(defaultQty));
    setAdjustmentTarget(String(product.current_stock));
    setUnitPrice(String(product.unit_price));
    setNotes('');
    setFormError(null);
    setSubmitting(false);
  }, [product, initialType]);

  useEffect(() => {
    if (!product) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting && !mutating) {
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
  }, [product, submitting, mutating, onClose]);

  if (!product) return null;

  const isBusy = submitting || mutating;
  const parsedQty = quantity.trim() === '' ? Number.NaN : Number(quantity);
  const parsedTarget =
    adjustmentTarget.trim() === '' ? Number.NaN : Number(adjustmentTarget);
  const parsedUnitPrice =
    unitPrice.trim() === '' ? Number.NaN : Number(unitPrice);

  const validQty = Number.isFinite(parsedQty) && parsedQty > 0 ? parsedQty : 0;
  const isTargetValid = Number.isFinite(parsedTarget) && parsedTarget >= 0;
  const validTarget = isTargetValid ? parsedTarget : product.current_stock;
  const isUnitPriceValid =
    txType !== 'IN' ||
    (Number.isFinite(parsedUnitPrice) && parsedUnitPrice >= 0);
  const effectiveUnitPrice =
    txType === 'IN' && Number.isFinite(parsedUnitPrice) && parsedUnitPrice >= 0
      ? parsedUnitPrice
      : product.unit_price;

  const projectedStock =
    txType === 'IN'
      ? product.current_stock + validQty
      : txType === 'OUT'
        ? Math.max(0, product.current_stock - validQty)
        : validTarget;

  const deltaQty =
    txType === 'ADJUSTMENT'
      ? Math.abs(validTarget - product.current_stock)
      : validQty;

  const totalCost = deltaQty * effectiveUnitPrice;
  const currentStatus = getStockStatus(product.current_stock, product.min_stock);
  const projectedStatus = getStockStatus(projectedStock, product.min_stock);

  const outExceedsStock =
    txType === 'OUT' && validQty > product.current_stock;
  const adjustmentNoChange =
    txType === 'ADJUSTMENT' && isTargetValid && validTarget === product.current_stock;

  const canSubmit =
    !isBusy &&
    (txType === 'ADJUSTMENT'
      ? isTargetValid && !adjustmentNoChange
      : validQty > 0 && !outExceedsStock) &&
    isUnitPriceValid;

  const handleStepQty = (delta: number) => {
    const base = Number.isFinite(parsedQty) ? parsedQty : 0;
    let next = Math.max(1, base + delta);
    if (txType === 'OUT') {
      next = Math.min(next, product.current_stock);
    }
    setQuantity(String(next));
    setFormError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isBusy) return;
    setFormError(null);

    if (txType !== 'ADJUSTMENT' && (!Number.isFinite(parsedQty) || parsedQty <= 0)) {
      setFormError('Jumlah transaksi harus lebih dari 0.');
      return;
    }

    if (txType === 'OUT' && validQty > product.current_stock) {
      setFormError(
        `Jumlah pemakaian melebihi stok tersedia (${formatNumber(product.current_stock)} ${product.unit}).`,
      );
      return;
    }

    if (txType === 'IN' && !isUnitPriceValid) {
      setFormError('Harga satuan wajib diisi dengan angka 0 atau lebih.');
      return;
    }

    if (txType === 'ADJUSTMENT') {
      if (!isTargetValid) {
        setFormError('Stok aktual hasil opname wajib diisi dengan angka 0 atau lebih.');
        return;
      }
      if (validTarget === product.current_stock) {
        setFormError('Target stok baru sama dengan stok saat ini.');
        return;
      }
    }

    setSubmitting(true);
    try {
      await recordStockMovement({
        product_id: product.id,
        transaction_type: txType,
        quantity: txType === 'ADJUSTMENT' ? undefined : validQty,
        adjustment_target: txType === 'ADJUSTMENT' ? validTarget : undefined,
        unit_price_at_time: txType === 'IN' ? effectiveUnitPrice : undefined,
        notes: notes.trim() || null,
      });
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error && err.message
          ? err.message
          : 'Gagal mencatat pergerakan stok.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const submitButtonClass =
    txType === 'IN'
      ? 'bg-emerald-600 hover:bg-emerald-700 focus-visible:ring-emerald-500/40'
      : txType === 'OUT'
        ? 'bg-rose-600 hover:bg-rose-700 focus-visible:ring-rose-500/40'
        : 'bg-teal-600 hover:bg-teal-700 focus-visible:ring-teal-500/40';

  const submitLabel =
    txType === 'IN'
      ? `Catat Restock (+${formatNumber(validQty)} ${product.unit})`
      : txType === 'OUT'
        ? `Catat Pemakaian (-${formatNumber(validQty)} ${product.unit})`
        : `Simpan Penyesuaian (${formatNumber(validTarget)} ${product.unit})`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/45 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isBusy) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full sm:max-w-md max-h-[92dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-slate-200/90 bg-white shadow-2xl shadow-slate-900/15 overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 px-5 sm:px-6 py-4 shrink-0">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-base font-bold text-slate-900 leading-snug break-words"
            >
              {product.name}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums">
                Stok: {formatNumber(product.current_stock)} {product.unit}
              </span>
              <TemperatureBadge temp={product.storage_temp} compact />
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            aria-label="Tutup dialog pergerakan stok"
            title="Tutup"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex flex-col flex-1 min-h-0"
          noValidate
        >
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {/* Segmented Mode Tabs */}
            <div
              role="tablist"
              aria-label="Jenis pergerakan stok"
              className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={txType === 'IN'}
                onClick={() => {
                  setTxType('IN');
                  setFormError(null);
                }}
                className={`min-h-[38px] inline-flex items-center justify-center gap-1 rounded-lg px-2 text-xs font-semibold transition-all ${
                  txType === 'IN'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ArrowDownLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Restock</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={txType === 'OUT'}
                disabled={product.current_stock <= 0}
                onClick={() => {
                  setTxType('OUT');
                  if (parsedQty > product.current_stock) {
                    setQuantity(String(product.current_stock));
                  }
                  setFormError(null);
                }}
                className={`min-h-[38px] inline-flex items-center justify-center gap-1 rounded-lg px-2 text-xs font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                  txType === 'OUT'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Pemakaian</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={txType === 'ADJUSTMENT'}
                onClick={() => {
                  setTxType('ADJUSTMENT');
                  setFormError(null);
                }}
                className={`min-h-[38px] inline-flex items-center justify-center gap-1 rounded-lg px-2 text-xs font-semibold transition-all ${
                  txType === 'ADJUSTMENT'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Opname</span>
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                  aria-hidden="true"
                />
                <span>{formError}</span>
              </div>
            )}

            {/* Quantity Controls OR Adjustment Target */}
            {txType === 'ADJUSTMENT' ? (
              <div>
                <label
                  htmlFor="quick-stock-target"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Stok Aktual Hasil Opname ({product.unit})
                </label>
                <input
                  id="quick-stock-target"
                  type="number"
                  min={0}
                  step="any"
                  required
                  value={adjustmentTarget}
                  onChange={(e) => {
                    setAdjustmentTarget(e.target.value);
                    setFormError(null);
                  }}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 text-lg font-bold text-slate-900 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600"
                />
                {!isTargetValid ? (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    Masukkan angka stok aktual 0 atau lebih.
                  </p>
                ) : adjustmentNoChange ? (
                  <p className="mt-1 text-xs text-amber-700">
                    Ubah angka stok agar berbeda dari stok saat ini ({formatNumber(product.current_stock)} {product.unit}).
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-slate-500">
                    Masukkan jumlah fisik aktual di laboratorium. Selisih akan
                    otomatis dicatat ke riwayat transaksi.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                <label
                  htmlFor="quick-stock-qty"
                  className="block text-xs font-semibold text-slate-700"
                >
                  {txType === 'IN'
                    ? `Jumlah Masuk (${product.unit})`
                    : `Jumlah Pemakaian (${product.unit})`}
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleStepQty(-1)}
                    disabled={parsedQty <= 1}
                    aria-label="Kurangi jumlah"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <input
                    id="quick-stock-qty"
                    type="number"
                    min={0.01}
                    max={txType === 'OUT' ? product.current_stock : undefined}
                    step="any"
                    required
                    value={quantity}
                    onChange={(e) => {
                      setQuantity(e.target.value);
                      setFormError(null);
                    }}
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-center text-lg font-bold text-slate-900 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600"
                  />
                  <button
                    type="button"
                    onClick={() => handleStepQty(1)}
                    disabled={
                      txType === 'OUT' && parsedQty >= product.current_stock
                    }
                    aria-label="Tambah jumlah"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Quick-Step Chips */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-500 mr-1">
                    Cepat:
                  </span>
                  {QUICK_QTY_CHIPS.map((preset) => {
                    const chipDisabled =
                      txType === 'OUT' && preset > product.current_stock;
                    const isSelected = parsedQty === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        disabled={chipDisabled}
                        onClick={() => {
                          setQuantity(String(preset));
                          setFormError(null);
                        }}
                        className={`min-h-[34px] min-w-[44px] rounded-lg border px-2.5 text-xs font-semibold tabular-nums transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
                          isSelected
                            ? txType === 'IN'
                              ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                              : 'border-rose-600 bg-rose-50 text-rose-700'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {txType === 'IN' ? `+${preset}` : `-${preset}`}
                      </button>
                    );
                  })}
                  {txType === 'OUT' && product.current_stock > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuantity(String(product.current_stock));
                        setFormError(null);
                      }}
                      className="min-h-[34px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                    >
                      Semua ({formatNumber(product.current_stock)})
                    </button>
                  )}
                </div>

                {outExceedsStock && (
                  <p className="text-xs font-medium text-rose-600">
                    Maksimal pemakaian adalah {formatNumber(product.current_stock)}{' '}
                    {product.unit}.
                  </p>
                )}
              </div>
            )}

            {/* Editable Unit Price on IN */}
            {txType === 'IN' && (
              <div>
                <label
                  htmlFor="quick-stock-price"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Harga Satuan Saat Pembelian (IDR)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500">
                    Rp
                  </span>
                  <input
                    id="quick-stock-price"
                    type="number"
                    min={0}
                    step="100"
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm font-semibold text-slate-900 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600"
                  />
                </div>
                {!isUnitPriceValid ? (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    Masukkan harga satuan yang valid (angka 0 atau lebih).
                  </p>
                ) : (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Harga dicatat pada transaksi ini untuk akurasi histori belanja
                    bulanan.
                  </p>
                )}
              </div>
            )}

            {/* Live Stock & Valuation Preview Card */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span>Proyeksi Perubahan Stok</span>
                <span className="tabular-nums">
                  Min: {formatNumber(product.min_stock)} {product.unit}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 tabular-nums">
                  <span className="text-slate-500 font-semibold">
                    {formatNumber(product.current_stock)} {product.unit}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 text-slate-400 shrink-0"
                    aria-hidden="true"
                  />
                  <span
                    className={
                      txType === 'IN'
                        ? 'text-emerald-700'
                        : txType === 'OUT'
                          ? 'text-rose-700'
                          : 'text-sky-700'
                    }
                  >
                    {txType === 'ADJUSTMENT' && !isTargetValid
                      ? '—'
                      : `${formatNumber(projectedStock)} ${product.unit}`}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {currentStatus !== projectedStatus &&
                    !(txType === 'ADJUSTMENT' && !isTargetValid) && (
                      <>
                        <StatusBadge
                          status={currentStatus}
                          currentStock={product.current_stock}
                          size="sm"
                        />
                        <ArrowRight
                          className="h-3 w-3 text-slate-400"
                          aria-hidden="true"
                        />
                      </>
                    )}
                  <StatusBadge
                    status={
                      txType === 'ADJUSTMENT' && !isTargetValid
                        ? currentStatus
                        : projectedStatus
                    }
                    currentStock={
                      txType === 'ADJUSTMENT' && !isTargetValid
                        ? product.current_stock
                        : projectedStock
                    }
                    size="sm"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-200/80 pt-2 text-xs">
                <span className="text-slate-500">
                  {txType === 'IN'
                    ? 'Total Nilai Belanja'
                    : 'Estimasi Nilai Transaksi'}
                </span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {!isUnitPriceValid ||
                  (txType === 'ADJUSTMENT' && !isTargetValid)
                    ? '—'
                    : formatIDR(totalCost)}
                </span>
              </div>
            </div>

            {/* Notes */}
            <div>
              <label
                htmlFor="quick-stock-notes"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Catatan{' '}
                <span className="font-normal text-slate-400">(opsional)</span>
              </label>
              <input
                id="quick-stock-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  txType === 'IN'
                    ? 'Contoh: Pengiriman PO #104 / Supplier Merck'
                    : txType === 'OUT'
                      ? 'Contoh: Pemakaian praktikum mikrobiologi'
                      : 'Contoh: Hasil stock opname bulanan'
                }
                className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 border-t border-slate-200/80 bg-slate-50 px-5 sm:px-6 pt-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 disabled:opacity-50 disabled:cursor-not-allowed ${submitButtonClass}`}
            >
              {isBusy && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>{submitLabel}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
