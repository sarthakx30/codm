import React from 'react';

export default function ScoreboardTable({ players = [], showTime = true }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-right font-mono-num text-xs border-collapse">
        <thead>
          <tr className="border-b border-[#223046] text-[#7d90a6] text-[11px]">
            <th className="py-1 px-2 text-left font-semibold">Player</th>
            <th className="py-1 px-2 text-right font-semibold">Score</th>
            <th className="py-1 px-2 text-right font-semibold">K / D / A</th>
            <th className="py-1 px-2 text-right font-semibold">Impact</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#223046]/40">
          {players.map((p, idx) => (
            <tr key={`${p.name}-${idx}`} className="hover:bg-[#161e2e]/50 transition-colors">
              <td className="py-1.5 px-2 text-left font-medium text-white">
                <div className="flex items-center gap-1.5">
                  {p.mvp && (
                    <span className="bg-[#f5b700] text-[#080c14] text-[9px] font-bold px-1 rounded-xs leading-none py-0.5">
                      MVP
                    </span>
                  )}
                  <span className="truncate max-w-[140px]">{p.name}</span>
                </div>
              </td>
              <td className="py-1.5 px-2 text-[#e2e8f0]">{p.score}</td>
              <td className="py-1.5 px-2 text-[#7d90a6]">
                <span className="text-white font-bold">{p.kills}</span> / {p.deaths} / {p.assists}
                {showTime && p.time > 0 && (
                  <span className="text-[#f5b700] ml-1">[{p.time}s]</span>
                )}
              </td>
              <td className="py-1.5 px-2 font-bold text-white">{p.impact}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
