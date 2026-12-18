import axios from 'axios';

const API = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api',
  withCredentials: true,
});

API.interceptors.response.use(
  (response) => response,
  (error) => {
    const message = error.response?.data?.message || '';
    if (error.response?.status === 403 && /deactivated|deleted/i.test(message) && window.location.pathname !== '/login') {
      window.dispatchEvent(new CustomEvent('account-deactivated', {
        detail: {
          message,
          code: error.response?.data?.code || '',
          reason: error.response?.data?.reason || '',
        },
      }));
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (data) => API.post('/auth/register', data),
  login: (data) => API.post('/auth/login', data),
  reactivate: (data) => API.post('/auth/reactivate', data),
  logout: () => API.post('/auth/logout'),
  getMe: () => API.get('/auth/me'),
  changePassword: (data) => API.put('/auth/change-password', data),
  forgotPassword: (data) => API.post('/auth/forgot-password', data),
};

export const userAPI = {
  getAll: () => API.get('/users'),
  getEvidence: (id) => API.get(`/users/${id}/evidence`),
  updateProfile: (data) => API.put('/users/profile', data),
  deactivateSelf: (data) => API.put('/users/me/deactivate', data),
  deleteSelf: (data) => API.delete('/users/me', { data }),
  setStatus: (id, status, data = {}) => API.put(`/users/${id}/status`, { status, ...data }),
  remove: (id, data = {}) => API.delete(`/users/${id}`, { data }),
  restore: (id, data = {}) => API.put(`/users/${id}/restore`, data),
};

export const doctorAPI = {
  getAll: (params) => API.get('/doctors', { params }),
  getAllAdmin: () => API.get('/doctors/admin/all'),
  getById: (id) => API.get(`/doctors/${id}`),
  getMyProfile: () => API.get('/doctors/my-profile'),
  updateMyProfile: (data) => API.put('/doctors/my-profile', data),
  setStatus: (id, status, data = {}) => API.put(`/doctors/${id}/status`, { status, ...data }),
  remove: (id, data = {}) => API.delete(`/doctors/${id}`, { data }),
  restore: (id, data = {}) => API.put(`/doctors/${id}/restore`, data),
};

export const appointmentAPI = {
  book: (data) => API.post('/appointments', data),
  getMyAppointments: () => API.get('/appointments/my-appointments'),
  getDoctorAppointments: () => API.get('/appointments/doctor-appointments'),
  getAll: () => API.get('/appointments/all'),
  updateStatus: (id, status, reason) => API.put(`/appointments/${id}/status`, { status, reason }),
  cancel: (id, reason) => API.put(`/appointments/${id}/cancel`, { reason }),
  reschedule: (id, data) => API.put(`/appointments/${id}/reschedule`, data),
};

export const applicationAPI = {
  submit: (data) => API.post('/applications', data),
  getMyApplication: () => API.get('/applications/my-application'),
  getAll: () => API.get('/applications/all'),
  approve: (id, data) => API.put(`/applications/${id}/approve`, data),
  reject: (id, data) => API.put(`/applications/${id}/reject`, data),
};

export const notificationAPI = {
  get: () => API.get('/notifications'),
  markRead: (id) => API.put(`/notifications/${id}/read`),
  markAllRead: () => API.put('/notifications/read-all'),
};

export const analyticsAPI = {
  getDashboard: () => API.get('/analytics/dashboard'),
};

export const reasonAPI = {
  get: () => API.get('/reasons'),
};

export const auditAPI = {
  get: () => API.get('/audit'),
};

export const supportAPI = {
  getContact: () => API.get('/support/contact'),
  submitRequest: (data) => API.post('/support/requests', data),
  getRequests: () => API.get('/support/requests'),
  updateRequest: (id, data) => API.put(`/support/requests/${id}`, data),
};

export const chatbotAPI = {
  message: (message) => API.post('/chatbot/message', { message }),
  getDoctorSlots: (doctorUserId, date) => API.get('/appointments/doctor-slots', { params: { doctorUserId, date } }),
};

export default API;
