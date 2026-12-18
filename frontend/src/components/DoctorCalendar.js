import React, { useState, useEffect } from 'react';
import API from '../services/api';

const fmt = (h) => {
  const hour = Math.floor(h);
  const min = (h % 1) * 60;
  const ampm = h < 12 ? 'AM' : 'PM';
  const disp = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  return `${disp}:${min === 0 ? '00' : '30'} ${ampm}`;
};

const ALL_SLOTS = Array.from({ length: 28 }, (_, i) => {
  const start = 8 + i * 0.5;
  const end = start + 0.5;
  return `${fmt(start)} - ${fmt(end)}`;
});

const todayString = () => {
  const now = new Date();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${m}-${d}`;
};

const slotStartDate = (dateStr, slot) => {
  const parts = String(dateStr).split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const match = String(slot).split(' - ')[0].match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (!match) return null;
  let h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  if (match[3].toUpperCase() === 'PM' && h !== 12) h += 12;
  if (match[3].toUpperCase() === 'AM' && h === 12) h = 0;
  return new Date(parts[0], parts[1] - 1, parts[2], h, m, 0, 0);
};

const DoctorCalendar = ({ doctorUserId, selectedDate, onSlotSelect, readOnly = false }) => {
  const [bookedSlots, setBookedSlots] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedDate || !doctorUserId) { setBookedSlots([]); return; }
    setLoading(true);
    API.get(`/appointments/doctor-slots?doctorUserId=${doctorUserId}&date=${selectedDate}`)
      .then((res) => setBookedSlots(res.data.bookedSlots || []))
      .catch(() => setBookedSlots([]))
      .finally(() => setLoading(false));
  }, [selectedDate, doctorUserId]);

  if (!selectedDate) return <p style={{ fontSize: '13px', color: '#888', marginTop: '8px' }}>Select a date to see availability</p>;

  return (
    <div style={{ marginTop: '12px' }}>
      {loading && <p style={{ fontSize: '13px', color: '#888' }}>Loading slots...</p>}
      {!loading && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: '6px' }}>
          {ALL_SLOTS.map((slot) => {
            const booked = bookedSlots.includes(slot);
            const start = slotStartDate(selectedDate, slot);
            const passed = selectedDate === todayString() && start && start.getTime() <= Date.now();
            const disabled = booked || passed;
            const background = booked ? '#fce4e4' : passed ? '#f1f5f9' : '#e8f5e9';
            const color = booked ? '#c62828' : passed ? '#94a3b8' : '#2e7d32';
            const border = booked ? '1px solid #ef9a9a' : passed ? '1px solid #e2e8f0' : '1px solid #a5d6a7';
            return (
              <div
                key={slot}
                onClick={() => !disabled && !readOnly && onSlotSelect && onSlotSelect(slot)}
                style={{
                  padding: '6px 8px', borderRadius: '6px', cursor: disabled || readOnly ? 'default' : 'pointer',
                  background, color,
                  textAlign: 'center', fontSize: '11px', fontWeight: 500,
                  border,
                  opacity: disabled ? 0.7 : 1,
                  transition: 'transform 0.15s',
                }}
                onMouseEnter={(e) => { if (!disabled && !readOnly) e.currentTarget.style.transform = 'scale(1.04)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}
              >
                {slot}
                {booked && <span style={{ display: 'block', fontSize: '10px', marginTop: '2px' }}>Booked</span>}
                {passed && !booked && <span style={{ display: 'block', fontSize: '10px', marginTop: '2px' }}>Passed</span>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default DoctorCalendar;
