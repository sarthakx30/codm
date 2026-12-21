import React, { useState, useMemo } from 'react';
import { compareTiers } from '../../engine/tierAnalytics';
import { ChevronUp, ChevronDown, ArrowRight, TrendingUp, TrendingDown } from 'lucide-react';

function fmtShortDate(iso = '') {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function OpponentList({ opponentList = [], onSelectOpponent }) {
  const [sortCol, setSortCol] = useState('tier');
  const [sortAsc, setSortAsc] = useState(true);
  const [expandedName, setExpandedName] = useState('');

  const handleSort = (col) => {
    if (sortCol === col) {
      setSortAsc(prev => !prev);
    } else {
      setSortCol(col);
      setSortAsc(col === 'tier' || col === 'name');
    }
  };

  const sortedList = useMemo(() => {
    if (!opponentList.length) return [];
    return [...opponentList].sort((a, b) => {
      let diff = 0;
      if (sortCol === 'tier') {
        diff = compareTiers(a.tier, b.tier);
        if (diff === 0) diff = b.played - a.played;
      } else if (sortCol === 'name') {
        diff = a.name.localeCompare(b.name);
      } else if (sortCol === 'played') {
        diff = a.played - b.played;
      } else if (sortCol === 'record') {
        diff = (a.winRate || 0) - (b.winRate || 0);
      } else if (sortCol === 'margin') {
        diff = (a.weightedMargin || 0) - (b.weightedMargin || 0);
      }
      return sortAsc ? diff : -diff;
    });
  }, [opponentList, sortCol, sortAsc]);

  if (!opponentList.length) {
    return (
      <div className="mb-5">
        <h2 className="text-lg font-display font-medium text-white tracking-wide mb-2">
          OPPONENTS
        </h2>
        <p className="text-xs text-[#8b95a5]">No opponents recorded yet.</p>
      </div>
    );
  }

  const renderSortIndicator = (col) => {
    if (sortCol !== col) return null;
    return sortAsc ? (
      <ChevronUp size={12} className="inline ml-0.5 text-[#e8b225]" />
    ) : (
      <ChevronDown size={12} className="inline ml-0.5 text-[#e8b225]" />
    );
  };

  return (
    <div className="mb-5">
      <div className="flex items-baseline justify-between mb-2.5">
        <h2 className="text-lg font-display font-medium text-white tracking-wide m-0">
          OPPONENTS ({opponentList.length})
        </h2>
        <span className="text-xs text-[#8b95a5]">
          Click a team for tier history
        </span>
      </div>

      <div className="overflow-x-auto glass-card">
        <table className="w-full text-left font-mono-num text-xs border-collapse min-w-[480px]">
          <thead>
            <tr className="border-b border-white/[0.06] text-[#8b95a5] select-none">
              <th onClick={() => handleSort('name')} className="py-2.5 px-4 font-medium cursor-pointer hover:text-white">
                Team {renderSortIndicator('name')}
              </th>
              <th onClick={() => handleSort('tier')} className="py-2.5 px-2 font-medium cursor-pointer hover:text-white">
                Tier {renderSortIndicator('tier')}
              </th>
              <th onClick={() => handleSort('played')} className="py-2.5 px-2 text-right font-medium cursor-pointer hover:text-white">
                Maps {renderSortIndicator('played')}
              </th>
              <th onClick={() => handleSort('record')} className="py-2.5 px-2 text-right font-medium cursor-pointer hover:text-white">
                Record {renderSortIndicator('record')}
              </th>
              <th onClick={() => handleSort('margin')} className="py-2.5 px-2 text-right font-medium cursor-pointer hover:text-white">
                Margin {renderSortIndicator('margin')}
              </th>
              <th className="py-2.5 px-4 text-right font-medium">Top Threat</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.045]">
            {sortedList.map(opp => {
              const isOpen = expandedName === opp.name;
              const movedUp = opp.tierChange === 'up';
              const movedDown = opp.tierChange === 'down';

              return (
                <React.Fragment key={opp.name}>
                  <tr
                    onClick={() => setExpandedName(isOpen ? '' : opp.name)}
                    className={`hover:bg-white/[0.03] transition-colors cursor-pointer ${isOpen ? 'bg-white/[0.03]' : ''}`}
                  >
                    <td className="py-2.5 px-4 font-display text-base font-medium text-white tracking-wide">
                      {opp.name}
                    </td>
                    <td className="py-2.5 px-2 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1">
                        <span className="text-[#e8b225] font-semibold">{opp.tier || '—'}</span>
                        {movedUp && (
                          <span
                            className="inline-flex items-center text-[10px] text-[#4ade80]"
                            title={`Climbed from ${opp.previousTier} to ${opp.tier}`}
                          >
                            <TrendingUp size={12} />
                          </span>
                        )}
                        {movedDown && (
                          <span
                            className="inline-flex items-center text-[10px] text-[#fb7185]"
                            title={`Dropped from ${opp.previousTier} to ${opp.tier}`}
                          >
                            <TrendingDown size={12} />
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-right text-[#e2e8f0]">{opp.played}</td>
                    <td className="py-2.5 px-2 text-right text-[#8b95a5]">
                      <span className="text-[#4ade80] font-medium">{opp.wins}</span>–
                      <span className="text-[#fb7185] font-medium">{opp.losses}</span>
                    </td>
                    <td className={`py-2.5 px-2 text-right font-semibold ${opp.weightedMargin >= 0 ? 'text-[#4ade80]' : 'text-[#fb7185]'}`}>
                      {opp.weightedMargin >= 0 ? `+${opp.weightedMargin}%` : `${opp.weightedMargin}%`}
                    </td>
                    <td className="py-2.5 px-4 text-right text-xs text-[#8b95a5]">
                      {opp.topThreat ? (
                        <span title={`${opp.topThreat.kd} K/D · ${opp.topThreat.avgImpact} avg impact`}>
                          <span className="text-white">{opp.topThreat.name}</span>{' '}
                          <span className="text-[#fb7185]">{opp.topThreat.kd}</span>
                        </span>
                      ) : '—'}
                    </td>
                  </tr>

                  {isOpen && (
                    <tr className="bg-black/20">
                      <td colSpan={6} className="px-4 py-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-2">
                            {/* Tier Progression Timeline */}
                            {opp.tierHistory && opp.tierHistory.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                <span className="text-[#8b95a5] mr-1">Tier timeline:</span>
                                {opp.tierHistory.map((step, i) => (
                                  <React.Fragment key={`${step.tier}-${i}`}>
                                    {i > 0 && <ArrowRight size={11} className="text-[#647082]" />}
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.05] text-white">
                                      <strong className="text-[#e8b225]">{step.tier}</strong>
                                      <span className="text-[#8b95a5]">
                                        {step.wins}–{step.losses}
                                        {step.from ? ` · ${fmtShortDate(step.from)}` : ''}
                                      </span>
                                    </span>
                                  </React.Fragment>
                                ))}
                              </div>
                            )}

                            {/* Cumulative Per-Tier Split (when played across 2+ tiers) */}
                            {opp.tierBreakdown && opp.tierBreakdown.length > 1 && (
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#8b95a5]">
                                <span>By tier faced:</span>
                                {opp.tierBreakdown.map(tb => (
                                  <span key={tb.tier}>
                                    <strong className="text-[#cbd5e1]">{tb.tier}</strong>{' '}
                                    <span className="text-[#4ade80]">{tb.wins}</span>–
                                    <span className="text-[#fb7185]">{tb.losses}</span>{' '}
                                    ({tb.weightedMargin >= 0 ? `+${tb.weightedMargin}%` : `${tb.weightedMargin}%`})
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          {onSelectOpponent && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectOpponent(opp.name);
                              }}
                              className="self-start sm:self-center shrink-0 px-3 py-1 rounded-full bg-[#e8b225]/12 hover:bg-[#e8b225]/22 text-[#f5c84c] text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              View Matches
                              <ArrowRight size={12} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
