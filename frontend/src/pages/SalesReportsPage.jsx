import React from 'react';
import { DollarSign, ShoppingBag, Layers, Award } from 'lucide-react';
import { formatCurrency } from '../services/api';

export function SalesReportsPage({ salesReport }) {
  const totalSales = salesReport?.total_sales || 0;
  const totalOrders = salesReport?.total_orders || 0;
  const totalItems = salesReport?.total_items_sold || 0;
  const avgOrder = salesReport?.average_order_value || 0;
  const byCategory = salesReport?.sales_by_category || [];
  const topProducts = salesReport?.top_products || [];

  return (
    <div className="page-stack">
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-icon kpi-emerald">
            <DollarSign size={20} />
          </div>
          <div>
            <div className="kpi-label">Gross Revenue</div>
            <div className="kpi-value">{formatCurrency(totalSales)}</div>
            <div className="kpi-meta">Computed via SUM(ORDERS.TOTAL_PRICE)</div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon kpi-indigo">
            <ShoppingBag size={20} />
          </div>
          <div>
            <div className="kpi-label">Total Orders</div>
            <div className="kpi-value">{totalOrders}</div>
            <div className="kpi-meta">Committed Oracle transactions</div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon kpi-sky">
            <Layers size={20} />
          </div>
          <div>
            <div className="kpi-label">Units Sold</div>
            <div className="kpi-value">{totalItems}</div>
            <div className="kpi-meta">Total item volume fulfilled</div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-icon kpi-violet">
            <Award size={20} />
          </div>
          <div>
            <div className="kpi-label">Average Order Value</div>
            <div className="kpi-value">{formatCurrency(avgOrder)}</div>
            <div className="kpi-meta">Revenue per order</div>
          </div>
        </div>
      </div>

      <div className="two-col-grid">
        <section className="panel-card">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Sales by Product Category</h3>
              <p className="panel-subtitle">Aggregated from GET /reports/total-sales</p>
            </div>
          </div>

          {byCategory.length === 0 ? (
            <div className="empty-state">
              <p>No categories available.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Orders</th>
                    <th>Units Sold</th>
                    <th className="text-right">Revenue</th>
                    <th className="text-right">Share</th>
                  </tr>
                </thead>
                <tbody>
                  {byCategory.map((cat) => {
                    const share =
                      totalSales > 0 ? ((cat.revenue / totalSales) * 100).toFixed(1) : '0.0';
                    return (
                      <tr key={cat.category}>
                        <td>
                          <span className="category-chip">{cat.category}</span>
                        </td>
                        <td>{cat.orders_count}</td>
                        <td>{cat.units_sold}</td>
                        <td className="text-right font-semibold">{formatCurrency(cat.revenue)}</td>
                        <td className="text-right mono-cell">{share}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="panel-card">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Top Revenue Products</h3>
              <p className="panel-subtitle">Ranked by total Oracle order revenue</p>
            </div>
          </div>

          {topProducts.length === 0 ? (
            <div className="empty-state">
              <p>Place orders to populate top-selling product rankings.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Product</th>
                    <th>Units</th>
                    <th className="text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {topProducts.map((item, idx) => (
                    <tr key={item.product_id}>
                      <td className="mono-cell">#{idx + 1}</td>
                      <td>
                        <div className="cell-primary">{item.product_name}</div>
                        <div className="cell-secondary">{item.category}</div>
                      </td>
                      <td>{item.units_sold}</td>
                      <td className="text-right font-semibold">{formatCurrency(item.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
