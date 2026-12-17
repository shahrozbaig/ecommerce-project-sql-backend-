import React from 'react';
import {
  LayoutDashboard,
  Package,
  Users,
  ShoppingCart,
  TrendingUp,
  AlertTriangle,
  Database,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import { SWAGGER_DOCS_URL } from '../services/api';

const NAV_ITEMS = [
  { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
  { id: 'products', label: 'Products Management', icon: Package },
  { id: 'customers', label: 'Customers Management', icon: Users },
  { id: 'orders', label: 'Orders Management', icon: ShoppingCart },
  { id: 'sales', label: 'Sales Reports', icon: TrendingUp },
  { id: 'low-stock', label: 'Low-Stock Inventory', icon: AlertTriangle, badgeKey: 'lowStockCount' },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  lowStockCount,
  health,
  onRefreshAll,
  refreshing,
  mobileOpen,
  onCloseMobile,
}) {
  const badges = { lowStockCount };

  return (
    <>
      {mobileOpen && <div className="sidebar-overlay" onClick={onCloseMobile} />}
      <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-logo">
            <Database size={20} />
          </div>
          <div>
            <div className="brand-title">Oracle Commerce</div>
            <div className="brand-subtitle">26ai Admin Console</div>
          </div>
        </div>

        <div className="sidebar-section-label">Management Suite</div>
        <nav className="sidebar-nav">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const badgeVal = item.badgeKey ? badges[item.badgeKey] : 0;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${isActive ? 'nav-item-active' : ''}`}
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {badgeVal > 0 && <span className="nav-badge">{badgeVal}</span>}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="db-status-card">
            <div className="db-status-row">
              <span className={`status-dot ${health?.database === 'connected' ? 'dot-online' : 'dot-offline'}`} />
              <span className="db-status-title">
                {health?.database === 'connected' ? 'Oracle 26ai Connected' : 'Checking Oracle DB...'}
              </span>
            </div>
            <div className="db-status-meta">
              Service: <code>FREEPDB1</code> {health?.oracle_version ? `• v${health.oracle_version}` : ''}
            </div>
          </div>

          <div className="sidebar-actions">
            <button
              type="button"
              className="sidebar-action-btn"
              onClick={onRefreshAll}
              disabled={refreshing}
            >
              <RefreshCw size={15} className={refreshing ? 'spin' : ''} />
              <span>{refreshing ? 'Syncing...' : 'Sync Live Data'}</span>
            </button>
            <a
              href={SWAGGER_DOCS_URL}
              target="_blank"
              rel="noreferrer"
              className="sidebar-action-btn sidebar-link-btn"
            >
              <ExternalLink size={15} />
              <span>Swagger API Docs</span>
            </a>
          </div>
        </div>
      </aside>
    </>
  );
}
