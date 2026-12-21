import React, { useState, useMemo } from 'react';
import { Plus, Save, Star, Trash2, X } from 'lucide-react';
import TierPicker from '../common/TierPicker';
import ModePicker from '../common/ModePicker';
import GameTypePicker from '../common/GameTypePicker';
import { getModeId, normalizeTier } from '../../config/matchOptions';
import { getTierWeight } from '../../engine/tierAnalytics';
import { THEME_CLASSES } from '../../config/theme';
import { isStreamerModeName } from '../../utils/streamerMode';
import {
  buildMatchSavePayload,
  createEmptyPlayer,
  draftFromMatch,
  isDraftValid,
  resultMismatch,
  toInt
} from './matchEditorModel';

const INPUT_CLASS = 'w-full bg-[#080c14] border border-[#354b6d] text-white px-2.5 py-1.5 rounded-sm focus:outline-none focus:border-[#f5b700] text-xs font-mono-num';
const STAT_INPUT_CLASS = `${INPUT_CLASS} px-1.5 py-1 text-right`;

const KNOWN_MAPS = [
  'APOCALYPSE', 'COASTAL', 'COMBINE', 'CRASH', 'CROSSROADS', 'EXPRESS',
  'FIRING RANGE', 'HACIENDA', 'HACKNEY YARD', 'MELTDOWN', 'RAID', 'SLUMS',
  'STANDOFF', 'SUMMIT', 'TAKEOFF', 'TERMINAL', 'TUNISIA'
];

const TEAM_TABS = [
  { id: 'us', label: 'OUR TEAM' },
  { id: 'them', label: 'OPPONENT' }
];

let uidCounter = 1;
function nextUid() {
  return `p_${Date.now()}_${uidCounter++}`;
}

function attachUids(draft) {
  return {
    ...draft,
    us: (draft.us || []).map(p => ({ ...p, _uid: p._uid || nextUid(), _originalName: p._originalName || p.name })),
    them: (draft.them || []).map(p => ({ ...p, _uid: p._uid || nextUid(), _originalName: p._originalName || p.name }))
  };
}

function SectionLabel({ children, className = '' }) {
  return (
    <div className={`text-[10px] font-display font-medium text-[#7d90a6] tracking-[0.18em] flex items-center gap-1.5 ${className}`}>
      <span className="w-1 h-3 bg-[#f5b700]" />
      {children}
    </div>
  );
}

function selectInput(event) {
  event.target.select();
}

export default function MatchEditor({
  match,
  onSave,
  onCancel,
  showToast,
  priorOpponents = [],
  onApplyAlias,
  saveLabel = 'SAVE MATCH',
  title = 'EDIT MATCH',
  subtitle = 'Match details and both scoreboards save together.',
  extraActions = null
}) {
  const [draft, setDraft] = useState(() => attachUids(draftFromMatch(match)));
  const [team, setTeam] = useState('us');
  const [saving, setSaving] = useState(false);
  const [saveAliasesOnRename, setSaveAliasesOnRename] = useState(true);

  const isHardpoint = getModeId(draft.mode) === 'hardpoint';
  const statFields = useMemo(
    () =>
      isHardpoint
        ? [['score', 'Score'], ['kills', 'Kills'], ['deaths', 'Deaths'], ['assists', 'Assists'], ['impact', 'Impact'], ['time', 'Hill (s)']]
        : [['score', 'Score'], ['kills', 'Kills'], ['deaths', 'Deaths'], ['assists', 'Assists'], ['impact', 'Impact']],
    [isHardpoint]
  );

  const canSave = isDraftValid(draft);
  const mismatch = resultMismatch(draft);
  const activePlayers = draft[team] || [];
  const emptyNames = [...draft.us, ...draft.them].filter(p => !p.name.trim()).length;
  const modeMissing = !draft.mode;

  const mapListId = `maps-list-${match.id || 'new'}`;
  const oppListId = `opps-list-${match.id || 'new'}`;

  const updateField = (field, value) => {
    setDraft(prev => {
      const next = { ...prev, [field]: value };
      if (field === 'played_at') next.played_at_touched = true;
      if (field === 'opponent' && priorOpponents.length > 0) {
        const hit = priorOpponents.find(o => o.name.toLowerCase() === String(value || '').trim().toLowerCase());
        if (hit?.tier && !prev.tier) next.tier = normalizeTier(hit.tier);
      }
      if (field === 'score_us' || field === 'score_them') {
        const scoreUs = toInt(field === 'score_us' ? value : prev.score_us);
        const scoreThem = toInt(field === 'score_them' ? value : prev.score_them);
        if (scoreUs !== scoreThem) next.result = scoreUs > scoreThem ? 'W' : 'L';
      }
      return next;
    });
  };

  const updatePlayer = (uid, field, value) => {
    setDraft(prev => ({
      ...prev,
      [team]: prev[team].map(p => (p._uid === uid ? { ...p, [field]: value } : p))
    }));
  };

  const toggleMvp = (uid) => {
    setDraft(prev => ({
      ...prev,
      [team]: prev[team].map(p => ({ ...p, mvp: p._uid === uid ? !p.mvp : false }))
    }));
  };

  const addPlayer = () => {
    setDraft(prev => ({
      ...prev,
      [team]: [{ ...createEmptyPlayer(), _uid: nextUid(), _originalName: '' }, ...prev[team]]
    }));
  };

  const removePlayer = (uid) => {
    setDraft(prev => ({
      ...prev,
      [team]: prev[team].filter(p => p._uid !== uid)
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!canSave) {
      if (showToast) showToast('Pick a game mode and name every player.');
      return;
    }

    const renames = {};
    if (saveAliasesOnRename) {
      draft.us.forEach(p => {
        const orig = (p._originalName || '').trim();
        const curr = (p.name || '').trim();
        if (orig && curr && orig.toLowerCase() !== curr.toLowerCase()) {
          renames[orig] = curr;
        }
      });
    }

    setSaving(true);
    try {
      const payload = buildMatchSavePayload(match, draft);
      const saved = await onSave(payload, renames);
      if (saved) {
        if (onApplyAlias && Object.keys(renames).length > 0) {
          for (const [raw, canonical] of Object.entries(renames)) {
            await onApplyAlias(raw, canonical);
          }
        }
        if (onCancel) onCancel();
      } else {
        setSaving(false);
      }
    } catch {
      setSaving(false);
      if (showToast) showToast('Could not save the match.');
    }
  };

  const hasRenames = draft.us.some(p => {
    const orig = (p._originalName || '').trim();
    const curr = (p.name || '').trim();
    return orig && curr && orig.toLowerCase() !== curr.toLowerCase();
  });

  return (
    <form onSubmit={handleSubmit} className="bg-[#111723] border border-[#2a3a54] p-3 sm:p-4 rounded-sm">
      <datalist id={mapListId}>
        {KNOWN_MAPS.map(name => <option key={name} value={name} />)}
      </datalist>
      {priorOpponents.length > 0 && (
        <datalist id={oppListId}>
          {priorOpponents.map(opp => <option key={opp.name} value={opp.name} />)}
        </datalist>
      )}

      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <div className="text-xs font-display text-[#f5b700] tracking-[0.18em] font-bold">{title}</div>
          <p className="text-[10px] text-[#5a6b82] font-mono-num mt-0.5 m-0">{subtitle}</p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            aria-label="Cancel editing"
            className="shrink-0 p-1.5 text-[#7d90a6] hover:text-white border border-[#223046] hover:border-[#354b6d] rounded-sm transition-colors disabled:opacity-40 cursor-pointer"
          >
            <X size={15} />
          </button>
        )}
      </div>

      <div className="border-t border-[#223046] pt-3">
        <SectionLabel className="mb-2">MATCH INFO</SectionLabel>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono-num">
          <label className="block">
            <span className="block text-[10px] text-[#7d90a6] mb-1 uppercase tracking-wider">Opponent</span>
            <input
              type="text"
              list={priorOpponents.length > 0 ? oppListId : undefined}
              value={draft.opponent}
              onChange={event => updateField('opponent', event.target.value)}
              placeholder="Opponent team"
              className={INPUT_CLASS}
            />
          </label>

          <label className="block">
            <span className="block text-[10px] text-[#7d90a6] mb-1 uppercase tracking-wider">Map</span>
            <input
              type="text"
              list={mapListId}
              value={draft.map}
              onChange={event => updateField('map', event.target.value)}
              placeholder="Map name"
              className={`${INPUT_CLASS} uppercase`}
            />
          </label>

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-[#7d90a6] uppercase tracking-wider">Game mode</span>
              {!draft.mode && <span className="text-[#ff334b] text-[9px] font-bold">REQUIRED</span>}
            </div>
            <ModePicker value={draft.mode} onChange={value => updateField('mode', value)} />
          </div>

          <div>
            <span className="block text-[10px] text-[#7d90a6] mb-1 uppercase tracking-wider">Match category</span>
            <GameTypePicker value={draft.game_type} onChange={value => updateField('game_type', value)} />
          </div>

          <div className="sm:col-span-2">
            <span className="block text-[10px] text-[#7d90a6] mb-1 uppercase tracking-wider">Opponent tier</span>
            <TierPicker value={draft.tier} onChange={value => updateField('tier', value)} />
            {(() => {
              const matchedOpp = draft.opponent.trim()
                ? priorOpponents.find(o => o.name.toLowerCase() === draft.opponent.trim().toLowerCase())
                : null;
              const prevTier = normalizeTier(matchedOpp?.tier || '');
              const nextTier = normalizeTier(draft.tier || '');
              if (!prevTier || !nextTier || prevTier === nextTier) return null;
              const up = getTierWeight(nextTier) < getTierWeight(prevTier);
              return (
                <p className={`text-[11px] mt-1.5 mb-0 ${up ? 'text-[#4ade80]' : 'text-[#fb7185]'}`}>
                  {up ? '↑' : '↓'} Tier change from {prevTier} to {nextTier}. Past matches stay {prevTier}; only this match uses {nextTier}.
                </p>
              );
            })()}
          </div>

          <label className="block">
            <span className="block text-[10px] text-[#7d90a6] mb-1 uppercase tracking-wider">Played at</span>
            <input
              type="datetime-local"
              step="1"
              value={draft.played_at}
              onChange={event => updateField('played_at', event.target.value)}
              className={`${INPUT_CLASS} [color-scheme:dark]`}
            />
          </label>

          <div>
            <span className="block text-[10px] text-[#7d90a6] mb-1 uppercase tracking-wider">Result & score</span>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex border border-[#354b6d] rounded-sm overflow-hidden">
                <button
                  type="button"
                  onClick={() => updateField('result', 'W')}
                  aria-pressed={draft.result === 'W'}
                  className={`px-2.5 py-1.5 text-[10px] font-display font-medium tracking-wider cursor-pointer ${
                    draft.result === 'W' ? 'bg-[#10b981]/20 text-[#10b981]' : 'text-[#7d90a6] hover:text-white'
                  }`}
                >
                  WIN
                </button>
                <button
                  type="button"
                  onClick={() => updateField('result', 'L')}
                  aria-pressed={draft.result === 'L'}
                  className={`px-2.5 py-1.5 text-[10px] font-display font-medium tracking-wider cursor-pointer ${
                    draft.result === 'L' ? 'bg-[#ff334b]/20 text-[#ff334b]' : 'text-[#7d90a6] hover:text-white'
                  }`}
                >
                  LOSS
                </button>
              </div>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  aria-label="Our score"
                  value={draft.score_us}
                  onChange={event => updateField('score_us', event.target.value)}
                  onFocus={selectInput}
                  className={`${STAT_INPUT_CLASS} w-16 text-center`}
                />
                <span className="text-[#5a6b82]">:</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  aria-label="Opponent score"
                  value={draft.score_them}
                  onChange={event => updateField('score_them', event.target.value)}
                  onFocus={selectInput}
                  className={`${STAT_INPUT_CLASS} w-16 text-center`}
                />
              </div>
            </div>
            {mismatch && <p className="text-[10px] text-[#ff334b] mt-1 m-0">Result and score differ.</p>}
          </div>
        </div>
      </div>

      <div className="border-t border-[#223046] mt-4 pt-3">
        <SectionLabel className="mb-2">SCOREBOARD</SectionLabel>

        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex gap-1.5" role="group" aria-label="Scoreboard team">
            {TEAM_TABS.map(tab => {
              const hasEmptyName = draft[tab.id].some(player => !player.name.trim());
              const active = team === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTeam(tab.id)}
                  aria-pressed={active}
                  className={`px-3 py-1.5 text-[10px] font-display font-medium tracking-wider transition-all rounded-sm cursor-pointer ${
                    active
                      ? (tab.id === 'us' ? THEME_CLASSES.badgeGold : THEME_CLASSES.badgeLoss)
                      : THEME_CLASSES.btnGhost
                  }`}
                >
                  {tab.label} ({draft[tab.id].length})
                  {hasEmptyName && (
                    <span className="ml-1 inline-flex items-center justify-center w-3 h-3 rounded-full bg-[#ff334b] text-white text-[8px] font-bold">
                      !
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={addPlayer}
            className={`px-2.5 py-1 ${THEME_CLASSES.btnGhost} text-[10px] font-display font-medium tracking-wider rounded-sm flex items-center gap-1 cursor-pointer`}
          >
            <Plus size={12} />
            ADD PLAYER
          </button>
        </div>

        <div className="space-y-2">
          {activePlayers.map(player => {
            const isStreamer = team === 'us' && isStreamerModeName(player.name);
            return (
            <div
              key={player._uid}
              className={`border p-2.5 rounded-sm ${
                isStreamer ? 'border-[#f5b700]/70 bg-[#f5b700]/[0.06]' : 'border-[#223046] bg-[#0c111a]'
              }`}
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={player.name}
                  onChange={event => updatePlayer(player._uid, 'name', event.target.value)}
                  placeholder="Player name"
                  aria-label="Player name"
                  className={`${INPUT_CLASS} flex-1 min-w-0`}
                />
                {isStreamer && (
                  <span
                    className="shrink-0 px-1.5 py-0.5 text-[9px] font-display font-medium rounded-full bg-[#f5b700]/20 text-[#ffd700] border border-[#f5b700]/50"
                    title="Looks like a CODM Streamer Mode ID — replace it with the player's real name"
                  >
                    STREAMER ID
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => toggleMvp(player._uid)}
                  aria-pressed={player.mvp}
                  aria-label="Set as team MVP"
                  className={`shrink-0 flex items-center gap-1 px-2 py-1.5 text-[10px] font-display font-medium rounded-sm cursor-pointer ${
                    player.mvp ? THEME_CLASSES.badgeGold : THEME_CLASSES.btnGhost
                  }`}
                >
                  <Star size={12} fill={player.mvp ? 'currentColor' : 'none'} />
                  <span className="hidden sm:inline">MVP</span>
                </button>
                <button
                  type="button"
                  onClick={() => removePlayer(player._uid)}
                  aria-label={`Remove ${player.name || 'player'}`}
                  className="shrink-0 p-1.5 text-[#7d90a6] hover:text-[#ff334b] transition-colors cursor-pointer"
                >
                  <Trash2 size={14} />
                </button>
              </div>

              <div className={`grid gap-2 mt-2 ${isHardpoint ? 'grid-cols-3 sm:grid-cols-6' : 'grid-cols-3 sm:grid-cols-5'}`}>
                {statFields.map(([field, label]) => (
                  <label key={field} className="block min-w-0">
                    <span className="block text-[9px] text-[#5a6b82] uppercase tracking-wider mb-0.5">{label}</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      inputMode="numeric"
                      value={player[field]}
                      onChange={event => updatePlayer(player._uid, field, event.target.value)}
                      onFocus={selectInput}
                      className={STAT_INPUT_CLASS}
                    />
                  </label>
                ))}
              </div>
            </div>
            );
          })}

          {activePlayers.length === 0 && (
            <div className="border border-dashed border-[#223046] p-4 text-center text-[11px] font-mono-num text-[#5a6b82]">
              Roster empty. Add a player or leave empty.
            </div>
          )}
        </div>

        {hasRenames && (
          <label className="mt-3 flex items-center gap-2 text-[11px] font-mono-num text-[#f5b700] cursor-pointer">
            <input
              type="checkbox"
              checked={saveAliasesOnRename}
              onChange={e => setSaveAliasesOnRename(e.target.checked)}
              className="accent-[#f5b700]"
            />
            <span>Save player rename(s) as alias for future OCR</span>
          </label>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-t border-[#223046] mt-4 pt-3">
        <span className={`text-[10px] font-mono-num ${!canSave ? 'text-[#ff334b]' : 'text-[#5a6b82]'}`}>
          {modeMissing
            ? 'Pick a game mode before saving.'
            : emptyNames > 0
            ? `Name every player (${emptyNames} missing).`
            : 'All edits save together atomically.'}
        </span>

        <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
          {extraActions}
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              className={`flex-1 sm:flex-none px-4 py-1.5 ${THEME_CLASSES.btnGhost} text-xs rounded-sm disabled:opacity-50 cursor-pointer`}
            >
              CANCEL
            </button>
          )}
          <button
            type="submit"
            disabled={!canSave || saving}
            className={`flex-1 sm:flex-none px-4 py-1.5 text-xs rounded-sm flex items-center justify-center gap-1.5 transition-all ${
              !canSave || saving
                ? 'opacity-50 cursor-not-allowed bg-[#223046] text-[#7d90a6]'
                : `${THEME_CLASSES.btnPrimary} cursor-pointer`
            }`}
          >
            <Save size={13} />
            <span>{saving ? 'SAVING...' : saveLabel}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
