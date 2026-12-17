import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Menu, RefreshCw, AlertCircle } from 'lucide-react';
import { api } from './services/api';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/ToastContainer';
import { DashboardOverview } from './pages/DashboardOverview';
import { ProductsPage } from './pages/ProductsPage';
import { CustomersPage } from './pages/CustomersPage';
import { OrdersPage } from './pages/OrdersPage';
import { SalesReportsPage } from './pages/SalesReportsPage';
import { LowStockPage } from './pages/LowStockPage';

const PAGE_META = {
  overview: {
    title: 'Dashboard Overview',
    subtitle: 'Executive snapshot of catalog, customer activity, sales, and inventory alerts.',
  },
  products: {
    title: 'Products Management',
    subtitle: 'Add, inspect, update, and remove catalog products in Oracle Database.',
  },
  customers: {
    title: 'Customers Management',
    subtitle: 'Manage registered customers and inspect order history.',
  },
  orders: {
    title: 'Orders Management',
    subtitle: 'Place ACID-protected orders with automatic stock deduction.',
  },
  sales: {
    title: 'Sales Reports',
    subtitle: 'Real-time revenue aggregations and top-selling product performance.',
  },
  'low-stock': {
    title: 'Low-Stock Inventory',
    subtitle: 'Monitor and replenish items falling below threshold levels.',
  },
};

export default function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [health, setHealth] = useState(null);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [salesReport, setSalesReport] = useState(null);
  const [lowStockReport, setLowStockReport] = useState(null);
  const [lowStockThreshold, setLowStockThreshold] = useState(5);

  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fatalError, setFatalError] = useState(null);
  const [toasts, setToasts] = useState([]);
  const toastCounter = useRef(1);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (message, type = 'success') => {
      const id = toastCounter.current++;
      setToasts((prev) => [...prev, { id, message, type }]);
      window.setTimeout(() => dismissToast(id), 4500);
    },
    [dismissToast]
  );

  const loadAllData = useCallback(
    async ({ silent = false, thresholdOverride } = {}) => {
      const effectiveThreshold = thresholdOverride ?? lowStockThreshold;
      if (silent) {
        setRefreshing(true);
      } else {
        setInitialLoading(true);
      }
      setFatalError(null);

      try {
        const [healthRes, productsRes, customersRes, ordersRes, salesRes, lowStockRes] =
          await Promise.all([
            api.getHealth(),
            api.getProducts(),
            api.getCustomers(),
            api.getOrders(),
            api.getTotalSalesReport(),
            api.getLowStockReport(effectiveThreshold),
          ]);

        setHealth(healthRes);
        setProducts(productsRes);
        setCustomers(customersRes);
        setOrders(ordersRes);
        setSalesReport(salesRes);
        setLowStockReport(lowStockRes);
      } catch (err) {
        setFatalError(err.message);
        notify(err.message, 'error');
      } finally {
        setInitialLoading(false);
        setRefreshing(false);
      }
    },
    [lowStockThreshold, notify]
  );

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const handleThresholdChange = async (nextThreshold) => {
    setLowStockThreshold(nextThreshold);
    try {
      const updated = await api.getLowStockReport(nextThreshold);
      setLowStockReport(updated);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const meta = PAGE_META[activeTab] || PAGE_META.overview;

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        lowStockCount={lowStockReport?.count || 0}
        health={health}
        onRefreshAll={() => loadAllData({ silent: true })}
        refreshing={refreshing}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <div>
              <h1 className="page-title">{meta.title}</h1>
              <p className="page-subtitle">{meta.subtitle}</p>
            </div>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={refreshing || initialLoading}
              onClick={() => loadAllData({ silent: true })}
            >
              <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
              <span>Refresh</span>
            </button>
          </div>
        </header>

        <main className="content-container">
          {initialLoading ? (
            <div className="loading-card">
              <div className="spinner-lg" />
              <h3>Connecting to FastAPI & Oracle AI Database 26ai...</h3>
              <p>Fetching live products, customers, orders, and inventory telemetry.</p>
            </div>
          ) : fatalError && products.length === 0 ? (
            <div className="error-banner-card">
              <AlertCircle size={28} />
              <div>
                <h3>Backend Connection Error</h3>
                <p>{fatalError}</p>
                <button type="button" className="btn btn-primary" onClick={() => loadAllData()}>
                  Retry Connection
                </button>
              </div>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <DashboardOverview
                  products={products}
                  customers={customers}
                  orders={orders}
                  salesReport={salesReport}
                  lowStockReport={lowStockReport}
                  onNavigate={setActiveTab}
                />
              )}
              {activeTab === 'products' && (
                <ProductsPage
                  products={products}
                  onRefresh={() => loadAllData({ silent: true })}
                  notify={notify}
                />
              )}
              {activeTab === 'customers' && (
                <CustomersPage
                  customers={customers}
                  orders={orders}
                  onRefresh={() => loadAllData({ silent: true })}
                  notify={notify}
                />
              )}
              {activeTab === 'orders' && (
                <OrdersPage
                  customers={customers}
                  products={products}
                  orders={orders}
                  onRefresh={() => loadAllData({ silent: true })}
                  notify={notify}
                />
              )}
              {activeTab === 'sales' && <SalesReportsPage salesReport={salesReport} />}
              {activeTab === 'low-stock' && (
                <LowStockPage
                  lowStockReport={lowStockReport}
                  threshold={lowStockThreshold}
                  onThresholdChange={handleThresholdChange}
                  onRefresh={() => loadAllData({ silent: true })}
                  notify={notify}
                />
              )}
            </>
          )}
        </main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
