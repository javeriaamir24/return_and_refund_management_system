import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import LoadingState from '../components/LoadingState';
import { VerticalBarChart, HorizontalBarList } from '../components/SimpleCharts';
import { api } from '../services/api';
import {
  IconBox,
  IconCheck,
  IconClock,
  IconClose,
  IconRefund,
  IconReturn,
  IconShoppingBag,
  IconUsers
} from '../components/Icons';

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getDashboardAnalytics()
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <Layout title="Admin Dashboard &amp; Reports" subtitle="Live MongoDB aggregation analytics">
        <LoadingState message="Loading live MongoDB aggregation statistics..." />
      </Layout>
    );
  }

  if (error) {
    return (
      <Layout title="Admin Dashboard &amp; Reports" subtitle="Live MongoDB aggregation analytics">
        <div className="alert alert-error">{error}</div>
      </Layout>
    );
  }

  const s = data.summary;
  const p = data.pipelines;
  const topology = data.topology;
  const totalReturnRequests =
    (s.pendingReturns || 0) +
    (s.approvedReturns || 0) +
    (s.rejectedReturns || 0) +
    (s.refundedReturns || 0);

  return (
    <Layout
      title="Admin Dashboard &amp; Reports"
      subtitle="Real-time e-commerce operations, returns, and refund analytics"
    >
      {!topology?.isReplicaSet && (
        <div className="alert alert-warn">
          <div>
            <strong>MongoDB Topology Notice:</strong> Connected in <code>standalone</code> mode on{' '}
            <code>{topology?.host}:{topology?.port}</code>. Aggregation, indexing, and views are active.
            To enable multi-document ACID transactions, configure single-node replica set{' '}
            <code>rs0</code>.
          </div>
        </div>
      )}

      {topology?.isReplicaSet && (
        <div className="alert alert-success">
          <div>
            <strong>MongoDB Replica Set Active:</strong> <code>{topology.setName}</code> &bull;
            Multi-document ACID transactions enabled.
          </div>
        </div>
      )}

      {/* Key Statistics Grid */}
      <div className="kpi-grid">
        <div className="kpi-card stagger-1">
          <div className="kpi-top">
            <span className="kpi-label">Total Orders</span>
            <span className="kpi-icon"><IconShoppingBag size={17} /></span>
          </div>
          <div className="kpi-value">{s.totalOrders}</div>
          <div className="kpi-sub">
            Sales: ${s.totalSalesAmount.toFixed(2)} ({s.returnedOrdersCount} returned)
          </div>
        </div>

        <div className="kpi-card stagger-2">
          <div className="kpi-top">
            <span className="kpi-label">Total Return Requests</span>
            <span className="kpi-icon"><IconReturn size={17} /></span>
          </div>
          <div className="kpi-value">{totalReturnRequests || p.returnRequestsByStatus.reduce((sum, r) => sum + r.count, 0)}</div>
          <div className="kpi-sub">Across all order statuses</div>
        </div>

        <div className="kpi-card stagger-3">
          <div className="kpi-top">
            <span className="kpi-label">Pending Requests</span>
            <span className="kpi-icon"><IconClock size={17} /></span>
          </div>
          <div className="kpi-value">{s.pendingReturns}</div>
          <div className="kpi-sub">Awaiting admin review</div>
        </div>

        <div className="kpi-card stagger-4">
          <div className="kpi-top">
            <span className="kpi-label">Approved Returns</span>
            <span className="kpi-icon"><IconCheck size={16} /></span>
          </div>
          <div className="kpi-value">{s.approvedReturns}</div>
          <div className="kpi-sub">Ready for refund processing</div>
        </div>

        <div className="kpi-card stagger-5">
          <div className="kpi-top">
            <span className="kpi-label">Rejected Returns</span>
            <span className="kpi-icon"><IconClose size={16} /></span>
          </div>
          <div className="kpi-value">{s.rejectedReturns}</div>
          <div className="kpi-sub">Declined with reason</div>
        </div>

        <div className="kpi-card stagger-6">
          <div className="kpi-top">
            <span className="kpi-label">Total Refund Amount</span>
            <span className="kpi-icon"><IconRefund size={17} /></span>
          </div>
          <div className="kpi-value">${s.totalRefundAmount.toFixed(2)}</div>
          <div className="kpi-sub">
            {s.completedRefunds} of {s.totalRefunds} refund(s) completed
          </div>
        </div>

        <div className="kpi-card stagger-7">
          <div className="kpi-top">
            <span className="kpi-label">Total Customers</span>
            <span className="kpi-icon"><IconUsers size={17} /></span>
          </div>
          <div className="kpi-value">{s.totalCustomers}</div>
          <div className="kpi-sub">Avg Order: ${s.averageOrderValue.toFixed(2)}</div>
        </div>

        <div className="kpi-card stagger-8">
          <div className="kpi-top">
            <span className="kpi-label">Total Products</span>
            <span className="kpi-icon"><IconBox size={17} /></span>
          </div>
          <div className="kpi-value">{s.totalProducts}</div>
          <div className="kpi-sub">Active catalog SKUs</div>
        </div>
      </div>

      {/* Analytics Charts */}
      <div className="grid-2">
        <VerticalBarChart
          title="Monthly Returns"
          subtitle="Aggregation: $group by year & month on returnRequests"
          data={p.monthlyReturns}
          labelKey="period"
          valueKey="count"
        />

        <VerticalBarChart
          title="Monthly Refunds ($)"
          subtitle="Aggregation: $group by processedAt year & month on refunds"
          data={p.monthlyRefunds}
          labelKey="period"
          valueKey="totalAmount"
          formatValue={(v) => `$${v.toFixed(0)}`}
        />
      </div>

      <div className="grid-2">
        <HorizontalBarList
          title="Return Reasons Distribution"
          subtitle="Aggregation: $group by reason"
          data={p.returnReasons}
          labelKey="reason"
          valueKey="count"
        />

        <HorizontalBarList
          title="Most Frequently Returned Products"
          subtitle="Aggregation: $group by productId + $lookup products"
          data={p.topReturnedProducts}
          labelKey="productName"
          secondaryKey="sku"
          valueKey="returnCount"
        />
      </div>

      {/* Aggregation Breakdown Table */}
      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Return Requests Grouped by Status</div>
            <div className="card-subtitle">Live MongoDB Aggregation Pipeline breakdown</div>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Status</th>
                <th>Request Count</th>
                <th>Total Requested Refund ($)</th>
              </tr>
            </thead>
            <tbody>
              {p.returnRequestsByStatus.map((row) => (
                <tr key={row._id}>
                  <td>
                    <StatusBadge status={row._id} />
                  </td>
                  <td>
                    <strong>{row.count}</strong>
                  </td>
                  <td>
                    <strong>${(row.totalRequestedAmount || 0).toFixed(2)}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  );
}
