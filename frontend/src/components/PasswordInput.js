import React from 'react';

export const PasswordInput = ({ name, value, onChange, placeholder, show, toggleShow, minLength, required = true }) => (
  <div className="password-input-wrap">
    <input
      type={show ? 'text' : 'password'}
      name={name}
      value={value}
      onChange={onChange}
      required={required}
      placeholder={placeholder}
      minLength={minLength}
    />
    <button type="button" className="password-toggle" onClick={toggleShow} tabIndex="-1">
      <i className={`fas ${show ? 'fa-eye-slash' : 'fa-eye'}`} />
    </button>
  </div>
);

export const getPasswordStrength = (pwd) => {
  if (!pwd) return { score: 0, label: '', cls: '' };
  let score = 0;
  if (pwd.length >= 8) score++;
  if (pwd.length >= 6) score++;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score++;
  if (/\d/.test(pwd)) score++;
  if (/[^A-Za-z0-9]/.test(pwd)) score++;
  score = Math.min(score, 4);
  const map = [
    { label: 'Too weak', cls: 'weak' },
    { label: 'Weak', cls: 'weak' },
    { label: 'Fair', cls: 'fair' },
    { label: 'Good', cls: 'good' },
    { label: 'Strong', cls: 'strong' },
  ];
  return { score, label: map[score].label, cls: map[score].cls };
};

export const PasswordStrength = ({ value }) => {
  const strength = getPasswordStrength(value);
  return (
    <>
      {value && (
        <div className="strength-wrap">
          <div className="strength-bar">
            <div className={`strength-fill ${strength.cls}`} style={{ width: `${(strength.score / 4) * 100}%` }} />
          </div>
          <span className={`strength-label ${strength.cls}`}>{strength.label}</span>
        </div>
      )}
    </>
  );
};