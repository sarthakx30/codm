import React, { useState } from 'react';
import MapBannerBackdrop from '../common/MapBannerBackdrop';
import ConfidenceDots from '../common/ConfidenceDots';
import { THEME_CLASSES } from '../../config/theme';
import { ChevronDown, ChevronUp, Sparkles, Users } from 'lucide-react';

export default function MapCard({ mapData, onOpenMatch }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const m = mapData;
  const diffSign = m.avgDiff > 0 ? `+${m.avgDiff}` : `${m.avgDiff}`;

  const getRoleStyle = (role = '') => {
    if (role === 'Slayer') return THEME_CLASSES.badgeGold;
    if (role === 'OBJ') return THEME_CLASSES.badgeWin;
    if (role === 'Support') return THEME_CLASSES.badgeNeutral;
    return 'bg-white/[0.06] border-white/[0.12] text-[#cbd5e1]';
  };

  return (
    <div className="rounded-xl border border-white/[0.08] hover:border-white/20 transition-all relative overflow-hidden group shadow-lg bg-[#0b101b]">
      {/* Simple, clean collapsed banner */}
      <div
        onClick={() => setIsExpanded(!isExpanded)}
        className="relative min-h-[88px] sm:min-h-[96px] p-4 flex items-center justify-between cursor-pointer select-none overflow-hidden"
      >
        <MapBannerBackdrop mapName={m.map} accentColor={m.statusColor} />

        <div className="relative z-10 w-full flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[10px] font-mono-num mb-1">
              <span
                className="font-bold tracking-wider px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: `${m.statusColor}26`,
                  color: m.statusColor
                }}
              >
                {m.status}
              </span>
              <span className="text-[#cbd5e1] font-semibold">
                {m.wins}W–{m.losses}L
              </span>
              <ConfidenceDots confidence={m.confidence} games={m.played} />
            </div>

            <h3 className="text-2xl sm:text-3xl font-display font-semibold text-white tracking-wider m-0 leading-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
              {m.map}
            </h3>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {/* Compact win-rate visual bar */}
            <div className="hidden sm:block w-28 space-y-1">
              <div className="flex justify-between text-[10px] font-mono-num text-[#cbd5e1]">
                <span>Margin</span>
                <span className={m.weightedMargin >= 0 ? 'text-[#10b981] font-bold' : 'text-[#ff334b] font-bold'}>
                  {m.weightedMargin >= 0 ? `+${m.weightedMargin}%` : `${m.weightedMargin}%`}
                </span>
              </div>
              <div className="h-1.5 bg-white/15 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${m.shrunkWinRate}%`, backgroundColor: m.statusColor }}
                />
              </div>
            </div>

            <div className="text-right leading-none">
              <span className="font-display text-3xl font-semibold text-white block">
                {m.shrunkWinRate}%
              </span>
              <span className="text-[10px] font-mono-num text-[#cbd5e1]">wt win</span>
            </div>

            <div className="text-[#94a3b8] group-hover:text-white transition-colors">
              {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </div>
          </div>
        </div>
      </div>

      {/* Deeper Analysis (shown only when expanded) */}
      {isExpanded && (
        <div className="p-4 sm:p-5 border-t border-white/[0.08] bg-[#0a0f19] space-y-5 animate-fadeIn">
          {/* Tier Breakdown + Raw Context */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
            <div className="flex flex-wrap items-center gap-1.5">
              {Object.entries(m.tierBreakdown || {}).map(([tName, tData]) => (
                <span key={tName} className="px-2 py-0.5 rounded-full bg-white/[0.05] text-[#cbd5e1] text-[11px]">
                  <span className="text-[#f5b700] font-bold">{tName}:</span> {tData.wins}W–{tData.losses}L
                </span>
              ))}
            </div>
            <span className="text-[11px] text-[#7d90a6]">
              Raw {m.rawWinRate}% · Avg {m.avgScoreUs}–{m.avgScoreThem} ({diffSign})
            </span>
          </div>

          {m.topTrio && (
            <div className="bg-white/[0.03] border border-[#f5b700]/25 px-3.5 py-2.5 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
              <div className="flex items-center gap-2 text-[#f5b700]">
                <Users size={14} />
                <span className="font-bold">Best Trio:</span>
                <span className="text-white">{m.topTrio.players.join(' · ')}</span>
              </div>
              <span className="text-[#10b981] font-bold">
                {m.topTrio.wins}W–{m.topTrio.losses}L ({m.topTrio.winRate}%)
              </span>
            </div>
          )}

          {/* Starting 5 */}
          <div>
            <div className="flex items-center gap-1.5 mb-2.5">
              <Sparkles size={14} className="text-[#f5b700]" />
              <h4 className="font-display font-medium text-sm text-white tracking-wider m-0">
                RECOMMENDED STARTING 5
              </h4>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {m.optimalSquad.map((player, idx) => (
                <div key={player.name} className="glass-card-subtle p-3 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-[10px] font-mono-num mb-1">
                      <span className="text-[#f5b700] font-bold">#{idx + 1}</span>
                      <span className={`px-1.5 py-0.5 rounded-full border text-[9px] font-bold ${getRoleStyle(player.role)}`}>
                        {player.role}
                      </span>
                    </div>
                    <div className="font-display font-medium text-white text-xl truncate">{player.name}</div>
                    <p className="text-[10px] font-mono-num text-[#7d90a6] mt-0.5 m-0 leading-snug">{player.reason}</p>
                  </div>
                  <div className="mt-2 pt-2 border-t border-white/[0.06] flex justify-between text-[11px] font-mono-num">
                    <span className="text-white font-bold">{player.kd.toFixed(2)} KD</span>
                    <span className="text-[#f5b700]">{player.impact} imp</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {m.allPlayers?.length > 5 && (
            <div className="flex flex-wrap gap-2 text-xs font-mono-num">
              <span className="text-[#7d90a6] self-center text-[10px] uppercase">Bench:</span>
              {m.allPlayers.slice(5).map(p => (
                <span key={p.name} className="px-2.5 py-1 rounded-full bg-white/[0.04] text-[#cbd5e1] text-[11px]">
                  {p.name} · {p.kd.toFixed(2)} KD ({p.games}M)
                </span>
              ))}
            </div>
          )}

          {/* Latest 5 Matches */}
          <div>
            <h4 className="font-display font-medium text-xs text-[#7d90a6] tracking-wider mb-2 uppercase">
              Latest {m.recentMatches.length} Matches
            </h4>
            <div className="space-y-1.5">
              {m.recentMatches.map((rm, idx) => (
                <button
                  key={rm.id || idx}
                  type="button"
                  onClick={() => onOpenMatch && onOpenMatch(rm.id)}
                  className="w-full text-left bg-white/[0.03] hover:bg-white/[0.06] px-3 py-2 rounded-lg flex items-center justify-between text-xs font-mono-num cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`font-bold ${rm.result === 'W' ? 'text-[#10b981]' : 'text-[#ff334b]'}`}>
                      {rm.result}
                    </span>
                    <span className="text-white font-bold">{rm.score_us}–{rm.score_them}</span>
                    {rm.tier && <span className="text-[#f5b700] text-[10px]">{rm.tier}</span>}
                    {rm.opponent && <span className="text-[#7d90a6] truncate">vs {rm.opponent}</span>}
                  </div>
                  <span className="text-[10px] text-[#5a6b82] shrink-0">{rm.played_at_raw || ''}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
