import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import Header from './components/common/Header';
import Sidebar from './components/common/Sidebar';
import MobileNav from './components/common/MobileNav';
import Toast from './components/common/Toast';
import FilterPills from './components/common/FilterPills';
import HonorsBanner from './components/overview/HonorsBanner';
import RecordBox from './components/overview/RecordBox';
import TacticalIntel from './components/overview/TacticalIntel';
import MapVetoTable from './components/overview/MapVetoTable';
import TierPerformance from './components/overview/TierPerformance';
import OpponentList from './components/overview/OpponentList';
import PlayerCardsGrid from './components/players/PlayerCardsGrid';
import PlayerTableView from './components/players/PlayerTableView';
import PlayerCompareModal from './components/players/PlayerCompareModal';
import MatchList from './components/matches/MatchList';
import MapsTab from './components/maps/MapsTab';
import BatchUploadModal from './components/upload/BatchUploadModal';
import AliasManagerModal from './components/aliases/AliasManagerModal';
import ScrimCardModal from './components/scrim/ScrimCardModal';
import { Users, GitCompareArrows, Search, X, ChevronDown, ArrowUpDown, LayoutGrid, Table } from 'lucide-react';

import { api, onServerWakingChange } from './api/client';
import { calculateHonors } from './engine/honors';
import { calculateTacticalIntel } from './engine/tacticalIntel';
import { calculateMapVeto } from './engine/mapVeto';
import { calculatePlayerStats } from './engine/playerAnalytics';
import { calculateTierPerformance, calculateOpponents } from './engine/tierAnalytics';

const PLAYER_MODE_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'hardpoint', label: 'HP' },
  { value: 'snd', label: 'S&D' },
  { value: 'control', label: 'CTL' }
];

function parseHashState() {
  const raw = window.location.hash.replace('#', '');
  const [tabPart, queryPart] = raw.split('?');
  const params = new URLSearchParams(queryPart || '');
  return {
    tab: tabPart || 'overview',
    scope: params.get('scope') || ''
  };
}

function writeHashState(tab, scope) {
  const suffix = scope ? `?scope=${encodeURIComponent(scope)}` : '';
  const target = `#${tab}${suffix}`;
  if (window.location.hash !== target) {
    window.location.hash = target;
  }
}

export default function App() {
  const initialHash = parseHashState();
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(initialHash.tab);
  const [filter, setFilter] = useState(initialHash.scope);
  const [sortKey, setSortKey] = useState('impact');
  const [sortAsc, setSortAsc] = useState(false);
  const [viewMode, setViewMode] = useState('cards');
  const [playerModeFilter, setPlayerModeFilter] = useState('all');
  const [playerSearch, setPlayerSearch] = useState('');
  const [highlightedPlayer, setHighlightedPlayer] = useState('');
  const [matchSearchJump, setMatchSearchJump] = useState('');
  const [matchExpandJump, setMatchExpandJump] = useState(null);
  const [mapsModeJump, setMapsModeJump] = useState('ALL');
  const [toast, setToast] = useState({ message: '', actionLabel: '', onAction: null });
  const [isWaking, setIsWaking] = useState(false);
  const [wakingMsg, setWakingMsg] = useState('');
  const [serverError, setServerError] = useState(false);

  const [isAliasModalOpen, setIsAliasModalOpen] = useState(false);
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);
  const [isScrimModalOpen, setIsScrimModalOpen] = useState(false);
  const [scrimMatches, setScrimMatches] = useState([]);
  const [showDeepHq, setShowDeepHq] = useState(false);

  const toastTimer = useRef(null);
  const pendingDeleteRef = useRef(null);

  const showToast = useCallback((message, options = {}) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({
      message,
      actionLabel: options.actionLabel || '',
      onAction: options.onAction || null
    });
    toastTimer.current = setTimeout(
      () => setToast({ message: '', actionLabel: '', onAction: null }),
      options.duration || 2600
    );
  }, []);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    if (pendingDeleteRef.current?.timer) clearTimeout(pendingDeleteRef.current.timer);
  }, []);

  useEffect(() => {
    return onServerWakingChange((waking, msg) => {
      setIsWaking(waking);
      setWakingMsg(msg);
    });
  }, []);

  useEffect(() => {
    const handleHash = () => {
      const next = parseHashState();
      setActiveTab(next.tab);
      setFilter(next.scope);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  const changeTab = (tabId) => {
    writeHashState(tabId, filter);
    setActiveTab(tabId);
    window.scrollTo(0, 0);
  };

  const changeFilter = (nextScope) => {
    setFilter(nextScope);
    writeHashState(activeTab, nextScope);
  };

  const loadMatches = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getMatches();
      setMatches(data || []);
      setServerError(false);
    } catch (err) {
      console.error('Failed to load matches:', err);
      setServerError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  const handleOpenScrimModal = (matchesList) => {
    if (!matchesList || matchesList.length === 0) return;
    const limited = matchesList.length > 5 ? matchesList.slice(0, 5) : matchesList;
    if (matchesList.length > 5) showToast('Select up to 5 maps for a scrim card.');
    setScrimMatches(limited);
    setIsScrimModalOpen(true);
  };

  const handleMatchSavedFromUpload = (savedMatch) => {
    if (!savedMatch?.id) {
      loadMatches();
      return;
    }
    setMatches(prev =>
      prev.some(m => m.id === savedMatch.id)
        ? prev.map(m => (m.id === savedMatch.id ? savedMatch : m))
        : [...prev, savedMatch]
    );
  };

  const handleSaveFullMatch = async (matchData, renames = {}) => {
    try {
      const saved = await api.saveMatch(matchData, renames);
      setMatches(prev =>
        prev.some(m => m.id === saved.id)
          ? prev.map(m => (m.id === saved.id ? saved : m))
          : [saved, ...prev]
      );
      showToast('Match updated.');
      return saved;
    } catch (err) {
      showToast(`Save failed: ${err.message}`);
      return null;
    }
  };

  const handleApplyAlias = async (rawName, canonicalName) => {
    try {
      await api.applyAlias(rawName, canonicalName, true);
      await loadMatches();
    } catch (err) {
      showToast(`Alias update failed: ${err.message}`);
    }
  };

  // Undo-backed delete (zero blocking window.confirm)
  const handleDeleteMatch = (id) => {
    const target = matches.find(m => m.id === id);
    if (!target) return;

    // Commit any previous pending delete immediately
    if (pendingDeleteRef.current) {
      clearTimeout(pendingDeleteRef.current.timer);
      api.deleteMatch(pendingDeleteRef.current.id).catch(() => {});
      pendingDeleteRef.current = null;
    }

    setMatches(prev => prev.filter(m => m.id !== id));

    const timer = setTimeout(async () => {
      try {
        await api.deleteMatch(id);
      } catch (err) {
        setMatches(prev => [...prev, target]);
        showToast(`Delete failed: ${err.message}`);
      } finally {
        pendingDeleteRef.current = null;
      }
    }, 5000);

    pendingDeleteRef.current = { id, timer };

    showToast(`Deleted ${(target.map || 'match').toUpperCase()}.`, {
      duration: 5000,
      actionLabel: 'UNDO',
      onAction: () => {
        clearTimeout(timer);
        pendingDeleteRef.current = null;
        setMatches(prev => [...prev, target]);
        showToast('Match restored.');
      }
    });
  };

  // Cross-tab drill-down handlers
  const jumpToMatch = (matchId) => {
    setMatchSearchJump('');
    setMatchExpandJump(matchId);
    changeTab('matches');
  };

  const jumpToOpponent = (oppName) => {
    setMatchExpandJump(null);
    setMatchSearchJump(oppName);
    changeTab('matches');
  };

  const jumpToPlayer = (playerName) => {
    setHighlightedPlayer(playerName);
    changeTab('players');
  };

  const jumpToMaps = (modeId = 'ALL') => {
    setMapsModeJump(modeId);
    changeTab('maps');
  };

  const filteredMatches = useMemo(() => {
    if (!filter) return matches;
    return matches.filter(m => m.game_type === filter);
  }, [matches, filter]);

  // Lazy per-tab analytics
  const honors = useMemo(
    () => (activeTab === 'overview' ? calculateHonors(filteredMatches) : null),
    [activeTab, filteredMatches]
  );
  const tacticalIntel = useMemo(
    () => (activeTab === 'overview' ? calculateTacticalIntel(filteredMatches) : null),
    [activeTab, filteredMatches]
  );
  const mapVetoList = useMemo(
    () => (activeTab === 'overview' ? calculateMapVeto(filteredMatches) : []),
    [activeTab, filteredMatches]
  );
  const tierList = useMemo(
    () => (activeTab === 'overview' ? calculateTierPerformance(filteredMatches) : []),
    [activeTab, filteredMatches]
  );
  const opponentList = useMemo(
    () => (activeTab === 'overview' ? calculateOpponents(filteredMatches) : []),
    [activeTab, filteredMatches]
  );

  const playerStats = useMemo(() => {
    if (activeTab !== 'players' && !isCompareModalOpen) return [];
    const raw = calculatePlayerStats(filteredMatches, playerModeFilter);
    const q = playerSearch.trim().toLowerCase();
    const visible = q ? raw.filter(p => p.name.toLowerCase().includes(q)) : raw;

    return visible.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      const aNum = av === null || av === undefined ? -Infinity : Number(av);
      const bNum = bv === null || bv === undefined ? -Infinity : Number(bv);
      return sortAsc ? aNum - bNum : bNum - aNum;
    });
  }, [activeTab, isCompareModalOpen, filteredMatches, playerModeFilter, playerSearch, sortKey, sortAsc]);

  const handleSortChange = (nextKey) => {
    if (sortKey === nextKey) {
      setSortAsc(prev => !prev);
    } else {
      setSortKey(nextKey);
      setSortAsc(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080c14] text-[#f0f4f8] flex flex-col antialiased selection:bg-[#f5b700]/30 selection:text-[#ffd700]">
      <Sidebar
        activeTab={activeTab}
        onTabChange={changeTab}
        isWaking={isWaking}
        wakingMsg={wakingMsg}
        serverError={serverError}
        loading={loading}
        matchCount={matches.length}
        onOpenAliasModal={() => setIsAliasModalOpen(true)}
      />

      <div className="flex-1 flex flex-col lg:pl-64 xl:pl-72 transition-all">
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-7 lg:px-10 pt-6 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-16">
          <Header
            activeTab={activeTab}
            filter={filter}
            onFilterChange={changeFilter}
            isWaking={isWaking}
            wakingMsg={wakingMsg}
            onRefresh={loadMatches}
            loading={loading}
            serverError={serverError}
            onOpenAliasModal={() => setIsAliasModalOpen(true)}
            showScope={activeTab !== 'add'}
          />

          {activeTab === 'overview' && tacticalIntel && (
            <section className="animate-fadeIn">
              <RecordBox
                record={tacticalIntel.record}
                seriesRecord={tacticalIntel.seriesIntel?.seriesRecord}
                trendSeries={tacticalIntel.trendSeries}
                onOpenMatch={jumpToMatch}
              />
              <HonorsBanner honors={honors} onOpenPlayer={jumpToPlayer} />
              <MapVetoTable
                vetoList={mapVetoList}
                modeSummary={tacticalIntel.modeSummary}
                onOpenMaps={jumpToMaps}
                showToast={showToast}
              />

              {/* Collapsible More Stats Section */}
              <div className="pt-2 border-t border-white/[0.06]">
                <button
                  type="button"
                  aria-expanded={showDeepHq}
                  onClick={() => setShowDeepHq(prev => !prev)}
                  className="w-full glass-card-subtle hover:bg-white/[0.045] hover:border-white/[0.1] px-5 py-3.5 flex items-center justify-between text-sm cursor-pointer transition-all duration-200 active:scale-[0.995]"
                >
                  <span className="flex items-baseline gap-2.5 flex-wrap">
                    <span className="font-display font-medium text-lg tracking-wide text-white">
                      {showDeepHq ? 'HIDE MORE STATS' : 'MORE STATS'}
                    </span>
                    <span className="text-xs text-[#8b95a5]">
                      Performance vs Result · Clutch · Tiers · Opponents
                    </span>
                  </span>
                  <ChevronDown
                    size={16}
                    className={`text-[#e8b225] transition-transform duration-300 ${showDeepHq ? 'rotate-180' : ''}`}
                  />
                </button>
              </div>

              <div className="accordion-shell" data-open={showDeepHq ? 'true' : 'false'}>
                <div className="accordion-inner">
                  <div className="pt-6 space-y-7">
                    <TacticalIntel
                      slayMatrix={tacticalIntel.slayMatrix}
                      clutch={tacticalIntel.clutch}
                      hpHillControl={tacticalIntel.hpHillControl}
                      scrimVsTourney={tacticalIntel.scrimVsTourney}
                      seriesIntel={tacticalIntel.seriesIntel}
                    />
                    <div className="pt-5 border-t border-white/[0.06]">
                      <TierPerformance tierList={tierList} />
                    </div>
                    <div className="pt-5 border-t border-white/[0.06]">
                      <OpponentList opponentList={opponentList} onSelectOpponent={jumpToOpponent} />
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'maps' && (
            <section className="animate-fadeIn">
              <MapsTab
                matches={filteredMatches}
                initialMode={mapsModeJump}
                onOpenMatch={jumpToMatch}
                showToast={showToast}
              />
            </section>
          )}

          {activeTab === 'matches' && (
            <section className="animate-fadeIn">
              <MatchList
                matches={filteredMatches}
                onSaveMatch={handleSaveFullMatch}
                onDeleteMatch={handleDeleteMatch}
                onOpenScrimModal={handleOpenScrimModal}
                onApplyAlias={handleApplyAlias}
                initialSearch={matchSearchJump}
                initialExpandedId={matchExpandJump}
                showToast={showToast}
              />
            </section>
          )}

          {activeTab === 'players' && (
            <section className="animate-fadeIn space-y-5">
              {/* Single calm Roster toolbar */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <div className="relative flex-1 sm:flex-none">
                    <Search size={14} className="absolute left-3 top-2.5 text-[#8b95a5]" />
                    <input
                      type="text"
                      value={playerSearch}
                      onChange={e => setPlayerSearch(e.target.value)}
                      placeholder="Find player..."
                      className="w-full sm:w-44 bg-white/[0.04] border border-white/[0.06] focus:border-[#e8b225]/60 text-white text-sm pl-8 pr-7 py-1.5 rounded-full outline-none transition-colors"
                    />
                    {playerSearch && (
                      <button
                        type="button"
                        onClick={() => setPlayerSearch('')}
                        className="absolute right-2.5 top-2 text-[#8b95a5] hover:text-white cursor-pointer"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>

                  <FilterPills
                    compact
                    options={PLAYER_MODE_OPTIONS}
                    value={playerModeFilter}
                    onChange={setPlayerModeFilter}
                  />
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {/* Compact Sort selector */}
                  <div className="flex items-center bg-white/[0.04] border border-white/[0.06] rounded-full px-2.5 py-1 gap-1.5">
                    <select
                      value={sortKey}
                      onChange={e => setSortKey(e.target.value)}
                      aria-label="Sort players by"
                      className="bg-transparent text-xs text-[#e2e8f0] outline-none cursor-pointer"
                    >
                      <option value="impact" className="bg-[#0f131a]">Sort: Impact</option>
                      <option value="kd" className="bg-[#0f131a]">Sort: K/D</option>
                      <option value="kpm" className="bg-[#0f131a]">Sort: KPM</option>
                      <option value="killShare" className="bg-[#0f131a]">Sort: Kill%</option>
                      <option value="objShare" className="bg-[#0f131a]">Sort: OBJ%</option>
                      <option value="formDelta" className="bg-[#0f131a]">Sort: Form</option>
                      <option value="tierDiff" className="bg-[#0f131a]">Sort: Big Game</option>
                      <option value="win" className="bg-[#0f131a]">Sort: Win%</option>
                      <option value="games" className="bg-[#0f131a]">Sort: Maps</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setSortAsc(prev => !prev)}
                      title={sortAsc ? 'Ascending' : 'Descending'}
                      className="text-[#8b95a5] hover:text-[#e8b225] cursor-pointer"
                    >
                      <ArrowUpDown size={12} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setViewMode(v => (v === 'cards' ? 'table' : 'cards'))}
                    className="p-2 rounded-full bg-white/[0.04] border border-white/[0.06] hover:border-white/20 text-[#9aa5b5] hover:text-white cursor-pointer transition-colors"
                    title={viewMode === 'cards' ? 'Table view' : 'Card view'}
                  >
                    {viewMode === 'cards' ? <Table size={14} /> : <LayoutGrid size={14} />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsCompareModalOpen(true)}
                    className="px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.06] hover:border-[#e8b225]/50 text-[#e2e8f0] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <GitCompareArrows size={13} className="text-[#e8b225]" />
                    Compare
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsAliasModalOpen(true)}
                    className="px-3 py-1.5 rounded-full bg-[#e8b225]/12 hover:bg-[#e8b225]/20 text-[#f5c84c] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Users size={13} />
                    Aliases
                  </button>
                </div>
              </div>

              {viewMode === 'cards' ? (
                <PlayerCardsGrid
                  players={playerStats}
                  matches={filteredMatches}
                  highlightedPlayer={highlightedPlayer}
                />
              ) : (
                <PlayerTableView
                  players={playerStats}
                  sortKey={sortKey}
                  onSortChange={handleSortChange}
                />
              )}
            </section>
          )}

          {activeTab === 'add' && (
            <section className="animate-fadeIn">
              <BatchUploadModal
                matches={matches}
                onMatchSaved={handleMatchSavedFromUpload}
                onApplyAlias={handleApplyAlias}
                showToast={showToast}
                onOpenScrimModal={handleOpenScrimModal}
                onOpenAliasModal={() => setIsAliasModalOpen(true)}
                onGoToMatches={() => changeTab('matches')}
              />
            </section>
          )}
        </main>
      </div>

      <AliasManagerModal
        isOpen={isAliasModalOpen}
        onClose={() => setIsAliasModalOpen(false)}
        matches={matches}
        onAliasesUpdated={loadMatches}
      />

      <PlayerCompareModal
        isOpen={isCompareModalOpen}
        onClose={() => setIsCompareModalOpen(false)}
        players={playerStats}
      />

      <ScrimCardModal
        isOpen={isScrimModalOpen}
        onClose={() => setIsScrimModalOpen(false)}
        selectedMatches={scrimMatches}
        showToast={showToast}
      />

      <MobileNav activeTab={activeTab} onTabChange={changeTab} />

      <Toast
        message={toast.message}
        actionLabel={toast.actionLabel}
        onAction={toast.onAction}
      />
    </div>
  );
}
