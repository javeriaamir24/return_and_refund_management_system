const API_BASE = '/api';

const getToken = () => localStorage.getItem('rr_token');

async function request(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || 'API request failed');
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

export const api = {
  // Auth
  login: (payload) => request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  register: (payload) => request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  getMe: () => request('/auth/me'),
  getCustomers: () => request('/auth/customers'),

  // Products & Inventory
  getProducts: (params = '') => request(`/products${params}`),
  createProduct: (payload) => request('/products', { method: 'POST', body: JSON.stringify(payload) }),
  updateProduct: (id, payload) =>
    request(`/products/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  adjustInventory: (id, payload) =>
    request(`/products/${id}/inventory`, { method: 'PATCH', body: JSON.stringify(payload) }),
  getInventoryLogs: () => request('/products/inventory/logs'),

  // Orders
  createOrder: (payload) => request('/orders', { method: 'POST', body: JSON.stringify(payload) }),
  getOrders: (params = '') => request(`/orders${params}`),
  updateOrderStatus: (id, status) =>
    request(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),

  // Returns
  createReturnRequest: (payload) =>
    request('/returns', { method: 'POST', body: JSON.stringify(payload) }),
  getReturnRequests: (params = '') => request(`/returns${params}`),
  approveReturn: (id, payload) =>
    request(`/returns/${id}/approve`, { method: 'PATCH', body: JSON.stringify(payload) }),
  rejectReturn: (id, payload) =>
    request(`/returns/${id}/reject`, { method: 'PATCH', body: JSON.stringify(payload) }),

  // Refunds
  processRefund: (payload) => request('/refunds', { method: 'POST', body: JSON.stringify(payload) }),
  getRefunds: (params = '') => request(`/refunds${params}`),
  getRefundLogs: () => request('/refunds/logs'),
  updateRefundStatus: (id, payload) =>
    request(`/refunds/${id}/status`, { method: 'PATCH', body: JSON.stringify(payload) }),

  // Analytics & ADBMS Lab
  getDashboardAnalytics: () => request('/analytics/dashboard'),
  getAdbmsOverview: () => request('/adbms/overview'),
  runExplainDemo: (payload) =>
    request('/adbms/explain', { method: 'POST', body: JSON.stringify(payload) }),
  runTransactionDemo: (payload) =>
    request('/adbms/transaction-demo', { method: 'POST', body: JSON.stringify(payload) }),
  getMongoViews: () => request('/adbms/views'),
  testSchemaValidation: () =>
    request('/adbms/schema-validation-test', { method: 'POST', body: JSON.stringify({}) }),
  getFileOrganizationSim: () => request('/adbms/file-organization-sim'),
  runQueryPlayground: (payload) =>
    request('/adbms/query-playground', { method: 'POST', body: JSON.stringify(payload) })
};
