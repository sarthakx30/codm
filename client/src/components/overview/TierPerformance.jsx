import React from 'react';
import ConfidenceDots from '../common/ConfidenceDots';

export default function TierPerformance({ tierList }) {
  if (!tierList || !tierList.length) {
    return (
      <div className="mb-5">
        <h2 className="text-lg font-display text-white flex items-center gap-2 mb-2">
          <span className="w-1 h-3.5 bg-[#f5b700] inline-block" />
          OPPONENT TIER STRENGTH
        </h2>
        <p className="text-xs text-[#7d90a6] font-mono-num">No tiers logged yet.</p>
      </div>
    );
  }

  const fmtMargin = (val) => (val >= 0 ? `+${val}%` : `${val}%`);

  return (
    <div className="mb-5">
      <h2 className="text-lg font-display text-white flex items-center gap-2 mb-2">
        <span className="w-1 h-3.5 bg-[#f5b700] inline-block" />
        OPPONENT TIER STRENGTH
      </h2>

      <div className="overflow-x-auto glass-card">
        <table className="w-full text-left font-mono-num text-xs border-collapse">
          <thead>
            <tr className="border-b border-[#223046] text-[#7d90a6] bg-[#0c111a]/80">
              <th className="py-2 px-3 font-semibold">TIER</th>
              <th className="py-2 px-2 text-right font-semibold">RECORD</th>
              <th className="py-2 px-2 text-right font-semibold">WIN %</th>
              <th className="py-2 px-3 text-right font-semibold">WT MARGIN</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#223046]/40">
            {tierList.map((t, idx) => (
              <React.Fragment key={idx}>
                <tr className="hover:bg-[#161e2e]/50 transition-colors font-medium">
                  <td className="py-2 px-3 font-display text-sm font-bold text-white tracking-wide">
                    <span className="inline-flex items-center gap-2">
                      {t.name}
                      <ConfidenceDots confidence={t.confidence} games={t.played} />
                    </span>
                  </td>
                  <td className="py-2 px-2 text-right text-[#7d90a6]">
                    <span className="text-[#10b981]">{t.wins}</span>–
                    <span className="text-[#ff334b]">{t.losses}</span>
                  </td>
                  <td className="py-2 px-2 text-right text-white font-bold">{t.winRate}%</td>
                  <td className={`py-2 px-3 text-right font-bold ${t.weightedMargin >= 0 ? 'text-[#10b981]' : 'text-[#ff334b]'}`}>
                    {fmtMargin(t.weightedMargin)}
                  </td>
                </tr>
                {t.subtierList.map((st, sidx) => (
                  <tr key={`${idx}-${sidx}`} className="text-[#7d90a6] text-[11px] bg-[#0c111a]/30">
                    <td className="py-1 px-3 pl-6 font-mono-num tracking-wide">{st.name}</td>
                    <td className="py-1 px-2 text-right">{st.wins}–{st.losses}</td>
                    <td className="py-1 px-2 text-right">{st.winRate}%</td>
                    <td className={`py-1 px-3 text-right font-semibold ${st.weightedMargin >= 0 ? 'text-[#10b981]/90' : 'text-[#ff334b]/90'}`}>
                      {fmtMargin(st.weightedMargin)}
                    </td>
                  </tr>
                ))}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
