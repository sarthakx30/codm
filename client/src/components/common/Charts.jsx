import React, { useState } from 'react';

/**
 * Circular Radial Progress / Donut Ring
 */
export function RadialGauge({
  value = 0,
  size = 96,
  stroke = 8,
  color = '#10b981',
  trackColor = 'rgba(255,255,255,0.08)',
  label = '',
  sublabel = ''
}) {
  const pct = Math.max(0, Math.min(100, Number(value) || 0));
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={trackColor}
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{
            transition: 'stroke-dashoffset 0.6s ease',
            filter: `drop-shadow(0 0 6px ${color}66)`
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
        <span className="font-display font-medium text-white" style={{ fontSize: size * 0.29 }}>
          {label !== '' ? label : `${Math.round(pct)}%`}
        </span>
        {sublabel && (
          <span className="font-mono-num text-[#7d90a6] mt-0.5" style={{ fontSize: Math.max(9, size * 0.1) }}>
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Interactive Area / Line Chart for Trends (Weighted Margin %, Impact, Form)
 */
export function TrendAreaChart({
  data = [],
  height = 148,
  color = '#f5b700',
  zeroLine = false,
  formatValue = (v) => `${v}`,
  emptyText = 'Not enough data yet.'
}) {
  const [hoverIdx, setHoverIdx] = useState(null);

  if (!data || data.length < 2) {
    return (
      <div
        className="flex items-center justify-center text-xs font-mono-num text-[#5a6b82]"
        style={{ height }}
      >
        {emptyText}
      </div>
    );
  }

  const W = 520;
  const H = height;
  const padX = 14;
  const padY = 18;
  const innerW = W - padX * 2;
  const innerH = H - padY * 2;

  const values = data.map(d => Number(d.value) || 0);
  let minVal = Math.min(...values, zeroLine ? 0 : Infinity);
  let maxVal = Math.max(...values, zeroLine ? 0 : -Infinity);
  if (minVal === maxVal) {
    minVal -= 10;
    maxVal += 10;
  }
  const range = maxVal - minVal;

  const getX = (i) => padX + (i / (data.length - 1)) * innerW;
  const getY = (v) => padY + ((maxVal - v) / range) * innerH;

  const points = data.map((d, i) => ({ x: getX(i), y: getY(Number(d.value) || 0), ...d }));
  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const zeroY = zeroLine ? getY(0) : H - padY;
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${zeroY.toFixed(1)} L ${points[0].x.toFixed(1)} ${zeroY.toFixed(1)} Z`;

  const gradId = `trend-grad-${color.replace('#', '')}-${height}`;
  const activePoint = hoverIdx !== null ? points[hoverIdx] : null;

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full overflow-visible"
        style={{ height }}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.32" />
            <stop offset="100%" stopColor={color} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Subtle grid lines */}
        {[0.25, 0.5, 0.75].map(frac => (
          <line
            key={frac}
            x1={padX}
            x2={W - padX}
            y1={padY + innerH * frac}
            y2={padY + innerH * frac}
            stroke="rgba(255,255,255,0.05)"
            strokeWidth="1"
          />
        ))}

        {zeroLine && (
          <line
            x1={padX}
            x2={W - padX}
            y1={zeroY}
            y2={zeroY}
            stroke="rgba(255,255,255,0.22)"
            strokeDasharray="4 4"
            strokeWidth="1"
          />
        )}

        <path d={areaPath} fill={`url(#${gradId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={color}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {points.map((p, i) => {
          const dotColor = p.color || color;
          const isHovered = hoverIdx === i;
          return (
            <g key={i} onMouseEnter={() => setHoverIdx(i)} className="cursor-pointer">
              <circle cx={p.x} cy={p.y} r="10" fill="transparent" />
              <circle
                cx={p.x}
                cy={p.y}
                r={isHovered ? 5 : 2.8}
                fill={isHovered ? '#ffffff' : dotColor}
                stroke={dotColor}
                strokeWidth={isHovered ? 2.5 : 0}
              />
            </g>
          );
        })}
      </svg>

      {activePoint && (
        <div
          className="pointer-events-none absolute -top-1 bg-[#0b101b]/95 border border-white/15 px-2.5 py-1.5 rounded-lg text-[11px] font-mono-num shadow-xl z-20 whitespace-nowrap"
          style={{
            left: `${Math.min(Math.max((activePoint.x / W) * 100, 12), 88)}%`,
            transform: 'translate(-50%, -100%)'
          }}
        >
          <div className="font-bold text-white">{activePoint.label}</div>
          <div className="flex items-center gap-2 text-[10px]">
            <span style={{ color: activePoint.color || color }} className="font-bold">
              {formatValue(activePoint.value)}
            </span>
            {activePoint.sublabel && <span className="text-[#7d90a6]">{activePoint.sublabel}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Horizontal Diverging Bar Chart (centered at 0 for Weighted Margin % / Map Pool)
 */
export function DivergingBarChart({ items = [], onSelect, maxAbs = 50 }) {
  if (!items.length) return null;

  return (
    <div className="space-y-2">
      {items.map(item => {
        const val = Number(item.value) || 0;
        const clamped = Math.min(Math.abs(val), maxAbs);
        const pct = (clamped / maxAbs) * 50;
        const isPos = val >= 0;
        const barColor = item.color || (isPos ? '#10b981' : '#ff334b');

        return (
          <button
            key={item.key || item.label}
            type="button"
            onClick={() => onSelect && onSelect(item)}
            className={`w-full grid grid-cols-12 items-center gap-2 text-left py-1 px-1.5 rounded-md transition-colors ${
              onSelect ? 'hover:bg-white/[0.04] cursor-pointer' : ''
            }`}
          >
            <div className="col-span-4 sm:col-span-3 min-w-0">
              <span className="font-display font-medium text-sm text-white block truncate leading-tight">
                {item.label}
              </span>
              {item.sublabel && (
                <span className="font-mono-num text-[10px] text-[#7d90a6] block truncate">
                  {item.sublabel}
                </span>
              )}
            </div>

            <div className="col-span-6 sm:col-span-7 relative h-3 bg-white/[0.05] rounded-full overflow-hidden">
              <div className="absolute left-1/2 top-0 bottom-0 w-px bg-white/20 z-10" />
              <div
                className="absolute top-0 bottom-0 rounded-full transition-all duration-500"
                style={{
                  backgroundColor: barColor,
                  width: `${Math.max(pct, 1.5)}%`,
                  ...(isPos ? { left: '50%' } : { right: '50%' })
                }}
              />
            </div>

            <div className="col-span-2 text-right font-mono-num text-xs font-bold" style={{ color: barColor }}>
              {item.display || (val >= 0 ? `+${val}%` : `${val}%`)}
            </div>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Multi-Axis Radar / Spider Chart (for Player Roles & Head-to-Head Compare)
 */
export function RadarChart({
  axes = [],
  series = [],
  size = 240
}) {
  if (!axes.length || !series.length) return null;

  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.34;
  const count = axes.length;
  const angleStep = (2 * Math.PI) / count;

  const pt = (idx, frac) => {
    const angle = -Math.PI / 2 + idx * angleStep;
    return {
      x: cx + Math.cos(angle) * maxR * frac,
      y: cy + Math.sin(angle) * maxR * frac
    };
  };

  const ringLevels = [0.25, 0.5, 0.75, 1.0];

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="mx-auto block overflow-visible">
      {/* Grid rings */}
      {ringLevels.map(level => {
        const pts = axes.map((_, i) => pt(i, level));
        const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') + ' Z';
        return (
          <path
            key={level}
            d={d}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="1"
          />
        );
      })}

      {/* Spokes + labels */}
      {axes.map((label, i) => {
        const outer = pt(i, 1);
        const lbl = pt(i, 1.24);
        return (
          <g key={label}>
            <line x1={cx} y1={cy} x2={outer.x} y2={outer.y} stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
            <text
              x={lbl.x}
              y={lbl.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#94a3b8"
              fontSize="10"
              fontFamily="Share Tech Mono, monospace"
              fontWeight="500"
            >
              {label}
            </text>
          </g>
        );
      })}

      {/* Series polygons */}
      {series.map(s => {
        const pts = axes.map((_, i) => {
          const v = Math.max(0, Math.min(100, Number(s.values[i]) || 0)) / 100;
          return pt(i, v);
        });
        const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') + ' Z';
        return (
          <g key={s.name}>
            <path
              d={d}
              fill={s.fill || `${s.color}2e`}
              stroke={s.color}
              strokeWidth={s.dashed ? 1.5 : 2.2}
              strokeDasharray={s.dashed ? '4 3' : undefined}
            />
            {!s.dashed &&
              pts.map((p, i) => (
                <circle key={i} cx={p.x} cy={p.y} r="3" fill={s.color} />
              ))}
          </g>
        );
      })}
    </svg>
  );
}

/**
 * Clean Tug-of-War Split Bar (Us vs Enemy: Kills, Hill Time, etc.)
 */
export function TugOfWarBar({ label, us = 0, them = 0, unit = '', colorUs = '#10b981', colorThem = '#ff334b' }) {
  const total = Math.max(us + them, 1);
  const usPct = (us / total) * 100;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] font-mono-num">
        <span className="font-bold" style={{ color: us >= them ? colorUs : '#e2e8f0' }}>
          {us}{unit}
        </span>
        <span className="text-[10px] text-[#7d90a6] uppercase tracking-wider">{label}</span>
        <span className="font-bold" style={{ color: them > us ? colorThem : '#94a3b8' }}>
          {them}{unit}
        </span>
      </div>
      <div className="flex h-2 rounded-full overflow-hidden bg-white/[0.06] gap-0.5">
        <div
          className="h-full rounded-l-full transition-all duration-500"
          style={{ width: `${usPct}%`, backgroundColor: us >= them ? colorUs : '#64748b' }}
        />
        <div
          className="h-full rounded-r-full transition-all duration-500 flex-1"
          style={{ backgroundColor: them > us ? colorThem : '#334155' }}
        />
      </div>
    </div>
  );
}
