import React, { useMemo, useState } from 'react';
import Sparkline from './Sparkline';
import DivergenceBar from './DivergenceBar';
import ConfidenceDots from '../common/ConfidenceDots';
import { RadarChart, TrendAreaChart } from '../common/Charts';
import { getPlayerMapBreakdown, getPlayerMapHighlights } from '../../engine/playerAnalytics';
import { THEME_CLASSES } from '../../config/theme';
import { ChevronDown } from 'lucide-react';

function buildRadarValues(p) {
  return [
    Math.min(100, Math.round((p.killShare || 0) * 3.4)),
    Math.min(100, Math.round((p.hpGames > 0 ? p.objShare : p.scoreShare || 0) * 2.4)),
    Math.min(100, Math.round(Math.max(0, 100 - (p.deathShare || 20) * 2.4))),
    Math.min(100, Math.round((p.assistShare || 0) * 3.2)),
    Math.min(100, Math.round(((p.impact || 0) / 130) * 100))
  ];
}

const RADAR_AXES = ['SLAY', 'OBJ', 'SURV', 'SUP', 'IMP'];

export default function PlayerCardsGrid({
  players = [],
  matches = [],
  highlightedPlayer = ''
}) {
  const [expandedSet, setExpandedSet] = useState(() =>
    highlightedPlayer ? new Set([highlightedPlayer]) : new Set()
  );

  const breakdownsByPlayer = useMemo(() => {
    const map = {};
    players.forEach(p => {
      const breakdown = getPlayerMapBreakdown(matches, p.name);
      map[p.name] = {
        breakdown,
        highlights: getPlayerMapHighlights(breakdown)
      };
    });
    return map;
  }, [players, matches]);

  const toggleExpand = (name) => {
    setExpandedSet(prev => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  if (!players.length) {
    return <p className="text-xs text-[#7d90a6] font-mono-num">No players match the current filters.</p>;
  }

  const teamBaseline = [68, 48, 52, 64, 72];

  return (
    <div className="space-y-3 mb-6">
      {players.map(p => {
        const isExpanded = expandedSet.has(p.name) || highlightedPlayer === p.name;
        const { breakdown, highlights } = breakdownsByPlayer[p.name] || { breakdown: [], highlights: {} };
        const roleInfo = p.roleInfo || { role: p.roleTag, reason: '', confidence: { level: 'LOW', dots: 1 } };
        const formPos = (p.formDelta ?? 0) >= 0;
        const sparkColor =
          p.formDelta === null ? '#f5b700' : p.formDelta >= 3 ? '#10b981' : p.formDelta <= -3 ? '#ff334b' : '#f5b700';

        const trendData = (p.trend || []).map((val, idx) => ({
          value: val,
          label: `Match ${idx + 1}`,
          sublabel: 'Impact',
          color: val >= p.impact ? '#10b981' : '#f5b700'
        }));

        const consistencyStyle =
          p.consistency?.label === 'LOCKED IN'
            ? THEME_CLASSES.badgeWin
            : p.consistency?.label === 'SWINGY'
            ? THEME_CLASSES.badgeLoss
            : THEME_CLASSES.badgeNeutral;

        return (
          <div
            key={p.name}
            className="glass-card overflow-hidden transition-all hover:border-white/15"
          >
            {/* Simple, airy default card */}
            <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap mb-1.5">
                  <span className="text-2xl sm:text-3xl font-semibold font-display text-white tracking-wide leading-none">
                    {p.name}
                  </span>
                  <span
                    className={`text-[10px] font-medium px-2 py-0.5 rounded-full border inline-flex items-center gap-1.5 ${
                      roleInfo.role === 'Unproven' ? THEME_CLASSES.badgeNeutral : THEME_CLASSES.badgeGold
                    }`}
                    title={roleInfo.reason}
                  >
                    {roleInfo.role}
                    <ConfidenceDots confidence={roleInfo.confidence} games={p.games} />
                  </span>
                  {p.specialist && (
                    <span
                      className="text-[10px] font-medium px-2 py-0.5 rounded-full border border-[#22c55e]/30 bg-[#22c55e]/10 text-[#4ade80]"
                      title={p.specialist.reason}
                    >
                      {p.specialist.tag}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3 text-[11px] font-mono-num text-[#7d90a6] flex-wrap">
                  <span>{p.games} maps · {Math.round(p.win)}% WR</span>
                  {p.formDelta !== null && (
                    <span className={formPos ? 'text-[#10b981] font-bold' : 'text-[#ff334b] font-bold'}>
                      L5 {formPos ? `+${p.formDelta}` : p.formDelta}
                    </span>
                  )}
                  {highlights.best && (
                    <span className="text-[#10b981]">★ {highlights.best.map}</span>
                  )}
                </div>
              </div>

              {/* 3 Hero Numbers + Sparkline + Expand */}
              <div className="flex items-center justify-between sm:justify-end gap-5 shrink-0">
                <div className="flex items-center gap-5 font-mono-num">
                  <div className="text-right">
                    <div className="text-[9px] text-[#7d90a6] uppercase">K/D</div>
                    <div className="text-xl font-semibold text-white">{p.kd.toFixed(2)}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[9px] text-[#7d90a6] uppercase">Impact</div>
                    <div className="text-xl font-semibold text-[#f5b700]">{Math.round(p.impact)}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[9px] text-[#7d90a6] uppercase">
                      {p.hpGames > 0 ? 'OBJ%' : 'Kill%'}
                    </div>
                    <div className="text-xl font-semibold text-white">
                      {p.hpGames > 0 ? `${Math.round(p.objShare)}%` : `${Math.round(p.killShare)}%`}
                    </div>
                  </div>
                </div>

                <div className="hidden md:block">
                  <Sparkline points={p.trend} strokeColor={sparkColor} />
                </div>

                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => toggleExpand(p.name)}
                  className="px-3 py-1.5 rounded-full bg-white/[0.045] hover:bg-[#e8b225]/15 text-[#cbd5e1] hover:text-[#f5c84c] text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-all"
                >
                  <span>{isExpanded ? 'Less' : 'More'}</span>
                  <ChevronDown
                    size={13}
                    className={`transition-transform duration-300 ${isExpanded ? 'rotate-180' : ''}`}
                  />
                </button>
              </div>
            </div>

            {/* Smooth Expandable Deep Analysis */}
            <div className="accordion-shell" data-open={isExpanded ? 'true' : 'false'}>
              <div className="accordion-inner">
                <div className="px-5 pb-5 pt-4 border-t border-white/[0.06] bg-black/20 space-y-5">
                {/* Summary Chips */}
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-num">
                  <span className="text-[#a0aec0]">
                    <strong className="text-[#f5b700]">Role:</strong> {roleInfo.reason}
                  </span>
                  {p.consistency?.label && p.consistency.label !== 'LOW DATA' && (
                    <span className={`text-[10px] font-display px-2 py-0.5 rounded-full border ${consistencyStyle}`}>
                      {p.consistency.label}
                    </span>
                  )}
                  {p.tierDiff !== null && (
                    <span className={`px-2 py-0.5 rounded-full bg-white/[0.05] font-bold ${p.tierDiff >= 0 ? 'text-[#10b981]' : 'text-[#ff334b]'}`}>
                      Big Game {p.tierDiff >= 0 ? `+${Math.round(p.tierDiff)}` : Math.round(p.tierDiff)}
                    </span>
                  )}
                  {p.withWithout?.delta !== null && p.withWithout.withoutGames >= 2 && (
                    <span className={`px-2 py-0.5 rounded-full bg-white/[0.05] ${p.withWithout.delta >= 0 ? 'text-[#10b981]' : 'text-[#ff334b]'}`}>
                      With/Without {p.withWithout.delta >= 0 ? `+${p.withWithout.delta}%` : `${p.withWithout.delta}%`}
                    </span>
                  )}
                  {highlights.worst && (
                    <span className="px-2 py-0.5 rounded-full bg-[#ff334b]/10 text-[#ff334b]">
                      ▼ {highlights.worst.map} {highlights.worst.delta}%
                    </span>
                  )}
                </div>

                {/* Charts Row: Radar + Impact Form Curve + Mode Split Bars */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
                  <div className="lg:col-span-4 glass-card-subtle p-3 text-center">
                    <div className="text-[10px] font-mono-num text-[#7d90a6] uppercase tracking-wider mb-1">
                      Role Radar (vs Team Avg)
                    </div>
                    <RadarChart
                      axes={RADAR_AXES}
                      size={200}
                      series={[
                        { name: 'Team', values: teamBaseline, color: '#64748b', fill: 'transparent', dashed: true },
                        { name: p.name, values: buildRadarValues(p), color: '#f5b700' }
                      ]}
                    />
                  </div>

                  <div className="lg:col-span-5 glass-card-subtle p-3.5">
                    <div className="text-[10px] font-mono-num text-[#7d90a6] uppercase tracking-wider mb-1">
                      Impact Form Curve
                    </div>
                    <TrendAreaChart
                      data={trendData}
                      height={150}
                      color={sparkColor}
                      formatValue={(v) => `${v} imp`}
                      emptyText="Need 2+ maps for impact trend."
                    />
                  </div>

                  <div className="lg:col-span-3 glass-card-subtle p-3.5 space-y-3">
                    <div className="text-[10px] font-mono-num text-[#7d90a6] uppercase tracking-wider">
                      Mode Split
                    </div>
                    {[
                      ['hardpoint', 'HP', '#f5b700'],
                      ['snd', 'S&D', '#10b981'],
                      ['control', 'CTL', '#ffd700']
                    ].map(([id, label, col]) => {
                      const ms = p.modeBreakdown?.[id];
                      const kdBar = ms ? Math.min(100, Math.round((ms.kd / 2.0) * 100)) : 0;
                      return (
                        <div key={id} className="space-y-1 text-[11px] font-mono-num">
                          <div className="flex justify-between">
                            <span className="text-white font-bold">{label}</span>
                            <span className="text-[#7d90a6]">
                              {ms ? `${ms.kd.toFixed(2)} KD (${ms.games}M)` : '—'}
                            </span>
                          </div>
                          <div className="h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${kdBar}%`, backgroundColor: col }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Map Breakdown Table */}
                {breakdown.length > 0 && (
                  <div className="overflow-x-auto pt-4 border-t border-white/[0.06]">
                    <table className="w-full text-left font-mono-num text-xs border-collapse min-w-[540px]">
                      <thead>
                        <tr className="border-b border-white/[0.08] text-[#7d90a6] text-[10px] uppercase">
                          <th className="py-2 px-2">Map - Mode</th>
                          <th className="py-2 px-2 text-center">Maps</th>
                          <th className="py-2 px-2 text-right">K/D (Team)</th>
                          <th className="py-2 px-2 text-center">Win %</th>
                          <th className="py-2 px-2 text-left">MER vs Squad</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.04]">
                        {breakdown.map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-white/[0.03]">
                            <td className="py-2 px-2">
                              <span className="text-white font-bold uppercase block">{row.map}</span>
                              <span className="text-[10px] text-[#60738a]">{row.mode}</span>
                            </td>
                            <td className="py-2 px-2 text-center text-[#cbd5e1]">{row.played}</td>
                            <td className="py-2 px-2 text-right">
                              <span className="text-white font-bold block">{row.kd}</span>
                              <span className="text-[10px] text-[#7d90a6]">tm {row.teamKd}</span>
                            </td>
                            <td className="py-2 px-2 text-center">
                              <span className={`font-bold ${row.winRate >= 60 ? 'text-[#10b981]' : row.winRate <= 40 ? 'text-[#ff334b]' : 'text-white'}`}>
                                {row.winRate}%
                              </span>
                            </td>
                            <td className="py-2 px-2">
                              <DivergenceBar
                                delta={row.delta}
                                rating={row.rating}
                                tag={row.tag}
                                componentDeltas={row.componentDeltas}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
