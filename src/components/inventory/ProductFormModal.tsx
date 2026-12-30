import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  FlaskConical,
  Loader2,
  X,
} from 'lucide-react';
import { useLabStock } from '../../context/LabStockContext';
import {
  PRODUCT_CATEGORIES,
  PRODUCT_UNITS,
  STORAGE_TEMPS,
  type Product,
  type ProductCategory,
  type ProductInput,
  type ProductUnit,
  type StorageTemp,
} from '../../types/labstock';
import { formatIDR } from '../../utils/formatters';
import { getStockStatus } from '../../utils/stockStatus';
import { StatusBadge, TemperatureBadge } from '../common/Badges';

export interface ProductFormModalProps {
  open: boolean;
  product: Product | null;
  onClose: () => void;
}

interface FormState {
  name: string;
  sku: string;
  brand_supplier: string;
  category: ProductCategory;
  storage_temp: StorageTemp;
  storage_notes: string;
  unit: ProductUnit;
  current_stock: string;
  min_stock: string;
  unit_price: string;
  expired_date: string;
}

function buildInitialState(product: Product | null): FormState {
  if (!product) {
    return {
      name: '',
      sku: '',
      brand_supplier: '',
      category: 'Consumable',
      storage_temp: 'Suhu Ruang (15–25°C)',
      storage_notes: '',
      unit: 'pcs',
      current_stock: '0',
      min_stock: '5',
      unit_price: '0',
      expired_date: '',
    };
  }

  return {
    name: product.name,
    sku: product.sku ?? '',
    brand_supplier: product.brand_supplier ?? '',
    category: product.category,
    storage_temp: product.storage_temp,
    storage_notes: product.storage_notes ?? '',
    unit: product.unit,
    current_stock: String(product.current_stock),
    min_stock: String(product.min_stock),
    unit_price: String(product.unit_price),
    expired_date: product.expired_date ? product.expired_date.slice(0, 10) : '',
  };
}

export function ProductFormModal({
  open,
  product,
  onClose,
}: ProductFormModalProps) {
  const { createProduct, updateProduct, mutating } = useLabStock();
  const titleId = useId();
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const isEdit = Boolean(product);

  const [form, setForm] = useState<FormState>(() => buildInitialState(product));
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(buildInitialState(product));
      setFormError(null);
      setSubmitting(false);
      const rafId = window.requestAnimationFrame(() => {
        nameInputRef.current?.focus();
      });
      return () => window.cancelAnimationFrame(rafId);
    }
  }, [open, product]);

  useEffect(() => {
    if (!open) return;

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
  }, [open, submitting, mutating, onClose]);

  if (!open) return null;

  const parsedCurrent = Number(form.current_stock);
  const parsedMin = Number(form.min_stock);
  const parsedPrice = Number(form.unit_price);

  const safeCurrent =
    Number.isFinite(parsedCurrent) && parsedCurrent >= 0 ? parsedCurrent : 0;
  const safeMin =
    Number.isFinite(parsedMin) && parsedMin >= 0 ? parsedMin : 0;
  const safePrice =
    Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 0;

  const previewAssetValue = safeCurrent * safePrice;
  const previewStatus = getStockStatus(safeCurrent, safeMin);
  const isBusy = submitting || mutating;

  const updateField = <K extends keyof FormState>(
    key: K,
    value: FormState[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (formError) setFormError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const trimmedName = form.name.trim();
    if (!trimmedName) {
      setFormError('Nama produk wajib diisi.');
      return;
    }

    if (
      form.current_stock.trim() === '' ||
      !Number.isFinite(parsedCurrent) ||
      parsedCurrent < 0
    ) {
      setFormError('Stok saat ini harus berupa angka 0 atau lebih.');
      return;
    }

    if (
      form.min_stock.trim() === '' ||
      !Number.isFinite(parsedMin) ||
      parsedMin < 0
    ) {
      setFormError('Batas stok minimum harus berupa angka 0 atau lebih.');
      return;
    }

    if (
      form.unit_price.trim() === '' ||
      !Number.isFinite(parsedPrice) ||
      parsedPrice < 0
    ) {
      setFormError('Harga satuan (IDR) harus berupa angka 0 atau lebih.');
      return;
    }

    const payload: ProductInput = {
      name: trimmedName,
      sku: form.sku.trim() || null,
      brand_supplier: form.brand_supplier.trim() || null,
      category: form.category,
      storage_temp: form.storage_temp,
      storage_notes: form.storage_notes.trim() || null,
      unit: form.unit,
      current_stock: parsedCurrent,
      min_stock: parsedMin,
      unit_price: parsedPrice,
      expired_date: form.expired_date.trim() || null,
    };

    setSubmitting(true);
    try {
      if (product) {
        await updateProduct(product.id, payload);
      } else {
        await createProduct(payload);
      }
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error && err.message
          ? err.message
          : 'Gagal menyimpan data barang.',
      );
    } finally {
      setSubmitting(false);
    }
  };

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
        className="w-full sm:max-w-2xl max-h-[92dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-slate-200/90 bg-white shadow-2xl shadow-slate-900/15 overflow-hidden"
      >
        {/* Sticky Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 px-5 sm:px-6 py-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 border border-teal-200/70 text-teal-600">
              <FlaskConical className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id={titleId}
                className="text-base font-bold text-slate-900 truncate"
              >
                {isEdit ? 'Edit Data Barang' : 'Tambah Barang Baru'}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                {isEdit
                  ? 'Perbarui detail penyimpanan, batas minimum, atau harga satuan.'
                  : 'Lengkapi spesifikasi bahan, suhu penyimpanan, dan stok awal.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            aria-label="Tutup formulir barang"
            title="Tutup"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex flex-col flex-1 min-h-0"
          noValidate
        >
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                  aria-hidden="true"
                />
                <span>{formError}</span>
              </div>
            )}

            {/* Live Clinical Preview Card */}
            <div className="rounded-xl border border-slate-200/90 bg-slate-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  status={previewStatus}
                  currentStock={safeCurrent}
                  size="sm"
                />
                <TemperatureBadge temp={form.storage_temp} compact />
              </div>
              <div className="text-right">
                <span className="block text-[11px] text-slate-500">
                  Estimasi Nilai Aset
                </span>
                <span className="text-sm font-bold text-slate-900 tabular-nums">
                  {formatIDR(previewAssetValue)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Product Name (Full Width) */}
              <div className="sm:col-span-2">
                <label
                  htmlFor="prod-name"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Nama Barang <span className="text-rose-500">*</span>
                </label>
                <input
                  ref={nameInputRef}
                  id="prod-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  placeholder="Contoh: Sarung Tangan Nitril Powder-Free (M) / Taq Polymerase"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600"
                />
              </div>

              {/* SKU */}
              <div>
                <label
                  htmlFor="prod-sku"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Kode / SKU{' '}
                  <span className="font-normal text-slate-400">(opsional)</span>
                </label>
                <input
                  id="prod-sku"
                  type="text"
                  value={form.sku}
                  onChange={(e) => updateField('sku', e.target.value)}
                  placeholder="Contoh: LAB-CHM-001"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600"
                />
              </div>

              {/* Brand / Supplier */}
              <div>
                <label
                  htmlFor="prod-brand"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Merek / Supplier{' '}
                  <span className="font-normal text-slate-400">(opsional)</span>
                </label>
                <input
                  id="prod-brand"
                  type="text"
                  value={form.brand_supplier}
                  onChange={(e) =>
                    updateField('brand_supplier', e.target.value)
                  }
                  placeholder="Contoh: Merck, Thermo Fisher, Sigma-Aldrich"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600"
                />
              </div>

              {/* Category */}
              <div>
                <label
                  htmlFor="prod-category"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Kategori <span className="text-rose-500">*</span>
                </label>
                <select
                  id="prod-category"
                  value={form.category}
                  onChange={(e) =>
                    updateField('category', e.target.value as ProductCategory)
                  }
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600"
                >
                  {PRODUCT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {/* Unit */}
              <div>
                <label
                  htmlFor="prod-unit"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Satuan <span className="text-rose-500">*</span>
                </label>
                <select
                  id="prod-unit"
                  value={form.unit}
                  onChange={(e) =>
                    updateField('unit', e.target.value as ProductUnit)
                  }
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600"
                >
                  {PRODUCT_UNITS.map((unit) => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                </select>
              </div>

              {/* Storage Temp (Full Width for crystal clarity) */}
              <div className="sm:col-span-2">
                <label
                  htmlFor="prod-storage-temp"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Suhu Penyimpanan <span className="text-rose-500">*</span>
                </label>
                <select
                  id="prod-storage-temp"
                  value={form.storage_temp}
                  onChange={(e) =>
                    updateField('storage_temp', e.target.value as StorageTemp)
                  }
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600"
                >
                  {STORAGE_TEMPS.map((temp) => (
                    <option key={temp} value={temp}>
                      {temp}
                    </option>
                  ))}
                </select>
              </div>

              {/* Storage Notes */}
              <div className="sm:col-span-2">
                <label
                  htmlFor="prod-storage-notes"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Catatan Lokasi / Rak Penyimpanan{' '}
                  <span className="font-normal text-slate-400">(opsional)</span>
                </label>
                <input
                  id="prod-storage-notes"
                  type="text"
                  value={form.storage_notes}
                  onChange={(e) => updateField('storage_notes', e.target.value)}
                  placeholder="Contoh: Rak 2 Kulkas B / Lemari Asam Ruang Biokimia"
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600"
                />
              </div>

              {/* Current Stock */}
              <div>
                <label
                  htmlFor="prod-current-stock"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Stok Saat Ini ({form.unit}){' '}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  id="prod-current-stock"
                  type="number"
                  min={0}
                  step="any"
                  required
                  value={form.current_stock}
                  onChange={(e) => updateField('current_stock', e.target.value)}
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600"
                />
              </div>

              {/* Minimum Stock */}
              <div>
                <label
                  htmlFor="prod-min-stock"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Batas Minimum ({form.unit}){' '}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  id="prod-min-stock"
                  type="number"
                  min={0}
                  step="any"
                  required
                  value={form.min_stock}
                  onChange={(e) => updateField('min_stock', e.target.value)}
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600"
                />
              </div>

              {/* Unit Price (IDR) */}
              <div>
                <label
                  htmlFor="prod-unit-price"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Harga Satuan (IDR) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500">
                    Rp
                  </span>
                  <input
                    id="prod-unit-price"
                    type="number"
                    min={0}
                    step="100"
                    required
                    value={form.unit_price}
                    onChange={(e) => updateField('unit_price', e.target.value)}
                    className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm font-medium text-slate-900 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600"
                  />
                </div>
              </div>

              {/* Expired Date */}
              <div>
                <label
                  htmlFor="prod-expired-date"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Tanggal Kedaluwarsa{' '}
                  <span className="font-normal text-slate-400">(opsional)</span>
                </label>
                <input
                  id="prod-expired-date"
                  type="date"
                  value={form.expired_date}
                  onChange={(e) => updateField('expired_date', e.target.value)}
                  className="w-full min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 focus-visible:border-teal-600"
                />
              </div>
            </div>
          </div>

          {/* Sticky Footer */}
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
              disabled={isBusy}
              className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-teal-600 px-5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-teal-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 disabled:opacity-60"
            >
              {isBusy && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>{isEdit ? 'Simpan Perubahan' : 'Simpan Barang'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
