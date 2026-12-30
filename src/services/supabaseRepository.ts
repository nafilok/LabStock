import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type {
  CreateRestockPlanInput,
  Product,
  ProductCategory,
  ProductInput,
  ProductUnit,
  ProductUpdateInput,
  ReceiveRestockPlanOptions,
  ReceiveRestockPlanResult,
  RestockPlan,
  RestockStatus,
  StockMovementInput,
  StockMovementResult,
  StockTransaction,
  StorageTemp,
  TransactionType,
  UpdateRestockPlanInput,
  UserProfile,
} from '../types/labstock';
import type { LabStockRepository, SignUpResult } from './repository';

function requireClient() {
  if (!supabase) {
    throw new Error(
      'Konfigurasi Supabase (SUPABASE_URL / SUPABASE_ANON_KEY) belum diatur. Gunakan Mode Demo Interaktif atau lengkapi file .env.',
    );
  }
  return supabase;
}

function toNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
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

function cleanOptionalText(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeProduct(row: Record<string, unknown>): Product {
  return {
    id: String(row.id),
    name: String(row.name),
    sku: row.sku ? String(row.sku) : null,
    brand_supplier: row.brand_supplier ? String(row.brand_supplier) : null,
    category: row.category as ProductCategory,
    storage_temp: row.storage_temp as StorageTemp,
    storage_notes: row.storage_notes ? String(row.storage_notes) : null,
    unit: row.unit as ProductUnit,
    current_stock: toNumber(row.current_stock),
    min_stock: toNumber(row.min_stock),
    unit_price: toNumber(row.unit_price),
    expired_date: row.expired_date ? String(row.expired_date) : null,
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function normalizeTransaction(row: Record<string, unknown>): StockTransaction {
  const quantity = toNumber(row.quantity);
  const unitPrice = toNumber(row.unit_price_at_time);
  const totalCost =
    row.total_cost !== undefined && row.total_cost !== null
      ? toNumber(row.total_cost)
      : quantity * unitPrice;

  return {
    id: String(row.id),
    product_id: String(row.product_id),
    transaction_type: row.transaction_type as TransactionType,
    quantity,
    unit_price_at_time: unitPrice,
    total_cost: totalCost,
    notes: row.notes ? String(row.notes) : null,
    created_by: row.created_by ? String(row.created_by) : null,
    created_at: String(row.created_at),
  };
}

function normalizeRestockPlan(row: Record<string, unknown>): RestockPlan {
  return {
    id: String(row.id),
    product_id: String(row.product_id),
    target_qty: toNumber(row.target_qty),
    estimated_cost: toNumber(row.estimated_cost),
    status: row.status as RestockStatus,
    created_at: String(row.created_at),
  };
}

function mapSupabaseUser(user: User): UserProfile {
  const metaName =
    typeof user.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name.trim()
      : '';
  const email = user.email ?? 'pengguna@labstock.id';
  const fallbackName = email.split('@')[0] || 'Analis Lab';

  return {
    id: user.id,
    email,
    displayName: metaName || fallbackName,
    roleLabel: 'Analis Lab (Supabase)',
    isDemo: false,
  };
}

function mapSupabaseError(
  error: { message?: string; code?: string } | null,
  fallback: string,
): Error {
  const msg = error?.message ?? fallback;
  const lower = msg.toLowerCase();

  if (lower.includes('invalid login credentials')) {
    return new Error('Email atau kata sandi tidak valid.');
  }
  if (lower.includes('email not confirmed')) {
    return new Error(
      'Email Anda belum dikonfirmasi. Silakan cek kotak masuk email Anda terlebih dahulu.',
    );
  }
  if (lower.includes('user already registered')) {
    return new Error('Email sudah terdaftar. Silakan masuk dengan akun Anda.');
  }
  if (lower.includes('password should be at least')) {
    return new Error('Kata sandi minimal harus 6 karakter.');
  }
  if (lower.includes('row-level security')) {
    return new Error(
      'Akses ditolak oleh kebijakan keamanan database. Pastikan Anda sudah masuk.',
    );
  }
  if (lower.includes('jwt expired')) {
    return new Error('Sesi login telah berakhir. Silakan masuk kembali.');
  }
  return new Error(msg || fallback);
}

export class SupabaseLabStockRepository implements LabStockRepository {
  readonly mode = 'supabase' as const;

  async getSession(): Promise<UserProfile | null> {
    if (!supabase) return null;
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session?.user) {
      return null;
    }
    return mapSupabaseUser(data.session.user);
  }

  async signIn(email: string, password: string): Promise<UserProfile> {
    const client = requireClient();
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error || !data.user) {
      throw mapSupabaseError(error, 'Gagal masuk ke akun Supabase.');
    }
    return mapSupabaseUser(data.user);
  }

  async signUp(
    email: string,
    password: string,
    displayName?: string,
  ): Promise<SignUpResult> {
    const client = requireClient();
    const { data, error } = await client.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: displayName?.trim() || undefined,
        },
      },
    });
    if (error) {
      throw mapSupabaseError(error, 'Gagal mendaftarkan akun baru.');
    }
    const requiresEmailConfirmation = Boolean(data.user && !data.session);
    return {
      user: data.session?.user ? mapSupabaseUser(data.session.user) : null,
      requiresEmailConfirmation,
    };
  }

  async signOut(): Promise<void> {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw mapSupabaseError(error, 'Gagal keluar dari sesi.');
    }
  }

  onAuthStateChange(callback: (user: UserProfile | null) => void): () => void {
    if (!supabase) return () => {};
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      callback(session?.user ? mapSupabaseUser(session.user) : null);
    });
    return () => subscription.unsubscribe();
  }

  async getProducts(): Promise<Product[]> {
    const client = requireClient();
    const { data, error } = await client
      .from('products')
      .select('*')
      .order('name', { ascending: true });

    if (error) {
      throw mapSupabaseError(error, 'Gagal memuat daftar produk.');
    }
    return (data ?? []).map((row) =>
      normalizeProduct(row as Record<string, unknown>),
    );
  }

  async createProduct(input: ProductInput): Promise<Product> {
    const client = requireClient();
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

    const payload = {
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
    };

    const { data, error } = await client
      .from('products')
      .insert(payload)
      .select('*')
      .single();

    if (error || !data) {
      throw mapSupabaseError(error, 'Gagal menambahkan barang baru.');
    }
    return normalizeProduct(data as Record<string, unknown>);
  }

  async updateProduct(id: string, input: ProductUpdateInput): Promise<Product> {
    const client = requireClient();
    const patch: Record<string, unknown> = {};

    if (input.name !== undefined) {
      const trimmed = input.name.trim();
      if (!trimmed) throw new Error('Nama barang tidak boleh kosong.');
      patch.name = trimmed;
    }
    if (input.sku !== undefined) patch.sku = cleanOptionalText(input.sku);
    if (input.brand_supplier !== undefined) {
      patch.brand_supplier = cleanOptionalText(input.brand_supplier);
    }
    if (input.category !== undefined) patch.category = input.category;
    if (input.storage_temp !== undefined) {
      patch.storage_temp = input.storage_temp;
    }
    if (input.storage_notes !== undefined) {
      patch.storage_notes = cleanOptionalText(input.storage_notes);
    }
    if (input.unit !== undefined) patch.unit = input.unit;
    if (input.current_stock !== undefined) {
      patch.current_stock = parseFiniteNonNegative(
        input.current_stock,
        'Stok saat ini',
      );
    }
    if (input.min_stock !== undefined) {
      patch.min_stock = parseFiniteNonNegative(input.min_stock, 'Stok minimum');
    }
    if (input.unit_price !== undefined) {
      patch.unit_price = parseFiniteNonNegative(
        input.unit_price,
        'Harga satuan',
      );
    }
    if (input.expired_date !== undefined) {
      patch.expired_date = cleanOptionalText(input.expired_date);
    }

    const { data, error } = await client
      .from('products')
      .update(patch)
      .eq('id', id)
      .select('*')
      .single();

    if (error || !data) {
      throw mapSupabaseError(error, 'Gagal memperbarui data barang.');
    }
    return normalizeProduct(data as Record<string, unknown>);
  }

  async deleteProduct(id: string): Promise<void> {
    const client = requireClient();
    const { error } = await client.from('products').delete().eq('id', id);
    if (error) {
      throw mapSupabaseError(error, 'Gagal menghapus barang.');
    }
  }

  async recordStockMovement(
    input: StockMovementInput,
  ): Promise<StockMovementResult> {
    const client = requireClient();
    const isAdjustment = input.transaction_type === 'ADJUSTMENT';
    const parsedUnitPrice = parseOptionalNonNegative(
      input.unit_price_at_time,
      'Harga satuan',
    );
    const parsedQuantity = isAdjustment
      ? 0
      : parseFinitePositive(
          input.quantity,
          input.transaction_type === 'IN'
            ? 'Jumlah barang masuk'
            : 'Jumlah pemakaian',
        );
    const parsedAdjustmentTarget = isAdjustment
      ? parseFiniteNonNegative(
          input.adjustment_target,
          'Target stok penyesuaian',
        )
      : null;

    const { data, error } = await client.rpc('record_stock_movement', {
      p_product_id: input.product_id,
      p_transaction_type: input.transaction_type,
      p_quantity: parsedQuantity,
      p_unit_price: parsedUnitPrice,
      p_notes: cleanOptionalText(input.notes),
      p_adjustment_target: parsedAdjustmentTarget,
    });

    if (error || !data) {
      throw mapSupabaseError(error, 'Gagal mencatat pergerakan stok.');
    }

    const payload = data as {
      product: Record<string, unknown>;
      transaction: Record<string, unknown>;
    };

    return {
      product: normalizeProduct(payload.product),
      transaction: normalizeTransaction(payload.transaction),
    };
  }

  async getTransactions(limit = 300): Promise<StockTransaction[]> {
    const client = requireClient();
    const { data, error } = await client
      .from('stock_transactions')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      throw mapSupabaseError(error, 'Gagal memuat riwayat transaksi stok.');
    }
    return (data ?? []).map((row) =>
      normalizeTransaction(row as Record<string, unknown>),
    );
  }

  async getRestockPlans(): Promise<RestockPlan[]> {
    const client = requireClient();
    const { data, error } = await client
      .from('restock_plans')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      throw mapSupabaseError(error, 'Gagal memuat daftar rencana belanja.');
    }
    return (data ?? []).map((row) =>
      normalizeRestockPlan(row as Record<string, unknown>),
    );
  }

  async createRestockPlan(
    input: CreateRestockPlanInput,
  ): Promise<RestockPlan> {
    const client = requireClient();
    const targetQty = parseFinitePositive(
      input.target_qty,
      'Target jumlah pembelian',
    );

    let estimatedCost = parseOptionalNonNegative(
      input.estimated_cost,
      'Estimasi biaya',
    );

    if (estimatedCost === null) {
      const { data: prod, error: prodError } = await client
        .from('products')
        .select('unit_price')
        .eq('id', input.product_id)
        .single();
      if (prodError || !prod) {
        throw mapSupabaseError(
          prodError,
          'Produk untuk rencana belanja tidak ditemukan.',
        );
      }
      estimatedCost = targetQty * toNumber(prod.unit_price);
    }

    const { data, error } = await client
      .from('restock_plans')
      .insert({
        product_id: input.product_id,
        target_qty: targetQty,
        estimated_cost: estimatedCost,
        status: input.status ?? 'PENDING',
      })
      .select('*')
      .single();

    if (error || !data) {
      throw mapSupabaseError(error, 'Gagal menambahkan rencana belanja.');
    }
    return normalizeRestockPlan(data as Record<string, unknown>);
  }

  async updateRestockPlan(
    id: string,
    input: UpdateRestockPlanInput,
  ): Promise<RestockPlan> {
    const client = requireClient();
    if ((input.status as string | undefined) === 'RECEIVED') {
      throw new Error(
        'Gunakan aksi Terima Barang (receiveRestockPlan) untuk menandai rencana sebagai RECEIVED.',
      );
    }

    const patch: Record<string, unknown> = {};
    if (input.target_qty !== undefined) {
      const qty = parseFinitePositive(
        input.target_qty,
        'Target jumlah pembelian',
      );
      patch.target_qty = qty;

      if (input.estimated_cost === undefined) {
        const { data: existingPlan } = await client
          .from('restock_plans')
          .select('product_id')
          .eq('id', id)
          .single();
        if (existingPlan?.product_id) {
          const { data: prod } = await client
            .from('products')
            .select('unit_price')
            .eq('id', existingPlan.product_id)
            .single();
          if (prod) {
            patch.estimated_cost = qty * toNumber(prod.unit_price);
          }
        }
      }
    }

    if (input.estimated_cost !== undefined) {
      patch.estimated_cost = parseFiniteNonNegative(
        input.estimated_cost,
        'Estimasi biaya',
      );
    }
    if (input.status !== undefined) {
      patch.status = input.status;
    }

    const { data, error } = await client
      .from('restock_plans')
      .update(patch)
      .eq('id', id)
      .select('*')
      .single();

    if (error || !data) {
      throw mapSupabaseError(error, 'Gagal memperbarui rencana belanja.');
    }
    return normalizeRestockPlan(data as Record<string, unknown>);
  }

  async deleteRestockPlan(id: string): Promise<void> {
    const client = requireClient();
    const { error } = await client.from('restock_plans').delete().eq('id', id);
    if (error) {
      throw mapSupabaseError(error, 'Gagal menghapus rencana belanja.');
    }
  }

  async receiveRestockPlan(
    planId: string,
    options?: ReceiveRestockPlanOptions,
  ): Promise<ReceiveRestockPlanResult> {
    const client = requireClient();
    const parsedActualPrice = parseOptionalNonNegative(
      options?.actualUnitPrice,
      'Harga satuan aktual',
    );
    const { data, error } = await client.rpc('receive_restock_plan', {
      p_plan_id: planId,
      p_actual_unit_price: parsedActualPrice,
      p_notes: cleanOptionalText(options?.notes),
    });

    if (error || !data) {
      throw mapSupabaseError(error, 'Gagal memproses penerimaan barang.');
    }

    const payload = data as {
      plan: Record<string, unknown>;
      product: Record<string, unknown>;
      transaction: Record<string, unknown>;
    };

    return {
      plan: normalizeRestockPlan(payload.plan),
      product: normalizeProduct(payload.product),
      transaction: normalizeTransaction(payload.transaction),
    };
  }
}

export const supabaseRepository = new SupabaseLabStockRepository();
