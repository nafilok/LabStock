// ============================================================================
// LabStock — Core Domain Types & Constants
// ============================================================================

export const PRODUCT_CATEGORIES = [
  'Consumable',
  'Chemical',
  'Medium',
  'Others',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const STORAGE_TEMPS = [
  'Suhu Ruang (15–25°C)',
  'Suhu Pendingin / Chiller (2–8°C)',
  'Freezer (-20°C)',
  'Deep Freezer (-80°C)',
] as const;

export type StorageTemp = (typeof STORAGE_TEMPS)[number];

export const PRODUCT_UNITS = [
  'pcs',
  'box',
  'pack',
  'botol',
  'mL',
  'gram',
  'liter',
] as const;

export type ProductUnit = (typeof PRODUCT_UNITS)[number];

export const TRANSACTION_TYPES = ['IN', 'OUT', 'ADJUSTMENT'] as const;

export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const RESTOCK_STATUSES = ['PENDING', 'ORDERED', 'RECEIVED'] as const;

export type RestockStatus = (typeof RESTOCK_STATUSES)[number];

export type StockStatus = 'SAFE' | 'WARNING' | 'CRITICAL';

export type ExpiryStatus = 'EXPIRED' | 'EXPIRING_SOON' | 'OK' | 'NONE';

export type AppMode = 'supabase' | 'demo';

export interface Product {
  id: string;
  name: string;
  sku: string | null;
  brand_supplier: string | null;
  category: ProductCategory;
  storage_temp: StorageTemp;
  storage_notes: string | null;
  unit: ProductUnit;
  current_stock: number;
  min_stock: number;
  unit_price: number;
  expired_date: string | null; // ISO date YYYY-MM-DD
  created_at: string;
  updated_at: string;
}

export interface ProductInput {
  name: string;
  sku?: string | null;
  brand_supplier?: string | null;
  category: ProductCategory;
  storage_temp: StorageTemp;
  storage_notes?: string | null;
  unit: ProductUnit;
  current_stock: number;
  min_stock: number;
  unit_price: number;
  expired_date?: string | null;
}

export type ProductUpdateInput = Partial<ProductInput>;

export interface StockTransaction {
  id: string;
  product_id: string;
  transaction_type: TransactionType;
  /** Strictly positive (> 0). For ADJUSTMENT, represents ABS(new_stock - old_stock). */
  quantity: number;
  unit_price_at_time: number;
  total_cost: number;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}

export interface StockTransactionWithProduct extends StockTransaction {
  product: Pick<
    Product,
    'id' | 'name' | 'sku' | 'category' | 'unit' | 'storage_temp'
  > | null;
}

export interface StockMovementInput {
  product_id: string;
  transaction_type: TransactionType;
  /** Required (> 0) for IN and OUT. Ignored for ADJUSTMENT when adjustment_target is provided. */
  quantity?: number;
  /** Required (>= 0) for ADJUSTMENT (stock opname target stock). */
  adjustment_target?: number;
  /** Optional unit price override at transaction time; defaults to product.unit_price. */
  unit_price_at_time?: number | null;
  notes?: string | null;
}

export interface StockMovementResult {
  product: Product;
  transaction: StockTransaction;
}

export interface RestockPlan {
  id: string;
  product_id: string;
  target_qty: number;
  estimated_cost: number;
  status: RestockStatus;
  created_at: string;
}

export interface RestockPlanWithProduct extends RestockPlan {
  product: Product | null;
}

export interface CreateRestockPlanInput {
  product_id: string;
  target_qty: number;
  /** Optional; if omitted, calculated as target_qty * product.unit_price. */
  estimated_cost?: number;
  status?: Exclude<RestockStatus, 'RECEIVED'>;
}

export interface UpdateRestockPlanInput {
  target_qty?: number;
  estimated_cost?: number;
  status?: Exclude<RestockStatus, 'RECEIVED'>;
}

export interface ReceiveRestockPlanOptions {
  actualUnitPrice?: number | null;
  notes?: string | null;
}

export interface ReceiveRestockPlanResult {
  plan: RestockPlan;
  product: Product;
  transaction: StockTransaction;
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  roleLabel: string;
  isDemo: boolean;
}

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
  durationMs?: number;
}

export interface DashboardKPIs {
  totalProductTypes: number;
  totalStockUnits: number;
  totalAssetValue: number;
  criticalCount: number;
  warningCount: number;
  safeCount: number;
  lowStockAlertCount: number;
  outOfStockCount: number;
  expiringSoonCount: number;
  expiredCount: number;
  monthlySpendingCurrent: number;
  monthlySpendingPrevious: number;
  monthlySpendingDeltaPct: number | null;
  pendingRestockCount: number;
  pendingRestockEstimatedCost: number;
}

export interface CategoryDistributionItem {
  category: ProductCategory;
  itemCount: number;
  totalStock: number;
  totalAssetValue: number;
  criticalCount: number;
  warningCount: number;
  percentageOfItems: number;
  percentageOfValue: number;
}

export interface MonthlySpendingPoint {
  monthKey: string; // YYYY-MM
  monthLabel: string; // e.g. "Des 2026"
  totalSpending: number;
  transactionCount: number;
  Consumable: number;
  Chemical: number;
  Medium: number;
  Others: number;
}

export type StorageGroupKey = 'Suhu Ruang' | 'Suhu Pendingin / Freezer';

export interface StorageGroupDistributionItem {
  group: StorageGroupKey;
  label: string;
  itemCount: number;
  totalStock: number;
  totalAssetValue: number;
  percentage: number;
}

export interface StorageTierDistributionItem {
  storage_temp: StorageTemp;
  shortLabel: string;
  isCold: boolean;
  itemCount: number;
  totalStock: number;
  totalAssetValue: number;
  percentage: number;
}

export interface AnalyticsSummary {
  kpis: DashboardKPIs;
  categoryDistribution: CategoryDistributionItem[];
  monthlySpending: MonthlySpendingPoint[];
  storageGroupDistribution: StorageGroupDistributionItem[];
  storageTierDistribution: StorageTierDistributionItem[];
  priorityProducts: Product[];
}
