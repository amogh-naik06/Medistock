import api from './api';

export const authService = {
  getSetupStatus: () => api.get('/auth/setup-status').then((r) => r.data.data),
  setupAdmin: (payload) => api.post('/auth/setup-admin', payload).then((r) => r.data),
  login: (credentials) => api.post('/auth/login', credentials).then((r) => r.data.data),
  getProfile: () => api.get('/auth/me').then((r) => r.data.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  changePassword: (payload) => api.put('/auth/change-password', payload).then((r) => r.data),
};

export const staffService = {
  list: (params) => api.get('/staff', { params }).then((r) => r.data.data),
  create: (data) => api.post('/staff', data).then((r) => r.data.data),
  update: (id, data) => api.put(`/staff/${id}`, data).then((r) => r.data.data),
  updateStatus: (id, status) => api.patch(`/staff/${id}/status`, { status }).then((r) => r.data),
  resetPassword: (id, password) =>
    api.post(`/staff/${id}/reset-password`, { password }).then((r) => r.data),
  getActivityLogs: (params) => api.get('/staff/activity-logs', { params }).then((r) => r.data.data),
};

export const dashboardService = {
  getStats: () => api.get('/dashboard').then((r) => r.data.data),
};

export const categoryService = {
  list: () => api.get('/categories').then((r) => r.data.data),
  create: (data) => api.post('/categories', data).then((r) => r.data.data),
  update: (id, data) => api.put(`/categories/${id}`, data).then((r) => r.data.data),
  remove: (id) => api.delete(`/categories/${id}`).then((r) => r.data),
};

export const medicineService = {
  list: (params) => api.get('/medicines', { params }).then((r) => r.data.data),
  getById: (id) => api.get(`/medicines/${id}`).then((r) => r.data.data),
  create: (data) => api.post('/medicines', data).then((r) => r.data.data),
  update: (id, data) => api.put(`/medicines/${id}`, data).then((r) => r.data.data),
  remove: (id) => api.delete(`/medicines/${id}`).then((r) => r.data),
};

export const batchService = {
  list: (params) => api.get('/batches', { params }).then((r) => r.data.data),
  getById: (id) => api.get(`/batches/${id}`).then((r) => r.data.data),
  create: (data) => api.post('/batches', data).then((r) => r.data.data),
  update: (id, data) => api.put(`/batches/${id}`, data).then((r) => r.data.data),
  adjustStock: (id, data) => api.post(`/batches/${id}/adjust`, data).then((r) => r.data.data),
  listMovements: (params) => api.get('/batches/movements', { params }).then((r) => r.data.data),
};

export const expiryService = {
  getMonitor: () => api.get('/expiry').then((r) => r.data.data),
  checkNow: () => api.post('/expiry/check-now').then((r) => r.data),
};

export const supplierService = {
  list: (params) => api.get('/suppliers', { params }).then((r) => r.data.data),
  getById: (id) => api.get(`/suppliers/${id}`).then((r) => r.data.data),
  create: (data) => api.post('/suppliers', data).then((r) => r.data.data),
  update: (id, data) => api.put(`/suppliers/${id}`, data).then((r) => r.data.data),
  remove: (id) => api.delete(`/suppliers/${id}`).then((r) => r.data),
};

export const customerService = {
  list: (params) => api.get('/customers', { params }).then((r) => r.data.data),
  getById: (id) => api.get(`/customers/${id}`).then((r) => r.data.data),
  create: (data) => api.post('/customers', data).then((r) => r.data.data),
  update: (id, data) => api.put(`/customers/${id}`, data).then((r) => r.data.data),
};

export const purchaseService = {
  list: (params) => api.get('/purchases', { params }).then((r) => r.data.data),
  getById: (id) => api.get(`/purchases/${id}`).then((r) => r.data.data),
  create: (data) => api.post('/purchases', data).then((r) => r.data.data),
};

export const saleService = {
  list: (params) => api.get('/sales', { params }).then((r) => r.data.data),
  getById: (id) => api.get(`/sales/${id}`).then((r) => r.data.data),
  previewFefo: (medicineId, quantity) =>
    api.get('/sales/preview-fefo', { params: { medicineId, quantity } }).then((r) => r.data.data),
  create: (data) => api.post('/sales', data).then((r) => r.data.data),
};

export const notificationService = {
  list: (params) => api.get('/notifications', { params }).then((r) => r.data.data),
  getUnreadCount: () => api.get('/notifications/unread-count').then((r) => r.data.data.unreadCount),
  markAsRead: (id) => api.patch(`/notifications/${id}/read`).then((r) => r.data.data),
  markAllAsRead: (type = '') => api.patch('/notifications/read-all', { type }).then((r) => r.data.data),
};

export const reportService = {
  getSales: (params) => api.get('/reports/sales', { params }).then((r) => r.data.data),
  getPurchases: (params) => api.get('/reports/purchases', { params }).then((r) => r.data.data),
  getInventory: () => api.get('/reports/inventory').then((r) => r.data.data),
  getLowStock: () => api.get('/reports/low-stock').then((r) => r.data.data),
  getExpired: () => api.get('/reports/expired').then((r) => r.data.data),
  getNearExpiry: (params) => api.get('/reports/near-expiry', { params }).then((r) => r.data.data),
  getValuation: () => api.get('/reports/valuation').then((r) => r.data.data),
  getProfitLoss: (params) => api.get('/reports/profit-loss', { params }).then((r) => r.data.data),
  getActivityLogs: (params) => api.get('/reports/activity-logs', { params }).then((r) => r.data.data),
};

export const userService = {
  list: (params) => api.get('/users', { params }).then((r) => r.data.data),
  create: (data) => api.post('/users', data).then((r) => r.data.data),
  update: (id, data) => api.put(`/users/${id}`, data).then((r) => r.data.data),
  remove: (id) => api.delete(`/users/${id}`).then((r) => r.data),
};
