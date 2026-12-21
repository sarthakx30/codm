import React from 'react';
import { Trophy, Crosshair, Shield } from 'lucide-react';

export default function HonorsBanner({ honors, onOpenPlayer }) {
  if (!honors || (!honors.topPerformer && !honors.topSlayer && !honors.bestObj)) {
    return null;
  }

  const { topPerformer, topSlayer, bestObj, windowLabel } = honors;

  const cards = [
    topPerformer && {
      key: 'impact',
      icon: Trophy,
      label: 'Impact Lead',
      name: topPerformer.name,
      stat: `${topPerformer.avgImpact}`,
      unit: 'avg impact',
      highlight: true
    },
    topSlayer && {
      key: 'slayer',
      icon: Crosshair,
      label: 'Top Slayer',
      name: topSlayer.name,
      stat: `${topSlayer.killShare}%`,
      unit: 'kill share',
      highlight: false
    },
    bestObj && {
      key: 'obj',
      icon: Shield,
      label: 'OBJ Anchor',
      name: bestObj.name,
      stat: `${bestObj.hillShare}%`,
      unit: 'hill share',
      highlight: false
    }
  ].filter(Boolean);

  return (
    <div className="mb-7 pt-5 border-t border-white/[0.06]">
      <div className="flex items-baseline justify-between mb-3">
        <h2 className="text-lg font-display font-medium text-white tracking-wide m-0">
          SQUAD LEADERS
        </h2>
        <span className="text-xs text-[#8b95a5]">{windowLabel}</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {cards.map(card => {
          const Icon = card.icon;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => onOpenPlayer && onOpenPlayer(card.name)}
              className="glass-card p-5 text-left hover:border-white/[0.16] hover:-translate-y-0.5 active:scale-[0.99] transition-all duration-200 cursor-pointer group flex items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs text-[#8b95a5]">
                  <Icon size={13} className={card.highlight ? 'text-[#e8b225]' : 'text-[#8b95a5] group-hover:text-[#e8b225] transition-colors'} />
                  <span>{card.label}</span>
                </div>
                <div className="text-[26px] font-display font-medium text-white truncate mt-1 leading-none group-hover:text-[#f5c84c] transition-colors">
                  {card.name}
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className={`font-display text-3xl font-medium leading-none ${card.highlight ? 'text-[#e8b225]' : 'text-white'}`}>
                  {card.stat}
                </div>
                <div className="text-[11px] text-[#8b95a5] mt-1">{card.unit}</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
