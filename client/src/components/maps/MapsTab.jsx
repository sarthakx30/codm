import React, { useState, useMemo, useEffect } from 'react';
import MapCard from './MapCard';
import { calculateMapsIntel } from '../../engine/mapsAnalytics';
import { formatDraftSheetText } from '../../engine/mapEvaluation';
import { parseTier } from '../../engine/playerAnalytics';
import { getModeId, MODES, TIER_FILTERS } from '../../config/matchOptions';
import FilterPills from '../common/FilterPills';
import ConfidenceDots from '../common/ConfidenceDots';
import { RadialGauge } from '../common/Charts';
import { Copy, LayoutList, Columns3, X } from 'lucide-react';

const MODE_COLOR = {
  hardpoint: '#f5b700',
  snd: '#10b981',
  control: '#ffd700'
};

export default function MapsTab({
  matches = [],
  initialMode = 'ALL',
  onOpenMatch,
  showToast
}) {
  const [selectedMode, setSelectedMode] = useState(initialMode || 'ALL');
  const [selectedTier, setSelectedTier] = useState('ALL');
  const [viewMode, setViewMode] = useState('pool'); // 'pool' | 'draft'

  useEffect(() => {
    if (initialMode) setSelectedMode(initialMode);
  }, [initialMode]);

  const tierCounts = useMemo(() => {
    const counts = { ALL: matches.length, T1: 0, T2: 0, T3: 0 };
    matches.forEach(m => {
      const pt = parseTier(m.tier);
      if (pt.main && counts[pt.main] !== undefined) counts[pt.main]++;
    });
    return counts;
  }, [matches]);

  const tierOptions = useMemo(
    () =>
      TIER_FILTERS.map(option => ({
        ...option,
        count: option.value === 'ALL' ? matches.length : tierCounts[option.value]
      })).filter(
        option => option.value === 'ALL' || option.count > 0 || selectedTier === option.value
      ),
    [matches.length, tierCounts, selectedTier]
  );

  const tierFilteredMatches = useMemo(() => {
    if (selectedTier === 'ALL') return matches;
    return matches.filter(m => parseTier(m.tier).main === selectedTier);
  }, [matches, selectedTier]);

  const mapsIntel = useMemo(
    () => calculateMapsIntel(tierFilteredMatches),
    [tierFilteredMatches]
  );

  const modeStats = useMemo(() => {
    const stats = Object.fromEntries(MODES.map(mode => [mode.id, { wins: 0, losses: 0, total: 0 }]));
    tierFilteredMatches.forEach(m => {
      const modeId = getModeId(m.mode);
      if (!stats[modeId]) return;
      stats[modeId].total++;
      if (m.result === 'W') stats[modeId].wins++;
      else stats[modeId].losses++;
    });
    return stats;
  }, [tierFilteredMatches]);

  const mapsByMode = useMemo(() => {
    const grouped = Object.fromEntries(MODES.map(mode => [mode.id, []]));
    mapsIntel.forEach(map => {
      const modeId = map.modeId || getModeId(map.mode);
      if (grouped[modeId]) grouped[modeId].push(map);
    });
    return grouped;
  }, [mapsIntel]);

  const visibleMaps = selectedMode === 'ALL' ? mapsIntel : mapsByMode[selectedMode] || [];

  const modeCards = MODES.map(mode => ({
    ...mode,
    color: MODE_COLOR[mode.id],
    maps: mapsByMode[mode.id] || [],
    stats: modeStats[mode.id],
    winRate: modeStats[mode.id].total > 0
      ? Math.round((modeStats[mode.id].wins / modeStats[mode.id].total) * 100)
      : 0
  }));

  const handleCopyDraft = async () => {
    const text = formatDraftSheetText(visibleMaps);
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (showToast) showToast('Draft sheet copied for Discord.');
    } catch {
      if (showToast) showToast('Could not access clipboard.');
    }
  };

  return (
    <div className="space-y-5 mb-10 animate-fadeIn">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <FilterPills
          label="TIER"
          options={tierOptions}
          value={selectedTier}
          onChange={setSelectedTier}
          ariaLabel="Filter map pools by opponent tier"
        />

        <div className="flex items-center gap-2 flex-wrap">
          {selectedMode !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSelectedMode('ALL')}
              className="inline-flex items-center gap-1 text-[11px] font-mono-num text-[#f5b700] px-2 py-1 cursor-pointer"
            >
              <X size={12} /> All modes
            </button>
          )}
          <div className="flex bg-white/[0.04] border border-white/[0.08] p-0.5 rounded-full">
            <button
              type="button"
              onClick={() => setViewMode('pool')}
              className={`px-3 py-1 text-[11px] font-display rounded-full flex items-center gap-1 cursor-pointer ${
                viewMode === 'pool' ? 'bg-[#f5b700] text-[#080c14] font-bold' : 'text-[#7d90a6] hover:text-white'
              }`}
            >
              <LayoutList size={12} /> POOL
            </button>
            <button
              type="button"
              onClick={() => setViewMode('draft')}
              className={`px-3 py-1 text-[11px] font-display rounded-full flex items-center gap-1 cursor-pointer ${
                viewMode === 'draft' ? 'bg-[#f5b700] text-[#080c14] font-bold' : 'text-[#7d90a6] hover:text-white'
              }`}
            >
              <Columns3 size={12} /> DRAFT
            </button>
          </div>
          <button
            type="button"
            onClick={handleCopyDraft}
            className="px-3 py-1.5 rounded-full bg-white/[0.05] hover:bg-[#f5b700]/20 text-[#f5b700] text-[11px] font-mono-num flex items-center gap-1.5 cursor-pointer"
          >
            <Copy size={12} /> Copy Veto
          </button>
        </div>
      </div>

      {/* Mode Cards with Radial Progress Rings */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {modeCards.map(card => {
          const isActive = selectedMode === card.id;
          return (
            <button
              key={card.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => setSelectedMode(isActive ? 'ALL' : card.id)}
              className={`glass-card p-4 flex items-center justify-between gap-3 text-left transition-all cursor-pointer ${
                isActive ? 'ring-1 ring-[#f5b700] border-[#f5b700]/60' : 'hover:border-white/20'
              }`}
            >
              <div className="min-w-0">
                <span className="font-display font-medium text-white text-lg block tracking-wide leading-tight">
                  <span className="xl:hidden">{card.shortLabel}</span>
                  <span className="hidden xl:inline">{card.label}</span>
                </span>
                <span className="text-[11px] font-mono-num text-[#7d90a6] block">
                  {card.stats.wins}W–{card.stats.losses}L · {card.maps.length} maps
                </span>
              </div>
              <RadialGauge
                value={card.winRate}
                size={62}
                stroke={6}
                color={card.winRate >= 55 ? '#10b981' : card.winRate >= 45 ? '#f5b700' : '#ff334b'}
                label={card.stats.total ? `${card.winRate}%` : '—'}
              />
            </button>
          );
        })}
      </div>

      {/* DRAFT SHEET BOARD */}
      {viewMode === 'draft' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {modeCards.map(card => {
            if (selectedMode !== 'ALL' && selectedMode !== card.id) return null;
            const picks = card.maps.filter(m => m.status === 'AUTO-PICK' || m.status === 'LEAN PICK');
            const flex = card.maps.filter(m => m.status === 'CONTESTED');
            const bans = card.maps.filter(m => m.status === 'AUTO-BAN');
            const reps = card.maps.filter(m => m.status === 'NEEDS REPS');

            const bucket = (title, items, colorClass) => (
              <div>
                <div className={`text-[10px] font-mono-num font-bold uppercase tracking-wider mb-1.5 ${colorClass}`}>
                  {title} ({items.length})
                </div>
                {items.length === 0 ? (
                  <p className="text-[11px] font-mono-num text-[#5a6b82] m-0">—</p>
                ) : (
                  <div className="space-y-1.5">
                    {items.map(item => (
                      <div key={item.name} className="flex items-center justify-between bg-white/[0.03] px-2.5 py-1.5 rounded-lg text-xs">
                        <span className="font-display font-medium text-white tracking-wide">{item.map}</span>
                        <div className="flex items-center gap-2 font-mono-num text-[11px]">
                          <ConfidenceDots confidence={item.confidence} games={item.played} />
                          <span className="text-[#7d90a6]">{item.wins}-{item.losses}</span>
                          <span className={`font-bold ${colorClass}`}>{item.shrunkWinRate}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );

            return (
              <div key={card.id} className="glass-card p-4 space-y-3.5">
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                  <span className="font-display font-medium text-lg text-white">{card.label}</span>
                  <span className="text-[11px] font-mono-num text-[#7d90a6]">{card.stats.wins}W–{card.stats.losses}L</span>
                </div>
                {bucket('Pick / Lean', picks, 'text-[#10b981]')}
                {bucket('Contested', flex, 'text-[#f5b700]')}
                {bucket('Auto-Ban', bans, 'text-[#ff334b]')}
                {bucket('Needs Reps (<3)', reps, 'text-[#7d90a6]')}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-6">
          {modeCards.map(card => {
            if (selectedMode !== 'ALL' && selectedMode !== card.id) return null;
            if (!card.maps.length) return null;
            return (
              <section key={card.id} className="space-y-2.5">
                <h3 className="font-display font-medium text-lg text-white tracking-wider m-0">
                  {card.label} ({card.maps.length})
                </h3>
                <div className="space-y-2.5">
                  {card.maps.map(map => (
                    <MapCard key={`${map.mode}-${map.map}`} mapData={map} onOpenMatch={onOpenMatch} />
                  ))}
                </div>
              </section>
            );
          })}

          {visibleMaps.length === 0 && (
            <div className="glass-card p-6 text-center text-xs font-mono-num text-[#7d90a6]">
              No maps match the selected tier and mode.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
