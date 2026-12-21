import React from 'react';

export default function ConfidenceDots({ confidence, games, className = '' }) {
  const level = confidence?.level || (games >= 6 ? 'HIGH' : games >= 3 ? 'MED' : 'LOW');
  const dots = confidence?.dots || (level === 'HIGH' ? 3 : level === 'MED' ? 2 : 1);
  const label = confidence?.label || (level === 'HIGH' ? 'High' : level === 'MED' ? 'Med' : 'Low');
  const sampleText = games !== undefined ? `${label} confidence (${games} ${games === 1 ? 'map' : 'maps'})` : `${label} confidence`;

  const activeColor =
    level === 'HIGH' ? 'bg-[#10b981]' : level === 'MED' ? 'bg-[#f5b700]' : 'bg-[#7d90a6]';

  return (
    <span
      className={`inline-flex items-center gap-0.5 shrink-0 ${className}`}
      title={sampleText}
      aria-label={sampleText}
    >
      {[1, 2, 3].map(n => (
        <span
          key={n}
          className={`w-1.5 h-1.5 rounded-full ${n <= dots ? activeColor : 'bg-[#223046]'}`}
        />
      ))}
    </span>
  );
}
