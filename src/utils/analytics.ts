import {
  PRODUCT_CATEGORIES,
  STORAGE_TEMPS,
  type AnalyticsSummary,
  type CategoryDistributionItem,
  type DashboardKPIs,
  type MonthlySpendingPoint,
  type Product,
  type ProductCategory,
  type RestockPlan,
  type StockTransaction,
  type StorageGroupDistributionItem,
  type StorageTierDistributionItem,
} from '../types/labstock';
import { formatMonthYearID } from './formatters';
import {
  getExpiryStatus,
  getProductAssetValue,
  getStockStatus,
  getStorageShortLabel,
  isColdStorage,
} from './stockStatus';

function getMonthKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function getSafeTransactionCost(tx: StockTransaction): number {
  if (Number.isFinite(tx.total_cost) && tx.total_cost >= 0) {
    return tx.total_cost;
  }
  const qty = Number.isFinite(tx.quantity) ? tx.quantity : 0;
  const price = Number.isFinite(tx.unit_price_at_time)
    ? tx.unit_price_at_time
    : 0;
  return Math.max(0, qty * price);
}

export function computeDashboardKPIs(
  products: Product[],
  transactions: StockTransaction[],
  restockPlans: RestockPlan[],
  referenceDate: Date = new Date(),
): DashboardKPIs {
  let totalStockUnits = 0;
  let totalAssetValue = 0;
  let criticalCount = 0;
  let warningCount = 0;
  let safeCount = 0;
  let outOfStockCount = 0;
  let expiringSoonCount = 0;
  let expiredCount = 0;

  for (const product of products) {
    totalStockUnits += product.current_stock;
    totalAssetValue += getProductAssetValue(product);

    const status = getStockStatus(product.current_stock, product.min_stock);
    if (status === 'CRITICAL') {
      criticalCount += 1;
    } else if (status === 'WARNING') {
      warningCount += 1;
    } else {
      safeCount += 1;
    }

    if (product.current_stock <= 0) {
      outOfStockCount += 1;
    }

    const expiryStatus = getExpiryStatus(product.expired_date, referenceDate);
    if (expiryStatus === 'EXPIRED') {
      expiredCount += 1;
    } else if (expiryStatus === 'EXPIRING_SOON') {
      expiringSoonCount += 1;
    }
  }

  const currentMonthKey = getMonthKey(referenceDate);
  const previousMonthDate = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth() - 1,
    1,
  );
  const previousMonthKey = getMonthKey(previousMonthDate);

  let monthlySpendingCurrent = 0;
  let monthlySpendingPrevious = 0;

  for (const tx of transactions) {
    if (tx.transaction_type !== 'IN') {
      continue;
    }
    const txDate = new Date(tx.created_at);
    if (Number.isNaN(txDate.getTime())) {
      continue;
    }
    const txMonthKey = getMonthKey(txDate);
    const cost = getSafeTransactionCost(tx);
    if (txMonthKey === currentMonthKey) {
      monthlySpendingCurrent += cost;
    } else if (txMonthKey === previousMonthKey) {
      monthlySpendingPrevious += cost;
    }
  }

  const monthlySpendingDeltaPct =
    monthlySpendingPrevious > 0
      ? Number(
          (
            ((monthlySpendingCurrent - monthlySpendingPrevious) /
              monthlySpendingPrevious) *
            100
          ).toFixed(1),
        )
      : null;

  let pendingRestockCount = 0;
  let pendingRestockEstimatedCost = 0;
  for (const plan of restockPlans) {
    if (plan.status === 'PENDING' || plan.status === 'ORDERED') {
      pendingRestockCount += 1;
      pendingRestockEstimatedCost += Math.max(0, plan.estimated_cost);
    }
  }

  return {
    totalProductTypes: products.length,
    totalStockUnits,
    totalAssetValue,
    criticalCount,
    warningCount,
    safeCount,
    lowStockAlertCount: criticalCount + warningCount,
    outOfStockCount,
    expiringSoonCount,
    expiredCount,
    monthlySpendingCurrent,
    monthlySpendingPrevious,
    monthlySpendingDeltaPct,
    pendingRestockCount,
    pendingRestockEstimatedCost,
  };
}

export function computeCategoryDistribution(
  products: Product[],
): CategoryDistributionItem[] {
  const totalItems = products.length;
  const totalValue = products.reduce(
    (sum, p) => sum + getProductAssetValue(p),
    0,
  );

  return PRODUCT_CATEGORIES.map((category) => {
    const items = products.filter((p) => p.category === category);
    const itemCount = items.length;
    const totalStock = items.reduce((sum, p) => sum + p.current_stock, 0);
    const totalAssetValue = items.reduce(
      (sum, p) => sum + getProductAssetValue(p),
      0,
    );

    let criticalCount = 0;
    let warningCount = 0;
    for (const item of items) {
      const status = getStockStatus(item.current_stock, item.min_stock);
      if (status === 'CRITICAL') criticalCount += 1;
      else if (status === 'WARNING') warningCount += 1;
    }

    return {
      category,
      itemCount,
      totalStock,
      totalAssetValue,
      criticalCount,
      warningCount,
      percentageOfItems:
        totalItems > 0 ? Number(((itemCount / totalItems) * 100).toFixed(1)) : 0,
      percentageOfValue:
        totalValue > 0
          ? Number(((totalAssetValue / totalValue) * 100).toFixed(1))
          : 0,
    };
  });
}

export function computeMonthlySpending(
  transactions: StockTransaction[],
  products: Product[],
  monthsCount = 3,
  referenceDate: Date = new Date(),
): MonthlySpendingPoint[] {
  const safeMonths = Math.max(1, Math.min(12, Math.floor(monthsCount)));
  const productCategoryMap = new Map<string, ProductCategory>();
  for (const product of products) {
    productCategoryMap.set(product.id, product.category);
  }

  const buckets = new Map<string, MonthlySpendingPoint>();
  const orderedKeys: string[] = [];

  for (let offset = safeMonths - 1; offset >= 0; offset -= 1) {
    const d = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth() - offset,
      1,
    );
    const key = getMonthKey(d);
    orderedKeys.push(key);
    buckets.set(key, {
      monthKey: key,
      monthLabel: formatMonthYearID(d),
      totalSpending: 0,
      transactionCount: 0,
      Consumable: 0,
      Chemical: 0,
      Medium: 0,
      Others: 0,
    });
  }

  for (const tx of transactions) {
    if (tx.transaction_type !== 'IN') {
      continue;
    }
    const txDate = new Date(tx.created_at);
    if (Number.isNaN(txDate.getTime())) {
      continue;
    }
    const bucket = buckets.get(getMonthKey(txDate));
    if (!bucket) {
      continue;
    }

    const cost = getSafeTransactionCost(tx);
    const category: ProductCategory =
      productCategoryMap.get(tx.product_id) ?? 'Others';

    bucket.totalSpending += cost;
    bucket.transactionCount += 1;
    bucket[category] += cost;
  }

  return orderedKeys.map((key) => buckets.get(key)!);
}

export function computeStorageGroupDistribution(
  products: Product[],
): StorageGroupDistributionItem[] {
  const totalItems = products.length;
  const ambient = products.filter((p) => !isColdStorage(p.storage_temp));
  const cold = products.filter((p) => isColdStorage(p.storage_temp));

  const buildItem = (
    group: StorageGroupDistributionItem['group'],
    label: string,
    items: Product[],
  ): StorageGroupDistributionItem => ({
    group,
    label,
    itemCount: items.length,
    totalStock: items.reduce((sum, p) => sum + p.current_stock, 0),
    totalAssetValue: items.reduce((sum, p) => sum + getProductAssetValue(p), 0),
    percentage:
      totalItems > 0
        ? Number(((items.length / totalItems) * 100).toFixed(1))
        : 0,
  });

  return [
    buildItem('Suhu Ruang', 'Suhu Ruang (15–25°C)', ambient),
    buildItem(
      'Suhu Pendingin / Freezer',
      'Suhu Pendingin / Freezer (2–8°C s.d. -80°C)',
      cold,
    ),
  ];
}

export function computeStorageTierDistribution(
  products: Product[],
): StorageTierDistributionItem[] {
  const totalItems = products.length;

  return STORAGE_TEMPS.map((storage_temp) => {
    const items = products.filter((p) => p.storage_temp === storage_temp);
    return {
      storage_temp,
      shortLabel: getStorageShortLabel(storage_temp),
      isCold: isColdStorage(storage_temp),
      itemCount: items.length,
      totalStock: items.reduce((sum, p) => sum + p.current_stock, 0),
      totalAssetValue: items.reduce(
        (sum, p) => sum + getProductAssetValue(p),
        0,
      ),
      percentage:
        totalItems > 0
          ? Number(((items.length / totalItems) * 100).toFixed(1))
          : 0,
    };
  });
}

export function getPriorityProducts(products: Product[]): Product[] {
  return products
    .filter((p) => getStockStatus(p.current_stock, p.min_stock) !== 'SAFE')
    .sort((a, b) => {
      const statusA = getStockStatus(a.current_stock, a.min_stock);
      const statusB = getStockStatus(b.current_stock, b.min_stock);

      if (statusA !== statusB) {
        return statusA === 'CRITICAL' ? -1 : 1;
      }

      // Out-of-stock (0) items bubble to the very top
      if (a.current_stock <= 0 && b.current_stock > 0) return -1;
      if (b.current_stock <= 0 && a.current_stock > 0) return 1;

      const ratioA = a.min_stock > 0 ? a.current_stock / a.min_stock : 0;
      const ratioB = b.min_stock > 0 ? b.current_stock / b.min_stock : 0;
      if (ratioA !== ratioB) {
        return ratioA - ratioB;
      }
      return a.name.localeCompare(b.name, 'id');
    });
}

export function computeAnalyticsSummary(
  products: Product[],
  transactions: StockTransaction[],
  restockPlans: RestockPlan[],
  monthsCount = 3,
  referenceDate: Date = new Date(),
): AnalyticsSummary {
  return {
    kpis: computeDashboardKPIs(
      products,
      transactions,
      restockPlans,
      referenceDate,
    ),
    categoryDistribution: computeCategoryDistribution(products),
    monthlySpending: computeMonthlySpending(
      transactions,
      products,
      monthsCount,
      referenceDate,
    ),
    storageGroupDistribution: computeStorageGroupDistribution(products),
    storageTierDistribution: computeStorageTierDistribution(products),
    priorityProducts: getPriorityProducts(products),
  };
}
