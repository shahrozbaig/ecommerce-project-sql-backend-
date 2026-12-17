import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, PackagePlus } from 'lucide-react';
import { api, formatCurrency } from '../services/api';
import { Modal } from '../components/Modal';

export function LowStockPage({ lowStockReport, threshold, onThresholdChange, onRefresh, notify }) {
  const [restockProduct, setRestockProduct] = useState(null);
  const [newStock, setNewStock] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const items = lowStockReport?.products || [];

  const openRestock = (product) => {
    setRestockProduct(product);
    setNewStock(String(Math.max(product.stock + 10, 15)));
  };

  const handleRestock = async (e) => {
    e.preventDefault();
    if (!restockProduct) return;
    const stockVal = Number(newStock);
    if (!Number.isInteger(stockVal) || stockVal < 0) {
      notify('Stock level must be a non-negative integer.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await api.updateProduct(restockProduct.id, { stock: stockVal });
      notify(`Restocked "${restockProduct.name}" to ${stockVal} units.`);
      setRestockProduct(null);
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-stack">
      <section className="panel-card">
        <div className="toolbar-row">
          <div>
            <h3 className="panel-title">Low-Stock Inventory Monitor</h3>
            <p className="panel-subtitle">
              Live results from <code>GET /reports/low-stock?threshold={threshold}</code> (products
              with stock strictly below {threshold})
            </p>
          </div>

          <div className="filter-pills">
            {[5, 10, 15].map((t) => (
              <button
                key={t}
                type="button"
                className={`pill-btn ${threshold === t ? 'pill-btn-active' : ''}`}
                onClick={() => onThresholdChange(t)}
              >
                Below {t} units {t === 5 ? '(Default)' : ''}
              </button>
            ))}
          </div>
        </div>

        {items.length === 0 ? (
          <div className="empty-state">
            <CheckCircle2 size={34} className="text-emerald" />
            <p>All products currently have {threshold} or more units in stock.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Product</th>
                  <th>Category</th>
                  <th className="text-right">Unit Price</th>
                  <th>Remaining Stock</th>
                  <th>Severity</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((product) => (
                  <tr key={product.id}>
                    <td className="mono-cell">#{product.id}</td>
                    <td className="font-semibold">{product.name}</td>
                    <td>
                      <span className="category-chip">{product.category}</span>
                    </td>
                    <td className="text-right">{formatCurrency(product.price)}</td>
                    <td className="font-semibold">{product.stock} units</td>
                    <td>
                      <span
                        className={`badge ${product.stock === 0 ? 'badge-danger' : 'badge-warning'}`}
                      >
                        <AlertTriangle size={12} />
                        <span>{product.stock === 0 ? 'Depleted (0)' : `Low (< ${threshold})`}</span>
                      </span>
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openRestock(product)}
                      >
                        <PackagePlus size={14} />
                        <span>Restock</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        open={Boolean(restockProduct)}
        title={restockProduct ? `Restock ${restockProduct.name}` : 'Restock Product'}
        subtitle="Updates stock directly in Oracle PRODUCTS via PUT /products/{id}"
        onClose={() => !submitting && setRestockProduct(null)}
      >
        {restockProduct && (
          <form onSubmit={handleRestock} className="form-stack">
            <p className="confirm-text">
              Current stock for <strong>{restockProduct.name}</strong> is{' '}
              <strong>{restockProduct.stock} units</strong>. Set the updated total inventory count:
            </p>
            <div className="field-group">
              <label className="field-label" htmlFor="restock-input">New Stock Quantity</label>
              <input
                id="restock-input"
                type="number"
                min="0"
                step="1"
                className="input"
                required
                value={newStock}
                onChange={(e) => setNewStock(e.target.value)}
              />
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={submitting}
                onClick={() => setRestockProduct(null)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Updating...' : 'Update Inventory'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
