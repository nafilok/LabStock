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
  UserProfile,
} from '../types/labstock';

export interface SignUpResult {
  user: UserProfile | null;
  requiresEmailConfirmation: boolean;
}

export interface LabStockRepository {
  readonly mode: AppMode;

  // Auth
  getSession(): Promise<UserProfile | null>;
  signIn(email: string, password: string): Promise<UserProfile>;
  signUp(
    email: string,
    password: string,
    displayName?: string,
  ): Promise<SignUpResult>;
  signOut(): Promise<void>;
  onAuthStateChange(callback: (user: UserProfile | null) => void): () => void;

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

  // Optional demo utility
  resetDemoData?(): Promise<void>;
}
