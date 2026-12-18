import React, { useId } from 'react';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const formatMonthLabel = (value) => {
  if (!value || !/^\d{4}-\d{2}$/.test(value)) return value || '';
  const [year, month] = value.split('-');
  return `${MONTHS[Number(month) - 1]} ${year}`;
};

export const DonutChart = ({ data = [], centerLabel = 'Total', centerValue, emptyText = 'No data yet' }) => {
  const total = data.reduce((sum, item) => sum + (Number(item.value) || 0), 0);
  let cursor = 0;
  const segments = data
    .filter((item) => Number(item.value) > 0)
    .map((item) => {
      const start = (cursor / total) * 100;
      cursor += Number(item.value);
      const end = (cursor / total) * 100;
      return `${item.color} ${start}% ${end}%`;
    });
  const background = segments.length
    ? `conic-gradient(${segments.join(', ')})`
    : 'conic-gradient(var(--gray-200) 0% 100%)';

  if (!data.length) {
    return <p className="chart-empty">{emptyText}</p>;
  }

  return (
    <div className="donut-layout">
      <div className="donut-wrap">
        <div className="donut-chart" style={{ background }} role="img" aria-label={`${centerLabel} chart`}>
          <div className="donut-hole">
            <strong>{centerValue ?? total}</strong>
            <span>{centerLabel}</span>
          </div>
        </div>
      </div>
      <div className="donut-legend">
        {data.map((item) => (
          <div className="donut-legend-row" key={item.label}>
            <span className="legend-dot" style={{ background: item.color }} />
            <span className="legend-name">{item.label}</span>
            <span className="legend-value">{item.value}</span>
            <span className="legend-percent">{total ? `${Math.round((item.value / total) * 100)}%` : '0%'}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ActivityLineChart = ({ labels = [], series = [], emptyText = 'No activity data yet' }) => {
  const uniqueId = useId().replace(/:/g, '');
  const width = 560;
  const height = 260;
  const padding = { top: 20, right: 20, bottom: 46, left: 42 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;

  if (!labels.length || !series.length) {
    return <p className="chart-empty">{emptyText}</p>;
  }

  const rawMax = Math.max(0, ...series.flatMap((item) => item.values));
  const max = Math.max(4, Math.ceil(rawMax / 4) * 4);
  const stepX = labels.length > 1 ? plotWidth / (labels.length - 1) : 0;
  const tickValues = [0, 1, 2, 3, 4].map((step) => (max / 4) * step);
  const pointFor = (value, index) => [
    padding.left + index * stepX,
    padding.top + plotHeight - (value / max) * plotHeight,
  ];

  return (
    <div className="line-chart-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} className="line-chart" role="img" aria-label="Monthly activity trend">
        <defs>
          {series.map((item, index) => (
            <linearGradient key={item.name} id={`${uniqueId}-area-${index}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={item.color} stopOpacity="0.26" />
              <stop offset="100%" stopColor={item.color} stopOpacity="0.01" />
            </linearGradient>
          ))}
        </defs>
        {tickValues.map((tick) => {
          const y = padding.top + plotHeight - (tick / max) * plotHeight;
          return (
            <g key={tick}>
              <line
                x1={padding.left}
                x2={width - padding.right}
                y1={y}
                y2={y}
                stroke="var(--gray-200)"
                strokeDasharray="3 5"
              />
              <text x={padding.left - 9} y={y + 4} textAnchor="end" className="line-axis-label">
                {Math.round(tick)}
              </text>
            </g>
          );
        })}
        {labels.map((label, index) => (
          <text
            key={`${label}-${index}`}
            x={padding.left + index * stepX}
            y={height - 14}
            textAnchor="middle"
            className="line-axis-label"
          >
            {label}
          </text>
        ))}
        {series.map((item, index) => {
          const points = item.values.map((value, valueIndex) => pointFor(value, valueIndex));
          const linePath = points
            .map((point, pointIndex) => `${pointIndex === 0 ? 'M' : 'L'} ${point[0]} ${point[1]}`)
            .join(' ');
          const areaPath = `M ${points[0][0]} ${padding.top + plotHeight} L ${points
            .map((point) => `${point[0]} ${point[1]}`)
            .join(' L ')} L ${points[points.length - 1][0]} ${padding.top + plotHeight} Z`;
          return (
            <g key={item.name}>
              <path d={areaPath} fill={`url(#${uniqueId}-area-${index})`} />
              <path d={linePath} fill="none" stroke={item.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
              {points.map((point, pointIndex) => (
                <circle
                  key={`${item.name}-${pointIndex}`}
                  cx={point[0]}
                  cy={point[1]}
                  r="3.5"
                  fill="var(--white)"
                  stroke={item.color}
                  strokeWidth="2.5"
                />
              ))}
            </g>
          );
        })}
      </svg>
      <div className="chart-legend">
        {series.map((item) => (
          <span className="chart-legend-item" key={item.name}>
            <span className="legend-dot" style={{ background: item.color }} />
            {item.name}
          </span>
        ))}
      </div>
    </div>
  );
};

export const HorizontalBarChart = ({ data = [], emptyText = 'No data yet', showRank = false }) => {
  if (!data.length) {
    return <p className="chart-empty">{emptyText}</p>;
  }
  const max = Math.max(1, ...data.map((item) => item.value));

  return (
    <div className="hbar-list">
      {data.map((item, index) => (
        <div className="hbar-row" key={`${item.label}-${index}`}>
          <div className="hbar-meta">
            <span className="hbar-label">
              {showRank && <span className="hbar-rank">{index + 1}</span>}
              {item.label}
            </span>
            <strong>{item.value}</strong>
          </div>
          <div className="hbar-track">
            <div
              className="hbar-fill"
              style={{ width: `${(item.value / max) * 100}%`, background: item.color || 'var(--primary)' }}
            />
          </div>
        </div>
      ))}
    </div>
  );
};
