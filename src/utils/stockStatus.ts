import type {
  ExpiryStatus,
  Product,
  StockStatus,
  StorageTemp,
} from '../types/labstock';

/**
 * Exact stock health status formula:
 * - CRITICAL (Kritis / Habis): current_stock <= 0 || current_stock < min_stock
 * - WARNING  (Menipis):        current_stock >= min_stock && current_stock <= min_stock * 1.25
 * - SAFE     (Aman):           current_stock > min_stock * 1.25
 */
export function getStockStatus(
  currentStock: number,
  minStock: number,
): StockStatus {
  if (currentStock <= 0 || currentStock < minStock) {
    return 'CRITICAL';
  }
  if (currentStock >= minStock && currentStock <= minStock * 1.25) {
    return 'WARNING';
  }
  return 'SAFE';
}

export function getStockStatusLabel(
  status: StockStatus,
  currentStock?: number,
): string {
  if (status === 'CRITICAL') {
    return currentStock !== undefined && currentStock <= 0 ? 'Habis' : 'Kritis';
  }
  if (status === 'WARNING') {
    return 'Menipis';
  }
  return 'Aman';
}

/**
 * Suggests a practical replenishment quantity to bring stock safely above min_stock (2x buffer).
 */
export function getSuggestedRestockQty(
  currentStock: number,
  minStock: number,
): number {
  const safeCurrent = Math.max(0, Number.isFinite(currentStock) ? currentStock : 0);
  const safeMin = Math.max(0, Number.isFinite(minStock) ? minStock : 0);

  if (safeMin === 0) {
    return safeCurrent === 0 ? 5 : 1;
  }

  const targetLevel = Math.ceil(safeMin * 2);
  const deficit = targetLevel - safeCurrent;
  return Math.max(1, Math.ceil(deficit));
}

export function isColdStorage(temp: StorageTemp): boolean {
  return temp !== 'Suhu Ruang (15–25°C)';
}

export function getStorageShortLabel(temp: StorageTemp): string {
  switch (temp) {
    case 'Suhu Ruang (15–25°C)':
      return 'Suhu Ruang';
    case 'Suhu Pendingin / Chiller (2–8°C)':
      return 'Chiller (2–8°C)';
    case 'Freezer (-20°C)':
      return 'Freezer (-20°C)';
    case 'Deep Freezer (-80°C)':
      return 'Deep Freezer (-80°C)';
  }
}

function parseLocalDateOnly(dateStr: string): Date | null {
  const trimmed = dateStr.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    const day = Number(match[3]);
    const parsed = new Date(year, month, day);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  const fallback = new Date(trimmed);
  if (Number.isNaN(fallback.getTime())) {
    return null;
  }
  return new Date(fallback.getFullYear(), fallback.getMonth(), fallback.getDate());
}

export function getDaysUntilExpiry(
  expiredDate: string | null | undefined,
  referenceDate: Date = new Date(),
): number | null {
  if (!expiredDate) {
    return null;
  }
  const target = parseLocalDateOnly(expiredDate);
  if (!target) {
    return null;
  }
  const todayStart = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );
  const diffMs = target.getTime() - todayStart.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function getExpiryStatus(
  expiredDate: string | null | undefined,
  referenceDate: Date = new Date(),
): ExpiryStatus {
  const days = getDaysUntilExpiry(expiredDate, referenceDate);
  if (days === null) {
    return 'NONE';
  }
  if (days < 0) {
    return 'EXPIRED';
  }
  if (days <= 30) {
    return 'EXPIRING_SOON';
  }
  return 'OK';
}

export function getProductAssetValue(
  product: Pick<Product, 'current_stock' | 'unit_price'>,
): number {
  const stock = Number.isFinite(product.current_stock) ? product.current_stock : 0;
  const price = Number.isFinite(product.unit_price) ? product.unit_price : 0;
  return Math.max(0, stock * price);
}
