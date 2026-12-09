import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import { VerticalBarChart, HorizontalBarList } from '../components/SimpleCharts';
import { api } from '../services/api';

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
      <Layout title="Admin Dashboard & Reports">
        <div>Loading live MongoDB aggregation statistics...</div>
      </Layout>
    );
  }

  if (error) {
    return (
      <Layout title="Admin Dashboard & Reports">
        <div className="alert alert-error">{error}</div>
      </Layout>
    );
  }

  const s = data.summary;
  const p = data.pipelines;
  const topology = data.topology;

  return (
    <Layout title="Admin Dashboard & Reports">
      {!topology?.isReplicaSet && (
        <div className="alert alert-warn">
          <strong>MongoDB Topology Notice:</strong> Connected in <code>standalone</code> mode on{' '}
          <code>{topology?.host}:{topology?.port}</code>. Aggregation, indexing, and views are active.
          To enable multi-document ACID transactions, configure single-node replica set{' '}
          <code>rs0</code> (see <code>database/scripts/setup-replicaset-instructions.txt</code>).
        </div>
      )}

      {topology?.isReplicaSet && (
        <div className="alert alert-success">
          <strong>MongoDB Replica Set Active:</strong> <code>{topology.setName}</code> &bull;
          Multi-document ACID transactions enabled.
        </div>
      )}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Customers</div>
          <div className="kpi-value">{s.totalCustomers}</div>
          <div className="kpi-sub">Registered customer accounts</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Products</div>
          <div className="kpi-value">{s.totalProducts}</div>
          <div className="kpi-sub">Active catalog SKUs</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Orders</div>
          <div className="kpi-value">{s.totalOrders}</div>
          <div className="kpi-sub">
            Total Sales: ${s.totalSalesAmount.toFixed(2)} ({s.returnedOrdersCount} returned)
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Pending Returns</div>
          <div className="kpi-value">{s.pendingReturns}</div>
          <div className="kpi-sub">Awaiting admin review</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Approved Returns</div>
          <div className="kpi-value">{s.approvedReturns}</div>
          <div className="kpi-sub">Ready for refund processing</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Rejected Returns</div>
          <div className="kpi-value">{s.rejectedReturns}</div>
          <div className="kpi-sub">Declined with reason</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Refunds</div>
          <div className="kpi-value">{s.totalRefunds}</div>
          <div className="kpi-sub">{s.completedRefunds} completed</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Refund Amount</div>
          <div className="kpi-value">${s.totalRefundAmount.toFixed(2)}</div>
          <div className="kpi-sub">Avg Order: ${s.averageOrderValue.toFixed(2)}</div>
        </div>
      </div>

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

      <div className="card">
        <div className="card-header">
          <div className="card-title">Return Requests Grouped by Status (Aggregation Pipeline)</div>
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
                    <strong>{row._id}</strong>
                  </td>
                  <td>{row.count}</td>
                  <td>${(row.totalRequestedAmount || 0).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Layout>
  );
}
