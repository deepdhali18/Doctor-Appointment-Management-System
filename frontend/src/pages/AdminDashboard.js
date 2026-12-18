import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { applicationAPI, doctorAPI, userAPI, appointmentAPI, analyticsAPI, reasonAPI, auditAPI, supportAPI } from '../services/api';
import Pagination from '../components/Pagination';
import ReasonSelect from '../components/ReasonSelect';
import { DonutChart, ActivityLineChart, HorizontalBarChart, formatMonthLabel } from '../components/AnalyticsCharts';
import { exportToExcel } from '../utils/exportExcel';

const APPOINTMENT_COLORS = {
  pending: '#f59e0b',
  approved: '#2563eb',
  rejected: '#ef4444',
  completed: '#10b981',
  cancelled: '#6b7280',
};

const APPLICATION_COLORS = {
  pending: '#f59e0b',
  approved: '#10b981',
  rejected: '#ef4444',
};

const ROLE_COLORS = {
  user: '#2563eb',
  doctor: '#7c3aed',
  admin: '#ef4444',
};

const titleCase = (value) => (value ? `${value.charAt(0).toUpperCase()}${value.slice(1)}` : 'Unknown');

const buildDistribution = (rows = [], colors = {}) => rows.map((row) => ({
  label: titleCase(row._id),
  value: row.count,
  color: colors[row._id] || '#94a3b8',
}));

const MetricCard = ({ label, value, sub, icon, color }) => (
  <div className="stat-card metric-card">
    <div className="metric-card-top">
      <span className="metric-card-label">{label}</span>
      <span className="metric-card-icon" style={{ color, background: `${color}1a` }}>
        <i className={`fas fa-${icon}`} />
      </span>
    </div>
    <h4>{value}</h4>
    {sub && <p>{sub}</p>}
  </div>
);

const AccountEvidence = ({ evidence, loading, error, onRetry, actionLabel, auditStatusClass }) => {
  const appointments = evidence?.appointments;
  return (
    <div className="account-evidence">
      <div className="evidence-head">
        <h4><i className="fas fa-clipboard-list" /> Account Evidence</h4>
        {error && onRetry && (
          <button type="button" className="btn btn-sm btn-outline" onClick={onRetry}>Retry</button>
        )}
      </div>
      {loading && <p className="evidence-message"><i className="fas fa-spinner fa-spin" /> Loading account evidence...</p>}
      {error && <div className="alert alert-error">{error}</div>}
      {evidence && !loading && (
        <>
          <div className="evidence-grid">
            <div><span>Created</span><strong>{evidence.account.createdAt ? new Date(evidence.account.createdAt).toLocaleDateString() : '-'}</strong></div>
            <div><span>Last Login</span><strong>{evidence.account.lastLogin ? new Date(evidence.account.lastLogin).toLocaleString() : 'Not recorded'}</strong></div>
            <div><span>Email</span><strong>{evidence.account.email}</strong></div>
            <div><span>Account Type</span><strong>{evidence.account.role}</strong></div>
          </div>
          <div className="evidence-stats">
            <div><span>Total appointments</span><strong>{appointments.total}</strong></div>
            <div><span>Completed</span><strong>{appointments.completed}</strong></div>
            <div><span>Cancelled</span><strong>{appointments.cancelled}</strong></div>
            <div><span>Rejected</span><strong>{appointments.rejected}</strong></div>
            <div className={appointments.upcoming ? 'evidence-danger' : ''}><span>Upcoming</span><strong>{appointments.upcoming}</strong></div>
          </div>
          {appointments.upcoming > 0 && (
            <div className="alert alert-error">
              <i className="fas fa-exclamation-triangle" /> This account has {appointments.upcoming} upcoming appointment{appointments.upcoming === 1 ? '' : 's'}. Cancel or reschedule {appointments.upcoming === 1 ? 'it' : 'them'} before deactivating or deleting the account.
            </div>
          )}
          <div className="evidence-section">
            <h5>Open support requests ({evidence.openSupportRequests.length})</h5>
            {evidence.openSupportRequests.length === 0 ? <p className="evidence-message">None</p> : (
              <ul className="evidence-list">
                {evidence.openSupportRequests.map((request) => (
                  <li key={request._id}>
                    <span className="evidence-date">{new Date(request.createdAt).toLocaleDateString()}</span>
                    <span>{request.message}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="evidence-section">
            <h5>Previous audit actions ({evidence.auditLogs.length})</h5>
            {evidence.auditLogs.length === 0 ? <p className="evidence-message">None</p> : (
              <ul className="evidence-list">
                {evidence.auditLogs.map((log) => (
                  <li key={log._id}>
                    <span className={`status-${auditStatusClass ? auditStatusClass(log.action) : 'active'}`}>
                      {actionLabel ? actionLabel(log.action) : log.action}
                    </span>
                    <span className="evidence-date">{new Date(log.createdAt).toLocaleString()}</span>
                    {log.reason && <span className="evidence-reason">{log.reason}</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
};

const AdminDashboard = () => {
  const location = useLocation();
  const [tab, setTab] = useState('analytics');
  const [applications, setApplications] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [users, setUsers] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [stats, setStats] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [notify, setNotify] = useState(null);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [appointmentFilter, setAppointmentFilter] = useState('all');
  const [confirm, setConfirm] = useState(null);
  const [reasonChoice, setReasonChoice] = useState('');
  const [customReason, setCustomReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [reasonOptions, setReasonOptions] = useState({ approve: [], reject: [] });
  const [accountReasons, setAccountReasons] = useState({ adminDeactivate: { user: [], doctor: [] }, adminActivate: { user: [], doctor: [] }, adminDelete: { user: [], doctor: [] } });
  const [statusConfirm, setStatusConfirm] = useState(null);
  const [statusReason, setStatusReason] = useState('');
  const [statusCustomReason, setStatusCustomReason] = useState('');
  const [statusError, setStatusError] = useState('');
  const [statusLoading, setStatusLoading] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteCustomReason, setDeleteCustomReason] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [evidence, setEvidence] = useState(null);
  const [evidenceLoading, setEvidenceLoading] = useState(false);
  const [evidenceError, setEvidenceError] = useState('');
  const [restoreConfirm, setRestoreConfirm] = useState(null);
  const [restoreNote, setRestoreNote] = useState('');
  const [restoreLoading, setRestoreLoading] = useState(false);
  const [supportRequests, setSupportRequests] = useState([]);
  const [supportFilter, setSupportFilter] = useState('open');

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const t = params.get('tab');
    const s = params.get('status');
    if (t === 'applications') setTab('applications');
    if (t === 'support') setTab('support');
    if (s && ['pending', 'approved', 'rejected'].includes(s)) setStatusFilter(s);
  }, [location.search]);

  const filterOptions = [
    { key: 'pending', label: 'Pending' },
    { key: 'approved', label: 'Approved' },
    { key: 'rejected', label: 'Rejected' },
  ];

  const appointmentFilterOptions = ['all', 'pending', 'approved', 'rejected', 'completed', 'cancelled'];
  const filteredAppointments = appointmentFilter === 'all'
    ? appointments
    : appointments.filter((apt) => apt.status === appointmentFilter);

  const searchTerm = search.toLowerCase();
  const filteredDoctors = doctors.filter((doc) => !searchTerm
    || doc.specialization?.toLowerCase().includes(searchTerm)
    || doc.user?.firstname?.toLowerCase().includes(searchTerm)
    || doc.user?.lastname?.toLowerCase().includes(searchTerm));
  const filteredUsers = users.filter((u) => !searchTerm
    || u.firstname?.toLowerCase().includes(searchTerm)
    || u.lastname?.toLowerCase().includes(searchTerm)
    || u.email?.toLowerCase().includes(searchTerm));
  const filteredSupportRequests = supportFilter === 'all'
    ? supportRequests
    : supportRequests.filter((request) => request.status === supportFilter);

  const tabs = [
    { key: 'analytics', label: 'Analytics', icon: 'chart-bar', enabled: true },
    { key: 'applications', label: 'Applications', icon: 'file-alt', enabled: true },
    { key: 'doctors', label: 'Doctors', icon: 'user-md', enabled: true },
    { key: 'users', label: 'Users', icon: 'users', enabled: true },
    { key: 'appointments', label: 'Appointments', icon: 'calendar-check', enabled: true },
    { key: 'support', label: 'Support', icon: 'life-ring', enabled: true },
    { key: 'audit', label: 'Audit Log', icon: 'history', enabled: true },
  ];

  useEffect(() => {
    fetchApplications();
  }, []);

  useEffect(() => {
    const fetchReasons = async () => {
      try {
        const { data } = await reasonAPI.get();
        setReasonOptions(data.application || { approve: [], reject: [] });
        setAccountReasons(data.account || { adminDeactivate: { user: [], doctor: [] }, adminActivate: { user: [], doctor: [] }, adminDelete: { user: [], doctor: [] } });
      } catch {
        setReasonOptions({ approve: [], reject: [] });
        setAccountReasons({ adminDeactivate: { user: [], doctor: [] }, adminActivate: { user: [], doctor: [] }, adminDelete: { user: [], doctor: [] } });
      }
    };
    fetchReasons();
  }, []);

  useEffect(() => {
    setPage(1);
    setSearch('');
    if (tab === 'doctors') fetchDoctors();
    else if (tab === 'users') fetchUsers();
    else if (tab === 'appointments') fetchAppointments();
    else if (tab === 'support') fetchSupportRequests();
    else if (tab === 'audit') fetchAudit();
    else if (tab === 'analytics') fetchStats();
  }, [tab]);

  useEffect(() => {
    if (!notify) return;
    const t = setTimeout(() => setNotify(null), 4000);
    return () => clearTimeout(t);
  }, [notify]);

  const fetchApplications = async () => {
    setLoading(true);
    try {
      const { data } = await applicationAPI.getAll();
      setApplications(data);
    } catch { setNotify({ type: 'error', text: 'Failed to load applications' }); } finally {
      setLoading(false);
    }
  };

  const fetchAppointments = async () => {
    setLoading(true);
    try {
      const { data } = await appointmentAPI.getAll();
      setAppointments(data);
      setPage(1);
    } catch { setNotify({ type: 'error', text: 'Failed to load appointments' }); } finally {
      setLoading(false);
    }
  };

  const fetchDoctors = async () => {
    setLoading(true);
    try {
      const { data } = await doctorAPI.getAllAdmin();
      setDoctors(data.doctors || []);
    } catch { setNotify({ type: 'error', text: 'Failed to load doctors' }); } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const { data } = await userAPI.getAll();
      setUsers(data);
    } catch { setNotify({ type: 'error', text: 'Failed to load users' }); } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    setLoading(true);
    try {
      const { data } = await analyticsAPI.getDashboard();
      setStats(data);
    } catch { setNotify({ type: 'error', text: 'Failed to load analytics' }); } finally {
      setLoading(false);
    }
  };

  const fetchAudit = async () => {
    setLoading(true);
    try {
      const { data } = await auditAPI.get();
      setAuditLogs(data);
      setPage(1);
    } catch { setNotify({ type: 'error', text: 'Failed to load audit log' }); } finally {
      setLoading(false);
    }
  };

  const fetchSupportRequests = async () => {
    setLoading(true);
    try {
      const { data } = await supportAPI.getRequests();
      setSupportRequests(data.requests || []);
    } catch { setNotify({ type: 'error', text: 'Failed to load support requests' }); } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id, reason) => {
    try {
      await applicationAPI.approve(id, { reason });
      setNotify({ type: 'success', text: 'Application approved successfully! Doctor created.' });
      fetchApplications();
    } catch { setNotify({ type: 'error', text: 'Failed to approve application' }); }
  };

  const handleReject = async (id, reason) => {
    try {
      await applicationAPI.reject(id, { reason });
      setNotify({ type: 'info', text: 'Application rejected successfully.' });
      fetchApplications();
    } catch { setNotify({ type: 'error', text: 'Failed to reject application' }); }
  };

  const requestConfirm = (id, name, action) => {
    setConfirm({ id, name, action });
    setReasonChoice('');
    setCustomReason('');
    setReasonError('');
  };

  const runConfirmed = () => {
    if (!confirm) return;
    const { id, action } = confirm;
    const reason = (reasonChoice === 'Other' ? customReason : reasonChoice).trim();
    if (action === 'reject' && !reason) {
      setReasonError(reasonChoice === 'Other' ? 'Please write the rejection reason' : 'Rejection reason is required');
      return;
    }
    setConfirm(null);
    action === 'approve' ? handleApprove(id, reason) : handleReject(id, reason);
  };

  const doctorIsActive = (doc) => Boolean(doc.isDoctor) && doc.user?.status !== 'inactive' && !doc.isDeleted && !doc.user?.isDeleted;
  const doctorIsDeleted = (doc) => Boolean(doc.isDeleted || doc.user?.isDeleted);
  const doctorStatus = (doc) => (doctorIsDeleted(doc) ? 'deleted' : doctorIsActive(doc) ? 'active' : 'inactive');
  const userStatus = (u) => (u.isDeleted ? 'deleted' : u.status);
  const accountStatusLabel = (status) => (status === 'deleted' ? 'Deleted' : status === 'active' ? 'Active' : 'Inactive');
  const auditActionLabel = (action) => ({
    deactivated: 'Deactivated',
    activated: 'Activated',
    deleted: 'Deleted',
    restored: 'Restored',
    reactivated: 'Reactivated',
    application_approved: 'Application Approved',
    application_rejected: 'Application Rejected',
  }[action] || action);
  const auditStatusClass = (action) => {
    if (action === 'deleted' || action === 'application_rejected') return 'deleted';
    if (action === 'deactivated') return 'inactive';
    return 'active';
  };
  const targetRole = (item, kind) => (kind === 'doctor' || item.role === 'doctor' ? 'doctor' : 'user');
  const targetUserId = (item, kind) => (kind === 'doctor' ? item.user?._id : item._id);
  const supportAccountStatus = (account) => {
    if (!account) return 'unknown';
    return account.kind === 'doctor' ? doctorStatus(account.doctor) : userStatus(account.user);
  };
  const displayName = (item, kind) => {
    const user = kind === 'doctor' ? item.user : item;
    return kind === 'doctor'
      ? `Dr. ${user?.firstname || ''} ${user?.lastname || ''}`.trim()
      : `${user?.firstname || ''} ${user?.lastname || ''}`.trim();
  };
  const accountReasonText = (item, kind) => {
    if (kind === 'doctor') {
      return doctorIsDeleted(item)
        ? (item.deletedReason || item.user?.deletedReason || '')
        : (item.user?.statusReason || '');
    }
    return item.isDeleted ? (item.deletedReason || '') : (item.statusReason || '');
  };
  const lastLoginText = (value) => (value ? new Date(value).toLocaleString() : 'Not recorded');

  const loadEvidence = async (userId) => {
    if (!userId) {
      setEvidence(null);
      setEvidenceError('Unable to identify the linked account.');
      return;
    }
    setEvidenceLoading(true);
    setEvidence(null);
    setEvidenceError('');
    try {
      const { data } = await userAPI.getEvidence(userId);
      setEvidence(data);
    } catch (err) {
      setEvidenceError(err.response?.data?.message || 'Failed to load account evidence');
    } finally {
      setEvidenceLoading(false);
    }
  };

  const requestStatusChange = (item, kind, status) => {
    const role = targetRole(item, kind);
    const userId = targetUserId(item, kind);
    setStatusConfirm({
      id: item._id,
      userId,
      kind,
      status,
      role,
      name: displayName(item, kind),
      storedReason: kind === 'doctor' ? (item.user?.statusReason || '') : (item.statusReason || ''),
    });
    setStatusReason('');
    setStatusCustomReason('');
    setStatusError('');
    setEvidence(null);
    setEvidenceError('');
    if (status === 'inactive') loadEvidence(userId);
  };

  const runStatusChange = async () => {
    if (!statusConfirm) return;
    const { id, kind, status } = statusConfirm;
    const deactivating = status === 'inactive';
    if (deactivating) {
      if (!evidence) {
        setStatusError('Account evidence must load before deactivating. Use Retry if it failed.');
        return;
      }
      const reason = statusReason === 'Other' ? statusCustomReason.trim() : statusReason;
      if (!reason) {
        setStatusError(statusReason === 'Other' ? 'Please write the deactivation reason' : 'Please select a deactivation reason');
        return;
      }
      if (evidence?.appointments?.upcoming > 0) {
        setStatusError(`This account has ${evidence.appointments.upcoming} upcoming appointment${evidence.appointments.upcoming === 1 ? '' : 's'}. Cancel or reschedule before deactivating the account.`);
        return;
      }
    }
    setStatusError('');
    const payload = { reasonChoice: statusReason, customReason: statusCustomReason };
    setStatusLoading(true);
    try {
      const api = kind === 'doctor' ? doctorAPI : userAPI;
      const { data } = await api.setStatus(id, status, payload);
      setNotify({ type: status === 'active' ? 'success' : 'info', text: data.message });
      setStatusConfirm(null);
      setStatusReason('');
      setStatusCustomReason('');
      setStatusError('');
      setEvidence(null);
      setEvidenceError('');
      if (kind === 'doctor') fetchDoctors(); else fetchUsers();
      if (tab === 'support') fetchSupportRequests();
    } catch (err) {
      const message = err.response?.data?.message || 'Failed to update account status';
      setStatusError(message);
      setNotify({ type: 'error', text: message });
    } finally {
      setStatusLoading(false);
    }
  };

  const requestDelete = (item, kind) => {
    const userId = targetUserId(item, kind);
    setDeleteConfirm({ id: item._id, userId, kind, role: targetRole(item, kind), name: displayName(item, kind) });
    setDeleteReason('');
    setDeleteCustomReason('');
    setDeleteError('');
    setEvidence(null);
    setEvidenceError('');
    loadEvidence(userId);
  };

  const runDelete = async () => {
    if (!deleteConfirm) return;
    const { id, kind } = deleteConfirm;
    const reason = deleteReason === 'Other' ? deleteCustomReason.trim() : deleteReason;
    if (!evidence) {
      setDeleteError('Account evidence must load before deleting. Use Retry if it failed.');
      return;
    }
    if (!reason) {
      setDeleteError(deleteReason === 'Other' ? 'Please write the deletion reason' : 'Please select a deletion reason');
      return;
    }
    if (evidence?.appointments?.upcoming > 0) {
      setDeleteError(`This account has ${evidence.appointments.upcoming} upcoming appointment${evidence.appointments.upcoming === 1 ? '' : 's'}. Cancel or reschedule before deleting the account.`);
      return;
    }
    setDeleteError('');
    setDeleteLoading(true);
    try {
      const api = kind === 'doctor' ? doctorAPI : userAPI;
      const { data } = await api.remove(id, { reasonChoice: deleteReason, customReason: deleteCustomReason });
      setNotify({ type: 'info', text: data.message });
      setDeleteConfirm(null);
      setDeleteReason('');
      setDeleteCustomReason('');
      setEvidence(null);
      setEvidenceError('');
      if (kind === 'doctor') fetchDoctors(); else fetchUsers();
      if (tab === 'support') fetchSupportRequests();
    } catch (err) {
      setDeleteError(err.response?.data?.message || 'Failed to delete account');
    } finally {
      setDeleteLoading(false);
    }
  };

  const requestRestore = (item, kind) => {
    setRestoreConfirm({ id: item._id, kind, name: displayName(item, kind) });
    setRestoreNote('');
  };

  const runRestore = async () => {
    if (!restoreConfirm) return;
    const { id, kind } = restoreConfirm;
    setRestoreLoading(true);
    try {
      const api = kind === 'doctor' ? doctorAPI : userAPI;
      const { data } = await api.restore(id, { reason: restoreNote.trim() });
      setNotify({ type: 'success', text: data.message });
      setRestoreConfirm(null);
      setRestoreNote('');
      if (kind === 'doctor') fetchDoctors(); else fetchUsers();
      if (tab === 'support') fetchSupportRequests();
    } catch (err) {
      setNotify({ type: 'error', text: err.response?.data?.message || 'Failed to restore account' });
      setRestoreConfirm(null);
    } finally {
      setRestoreLoading(false);
    }
  };

  const updateSupportRequest = async (request, status) => {
    try {
      const { data } = await supportAPI.updateRequest(request._id, { status });
      setNotify({ type: status === 'resolved' ? 'success' : 'info', text: data.message });
      fetchSupportRequests();
    } catch (err) {
      setNotify({ type: 'error', text: err.response?.data?.message || 'Failed to update support request' });
    }
  };

  const supportAccountAction = (request, action) => {
    const { account } = request;
    if (!account) return;
    const item = account.kind === 'doctor' ? account.doctor : account.user;
    if (action === 'restore') requestRestore(item, account.kind);
    else requestStatusChange(item, account.kind, action);
  };

  const applicationColumns = [
    { header: 'Name', value: (app) => `${app.user?.firstname || ''} ${app.user?.lastname || ''}`.trim(), width: 24 },
    { header: 'Email', value: (app) => app.user?.email || '', width: 30 },
    { header: 'Registration No', value: (app) => app.registrationNo || '', width: 18 },
    { header: 'Specialization', value: (app) => app.specialization || '', width: 22 },
    { header: 'Fees', value: (app) => app.fees ?? '', width: 10 },
    { header: 'Experience (yrs)', value: (app) => app.experience || 0, width: 16 },
    { header: 'Available Days', value: (app) => (app.availableDays?.length ? app.availableDays.join(', ') : ''), width: 36 },
    { header: 'Status', value: (app) => app.applicationStatus || '', width: 12 },
    { header: 'Remarks', value: (app) => app.adminMessage || '', width: 40 },
  ];

  const appointmentColumns = [
    { header: 'Patient', value: (apt) => `${apt.user?.firstname || ''} ${apt.user?.lastname || ''}`.trim(), width: 24 },
    { header: 'Doctor', value: (apt) => `Dr. ${apt.doctorUser?.firstname || ''} ${apt.doctorUser?.lastname || ''}`.trim(), width: 24 },
    { header: 'Date', value: (apt) => (apt.date ? new Date(apt.date).toLocaleDateString() : ''), width: 14 },
    { header: 'Time', value: (apt) => apt.timeSlot || '', width: 20 },
    { header: 'Status', value: (apt) => apt.status || '', width: 12 },
    { header: 'Remarks', value: (apt) => apt.statusReason || '', width: 40 },
  ];

  const doctorColumns = [
    { header: 'Name', value: (doc) => `Dr. ${doc.user?.firstname || ''} ${doc.user?.lastname || ''}`.trim(), width: 24 },
    { header: 'Email', value: (doc) => doc.user?.email || '', width: 30 },
    { header: 'Registration No', value: (doc) => doc.registrationNo || '', width: 18 },
    { header: 'Specialization', value: (doc) => doc.specialization || '', width: 22 },
    { header: 'Fees', value: (doc) => doc.fees ?? '', width: 10 },
    { header: 'Experience (yrs)', value: (doc) => doc.experience || 0, width: 16 },
    { header: 'Available Days', value: (doc) => (doc.availableDays?.length ? doc.availableDays.join(', ') : ''), width: 36 },
    { header: 'Status', value: (doc) => accountStatusLabel(doctorStatus(doc)), width: 10 },
    { header: 'Last Login', value: (doc) => lastLoginText(doc.user?.lastLogin), width: 22 },
    { header: 'Remarks', value: (doc) => accountReasonText(doc, 'doctor'), width: 40 },
  ];

  const userColumns = [
    { header: 'Name', value: (u) => `${u.firstname || ''} ${u.lastname || ''}`.trim(), width: 24 },
    { header: 'Email', value: (u) => u.email || '', width: 30 },
    { header: 'Role', value: (u) => u.role || '', width: 12 },
    { header: 'Mobile', value: (u) => u.mobile || '', width: 16 },
    { header: 'Status', value: (u) => accountStatusLabel(userStatus(u)), width: 12 },
    { header: 'Last Login', value: (u) => lastLoginText(u.lastLogin), width: 22 },
    { header: 'Remarks', value: (u) => accountReasonText(u, 'user'), width: 40 },
  ];

  const auditColumns = [
    { header: 'Date', value: (log) => (log.createdAt ? new Date(log.createdAt).toLocaleString() : ''), width: 22 },
    { header: 'Action', value: (log) => auditActionLabel(log.action), width: 20 },
    { header: 'Source', value: (log) => (log.source === 'self' ? 'Self' : 'Admin'), width: 10 },
    { header: 'Account', value: (log) => log.targetName || '', width: 24 },
    { header: 'Email', value: (log) => log.targetEmail || '', width: 30 },
    { header: 'Role', value: (log) => log.targetRole || '', width: 10 },
    { header: 'Reason', value: (log) => log.reason || '', width: 40 },
    { header: 'Performed By', value: (log) => (log.actor ? `${log.actor.firstname || ''} ${log.actor.lastname || ''}`.trim() : '-'), width: 24 },
  ];

  const supportColumns = [
    { header: 'Received', value: (request) => (request.createdAt ? new Date(request.createdAt).toLocaleString() : ''), width: 22 },
    { header: 'Requester', value: (request) => request.name || '', width: 24 },
    { header: 'Account Email', value: (request) => request.accountEmail || '', width: 30 },
    { header: 'Contact', value: (request) => request.contact || '', width: 24 },
    { header: 'Message', value: (request) => request.message || '', width: 60 },
    { header: 'Request Status', value: (request) => (request.status === 'resolved' ? 'Resolved' : 'Open'), width: 14 },
    { header: 'Account Type', value: (request) => (request.account ? (request.account.kind === 'doctor' ? 'Doctor' : 'User') : 'Not found'), width: 14 },
    { header: 'Account Status', value: (request) => (request.account ? accountStatusLabel(supportAccountStatus(request.account)) : 'Not found'), width: 14 },
    { header: 'Resolved At', value: (request) => (request.handledAt ? new Date(request.handledAt).toLocaleString() : ''), width: 22 },
    { header: 'Admin Note', value: (request) => request.adminNote || '', width: 40 },
  ];

  const downloadExcel = (rows, columns, sheetName, fileName) => {
    if (!rows.length) {
      setNotify({ type: 'info', text: 'No data to export' });
      return;
    }
    exportToExcel({ rows, columns, sheetName, fileName });
  };

  const exportApplications = () => downloadExcel(
    applications.filter((app) => app.applicationStatus === statusFilter),
    applicationColumns,
    'Applications',
    `doctor-applications-${statusFilter}`
  );

  const exportAppointments = () => downloadExcel(filteredAppointments, appointmentColumns, 'Appointments', `appointments-${appointmentFilter}`);

  const exportDoctors = () => downloadExcel(filteredDoctors, doctorColumns, 'Doctors', 'doctors');

  const exportUsers = () => downloadExcel(filteredUsers, userColumns, 'Users', 'users');

  const exportAudit = () => downloadExcel(auditLogs, auditColumns, 'Audit Log', 'account-audit-log');

  const exportSupport = () => downloadExcel(filteredSupportRequests, supportColumns, 'Support Requests', `support-requests-${supportFilter}`);

  const appointmentStatusData = stats ? buildDistribution(stats.statusDistribution, APPOINTMENT_COLORS) : [];
  const applicationStatusData = stats ? buildDistribution(stats.applicationStatusDistribution, APPLICATION_COLORS) : [];
  const roleStatusData = stats ? buildDistribution(stats.roleDistribution, ROLE_COLORS) : [];
  const activityTrend = stats?.activityTrend || [];
  const activityLabels = activityTrend.map((item) => formatMonthLabel(item.month));
  const activitySeries = [
    { name: 'Appointments', color: '#2563eb', values: activityTrend.map((item) => item.appointments) },
    { name: 'New patients', color: '#10b981', values: activityTrend.map((item) => item.patients) },
    { name: 'New doctors', color: '#7c3aed', values: activityTrend.map((item) => item.doctors) },
  ];
  const specializationData = (stats?.specializationDistribution || []).map((item) => ({
    label: item._id || 'Unspecified',
    value: item.count,
    color: '#2563eb',
  }));
  const topDoctorData = (stats?.topDoctors || []).map((item) => ({
    label: item.name || 'Unknown doctor',
    value: item.count,
    color: '#7c3aed',
  }));
  const slotData = (stats?.slotDistribution || []).map((item) => ({
    label: item._id,
    value: item.count,
    color: '#10b981',
  }));
  const pendingActions = (stats?.pendingApplications || 0) + (stats?.pendingAppointments || 0);
  const accountHealth = stats?.accountHealth || { patients: {}, doctors: {} };
  const patientHealth = accountHealth.patients || {};
  const doctorHealth = accountHealth.doctors || {};
  const accountActions = stats?.accountActions || { month: {}, totals: {}, sources: {} };
  const monthActions = accountActions.month || {};
  const actionSources = accountActions.sources || {};
  const supportStats = stats?.supportRequests || {};
  const actionSourceText = (action) => {
    const source = actionSources[action] || {};
    return `${source.admin || 0} admin, ${source.self || 0} self`;
  };

  return (
    <div className="admin-page">
      <div className="page-header">
        <h2><i className="fas fa-shield-alt" /> Admin Dashboard</h2>
      </div>

      {notify && (
        <div className={`alert ${notify.type === 'success' ? 'alert-success' : notify.type === 'error' ? 'alert-error' : 'alert-info'}`}>
          {notify.text}
        </div>
      )}

      <div className="admin-tabs">
        {tabs.map((t) => (
          <button
            key={t.key}
            className={`tab-btn ${tab === t.key ? 'active' : ''}`}
            onClick={() => t.enabled && setTab(t.key)}
          >
            <i className={`fas fa-${t.icon}`} />
            {t.label}
          </button>
        ))}
      </div>

      <div className="admin-content">
        {tab === 'analytics' && (
        <div>
          <div className="analytics-header">
            <div>
              <h3>Dashboard Analytics</h3>
              <p>Account, doctor application, and appointment activity in one view.</p>
            </div>
            <button className="btn btn-outline btn-sm" onClick={fetchStats}>
              <i className="fas fa-sync-alt" /> Refresh
            </button>
          </div>
          {loading || !stats ? <div className="loading-screen"><div className="spinner" /></div> : (
            <>
              <div className="metric-group">
                <div className="metric-group-head">
                  <h4><i className="fas fa-chart-pie" /> Overview</h4>
                </div>
                <div className="stat-grid">
                  <MetricCard label="Total Patients" value={stats.totalPatients} sub={`${stats.newPatientsThisMonth} new this month`} icon="users" color="#2563eb" />
                  <MetricCard label="Active Doctors" value={stats.totalDoctors} sub={`${stats.newDoctorsThisMonth} joined this month`} icon="user-md" color="#7c3aed" />
                  <MetricCard label="Total Applications" value={stats.totalApplications} sub={`${stats.newApplicationsThisMonth} new this month`} icon="file-medical" color="#0891b2" />
                  <MetricCard label="Total Appointments" value={stats.totalAppointments} sub={`${stats.newAppointmentsThisMonth} booked this month`} icon="calendar-check" color="#0f766e" />
                  <MetricCard label="Upcoming Appointments" value={stats.upcomingAppointments} sub="Pending or approved from today" icon="calendar-day" color="#f59e0b" />
                  <MetricCard label="Completion Rate" value={`${stats.completionRate}%`} sub={`${stats.completedAppointments} of ${stats.totalAppointments} appointments`} icon="check-double" color="#10b981" />
                </div>
              </div>

              <div className="metric-group">
                <div className="metric-group-head">
                  <h4><i className="fas fa-file-medical" /> Doctor Applications</h4>
                  <span className="metric-group-total">{stats.totalApplications} total</span>
                </div>
                <div className="stat-grid">
                  <MetricCard label="Total Applications" value={stats.totalApplications} sub="All doctor applications" icon="folder-open" color="#0891b2" />
                  <MetricCard label="Pending Applications" value={stats.pendingApplications} sub="Awaiting admin review" icon="hourglass-half" color="#f59e0b" />
                  <MetricCard label="Approved Applications" value={stats.approvedApplications} sub="Doctor profiles approved" icon="user-check" color="#10b981" />
                  <MetricCard label="Rejected Applications" value={stats.rejectedApplications} sub="Applications not approved" icon="user-times" color="#ef4444" />
                </div>
              </div>

              <div className="metric-group">
                <div className="metric-group-head">
                  <h4><i className="fas fa-calendar-check" /> Appointments</h4>
                  <span className="metric-group-total">{stats.totalAppointments} total</span>
                </div>
                <div className="stat-grid">
                  <MetricCard label="Total Appointments" value={stats.totalAppointments} sub="All appointments recorded" icon="calendar-alt" color="#0f766e" />
                  <MetricCard label="Pending Appointments" value={stats.pendingAppointments} sub="Awaiting doctor action" icon="hourglass-half" color="#f59e0b" />
                  <MetricCard label="Approved Appointments" value={stats.approvedAppointments} sub="Confirmed appointments" icon="calendar-check" color="#2563eb" />
                  <MetricCard label="Completed Appointments" value={stats.completedAppointments} sub="Finished consultations" icon="check-circle" color="#10b981" />
                  <MetricCard label="Rejected Appointments" value={stats.rejectedAppointments} sub="Declined by doctors" icon="times-circle" color="#ef4444" />
                  <MetricCard label="Cancelled Appointments" value={stats.cancelledAppointments} sub="Cancelled after booking" icon="calendar-times" color="#6b7280" />
                </div>
              </div>

              <div className="metric-group">
                <div className="metric-group-head">
                  <h4><i className="fas fa-heartbeat" /> Account Health</h4>
                  <span className="metric-group-total">{patientHealth.total || 0} patients, {doctorHealth.total || 0} doctors</span>
                </div>
                <div className="stat-grid">
                  <MetricCard label="Active Patients" value={patientHealth.active || 0} sub={`${patientHealth.inactive || 0} deactivated, ${patientHealth.deleted || 0} deleted`} icon="user-check" color="#2563eb" />
                  <MetricCard label="Deactivated Patients" value={patientHealth.inactive || 0} sub={`${patientHealth.deleted || 0} deleted`} icon="user-slash" color="#f59e0b" />
                  <MetricCard label="Deleted Patients" value={patientHealth.deleted || 0} sub="Restorable from Users tab" icon="user-times" color="#ef4444" />
                  <MetricCard label="Active Doctors" value={doctorHealth.active || 0} sub={`${doctorHealth.inactive || 0} deactivated, ${doctorHealth.deleted || 0} deleted`} icon="user-md" color="#7c3aed" />
                  <MetricCard label="Deactivated Doctors" value={doctorHealth.inactive || 0} sub={`${doctorHealth.deleted || 0} deleted`} icon="user-slash" color="#f59e0b" />
                  <MetricCard label="Deleted Doctors" value={doctorHealth.deleted || 0} sub="Restorable from Doctors tab" icon="user-times" color="#ef4444" />
                </div>
              </div>

              <div className="metric-group">
                <div className="metric-group-head">
                  <h4><i className="fas fa-exchange-alt" /> Account Changes This Month</h4>
                  <span className="metric-group-total">Deactivations, activations, deletions, restorations, and self-reactivations</span>
                </div>
                <div className="stat-grid">
                  <MetricCard label="Deactivations" value={monthActions.deactivated || 0} sub={actionSourceText('deactivated')} icon="user-slash" color="#f59e0b" />
                  <MetricCard label="Activations" value={monthActions.activated || 0} sub={actionSourceText('activated')} icon="user-check" color="#10b981" />
                  <MetricCard label="Deletions" value={monthActions.deleted || 0} sub={actionSourceText('deleted')} icon="trash-alt" color="#ef4444" />
                  <MetricCard label="Restorations" value={monthActions.restored || 0} sub={actionSourceText('restored')} icon="undo-alt" color="#2563eb" />
                  <MetricCard label="Self Reactivations" value={monthActions.reactivated || 0} sub={actionSourceText('reactivated')} icon="sync-alt" color="#0891b2" />
                </div>
              </div>

              <div className="metric-group">
                <div className="metric-group-head">
                  <h4><i className="fas fa-life-ring" /> Support Requests</h4>
                  <span className="metric-group-total">{supportStats.total || 0} total, {supportStats.uniqueRequesters || 0} people</span>
                </div>
                <div className="stat-grid">
                  <MetricCard label="Total Requests" value={supportStats.total || 0} sub={`${supportStats.uniqueRequesters || 0} unique requesters`} icon="life-ring" color="#0891b2" />
                  <MetricCard label="Open Requests" value={supportStats.open || 0} sub="Awaiting admin action" icon="envelope-open-text" color="#f59e0b" />
                  <MetricCard label="Resolved Requests" value={supportStats.resolved || 0} sub="Handled by admin" icon="check-circle" color="#10b981" />
                  <MetricCard label="New This Month" value={supportStats.thisMonth || 0} sub="Support form submissions" icon="calendar-plus" color="#2563eb" />
                </div>
              </div>

              <div className="analytics-grid">
                <div className="form-card chart-card">
                  <div className="chart-card-head">
                    <h4>Accounts by Role</h4>
                    <span>{stats.totalUsers} total</span>
                  </div>
                  <DonutChart
                    data={roleStatusData}
                    centerLabel="Accounts"
                    centerValue={stats.totalUsers}
                    emptyText="No accounts found"
                  />
                </div>

                <div className="form-card chart-card">
                  <div className="chart-card-head">
                    <h4>Activity Trend - Last 6 Months</h4>
                    <span>Appointments and new accounts</span>
                  </div>
                  <ActivityLineChart
                    labels={activityLabels}
                    series={activitySeries}
                    emptyText="No monthly activity recorded yet"
                  />
                </div>

                <div className="form-card chart-card">
                  <div className="chart-card-head">
                    <h4>Application Status</h4>
                    <span>{stats.totalApplications} total</span>
                  </div>
                  <DonutChart
                    data={applicationStatusData}
                    centerLabel="Applications"
                    centerValue={stats.totalApplications}
                    emptyText="No applications recorded yet"
                  />
                </div>

                <div className="form-card chart-card">
                  <div className="chart-card-head">
                    <h4>Appointment Status</h4>
                    <span>{stats.totalAppointments} total</span>
                  </div>
                  <DonutChart
                    data={appointmentStatusData}
                    centerLabel="Appointments"
                    centerValue={stats.totalAppointments}
                    emptyText="No appointments recorded yet"
                  />
                </div>

                <div className="form-card chart-card">
                  <div className="chart-card-head">
                    <h4>Operational Health</h4>
                    <span>Current rates</span>
                  </div>
                  <div className="health-list">
                    <div className="health-row">
                      <div className="health-row-head"><span>Appointment completion</span><strong>{stats.completionRate}%</strong></div>
                      <div className="bar-track"><div className="bar-fill" style={{ width: `${stats.completionRate}%`, background: '#10b981' }} /></div>
                    </div>
                    <div className="health-row">
                      <div className="health-row-head"><span>Appointment cancellation</span><strong>{stats.cancellationRate}%</strong></div>
                      <div className="bar-track"><div className="bar-fill" style={{ width: `${stats.cancellationRate}%`, background: '#ef4444' }} /></div>
                    </div>
                    <div className="health-row">
                      <div className="health-row-head"><span>Application approval</span><strong>{stats.applicationApprovalRate}%</strong></div>
                      <div className="bar-track"><div className="bar-fill" style={{ width: `${stats.applicationApprovalRate}%`, background: '#2563eb' }} /></div>
                    </div>
                    <div className="health-summary">
                      <div><strong>{stats.upcomingAppointments}</strong><span>Upcoming appointments</span></div>
                      <div><strong>{pendingActions}</strong><span>Pending actions</span></div>
                      <div><strong>{stats.totalAdmins}</strong><span>Admin accounts</span></div>
                    </div>
                  </div>
                </div>

                <div className="form-card chart-card">
                  <div className="chart-card-head">
                    <h4>Peak Booking Slots</h4>
                    <span>Most requested times</span>
                  </div>
                  <HorizontalBarChart data={slotData} emptyText="No booking slots recorded yet" />
                </div>

                <div className="form-card chart-card">
                  <div className="chart-card-head">
                    <h4>Top Specializations</h4>
                    <span>Active doctors</span>
                  </div>
                  <HorizontalBarChart data={specializationData} emptyText="No approved doctors yet" />
                </div>

                <div className="form-card chart-card">
                  <div className="chart-card-head">
                    <h4>Top Doctors by Appointments</h4>
                    <span>All time</span>
                  </div>
                  <HorizontalBarChart data={topDoctorData} emptyText="No doctor appointments yet" showRank />
                </div>
              </div>
            </>
          )}
        </div>
        )}

        {tab === 'applications' && (
        <div className="table-container">
          <div className="table-head">
            <h3>Doctor Applications</h3>
            <button className="btn btn-outline btn-sm" onClick={exportApplications}>
              <i className="fas fa-file-excel" /> Download Excel
            </button>
          </div>
          <div className="filter-tabs">
            {filterOptions.map((f) => (
              <button
                key={f.key}
                className={`filter-btn ${statusFilter === f.key ? 'active' : ''}`}
                onClick={() => setStatusFilter(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>
          {loading ? <div className="loading-screen"><div className="spinner" /></div> : applications.length === 0 ? <p className="no-data">No {statusFilter} applications</p> : (
            <table className="data-table">
              <thead>
                <tr><th>Name</th><th>Email</th><th>Reg No</th><th>Specialization</th><th>Fees</th><th>Experience</th><th>Available Days</th><th>Status</th><th>Remarks</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {applications.filter((app) => app.applicationStatus === statusFilter).map((app) => (
                  <tr key={app._id}>
                    <td>{app.user?.firstname} {app.user?.lastname}</td>
                    <td>{app.user?.email}</td>
                    <td>{app.registrationNo || '-'}</td>
                    <td>{app.specialization}</td>
                    <td>₹{app.fees}</td>
                    <td>{app.experience || 0} yrs</td>
                    <td>{app.availableDays?.length ? app.availableDays.join(', ') : '-'}</td>
                    <td><span className={`status-${app.applicationStatus}`}>{app.applicationStatus}</span></td>
                    <td className="remarks-cell">{app.adminMessage || '-'}</td>
                    <td className="actions-cell">
                      {app.applicationStatus === 'pending' && (
                        <>
                          <button className="btn btn-sm btn-success" onClick={() => requestConfirm(app._id, `${app.user?.firstname} ${app.user?.lastname}`, 'approve')}>Approve</button>
                          <button className="btn btn-sm btn-danger" onClick={() => requestConfirm(app._id, `${app.user?.firstname} ${app.user?.lastname}`, 'reject')}>Reject</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        )}

        {tab === 'doctors' && (
        <div className="table-container">
          <div className="table-head">
            <h3>All Doctors</h3>
            <button className="btn btn-outline btn-sm" onClick={exportDoctors}>
              <i className="fas fa-file-excel" /> Download Excel
            </button>
          </div>
          <div className="filter-bar" style={{ marginBottom: '0.75rem', maxWidth: '360px' }}>
            <i className="fas fa-search" />
            <input
              type="text"
              className="filter-input"
              placeholder="Search doctors..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>
          {loading ? <div className="loading-screen"><div className="spinner" /></div> : filteredDoctors.length === 0 ? <p className="no-data">{doctors.length === 0 ? 'No doctors' : 'No matching doctors'}</p> : (
            <>
              <table className="data-table">
                <thead>
                  <tr><th>Name</th><th>Specialization</th><th>Fees</th><th>Experience</th><th>Available Days</th><th>Status</th><th>Last Login</th><th>Remarks</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {filteredDoctors.slice((page - 1) * pageSize, page * pageSize).map((doc) => (
                    <tr key={doc._id} className={doctorIsDeleted(doc) ? 'deleted-row' : ''}>
                      <td>Dr. {doc.user?.firstname} {doc.user?.lastname}</td>
                      <td>{doc.specialization}</td>
                      <td>₹{doc.fees}</td>
                      <td>{doc.experience || 0} yrs</td>
                      <td>{doc.availableDays?.length ? doc.availableDays.join(', ') : '-'}</td>
                      <td><span className={`status-${doctorStatus(doc)}`}>{accountStatusLabel(doctorStatus(doc))}</span></td>
                      <td>{lastLoginText(doc.user?.lastLogin)}</td>
                      <td className="remarks-cell">{accountReasonText(doc, 'doctor') || '-'}</td>
                      <td className="actions-cell">
                        {doctorIsDeleted(doc) ? (
                          <button
                            className="btn btn-sm btn-success"
                            onClick={() => requestRestore(doc, 'doctor')}
                          >
                            Restore
                          </button>
                        ) : (
                          <>
                            <button
                              className={`btn btn-sm ${doctorIsActive(doc) ? 'btn-danger' : 'btn-success'}`}
                              onClick={() => requestStatusChange(doc, 'doctor', doctorIsActive(doc) ? 'inactive' : 'active')}
                            >
                              {doctorIsActive(doc) ? 'Deactivate' : 'Activate'}
                            </button>
                            <button
                              className="btn btn-sm btn-danger"
                              onClick={() => requestDelete(doc, 'doctor')}
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pagination page={page} pages={Math.ceil(filteredDoctors.length / pageSize)} onPageChange={setPage} />
            </>
          )}
        </div>
        )}

        {tab === 'users' && (
        <div className="table-container">
          <div className="table-head">
            <h3>Patients &amp; Admins</h3>
            <button className="btn btn-outline btn-sm" onClick={exportUsers}>
              <i className="fas fa-file-excel" /> Download Excel
            </button>
          </div>
          <div className="filter-bar" style={{ marginBottom: '0.75rem', maxWidth: '360px' }}>
            <i className="fas fa-search" />
            <input
              type="text"
              className="filter-input"
              placeholder="Search patients or admins..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>
          {loading ? <div className="loading-screen"><div className="spinner" /></div> : filteredUsers.length === 0 ? <p className="no-data">{users.length === 0 ? 'No patients or admins' : 'No matching accounts'}</p> : (
            <>
              <table className="data-table">
                <thead>
                  <tr><th>Name</th><th>Email</th><th>Role</th><th>Mobile</th><th>Status</th><th>Last Login</th><th>Remarks</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {filteredUsers.slice((page - 1) * pageSize, page * pageSize).map((u) => (
                    <tr key={u._id} className={u.isDeleted ? 'deleted-row' : ''}>
                      <td>{u.firstname} {u.lastname}</td>
                      <td>{u.email}</td>
                      <td><span className={`role-badge role-${u.role}`}>{u.role}</span></td>
                      <td>{u.mobile || '-'}</td>
                      <td><span className={`status-${userStatus(u)}`}>{accountStatusLabel(userStatus(u))}</span></td>
                      <td>{lastLoginText(u.lastLogin)}</td>
                      <td className="remarks-cell">{accountReasonText(u, 'user') || '-'}</td>
                      <td className="actions-cell">
                        {u.role === 'admin' ? '-' : u.isDeleted ? (
                          <button
                            className="btn btn-sm btn-success"
                            onClick={() => requestRestore(u, 'user')}
                          >
                            Restore
                          </button>
                        ) : (
                          <>
                            <button
                              className={`btn btn-sm ${u.status === 'active' ? 'btn-danger' : 'btn-success'}`}
                              onClick={() => requestStatusChange(u, 'user', u.status === 'active' ? 'inactive' : 'active')}
                            >
                              {u.status === 'active' ? 'Deactivate' : 'Activate'}
                            </button>
                            <button
                              className="btn btn-sm btn-danger"
                              onClick={() => requestDelete(u, 'user')}
                            >
                              Delete
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pagination page={page} pages={Math.ceil(filteredUsers.length / pageSize)} onPageChange={setPage} />
            </>
          )}
        </div>
        )}

        {tab === 'appointments' && (
        <div className="table-container">
          <div className="table-head">
            <h3>Appointments</h3>
            <button className="btn btn-outline btn-sm" onClick={exportAppointments}>
              <i className="fas fa-file-excel" /> Download Excel
            </button>
          </div>
          <div className="filter-tabs">
            {appointmentFilterOptions.map((s) => (
              <button
                key={s}
                className={`filter-btn ${appointmentFilter === s ? 'active' : ''}`}
                onClick={() => { setAppointmentFilter(s); setPage(1); }}
              >
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
          {loading ? <div className="loading-screen"><div className="spinner" /></div> : filteredAppointments.length === 0 ? <p className="no-data">{appointmentFilter === 'all' ? 'No appointments' : `No ${appointmentFilter} appointments`}</p> : (
            <>
              <table className="data-table">
                <thead>
                  <tr><th>Patient</th><th>Doctor</th><th>Date</th><th>Time</th><th>Status</th><th>Remarks</th></tr>
                </thead>
                <tbody>
                  {filteredAppointments.slice((page - 1) * pageSize, page * pageSize).map((apt) => (
                    <tr key={apt._id}>
                      <td>{apt.user?.firstname} {apt.user?.lastname}</td>
                      <td>Dr. {apt.doctorUser?.firstname} {apt.doctorUser?.lastname}</td>
                      <td>{new Date(apt.date).toLocaleDateString()}</td>
                      <td>{apt.timeSlot}</td>
                      <td><span className={`status-${apt.status}`}>{apt.status}</span></td>
                      <td className="remarks-cell">{apt.statusReason || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pagination page={page} pages={Math.ceil(filteredAppointments.length / pageSize)} onPageChange={setPage} />
            </>
          )}
        </div>
        )}

        {tab === 'support' && (
        <div className="table-container">
          <div className="table-head">
            <h3>Support Requests</h3>
            <div className="table-head-actions">
              <button className="btn btn-outline btn-sm" onClick={exportSupport}>
                <i className="fas fa-file-excel" /> Download Excel
              </button>
              <button className="btn btn-outline btn-sm" onClick={fetchSupportRequests}>
                <i className="fas fa-sync-alt" /> Refresh
              </button>
            </div>
          </div>
          <div className="filter-tabs">
            {['open', 'resolved', 'all'].map((s) => (
              <button
                key={s}
                className={`filter-btn ${supportFilter === s ? 'active' : ''}`}
                onClick={() => { setSupportFilter(s); setPage(1); }}
              >
                {s === 'all' ? 'All' : s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
          {loading ? <div className="loading-screen"><div className="spinner" /></div> : filteredSupportRequests.length === 0 ? (
            <p className="no-data">{supportRequests.length === 0 ? 'No support requests yet' : `No ${supportFilter === 'all' ? '' : supportFilter} requests`}</p>
          ) : (
            <>
              <table className="data-table support-table">
                <thead>
                  <tr><th>Received</th><th>Requester</th><th>Account</th><th>Contact</th><th>Message</th><th>Status</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {filteredSupportRequests.slice((page - 1) * pageSize, page * pageSize).map((request) => {
                    const accountStatus = supportAccountStatus(request.account);
                    return (
                      <tr key={request._id} className={request.status === 'resolved' ? 'deleted-row' : ''}>
                        <td className="audit-date">{new Date(request.createdAt).toLocaleString()}</td>
                        <td>{request.name}</td>
                        <td>
                          {request.accountEmail}
                          <div className="support-account">
                            {request.account ? (
                              <>
                                <span className={`status-${accountStatus}`}>{accountStatusLabel(accountStatus)}</span>
                                <span className={`role-badge role-${request.account.kind === 'doctor' ? 'doctor' : request.account.user.role}`}>
                                  {request.account.kind === 'doctor' ? 'doctor' : request.account.user.role}
                                </span>
                              </>
                            ) : (
                              <span className="status-deleted">Not found</span>
                            )}
                          </div>
                        </td>
                        <td>{request.contact || '-'}</td>
                        <td className="remarks-cell support-message">{request.message}</td>
                        <td>
                          <span className={`status-${request.status === 'resolved' ? 'active' : 'inactive'}`}>
                            {request.status === 'resolved' ? 'Resolved' : 'Open'}
                          </span>
                        </td>
                        <td className="actions-cell support-actions">
                          {request.status === 'open' ? (
                            <button className="btn btn-sm btn-success" onClick={() => updateSupportRequest(request, 'resolved')}>Resolve</button>
                          ) : (
                            <button className="btn btn-sm btn-outline" onClick={() => updateSupportRequest(request, 'open')}>Reopen</button>
                          )}
                          {request.account && accountStatus === 'deleted' && (
                            <button className="btn btn-sm btn-success" onClick={() => supportAccountAction(request, 'restore')}>Restore</button>
                          )}
                          {request.account && accountStatus === 'inactive' && (
                            <button className="btn btn-sm btn-success" onClick={() => supportAccountAction(request, 'active')}>Activate</button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <Pagination page={page} pages={Math.ceil(filteredSupportRequests.length / pageSize)} onPageChange={setPage} />
            </>
          )}
        </div>
        )}

        {tab === 'audit' && (
        <div className="table-container">
          <div className="table-head">
            <h3>Audit Log</h3>
            <button className="btn btn-outline btn-sm" onClick={exportAudit}>
              <i className="fas fa-file-excel" /> Download Excel
            </button>
          </div>
          {loading ? <div className="loading-screen"><div className="spinner" /></div> : auditLogs.length === 0 ? <p className="no-data">No activity recorded yet</p> : (
            <>
              <table className="data-table audit-table">
                <thead>
                  <tr><th>Date</th><th>Action</th><th>Source</th><th>Account</th><th>Role</th><th>Reason</th><th>Performed By</th></tr>
                </thead>
                <tbody>
                  {auditLogs.slice((page - 1) * pageSize, page * pageSize).map((log) => (
                    <tr key={log._id}>
                      <td className="audit-date">{new Date(log.createdAt).toLocaleString()}</td>
                      <td>
                        <span className={`status-${auditStatusClass(log.action)}`}>
                          {auditActionLabel(log.action)}
                        </span>
                      </td>
                      <td>{log.source === 'self' ? 'Self' : 'Admin'}</td>
                      <td>
                        {log.targetName || '-'}
                        {log.targetEmail && <div className="audit-email">{log.targetEmail}</div>}
                      </td>
                      <td><span className={`role-badge role-${log.targetRole || 'user'}`}>{log.targetRole || 'user'}</span></td>
                      <td className="remarks-cell">{log.reason || '-'}</td>
                      <td>{log.actor ? `${log.actor.firstname || ''} ${log.actor.lastname || ''}`.trim() || '-' : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pagination page={page} pages={Math.ceil(auditLogs.length / pageSize)} onPageChange={setPage} />
            </>
          )}
        </div>
        )}
      </div>

      {confirm && (
        <div className="modal-overlay" onClick={() => setConfirm(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h3>
              <i className={`fas ${confirm.action === 'approve' ? 'fa-check-circle' : 'fa-times-circle'}`} style={{ color: confirm.action === 'approve' ? 'var(--success)' : 'var(--danger)' }} />
              Confirm {confirm.action === 'approve' ? 'Approval' : 'Rejection'}
            </h3>
            <p>
              Are you sure you want to <strong>{confirm.action === 'approve' ? 'approve' : 'reject'}</strong> the doctor application of <strong>{confirm.name}</strong>?
            </p>
            <ReasonSelect
              label={confirm.action === 'approve' ? 'Reason (optional)' : 'Rejection Reason'}
              options={reasonOptions[confirm.action] || []}
              choice={reasonChoice}
              custom={customReason}
              onChoiceChange={(value) => { setReasonChoice(value); setReasonError(''); }}
              onCustomChange={(value) => { setCustomReason(value); setReasonError(''); }}
              allowEmpty={confirm.action === 'approve'}
              placeholder="Select a rejection reason"
              error={reasonError}
            />
            <div className="modal-actions">
              <button className="btn btn-outline" onClick={() => setConfirm(null)}>No</button>
              <button className={`btn ${confirm.action === 'approve' ? 'btn-success' : 'btn-danger'}`} onClick={runConfirmed}>
                Yes, {confirm.action === 'approve' ? 'Approve' : 'Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
      {statusConfirm && (
        <div className="modal-overlay" onClick={() => { if (!statusLoading) setStatusConfirm(null); }}>
          <div className="modal-box modal-wide" onClick={(e) => e.stopPropagation()}>
            <h3>
              <i className={`fas ${statusConfirm.status === 'active' ? 'fa-user-check' : 'fa-user-slash'}`} style={{ color: statusConfirm.status === 'active' ? 'var(--success)' : 'var(--danger)' }} />
              Confirm {statusConfirm.status === 'active' ? 'Activation' : 'Deactivation'}
            </h3>
            <p>
              Are you sure you want to <strong>{statusConfirm.status === 'active' ? 'activate' : 'deactivate'}</strong>{' '}
              {statusConfirm.kind === 'doctor' ? 'the doctor account of' : 'the user account of'} <strong>{statusConfirm.name}</strong>?
            </p>
            {statusConfirm.status === 'active' ? (
              <div className="alert alert-success">
                <i className="fas fa-check-circle" /> This account will be able to log in again{statusConfirm.kind === 'doctor' ? ' and will reappear in the public doctor list' : ''}.
              </div>
            ) : (
              <>
                <div className="alert alert-error">
                  <i className="fas fa-exclamation-triangle" /> This account will not be able to log in.{' '}
                  {statusConfirm.kind === 'doctor' ? 'The doctor will also be removed from the public list and cannot receive new appointments.' : 'Existing appointments and records are kept.'}
                </div>
                <AccountEvidence
                  evidence={evidence}
                  loading={evidenceLoading}
                  error={evidenceError}
                  onRetry={() => loadEvidence(statusConfirm.userId)}
                  actionLabel={auditActionLabel}
                  auditStatusClass={auditStatusClass}
                />
              </>
            )}
            {statusConfirm.status === 'active' && statusConfirm.storedReason && (
              <div className="alert alert-info">
                <i className="fas fa-info-circle" /> This account was deactivated with the reason: <strong>{statusConfirm.storedReason}</strong>
              </div>
            )}
            <ReasonSelect
              label={statusConfirm.status === 'active' ? 'Activation Reason (optional)' : 'Deactivation Reason'}
              options={((statusConfirm.status === 'active' ? accountReasons.adminActivate : accountReasons.adminDeactivate) || {})[statusConfirm.role] || []}
              choice={statusReason}
              custom={statusCustomReason}
              onChoiceChange={(value) => { setStatusReason(value); setStatusError(''); }}
              onCustomChange={(value) => { setStatusCustomReason(value); setStatusError(''); }}
              allowEmpty={statusConfirm.status === 'active'}
              emptyLabel="No reason"
              placeholder="Select a deactivation reason"
              error={statusError}
            />
            <div className="modal-actions">
              <button className="btn btn-outline" disabled={statusLoading} onClick={() => setStatusConfirm(null)}>No</button>
              <button className={`btn ${statusConfirm.status === 'active' ? 'btn-success' : 'btn-danger'}`} disabled={statusLoading || evidenceLoading || (statusConfirm.status === 'inactive' && !evidence)} onClick={runStatusChange}>
                {statusLoading ? 'Please wait...' : `Yes, ${statusConfirm.status === 'active' ? 'Activate' : 'Deactivate'}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteConfirm && (
        <div className="modal-overlay" onClick={() => { if (!deleteLoading) setDeleteConfirm(null); }}>
          <div className="modal-box modal-wide" onClick={(e) => e.stopPropagation()}>
            <h3>
              <i className="fas fa-trash-alt" style={{ color: 'var(--danger)' }} />
              Confirm Deletion
            </h3>
            <p>
              Are you sure you want to <strong>delete</strong>{' '}
              {deleteConfirm.kind === 'doctor' ? 'the doctor account of' : 'the user account of'} <strong>{deleteConfirm.name}</strong>?
            </p>
            <div className="alert alert-error">
              <i className="fas fa-exclamation-triangle" />
              <span>
                {deleteConfirm.kind === 'doctor'
                  ? 'The doctor profile and linked user account will be removed, and this person will no longer be able to log in. Their past appointments and reports are kept.'
                  : 'This account will be removed and the user will no longer be able to log in. Their past appointments and reports are kept.'}
              </span>
            </div>
            <AccountEvidence
              evidence={evidence}
              loading={evidenceLoading}
              error={evidenceError}
              onRetry={() => loadEvidence(deleteConfirm.userId)}
              actionLabel={auditActionLabel}
              auditStatusClass={auditStatusClass}
            />
            <ReasonSelect
              label="Deletion Reason"
              options={(accountReasons.adminDelete || {})[deleteConfirm.role] || []}
              choice={deleteReason}
              custom={deleteCustomReason}
              onChoiceChange={(value) => { setDeleteReason(value); setDeleteError(''); }}
              onCustomChange={(value) => { setDeleteCustomReason(value); setDeleteError(''); }}
              placeholder="Select a deletion reason"
              error={deleteError}
            />
            <div className="modal-actions">
              <button className="btn btn-outline" disabled={deleteLoading} onClick={() => setDeleteConfirm(null)}>Cancel</button>
              <button className="btn btn-danger" disabled={deleteLoading || evidenceLoading || !evidence} onClick={runDelete}>
                {deleteLoading ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {restoreConfirm && (
        <div className="modal-overlay" onClick={() => { if (!restoreLoading) setRestoreConfirm(null); }}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <h3>
              <i className="fas fa-undo-alt" style={{ color: 'var(--success)' }} />
              Confirm Restore
            </h3>
            <p>
              Are you sure you want to <strong>restore</strong>{' '}
              {restoreConfirm.kind === 'doctor' ? 'the doctor account of' : 'the account of'} <strong>{restoreConfirm.name}</strong>?
            </p>
            <div className="alert alert-info">
              <i className="fas fa-info-circle" />
              <span>
                {restoreConfirm.kind === 'doctor'
                  ? 'The doctor profile will be restored and the linked user account will be able to log in again.'
                  : 'The account will be able to log in again and its history will remain available.'}
              </span>
            </div>
            <div className="form-group">
              <label>Restore Note (optional)</label>
              <textarea
                rows="3"
                placeholder="Add a note for the audit log..."
                value={restoreNote}
                onChange={(e) => setRestoreNote(e.target.value)}
              />
            </div>
            <div className="modal-actions">
              <button className="btn btn-outline" disabled={restoreLoading} onClick={() => setRestoreConfirm(null)}>Cancel</button>
              <button className="btn btn-success" disabled={restoreLoading} onClick={runRestore}>
                {restoreLoading ? 'Restoring...' : 'Yes, Restore'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;