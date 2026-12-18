import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { applicationAPI, doctorAPI, supportAPI } from '../services/api';
import ContactAdmin, { SupportDetails, DEFAULT_SUPPORT } from '../components/ContactAdmin';

const ApplyDoctor = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ specialization: '', registrationNo: '', fees: '', experience: '', qualifications: '', availableDays: [] });
  const [application, setApplication] = useState(null);
  const [doctorProfile, setDoctorProfile] = useState(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [support, setSupport] = useState(DEFAULT_SUPPORT);

  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  useEffect(() => {
    fetchData();
  }, [user]);

  useEffect(() => {
    supportAPI.getContact()
      .then(({ data }) => setSupport(data))
      .catch(() => setSupport(DEFAULT_SUPPORT));
  }, []);

  const fetchData = async () => {
    try {
      const [appRes, drRes] = await Promise.allSettled([
        applicationAPI.getMyApplication(),
        doctorAPI.getMyProfile(),
      ]);
      if (appRes.status === 'fulfilled') {
        setApplication(appRes.value.data);
        if (appRes.value.data.specialization) {
          setForm({
            specialization: appRes.value.data.specialization || '',
            registrationNo: appRes.value.data.registrationNo || '',
            fees: appRes.value.data.fees || '',
            experience: appRes.value.data.experience || '',
            qualifications: appRes.value.data.qualifications || '',
            availableDays: appRes.value.data.availableDays || [],
          });
        }
      }
      if (drRes.status === 'fulfilled' && drRes.value.data) {
        setDoctorProfile(drRes.value.data);
      }
    } catch {  }
  };

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const toggleDay = (day) => {
    setForm((prev) => ({
      ...prev,
      availableDays: prev.availableDays.includes(day)
        ? prev.availableDays.filter((d) => d !== day)
        : [...prev.availableDays, day],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg('');
    setError('');
    setSaving(true);
    try {
      await applicationAPI.submit({
        ...form, fees: Number(form.fees), experience: Number(form.experience),
      });
      setMsg('Your doctor application is submitted successfully!');
      setTimeout(() => navigate('/'), 1500);
    } catch (err) {
      setError(err.response?.data?.message || 'Submission failed');
      setSaving(false);
    }
  };

  const isDoctor = user?.role === 'doctor' && doctorProfile?.isDoctor;

  if (isDoctor) {
    return (
      <div className="form-page">
        <div className="form-card doctor-profile-card">
          <div className="doctor-profile-header">
            <div className="doctor-profile-avatar"><i className="fas fa-user-md" /></div>
            <div className="doctor-profile-heading">
              <div className="doctor-profile-title">
                <h2>You are a Doctor</h2>
                <span className="status-active">Active</span>
              </div>
              <p>Dr. {user?.firstname} {user?.lastname} &middot; {doctorProfile.specialization}</p>
            </div>
          </div>
          <div className="doctor-profile-grid">
            <div className="doctor-profile-item">
              <span className="dp-label"><i className="fas fa-id-card" /> Registration No</span>
              <span className="dp-value">{doctorProfile.registrationNo || '-'}</span>
            </div>
            <div className="doctor-profile-item">
              <span className="dp-label"><i className="fas fa-briefcase-medical" /> Specialization</span>
              <span className="dp-value">{doctorProfile.specialization}</span>
            </div>
            <div className="doctor-profile-item">
              <span className="dp-label"><i className="fas fa-graduation-cap" /> Qualifications</span>
              <span className="dp-value">{doctorProfile.qualifications || '-'}</span>
            </div>
            <div className="doctor-profile-item">
              <span className="dp-label"><i className="fas fa-calendar-alt" /> Experience</span>
              <span className="dp-value">{doctorProfile.experience} years</span>
            </div>
            <div className="doctor-profile-item">
              <span className="dp-label"><i className="fas fa-rupee-sign" /> Consultation Fees</span>
              <span className="dp-value">₹{doctorProfile.fees}</span>
            </div>
            <div className="doctor-profile-item">
              <span className="dp-label"><i className="fas fa-clock" /> Available Days</span>
              <span className="dp-value">
                {doctorProfile.availableDays?.length ? (
                  <span className="day-chips">
                    {doctorProfile.availableDays.map((day) => <span key={day} className="day-chip">{day.slice(0, 3)}</span>)}
                  </span>
                ) : '-'}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="form-page">
      <div className="form-card">
        <div className="form-header">
          <i className="fas fa-stethoscope" />
          <h2>Apply as Doctor</h2>
          <p>Fill in your professional details</p>
        </div>

        {msg && <div className="alert alert-success">{msg}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        {application?.applicationStatus === 'pending' && (
          <div className="alert alert-info">Your application is currently <strong>pending</strong> approval.</div>
        )}
        {application?.applicationStatus === 'rejected' && (
          <div className="alert alert-error rejection-alert">
            <span className="reject-message">Your application was rejected. You can reapply with updated information.</span>
            {application.adminMessage && (
              <span className="reject-reason"><strong>Reason:</strong> {application.adminMessage}</span>
            )}
            <ContactAdmin
              defaultEmail={user?.email || ''}
              defaultName={user ? `${user.firstname || ''} ${user.lastname || ''}`.trim() : ''}
              support={support}
              label="Ask the Admin"
              className="btn btn-outline btn-sm"
              onSent={(message) => setMsg(message)}
            />
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="required">Medical Registration No</label>
            <input type="text" name="registrationNo" value={form.registrationNo} onChange={handleChange} required placeholder="e.g., PMC-123456" />
          </div>
          <div className="form-group">
            <label className="required">Specialization</label>
            <input type="text" name="specialization" value={form.specialization} onChange={handleChange} required placeholder="e.g., Cardiologist" />
          </div>
          <div className="form-group">
            <label>Qualifications</label>
            <textarea name="qualifications" value={form.qualifications} onChange={handleChange} rows="3" placeholder="MD, MBBS, etc." />
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Experience (years)</label>
              <input type="number" name="experience" value={form.experience} onChange={handleChange} placeholder="5" />
            </div>
            <div className="form-group">
              <label className="required">Consultation Fees (₹)</label>
              <input type="number" name="fees" value={form.fees} onChange={handleChange} required placeholder="100" />
            </div>
          </div>
          <div className="form-group">
            <label>Available Days</label>
            <div className="day-checkboxes">
              {DAYS.map((day) => (
                <label key={day} className="day-checkbox">
                  <input type="checkbox" checked={form.availableDays.includes(day)} onChange={() => toggleDay(day)} />
                  <span>{day}</span>
                </label>
              ))}
            </div>
          </div>
          <button type="submit" className="btn btn-primary btn-block" disabled={saving || application?.applicationStatus === 'pending'}>
            {saving ? 'Submitting...' : application?.applicationStatus === 'rejected' ? 'Reapply' : application?.applicationStatus === 'pending' ? 'Pending Approval' : 'Submit Application'}
          </button>
        </form>

        <div className="support-help-block">
          <div>
            <strong>Need help?</strong>
            <p>If your doctor profile was removed or you need help with an application, contact the admin team.</p>
            <SupportDetails support={support} />
          </div>
          <ContactAdmin
            defaultEmail={user?.email || ''}
            defaultName={user ? `${user.firstname || ''} ${user.lastname || ''}`.trim() : ''}
            support={support}
            label="Contact Admin"
            className="btn btn-outline btn-sm"
            onSent={(message) => setMsg(message)}
          />
        </div>
      </div>
    </div>
  );
};

export default ApplyDoctor;