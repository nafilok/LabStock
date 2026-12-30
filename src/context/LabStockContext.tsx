import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { isSupabaseConfigured } from '../lib/supabase';
import { demoRepository } from '../services/demoRepository';
import type { LabStockRepository } from '../services/repository';
import { supabaseRepository } from '../services/supabaseRepository';
import type {
  AnalyticsSummary,
  AppMode,
  CreateRestockPlanInput,
  Product,
  ProductInput,
  ProductUpdateInput,
  ReceiveRestockPlanOptions,
  ReceiveRestockPlanResult,
  RestockPlan,
  RestockPlanWithProduct,
  StockMovementInput,
  StockMovementResult,
  StockTransaction,
  StockTransactionWithProduct,
  ToastMessage,
  UpdateRestockPlanInput,
} from '../types/labstock';
import { computeAnalyticsSummary } from '../utils/analytics';

const OPERATOR_NAME_STORAGE_KEY = 'labstock_operator_name_v1';
const DEFAULT_OPERATOR_NAME = 'Tim Lab';

function readPersistedOperatorName(): string {
  try {
    const saved = window.localStorage.getItem(OPERATOR_NAME_STORAGE_KEY);
    if (saved && saved.trim().length > 0) {
      return saved.trim();
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_OPERATOR_NAME;
}

function writePersistedOperatorName(name: string): void {
  try {
    window.localStorage.setItem(OPERATOR_NAME_STORAGE_KEY, name);
  } catch {
    // ignore storage errors
  }
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export interface LabStockContextValue {
  mode: AppMode;
  isSupabaseConfigured: boolean;
  operatorName: string;
  setOperatorName: (name: string) => void;
  loading: boolean;
  mutating: boolean;
  error: string | null;

  products: Product[];
  transactions: StockTransaction[];
  transactionsWithProduct: StockTransactionWithProduct[];
  restockPlans: RestockPlan[];
  restockPlansWithProduct: RestockPlanWithProduct[];
  activeRestockProductIds: Set<string>;
  analytics: AnalyticsSummary;

  toasts: ToastMessage[];
  addToast: (toast: Omit<ToastMessage, 'id'>) => string;
  dismissToast: (id: string) => void;

  // Data operations
  refreshData: () => Promise<void>;
  resetDemoData: () => Promise<void>;
  createProduct: (input: ProductInput) => Promise<Product>;
  updateProduct: (id: string, input: ProductUpdateInput) => Promise<Product>;
  deleteProduct: (id: string) => Promise<void>;
  recordStockMovement: (
    input: StockMovementInput,
  ) => Promise<StockMovementResult>;
  createRestockPlan: (input: CreateRestockPlanInput) => Promise<RestockPlan>;
  updateRestockPlan: (
    id: string,
    input: UpdateRestockPlanInput,
  ) => Promise<RestockPlan>;
  deleteRestockPlan: (id: string) => Promise<void>;
  receiveRestockPlan: (
    planId: string,
    options?: ReceiveRestockPlanOptions,
  ) => Promise<ReceiveRestockPlanResult>;
}

const LabStockContext = createContext<LabStockContextValue | null>(null);

export function LabStockProvider({ children }: { children: ReactNode }) {
  const mode: AppMode = isSupabaseConfigured ? 'supabase' : 'demo';
  const repo: LabStockRepository = isSupabaseConfigured
    ? supabaseRepository
    : demoRepository;

  const [operatorName, setOperatorNameState] = useState<string>(
    readPersistedOperatorName,
  );
  const [loading, setLoading] = useState(true);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [transactions, setTransactions] = useState<StockTransaction[]>([]);
  const [restockPlans, setRestockPlans] = useState<RestockPlan[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const toastTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );
  const loadSeqRef = useRef(0);

  const setOperatorName = useCallback((rawName: string) => {
    const cleaned = rawName.trim().slice(0, 60) || DEFAULT_OPERATOR_NAME;
    setOperatorNameState(cleaned);
    writePersistedOperatorName(cleaned);
  }, []);

  const dismissToast = useCallback((id: string) => {
    const timer = toastTimersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>): string => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const durationMs = toast.durationMs ?? 4000;
      setToasts((prev) => [...prev.slice(-4), { ...toast, id, durationMs }]);

      if (durationMs > 0) {
        const timer = setTimeout(() => {
          toastTimersRef.current.delete(id);
          setToasts((prev) => prev.filter((t) => t.id !== id));
        }, durationMs);
        toastTimersRef.current.set(id, timer);
      }
      return id;
    },
    [],
  );

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const loadAllFromRepo = useCallback(
    async (activeRepo: LabStockRepository) => {
      const seq = ++loadSeqRef.current;
      setLoading(true);
      setError(null);
      try {
        const [fetchedProducts, fetchedTransactions, fetchedPlans] =
          await Promise.all([
            activeRepo.getProducts(),
            activeRepo.getTransactions(400),
            activeRepo.getRestockPlans(),
          ]);

        if (seq !== loadSeqRef.current) return;
        setProducts(fetchedProducts);
        setTransactions(fetchedTransactions);
        setRestockPlans(fetchedPlans);
      } catch (err) {
        if (seq !== loadSeqRef.current) return;
        const message = getErrorMessage(err, 'Gagal memuat data laboratorium.');
        setError(message);
        addToast({
          type: 'error',
          title: 'Gagal Memuat Data',
          description: message,
        });
      } finally {
        if (seq === loadSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [addToast],
  );

  // Load workspace datasets immediately on startup (no login gate)
  useEffect(() => {
    void loadAllFromRepo(repo);
  }, [repo, loadAllFromRepo]);

  const refreshData = useCallback(async () => {
    await loadAllFromRepo(repo);
  }, [repo, loadAllFromRepo]);

  const resetDemoData = useCallback(async () => {
    if (mode !== 'demo') return;
    setMutating(true);
    try {
      await demoRepository.resetDemoData();
      await loadAllFromRepo(demoRepository);
      addToast({
        type: 'success',
        title: 'Data Awal Dipulihkan',
        description:
          'Inventaris, transaksi, dan rencana belanja dikembalikan ke data awal.',
      });
    } catch (err) {
      const msg = getErrorMessage(err, 'Gagal mereset data lokal.');
      addToast({ type: 'error', title: 'Reset Gagal', description: msg });
      throw err;
    } finally {
      setMutating(false);
    }
  }, [mode, loadAllFromRepo, addToast]);

  const createProduct = useCallback(
    async (input: ProductInput): Promise<Product> => {
      setMutating(true);
      try {
        const created = await repo.createProduct(input);
        setProducts((prev) =>
          [...prev, created].sort((a, b) => a.name.localeCompare(b.name, 'id')),
        );
        addToast({
          type: 'success',
          title: 'Barang Ditambahkan',
          description: `${created.name} berhasil masuk ke inventaris.`,
        });
        return created;
      } catch (err) {
        const msg = getErrorMessage(err, 'Gagal menambahkan barang.');
        addToast({ type: 'error', title: 'Gagal Menambah Barang', description: msg });
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [repo, addToast],
  );

  const updateProduct = useCallback(
    async (id: string, input: ProductUpdateInput): Promise<Product> => {
      setMutating(true);
      try {
        const updated = await repo.updateProduct(id, input);
        setProducts((prev) =>
          prev
            .map((p) => (p.id === id ? updated : p))
            .sort((a, b) => a.name.localeCompare(b.name, 'id')),
        );
        addToast({
          type: 'success',
          title: 'Barang Diperbarui',
          description: `Perubahan pada ${updated.name} telah disimpan.`,
        });
        return updated;
      } catch (err) {
        const msg = getErrorMessage(err, 'Gagal memperbarui barang.');
        addToast({ type: 'error', title: 'Gagal Memperbarui', description: msg });
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [repo, addToast],
  );

  const deleteProduct = useCallback(
    async (id: string): Promise<void> => {
      const targetName = products.find((p) => p.id === id)?.name ?? 'Barang';
      setMutating(true);
      try {
        await repo.deleteProduct(id);
        setProducts((prev) => prev.filter((p) => p.id !== id));
        setTransactions((prev) => prev.filter((t) => t.product_id !== id));
        setRestockPlans((prev) => prev.filter((r) => r.product_id !== id));
        addToast({
          type: 'success',
          title: 'Barang Dihapus',
          description: `${targetName} telah dihapus dari inventaris.`,
        });
      } catch (err) {
        const msg = getErrorMessage(err, 'Gagal menghapus barang.');
        addToast({ type: 'error', title: 'Gagal Menghapus', description: msg });
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [repo, products, addToast],
  );

  const recordStockMovement = useCallback(
    async (input: StockMovementInput): Promise<StockMovementResult> => {
      setMutating(true);
      try {
        const result = await repo.recordStockMovement(input);
        setProducts((prev) =>
          prev.map((p) => (p.id === result.product.id ? result.product : p)),
        );
        setTransactions((prev) => [result.transaction, ...prev]);

        const verb =
          input.transaction_type === 'IN'
            ? `Restock +${result.transaction.quantity} ${result.product.unit}`
            : input.transaction_type === 'OUT'
              ? `Pemakaian -${result.transaction.quantity} ${result.product.unit}`
              : `Penyesuaian stok menjadi ${result.product.current_stock} ${result.product.unit}`;

        addToast({
          type: 'success',
          title: 'Stok Diperbarui',
          description: `${result.product.name}: ${verb}.`,
        });
        return result;
      } catch (err) {
        const msg = getErrorMessage(err, 'Gagal memperbarui stok.');
        addToast({ type: 'error', title: 'Transaksi Gagal', description: msg });
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [repo, addToast],
  );

  const createRestockPlan = useCallback(
    async (input: CreateRestockPlanInput): Promise<RestockPlan> => {
      setMutating(true);
      try {
        const created = await repo.createRestockPlan(input);
        setRestockPlans((prev) => [created, ...prev]);
        const prodName =
          products.find((p) => p.id === created.product_id)?.name ?? 'Barang';
        addToast({
          type: 'success',
          title: 'Masuk Rencana Belanja',
          description: `${prodName} (${created.target_qty} unit) ditambahkan ke daftar belanja.`,
        });
        return created;
      } catch (err) {
        const msg = getErrorMessage(err, 'Gagal menambahkan rencana belanja.');
        addToast({ type: 'error', title: 'Gagal Menambah Rencana', description: msg });
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [repo, products, addToast],
  );

  const updateRestockPlan = useCallback(
    async (
      id: string,
      input: UpdateRestockPlanInput,
    ): Promise<RestockPlan> => {
      setMutating(true);
      try {
        const updated = await repo.updateRestockPlan(id, input);
        setRestockPlans((prev) => prev.map((r) => (r.id === id ? updated : r)));
        addToast({
          type: 'success',
          title: 'Rencana Belanja Diperbarui',
          description: `Status: ${updated.status} · Target: ${updated.target_qty}.`,
        });
        return updated;
      } catch (err) {
        const msg = getErrorMessage(err, 'Gagal memperbarui rencana belanja.');
        addToast({ type: 'error', title: 'Pembaruan Gagal', description: msg });
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [repo, addToast],
  );

  const deleteRestockPlan = useCallback(
    async (id: string): Promise<void> => {
      setMutating(true);
      try {
        await repo.deleteRestockPlan(id);
        setRestockPlans((prev) => prev.filter((r) => r.id !== id));
        addToast({
          type: 'info',
          title: 'Rencana Dihapus',
          description: 'Item dihapus dari daftar rencana belanja.',
        });
      } catch (err) {
        const msg = getErrorMessage(err, 'Gagal menghapus rencana belanja.');
        addToast({ type: 'error', title: 'Gagal Menghapus', description: msg });
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [repo, addToast],
  );

  const receiveRestockPlan = useCallback(
    async (
      planId: string,
      options?: ReceiveRestockPlanOptions,
    ): Promise<ReceiveRestockPlanResult> => {
      setMutating(true);
      try {
        const result = await repo.receiveRestockPlan(planId, options);
        setRestockPlans((prev) =>
          prev.map((r) => (r.id === result.plan.id ? result.plan : r)),
        );
        setProducts((prev) =>
          prev.map((p) => (p.id === result.product.id ? result.product : p)),
        );
        setTransactions((prev) => [result.transaction, ...prev]);

        addToast({
          type: 'success',
          title: 'Barang Diterima & Stok Bertambah',
          description: `${result.product.name} +${result.plan.target_qty} ${result.product.unit} tercatat sebagai transaksi masuk.`,
        });
        return result;
      } catch (err) {
        const msg = getErrorMessage(
          err,
          'Gagal memproses penerimaan barang belanja.',
        );
        addToast({ type: 'error', title: 'Penerimaan Gagal', description: msg });
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [repo, addToast],
  );

  // Derived view-model structures
  const productMap = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) {
      map.set(p.id, p);
    }
    return map;
  }, [products]);

  const restockPlansWithProduct = useMemo<RestockPlanWithProduct[]>(() => {
    return restockPlans.map((plan) => ({
      ...plan,
      product: productMap.get(plan.product_id) ?? null,
    }));
  }, [restockPlans, productMap]);

  const transactionsWithProduct = useMemo<StockTransactionWithProduct[]>(() => {
    return transactions.map((tx) => {
      const p = productMap.get(tx.product_id);
      return {
        ...tx,
        product: p
          ? {
              id: p.id,
              name: p.name,
              sku: p.sku,
              category: p.category,
              unit: p.unit,
              storage_temp: p.storage_temp,
            }
          : null,
      };
    });
  }, [transactions, productMap]);

  const activeRestockProductIds = useMemo(() => {
    const set = new Set<string>();
    for (const plan of restockPlans) {
      if (plan.status === 'PENDING' || plan.status === 'ORDERED') {
        set.add(plan.product_id);
      }
    }
    return set;
  }, [restockPlans]);

  const analytics = useMemo(
    () => computeAnalyticsSummary(products, transactions, restockPlans, 3),
    [products, transactions, restockPlans],
  );

  const value = useMemo<LabStockContextValue>(
    () => ({
      mode,
      isSupabaseConfigured,
      operatorName,
      setOperatorName,
      loading,
      mutating,
      error,
      products,
      transactions,
      transactionsWithProduct,
      restockPlans,
      restockPlansWithProduct,
      activeRestockProductIds,
      analytics,
      toasts,
      addToast,
      dismissToast,
      refreshData,
      resetDemoData,
      createProduct,
      updateProduct,
      deleteProduct,
      recordStockMovement,
      createRestockPlan,
      updateRestockPlan,
      deleteRestockPlan,
      receiveRestockPlan,
    }),
    [
      mode,
      operatorName,
      setOperatorName,
      loading,
      mutating,
      error,
      products,
      transactions,
      transactionsWithProduct,
      restockPlans,
      restockPlansWithProduct,
      activeRestockProductIds,
      analytics,
      toasts,
      addToast,
      dismissToast,
      refreshData,
      resetDemoData,
      createProduct,
      updateProduct,
      deleteProduct,
      recordStockMovement,
      createRestockPlan,
      updateRestockPlan,
      deleteRestockPlan,
      receiveRestockPlan,
    ],
  );

  return (
    <LabStockContext.Provider value={value}>
      {children}
    </LabStockContext.Provider>
  );
}

export function useLabStock(): LabStockContextValue {
  const ctx = useContext(LabStockContext);
  if (!ctx) {
    throw new Error('useLabStock harus digunakan di dalam LabStockProvider.');
  }
  return ctx;
}
