import type {
  Product,
  RestockPlanWithProduct,
  StockTransactionWithProduct,
  TransactionType,
} from '../types/labstock';
import { formatDateID, formatDateTimeID, toISODateLocal } from './formatters';
import {
  getProductAssetValue,
  getStockStatus,
  getStockStatusLabel,
} from './stockStatus';

const UTF8_BOM = '\uFEFF';

export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsvDocument(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return `${UTF8_BOM}${lines.join('\r\n')}`;
}

export function buildInventoryCsv(products: Product[]): string {
  const headers = [
    'Nama Barang',
    'SKU',
    'Merek / Supplier',
    'Kategori',
    'Suhu Penyimpanan',
    'Catatan Penyimpanan',
    'Stok Saat Ini',
    'Stok Minimum',
    'Satuan',
    'Status Stok',
    'Harga Satuan (IDR)',
    'Total Nilai Aset (IDR)',
    'Tanggal Kedaluwarsa',
    'Terakhir Diperbarui',
  ];

  const rows = products.map((p) => {
    const status = getStockStatus(p.current_stock, p.min_stock);
    const statusLabel = getStockStatusLabel(status, p.current_stock);
    const assetValue = getProductAssetValue(p);

    return [
      p.name,
      p.sku ?? '',
      p.brand_supplier ?? '',
      p.category,
      p.storage_temp,
      p.storage_notes ?? '',
      p.current_stock,
      p.min_stock,
      p.unit,
      statusLabel,
      p.unit_price,
      assetValue,
      p.expired_date ? formatDateID(p.expired_date) : '-',
      formatDateTimeID(p.updated_at),
    ];
  });

  return buildCsvDocument(headers, rows);
}

export function buildRestockPlansCsv(plans: RestockPlanWithProduct[]): string {
  const headers = [
    'ID Rencana',
    'Nama Barang',
    'SKU',
    'Kategori',
    'Merek / Supplier',
    'Stok Saat Ini',
    'Stok Minimum',
    'Target Beli',
    'Satuan',
    'Harga Satuan (IDR)',
    'Estimasi Biaya (IDR)',
    'Status',
    'Tanggal Dibuat',
  ];

  const rows = plans.map((plan) => {
    const p = plan.product;
    const unitPrice =
      plan.status === 'RECEIVED' && plan.target_qty > 0
        ? plan.estimated_cost / plan.target_qty
        : (p?.unit_price ?? 0);

    return [
      plan.id.slice(0, 8).toUpperCase(),
      p?.name ?? 'Produk Terhapus',
      p?.sku ?? '',
      p?.category ?? '-',
      p?.brand_supplier ?? '',
      p?.current_stock ?? 0,
      p?.min_stock ?? 0,
      plan.target_qty,
      p?.unit ?? '-',
      unitPrice,
      plan.estimated_cost,
      plan.status,
      formatDateTimeID(plan.created_at),
    ];
  });

  return buildCsvDocument(headers, rows);
}

export function downloadCsv(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportInventoryToCsv(
  products: Product[],
  filename?: string,
): void {
  const dateTag = toISODateLocal(new Date());
  const csv = buildInventoryCsv(products);
  downloadCsv(csv, filename ?? `LabStock_Inventaris_${dateTag}.csv`);
}

export function exportRestockPlansToCsv(
  plans: RestockPlanWithProduct[],
  filename?: string,
): void {
  const dateTag = toISODateLocal(new Date());
  const csv = buildRestockPlansCsv(plans);
  downloadCsv(csv, filename ?? `LabStock_Rencana_Belanja_${dateTag}.csv`);
}

function getTransactionTypeCsvLabel(type: TransactionType): string {
  switch (type) {
    case 'IN':
      return 'Masuk (IN)';
    case 'OUT':
      return 'Pemakaian (OUT)';
    case 'ADJUSTMENT':
      return 'Penyesuaian (ADJUSTMENT)';
  }
}

export function buildTransactionsCsv(
  transactions: StockTransactionWithProduct[],
): string {
  const headers = [
    'Tanggal & Waktu',
    'Nama Barang',
    'SKU',
    'Kategori',
    'Tipe Transaksi',
    'Jumlah',
    'Satuan',
    'Harga Satuan Saat Transaksi (IDR)',
    'Total Nilai (IDR)',
    'Catatan',
  ];

  const rows = transactions.map((tx) => {
    const p = tx.product;
    return [
      formatDateTimeID(tx.created_at),
      p?.name ?? 'Produk Terhapus',
      p?.sku ?? '',
      p?.category ?? '-',
      getTransactionTypeCsvLabel(tx.transaction_type),
      tx.quantity,
      p?.unit ?? '-',
      tx.unit_price_at_time,
      tx.total_cost,
      tx.notes ?? '',
    ];
  });

  return buildCsvDocument(headers, rows);
}

export function exportTransactionsToCsv(
  transactions: StockTransactionWithProduct[],
  filename?: string,
): void {
  const dateTag = toISODateLocal(new Date());
  const csv = buildTransactionsCsv(transactions);
  downloadCsv(csv, filename ?? `LabStock_Riwayat_Transaksi_${dateTag}.csv`);
}
