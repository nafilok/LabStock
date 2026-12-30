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
import type { LabStockRepository, SignUpResult } from '../services/repository';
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
  UserProfile,
} from '../types/labstock';
import { computeAnalyticsSummary } from '../utils/analytics';

const MODE_STORAGE_KEY = 'labstock_app_mode_v1';

function readPersistedMode(): AppMode {
  try {
    const saved = window.localStorage.getItem(MODE_STORAGE_KEY);
    if (saved === 'demo') return 'demo';
    if (saved === 'supabase' && isSupabaseConfigured) return 'supabase';
  } catch {
    // ignore storage errors
  }
  return isSupabaseConfigured ? 'supabase' : 'demo';
}

function writePersistedMode(mode: AppMode): void {
  try {
    window.localStorage.setItem(MODE_STORAGE_KEY, mode);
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

function areUsersEqual(
  a: UserProfile | null,
  b: UserProfile | null,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.id === b.id &&
    a.email === b.email &&
    a.displayName === b.displayName &&
    a.roleLabel === b.roleLabel &&
    a.isDemo === b.isDemo
  );
}

export interface LabStockContextValue {
  mode: AppMode;
  isSupabaseConfigured: boolean;
  user: UserProfile | null;
  authReady: boolean;
  isAuthenticated: boolean;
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

  // Auth & Mode controls
  signIn: (email: string, password: string) => Promise<UserProfile>;
  signUp: (
    email: string,
    password: string,
    displayName?: string,
  ) => Promise<SignUpResult>;
  signOut: () => Promise<void>;
  enterDemoMode: () => Promise<void>;
  switchToSupabaseAuth: () => Promise<void>;
  resetDemoData: () => Promise<void>;

  // Data operations
  refreshData: () => Promise<void>;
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
  const [mode, setMode] = useState<AppMode>(readPersistedMode);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(false);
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
  const sessionSeqRef = useRef(0);

  const repo: LabStockRepository =
    mode === 'supabase' && isSupabaseConfigured
      ? supabaseRepository
      : demoRepository;

  const setUserStable = useCallback((nextUser: UserProfile | null) => {
    setUser((prev) => (areUsersEqual(prev, nextUser) ? prev : nextUser));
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

  // Restore initial auth session & subscribe to auth state changes for active repo
  useEffect(() => {
    let active = true;
    const seq = ++sessionSeqRef.current;

    repo
      .getSession()
      .then((sessionUser) => {
        if (!active || seq !== sessionSeqRef.current) return;
        setUserStable(sessionUser);
        setAuthReady(true);
      })
      .catch(() => {
        if (!active || seq !== sessionSeqRef.current) return;
        setUserStable(null);
        setAuthReady(true);
      });

    const unsubscribe = repo.onAuthStateChange((nextUser) => {
      if (!active) return;
      setUserStable(nextUser);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [repo, setUserStable]);

  const userId = user?.id ?? null;

  // Load workspace datasets whenever authenticated userId or active repo changes
  useEffect(() => {
    if (!authReady) return;
    if (!userId) {
      loadSeqRef.current += 1;
      setProducts([]);
      setTransactions([]);
      setRestockPlans([]);
      setError(null);
      return;
    }
    void loadAllFromRepo(repo);
  }, [authReady, userId, repo, loadAllFromRepo]);

  const refreshData = useCallback(async () => {
    if (!userId) return;
    await loadAllFromRepo(repo);
  }, [userId, repo, loadAllFromRepo]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<UserProfile> => {
      if (!isSupabaseConfigured) {
        const msg =
          'Supabase belum dikonfigurasi pada file .env. Silakan gunakan Mode Demo Interaktif.';
        addToast({ type: 'warning', title: 'Supabase Belum Dikonfigurasi', description: msg });
        throw new Error(msg);
      }
      setMutating(true);
      try {
        // Await Supabase auth first so repo switch never races an in-flight login
        const profile = await supabaseRepository.signIn(email, password);
        sessionSeqRef.current += 1;
        writePersistedMode('supabase');
        setMode('supabase');
        setUserStable(profile);
        setAuthReady(true);
        addToast({
          type: 'success',
          title: 'Berhasil Masuk',
          description: `Selamat datang kembali, ${profile.displayName}.`,
        });
        return profile;
      } catch (err) {
        const msg = getErrorMessage(err, 'Gagal masuk ke akun.');
        addToast({ type: 'error', title: 'Login Gagal', description: msg });
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [addToast, setUserStable],
  );

  const signUp = useCallback(
    async (
      email: string,
      password: string,
      displayName?: string,
    ): Promise<SignUpResult> => {
      if (!isSupabaseConfigured) {
        const msg =
          'Supabase belum dikonfigurasi pada file .env. Silakan gunakan Mode Demo Interaktif.';
        addToast({ type: 'warning', title: 'Supabase Belum Dikonfigurasi', description: msg });
        throw new Error(msg);
      }
      setMutating(true);
      try {
        // Await Supabase signUp first before updating mode/user state
        const result = await supabaseRepository.signUp(
          email,
          password,
          displayName,
        );
        if (result.user) {
          sessionSeqRef.current += 1;
          writePersistedMode('supabase');
          setMode('supabase');
          setUserStable(result.user);
          setAuthReady(true);
          addToast({
            type: 'success',
            title: 'Akun Berhasil Dibuat',
            description: `Selamat datang di LabStock, ${result.user.displayName}.`,
          });
        } else if (result.requiresEmailConfirmation) {
          addToast({
            type: 'info',
            title: 'Konfirmasi Email Diperlukan',
            description:
              'Tautan verifikasi telah dikirim ke email Anda. Silakan verifikasi lalu masuk.',
            durationMs: 6000,
          });
        }
        return result;
      } catch (err) {
        const msg = getErrorMessage(err, 'Gagal mendaftarkan akun.');
        addToast({ type: 'error', title: 'Registrasi Gagal', description: msg });
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [addToast, setUserStable],
  );

  const signOut = useCallback(async () => {
    setMutating(true);
    try {
      await repo.signOut();
      sessionSeqRef.current += 1;
      loadSeqRef.current += 1;
      setUserStable(null);
      setProducts([]);
      setTransactions([]);
      setRestockPlans([]);
      addToast({
        type: 'info',
        title: 'Berhasil Keluar',
        description: 'Sesi Anda telah diakhiri dengan aman.',
      });
    } catch (err) {
      const msg = getErrorMessage(err, 'Gagal keluar dari sesi.');
      addToast({ type: 'error', title: 'Gagal Keluar', description: msg });
      throw err;
    } finally {
      setMutating(false);
    }
  }, [repo, addToast, setUserStable]);

  const enterDemoMode = useCallback(async () => {
    setMutating(true);
    try {
      // Await demo signIn first so localStorage session is active before mode flips
      const demoProfile = await demoRepository.signIn(
        'analis@labstock.demo',
        'demo',
      );
      sessionSeqRef.current += 1;
      writePersistedMode('demo');
      setMode('demo');
      setUserStable(demoProfile);
      setAuthReady(true);
      addToast({
        type: 'success',
        title: 'Mode Demo Interaktif Aktif',
        description:
          'Seluruh perubahan disimpan secara lokal di browser Anda.',
      });
    } finally {
      setMutating(false);
    }
  }, [addToast, setUserStable]);

  const switchToSupabaseAuth = useCallback(async () => {
    setMutating(true);
    try {
      await demoRepository.signOut();
      sessionSeqRef.current += 1;
      loadSeqRef.current += 1;
      setUserStable(null);
      setProducts([]);
      setTransactions([]);
      setRestockPlans([]);
      if (isSupabaseConfigured) {
        writePersistedMode('supabase');
        setMode('supabase');
      }
    } finally {
      setMutating(false);
    }
  }, [setUserStable]);

  const resetDemoData = useCallback(async () => {
    if (mode !== 'demo') return;
    setMutating(true);
    try {
      await demoRepository.resetDemoData();
      await loadAllFromRepo(demoRepository);
      addToast({
        type: 'success',
        title: 'Data Demo Direset',
        description: 'Inventaris, transaksi, dan rencana belanja dikembalikan ke data awal.',
      });
    } catch (err) {
      const msg = getErrorMessage(err, 'Gagal mereset data demo.');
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
      user,
      authReady,
      isAuthenticated: Boolean(user),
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
      signIn,
      signUp,
      signOut,
      enterDemoMode,
      switchToSupabaseAuth,
      resetDemoData,
      refreshData,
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
      user,
      authReady,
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
      signIn,
      signUp,
      signOut,
      enterDemoMode,
      switchToSupabaseAuth,
      resetDemoData,
      refreshData,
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
