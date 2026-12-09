import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import { api } from '../services/api';

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getCustomers()
      .then((res) => setCustomers(res.customers))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Layout title="Customers Directory">
      {error && <div className="alert alert-error">{error}</div>}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Registered Customers ({customers.length})</div>
        </div>
        {loading ? (
          <div>Loading customers...</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Address (Embedded Doc)</th>
                  <th>Orders</th>
                  <th>Returns</th>
                  <th>Total Spent</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c._id}>
                    <td>
                      <strong>{c.name}</strong>
                    </td>
                    <td className="mono">{c.email}</td>
                    <td>{c.phone || '-'}</td>
                    <td style={{ fontSize: 12 }}>
                      {c.address?.street ? `${c.address.street}, ` : ''}
                      {c.address?.city || ''} {c.address?.country || ''}
                    </td>
                    <td>{c.orderCount}</td>
                    <td>{c.returnCount}</td>
                    <td>
                      <strong>${c.totalSpent.toFixed(2)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Layout>
  );
}
