import React, { useState } from 'react';
import { ShieldAlert, ArrowRight, UserPlus, Check, Link2 } from 'lucide-react';
import { THEME_CLASSES } from '../../config/theme';

export default function StreamerLinkBanner({
  streamerPlayers = [],
  knownPlayers = [],
  onLink,
  onDismiss,
  queueCount = 1
}) {
  const [targets, setTargets] = useState({});
  const [customNames, setCustomNames] = useState({});
  const [saveAlias, setSaveAlias] = useState(true);
  const [syncQueue, setSyncQueue] = useState(true);

  if (!streamerPlayers.length) return null;

  const handleLinkClick = (entry) => {
    const selected = targets[entry.name] || '';
    const finalName = selected === '__NEW__' ? (customNames[entry.name] || '').trim() : selected;
    if (!finalName) return;

    onLink(entry.name, finalName, {
      saveAlias,
      syncQueue: queueCount > 1 && syncQueue
    });
  };

  return (
    <div className="bg-[#f5b700]/10 border border-[#f5b700]/70 rounded-xl p-4 space-y-3 animate-fadeIn">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#f5b700]/20 border border-[#f5b700]/50 flex items-center justify-center text-[#f5b700] shrink-0">
            <ShieldAlert size={17} />
          </div>
          <div>
            <h4 className="font-display font-medium text-base text-white tracking-wider m-0 leading-tight">
              STREAMER MODE DETECTED ({streamerPlayers.length})
            </h4>
            <p className="text-[11px] font-mono-num text-[#cbd5e1] m-0 mt-0.5">
              Link anonymous ID{streamerPlayers.length === 1 ? '' : 's'} to an existing player or add a new one so their stats are preserved.
            </p>
          </div>
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="self-start sm:self-center text-[10px] font-mono-num text-[#7d90a6] hover:text-white cursor-pointer"
          >
            Ignore
          </button>
        )}
      </div>

      {/* Per-ID link rows */}
      <div className="space-y-2">
        {streamerPlayers.map(entry => {
          const selected = targets[entry.name] || '';
          const isNew = selected === '__NEW__';
          const customVal = customNames[entry.name] || '';
          const ready = isNew ? customVal.trim().length > 0 : Boolean(selected);

          return (
            <div
              key={entry.name}
              className="bg-[#0b101b]/95 border border-white/[0.08] rounded-lg p-3 flex flex-col md:flex-row md:items-center gap-2.5"
            >
              {/* Detected Anonymous ID + Stats clue so user knows who it is! */}
              <div className="min-w-0 md:w-52 shrink-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono-num font-bold text-sm text-[#ffd700] truncate">
                    {entry.name}
                  </span>
                  {entry.mvp && (
                    <span className="text-[9px] font-bold bg-[#f5b700] text-[#080c14] px-1 rounded-xs">
                      MVP
                    </span>
                  )}
                </div>
                <div className="text-[10px] font-mono-num text-[#7d90a6] mt-0.5">
                  {entry.kills}/{entry.deaths}/{entry.assists} · {entry.score} pts · {entry.impact} imp
                </div>
              </div>

              <ArrowRight size={14} className="hidden md:block text-[#7d90a6] shrink-0" />

              {/* Target Player Selector or New Name Input */}
              <div className="flex-1 flex flex-col sm:flex-row gap-2 min-w-0">
                <select
                  value={selected}
                  onChange={e => setTargets(prev => ({ ...prev, [entry.name]: e.target.value }))}
                  aria-label={`Link ${entry.name} to player`}
                  className="flex-1 bg-[#080c14] border border-[#354b6d] focus:border-[#f5b700] text-white text-xs font-mono-num px-2.5 py-2 rounded-md outline-none min-w-0"
                >
                  <option value="">Choose existing player...</option>
                  {knownPlayers.map(p => (
                    <option key={p.name} value={p.name}>
                      {p.name} ({p.games} {p.games === 1 ? 'map' : 'maps'})
                    </option>
                  ))}
                  <option value="__NEW__">+ Add new player</option>
                </select>

                {isNew && (
                  <div className="relative flex-1 min-w-0">
                    <UserPlus size={13} className="absolute left-2.5 top-2.5 text-[#f5b700]" />
                    <input
                      type="text"
                      value={customVal}
                      onChange={e => setCustomNames(prev => ({ ...prev, [entry.name]: e.target.value }))}
                      placeholder="Enter player name"
                      autoFocus
                      className="w-full bg-[#080c14] border border-[#f5b700] text-[#ffd700] text-xs font-mono-num pl-8 pr-2.5 py-2 rounded-md outline-none"
                    />
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={!ready}
                onClick={() => handleLinkClick(entry)}
                className={`shrink-0 px-3.5 py-2 text-xs font-display font-medium rounded-md inline-flex items-center justify-center gap-1.5 transition-all ${
                  ready
                    ? `${THEME_CLASSES.btnPrimary} cursor-pointer`
                    : 'bg-white/[0.06] text-[#5a6b82] cursor-not-allowed'
                }`}
              >
                <Link2 size={13} />
                <span>{isNew ? 'ADD & LINK' : 'LINK'}</span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Options */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] font-mono-num text-[#cbd5e1] pt-1">
        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={saveAlias}
            onChange={e => setSaveAlias(e.target.checked)}
            className="accent-[#f5b700]"
          />
          <span>Save as alias (auto-link next time)</span>
        </label>

        {queueCount > 1 && (
          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={syncQueue}
              onChange={e => setSyncQueue(e.target.checked)}
              className="accent-[#f5b700]"
            />
            <span className="inline-flex items-center gap-1">
              <Check size={11} className="text-[#10b981]" />
              Replace across all {queueCount} queued screenshots
            </span>
          </label>
        )}
      </div>
    </div>
  );
}
