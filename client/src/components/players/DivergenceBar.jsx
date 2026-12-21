import React from 'react';
import { THEME_CLASSES } from '../../config/theme';

/**
 * Visual Divergence Bar Component (Unified Gold / Emerald / Crimson / Slate)
 */
export default function DivergenceBar({ delta = 0, rating = 100, tag = 'PAR', componentDeltas = null }) {
  const MAX_DISPLAY = 60;
  const clampedDelta = Math.min(Math.max(delta, -MAX_DISPLAY), MAX_DISPLAY);
  const widthPercent = (Math.abs(clampedDelta) / MAX_DISPLAY) * 50;

  const isPositive = delta > 0;
  const isNegative = delta < 0;

  const tooltipText = componentDeltas
    ? `K/D: ${componentDeltas.kdDelta >= 0 ? '+' : ''}${componentDeltas.kdDelta}% | Score: ${componentDeltas.scoreDelta >= 0 ? '+' : ''}${componentDeltas.scoreDelta}% | Kills: ${componentDeltas.killsDelta >= 0 ? '+' : ''}${componentDeltas.killsDelta}%${componentDeltas.objDelta ? ` | OBJ: ${componentDeltas.objDelta >= 0 ? '+' : ''}${componentDeltas.objDelta}%` : ''}`
    : `Rating: ${rating} (100 = team parity)`;

  const badgeColors = {
    CARRY: THEME_CLASSES.badgeGold,
    ANCHOR: THEME_CLASSES.badgeGold,
    IMPACT: THEME_CLASSES.badgeWin,
    PAR: THEME_CLASSES.badgeNeutral,
    DRAG: THEME_CLASSES.badgeLoss
  };

  const badgeIcons = {
    CARRY: '★',
    ANCHOR: '■',
    IMPACT: '▲',
    PAR: '•',
    DRAG: '▼'
  };

  return (
    <div className="flex items-center gap-2" title={tooltipText}>
      <div className="w-24 sm:w-32 h-3 bg-[#080d18] border border-[#1e2a3c] relative rounded-[2px] overflow-hidden flex items-center shrink-0">
        <div className="absolute left-1/2 top-0 bottom-0 w-[1px] bg-[#354b6d] z-10 -translate-x-1/2" />

        {isPositive && (
          <div
            className={`absolute left-1/2 top-0 bottom-0 transition-all duration-300 ${
              tag === 'CARRY' || tag === 'ANCHOR'
                ? 'bg-gradient-to-r from-[#f5b700] to-[#ffd700]'
                : 'bg-gradient-to-r from-[#10b981]/80 to-[#10b981]'
            }`}
            style={{ width: `${widthPercent}%` }}
          />
        )}

        {isNegative && (
          <div
            className="absolute right-1/2 top-0 bottom-0 bg-gradient-to-l from-[#ff334b]/80 to-[#ff334b] transition-all duration-300"
            style={{ width: `${widthPercent}%` }}
          />
        )}

        {!isPositive && !isNegative && (
          <div className="absolute left-1/2 top-0.5 bottom-0.5 w-1 bg-[#7d90a6] -translate-x-1/2 rounded-full" />
        )}
      </div>

      <div className="flex items-center gap-1.5 min-w-[78px]">
        <span
          className={`font-mono-num text-[11px] font-bold ${
            isPositive
              ? tag === 'CARRY' || tag === 'ANCHOR' ? 'text-[#ffd700]' : 'text-[#10b981]'
              : isNegative ? 'text-[#ff334b]' : 'text-[#7d90a6]'
          }`}
        >
          {delta >= 0 ? `+${delta}%` : `${delta}%`}
        </span>

        <span className={`text-[9px] font-display uppercase tracking-wider px-1 border ${badgeColors[tag] || badgeColors.PAR}`}>
          {badgeIcons[tag]} {tag}
        </span>
      </div>
    </div>
  );
}
