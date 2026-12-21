import React from 'react';
import { Copy, ArrowRight } from 'lucide-react';
import { DivergingBarChart } from '../common/Charts';
import { formatDraftSheetText } from '../../engine/mapEvaluation';

export default function MapVetoTable({ vetoList = [], modeSummary = [], onOpenMaps, showToast }) {
  const handleCopyDraft = async () => {
    const text = formatDraftSheetText(vetoList);
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (showToast) showToast('Draft sheet copied for Discord.');
    } catch {
      if (showToast) showToast('Could not access clipboard.');
    }
  };

  const ranked = vetoList
    .filter(m => m.played >= 2)
    .slice()
    .sort((a, b) => b.weightedMargin - a.weightedMargin);
  const picks = ranked.slice(0, 3);
  const bans = ranked.slice(-3).filter(b => !picks.some(p => p.name === b.name));
  const chartItems = [...picks, ...bans].map(item => ({
    key: item.name,
    label: item.map,
    sublabel: `${item.mode} · ${item.wins}–${item.losses}`,
    value: Math.round(item.weightedMargin),
    modeId: item.modeId,
    color: item.status === 'AUTO-BAN' ? '#f43f5e' : item.weightedMargin >= 8 ? '#22c55e' : '#e8b225'
  }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-7 pt-5 border-t border-white/[0.06]">
      {/* Mode Win-Rate Bars */}
      <div className="lg:col-span-5 glass-card p-6 flex flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-display font-medium text-white tracking-wide m-0">
            MODE WIN RATES
          </h2>
          {onOpenMaps && (
            <button
              type="button"
              onClick={() => onOpenMaps('ALL')}
              className="text-xs text-[#8b95a5] hover:text-[#f5c84c] flex items-center gap-1 cursor-pointer transition-colors"
            >
              Maps <ArrowRight size={12} />
            </button>
          )}
        </div>

        <div className="space-y-5">
          {modeSummary.map(mode => {
            const barColor =
              mode.winRate >= 60 ? '#22c55e' : mode.winRate >= 45 ? '#e8b225' : '#f43f5e';
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onOpenMaps && onOpenMaps(mode.id)}
                className="w-full text-left space-y-2 group cursor-pointer"
              >
                <div className="flex items-baseline justify-between">
                  <span className="font-display font-medium text-white text-lg tracking-wide group-hover:text-[#f5c84c] transition-colors">
                    {mode.label}
                  </span>
                  <span className="text-sm font-medium">
                    <span className="text-white">{mode.games ? `${mode.winRate}%` : '—'}</span>
                    <span className="text-[#8b95a5] ml-2 text-xs font-normal">
                      {mode.wins}–{mode.losses}
                    </span>
                  </span>
                </div>
                <div className="h-2 bg-white/[0.06] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${mode.games ? mode.winRate : 0}%`, backgroundColor: barColor }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Picks vs Bans Snapshot */}
      <div className="lg:col-span-7 glass-card p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-display font-medium text-white tracking-wide m-0">
            MAP STRENGTH
          </h2>
          <button
            type="button"
            onClick={handleCopyDraft}
            className="px-3 py-1 rounded-full bg-white/[0.05] hover:bg-[#e8b225]/15 text-[#cbd5e1] hover:text-[#f5c84c] text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Copy size={12} />
            Copy Veto
          </button>
        </div>

        {chartItems.length === 0 ? (
          <p className="text-sm text-[#8b95a5] py-8 text-center m-0">
            Play 2+ matches per map to see picks and bans.
          </p>
        ) : (
          <DivergingBarChart
            items={chartItems}
            maxAbs={45}
            onSelect={(item) => onOpenMaps && onOpenMaps(item.modeId)}
          />
        )}
      </div>
    </div>
  );
}
