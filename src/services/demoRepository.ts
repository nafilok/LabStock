import { createSeedData, DEMO_USER, type SeedDataset } from '../data/seedData';
import type {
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
import type { LabStockRepository, SignUpResult } from './repository';

const STORAGE_KEYS = {
  products: 'labstock_demo_products_v1',
  transactions: 'labstock_demo_transactions_v1',
  restockPlans: 'labstock_demo_restock_plans_v1',
  session: 'labstock_demo_session_v1',
} as const;

function generateUuid(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function cleanOptionalText(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseFiniteNonNegative(value: unknown, fieldLabel: string): number {
  if (value === null || value === undefined || value === '') {
    throw new Error(`${fieldLabel} wajib berupa angka yang valid.`);
  }
  const n = Number(value);
  if (!Number.isFinite(n)) {
    throw new Error(`${fieldLabel} harus berupa angka yang valid.`);
  }
  if (n < 0) {
    throw new Error(`${fieldLabel} tidak boleh negatif.`);
  }
  return n;
}

function parseFinitePositive(value: unknown, fieldLabel: string): number {
  const n = parseFiniteNonNegative(value, fieldLabel);
  if (n <= 0) {
    throw new Error(`${fieldLabel} harus lebih dari 0.`);
  }
  return n;
}

function parseOptionalNonNegative(
  value: unknown,
  fieldLabel: string,
): number | null {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  return parseFiniteNonNegative(value, fieldLabel);
}

export class DemoLabStockRepository implements LabStockRepository {
  readonly mode = 'demo' as const;

  private memoryFallback: SeedDataset | null = null;
  private memorySessionActive = false;
  private listeners = new Set<(user: UserProfile | null) => void>();

  private canUseStorage(): boolean {
    try {
      const testKey = '__labstock_storage_test__';
      window.localStorage.setItem(testKey, '1');
      window.localStorage.removeItem(testKey);
      return true;
    } catch {
      return false;
    }
  }

  private ensureInitialized(): SeedDataset {
    if (!this.canUseStorage()) {
      if (!this.memoryFallback) {
        this.memoryFallback = createSeedData();
      }
      return this.memoryFallback;
    }

    const rawProducts = window.localStorage.getItem(STORAGE_KEYS.products);
    const rawTransactions = window.localStorage.getItem(
      STORAGE_KEYS.transactions,
    );
    const rawPlans = window.localStorage.getItem(STORAGE_KEYS.restockPlans);

    if (rawProducts && rawTransactions && rawPlans) {
      try {
        return {
          products: JSON.parse(rawProducts) as Product[],
          transactions: JSON.parse(rawTransactions) as StockTransaction[],
          restockPlans: JSON.parse(rawPlans) as RestockPlan[],
        };
      } catch {
        // Corrupted localStorage: fall through to fresh seed
      }
    }

    const seed = createSeedData();
    this.saveAll(seed);
    return seed;
  }

  private saveAll(data: SeedDataset): void {
    this.memoryFallback = data;
    if (!this.canUseStorage()) return;
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.products,
        JSON.stringify(data.products),
      );
      window.localStorage.setItem(
        STORAGE_KEYS.transactions,
        JSON.stringify(data.transactions),
      );
      window.localStorage.setItem(
        STORAGE_KEYS.restockPlans,
        JSON.stringify(data.restockPlans),
      );
    } catch {
      // Ignore storage quota errors gracefully; memoryFallback stays intact
    }
  }

  private emitAuth(user: UserProfile | null): void {
    for (const listener of this.listeners) {
      listener(user);
    }
  }

  async getSession(): Promise<UserProfile | null> {
    if (this.canUseStorage()) {
      const active = window.localStorage.getItem(STORAGE_KEYS.session) === '1';
      return active ? DEMO_USER : null;
    }
    return this.memorySessionActive ? DEMO_USER : null;
  }

  async signIn(_email: string, _password: string): Promise<UserProfile> {
    this.ensureInitialized();
    this.memorySessionActive = true;
    if (this.canUseStorage()) {
      window.localStorage.setItem(STORAGE_KEYS.session, '1');
    }
    this.emitAuth(DEMO_USER);
    return DEMO_USER;
  }

  async signUp(
    _email: string,
    _password: string,
    displayName?: string,
  ): Promise<SignUpResult> {
    this.ensureInitialized();
    this.memorySessionActive = true;
    if (this.canUseStorage()) {
      window.localStorage.setItem(STORAGE_KEYS.session, '1');
    }
    const profile: UserProfile = {
      ...DEMO_USER,
      displayName: displayName?.trim() || DEMO_USER.displayName,
    };
    this.emitAuth(profile);
    return { user: profile, requiresEmailConfirmation: false };
  }

  async signOut(): Promise<void> {
    this.memorySessionActive = false;
    if (this.canUseStorage()) {
      window.localStorage.removeItem(STORAGE_KEYS.session);
    }
    this.emitAuth(null);
  }

  onAuthStateChange(callback: (user: UserProfile | null) => void): () => void {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }

  async resetDemoData(): Promise<void> {
    const fresh = createSeedData();
    this.saveAll(fresh);
  }

  async getProducts(): Promise<Product[]> {
    const { products } = this.ensureInitialized();
    return [...products].sort((a, b) => a.name.localeCompare(b.name, 'id'));
  }

  async createProduct(input: ProductInput): Promise<Product> {
    const data = this.ensureInitialized();
    const trimmedName = input.name.trim();
    if (!trimmedName) {
      throw new Error('Nama barang wajib diisi.');
    }

    const currentStock = parseFiniteNonNegative(
      input.current_stock,
      'Stok saat ini',
    );
    const minStock = parseFiniteNonNegative(input.min_stock, 'Stok minimum');
    const unitPrice = parseFiniteNonNegative(input.unit_price, 'Harga satuan');

    const nowIso = new Date().toISOString();
    const created: Product = {
      id: generateUuid(),
      name: trimmedName,
      sku: cleanOptionalText(input.sku),
      brand_supplier: cleanOptionalText(input.brand_supplier),
      category: input.category,
      storage_temp: input.storage_temp,
      storage_notes: cleanOptionalText(input.storage_notes),
      unit: input.unit,
      current_stock: currentStock,
      min_stock: minStock,
      unit_price: unitPrice,
      expired_date: cleanOptionalText(input.expired_date),
      created_at: nowIso,
      updated_at: nowIso,
    };

    data.products = [...data.products, created];
    this.saveAll(data);
    return created;
  }

  async updateProduct(id: string, input: ProductUpdateInput): Promise<Product> {
    const data = this.ensureInitialized();
    const idx = data.products.findIndex((p) => p.id === id);
    if (idx === -1) {
      throw new Error('Produk tidak ditemukan.');
    }

    const current = data.products[idx];
    const nextName =
      input.name !== undefined ? input.name.trim() : current.name;
    if (!nextName) {
      throw new Error('Nama barang tidak boleh kosong.');
    }

    const nextStock =
      input.current_stock !== undefined
        ? parseFiniteNonNegative(input.current_stock, 'Stok saat ini')
        : current.current_stock;
    const nextMin =
      input.min_stock !== undefined
        ? parseFiniteNonNegative(input.min_stock, 'Stok minimum')
        : current.min_stock;
    const nextPrice =
      input.unit_price !== undefined
        ? parseFiniteNonNegative(input.unit_price, 'Harga satuan')
        : current.unit_price;

    const updated: Product = {
      ...current,
      name: nextName,
      sku: input.sku !== undefined ? cleanOptionalText(input.sku) : current.sku,
      brand_supplier:
        input.brand_supplier !== undefined
          ? cleanOptionalText(input.brand_supplier)
          : current.brand_supplier,
      category: input.category ?? current.category,
      storage_temp: input.storage_temp ?? current.storage_temp,
      storage_notes:
        input.storage_notes !== undefined
          ? cleanOptionalText(input.storage_notes)
          : current.storage_notes,
      unit: input.unit ?? current.unit,
      current_stock: nextStock,
      min_stock: nextMin,
      unit_price: nextPrice,
      expired_date:
        input.expired_date !== undefined
          ? cleanOptionalText(input.expired_date)
          : current.expired_date,
      updated_at: new Date().toISOString(),
    };

    data.products[idx] = updated;
    this.saveAll(data);
    return updated;
  }

  async deleteProduct(id: string): Promise<void> {
    const data = this.ensureInitialized();
    const exists = data.products.some((p) => p.id === id);
    if (!exists) {
      throw new Error('Produk tidak ditemukan.');
    }

    // Mirror PostgreSQL ON DELETE CASCADE
    data.products = data.products.filter((p) => p.id !== id);
    data.transactions = data.transactions.filter((t) => t.product_id !== id);
    data.restockPlans = data.restockPlans.filter((r) => r.product_id !== id);
    this.saveAll(data);
  }

  async recordStockMovement(
    input: StockMovementInput,
  ): Promise<StockMovementResult> {
    const data = this.ensureInitialized();
    const idx = data.products.findIndex((p) => p.id === input.product_id);
    if (idx === -1) {
      throw new Error('Produk tidak ditemukan.');
    }

    const product = data.products[idx];
    const overridePrice = parseOptionalNonNegative(
      input.unit_price_at_time,
      'Harga satuan',
    );
    const effectivePrice = overridePrice ?? product.unit_price;

    const trimmedNotes = cleanOptionalText(input.notes);
    let newStock = product.current_stock;
    let loggedQty = 0;
    let finalNotes = trimmedNotes;

    if (input.transaction_type === 'IN') {
      const qty = parseFinitePositive(input.quantity, 'Jumlah barang masuk');
      newStock = product.current_stock + qty;
      loggedQty = qty;
    } else if (input.transaction_type === 'OUT') {
      const qty = parseFinitePositive(input.quantity, 'Jumlah pemakaian');
      if (product.current_stock < qty) {
        throw new Error(
          `Stok tidak mencukupi. Stok tersedia: ${product.current_stock} ${product.unit}.`,
        );
      }
      newStock = product.current_stock - qty;
      loggedQty = qty;
    } else if (input.transaction_type === 'ADJUSTMENT') {
      const target = parseFiniteNonNegative(
        input.adjustment_target,
        'Target stok penyesuaian',
      );
      const delta = target - product.current_stock;
      if (delta === 0) {
        throw new Error(
          'Target stok sama dengan stok saat ini; tidak ada perubahan yang perlu dicatat.',
        );
      }
      newStock = target;
      loggedQty = Math.abs(delta);
      const direction = delta > 0 ? `+${delta}` : `${delta}`;
      const prefix = `[Penyesuaian: ${product.current_stock} -> ${newStock} (${direction})]`;
      finalNotes = trimmedNotes ? `${prefix} ${trimmedNotes}` : prefix;
    } else {
      throw new Error('Tipe transaksi tidak valid.');
    }

    const nowIso = new Date().toISOString();
    const updatedProduct: Product = {
      ...product,
      current_stock: newStock,
      updated_at: nowIso,
    };

    const transaction: StockTransaction = {
      id: generateUuid(),
      product_id: product.id,
      transaction_type: input.transaction_type,
      quantity: loggedQty,
      unit_price_at_time: effectivePrice,
      total_cost: loggedQty * effectivePrice,
      notes: finalNotes,
      created_by: DEMO_USER.id,
      created_at: nowIso,
    };

    data.products[idx] = updatedProduct;
    data.transactions = [transaction, ...data.transactions];
    this.saveAll(data);

    return { product: updatedProduct, transaction };
  }

  async getTransactions(limit = 300): Promise<StockTransaction[]> {
    const { transactions } = this.ensureInitialized();
    return [...transactions]
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      )
      .slice(0, limit);
  }

  async getRestockPlans(): Promise<RestockPlan[]> {
    const { restockPlans } = this.ensureInitialized();
    return [...restockPlans].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
  }

  async createRestockPlan(
    input: CreateRestockPlanInput,
  ): Promise<RestockPlan> {
    const data = this.ensureInitialized();
    const product = data.products.find((p) => p.id === input.product_id);
    if (!product) {
      throw new Error('Produk untuk rencana belanja tidak ditemukan.');
    }

    const targetQty = parseFinitePositive(
      input.target_qty,
      'Target jumlah pembelian',
    );
    const customEstimatedCost = parseOptionalNonNegative(
      input.estimated_cost,
      'Estimasi biaya',
    );
    const estimatedCost = customEstimatedCost ?? targetQty * product.unit_price;

    const created: RestockPlan = {
      id: generateUuid(),
      product_id: product.id,
      target_qty: targetQty,
      estimated_cost: estimatedCost,
      status: input.status ?? 'PENDING',
      created_at: new Date().toISOString(),
    };

    data.restockPlans = [created, ...data.restockPlans];
    this.saveAll(data);
    return created;
  }

  async updateRestockPlan(
    id: string,
    input: UpdateRestockPlanInput,
  ): Promise<RestockPlan> {
    const data = this.ensureInitialized();
    const idx = data.restockPlans.findIndex((r) => r.id === id);
    if (idx === -1) {
      throw new Error('Rencana belanja tidak ditemukan.');
    }

    const current = data.restockPlans[idx];
    if (current.status === 'RECEIVED') {
      throw new Error(
        'Rencana belanja yang sudah berstatus RECEIVED tidak dapat diubah kembali.',
      );
    }
    if ((input.status as string | undefined) === 'RECEIVED') {
      throw new Error(
        'Gunakan aksi Terima Barang (receiveRestockPlan) untuk menandai rencana sebagai RECEIVED.',
      );
    }

    const product = data.products.find((p) => p.id === current.product_id);
    const nextQty =
      input.target_qty !== undefined
        ? parseFinitePositive(input.target_qty, 'Target jumlah pembelian')
        : current.target_qty;

    const nextEstimatedCost =
      input.estimated_cost !== undefined
        ? parseFiniteNonNegative(input.estimated_cost, 'Estimasi biaya')
        : input.target_qty !== undefined && product
          ? nextQty * product.unit_price
          : current.estimated_cost;

    const updated: RestockPlan = {
      ...current,
      target_qty: nextQty,
      estimated_cost: nextEstimatedCost,
      status: input.status ?? current.status,
    };

    data.restockPlans[idx] = updated;
    this.saveAll(data);
    return updated;
  }

  async deleteRestockPlan(id: string): Promise<void> {
    const data = this.ensureInitialized();
    data.restockPlans = data.restockPlans.filter((r) => r.id !== id);
    this.saveAll(data);
  }

  async receiveRestockPlan(
    planId: string,
    options?: ReceiveRestockPlanOptions,
  ): Promise<ReceiveRestockPlanResult> {
    const data = this.ensureInitialized();
    const planIdx = data.restockPlans.findIndex((r) => r.id === planId);
    if (planIdx === -1) {
      throw new Error('Rencana belanja tidak ditemukan.');
    }

    const plan = data.restockPlans[planIdx];
    if (plan.status === 'RECEIVED') {
      throw new Error(
        'Rencana belanja ini sudah berstatus RECEIVED dan tidak dapat diterima ulang.',
      );
    }

    const prodIdx = data.products.findIndex((p) => p.id === plan.product_id);
    if (prodIdx === -1) {
      throw new Error('Produk terkait rencana belanja tidak ditemukan.');
    }

    const product = data.products[prodIdx];
    const overridePrice = parseOptionalNonNegative(
      options?.actualUnitPrice,
      'Harga satuan aktual',
    );
    const effectivePrice = overridePrice ?? product.unit_price;

    const nowIso = new Date().toISOString();
    const finalNotes =
      cleanOptionalText(options?.notes) ??
      `Penerimaan rencana belanja #${plan.id.slice(0, 8)}`;

    const updatedPlan: RestockPlan = {
      ...plan,
      status: 'RECEIVED',
      estimated_cost: plan.target_qty * effectivePrice,
    };

    const updatedProduct: Product = {
      ...product,
      current_stock: product.current_stock + plan.target_qty,
      updated_at: nowIso,
    };

    const transaction: StockTransaction = {
      id: generateUuid(),
      product_id: product.id,
      transaction_type: 'IN',
      quantity: plan.target_qty,
      unit_price_at_time: effectivePrice,
      total_cost: plan.target_qty * effectivePrice,
      notes: finalNotes,
      created_by: DEMO_USER.id,
      created_at: nowIso,
    };

    data.restockPlans[planIdx] = updatedPlan;
    data.products[prodIdx] = updatedProduct;
    data.transactions = [transaction, ...data.transactions];
    this.saveAll(data);

    return {
      plan: updatedPlan,
      product: updatedProduct,
      transaction,
    };
  }
}

export const demoRepository = new DemoLabStockRepository();
