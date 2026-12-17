import React, { useMemo, useState } from 'react';
import { UserPlus, Search, Eye, Mail, Users } from 'lucide-react';
import { api, formatCurrency } from '../services/api';
import { Modal } from '../components/Modal';

export function CustomersPage({ customers, orders, onRefresh, notify }) {
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '' });
  const [submitting, setSubmitting] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);

  const statsByCustomer = useMemo(() => {
    const map = {};
    for (const order of orders) {
      const cid = order.customer_id;
      if (!map[cid]) {
        map[cid] = { orderCount: 0, totalSpent: 0, orders: [] };
      }
      map[cid].orderCount += 1;
      map[cid].totalSpent += Number(order.total_price || 0);
      map[cid].orders.push(order);
    }
    return map;
  }, [orders]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        String(c.id) === q
    );
  }, [customers, search]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) {
      notify('Customer name and email are required.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const created = await api.createCustomer({
        name: form.name.trim(),
        email: form.email.trim(),
      });
      notify(`Registered customer "${created.name}" (ID #${created.id}).`);
      setForm({ name: '', email: '' });
      setCreateOpen(false);
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleInspectCustomer = async (customerId) => {
    try {
      const fresh = await api.getCustomerById(customerId);
      setSelectedCustomer(fresh);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="page-stack">
      <section className="panel-card">
        <div className="toolbar-row">
          <div className="search-input-wrap">
            <Search size={16} className="search-icon" />
            <input
              type="text"
              className="input search-input"
              placeholder="Search customers by ID, name, or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            <UserPlus size={16} />
            <span>Add Customer</span>
          </button>
        </div>

        {filteredCustomers.length === 0 ? (
          <div className="empty-state">
            <Users size={32} />
            <p>No customers match your search.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Customer</th>
                  <th>Email Address</th>
                  <th>Orders Placed</th>
                  <th className="text-right">Lifetime Spend</th>
                  <th className="text-right">Profile</th>
                </tr>
              </thead>
              <tbody>
                {filteredCustomers.map((customer) => {
                  const stats = statsByCustomer[customer.id] || { orderCount: 0, totalSpent: 0 };
                  const initials = customer.name
                    .split(' ')
                    .map((part) => part[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase();

                  return (
                    <tr key={customer.id}>
                      <td className="mono-cell">#{customer.id}</td>
                      <td>
                        <div className="avatar-cell">
                          <div className="avatar-badge">{initials}</div>
                          <span className="font-semibold">{customer.name}</span>
                        </div>
                      </td>
                      <td>
                        <span className="email-cell">
                          <Mail size={14} />
                          <span>{customer.email}</span>
                        </span>
                      </td>
                      <td>{stats.orderCount} orders</td>
                      <td className="text-right font-semibold">{formatCurrency(stats.totalSpent)}</td>
                      <td className="text-right">
                        <button
                          type="button"
                          className="icon-btn"
                          title="Inspect customer profile"
                          onClick={() => handleInspectCustomer(customer.id)}
                        >
                          <Eye size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        open={createOpen}
        title="Register New Customer"
        subtitle="Creates a customer in Oracle CUSTOMERS with unique email verification."
        onClose={() => !submitting && setCreateOpen(false)}
      >
        <form onSubmit={handleCreate} className="form-stack">
          <div className="field-group">
            <label className="field-label" htmlFor="cust-name">Full Name</label>
            <input
              id="cust-name"
              type="text"
              className="input"
              maxLength={100}
              required
              placeholder="e.g. Bilal Siddiqui"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="cust-email">Email Address</label>
            <input
              id="cust-email"
              type="email"
              className="input"
              maxLength={150}
              required
              placeholder="e.g. bilal@example.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={submitting}
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Registering...' : 'Add Customer'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(selectedCustomer)}
        title={selectedCustomer ? `${selectedCustomer.name} (ID #${selectedCustomer.id})` : 'Customer Profile'}
        subtitle="Fetched live from GET /customers/{id}"
        onClose={() => setSelectedCustomer(null)}
        maxWidth="600px"
      >
        {selectedCustomer && (
          <div className="form-stack">
            <div className="detail-grid">
              <div className="detail-item">
                <span className="detail-label">Customer ID</span>
                <span className="detail-value mono-cell">#{selectedCustomer.id}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Email</span>
                <span className="detail-value">{selectedCustomer.email}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Total Orders</span>
                <span className="detail-value">
                  {statsByCustomer[selectedCustomer.id]?.orderCount || 0}
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Total Spend</span>
                <span className="detail-value">
                  {formatCurrency(statsByCustomer[selectedCustomer.id]?.totalSpent || 0)}
                </span>
              </div>
            </div>

            {statsByCustomer[selectedCustomer.id]?.orders?.length > 0 && (
              <div>
                <h4 className="subpanel-title">Order History</h4>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Order ID</th>
                        <th>Product</th>
                        <th>Qty</th>
                        <th className="text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {statsByCustomer[selectedCustomer.id].orders.map((ord) => (
                        <tr key={ord.id}>
                          <td className="mono-cell">#{ord.id}</td>
                          <td>{ord.product_name || `Product #${ord.product_id}`}</td>
                          <td>{ord.quantity}</td>
                          <td className="text-right font-semibold">
                            {formatCurrency(ord.total_price)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
