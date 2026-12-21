import React from 'react';
import { RadialGauge, TugOfWarBar } from '../common/Charts';

export default function TacticalIntel({
  slayMatrix,
  clutch,
  hpHillControl,
  scrimVsTourney,
  seriesIntel
}) {
  if (!slayMatrix || !clutch) return null;

  const outslayTotal = slayMatrix.outslayedWon + slayMatrix.outslayedLost;
  const outslayedTotal = slayMatrix.underslayedWon + slayMatrix.underslayedLost;
  const totalSlay = outslayTotal + outslayedTotal;

  const winWhenOutslay = outslayTotal > 0 ? Math.round((slayMatrix.outslayedWon / outslayTotal) * 100) : 0;
  const throwRate = outslayTotal > 0 ? Math.round((slayMatrix.outslayedLost / outslayTotal) * 100) : 0;
  const stealRate = outslayedTotal > 0 ? Math.round((slayMatrix.underslayedWon / outslayedTotal) * 100) : 0;
  const lossWhenOutslayed = outslayedTotal > 0 ? Math.round((slayMatrix.underslayedLost / outslayedTotal) * 100) : 0;
  const pct = (v) => (totalSlay > 0 ? Math.round((v / totalSlay) * 100) : 0);

  const hasTies = (slayMatrix.evenWon || 0) + (slayMatrix.evenLost || 0) > 0;
  const { scrim, tournament } = scrimVsTourney || {};

  const quadrants = [
    {
      label: 'Out-Slay · Won',
      sub: 'Expected wins',
      count: slayMatrix.outslayedWon,
      ratio: outslayTotal ? `${winWhenOutslay}% closed` : '—',
      bar: winWhenOutslay,
      color: '#22c55e'
    },
    {
      label: 'Out-Slay · Lost',
      sub: 'Throws / OBJ losses',
      count: slayMatrix.outslayedLost,
      ratio: outslayTotal ? `${throwRate}% thrown` : '—',
      bar: throwRate,
      color: '#f59e0b'
    },
    {
      label: 'Out-Slayed · Won',
      sub: 'OBJ steals',
      count: slayMatrix.underslayedWon,
      ratio: outslayedTotal ? `${stealRate}% stolen` : '—',
      bar: stealRate,
      color: '#e8b225'
    },
    {
      label: 'Out-Slayed · Lost',
      sub: 'Outgunned losses',
      count: slayMatrix.underslayedLost,
      ratio: outslayedTotal ? `${lossWhenOutslayed}% lost` : '—',
      bar: lossWhenOutslayed,
      color: '#f43f5e'
    }
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Performance vs Result (all 4 win & loss outcomes) */}
      <div className="lg:col-span-7 glass-card p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-display font-medium text-white tracking-wide m-0">
              PERFORMANCE VS RESULT
            </h3>
            <p className="text-xs text-[#8b95a5] m-0 mt-0.5">
              Wins and losses compared against gunfight differential
            </p>
          </div>
          <span className="text-xs font-medium text-[#8b95a5] shrink-0">
            {totalSlay} maps
          </span>
        </div>

        {/* 2x2 Wins & Losses Outcome Grid (borderless tinted washes) */}
        <div className="grid grid-cols-2 gap-3">
          {quadrants.map(q => (
            <div key={q.label} className="glass-card-subtle p-3.5 space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs text-[#cbd5e1] font-medium truncate">{q.label}</span>
                <span className="text-2xl font-display font-medium leading-none" style={{ color: q.color }}>
                  {q.count}
                </span>
              </div>
              <div className="h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{ width: `${q.bar}%`, backgroundColor: q.color }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-[#8b95a5]">
                <span className="truncate">{q.sub}</span>
                <span className="font-medium shrink-0 ml-1">{q.ratio}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Stacked proportional outcome bar */}
        <div className="flex h-2.5 rounded-full overflow-hidden bg-white/[0.05] gap-0.5">
          {quadrants.map(q =>
            q.count > 0 ? (
              <div
                key={q.label}
                className="transition-all duration-700"
                style={{ width: `${pct(q.count)}%`, backgroundColor: q.color }}
                title={`${q.label}: ${q.count}`}
              />
            ) : null
          )}
        </div>

        {hasTies && (
          <p className="text-xs text-[#647082] m-0">
            Even kills: {slayMatrix.evenWon}W – {slayMatrix.evenLost}L
          </p>
        )}

        {hpHillControl && hpHillControl.games > 0 && (
          <div className="pt-4 border-t border-white/[0.06]">
            <TugOfWarBar
              label={`Avg Hardpoint Hill Time · ${hpHillControl.games} HP`}
              us={hpHillControl.avgUs}
              them={hpHillControl.avgThem}
              unit="s"
              colorUs="#22c55e"
              colorThem="#f43f5e"
            />
          </div>
        )}
      </div>

      {/* Right: Clutch Ring + Series Rhythm + Scrim vs Tourney */}
      <div className="lg:col-span-5 glass-card p-6 flex flex-col justify-between gap-5">
        <div className="flex items-center gap-5">
          <RadialGauge
            value={clutch.pctNum || 0}
            size={88}
            stroke={7}
            color={clutch.pctNum >= 55 ? '#22c55e' : '#e8b225'}
            label={clutch.pct}
            sublabel="CLUTCH"
          />
          <div className="space-y-1.5 text-sm">
            <div className="text-white font-display font-medium text-lg leading-none mb-2">
              SERIES RHYTHM
            </div>
            <div className="flex items-center justify-between gap-6 text-[#8b95a5]">
              <span>Opener (M1)</span>
              <span className="text-white font-medium">{seriesIntel?.opener?.pct || 'N/A'}</span>
            </div>
            <div className="flex items-center justify-between gap-6 text-[#8b95a5]">
              <span>Decider</span>
              <span className="text-white font-medium">{seriesIntel?.closer?.pct || 'N/A'}</span>
            </div>
            <div className="flex items-center justify-between gap-6 text-[#8b95a5]">
              <span>Bounce-back</span>
              <span className="text-white font-medium">{seriesIntel?.bounceBack?.pct || 'N/A'}</span>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-white/[0.06] space-y-3">
          <div className="text-xs text-[#8b95a5]">Scrim vs Tournament · Tier-Wt Win%</div>
          {[
            ['Scrims', scrim, '#e8b225'],
            ['Tournaments', tournament, '#22c55e']
          ].map(([label, item, col]) => (
            <div key={label} className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-[#e2e8f0] font-medium">{label}</span>
                <span className="text-[#8b95a5]">
                  {item ? `${item.weightedWinRate}% · ${item.wins}–${item.losses}` : '—'}
                </span>
              </div>
              <div className="h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{ width: `${item ? item.weightedWinRate : 0}%`, backgroundColor: col }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
