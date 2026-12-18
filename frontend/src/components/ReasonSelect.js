import React from 'react';

const OTHER = 'Other';

const ReasonSelect = ({
  label,
  options = [],
  choice,
  custom,
  onChoiceChange,
  onCustomChange,
  allowEmpty,
  placeholder,
  emptyLabel = 'No note',
  error,
}) => (
  <div className="form-group">
    <label className={allowEmpty ? '' : 'required'}>{label}</label>
    <select value={choice} onChange={(e) => onChoiceChange(e.target.value)}>
      <option value="">{allowEmpty ? emptyLabel : (placeholder || 'Select a reason')}</option>
      {options.map((option) => (
        <option key={option} value={option}>{option}</option>
      ))}
      <option value={OTHER}>{OTHER}</option>
    </select>
    {choice === OTHER && (
      <textarea
        rows="3"
        placeholder="Write your reason..."
        value={custom}
        onChange={(e) => onCustomChange(e.target.value)}
      />
    )}
    {error && <p className="field-error">{error}</p>}
  </div>
);

export default ReasonSelect;
