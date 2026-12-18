import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api';
import { PasswordInput, PasswordStrength } from '../components/PasswordInput';

const ForgotPassword = () => {
  const [form, setForm] = useState({ email: '', newPassword: '', confirmPassword: '' });
  const [showPass, setShowPass] = useState({ newPassword: false, confirmPassword: false });
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    if (errors[e.target.name]) setErrors((prev) => ({ ...prev, [e.target.name]: '' }));
    if (e.target.name === 'newPassword' && errors.confirmPassword) {
      setErrors((prev) => ({ ...prev, confirmPassword: '' }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg('');
    setError('');
    const errs = {};
    if (form.newPassword !== form.confirmPassword) {
      errs.confirmPassword = 'Passwords do not match';
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true);
    try {
      await authAPI.forgotPassword({ email: form.email, newPassword: form.newPassword });
      setMsg('Password updated successfully! Redirecting to login...');
      setTimeout(() => navigate('/login'), 1500);
    } catch (err) {
      setError(err.response?.data?.message || 'Reset failed');
      setSaving(false);
    }
  };

  return (
    <div className="form-page">
      <div className="form-card">
        <div className="form-header">
          <i className="fas fa-key" />
          <h2>Forgot Password</h2>
          <p>Enter your email and new password</p>
        </div>
        {msg && <div className="alert alert-success">{msg}</div>}
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="required">Email</label>
            <input type="email" name="email" value={form.email} onChange={handleChange} required placeholder="Your registered email" />
          </div>
          <div className="form-group">
            <label className="required">New Password</label>
            <PasswordInput
              name="newPassword"
              value={form.newPassword}
              onChange={handleChange}
              placeholder="Min 6 characters"
              show={showPass.newPassword}
              toggleShow={() => setShowPass((prev) => ({ ...prev, newPassword: !prev.newPassword }))}
              minLength="6"
            />
            <div className="criteria-hint">
              <i className={`fas ${form.newPassword.length >= 6 ? 'fa-check-circle text-ok' : 'fa-circle fa-2xs'}`} /> At least 6 characters
            </div>
            <PasswordStrength value={form.newPassword} />
          </div>
          <div className="form-group">
            <label className="required">Confirm New Password</label>
            <PasswordInput
              name="confirmPassword"
              value={form.confirmPassword}
              onChange={handleChange}
              placeholder="Re-enter new password"
              show={showPass.confirmPassword}
              toggleShow={() => setShowPass((prev) => ({ ...prev, confirmPassword: !prev.confirmPassword }))}
            />
            {errors.confirmPassword && <p className="field-error">{errors.confirmPassword}</p>}
          </div>
          <button type="submit" className="btn btn-primary btn-block" disabled={saving}>
            {saving ? 'Resetting...' : 'Reset Password'}
          </button>
        </form>
        <p className="form-footer">
          Remember your password? <Link to="/login">Login</Link>
        </p>
      </div>
    </div>
  );
};

export default ForgotPassword;