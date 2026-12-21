import React from 'react';
import MapBannerBackdrop from '../common/MapBannerBackdrop';
import ScoreboardTable from './ScoreboardTable';
import MatchEditor from './MatchEditor';
import { TugOfWarBar } from '../common/Charts';
import { getModeId, normalizeMode } from '../../config/matchOptions';
import { THEME_CLASSES } from '../../config/theme';
import {
  Trophy,
  Pencil,
  Trash2,
  Sparkles,
  CheckSquare,
  Square,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

export default function MatchBannerCard({
  match,
  isExpanded,
  onToggleExpand,
  isSelectMode,
  isSelected,
  onToggleSelect,
  isEditing,
  onEdit,
  onCancelEdit,
  onSaveMatch,
  onDelete,
  onOpenScrimModal,
  priorOpponents = [],
  onApplyAlias,
  showToast
}) {
  const m = match;
  const isWin = m.result === 'W';
  const scoreDiff = (m.score_us || 0) - (m.score_them || 0);
  const diffSign = scoreDiff > 0 ? `+${scoreDiff}` : `${scoreDiff}`;
  const isHp = getModeId(m.mode) === 'hardpoint';

  // Prefer actual MVP flag, then fall back to highest score
  const usPlayers = m.us || [];
  const themPlayers = m.them || [];
  const topPlayer =
    usPlayers.find(p => p.mvp) ||
    usPlayers.slice().sort((a, b) => (b.score || 0) - (a.score || 0))[0] ||
    null;

  const usKills = usPlayers.reduce((s, p) => s + (p.kills || 0), 0);
  const themKills = themPlayers.reduce((s, p) => s + (p.kills || 0), 0);
  const usHill = usPlayers.reduce((s, p) => s + (p.time || 0), 0);
  const themHill = themPlayers.reduce((s, p) => s + (p.time || 0), 0);

  const formattedDate = (() => {
    if (m.played_at) {
      try {
        const d = new Date(m.played_at);
        return (
          d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }).toUpperCase() +
          ', ' +
          d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })
        );
      } catch {}
    }
    return m.played_at_raw || '';
  })();

  return (
    <div
      className={`border transition-all clip-corner relative overflow-hidden group shadow-lg ${
        isSelected
          ? 'border-[#f5b700] shadow-[0_0_20px_rgba(245,183,0,0.3)]'
          : isWin
          ? 'border-[#223046] hover:border-[#10b981]/60'
          : 'border-[#223046] hover:border-[#ff334b]/60'
      }`}
    >
      <div
        onClick={() => {
          if (isSelectMode) onToggleSelect(m.id);
          else if (!isEditing) onToggleExpand(m);
        }}
        className={`relative min-h-[92px] sm:min-h-[104px] p-4 flex items-center justify-between select-none overflow-hidden ${
          isEditing ? 'cursor-default' : 'cursor-pointer'
        }`}
      >
        <MapBannerBackdrop
          mapName={m.map}
          accentClass={
            isSelected
              ? 'bg-[#f5b700]'
              : isWin
              ? 'bg-[#10b981]'
              : 'bg-[#ff334b]'
          }
        />

        <div className="relative z-10 w-full flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {isSelectMode && (
              <div className="text-[#f5b700] flex items-center justify-center pl-1">
                {isSelected ? <CheckSquare size={20} /> : <Square size={20} className="text-[#7d90a6]" />}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-mono-num mb-1 flex-wrap">
                <span className={`font-bold tracking-wider px-1.5 py-0.2 rounded-xs text-[10px] ${isWin ? THEME_CLASSES.badgeWin : THEME_CLASSES.badgeLoss}`}>
                  {isWin ? 'WIN' : 'LOSS'}
                </span>
                <span className="text-[#a0aec0] uppercase font-semibold">
                  {normalizeMode(m.mode) || m.mode || 'MODE'}
                </span>
                {formattedDate && <span className="text-[#64748b]">{formattedDate}</span>}
                {m.opponent && <span className="text-[#f5b700] font-bold">VS {m.opponent.toUpperCase()}</span>}
                {m.tier && <span className={`${THEME_CLASSES.badgeGold} px-1 text-[10px]`}>{m.tier}</span>}
              </div>

              <h3 className="text-2xl sm:text-3xl font-display font-semibold text-white tracking-wider m-0 leading-none drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] truncate">
                {(m.map || 'UNKNOWN MAP').toUpperCase()}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-5 shrink-0">
            {topPlayer && (
              <div className="hidden md:flex flex-col items-end text-xs font-mono-num">
                <div className="flex items-center gap-1.5 text-[#e2e8f0]">
                  <Trophy size={12} className={topPlayer.mvp ? 'text-[#f5b700]' : 'text-[#7d90a6]'} />
                  <span className="font-bold">
                    {topPlayer.kills}/{topPlayer.deaths}/{topPlayer.assists}
                  </span>
                  {topPlayer.mvp && (
                    <span className="text-[9px] font-bold bg-[#f5b700] text-[#080c14] px-1 rounded-xs">
                      MVP
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-[#7d90a6]">{topPlayer.name}</span>
              </div>
            )}

            <div className="text-right">
              <div className="font-mono-num text-lg sm:text-2xl font-semibold text-white">
                <span>{m.score_us}</span>
                <span className="text-[#7d90a6] mx-1">:</span>
                <span>{m.score_them}</span>
              </div>
              <span className="text-[10px] font-mono-num text-[#7d90a6] uppercase block">
                {m.game_type || 'scrim'}
              </span>
            </div>

            <div className="min-w-[40px] sm:min-w-[58px] text-right">
              <span className={`font-display text-xl sm:text-3xl font-semibold ${isWin ? 'text-[#10b981]' : 'text-[#ff334b]'}`}>
                {diffSign}
              </span>
            </div>

            {!isSelectMode && (
              <div className="text-[#7d90a6] group-hover:text-white transition-colors">
                {isEditing
                  ? <Pencil size={15} className="text-[#f5b700]" />
                  : isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
              </div>
            )}
          </div>
        </div>
      </div>

      {isExpanded && !isSelectMode && (
        <div className="p-4 border-t border-[#223046] bg-[#0c111a]/98 animate-fadeIn">
          {isEditing ? (
            <MatchEditor
              match={m}
              onSave={onSaveMatch}
              onCancel={onCancelEdit}
              priorOpponents={priorOpponents}
              onApplyAlias={onApplyAlias}
              showToast={showToast}
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-[#223046]">
                <button
                  type="button"
                  onClick={() => onEdit(m.id)}
                  className={`flex-1 sm:flex-initial px-4 py-1.5 ${THEME_CLASSES.btnPrimary} text-xs rounded-sm flex items-center justify-center gap-1.5 cursor-pointer`}
                >
                  <Pencil size={13} />
                  <span>EDIT</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenScrimModal && onOpenScrimModal([m])}
                  className={`flex-1 sm:flex-initial px-4 py-1.5 ${THEME_CLASSES.badgeGold} hover:bg-[#f5b700]/25 font-display font-medium text-xs tracking-wider rounded-sm flex items-center justify-center gap-1.5 cursor-pointer`}
                >
                  <Sparkles size={13} />
                  <span>SCRIM CARD</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(m.id)}
                  className={`px-3 py-1.5 ${THEME_CLASSES.badgeLoss} hover:bg-[#ff334b]/25 font-display text-xs rounded-sm flex items-center gap-1 cursor-pointer ml-auto`}
                >
                  <Trash2 size={13} />
                  <span>DELETE</span>
                </button>
              </div>

              {/* Visual Team vs Enemy Tug-of-War Bars */}
              <div className="glass-card-subtle p-3.5 mt-3 space-y-2.5">
                <TugOfWarBar label="Total Kills" us={usKills} them={themKills} />
                {isHp && (usHill > 0 || themHill > 0) && (
                  <TugOfWarBar label="Hill Time" us={usHill} them={themHill} unit="s" colorUs="#f5b700" colorThem="#ff334b" />
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-4">
                <div>
                  <div className="text-xs font-display text-[#f5b700] font-bold tracking-wider mb-1.5 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#f5b700]" />
                    OUR TEAM ({usPlayers.length})
                  </div>
                  <ScoreboardTable players={usPlayers} showTime={isHp} />
                </div>
                <div>
                  <div className="text-xs font-display text-[#ff334b] font-bold tracking-wider mb-1.5 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#ff334b]" />
                    OPPONENT ({themPlayers.length})
                  </div>
                  <ScoreboardTable players={themPlayers} showTime={isHp} />
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
