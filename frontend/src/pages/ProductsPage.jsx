import React, { useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, Eye, Package } from 'lucide-react';
import { api, formatCurrency } from '../services/api';
import { Modal } from '../components/Modal';

const EMPTY_FORM = {
  name: '',
  category: '',
  price: '',
  stock: '',
};

export function ProductsPage({ products, onRefresh, notify }) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);

  const [inspectedProduct, setInspectedProduct] = useState(null);
  const [inspectLoading, setInspectLoading] = useState(false);

  const [deletingProduct, setDeletingProduct] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.category))).sort();
    return ['ALL', ...unique];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesCategory = categoryFilter === 'ALL' || p.category === categoryFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        String(p.id) === q;
      return matchesCategory && matchesSearch;
    });
  }, [products, categoryFilter, search]);

  const openCreateModal = () => {
    setEditingProduct(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEditModal = (product) => {
    setEditingProduct(product);
    setForm({
      name: product.name,
      category: product.category,
      price: String(product.price),
      stock: String(product.stock),
    });
    setFormOpen(true);
  };

  const handleInspect = async (productId) => {
    setInspectLoading(true);
    try {
      const fresh = await api.getProductById(productId);
      setInspectedProduct(fresh);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setInspectLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const priceNum = Number(form.price);
    const stockNum = Number(form.stock);

    if (!form.name.trim() || !form.category.trim()) {
      notify('Product name and category are required.', 'error');
      return;
    }
    if (Number.isNaN(priceNum) || priceNum < 0) {
      notify('Price must be zero or a positive number.', 'error');
      return;
    }
    if (!Number.isInteger(stockNum) || stockNum < 0) {
      notify('Stock must be a non-negative whole number.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: form.name.trim(),
        category: form.category.trim(),
        price: priceNum,
        stock: stockNum,
      };
      if (editingProduct) {
        await api.updateProduct(editingProduct.id, payload);
        notify(`Updated "${payload.name}" in Oracle Database.`);
      } else {
        await api.createProduct(payload);
        notify(`Added "${payload.name}" to Oracle Database.`);
      }
      setFormOpen(false);
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingProduct) return;
    setDeleteLoading(true);
    try {
      await api.deleteProduct(deletingProduct.id);
      notify(`Deleted product "${deletingProduct.name}" (ID #${deletingProduct.id}).`);
      setDeletingProduct(null);
      await onRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setDeleteLoading(false);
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
              placeholder="Search products by ID, name, or category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="filter-pills">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`pill-btn ${categoryFilter === cat ? 'pill-btn-active' : ''}`}
                onClick={() => setCategoryFilter(cat)}
              >
                {cat === 'ALL' ? 'All Categories' : cat}
              </button>
            ))}
          </div>

          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            <Plus size={16} />
            <span>Add Product</span>
          </button>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="empty-state">
            <Package size={32} />
            <p>No products match your current filter.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Product Name</th>
                  <th>Category</th>
                  <th className="text-right">Unit Price</th>
                  <th>Stock Level</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((product) => {
                  const statusBadge =
                    product.stock === 0
                      ? { label: 'Out of Stock', cls: 'badge-danger' }
                      : product.stock < 5
                        ? { label: 'Low Stock', cls: 'badge-warning' }
                        : { label: 'In Stock', cls: 'badge-success' };

                  return (
                    <tr key={product.id}>
                      <td className="mono-cell">#{product.id}</td>
                      <td className="font-semibold">{product.name}</td>
                      <td>
                        <span className="category-chip">{product.category}</span>
                      </td>
                      <td className="text-right font-semibold">{formatCurrency(product.price)}</td>
                      <td>{product.stock} units</td>
                      <td>
                        <span className={`badge ${statusBadge.cls}`}>{statusBadge.label}</span>
                      </td>
                      <td className="text-right">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            title="Inspect live record"
                            disabled={inspectLoading}
                            onClick={() => handleInspect(product.id)}
                          >
                            <Eye size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            title="Edit product"
                            onClick={() => openEditModal(product)}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn icon-btn-danger"
                            title="Delete product"
                            onClick={() => setDeletingProduct(product)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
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
        open={formOpen}
        title={editingProduct ? `Edit Product #${editingProduct.id}` : 'Add New Product'}
        subtitle={
          editingProduct
            ? 'Updates the existing record in Oracle PRODUCTS with row locking.'
            : 'Inserts a new catalog item directly into Oracle PRODUCTS.'
        }
        onClose={() => !submitting && setFormOpen(false)}
      >
        <form onSubmit={handleSubmit} className="form-stack">
          <div className="field-group">
            <label className="field-label" htmlFor="prod-name">Product Name</label>
            <input
              id="prod-name"
              type="text"
              className="input"
              maxLength={100}
              required
              placeholder="e.g. 27-inch 4K IPS Monitor"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="prod-cat">Category</label>
            <input
              id="prod-cat"
              type="text"
              className="input"
              maxLength={100}
              required
              placeholder="e.g. Electronics or Accessories"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            />
          </div>

          <div className="two-col-fields">
            <div className="field-group">
              <label className="field-label" htmlFor="prod-price">Unit Price (PKR)</label>
              <input
                id="prod-price"
                type="number"
                step="0.01"
                min="0"
                max="99999999.99"
                className="input"
                required
                placeholder="0.00"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="prod-stock">Available Stock</label>
              <input
                id="prod-stock"
                type="number"
                step="1"
                min="0"
                className="input"
                required
                placeholder="0"
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
              />
            </div>
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={submitting}
              onClick={() => setFormOpen(false)}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : editingProduct ? 'Save Changes' : 'Create Product'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(inspectedProduct)}
        title={inspectedProduct ? `Product #${inspectedProduct.id} Details` : 'Product Details'}
        subtitle="Fetched live from GET /products/{id}"
        onClose={() => setInspectedProduct(null)}
      >
        {inspectedProduct && (
          <div className="detail-grid">
            <div className="detail-item">
              <span className="detail-label">Primary Key ID</span>
              <span className="detail-value mono-cell">#{inspectedProduct.id}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Name</span>
              <span className="detail-value">{inspectedProduct.name}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Category</span>
              <span className="detail-value">{inspectedProduct.category}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Unit Price</span>
              <span className="detail-value">{formatCurrency(inspectedProduct.price)}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Current Stock</span>
              <span className="detail-value">{inspectedProduct.stock} units</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Inventory Valuation</span>
              <span className="detail-value">
                {formatCurrency(inspectedProduct.price * inspectedProduct.stock)}
              </span>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(deletingProduct)}
        title="Confirm Product Deletion"
        subtitle="Products referenced by existing orders are protected by Oracle foreign keys."
        onClose={() => !deleteLoading && setDeletingProduct(null)}
      >
        {deletingProduct && (
          <div className="form-stack">
            <p className="confirm-text">
              Are you sure you want to permanently delete{' '}
              <strong>{deletingProduct.name}</strong> (ID #{deletingProduct.id})?
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={deleteLoading}
                onClick={() => setDeletingProduct(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={deleteLoading}
                onClick={handleConfirmDelete}
              >
                {deleteLoading ? 'Deleting...' : 'Delete Product'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
