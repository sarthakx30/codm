import React from 'react';

export default function Toast({ message, actionLabel, onAction }) {
  if (!message) return null;

  return (
    <div className="fixed bottom-[calc(5.2rem+env(safe-area-inset-bottom))] lg:bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-[#111723] border border-[#f5b700] text-white px-4 py-2 font-mono-num text-xs shadow-[0_0_24px_rgba(245,183,0,0.28)] rounded-sm max-w-[calc(100vw-2rem)] animate-fadeIn">
      <span className="truncate">{message}</span>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="shrink-0 px-2 py-0.5 bg-[#f5b700] text-[#080c14] font-display font-medium text-[11px] rounded-xs cursor-pointer hover:bg-[#ffd700]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
