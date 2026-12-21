import React from 'react';
import { RefreshCw, Radio, AlertOctagon, Tag } from 'lucide-react';
import { APP_VERSION, APP_SUBTITLE } from '../../config/version';
import { MATCH_SCOPES } from '../../config/matchOptions';

export default function Header({
  filter,
  onFilterChange,
  isWaking,
  wakingMsg,
  onRefresh,
  loading,
  serverError,
  onOpenAliasModal,
  showScope = true
}) {
  return (
    <header className="mb-7 pb-4 border-b border-white/[0.06]">
      {/* Top Meta Row */}
      <div className="flex items-center justify-between gap-2 text-[11px] tracking-wider text-[#8b95a5] font-tech mb-2">
        <div className="flex items-center gap-2 min-w-0">
          {serverError ? (
            <>
              <span className="inline-block w-2 h-2 shrink-0 rounded-full bg-[#f43f5e] animate-ping" />
              <span className="text-[#fb7185]">OFFLINE</span>
            </>
          ) : (
            <>
              <span className={`inline-block w-2 h-2 shrink-0 rounded-full ${loading ? 'bg-[#e8b225] animate-pulse' : 'bg-[#e8b225] shadow-[0_0_8px_rgba(232,178,37,0.6)]'}`} />
              <span className="text-white truncate">CALL OF DUTY: MOBILE</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenAliasModal}
            className="lg:hidden flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-white/[0.1] text-[#cbd5e1] text-xs font-body cursor-pointer transition-colors"
            aria-label="Manage roster and aliases"
          >
            <Tag size={11} />
            <span className="hidden sm:inline">Aliases</span>
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-white/[0.1] hover:text-[#f5c84c] text-[#cbd5e1] text-xs font-body disabled:opacity-50 cursor-pointer transition-colors"
            title="Sync match data"
            aria-label="Sync match data"
          >
            <RefreshCw size={11} className={loading ? 'animate-spin text-[#e8b225]' : ''} />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* Main Title + Scope Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2.5 sm:gap-3 flex-wrap">
            <h1 className="text-4xl sm:text-5xl font-semibold font-display tracking-wider text-white flex items-baseline gap-2.5 m-0 leading-none">
              <span>HORIZON</span>
              <span className="text-xl sm:text-2xl font-tech text-[#e8b225] tracking-wider uppercase">
                TATTA
              </span>
            </h1>
            <span className="text-xs font-tech bg-[#e8b225]/12 border border-[#e8b225]/40 text-[#f5c84c] px-2 py-0.5 rounded-sm self-center">
              {APP_VERSION}
            </span>
            {serverError && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium bg-[#f43f5e]/15 text-[#fb7185] px-2.5 py-0.5 rounded-full self-center">
                <AlertOctagon size={12} />
                Offline
              </span>
            )}
          </div>
          <p className="text-[11px] sm:text-xs font-tech text-[#8b95a5] tracking-wide m-0 mt-1.5">
            {APP_SUBTITLE}
          </p>
        </div>

        {showScope && (
          <div
            className="flex w-full md:w-auto bg-white/[0.04] border border-white/[0.06] p-1 rounded-full shrink-0"
            role="group"
            aria-label="Match scope"
          >
            {MATCH_SCOPES.map(opt => (
              <button
                key={opt.value || 'all'}
                type="button"
                aria-pressed={filter === opt.value}
                onClick={() => onFilterChange(opt.value)}
                className={`flex-1 md:flex-none px-3 py-1 text-xs font-medium transition-all duration-200 cursor-pointer rounded-full whitespace-nowrap ${
                  filter === opt.value
                    ? 'bg-[#e8b225] text-[#090b0f] font-semibold shadow-sm'
                    : 'text-[#8b95a5] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {isWaking && (
        <div className="mt-3 px-3.5 py-2 rounded-full bg-[#e8b225]/12 text-[#f5c84c] text-xs flex items-center gap-2 animate-pulse w-fit">
          <Radio size={13} className="animate-spin" />
          <span>{wakingMsg || 'Waking server (est. 30s)...'}</span>
        </div>
      )}
    </header>
  );
}
