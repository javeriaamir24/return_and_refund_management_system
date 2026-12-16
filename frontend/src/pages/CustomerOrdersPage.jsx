import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import TrackingStepper from '../components/TrackingStepper';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import { api } from '../services/api';
import { IconClose, IconEye, IconPlus, IconReturn, IconSearch, IconShoppingBag } from '../components/Icons';

const RETURN_REASONS = [
  'Defective Product',
  'Wrong Item Received',
  'Damaged in Shipping',
  'Not as Described',
  'Size/Compatibility Issue',
  'Changed Mind'
];

const STATUS_FILTERS = ['All', 'Pending', 'Processing', 'Shipped', 'Delivered', 'Return Requested', 'Partially Returned', 'Returned', 'Cancelled'];

export default function CustomerOrdersPage() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [detailOrder, setDetailOrder] = useState(null);
  const [selectedReturnTarget, setSelectedReturnTarget] = useState(null);
  const [submittingReturn, setSubmittingReturn] = useState(false);
  const [returnForm, setReturnForm] = useState({
    quantity: 1,
    reason: RETURN_REASONS[0],
    customerComments: '',
    evidence: null
  });
  const [feedback, setFeedback] = useState(null);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await api.getOrders();
      setOrders(res.orders || []);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const openReturnForm = (order, item) => {
    setFeedback(null);
    setSelectedReturnTarget({ order, item });
    setReturnForm({
      quantity: 1,
      reason: RETURN_REASONS[0],
      customerComments: '',
      evidence: null
    });
  };

  const handleEvidenceFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setReturnForm((prev) => ({ ...prev, evidence: null }));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setFeedback({ type: 'error', text: 'Evidence file must be 2MB or smaller.' });
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setReturnForm((prev) => ({
        ...prev,
        evidence: {
          fileName: file.name,
          mimeType: file.type,
          dataUrl: String(reader.result || ''),
          note: 'Customer uploaded return evidence'
        }
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleDeletePendingOrder = async (order) => {
    setFeedback(null);
    try {
      const res = await api.deleteOrder(order._id);
      setFeedback({ type: 'success', text: res.message });
      setDetailOrder(null);
      loadOrders();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const submitReturnRequest = async (e) => {
    e.preventDefault();
    if (!selectedReturnTarget) return;
    setFeedback(null);
    setSubmittingReturn(true);

    try {
      const res = await api.createReturnRequest({
        orderId: selectedReturnTarget.order._id,
        productId: selectedReturnTarget.item.productId,
        quantity: Number(returnForm.quantity),
        reason: returnForm.reason,
        customerComments: returnForm.customerComments,
        evidence: returnForm.evidence
      });

      setSelectedReturnTarget(null);
      setFeedback({
        type: 'success',
        text: `Return request ${res.returnRequest.returnNumber} submitted and ${returnForm.quantity} unit(s) restocked!`
      });
      loadOrders();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSubmittingReturn(false);
    }
  };

  const filteredOrders = orders.filter((order) => {
    const matchesStatus = statusFilter === 'All' || order.status === statusFilter;
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      order.orderNumber?.toLowerCase().includes(term) ||
      order.items?.some((item) => item.productName?.toLowerCase().includes(term));
    return matchesStatus && matchesSearch;
  });

  return (
    <Layout
      title="My Orders &amp; History"
      subtitle="Track delivery progress and initiate returns on delivered items"
    >
      {feedback && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          <span>{feedback.text}</span>
          {feedback.type === 'success' && (
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => navigate('/returns')}
            >
              Track Return Request
            </button>
          )}
        </div>
      )}

      {/* Filter & Search Card */}
      <div className="card">
        <div className="card-header">
          <div className="input-wrapper" style={{ flex: 1, minWidth: 220, maxWidth: 420 }}>
            <span className="input-icon-left"><IconSearch size={16} /></span>
            <input
              className="form-control has-left-icon"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Order # or product name..."
            />
          </div>
          <button className="btn btn-primary btn-sm" onClick={() => navigate('/products')}>
            <IconPlus size={15} />
            New Order
          </button>
        </div>

        <div className="filter-pills">
          {STATUS_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              className={`pill-btn ${statusFilter === st ? 'active' : ''}`}
              onClick={() => setStatusFilter(st)}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Orders List */}
      {loading ? (
        <LoadingState message="Loading your order history..." />
      ) : filteredOrders.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<IconShoppingBag size={24} />}
            title="No Matching Orders"
            description={
              orders.length === 0
                ? 'You have not placed any orders yet.'
                : 'No orders match your current search or filter.'
            }
            action={
              <button className="btn btn-primary btn-sm" onClick={() => navigate('/products')}>
                Browse Products
              </button>
            }
          />
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {filteredOrders.map((order, idx) => {
            const canReturn = ['Delivered', 'Return Requested', 'Partially Returned'].includes(
              order.status
            );
            return (
              <div
                key={order._id}
                className="card animate-fade-in"
                style={{ marginBottom: 0, animationDelay: `${Math.min(idx * 0.04, 0.25)}s` }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    flexWrap: 'wrap',
                    gap: 12,
                    paddingBottom: 14,
                    borderBottom: '1px solid var(--border-color)'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <span className="mono" style={{ fontSize: 14, fontWeight: 700 }}>
                        {order.orderNumber}
                      </span>
                      <StatusBadge status={order.status} />
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                      Placed on {new Date(order.orderDate).toLocaleDateString()} &bull; Payment:{' '}
                      {order.paymentMethod}
                    </div>
                  </div>

                  <div style={{ textAlign: 'right', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Order Total</div>
                      <div style={{ fontSize: 20, fontWeight: 700 }}>
                        ${order.totalAmount.toFixed(2)}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => setDetailOrder(order)}
                      >
                        <IconEye size={14} />
                        Details
                      </button>
                      {order.status === 'Pending' && (
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDeletePendingOrder(order)}
                        >
                          Cancel Order
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Order Tracking Stepper */}
                <div style={{ padding: '16px 0', borderBottom: '1px solid var(--border-color)' }}>
                  <TrackingStepper type="order" status={order.status} />
                </div>

                {/* Purchased Items */}
                <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {order.items.map((item, itemIdx) => (
                    <div
                      key={itemIdx}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 10,
                        padding: '10px 14px',
                        backgroundColor: 'var(--bg-surface)',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border-color)'
                      }}
                    >
                      <div>
                        <strong style={{ fontSize: 13.5 }}>{item.productName}</strong>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          <span className="mono">{item.sku}</span> &bull; Qty: {item.quantity} &times; $
                          {item.unitPrice.toFixed(2)} ={' '}
                          <strong style={{ color: 'var(--text-primary)' }}>
                            ${item.lineTotal.toFixed(2)}
                          </strong>
                        </div>
                      </div>

                      {canReturn && (
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => openReturnForm(order, item)}
                        >
                          <IconReturn size={14} />
                          Request Return
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Return Request Modal */}
      {selectedReturnTarget && (
        <div className="modal-backdrop" onClick={() => setSelectedReturnTarget(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3 className="modal-title">Submit Return Request</h3>
                <div className="mono" style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                  Order {selectedReturnTarget.order.orderNumber}
                </div>
              </div>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setSelectedReturnTarget(null)}
                aria-label="Close modal"
              >
                <IconClose size={18} />
              </button>
            </div>

            <div
              style={{
                padding: 12,
                backgroundColor: 'var(--bg-surface)',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-color)',
                marginBottom: 16
              }}
            >
              <div style={{ fontWeight: 600 }}>{selectedReturnTarget.item.productName}</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                Purchased Qty: {selectedReturnTarget.item.quantity} &bull; Unit Price: $
                {selectedReturnTarget.item.unitPrice.toFixed(2)}
              </div>
            </div>

            <form onSubmit={submitReturnRequest}>
              <div className="form-grid">
                <div className="form-group">
                  <label>Return Quantity</label>
                  <input
                    type="number"
                    className="form-control"
                    min={1}
                    max={selectedReturnTarget.item.quantity}
                    value={returnForm.quantity}
                    onChange={(e) => setReturnForm({ ...returnForm, quantity: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Reason for Return</label>
                  <select
                    className="form-control"
                    value={returnForm.reason}
                    onChange={(e) => setReturnForm({ ...returnForm, reason: e.target.value })}
                  >
                    {RETURN_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label>Additional Comments</label>
                <textarea
                  className="form-control"
                  rows={3}
                  value={returnForm.customerComments}
                  onChange={(e) => setReturnForm({ ...returnForm, customerComments: e.target.value })}
                  placeholder="Describe the issue briefly so our team can review quickly..."
                />
              </div>

              <div className="form-group">
                <label>Upload Return Evidence (Optional Photo / Receipt, max 2MB)</label>
                <input
                  type="file"
                  accept="image/*"
                  className="form-control"
                  onChange={handleEvidenceFile}
                />
                {returnForm.evidence?.fileName && (
                  <div style={{ fontSize: 12, color: 'var(--mocha)', marginTop: 6 }}>
                    Attached: <strong>{returnForm.evidence.fileName}</strong>
                  </div>
                )}
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingTop: 12,
                  borderTop: '1px solid var(--border-color)'
                }}
              >
                <div style={{ fontSize: 13 }}>
                  Estimated Refund:{' '}
                  <strong style={{ color: 'var(--accent-crimson)', fontSize: 16 }}>
                    ${(Number(returnForm.quantity || 0) * selectedReturnTarget.item.unitPrice).toFixed(2)}
                  </strong>
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setSelectedReturnTarget(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={submittingReturn}>
                    {submittingReturn ? 'Submitting...' : 'Submit Return Request'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Order Details Modal */}
      {detailOrder && (
        <div className="modal-backdrop" onClick={() => setDetailOrder(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <h3 className="modal-title mono">{detailOrder.orderNumber}</h3>
                  <StatusBadge status={detailOrder.status} />
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                  Placed on {new Date(detailOrder.orderDate).toLocaleString()} &bull;{' '}
                  {detailOrder.paymentMethod}
                </div>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setDetailOrder(null)}>
                <IconClose size={18} />
              </button>
            </div>

            <div style={{ marginBottom: 16 }}>
              <TrackingStepper type="order" status={detailOrder.status} />
            </div>

            <div
              style={{
                padding: 12,
                backgroundColor: 'var(--bg-surface)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--radius-sm)',
                marginBottom: 14
              }}
            >
              <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--mocha)', marginBottom: 4 }}>
                Shipping Address (Embedded Snapshot)
              </div>
              <div style={{ fontSize: 13 }}>
                {[
                  detailOrder.shippingAddress?.street,
                  detailOrder.shippingAddress?.city,
                  detailOrder.shippingAddress?.country,
                  detailOrder.shippingAddress?.postalCode
                ]
                  .filter(Boolean)
                  .join(', ') || 'Default profile address'}
              </div>
            </div>

            <div className="table-wrap" style={{ marginBottom: 16 }}>
              <table>
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Product</th>
                    <th>Qty</th>
                    <th>Unit Price</th>
                    <th>Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {detailOrder.items.map((item, i) => (
                    <tr key={i}>
                      <td className="mono">{item.sku}</td>
                      <td>{item.productName}</td>
                      <td>{item.quantity}</td>
                      <td>${item.unitPrice.toFixed(2)}</td>
                      <td><strong>${item.lineTotal.toFixed(2)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontSize: 15, fontWeight: 700 }}>
                Total: <span style={{ color: 'var(--burgundy)' }}>${detailOrder.totalAmount.toFixed(2)}</span>
              </div>
              <button className="btn btn-secondary" onClick={() => setDetailOrder(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
