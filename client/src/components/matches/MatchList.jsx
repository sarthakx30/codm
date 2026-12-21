import React, { useState, useMemo, useEffect } from 'react';
import MatchBannerCard from './MatchBannerCard';
import FilterPills from '../common/FilterPills';
import { groupMatchesByTeam, formatDiscordRecap } from '../../engine/seriesGrouping';
import { calculateOpponents } from '../../engine/tierAnalytics';
import { getModeId } from '../../config/matchOptions';
import { THEME_CLASSES } from '../../config/theme';
import {
  Sparkles,
  Search,
  Layers,
  List,
  Copy,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  X
} from 'lucide-react';

const MODE_OPTIONS = [
  { value: 'ALL', label: 'All' },
  { value: 'hardpoint', label: 'HP' },
  { value: 'snd', label: 'S&D' },
  { value: 'control', label: 'CTL' }
];

const TIER_OPTIONS = [
  { value: 'ALL', label: 'All' },
  { value: 'T1', label: 'T1' },
  { value: 'T2', label: 'T2' },
  { value: 'T3', label: 'T3' }
];

const RESULT_OPTIONS = [
  { value: 'ALL', label: 'All' },
  { value: 'W', label: 'Win' },
  { value: 'L', label: 'Loss' }
];

export default function MatchList({
  matches = [],
  onSaveMatch,
  onDeleteMatch,
  onOpenScrimModal,
  onApplyAlias,
  initialSearch = '',
  initialExpandedId = null,
  showToast
}) {
  const [expandedId, setExpandedId] = useState(initialExpandedId);
  const [editingId, setEditingId] = useState(null);
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [viewMode, setViewMode] = useState(initialExpandedId ? 'recent' : 'team');
  const [search, setSearch] = useState(initialSearch || '');
  const [modeFilter, setModeFilter] = useState('ALL');
  const [tierFilter, setTierFilter] = useState('ALL');
  const [resultFilter, setResultFilter] = useState('ALL');
  const [showFilters, setShowFilters] = useState(false);
  const [collapsedSeries, setCollapsedSeries] = useState(new Set());

  useEffect(() => {
    if (initialSearch !== undefined && initialSearch !== '') {
      setSearch(initialSearch);
      setViewMode('team');
    }
  }, [initialSearch]);

  useEffect(() => {
    if (initialExpandedId) {
      setExpandedId(initialExpandedId);
      setViewMode('recent');
    }
  }, [initialExpandedId]);

  const priorOpponents = useMemo(() => calculateOpponents(matches), [matches]);

  const filteredMatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return matches.filter(m => {
      if (modeFilter !== 'ALL' && getModeId(m.mode) !== modeFilter) return false;
      if (tierFilter !== 'ALL' && !(m.tier || '').toUpperCase().startsWith(tierFilter)) return false;
      if (resultFilter !== 'ALL' && m.result !== resultFilter) return false;
      if (q) {
        const opp = (m.opponent || '').toLowerCase();
        const map = (m.map || '').toLowerCase();
        const mode = (m.mode || '').toLowerCase();
        if (!opp.includes(q) && !map.includes(q) && !mode.includes(q)) return false;
      }
      return true;
    });
  }, [matches, search, modeFilter, tierFilter, resultFilter]);

  const sortedMatches = useMemo(
    () =>
      filteredMatches.slice().sort((a, b) => {
        const ta = new Date(a.played_at || a.added_at || 0).getTime();
        const tb = new Date(b.played_at || b.added_at || 0).getTime();
        return tb - ta;
      }),
    [filteredMatches]
  );

  const teamGroups = useMemo(
    () => groupMatchesByTeam(filteredMatches),
    [filteredMatches]
  );

  const hasActiveFilters =
    search.trim() !== '' || modeFilter !== 'ALL' || tierFilter !== 'ALL' || resultFilter !== 'ALL';

  const clearFilters = () => {
    setSearch('');
    setModeFilter('ALL');
    setTierFilter('ALL');
    setResultFilter('ALL');
  };

  if (!matches.length) {
    return (
      <div className="bg-[#111723] border border-[#223046] p-8 text-center rounded-sm">
        <p className="text-sm font-mono-num text-[#7d90a6]">
          No matches recorded yet. Upload a screenshot in Add Match to start.
        </p>
      </div>
    );
  }

  const toggleSelectMatch = (id) => {
    if (!selectedIds.has(id) && selectedIds.size >= 5) {
      if (showToast) showToast('Select up to 5 maps for a scrim card.');
      return;
    }
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectMode = () => {
    if (editingId) {
      if (showToast) showToast('Save or cancel the current edit first.');
      return;
    }
    setIsSelectMode(prev => !prev);
    if (isSelectMode) setSelectedIds(new Set());
  };

  const toggleExpand = (m) => {
    if (isSelectMode) {
      toggleSelectMatch(m.id);
      return;
    }
    if (editingId && editingId !== m.id) {
      if (showToast) showToast('Save or cancel the current edit first.');
      return;
    }
    if (expandedId === m.id) {
      setExpandedId(null);
      setEditingId(null);
    } else {
      setExpandedId(m.id);
      setEditingId(null);
    }
  };

  const toggleSeriesCollapse = (seriesId) => {
    setCollapsedSeries(prev => {
      const next = new Set(prev);
      if (next.has(seriesId)) next.delete(seriesId);
      else next.add(seriesId);
      return next;
    });
  };

  const handleCopyRecap = async (series) => {
    const text = formatDiscordRecap(series.matches, { opponent: series.opponent });
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (showToast) showToast('Discord series recap copied.');
    } catch {
      if (showToast) showToast('Could not access clipboard.');
    }
  };

  const renderCard = (m) => (
    <MatchBannerCard
      key={m.id}
      match={m}
      isExpanded={expandedId === m.id}
      onToggleExpand={toggleExpand}
      isSelectMode={isSelectMode}
      isSelected={selectedIds.has(m.id)}
      onToggleSelect={toggleSelectMatch}
      isEditing={editingId === m.id}
      onEdit={(id) => {
        setExpandedId(id);
        setEditingId(id);
      }}
      onCancelEdit={() => setEditingId(null)}
      onSaveMatch={onSaveMatch}
      onDelete={(id) => onDeleteMatch && onDeleteMatch(id)}
      onOpenScrimModal={onOpenScrimModal}
      priorOpponents={priorOpponents}
      onApplyAlias={onApplyAlias}
      showToast={showToast}
    />
  );

  const activeFilterCount =
    (modeFilter !== 'ALL' ? 1 : 0) +
    (tierFilter !== 'ALL' ? 1 : 0) +
    (resultFilter !== 'ALL' ? 1 : 0);

  return (
    <div className="space-y-5 mb-10">
      {/* Clean single-row toolbar with collapsible Filters drawer */}
      <div className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search size={14} className="absolute left-3.5 top-2.5 text-[#8b95a5]" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search opponent, map, or mode..."
              className="w-full bg-white/[0.04] border border-white/[0.06] focus:border-[#e8b225]/60 text-white text-sm pl-9 pr-8 py-2 rounded-full outline-none transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-3 top-2.5 text-[#8b95a5] hover:text-white cursor-pointer"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex bg-white/[0.04] border border-white/[0.06] p-1 rounded-full">
              <button
                type="button"
                onClick={() => setViewMode('recent')}
                className={`px-3 py-1 text-xs font-medium flex items-center gap-1.5 rounded-full cursor-pointer transition-all ${
                  viewMode === 'recent' ? 'bg-[#e8b225] text-[#090b0f] font-semibold' : 'text-[#8b95a5] hover:text-white'
                }`}
              >
                <List size={12} />
                Recent
              </button>
              <button
                type="button"
                onClick={() => setViewMode('team')}
                className={`px-3 py-1 text-xs font-medium flex items-center gap-1.5 rounded-full cursor-pointer transition-all ${
                  viewMode === 'team' ? 'bg-[#e8b225] text-[#090b0f] font-semibold' : 'text-[#8b95a5] hover:text-white'
                }`}
              >
                <Layers size={12} />
                By Team
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowFilters(prev => !prev)}
              className={`px-3 py-1.5 text-xs rounded-full border inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                showFilters || activeFilterCount > 0
                  ? 'border-[#e8b225]/45 bg-[#e8b225]/12 text-[#f5c84c]'
                  : 'border-white/[0.06] bg-white/[0.04] text-[#9aa5b5] hover:text-white'
              }`}
            >
              <SlidersHorizontal size={12} />
              <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
            </button>

            <button
              type="button"
              onClick={toggleSelectMode}
              disabled={!!editingId}
              className={`px-3 py-1.5 text-xs flex items-center gap-1.5 border rounded-full transition-all cursor-pointer ${
                isSelectMode
                  ? 'border-[#e8b225]/50 bg-[#e8b225]/15 text-[#f5c84c] font-medium'
                  : 'border-white/[0.06] bg-white/[0.04] text-[#9aa5b5] hover:text-white'
              } ${editingId ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <Sparkles size={12} />
              <span>{isSelectMode ? 'Cancel' : 'Card'}</span>
            </button>
          </div>
        </div>

        <div className="accordion-shell" data-open={showFilters ? 'true' : 'false'}>
          <div className="accordion-inner">
            <div className="glass-card-subtle px-4 py-3 flex flex-wrap items-center gap-x-5 gap-y-2">
              <FilterPills compact label="MODE" options={MODE_OPTIONS} value={modeFilter} onChange={setModeFilter} />
              <FilterPills compact label="TIER" options={TIER_OPTIONS} value={tierFilter} onChange={setTierFilter} />
              <FilterPills compact label="RES" options={RESULT_OPTIONS} value={resultFilter} onChange={setResultFilter} />
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="ml-auto text-xs text-[#e8b225] hover:underline cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Empty Filtered State */}
      {sortedMatches.length === 0 ? (
        <div className="bg-[#111723] border border-[#223046] p-8 text-center rounded-sm">
          <p className="text-xs font-mono-num text-[#7d90a6] m-0">No matches match your filters.</p>
        </div>
      ) : viewMode === 'team' ? (
        /* GROUPED BY TEAM VIEW */
        <div className="space-y-4">
          {teamGroups.map(series => {
            const isCollapsed = collapsedSeries.has(series.id);
            const outcomeClass =
              series.result === 'W'
                ? THEME_CLASSES.badgeWin
                : series.result === 'L'
                ? THEME_CLASSES.badgeLoss
                : THEME_CLASSES.badgeGold;
            const dateText = series.startedAt
              ? new Date(series.startedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase()
              : '';

            return (
              <div key={series.id} className="border border-[#223046] bg-[#0c111a]/70 rounded-sm overflow-hidden">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#111723] px-3.5 py-2.5 border-b border-[#223046]">
                  <button
                    type="button"
                    onClick={() => toggleSeriesCollapse(series.id)}
                    className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer flex-1"
                  >
                    <span className={`px-1.5 py-0.5 text-[10px] font-display font-medium border ${outcomeClass}`}>
                      {series.wins}–{series.losses} {series.result === 'W' ? 'WIN' : series.result === 'L' ? 'LOSS' : 'DRAW'}
                    </span>
                    <span className="font-display font-medium text-white text-base tracking-wide truncate">
                      VS {series.opponent.toUpperCase()}
                    </span>
                    {series.tier && (
                      <span className={`${THEME_CLASSES.badgeGold} px-1.5 text-[10px] font-mono-num font-bold`}>
                        {series.tier}
                      </span>
                    )}
                    <span className="hidden md:inline-flex items-center gap-0.5 ml-1">
                      {series.matches.map(sm => (
                        <span
                          key={sm.id}
                          className={`w-2.5 h-2.5 rounded-xs ${sm.result === 'W' ? 'bg-[#10b981]' : 'bg-[#ff334b]'}`}
                          title={`${sm.map}: ${sm.score_us}-${sm.score_them}`}
                        />
                      ))}
                    </span>
                    <span className="text-[10px] font-mono-num text-[#7d90a6] hidden sm:inline">
                      {dateText}{series.mvp ? ` · MVP ${series.mvp.name}` : ''}
                    </span>
                    <span className="ml-auto sm:ml-1 text-[#7d90a6]">
                      {isCollapsed ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
                    </span>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyRecap(series)}
                      className="px-2 py-1 text-[10px] font-display border border-[#223046] hover:border-[#f5b700] text-[#7d90a6] hover:text-white rounded-xs flex items-center gap-1 cursor-pointer"
                      title="Copy Discord recap text"
                    >
                      <Copy size={11} />
                      RECAP
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenScrimModal && onOpenScrimModal(series.matches)}
                      className="px-2 py-1 text-[10px] font-display border border-[#f5b700]/40 bg-[#f5b700]/10 hover:bg-[#f5b700]/20 text-[#ffd700] rounded-xs flex items-center gap-1 cursor-pointer"
                      title="Generate scrim graphic card for this series"
                    >
                      <Sparkles size={11} />
                      CARD
                    </button>
                  </div>
                </div>

                {!isCollapsed && (
                  <div className="p-2.5 space-y-2">
                    {series.matches.map(renderCard)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* RECENT FLAT LIST VIEW */
        <div className="space-y-2.5">
          {sortedMatches.map(renderCard)}
        </div>
      )}

      {/* Floating Scrim Generator Bar */}
      {isSelectMode && selectedIds.size > 0 && (
        <div className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] lg:bottom-8 left-0 right-0 lg:left-64 xl:left-72 max-w-4xl mx-auto px-3 sm:px-4 z-30 animate-slideUp">
          <div className="bg-[#0c111a]/98 border-2 border-[#f5b700] backdrop-blur-md p-3 clip-corner shadow-[0_0_35px_rgba(245,183,0,0.4)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-2.5 h-2.5 shrink-0 rounded-full bg-[#f5b700] animate-pulse" />
              <span className="font-display font-medium text-white text-sm sm:text-base tracking-wide">
                {selectedIds.size} {selectedIds.size === 1 ? 'MAP' : 'MAPS'} SELECTED
              </span>
              <span className="hidden sm:inline text-[10px] font-mono-num text-[#7d90a6]">MAX 5</span>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="px-3 py-2 text-xs font-mono-num text-[#7d90a6] hover:text-white cursor-pointer"
              >
                CLEAR
              </button>
              <button
                type="button"
                onClick={() => {
                  const selectedList = sortedMatches.filter(m => selectedIds.has(m.id));
                  if (onOpenScrimModal) onOpenScrimModal(selectedList);
                }}
                className={`flex-1 sm:flex-none px-4 py-2 ${THEME_CLASSES.btnPrimary} text-xs rounded-sm flex items-center justify-center gap-1.5 cursor-pointer`}
              >
                <Sparkles size={14} />
                <span>GENERATE SCRIM CARD</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
