import { useEffect, useRef } from 'react';
import { MapPin, Minus, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Product } from '../../types/labstock';
import { formatIDR, formatNumber } from '../../utils/formatters';
import { getProductAssetValue, getStockStatus } from '../../utils/stockStatus';
import {
  CategoryBadge,
  ExpiryBadge,
  StatusBadge,
  TemperatureBadge,
} from '../common/Badges';

export interface ProductCardListProps {
  products: Product[];
  onQuickStock: (product: Product, type: 'IN' | 'OUT') => void;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  highlightProductId?: string | null;
}

function getStockBarColor(status: 'SAFE' | 'WARNING' | 'CRITICAL'): string {
  if (status === 'CRITICAL') return 'bg-rose-500';
  if (status === 'WARNING') return 'bg-amber-500';
  return 'bg-emerald-500';
}

function getStockFillPct(current: number, min: number): number {
  if (current <= 0) return 0;
  if (min <= 0) return 100;
  return Math.min(100, Math.round((current / (min * 1.5)) * 100));
}

export function ProductCardList({
  products,
  onQuickStock,
  onEdit,
  onDelete,
  highlightProductId,
}: ProductCardListProps) {
  const highlightedCardRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = highlightedCardRef.current;
    if (
      highlightProductId &&
      el &&
      el.offsetParent !== null &&
      el.getClientRects().length > 0
    ) {
      el.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [highlightProductId]);

  return (
    <div className="md:hidden space-y-3">
      {products.map((product) => {
        const status = getStockStatus(product.current_stock, product.min_stock);
        const assetValue = getProductAssetValue(product);
        const fillPct = getStockFillPct(
          product.current_stock,
          product.min_stock,
        );
        const isHighlighted = highlightProductId === product.id;

        return (
          <article
            key={product.id}
            ref={isHighlighted ? highlightedCardRef : undefined}
            className={`rounded-xl border bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden ${
              isHighlighted
                ? 'border-teal-400 ring-2 ring-teal-500/20'
                : 'border-slate-200/90'
            }`}
          >
            {/* Row 1: Product Name, SKU/Brand, Status Pill */}
            <div className="flex items-start justify-between gap-2.5">
              <div className="min-w-0 flex-1">
                <h3 className="text-[15px] font-semibold text-slate-900 leading-snug break-words">
                  {product.name}
                </h3>
                {(product.sku || product.brand_supplier) && (
                  <p className="mt-0.5 text-xs text-slate-500 break-words">
                    {product.sku && (
                      <span className="font-mono text-[11px]">
                        {product.sku}
                      </span>
                    )}
                    {product.sku && product.brand_supplier && ' · '}
                    {product.brand_supplier}
                  </p>
                )}
              </div>
              <div className="shrink-0">
                <StatusBadge
                  status={status}
                  currentStock={product.current_stock}
                  size="sm"
                />
              </div>
            </div>

            {/* Row 2: Category, Storage Temp, Expiry & Storage Notes */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <CategoryBadge category={product.category} size="sm" />
              <TemperatureBadge temp={product.storage_temp} compact />
              {product.expired_date && (
                <ExpiryBadge expiredDate={product.expired_date} />
              )}
            </div>

            {product.storage_notes && (
              <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-500 leading-snug break-words">
                <MapPin
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <span>{product.storage_notes}</span>
              </p>
            )}

            {/* Row 3: Stock Progress & IDR Valuation */}
            <div className="mt-3 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">
              <div className="min-w-0">
                <span className="block text-[11px] font-medium text-slate-500">
                  Stok / Minimum
                </span>
                <div className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums truncate">
                  {formatNumber(product.current_stock)} /{' '}
                  {formatNumber(product.min_stock)}{' '}
                  <span className="text-xs font-medium text-slate-500">
                    {product.unit}
                  </span>
                </div>
                <div
                  className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden"
                  aria-hidden="true"
                >
                  <div
                    className={`h-full rounded-full transition-all ${getStockBarColor(status)}`}
                    style={{ width: `${fillPct}%` }}
                  />
                </div>
              </div>

              <div className="min-w-0 text-right">
                <span className="block text-[11px] font-medium text-slate-500">
                  Harga · Nilai Aset
                </span>
                <div className="mt-0.5 text-xs text-slate-500 tabular-nums truncate">
                  {formatIDR(product.unit_price)}/{product.unit}
                </div>
                <div className="text-sm font-bold text-slate-900 tabular-nums truncate">
                  {formatIDR(assetValue)}
                </div>
              </div>
            </div>

            {/* Row 4: Large Touch-Friendly Action Controls (>= 40px) */}
            <div className="mt-3.5 flex items-center gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => onQuickStock(product, 'OUT')}
                disabled={product.current_stock <= 0}
                aria-label={`Catat pemakaian ${product.name}`}
                className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-100 active:scale-[0.98] transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Minus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Pakai</span>
              </button>

              <button
                type="button"
                onClick={() => onQuickStock(product, 'IN')}
                aria-label={`Catat restock ${product.name}`}
                className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-100 active:scale-[0.98] transition-all"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Restock</span>
              </button>

              <button
                type="button"
                onClick={() => onEdit(product)}
                aria-label={`Edit ${product.name}`}
                title="Edit Barang"
                className="flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 active:scale-[0.98] transition-all"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onDelete(product)}
                aria-label={`Hapus ${product.name}`}
                title="Hapus Barang"
                className="flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 active:scale-[0.98] transition-all"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
