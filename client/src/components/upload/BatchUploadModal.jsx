import React, { useState, useRef, useMemo, useEffect } from 'react';
import { api } from '../../api/client';
import { calculateOpponents, getTierWeight } from '../../engine/tierAnalytics';
import { formatDiscordRecap } from '../../engine/seriesGrouping';
import {
  GAME_TYPES,
  gameTypeLabel,
  normalizeGameType,
  normalizeMode,
  normalizeTier,
  tierLabel
} from '../../config/matchOptions';
import { THEME_CLASSES } from '../../config/theme';
import TierSelect from '../common/TierSelect';
import MatchEditor from '../matches/MatchEditor';
import StreamerLinkBanner from './StreamerLinkBanner';
import {
  findStreamerPlayers,
  getKnownSquadPlayers,
  replacePlayerNameInMatch
} from '../../utils/streamerMode';
import {
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ArrowRight,
  Sparkles,
  Layers,
  RotateCcw,
  Copy,
  Users
} from 'lucide-react';

function shrinkImage(file) {
  return new Promise(resolve => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 2000 / img.width);
      const canvas = document.createElement('canvas');
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(objectUrl);
      canvas.toBlob(blob => resolve(blob || file), 'image/jpeg', 0.88);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

export default function BatchUploadModal({
  matches = [],
  onMatchSaved,
  onApplyAlias,
  showToast,
  onOpenScrimModal,
  onOpenAliasModal,
  onGoToMatches
}) {
  const [queue, setQueue] = useState([]);
  const [queueIndex, setQueueIndex] = useState(0);
  const [lastSavedBatch, setLastSavedBatch] = useState([]);
  const [seriesOpponent, setSeriesOpponent] = useState('');
  const [seriesTier, setSeriesTier] = useState('');
  const [seriesGameType, setSeriesGameType] = useState('scrim');
  const [isDragging, setIsDragging] = useState(false);
  const [dismissedStreamerIds, setDismissedStreamerIds] = useState(new Set());
  const [linkedMap, setLinkedMap] = useState({});
  const [editorRevision, setEditorRevision] = useState(0);
  const fileInputRef = useRef(null);
  const previewUrlsRef = useRef([]);

  const priorOpponents = useMemo(() => calculateOpponents(matches), [matches]);
  const knownSquadPlayers = useMemo(() => {
    const base = getKnownSquadPlayers(matches);
    const seen = new Set(base.map(p => p.name.toLowerCase()));
    // Also include newly created player names linked during this batch
    Object.values(linkedMap).forEach(name => {
      if (name && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        base.push({ name, games: 0 });
      }
    });
    return base;
  }, [matches, linkedMap]);

  useEffect(() => () => {
    previewUrlsRef.current.forEach(url => URL.revokeObjectURL(url));
    previewUrlsRef.current = [];
  }, []);

  const clearQueue = () => {
    previewUrlsRef.current.forEach(url => URL.revokeObjectURL(url));
    previewUrlsRef.current = [];
    setQueue([]);
    setQueueIndex(0);
    setDismissedStreamerIds(new Set());
    setLinkedMap({});
  };

  const applySeriesDetailsToAll = () => {
    const opp = seriesOpponent.trim();
    const tier = normalizeTier(seriesTier);
    const gt = normalizeGameType(seriesGameType);

    setQueue(prev =>
      prev.map(q => {
        if (!q.match) return q;
        return {
          ...q,
          match: {
            ...q.match,
            ...(opp ? { opponent: opp } : {}),
            ...(tier ? { tier } : {}),
            game_type: gt
          }
        };
      })
    );

    if (showToast) {
      const oppPart = opp ? `${opp} · ` : '';
      const tierPart = tier ? `${tierLabel(tier)} · ` : '';
      showToast(`Synced ${oppPart}${tierPart}${gameTypeLabel(gt)} to queue.`);
    }
  };

  const parseSingleItem = async (itemIndex, file) => {
    setQueue(prev => prev.map((q, idx) => (idx === itemIndex ? { ...q, status: 'proc', error: null } : q)));
    try {
      const shrunkBlob = await shrinkImage(file);
      const response = await api.parseScreenshot(shrunkBlob);
      const matchData = response.match;
      if (matchData) {
        matchData.mode = normalizeMode(matchData.mode) || matchData.mode || '';
        matchData.tier = normalizeTier(seriesTier || matchData.tier);
        matchData.game_type = normalizeGameType(seriesGameType);
        if (seriesOpponent.trim()) matchData.opponent = seriesOpponent.trim();
        // Auto-apply any streamer-mode links the user already made in this batch
        Object.entries(linkedMap).forEach(([oldName, newName]) => {
          const updated = replacePlayerNameInMatch(matchData, oldName, newName);
          matchData.us = updated.us;
        });
      }

      setQueue(prev => {
        const seenInBatch = prev.some(
          (other, idx) => idx !== itemIndex && other.match?.id && matchData?.id && other.match.id === matchData.id
        );
        return prev.map((q, idx) =>
          idx === itemIndex
            ? {
                ...q,
                status: 'ready',
                match: matchData,
                duplicate: Boolean(response.duplicate || seenInBatch),
                inBatchDuplicate: seenInBatch
              }
            : q
        );
      });
    } catch (err) {
      setQueue(prev => prev.map((q, idx) => (idx === itemIndex ? { ...q, status: 'err', error: err.message } : q)));
    }
  };

  const handleFiles = async (files) => {
    const fileList = Array.from(files || []).filter(f => f.type.startsWith('image/'));
    if (!fileList.length) return;
    if (fileInputRef.current) fileInputRef.current.value = '';

    previewUrlsRef.current.forEach(url => URL.revokeObjectURL(url));
    const urls = fileList.map(f => URL.createObjectURL(f));
    previewUrlsRef.current = urls;

    setLastSavedBatch([]);
    setQueue(
      fileList.map((f, i) => ({
        idx: i,
        file: f,
        name: f.name,
        previewUrl: urls[i],
        status: 'wait',
        match: null,
        duplicate: false,
        inBatchDuplicate: false,
        error: null
      }))
    );
    setQueueIndex(0);

    for (let i = 0; i < fileList.length; i++) {
      await parseSingleItem(i, fileList[i]);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer?.files);
  };

  const cur = queue[queueIndex];

  const activeStreamerPlayers = useMemo(() => {
    if (!cur?.match) return [];
    const found = findStreamerPlayers(cur.match.us);
    return found.filter(entry => !dismissedStreamerIds.has(`${queueIndex}:${entry.name.toLowerCase()}`));
  }, [cur, queueIndex, dismissedStreamerIds]);

  const handleLinkStreamer = async (oldName, newName, options = {}) => {
    const cleanNew = newName.trim();
    if (!cleanNew) return;

    setLinkedMap(prev => ({ ...prev, [oldName]: cleanNew }));
    setQueue(prev =>
      prev.map((q, idx) => {
        if (!q.match) return q;
        const shouldApply = options.syncQueue || idx === queueIndex;
        if (!shouldApply) return q;
        return { ...q, match: replacePlayerNameInMatch(q.match, oldName, cleanNew) };
      })
    );
    setEditorRevision(r => r + 1);

    if (options.saveAlias && onApplyAlias) {
      await onApplyAlias(oldName, cleanNew);
    }

    if (showToast) {
      const scope = options.syncQueue ? ' across batch' : '';
      const aliasNote = options.saveAlias ? ' · alias saved' : '';
      showToast(`Linked ${oldName} → ${cleanNew}${scope}${aliasNote}`);
    }
  };

  const handleDismissStreamers = () => {
    setDismissedStreamerIds(prev => {
      const next = new Set(prev);
      activeStreamerPlayers.forEach(entry => next.add(`${queueIndex}:${entry.name.toLowerCase()}`));
      return next;
    });
  };

  const advanceQueue = (newlySavedMatch, updatedQueue) => {
    if (newlySavedMatch) {
      setLastSavedBatch(prev => [...prev, newlySavedMatch]);
    }
    const currentQ = updatedQueue || queue;
    const nextIdx = currentQ.findIndex((q, i) => i > queueIndex && q.status !== 'saved');
    if (nextIdx !== -1) {
      setQueueIndex(nextIdx);
      return;
    }
    const anyUnsaved = currentQ.findIndex(q => q.status !== 'saved');
    if (anyUnsaved !== -1) {
      setQueueIndex(anyUnsaved);
      return;
    }
    clearQueue();
    if (showToast) showToast('All batch matches saved.');
  };

  const handleSaveCurrent = async (payload, renames = {}) => {
    try {
      // Carry forward any batch streamer-mode alias renames made for this match
      const mergedRenames = { ...renames };
      const savedMatch = await api.saveMatch(payload, mergedRenames);
      if (showToast) showToast('Match saved.');
      if (onMatchSaved) onMatchSaved(savedMatch);

      const updatedQueue = queue.map((q, i) => (i === queueIndex ? { ...q, status: 'saved', match: savedMatch } : q));
      setQueue(updatedQueue);
      advanceQueue(savedMatch, updatedQueue);
      return savedMatch;
    } catch (err) {
      if (showToast) showToast(`Save failed: ${err.message}`);
      return null;
    }
  };

  const handleCopyRecap = async () => {
    const text = formatDiscordRecap(lastSavedBatch);
    try {
      await navigator.clipboard.writeText(text);
      if (showToast) showToast('Discord recap copied.');
    } catch {
      if (showToast) showToast('Could not access clipboard.');
    }
  };

  return (
    <div className="mb-10 space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-mono-num text-[#7d90a6]">
          Step 1: Drop screenshots · Step 2: Verify side-by-side · Step 3: Share recap
        </span>
        {onOpenAliasModal && (
          <button
            type="button"
            onClick={onOpenAliasModal}
            className="px-2.5 py-1 bg-[#111723] hover:bg-[#161e2e] border border-[#223046] hover:border-[#f5b700] text-[#f5b700] text-xs font-display flex items-center gap-1.5 rounded-sm cursor-pointer"
          >
            <Users size={13} />
            ALIASES
          </button>
        )}
      </div>

      {/* Step 3: Post-Scrim Recap */}
      {lastSavedBatch.length > 0 && queue.length === 0 && (
        <div className="bg-[#0c111a] border-2 border-[#10b981] p-5 clip-corner shadow-xl animate-fadeIn space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <div className="text-white font-display font-semibold text-lg flex items-center gap-2">
                <CheckCircle2 size={18} className="text-[#10b981]" />
                <span>
                  {lastSavedBatch.length} {lastSavedBatch.length === 1 ? 'MAP' : 'MAPS'} SAVED —{' '}
                  {lastSavedBatch.filter(m => m.result === 'W').length}W /{' '}
                  {lastSavedBatch.filter(m => m.result === 'L').length}L
                </span>
              </div>
              <div className="flex flex-wrap gap-2 mt-2">
                {lastSavedBatch.map((sm, idx) => (
                  <div key={sm.id || idx} className="bg-[#111723] border border-[#223046] px-2.5 py-1 rounded-sm text-[11px] font-mono-num flex items-center gap-1.5">
                    <span className="text-[#f5b700] font-bold">M{idx + 1}</span>
                    <span className="text-white font-semibold">{sm.map || 'MAP'}</span>
                    <span className={sm.result === 'W' ? 'text-[#10b981] font-bold' : 'text-[#ff334b] font-bold'}>
                      {sm.score_us}–{sm.score_them}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button type="button" onClick={handleCopyRecap} className={`px-3 py-2 ${THEME_CLASSES.btnGhost} text-xs rounded-sm flex items-center gap-1.5 cursor-pointer`}>
                <Copy size={13} />
                COPY RECAP
              </button>
              <button type="button" onClick={() => onOpenScrimModal && onOpenScrimModal(lastSavedBatch)} className={`px-4 py-2 ${THEME_CLASSES.btnPrimary} text-xs rounded-sm flex items-center gap-1.5 cursor-pointer`}>
                <Sparkles size={14} />
                SCRIM CARD
              </button>
              {onGoToMatches && (
                <button type="button" onClick={onGoToMatches} className={`px-3 py-2 ${THEME_CLASSES.btnSecondary} text-xs rounded-sm cursor-pointer`}>
                  VIEW MATCHES
                </button>
              )}
              <button type="button" onClick={() => setLastSavedBatch([])} className="text-xs font-mono-num text-[#7d90a6] hover:text-white px-2 cursor-pointer">
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Step 1: Drag-and-drop Zone */}
      <div
        onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`bg-[#111723] border-2 border-dashed transition-colors p-6 text-center rounded-sm ${
          isDragging ? 'border-[#f5b700] bg-[#f5b700]/10' : 'border-[#354b6d] hover:border-[#f5b700]'
        }`}
      >
        <input
          type="file"
          ref={fileInputRef}
          accept="image/*"
          multiple
          onChange={e => handleFiles(e.target.files)}
          className="hidden"
        />
        <UploadCloud size={34} className="mx-auto text-[#f5b700] mb-2" />
        <p className="font-display text-lg text-white font-bold mb-1 m-0">
          {isDragging ? 'DROP SCREENSHOTS NOW' : 'DRAG & DROP SCOREBOARDS'}
        </p>
        <p className="text-xs text-[#7d90a6] font-mono-num mb-3">
          Select one or multiple end-game Match Details images
        </p>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className={`px-5 py-2 ${THEME_CLASSES.btnPrimary} text-sm rounded-sm cursor-pointer`}
        >
          CHOOSE FILES
        </button>
      </div>

      {/* Queue Bar & Series Defaults */}
      {queue.length > 0 && (
        <div className="bg-[#111723] border border-[#223046] p-3 rounded-sm space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
            <div className="flex items-center gap-2">
              <span className="text-[#f5b700] font-display font-medium text-sm">
                QUEUE ({queue.filter(q => q.status === 'saved').length}/{queue.length} SAVED)
              </span>
              <span className="text-[#7d90a6]">#{queueIndex + 1} active</span>
            </div>
            <button type="button" onClick={clearQueue} className="text-[11px] text-[#ff334b] hover:underline cursor-pointer">
              Cancel all
            </button>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {queue.map((q, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setQueueIndex(idx)}
                className={`px-2.5 py-1 text-xs font-mono-num border whitespace-nowrap flex items-center gap-1 rounded-xs cursor-pointer ${
                  idx === queueIndex
                    ? 'border-[#f5b700] text-white bg-[#f5b700]/15'
                    : q.status === 'saved'
                    ? 'border-[#10b981] text-[#10b981] bg-[#10b981]/10'
                    : q.status === 'err'
                    ? 'border-[#ff334b] text-[#ff334b]'
                    : 'border-[#223046] text-[#7d90a6] bg-[#080c14]'
                }`}
              >
                <span>#{idx + 1}</span>
                {q.status === 'saved' && <CheckCircle2 size={11} />}
                {q.status === 'err' && <XCircle size={11} />}
                {q.status === 'ready' && q.duplicate && <AlertTriangle size={11} className="text-[#f5b700]" />}
              </button>
            ))}
          </div>

          {queue.length > 1 && (() => {
            const matchedOpp = seriesOpponent.trim()
              ? priorOpponents.find(o => o.name.toLowerCase() === seriesOpponent.trim().toLowerCase())
              : null;
            const prevTier = normalizeTier(matchedOpp?.tier || '');
            const nextTier = normalizeTier(seriesTier || '');
            const tierMoved = Boolean(prevTier && nextTier && prevTier !== nextTier);
            const movedUp = tierMoved && getTierWeight(nextTier) < getTierWeight(prevTier);

            return (
            <div className="pt-2.5 border-t border-[#223046]/70 space-y-2 text-xs font-mono-num">
              <div className="flex flex-wrap items-center gap-2">
                <Layers size={13} className="text-[#f5b700]" />
                <span className="font-display font-medium text-[#f5b700]">SERIES DEFAULTS:</span>
                <select
                  value={priorOpponents.some(o => o.name.toLowerCase() === seriesOpponent.toLowerCase()) ? seriesOpponent : ''}
                  onChange={e => {
                    const val = e.target.value;
                    if (!val) return;
                    setSeriesOpponent(val);
                    const found = priorOpponents.find(o => o.name.toLowerCase() === val.toLowerCase());
                    if (found?.tier) setSeriesTier(normalizeTier(found.tier));
                  }}
                  className="bg-[#080c14] border border-[#354b6d] text-white px-2 py-1 text-xs rounded-xs"
                >
                  <option value="">Past opponent...</option>
                  {priorOpponents.map(o => (
                    <option key={o.name} value={o.name}>{o.name}{o.tier ? ` [${o.tier}]` : ''}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={seriesOpponent}
                  onChange={e => setSeriesOpponent(e.target.value)}
                  placeholder="Or custom opponent"
                  className="bg-[#080c14] border border-[#354b6d] text-white px-2 py-1 text-xs rounded-xs w-36"
                />
                <TierSelect value={seriesTier} onChange={setSeriesTier} />
                <select
                  value={normalizeGameType(seriesGameType)}
                  onChange={e => setSeriesGameType(e.target.value)}
                  className="bg-[#080c14] border border-[#354b6d] text-white px-2 py-1 text-xs rounded-xs"
                >
                  {GAME_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
                <button
                  type="button"
                  onClick={applySeriesDetailsToAll}
                  className={`px-2.5 py-1 ${THEME_CLASSES.btnPrimary} text-[11px] rounded-xs cursor-pointer`}
                >
                  SYNC ALL
                </button>
              </div>
              {tierMoved && (
                <p className={`text-[11px] m-0 ${movedUp ? 'text-[#4ade80]' : 'text-[#fb7185]'}`}>
                  {movedUp ? '↑' : '↓'} {matchedOpp.name} moved {prevTier} → {nextTier}. Past matches stay {prevTier}; only new maps use {nextTier}.
                </p>
              )}
            </div>
            );
          })()}
        </div>
      )}

      {/* Step 2: Active Item Review (Split View with Screenshot Preview) */}
      {cur && (
        <div className="bg-[#0c111a] border border-[#223046] p-4 rounded-sm shadow-xl">
          {cur.status === 'wait' && (
            <p className="text-center py-8 text-xs font-mono-num text-[#7d90a6]">Waiting in queue...</p>
          )}

          {cur.status === 'proc' && (
            <div className="text-center py-8">
              <span className="inline-block w-5 h-5 rounded-full border-2 border-[#f5b700] border-t-transparent animate-spin mb-2" />
              <p className="font-display text-lg text-[#f5b700]">ANALYZING #{queueIndex + 1}...</p>
            </div>
          )}

          {cur.status === 'err' && (
            <div className="text-center py-6 space-y-3">
              <p className="text-sm font-bold text-[#ff334b] m-0">FAILED: {cur.error}</p>
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => parseSingleItem(queueIndex, cur.file)}
                  className={`px-4 py-1.5 ${THEME_CLASSES.btnPrimary} text-xs rounded-sm inline-flex items-center gap-1 cursor-pointer`}
                >
                  <RotateCcw size={13} />
                  RETRY
                </button>
                <button
                  type="button"
                  onClick={() => advanceQueue(null)}
                  className={`px-4 py-1.5 ${THEME_CLASSES.btnGhost} text-xs rounded-sm cursor-pointer`}
                >
                  SKIP
                </button>
              </div>
            </div>
          )}

          {cur.status === 'saved' && (
            <div className="text-center py-6">
              <p className="font-display text-xl text-[#10b981] font-bold mb-3">SAVED</p>
              <button
                type="button"
                onClick={() => advanceQueue(null)}
                className={`px-6 py-1.5 ${THEME_CLASSES.btnPrimary} text-sm rounded-sm inline-flex items-center gap-1 cursor-pointer`}
              >
                NEXT <ArrowRight size={14} />
              </button>
            </div>
          )}

          {cur.status === 'ready' && cur.match && (
            <div className="space-y-3">
              {cur.duplicate && (
                <div className="bg-[#f5b700]/15 border border-[#f5b700] text-[#ffd700] p-2.5 text-xs font-mono-num flex items-center gap-2 rounded-sm">
                  <AlertTriangle size={15} />
                  <span>
                    {cur.inBatchDuplicate
                      ? 'DUPLICATE IN THIS BATCH: Another queued screenshot has the same match ID.'
                      : 'DUPLICATE DETECTED: This match already exists in the database.'}
                  </span>
                </div>
              )}

              {activeStreamerPlayers.length > 0 && (
                <StreamerLinkBanner
                  streamerPlayers={activeStreamerPlayers}
                  knownPlayers={knownSquadPlayers}
                  onLink={handleLinkStreamer}
                  onDismiss={handleDismissStreamers}
                  queueCount={queue.length}
                />
              )}

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
                {/* Left: Screenshot Preview */}
                <div className="xl:col-span-5 bg-[#080c14] border border-[#223046] p-2 rounded-sm xl:sticky xl:top-4">
                  <div className="text-[10px] font-mono-num text-[#7d90a6] mb-1.5 truncate">
                    {cur.name}
                  </div>
                  <img
                    src={cur.previewUrl}
                    alt={`Uploaded scoreboard ${queueIndex + 1}`}
                    className="w-full h-auto rounded-xs border border-[#223046]/60 object-contain max-h-[65vh]"
                  />
                </div>

                {/* Right: Shared Full MatchEditor */}
                <div className="xl:col-span-7">
                  <MatchEditor
                    key={`${queueIndex}-${editorRevision}-${cur.match.id}-${cur.match.opponent}-${cur.match.tier}-${cur.match.game_type}`}
                    match={cur.match}
                    onSave={handleSaveCurrent}
                    priorOpponents={priorOpponents}
                    onApplyAlias={onApplyAlias}
                    showToast={showToast}
                    title={`VERIFY SCREENSHOT #${queueIndex + 1}`}
                    subtitle="Compare against the image on the left. Fix any OCR misread before saving."
                    saveLabel={cur.duplicate ? 'SAVE ANYWAY' : activeStreamerPlayers.length > 0 ? 'SAVE UNLINKED' : 'SAVE MATCH'}
                    extraActions={
                      <button
                        type="button"
                        onClick={() => advanceQueue(null)}
                        className={`px-3 py-1.5 ${THEME_CLASSES.btnGhost} text-xs rounded-sm cursor-pointer`}
                      >
                        SKIP
                      </button>
                    }
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
