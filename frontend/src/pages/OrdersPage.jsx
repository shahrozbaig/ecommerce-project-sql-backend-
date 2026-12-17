import React, { useMemo, useState } from 'react';
import { ShoppingCart, ShieldCheck, Eye, AlertCircle } from 'lucide-react';
import { api, formatCurrency } from '../services/api';
import { Modal } from '../components/Modal';

export function OrdersPage({ customers, products, orders, onRefresh, notify }) {
  const [customerId, setCustomerId] = useState('');
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [submitting, setSubmitting] = useState(false);
  const [inspectedOrder, setInspectedOrder] = useState(null);

  const selectedProduct = useMemo(
    () => products.find((p) => String(p.id) === String(productId)) || null,
    [products, productId]
  );

  const qtyNumber = Number(quantity) || 0;
  const estimatedTotal = selectedProduct ? selectedProduct.price * Math.max(qtyNumber, 0) : 0;
  const exceedsStock = selectedProduct && qtyNumber > selectedProduct.stock;

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (!customerId || !productId) {
      notify('Please select both a customer and a product.', 'error');
      return;
    }
    const parsedQty = Number(quantity);
    if (!Number.isInteger(parsedQty) || parsedQty <= 0) {
      notify('Quantity must be a positive whole number.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const created = await api.placeOrder({
        customer_id: Number(customerId),
        product_id: Number(productId),
        quantity: parsedQty,
      });
      notify(
        `Order #${created.id} placed! Total ${formatCurrency(created.total_price)} — inventory updated.`
      );
      setQuantity('1');
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleInspectOrder = async (orderId) => {
    try {
      const fresh = await api.getOrderById(orderId);
      setInspectedOrder(fresh);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="page-stack">
      <div className="orders-layout">
        <section className="panel-card order-form-card">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Place New Order</h3>
              <p className="panel-subtitle">
                Executes an ACID transaction with <code>SELECT ... FOR UPDATE</code> row locking
              </p>
            </div>
          </div>

          <form onSubmit={handlePlaceOrder} className="form-stack">
            <div className="field-group">
              <label className="field-label" htmlFor="order-customer">Customer</label>
              <select
                id="order-customer"
                className="input"
                required
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
              >
                <option value="">Select a customer...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    #{c.id} — {c.name} ({c.email})
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="order-product">Product</label>
              <select
                id="order-product"
                className="input"
                required
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
              >
                <option value="">Select a product...</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    #{p.id} — {p.name} ({formatCurrency(p.price)} • {p.stock} in stock)
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="order-qty">Order Quantity</label>
              <input
                id="order-qty"
                type="number"
                min="1"
                step="1"
                className="input"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>

            {selectedProduct && (
              <div className={`order-summary-box ${exceedsStock ? 'order-summary-warn' : ''}`}>
                <div className="summary-line">
                  <span>Unit Price</span>
                  <strong>{formatCurrency(selectedProduct.price)}</strong>
                </div>
                <div className="summary-line">
                  <span>Available Stock</span>
                  <strong>{selectedProduct.stock} units</strong>
                </div>
                <div className="summary-line summary-total">
                  <span>Calculated Total</span>
                  <strong>{formatCurrency(estimatedTotal)}</strong>
                </div>
                {exceedsStock && (
                  <div className="stock-warning-banner">
                    <AlertCircle size={15} />
                    <span>
                      Requested quantity ({qtyNumber}) exceeds available stock ({selectedProduct.stock}).
                    </span>
                  </div>
                )}
              </div>
            )}

            <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
              <ShoppingCart size={16} />
              <span>{submitting ? 'Processing Transaction...' : 'Confirm & Place Order'}</span>
            </button>

            <div className="transaction-note">
              <ShieldCheck size={15} />
              <span>
                Locks product row in Oracle, verifies stock, deducts inventory, and commits atomically.
              </span>
            </div>
          </form>
        </section>

        <section className="panel-card">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Committed Orders Ledger</h3>
              <p className="panel-subtitle">{orders.length} total orders recorded in Oracle ORDERS</p>
            </div>
          </div>

          {orders.length === 0 ? (
            <div className="empty-state">
              <ShoppingCart size={32} />
              <p>No orders placed yet. Use the form on the left to submit an order.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order ID</th>
                    <th>Customer</th>
                    <th>Product</th>
                    <th>Qty</th>
                    <th className="text-right">Total Price</th>
                    <th className="text-right">Receipt</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id}>
                      <td className="mono-cell">#{order.id}</td>
                      <td>
                        <div className="cell-primary">
                          {order.customer_name || `Customer #${order.customer_id}`}
                        </div>
                        <div className="cell-secondary">{order.customer_email || ''}</div>
                      </td>
                      <td>
                        <div className="cell-primary">
                          {order.product_name || `Product #${order.product_id}`}
                        </div>
                        {order.product_category && (
                          <div className="cell-secondary">{order.product_category}</div>
                        )}
                      </td>
                      <td>{order.quantity}</td>
                      <td className="text-right font-semibold">
                        {formatCurrency(order.total_price)}
                      </td>
                      <td className="text-right">
                        <button
                          type="button"
                          className="icon-btn"
                          title="Inspect order receipt"
                          onClick={() => handleInspectOrder(order.id)}
                        >
                          <Eye size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <Modal
        open={Boolean(inspectedOrder)}
        title={inspectedOrder ? `Order Receipt #${inspectedOrder.id}` : 'Order Details'}
        subtitle="Fetched live from GET /orders/{id}"
        onClose={() => setInspectedOrder(null)}
      >
        {inspectedOrder && (
          <div className="detail-grid">
            <div className="detail-item">
              <span className="detail-label">Order ID</span>
              <span className="detail-value mono-cell">#{inspectedOrder.id}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Customer</span>
              <span className="detail-value">
                {inspectedOrder.customer_name} (ID #{inspectedOrder.customer_id})
              </span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Customer Email</span>
              <span className="detail-value">{inspectedOrder.customer_email || '—'}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Product</span>
              <span className="detail-value">
                {inspectedOrder.product_name} (ID #{inspectedOrder.product_id})
              </span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Quantity Purchased</span>
              <span className="detail-value">{inspectedOrder.quantity} units</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Total Charged</span>
              <span className="detail-value">{formatCurrency(inspectedOrder.total_price)}</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
