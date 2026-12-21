import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { api } from '../../api/client';
import {
  Users,
  Tag,
  Plus,
  Search,
  ArrowRight,
  X,
  AlertCircle,
  Check,
  Sparkles,
  RefreshCw,
  Trash2
} from 'lucide-react';
import { THEME_CLASSES } from '../../config/theme';

export default function AliasManagerModal({ isOpen, onClose, matches = [], onAliasesUpdated }) {
  const bodyRef = useRef(null);
  const [aliases, setAliases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [filterText, setFilterText] = useState('');
  const [activeSubTab, setActiveSubTab] = useState('unmapped'); // 'unmapped' | 'roster'
  const [message, setMessage] = useState(null);
  const [updateHistory, setUpdateHistory] = useState(true);

  const [inputRaw, setInputRaw] = useState('');
  const [selectedCanonical, setSelectedCanonical] = useState('');
  const [customCanonical, setCustomCanonical] = useState('');
  const [unmappedTargets, setUnmappedTargets] = useState({});

  const showFeedback = (text, type = 'success') => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 3500);
  };

  const loadAliases = useCallback(async () => {
    setLoading(true);
    try {
      const records = await api.getAliasRecords();
      setAliases(records || []);
    } catch {
      try {
        const dict = await api.getAliases();
        setAliases(
          Object.entries(dict || {}).map(([raw, canonical]) => ({
            raw_name: raw,
            canonical_name: canonical
          }))
        );
      } catch {
        showFeedback('Could not fetch aliases from server.', 'error');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) loadAliases();
  }, [isOpen, loadAliases]);

  // Match-history player appearance counts
  const playerCounts = useMemo(() => {
    const counts = new Map();
    matches.forEach(m => {
      (m.us || []).forEach(p => {
        const name = (p.name || '').trim();
        if (!name || name === '?') return;
        counts.set(name, (counts.get(name) || 0) + 1);
      });
    });
    return counts;
  }, [matches]);

  // Canonical profiles: explicitly targeted in aliases OR names appearing in >= 2 matches
  const allCanonicalNames = useMemo(() => {
    const set = new Set();
    aliases.forEach(a => {
      if (a.canonical_name) set.add(a.canonical_name.trim());
    });
    playerCounts.forEach((count, name) => {
      if (count >= 2) set.add(name);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [aliases, playerCounts]);

  // All names available as merge targets (including 1-match names)
  const allKnownNames = useMemo(() => {
    const set = new Set(allCanonicalNames);
    playerCounts.forEach((_, name) => set.add(name));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allCanonicalNames, playerCounts]);

  // Group aliases by canonical player
  const canonicalGroups = useMemo(() => {
    const map = new Map();
    allCanonicalNames.forEach(c => map.set(c, []));
    aliases.forEach(a => {
      const c = (a.canonical_name || '').trim();
      if (!c) return;
      if (!map.has(c)) map.set(c, []);
      map.get(c).push(a.raw_name);
    });
    return Array.from(map.entries()).map(([canonical, rawList]) => ({
      canonical,
      count: playerCounts.get(canonical) || 0,
      variants: Array.from(new Set(rawList)).sort()
    }));
  }, [aliases, allCanonicalNames, playerCounts]);

  // Real unmapped list: every match-history name that is NOT already a raw alias key
  // (Allows merging typos, alt tags, and split profiles into any other canonical player)
  const unmappedCandidates = useMemo(() => {
    const rawAliasSet = new Set(aliases.map(a => a.raw_name.toLowerCase().trim()));
    const canonicalTargetSet = new Set(aliases.map(a => a.canonical_name.toLowerCase().trim()));

    return Array.from(playerCounts.entries())
      .filter(([name]) => !rawAliasSet.has(name.toLowerCase()))
      .map(([name, count]) => ({
        name,
        count,
        isEstablished: canonicalTargetSet.has(name.toLowerCase()) || count >= 3
      }))
      .sort((a, b) => Number(a.isEstablished) - Number(b.isEstablished) || a.count - b.count);
  }, [aliases, playerCounts]);

  const filteredGroups = useMemo(() => {
    if (!filterText.trim()) return canonicalGroups;
    const q = filterText.toLowerCase();
    return canonicalGroups.filter(
      g =>
        g.canonical.toLowerCase().includes(q) ||
        g.variants.some(v => v.toLowerCase().includes(q))
    );
  }, [canonicalGroups, filterText]);

  const handleAddAlias = async (raw, canonical) => {
    const cleanRaw = (raw || '').trim();
    const cleanCanonical = (canonical || '').trim();

    if (!cleanRaw || !cleanCanonical) {
      showFeedback('Both alias and target player name are required.', 'error');
      return;
    }
    if (cleanRaw.toLowerCase() === cleanCanonical.toLowerCase()) {
      showFeedback('Alias cannot match target player name.', 'error');
      return;
    }

    setSaving(true);
    try {
      const res = await api.applyAlias(cleanRaw, cleanCanonical, updateHistory);
      setAliases(prev => {
        const filtered = prev.filter(a => a.raw_name.toLowerCase() !== cleanRaw.toLowerCase());
        return [...filtered, { raw_name: cleanRaw, canonical_name: cleanCanonical }];
      });
      setInputRaw('');
      setSelectedCanonical('');
      setCustomCanonical('');
      const histText = updateHistory
        ? ` · updated ${res.rows_updated} past ${res.rows_updated === 1 ? 'row' : 'rows'}`
        : '';
      showFeedback(`Mapped "${cleanRaw}" → "${cleanCanonical}"${histText}`);
      if (onAliasesUpdated) onAliasesUpdated();
    } catch (err) {
      showFeedback(`Failed to save alias: ${err.message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAlias = async (rawName) => {
    try {
      await api.deleteAlias(rawName);
      setAliases(prev => prev.filter(a => a.raw_name !== rawName));
      showFeedback(`Removed alias "${rawName}".`);
      if (onAliasesUpdated) onAliasesUpdated();
    } catch (err) {
      showFeedback(`Failed to delete alias: ${err.message}`, 'error');
    }
  };

  const handleQuickMap = (rawName) => {
    const target = unmappedTargets[rawName];
    if (!target) {
      showFeedback('Select a target player first.', 'error');
      return;
    }
    handleAddAlias(rawName, target);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-[#0c111a] border border-[#223046] w-full max-w-xl max-h-[90vh] flex flex-col clip-corner shadow-2xl relative">
        {/* Header */}
        <div className="p-3 sm:p-4 border-b border-[#223046] flex items-center justify-between gap-2 bg-[#111723]/95">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="hidden sm:flex w-8 h-8 shrink-0 rounded-sm bg-[#f5b700]/10 border border-[#f5b700]/30 items-center justify-center text-[#f5b700]">
              <Users size={18} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-display font-medium text-white tracking-wider m-0">
                ROSTER & ALIAS MANAGER
              </h2>
              <p className="hidden sm:block text-[11px] font-mono-num text-[#7d90a6] m-0">
                Merge duplicate gamertags in past matches and automate future OCR
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close alias manager"
            className="p-1.5 text-[#7d90a6] hover:text-white cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {message && (
          <div
            className={`px-4 py-2 text-xs font-mono-num flex items-center gap-2 ${
              message.type === 'error'
                ? 'bg-[#ff334b]/15 text-[#ff334b] border-b border-[#ff334b]/30'
                : 'bg-[#10b981]/15 text-[#10b981] border-b border-[#10b981]/30'
            }`}
          >
            {message.type === 'error' ? <AlertCircle size={14} /> : <Check size={14} />}
            <span>{message.text}</span>
          </div>
        )}

        <div ref={bodyRef} className="p-4 overflow-y-auto flex-1 space-y-4">
          {/* Manual Mapping Form */}
          <div className="bg-[#111723] border border-[#223046] p-3.5 rounded-sm space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-display text-[#f5b700] font-bold tracking-wider">
                <Sparkles size={14} />
                <span>MAP OR MERGE GAMERTAG</span>
              </div>
              <label className="flex items-center gap-1.5 text-[10px] font-mono-num text-[#a0aec0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={updateHistory}
                  onChange={e => setUpdateHistory(e.target.checked)}
                  className="accent-[#f5b700]"
                />
                <span>Rename past matches</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs font-mono-num">
              <div className="sm:col-span-5">
                <input
                  type="text"
                  value={inputRaw}
                  onChange={e => setInputRaw(e.target.value)}
                  placeholder="Raw tag / typo (e.g. sp4de)"
                  className="w-full bg-[#080c14] border border-[#354b6d] focus:border-[#f5b700] text-white px-2.5 py-1.5 rounded-sm outline-none"
                />
              </div>
              <div className="hidden sm:flex sm:col-span-1 items-center justify-center text-[#7d90a6]">
                <ArrowRight size={15} />
              </div>
              <div className="sm:col-span-4">
                <select
                  value={selectedCanonical}
                  onChange={e => setSelectedCanonical(e.target.value)}
                  className="w-full bg-[#080c14] border border-[#354b6d] focus:border-[#f5b700] text-white px-2.5 py-1.5 rounded-sm outline-none"
                >
                  <option value="">Target player...</option>
                  {allKnownNames.map(name => (
                    <option key={name} value={name}>{name}</option>
                  ))}
                  <option value="__NEW__">+ New canonical name</option>
                </select>
                {selectedCanonical === '__NEW__' && (
                  <input
                    type="text"
                    value={customCanonical}
                    onChange={e => setCustomCanonical(e.target.value)}
                    placeholder="Canonical name"
                    className="w-full mt-1.5 bg-[#080c14] border border-[#f5b700] text-[#ffd700] px-2.5 py-1 rounded-sm outline-none"
                  />
                )}
              </div>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  disabled={saving || !inputRaw.trim() || (!selectedCanonical && !customCanonical.trim())}
                  onClick={() => {
                    const canonical = selectedCanonical === '__NEW__' ? customCanonical : selectedCanonical;
                    handleAddAlias(inputRaw, canonical);
                  }}
                  className={`w-full h-full ${THEME_CLASSES.btnPrimary} text-xs py-1.5 px-2 rounded-sm flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40`}
                >
                  <Plus size={13} />
                  MAP
                </button>
              </div>
            </div>
          </div>

          {/* Subtabs */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#223046] pb-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setActiveSubTab('unmapped')}
                className={`px-3 py-1.5 text-xs font-display tracking-wider border rounded-xs flex items-center gap-1.5 cursor-pointer ${
                  activeSubTab === 'unmapped'
                    ? `${THEME_CLASSES.badgeGold} font-bold`
                    : 'border-[#223046] text-[#7d90a6] hover:text-white'
                }`}
              >
                <Tag size={13} />
                <span>MERGE PLAYERS ({unmappedCandidates.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('roster')}
                className={`px-3 py-1.5 text-xs font-display tracking-wider border rounded-xs flex items-center gap-1.5 cursor-pointer ${
                  activeSubTab === 'roster'
                    ? `${THEME_CLASSES.badgeGold} font-bold`
                    : 'border-[#223046] text-[#7d90a6] hover:text-white'
                }`}
              >
                <Users size={13} />
                <span>DIRECTORY ({canonicalGroups.length})</span>
              </button>
            </div>

            {activeSubTab === 'roster' && (
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-2 text-[#7d90a6]" />
                <input
                  type="text"
                  value={filterText}
                  onChange={e => setFilterText(e.target.value)}
                  placeholder="Filter..."
                  className="bg-[#080c14] border border-[#223046] text-white text-xs pl-8 pr-3 py-1 rounded-sm outline-none w-full sm:w-40"
                />
              </div>
            )}
          </div>

          {loading ? (
            <div className="text-center py-8 text-[#7d90a6] font-mono-num text-xs flex items-center justify-center gap-2">
              <RefreshCw size={14} className="animate-spin text-[#f5b700]" />
              Loading aliases...
            </div>
          ) : activeSubTab === 'unmapped' ? (
            <div className="space-y-2">
              {unmappedCandidates.length === 0 ? (
                <div className="bg-[#111723] border border-[#223046] p-6 text-center text-[#10b981] font-mono-num text-xs">
                  All match-history gamertags are linked.
                </div>
              ) : (
                unmappedCandidates.map(item => (
                  <div
                    key={item.name}
                    className="bg-[#111723] border border-[#223046] p-2.5 rounded-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono-num"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-white font-bold truncate">{item.name}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 border ${item.count <= 2 ? THEME_CLASSES.badgeGold : THEME_CLASSES.badgeNeutral}`}>
                        {item.count} {item.count === 1 ? 'map' : 'maps'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={unmappedTargets[item.name] || ''}
                        onChange={e => setUnmappedTargets(prev => ({ ...prev, [item.name]: e.target.value }))}
                        className="bg-[#080c14] border border-[#354b6d] text-white px-2 py-1 rounded-sm text-xs max-w-[160px]"
                      >
                        <option value="">Merge into...</option>
                        {allKnownNames
                          .filter(c => c.toLowerCase() !== item.name.toLowerCase())
                          .map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleQuickMap(item.name)}
                        className="bg-[#f5b700] hover:bg-[#ffd700] text-[#080c14] font-display font-medium px-2.5 py-1 rounded-sm flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowRight size={12} />
                        LINK
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {filteredGroups.length === 0 ? (
                <p className="text-xs text-[#7d90a6] font-mono-num text-center py-6">No matching players.</p>
              ) : (
                filteredGroups.map(group => (
                  <div key={group.canonical} className="bg-[#111723] border border-[#223046] p-3 rounded-sm">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#f5b700]" />
                        <span className="font-display font-medium text-white text-sm">{group.canonical}</span>
                        <span className="text-[10px] font-mono-num text-[#7d90a6]">{group.count}M</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCanonical(group.canonical);
                          bodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="text-[10px] font-display text-[#f5b700] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Plus size={11} />
                        Add alias
                      </button>
                    </div>
                    {group.variants.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {group.variants.map(variant => (
                          <span
                            key={variant}
                            className="bg-[#080c14] border border-[#354b6d]/60 text-xs font-mono-num px-2 py-0.5 rounded-xs inline-flex items-center gap-1.5"
                          >
                            <span className="text-[#e2e8f0]">{variant}</span>
                            <button
                              type="button"
                              onClick={() => handleDeleteAlias(variant)}
                              className="text-[#7d90a6] hover:text-[#ff334b] cursor-pointer"
                              aria-label={`Delete alias ${variant}`}
                            >
                              <Trash2 size={11} />
                            </button>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] font-mono-num text-[#5a6b82] italic m-0">
                        Exact OCR match only.
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <div className="p-3 border-t border-[#223046] bg-[#111723]/95 flex items-center justify-between text-[11px] font-mono-num text-[#7d90a6]">
          <span>Active aliases: <strong className="text-white">{aliases.length}</strong></span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-[#161e2e] hover:bg-[#223046] border border-[#354b6d] text-white font-display text-xs rounded-sm cursor-pointer"
          >
            CLOSE
          </button>
        </div>
      </div>
    </div>
  );
}
