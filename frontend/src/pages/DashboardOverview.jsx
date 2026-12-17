import React from 'react';
import {
  DollarSign,
  ShoppingBag,
  Package,
  Users,
  AlertTriangle,
  ArrowRight,
  PlusCircle,
} from 'lucide-react';
import { formatCurrency } from '../services/api';

export function DashboardOverview({
  products,
  customers,
  orders,
  salesReport,
  lowStockReport,
  onNavigate,
}) {
  const totalInventoryUnits = products.reduce((sum, p) => sum + Number(p.stock || 0), 0);
  const totalInventoryValue = products.reduce(
    (sum, p) => sum + Number(p.price || 0) * Number(p.stock || 0),
    0
  );
  const categories = salesReport?.sales_by_category || [];
  const maxCategoryRevenue = Math.max(...categories.map((c) => c.revenue || 0), 1);

  return (
    <div className="page-stack">
      <div className="hero-banner">
        <div>
          <span className="eyebrow-pill">Live Oracle AI Database 26ai Telemetry</span>
          <h2 className="hero-title">Storefront Operations & Inventory Command</h2>
          <p className="hero-subtitle">
            Real-time product catalog, customer directory, ACID order transactions, and inventory
            health powered directly by Oracle FREEPDB1.
          </p>
        </div>
        <div className="hero-actions">
          <button type="button" className="btn btn-primary" onClick={() => onNavigate('orders')}>
            <PlusCircle size={16} />
            <span>Place New Order</span>
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => onNavigate('products')}>
            <Package size={16} />
            <span>Manage Catalog</span>
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-icon kpi-emerald">
            <DollarSign size={20} />
          </div>
          <div>
            <div className="kpi-label">Total Sales Revenue</div>
            <div className="kpi-value">{formatCurrency(salesReport?.total_sales || 0)}</div>
            <div className="kpi-meta">
              Avg. order {formatCurrency(salesReport?.average_order_value || 0)}
            </div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon kpi-indigo">
            <ShoppingBag size={20} />
          </div>
          <div>
            <div className="kpi-label">Completed Orders</div>
            <div className="kpi-value">{salesReport?.total_orders ?? orders.length}</div>
            <div className="kpi-meta">{salesReport?.total_items_sold ?? 0} total units sold</div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon kpi-sky">
            <Package size={20} />
          </div>
          <div>
            <div className="kpi-label">Catalog Products</div>
            <div className="kpi-value">{products.length}</div>
            <div className="kpi-meta">
              {totalInventoryUnits} units ({formatCurrency(totalInventoryValue)} stock value)
            </div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon kpi-violet">
            <Users size={20} />
          </div>
          <div>
            <div className="kpi-label">Registered Customers</div>
            <div className="kpi-value">{customers.length}</div>
            <div className="kpi-meta">Unique verified accounts</div>
          </div>
        </div>
      </div>

      <div className="two-col-grid">
        <section className="panel-card">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Recent Customer Orders</h3>
              <p className="panel-subtitle">Latest committed transactions from ORDERS</p>
            </div>
            <button type="button" className="btn-link" onClick={() => onNavigate('orders')}>
              <span>View all</span>
              <ArrowRight size={14} />
            </button>
          </div>

          {orders.length === 0 ? (
            <div className="empty-state">
              <p>No orders have been placed yet.</p>
              <button type="button" className="btn btn-primary" onClick={() => onNavigate('orders')}>
                Create First Order
              </button>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Product</th>
                    <th>Qty</th>
                    <th className="text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.slice(0, 5).map((order) => (
                    <tr key={order.id}>
                      <td className="mono-cell">#{order.id}</td>
                      <td>
                        <div className="cell-primary">{order.customer_name || `Customer #${order.customer_id}`}</div>
                        <div className="cell-secondary">{order.customer_email || ''}</div>
                      </td>
                      <td>{order.product_name || `Product #${order.product_id}`}</td>
                      <td>{order.quantity}</td>
                      <td className="text-right font-semibold">{formatCurrency(order.total_price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="panel-card">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Low-Stock Watchlist</h3>
              <p className="panel-subtitle">
                Products strictly below {lowStockReport?.threshold ?? 5} units
              </p>
            </div>
            <button type="button" className="btn-link" onClick={() => onNavigate('low-stock')}>
              <span>Restock</span>
              <ArrowRight size={14} />
            </button>
          </div>

          {!lowStockReport?.products?.length ? (
            <div className="empty-state">
              <p>All catalog items have healthy stock levels (5+ units).</p>
            </div>
          ) : (
            <div className="alert-list">
              {lowStockReport.products.map((item) => (
                <div key={item.id} className="alert-row">
                  <div className="alert-row-left">
                    <div className={`alert-icon ${item.stock === 0 ? 'alert-critical' : 'alert-warn'}`}>
                      <AlertTriangle size={16} />
                    </div>
                    <div>
                      <div className="cell-primary">{item.name}</div>
                      <div className="cell-secondary">
                        {item.category} • {formatCurrency(item.price)}
                      </div>
                    </div>
                  </div>
                  <span className={`badge ${item.stock === 0 ? 'badge-danger' : 'badge-warning'}`}>
                    {item.stock === 0 ? 'Out of Stock' : `${item.stock} left`}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="divider" />

          <div>
            <h4 className="subpanel-title">Revenue by Category</h4>
            <div className="bar-list">
              {categories.map((cat) => {
                const pct = Math.round(((cat.revenue || 0) / maxCategoryRevenue) * 100);
                return (
                  <div key={cat.category} className="bar-row">
                    <div className="bar-row-top">
                      <span className="font-medium">{cat.category}</span>
                      <span className="cell-secondary">
                        {cat.units_sold} sold • <strong>{formatCurrency(cat.revenue)}</strong>
                      </span>
                    </div>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${Math.max(pct, cat.revenue > 0 ? 6 : 0)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
