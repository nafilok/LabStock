import type {
  AppMode,
  CreateRestockPlanInput,
  Product,
  ProductInput,
  ProductUpdateInput,
  ReceiveRestockPlanOptions,
  ReceiveRestockPlanResult,
  RestockPlan,
  StockMovementInput,
  StockMovementResult,
  StockTransaction,
  UpdateRestockPlanInput,
} from '../types/labstock';

export interface LabStockRepository {
  readonly mode: AppMode;

  // Products
  getProducts(): Promise<Product[]>;
  createProduct(input: ProductInput): Promise<Product>;
  updateProduct(id: string, input: ProductUpdateInput): Promise<Product>;
  deleteProduct(id: string): Promise<void>;

  // Atomic Stock Movements & Transactions Ledger
  recordStockMovement(input: StockMovementInput): Promise<StockMovementResult>;
  getTransactions(limit?: number): Promise<StockTransaction[]>;

  // Restock Planner
  getRestockPlans(): Promise<RestockPlan[]>;
  createRestockPlan(input: CreateRestockPlanInput): Promise<RestockPlan>;
  updateRestockPlan(
    id: string,
    input: UpdateRestockPlanInput,
  ): Promise<RestockPlan>;
  deleteRestockPlan(id: string): Promise<void>;
  receiveRestockPlan(
    planId: string,
    options?: ReceiveRestockPlanOptions,
  ): Promise<ReceiveRestockPlanResult>;

  // Optional local/demo utility
  resetDemoData?(): Promise<void>;
}
