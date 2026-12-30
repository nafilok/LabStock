import { useEffect, useRef } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Minus,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type { Product } from '../../types/labstock';
import { formatIDR, formatNumber } from '../../utils/formatters';
import { getProductAssetValue, getStockStatus } from '../../utils/stockStatus';
import {
  CategoryBadge,
  ExpiryBadge,
  StatusBadge,
  TemperatureBadge,
} from '../common/Badges';

export type SortField =
  | 'name'
  | 'category'
  | 'storage_temp'
  | 'current_stock'
  | 'unit_price'
  | 'asset_value'
  | 'status'
  | 'expired_date';

export type SortDirection = 'asc' | 'desc';

export interface ProductTableProps {
  products: Product[];
  sortField: SortField;
  sortDirection: SortDirection;
  onSort: (field: SortField) => void;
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

export function ProductTable({
  products,
  sortField,
  sortDirection,
  onSort,
  onQuickStock,
  onEdit,
  onDelete,
  highlightProductId,
}: ProductTableProps) {
  const highlightedRowRef = useRef<HTMLTableRowElement | null>(null);

  useEffect(() => {
    if (highlightProductId && highlightedRowRef.current) {
      highlightedRowRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [highlightProductId]);

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return (
        <ArrowUpDown
          className="h-3.5 w-3.5 text-slate-300 group-hover:text-slate-500 shrink-0"
          aria-hidden="true"
        />
      );
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-teal-600 shrink-0" aria-hidden="true" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-teal-600 shrink-0" aria-hidden="true" />
    );
  };

  const renderSortableHeader = (
    field: SortField,
    label: string,
    align: 'left' | 'right' = 'left',
  ) => {
    const isActive = sortField === field;
    return (
      <th
        scope="col"
        aria-sort={
          isActive
            ? sortDirection === 'asc'
              ? 'ascending'
              : 'descending'
            : 'none'
        }
        className={`px-3 py-3 text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap ${
          align === 'right' ? 'text-right' : 'text-left'
        }`}
      >
        <button
          type="button"
          onClick={() => onSort(field)}
          className={`group inline-flex items-center gap-1 transition-colors hover:text-slate-900 focus-visible:outline-none focus-visible:text-teal-700 ${
            isActive ? 'text-teal-700' : 'text-slate-500'
          }`}
        >
          <span>{label}</span>
          {renderSortIcon(field)}
        </button>
      </th>
    );
  };

  return (
    <div className="hidden md:block rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead className="border-b border-slate-200 bg-slate-50/90">
            <tr>
              {renderSortableHeader('name', 'Nama Produk')}
              {renderSortableHeader('category', 'Kategori')}
              {renderSortableHeader('storage_temp', 'Suhu & Lokasi')}
              {renderSortableHeader('current_stock', 'Stok & Batas Min')}
              {renderSortableHeader('unit_price', 'Harga Satuan', 'right')}
              {renderSortableHeader('asset_value', 'Total Nilai Aset', 'right')}
              {renderSortableHeader('status', 'Status')}
              {renderSortableHeader('expired_date', 'Kedaluwarsa')}
              <th
                scope="col"
                className="px-3 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap"
              >
                Aksi
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 text-sm">
            {products.map((product) => {
              const status = getStockStatus(
                product.current_stock,
                product.min_stock,
              );
              const assetValue = getProductAssetValue(product);
              const fillPct = getStockFillPct(
                product.current_stock,
                product.min_stock,
              );
              const isHighlighted = highlightProductId === product.id;

              return (
                <tr
                  key={product.id}
                  ref={isHighlighted ? highlightedRowRef : undefined}
                  className={`transition-colors hover:bg-slate-50/80 ${
                    isHighlighted ? 'bg-teal-50/60 ring-1 ring-inset ring-teal-300' : ''
                  }`}
                >
                  {/* Nama Produk */}
                  <td className="px-3 py-3 align-top min-w-[200px] max-w-[260px]">
                    <div className="font-semibold text-slate-900 leading-snug">
                      {product.name}
                    </div>
                    {(product.sku || product.brand_supplier) && (
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500">
                        {product.sku && (
                          <span className="font-mono text-[11px] text-slate-500">
                            {product.sku}
                          </span>
                        )}
                        {product.sku && product.brand_supplier && (
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                        )}
                        {product.brand_supplier && (
                          <span className="truncate max-w-[160px]">
                            {product.brand_supplier}
                          </span>
                        )}
                      </div>
                    )}
                  </td>

                  {/* Kategori */}
                  <td className="px-3 py-3 align-top whitespace-nowrap">
                    <CategoryBadge category={product.category} size="sm" />
                  </td>

                  {/* Suhu & Lokasi */}
                  <td className="px-3 py-3 align-top max-w-[220px]">
                    <TemperatureBadge
                      temp={product.storage_temp}
                      compact
                      showNote={product.storage_notes}
                    />
                  </td>

                  {/* Stok & Batas Min */}
                  <td className="px-3 py-3 align-top whitespace-nowrap">
                    <div className="flex items-baseline gap-1 tabular-nums">
                      <span className="font-bold text-slate-900">
                        {formatNumber(product.current_stock)}
                      </span>
                      <span className="text-xs text-slate-500">
                        {product.unit}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      Min: {formatNumber(product.min_stock)} {product.unit}
                    </div>
                    <div
                      className="mt-1.5 h-1.5 w-20 rounded-full bg-slate-100 overflow-hidden"
                      aria-hidden="true"
                    >
                      <div
                        className={`h-full rounded-full transition-all ${getStockBarColor(status)}`}
                        style={{ width: `${fillPct}%` }}
                      />
                    </div>
                  </td>

                  {/* Harga Satuan */}
                  <td className="px-3 py-3 align-top text-right whitespace-nowrap tabular-nums">
                    <div className="text-xs font-medium text-slate-700">
                      {formatIDR(product.unit_price)}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      / {product.unit}
                    </div>
                  </td>

                  {/* Total Nilai Aset */}
                  <td className="px-3 py-3 align-top text-right whitespace-nowrap tabular-nums">
                    <span className="font-semibold text-slate-900">
                      {formatIDR(assetValue)}
                    </span>
                  </td>

                  {/* Status */}
                  <td className="px-3 py-3 align-top whitespace-nowrap">
                    <StatusBadge
                      status={status}
                      currentStock={product.current_stock}
                      size="sm"
                    />
                  </td>

                  {/* Kedaluwarsa */}
                  <td className="px-3 py-3 align-top whitespace-nowrap">
                    {product.expired_date ? (
                      <ExpiryBadge expiredDate={product.expired_date} />
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>

                  {/* Aksi */}
                  <td className="px-3 py-3 align-top text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onQuickStock(product, 'OUT')}
                        disabled={product.current_stock <= 0}
                        aria-label={`Catat pemakaian ${product.name}`}
                        title={
                          product.current_stock <= 0
                            ? 'Stok habis'
                            : 'Catat Pemakaian (-)'
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onQuickStock(product, 'IN')}
                        aria-label={`Catat restock ${product.name}`}
                        title="Catat Restock (+)"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onEdit(product)}
                        aria-label={`Edit ${product.name}`}
                        title="Edit Barang"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onDelete(product)}
                        aria-label={`Hapus ${product.name}`}
                        title="Hapus Barang"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
