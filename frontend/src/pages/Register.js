import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authAPI } from '../services/api';
import { PasswordInput, PasswordStrength } from '../components/PasswordInput';

const Register = () => {
  const [form, setForm] = useState({
    firstname: '', lastname: '', email: '', password: '', confirmPassword: '',
    role: '', age: '', gender: '', mobile: '', address: '',
  });
  const [showPass, setShowPass] = useState({ password: false, confirmPassword: false });
  const [errors, setErrors] = useState({});
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    if (errors[e.target.name]) setErrors((prev) => ({ ...prev, [e.target.name]: '' }));
    if (e.target.name === 'password' && errors.confirmPassword) {
      setErrors((prev) => ({ ...prev, confirmPassword: '' }));
    }
  };

  const validateEmail = (email) => {
    const str = email.trim();
    const at = str.lastIndexOf('@');
    if (at <= 0 || at === str.length - 1) return false;
    const local = str.slice(0, at);
    const domain = str.slice(at + 1).toLowerCase();
    if (!local) return false;
    const labels = domain.split('.');
    if (labels.length < 2 || labels.length > 3) return false;
    const provider = labels[0];
    const known = {
      gmail: ['com'],
      yahoo: ['com', 'in', 'co.in'],
      outlook: ['com', 'in'],
      hotmail: ['com'],
      icloud: ['com'],
      aol: ['com'],
      rediff: ['com'],
      live: ['com'],
      msn: ['com'],
      protonmail: ['com', 'me'],
      zoho: ['com'],
      fastmail: ['com'],
    };
    const tld = labels.slice(1).join('.');
    if (known[provider]) return known[provider].includes(tld);
    return labels.length === 2 && /^[a-zA-Z]{2,}$/.test(labels[1]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg('');
    setError('');
    const errs = {};
    if (form.password !== form.confirmPassword) {
      errs.confirmPassword = 'Passwords do not match';
    }
    if (!validateEmail(form.email)) {
      errs.email = 'Please enter a valid email address';
    }
    const mobileRegex = /^\+?\d{7,15}$/;
    if (!mobileRegex.test(form.mobile)) {
      errs.mobile = 'Please enter a valid phone number (7-15 digits, optional + prefix)';
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true);
    try {
      await authAPI.register(form);
      setMsg('Registration successful! Redirecting to login...');
      setTimeout(() => navigate('/login'), 1500);
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
      setSaving(false);
    }
  };

  return (
    <div className="form-page">
      <div className="form-card form-card-wide">
        <div className="form-header">
          <i className="fas fa-user-plus" />
          <h2>Create Account</h2>
          <p>Join us today</p>
        </div>
        {msg && <div className="alert alert-success">{msg}</div>}
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label className="required">First Name</label>
              <input type="text" name="firstname" value={form.firstname} onChange={handleChange} required placeholder="John" />
            </div>
            <div className="form-group">
              <label className="required">Last Name</label>
              <input type="text" name="lastname" value={form.lastname} onChange={handleChange} required placeholder="Doe" />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="required">Email</label>
              <input type="email" name="email" value={form.email} onChange={handleChange} required placeholder="john@example.com" />
              {errors.email && <p className="field-error">{errors.email}</p>}
            </div>
            <div className="form-group">
              <label className="required">Register as</label>
              <select name="role" value={form.role} onChange={handleChange} required>
                <option value="">Select role</option>
                <option value="user">User</option>
                <option value="doctor">Doctor (requires application approval)</option>
              </select>
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label className="required">Age</label>
              <input type="number" name="age" value={form.age} onChange={handleChange} required min="1" max="120" step="1" placeholder="30" />
            </div>
            <div className="form-group">
              <label className="required">Gender</label>
              <select name="gender" value={form.gender} onChange={handleChange} required>
                <option value="">Select</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>
          <div className="form-group">
            <label className="required">Mobile</label>
            <input type="tel" name="mobile" value={form.mobile} onChange={handleChange} required placeholder="+1234567890" pattern="^\+?\d{7,15}$" title="7-15 digits, optional + prefix" />
            {errors.mobile && <p className="field-error">{errors.mobile}</p>}
          </div>
          <div className="form-group">
            <label className="required">Address</label>
            <input type="text" name="address" value={form.address} onChange={handleChange} required placeholder="Your address" />
          </div>
          <div className="form-group">
            <label className="required">Password</label>
            <PasswordInput
              name="password"
              value={form.password}
              onChange={handleChange}
              placeholder="Min 6 characters"
              show={showPass.password}
              toggleShow={() => setShowPass((prev) => ({ ...prev, password: !prev.password }))}
              minLength="6"
            />
            <div className="criteria-hint">
              <i className={`fas ${form.password.length >= 6 ? 'fa-check-circle text-ok' : 'fa-circle fa-2xs'}`} /> At least 6 characters
            </div>
            <PasswordStrength value={form.password} />
          </div>
          <div className="form-group">
            <label className="required">Confirm Password</label>
            <PasswordInput
              name="confirmPassword"
              value={form.confirmPassword}
              onChange={handleChange}
              placeholder="Re-enter password"
              show={showPass.confirmPassword}
              toggleShow={() => setShowPass((prev) => ({ ...prev, confirmPassword: !prev.confirmPassword }))}
            />
            {errors.confirmPassword && <p className="field-error">{errors.confirmPassword}</p>}
          </div>
          <button type="submit" className="btn btn-primary btn-block" disabled={saving}>
            {saving ? 'Registering...' : 'Register'}
          </button>
        </form>
        <p className="form-footer">
          Already have an account? <Link to="/login">Login</Link>
        </p>
      </div>
    </div>
  );
};

export default Register;