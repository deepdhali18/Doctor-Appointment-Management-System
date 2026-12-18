import React, { useState } from 'react';
import { supportAPI } from '../services/api';

export const DEFAULT_SUPPORT = {
  email: 'support@doctorapp.com',
  phone: '',
  hours: 'Monday to Friday, 9:00 AM - 6:00 PM',
};

export const SupportDetails = ({ support, className = '' }) => {
  const info = support || DEFAULT_SUPPORT;
  const items = [];
  if (info.email) {
    items.push(
      <span key="email">
        <i className="fas fa-envelope" />
        <a href={`mailto:${info.email}`}>{info.email}</a>
      </span>
    );
  }
  if (info.phone) {
    items.push(
      <span key="phone">
        <i className="fas fa-phone" />
        <a href={`tel:${info.phone}`}>{info.phone}</a>
      </span>
    );
  }
  if (info.hours) {
    items.push(
      <span key="hours">
        <i className="fas fa-clock" />
        {info.hours}
      </span>
    );
  }

  if (!items.length) return null;
  return <div className={`support-details ${className}`.trim()}>{items}</div>;
};

const ContactAdmin = ({
  defaultEmail = '',
  defaultName = '',
  label = 'Contact Admin',
  className = 'btn btn-outline btn-sm',
  support,
  onSent,
}) => {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', accountEmail: '', contact: '', message: '', website: '' });
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [sent, setSent] = useState('');
  const [saving, setSaving] = useState(false);

  const openModal = () => {
    setForm({ name: defaultName, accountEmail: defaultEmail, contact: '', message: '', website: '' });
    setFeedback({ type: '', text: '' });
    setSent('');
    setOpen(true);
  };

  const handleChange = (event) => {
    setForm((previous) => ({ ...previous, [event.target.name]: event.target.value }));
    if (feedback.text) setFeedback({ type: '', text: '' });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const { data } = await supportAPI.submitRequest({
        name: form.name,
        accountEmail: form.accountEmail,
        contact: form.contact,
        message: form.message,
        website: form.website,
      });
      setFeedback({ type: 'success', text: data.message });
      setForm((previous) => ({ ...previous, contact: '', message: '' }));
      setOpen(false);
      setSent(data.message);
      if (onSent) onSent(data.message);
    } catch (error) {
      setFeedback({ type: 'error', text: error.response?.data?.message || 'Could not send your message. Please try again.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button type="button" className={className} onClick={openModal}>
        <i className="fas fa-life-ring" /> {label}
      </button>
      {sent && !onSent && (
        <div className="alert alert-success support-sent" role="status">{sent}</div>
      )}
      {open && (
        <div className="modal-overlay">
          <div className="modal-box support-modal">
            <h3><i className="fas fa-life-ring" /> Contact Admin</h3>
            <p>Send a message to the admin team. They will reply using the contact details you provide.</p>
            <SupportDetails support={support} />
            {feedback.text && (
              <div className={`alert ${feedback.type === 'success' ? 'alert-success' : 'alert-error'}`}>
                {feedback.text}
              </div>
            )}
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="required">Your Name</label>
                <input
                  type="text"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  required
                  minLength="2"
                  maxLength="80"
                  placeholder="Your full name"
                />
              </div>
              <div className="form-group">
                <label className="required">Account Email</label>
                <input
                  type="email"
                  name="accountEmail"
                  value={form.accountEmail}
                  onChange={handleChange}
                  required
                  placeholder="Email used for your account"
                />
              </div>
              <div className="form-group">
                <label>Other Contact Details (optional)</label>
                <input
                  type="text"
                  name="contact"
                  value={form.contact}
                  onChange={handleChange}
                  maxLength="120"
                  placeholder="Phone number or another email"
                />
              </div>
              <div className="form-group">
                <label className="required">Message</label>
                <textarea
                  name="message"
                  value={form.message}
                  onChange={handleChange}
                  required
                  minLength="10"
                  maxLength="1000"
                  rows="4"
                  placeholder="Describe your issue, blocked account, or restore request"
                />
              </div>
              <div className="support-honeypot" aria-hidden="true">
                <label>Website</label>
                <input type="text" name="website" value={form.website} onChange={handleChange} tabIndex="-1" autoComplete="off" />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-outline" onClick={() => setOpen(false)}>Close</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Sending...' : 'Send Message'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default ContactAdmin;
