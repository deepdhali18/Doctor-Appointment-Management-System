import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PasswordInput } from '../components/PasswordInput';
import ContactAdmin, { SupportDetails, DEFAULT_SUPPORT } from '../components/ContactAdmin';
import { supportAPI } from '../services/api';

const Login = () => {
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState(() => sessionStorage.getItem('authError') || '');
  const [notice, setNotice] = useState(() => sessionStorage.getItem('authNotice') || '');
  const [reactivation, setReactivation] = useState(null);
  const [blocked, setBlocked] = useState(null);
  const [reactivating, setReactivating] = useState(false);
  const [support, setSupport] = useState(DEFAULT_SUPPORT);
  const { login, reactivate } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    sessionStorage.removeItem('authError');
    sessionStorage.removeItem('authNotice');
    supportAPI.getContact()
      .then(({ data }) => setSupport(data))
      .catch(() => setSupport(DEFAULT_SUPPORT));
  }, []);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    if (reactivation) setReactivation(null);
    if (blocked) setBlocked(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setReactivation(null);
    setBlocked(null);
    try {
      await login(form.email, form.password);
      navigate('/');
    } catch (err) {
      const data = err.response?.data;
      if (data?.code === 'SELF_DEACTIVATED') {
        setReactivation({ message: data.message, reason: data.reason || '' });
      } else if (data?.code === 'ADMIN_DEACTIVATED' || data?.code === 'ACCOUNT_DELETED') {
        setBlocked({ code: data.code, message: data.message, reason: data.reason || '' });
      } else {
        setError(data?.message || 'Login failed');
      }
    }
  };

  const handleReactivate = async () => {
    setError('');
    setReactivating(true);
    try {
      await reactivate(form.email, form.password);
      navigate('/');
    } catch (err) {
      const data = err.response?.data;
      setReactivation(null);
      if (data?.code === 'ADMIN_DEACTIVATED' || data?.code === 'ACCOUNT_DELETED') {
        setBlocked({ code: data.code, message: data.message, reason: data.reason || '' });
      } else {
        setError(data?.message || 'Could not reactivate your account');
      }
    } finally {
      setReactivating(false);
    }
  };

  return (
    <div className="form-page">
      <div className="form-card">
        <div className="form-header">
          <i className="fas fa-sign-in-alt" />
          <h2>Welcome Back</h2>
          <p>Login to your account</p>
        </div>
        {error && <div className="alert alert-error">{error}</div>}
        {notice && <div className="alert alert-info">{notice}</div>}
        {blocked && (
          <div className={`alert support-blocked ${blocked.code === 'ACCOUNT_DELETED' ? 'alert-error' : 'alert-warning'}`}>
            <div>
              <p>
                <i className={`fas ${blocked.code === 'ACCOUNT_DELETED' ? 'fa-trash-alt' : 'fa-user-slash'}`} />
                {' '}{blocked.message}
              </p>
              {blocked.reason && <p className="status-note"><strong>Reason:</strong> {blocked.reason}</p>}
              <p className="status-note">
                Contact the admin team using the details below, or send a message and they will follow up.
              </p>
              <SupportDetails support={support} className="support-help" />
            </div>
            <ContactAdmin
              defaultEmail={form.email}
              support={support}
              label="Send a Message"
              className="btn btn-sm btn-primary"
              onSent={(message) => setNotice(message)}
            />
          </div>
        )}
        {reactivation && (
          <div className="alert alert-info reactivation-alert">
            <div>
              <p><i className="fas fa-pause-circle" /> {reactivation.message}</p>
              {reactivation.reason && <p className="status-note"><strong>Reason:</strong> {reactivation.reason}</p>}
              <p className="status-note">Your account was deactivated by you, so you can reactivate it now.</p>
            </div>
            <button type="button" className="btn btn-sm btn-success" disabled={reactivating} onClick={handleReactivate}>
              {reactivating ? 'Reactivating...' : 'Reactivate & Log In'}
            </button>
          </div>
        )}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="required"><i className="fas fa-envelope" /> Email</label>
            <input type="email" name="email" value={form.email} onChange={handleChange} required placeholder="Enter your email" />
          </div>
          <div className="form-group">
            <label className="required"><i className="fas fa-lock" /> Password</label>
            <PasswordInput
              name="password"
              value={form.password}
              onChange={handleChange}
              placeholder="Enter your password"
              show={showPass}
              toggleShow={() => setShowPass(!showPass)}
            />
          </div>
          <button type="submit" className="btn btn-primary btn-block">Login</button>
          <div style={{ textAlign: 'center', marginTop: '0.75rem' }}>
            <Link to="/forgot-password" style={{ fontSize: '0.8rem', color: 'var(--gray-500)' }}>Forgot Password?</Link>
          </div>
        </form>
        <p className="form-footer">
          Don't have an account? <Link to="/register">Register</Link>
        </p>
        <div className="login-support">
          <span>Trouble signing in?</span>
          <ContactAdmin
            defaultEmail={form.email}
            support={support}
            label="Contact Admin"
            className="btn btn-outline btn-sm"
            onSent={(message) => setNotice(message)}
          />
        </div>
      </div>
    </div>
  );
};

export default Login;
