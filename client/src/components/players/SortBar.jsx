import React from 'react';
import { LayoutGrid, Table, ArrowUp, ArrowDown } from 'lucide-react';
import { THEME_CLASSES } from '../../config/theme';

export const SORT_COLS = [
  { key: 'impact', label: 'Impact' },
  { key: 'kd', label: 'K/D' },
  { key: 'kpm', label: 'KPM' },
  { key: 'killShare', label: 'Kill%' },
  { key: 'objShare', label: 'OBJ%' },
  { key: 'formDelta', label: 'Form' },
  { key: 'tierDiff', label: 'Big Game' },
  { key: 'mvp', label: 'MVPs' },
  { key: 'win', label: 'Win%' },
  { key: 'games', label: 'Maps' }
];

export default function SortBar({
  sortKey,
  sortAsc,
  onSortChange,
  viewMode,
  onViewModeToggle
}) {
  return (
    <div className="flex items-center justify-between gap-2 mb-3">
      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {SORT_COLS.map(col => {
          const isActive = sortKey === col.key;
          return (
            <button
              key={col.key}
              type="button"
              onClick={() => onSortChange(col.key)}
              className={`px-2.5 py-1 text-xs font-display whitespace-nowrap transition-all border rounded-xs inline-flex items-center gap-1 cursor-pointer ${
                isActive
                  ? `${THEME_CLASSES.badgeGold} font-bold`
                  : 'border-[#223046] text-[#7d90a6] bg-[#111723] hover:text-white'
              }`}
            >
              <span>{col.label}</span>
              {isActive && (sortAsc ? <ArrowUp size={11} /> : <ArrowDown size={11} />)}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onViewModeToggle}
        className={`flex items-center gap-1.5 px-2.5 py-1 ${THEME_CLASSES.btnGhost} text-xs font-display whitespace-nowrap rounded-xs cursor-pointer shrink-0`}
      >
        {viewMode === 'cards' ? (
          <>
            <Table size={13} />
            <span>TABLE</span>
          </>
        ) : (
          <>
            <LayoutGrid size={13} />
            <span>CARDS</span>
          </>
        )}
      </button>
    </div>
  );
}
