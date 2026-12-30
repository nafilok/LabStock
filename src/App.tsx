import { useCallback, useEffect, useState } from 'react';
import { AnalyticsPage } from './components/analytics/AnalyticsPage';
import { ToastContainer } from './components/common/ToastContainer';
import { DashboardPage } from './components/dashboard/DashboardPage';
import { InventoryPage } from './components/inventory/InventoryPage';
import { ProductFormModal } from './components/inventory/ProductFormModal';
import { AppShell, type NavTab } from './components/layout/AppShell';
import { AlertsRestockPage } from './components/restock/AlertsRestockPage';
import type { Product } from './types/labstock';

export type { NavTab };

type InventoryStatusFilter = 'ALL' | 'CRITICAL' | 'WARNING' | 'SAFE';

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [inventoryStatusFilter, setInventoryStatusFilter] =
    useState<InventoryStatusFilter>('ALL');
  const [highlightProductId, setHighlightProductId] = useState<string | null>(
    null,
  );

  // Global Add / Edit Product Modal State
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Auto-clear product row highlight after a few seconds
  useEffect(() => {
    if (!highlightProductId) return;
    const timer = window.setTimeout(() => {
      setHighlightProductId(null);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [highlightProductId]);

  const handleSelectTab = useCallback((tab: NavTab) => {
    setActiveTab(tab);
    setHighlightProductId(null);
    if (tab === 'inventory') {
      setInventoryStatusFilter('ALL');
    }
    window.scrollTo({ top: 0 });
  }, []);

  const handleDashboardNavigate = useCallback(
    (
      tab: NavTab,
      options?: { statusFilter?: InventoryStatusFilter },
    ) => {
      setActiveTab(tab);
      setHighlightProductId(null);
      if (tab === 'inventory') {
        setInventoryStatusFilter(options?.statusFilter ?? 'ALL');
      }
      window.scrollTo({ top: 0 });
    },
    [],
  );

  const handleNavigateToInventory = useCallback((productId?: string) => {
    setActiveTab('inventory');
    setInventoryStatusFilter('ALL');
    setHighlightProductId(productId ?? null);
    if (!productId) {
      window.scrollTo({ top: 0 });
    }
  }, []);

  const handleOpenAddProduct = useCallback(() => {
    setEditingProduct(null);
    setProductModalOpen(true);
  }, []);

  const handleEditProduct = useCallback((product: Product) => {
    setEditingProduct(product);
    setProductModalOpen(true);
  }, []);

  const handleCloseProductModal = useCallback(() => {
    setProductModalOpen(false);
    setEditingProduct(null);
  }, []);

  return (
    <>
      <AppShell
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenAddProduct={handleOpenAddProduct}
      >
        {activeTab === 'dashboard' && (
          <DashboardPage
            onNavigate={handleDashboardNavigate}
            onOpenAddProduct={handleOpenAddProduct}
          />
        )}

        {activeTab === 'inventory' && (
          <InventoryPage
            initialStatusFilter={inventoryStatusFilter}
            highlightProductId={highlightProductId}
            onOpenAddProduct={handleOpenAddProduct}
            onEditProduct={handleEditProduct}
          />
        )}

        {activeTab === 'restock' && (
          <AlertsRestockPage
            onNavigateToInventory={handleNavigateToInventory}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsPage
            onNavigateToInventory={() => handleNavigateToInventory()}
          />
        )}
      </AppShell>

      {/* Global Add / Edit Product Modal */}
      <ProductFormModal
        open={productModalOpen}
        product={editingProduct}
        onClose={handleCloseProductModal}
      />

      {/* Global Clinical Toast Notifications */}
      <ToastContainer />
    </>
  );
}

export default App;
