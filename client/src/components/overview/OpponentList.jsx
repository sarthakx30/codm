import React, { useState, useMemo } from 'react';
import { compareTiers } from '../../engine/tierAnalytics';
import { ChevronUp, ChevronDown } from 'lucide-react';

export default function OpponentList({ opponentList = [], onSelectOpponent }) {
  const [sortCol, setSortCol] = useState('tier');
  const [sortAsc, setSortAsc] = useState(true);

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
        <h2 className="text-lg font-display text-white flex items-center gap-2 mb-2">
          <span className="w-1 h-3.5 bg-[#f5b700] inline-block" />
          OPPONENTS
        </h2>
        <p className="text-xs text-[#7d90a6] font-mono-num">No opponents recorded yet.</p>
      </div>
    );
  }

  const renderSortIndicator = (col) => {
    if (sortCol !== col) return null;
    return sortAsc ? (
      <ChevronUp size={12} className="inline ml-0.5 text-[#f5b700]" />
    ) : (
      <ChevronDown size={12} className="inline ml-0.5 text-[#f5b700]" />
    );
  };

  return (
    <div className="mb-5">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-lg font-display text-white flex items-center gap-2 m-0">
          <span className="w-1 h-3.5 bg-[#f5b700] inline-block" />
          OPPONENTS ({opponentList.length})
        </h2>
        <span className="text-[10px] font-mono-num text-[#5a6b82]">
          Click a team to view matches
        </span>
      </div>

      <div className="overflow-x-auto glass-card">
        <table className="w-full text-left font-mono-num text-xs border-collapse min-w-[460px]">
          <thead>
            <tr className="border-b border-[#223046] text-[#7d90a6] bg-[#0c111a]/80 select-none">
              <th onClick={() => handleSort('name')} className="py-2 px-3 font-semibold cursor-pointer hover:text-white">
                TEAM {renderSortIndicator('name')}
              </th>
              <th onClick={() => handleSort('tier')} className="py-2 px-2 font-semibold cursor-pointer hover:text-white">
                TIER {renderSortIndicator('tier')}
              </th>
              <th onClick={() => handleSort('played')} className="py-2 px-2 text-right font-semibold cursor-pointer hover:text-white">
                MAPS {renderSortIndicator('played')}
              </th>
              <th onClick={() => handleSort('record')} className="py-2 px-2 text-right font-semibold cursor-pointer hover:text-white">
                RECORD {renderSortIndicator('record')}
              </th>
              <th onClick={() => handleSort('margin')} className="py-2 px-2 text-right font-semibold cursor-pointer hover:text-white">
                MARGIN {renderSortIndicator('margin')}
              </th>
              <th className="py-2 px-3 text-right font-semibold">TOP THREAT</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#223046]/40">
            {sortedList.map((opp, idx) => (
              <tr
                key={idx}
                onClick={() => onSelectOpponent && onSelectOpponent(opp.name)}
                className="hover:bg-[#161e2e]/70 transition-colors cursor-pointer"
              >
                <td className="py-2 px-3 font-display text-sm font-semibold text-white tracking-wide">
                  {opp.name}
                </td>
                <td className="py-2 px-2 text-[#f5b700] font-bold">{opp.tier || '—'}</td>
                <td className="py-2 px-2 text-right text-[#e2e8f0]">{opp.played}</td>
                <td className="py-2 px-2 text-right text-[#7d90a6]">
                  <span className="text-[#10b981]">{opp.wins}</span>–
                  <span className="text-[#ff334b]">{opp.losses}</span>
                </td>
                <td className={`py-2 px-2 text-right font-bold ${opp.weightedMargin >= 0 ? 'text-[#10b981]' : 'text-[#ff334b]'}`}>
                  {opp.weightedMargin >= 0 ? `+${opp.weightedMargin}%` : `${opp.weightedMargin}%`}
                </td>
                <td className="py-2 px-3 text-right text-[11px] text-[#7d90a6]">
                  {opp.topThreat ? (
                    <span title={`${opp.topThreat.kd} K/D · ${opp.topThreat.avgImpact} avg impact`}>
                      <span className="text-white">{opp.topThreat.name}</span>{' '}
                      <span className="text-[#ff334b]/90">{opp.topThreat.kd}</span>
                    </span>
                  ) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
