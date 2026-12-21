import React from 'react';
import { RadialGauge, TrendAreaChart } from '../common/Charts';

export default function RecordBox({ record, seriesRecord, trendSeries = [], onOpenMatch }) {
  if (!record) return null;

  const { wins, losses, winRate, weightedWinRate, streak, streakType, recentMatches = [] } = record;
  const ringValue = weightedWinRate ?? winRate;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-6">
      {/* Record Summary */}
      <div className="lg:col-span-5 glass-card p-6 flex flex-col justify-between gap-6">
        <div className="flex items-center gap-6">
          <RadialGauge
            value={ringValue}
            size={108}
            stroke={8}
            color={ringValue >= 55 ? '#22c55e' : ringValue >= 45 ? '#e8b225' : '#f43f5e'}
            label={`${ringValue}%`}
            sublabel="WEIGHTED"
          />

          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="text-5xl font-display font-medium text-white leading-none tracking-wide">
              {wins}–{losses}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {seriesRecord && seriesRecord.total > 0 && (
                <span className="text-[#8b95a5]">
                  {seriesRecord.wins}–{seriesRecord.losses} series
                </span>
              )}
              {streak > 0 && streakType && (
                <span
                  className={`px-2 py-0.5 rounded-full font-medium ${
                    streakType === 'W'
                      ? 'bg-[#22c55e]/12 text-[#4ade80]'
                      : 'bg-[#f43f5e]/12 text-[#fb7185]'
                  }`}
                >
                  {streak}{streakType} streak
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Minimal clickable form strip */}
        {recentMatches.length > 0 && (
          <div className="pt-4 border-t border-white/[0.06] space-y-2">
            <div className="flex items-center justify-between text-xs text-[#8b95a5]">
              <span>Last {recentMatches.length} maps</span>
              <span className="text-[#647082]">Click to open</span>
            </div>
            <div className="flex gap-1.5">
              {recentMatches.map((m, i) => {
                const isWin = m.result === 'W';
                return (
                  <button
                    key={m.id || i}
                    type="button"
                    onClick={() => onOpenMatch && onOpenMatch(m.id)}
                    className={`flex-1 h-2 rounded-full transition-all duration-200 cursor-pointer hover:h-3 hover:-translate-y-0.5 ${
                      isWin ? 'bg-[#22c55e]/85 hover:bg-[#22c55e]' : 'bg-[#f43f5e]/85 hover:bg-[#f43f5e]'
                    }`}
                    title={`${isWin ? 'Win' : 'Loss'} · ${(m.map || 'Map').toUpperCase()} (${m.score_us}–${m.score_them})${m.opponent ? ` vs ${m.opponent}` : ''}`}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Margin Trend Chart */}
      <div className="lg:col-span-7 glass-card p-6 flex flex-col justify-between gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-lg font-display font-medium text-white tracking-wide m-0">
            FORM TREND
          </h3>
          <span className="text-xs text-[#8b95a5]">
            Margin % · Last {trendSeries.length} maps
          </span>
        </div>

        <TrendAreaChart
          data={trendSeries}
          height={146}
          color="#e8b225"
          zeroLine
          formatValue={(v) => (v >= 0 ? `+${v}%` : `${v}%`)}
          emptyText="Play 2+ matches to see your form curve."
        />
      </div>
    </div>
  );
}
