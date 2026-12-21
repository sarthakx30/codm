import React from 'react';
import { SORT_COLS } from './SortBar';
import { THEME_CLASSES } from '../../config/theme';

export default function PlayerTableView({ players = [], sortKey, onSortChange }) {
  if (!players.length) {
    return <p className="text-xs text-[#7d90a6] font-mono-num">No players match the current filters.</p>;
  }

  return (
    <div className="overflow-x-auto border border-[#223046] bg-[#0b101b] rounded-sm mb-6 shadow-xl">
      <table className="w-full text-right font-mono-num text-xs border-collapse min-w-[780px]">
        <thead>
          <tr className="border-b border-[#1f2b3e] text-[#7d90a6] bg-[#080d18]">
            <th className="py-2.5 px-3 text-left font-semibold sticky left-0 bg-[#080d18] z-10">PLAYER</th>
            <th className="py-2.5 px-2 text-left font-semibold">ROLE</th>
            {SORT_COLS.map(c => {
              const isSorted = sortKey === c.key;
              return (
                <th
                  key={c.key}
                  onClick={() => onSortChange(c.key)}
                  className={`py-2.5 px-2 font-semibold cursor-pointer select-none hover:text-white ${
                    isSorted ? 'text-[#ffd700] shadow-[inset_0_-2px_#f5b700] font-bold' : ''
                  }`}
                >
                  {c.label}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#223046]/40">
          {players.map(p => (
            <tr key={p.name} className="hover:bg-[#161e2e]/50 transition-colors">
              <td className="py-2.5 px-3 text-left font-display text-sm font-bold text-white sticky left-0 bg-[#111723] z-10 border-r border-[#223046]/50">
                {p.name}
              </td>
              <td className="py-2.5 px-2 text-left whitespace-nowrap">
                <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${THEME_CLASSES.badgeGold}`}>
                  {p.roleTag}
                </span>
                {p.specialist && (
                  <span className="ml-1.5 text-[10px] text-[#4ade80]">
                    {p.specialist.tag}
                  </span>
                )}
              </td>
              <td className="py-2.5 px-2 text-white">{Math.round(p.impact)}</td>
              <td className="py-2.5 px-2 font-bold text-white">{p.kd.toFixed(2)}</td>
              <td className="py-2.5 px-2 text-[#e2e8f0]">{p.kpm.toFixed(1)}</td>
              <td className="py-2.5 px-2 text-[#e2e8f0]">{Math.round(p.killShare)}%</td>
              <td className="py-2.5 px-2 text-[#f5b700]">{p.hpGames > 0 ? `${Math.round(p.objShare)}%` : '—'}</td>
              <td className={`py-2.5 px-2 font-bold ${p.formDelta === null ? 'text-[#5a6b82]' : p.formDelta >= 0 ? 'text-[#10b981]' : 'text-[#ff334b]'}`}>
                {p.formDelta === null ? '—' : p.formDelta >= 0 ? `+${p.formDelta}` : p.formDelta}
              </td>
              <td className={`py-2.5 px-2 font-bold ${p.tierDiff === null ? 'text-[#5a6b82]' : p.tierDiff >= 0 ? 'text-[#10b981]' : 'text-[#ff334b]'}`}>
                {p.tierDiff === null ? 'N/A' : p.tierDiff >= 0 ? `+${Math.round(p.tierDiff)}` : Math.round(p.tierDiff)}
              </td>
              <td className="py-2.5 px-2 font-bold text-[#ffd700]">{p.mvp}</td>
              <td className="py-2.5 px-2 text-white font-bold">{Math.round(p.win)}%</td>
              <td className="py-2.5 px-2 text-[#7d90a6]">{p.games}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
