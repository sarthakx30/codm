import React from 'react';
import {
  LayoutDashboard,
  Compass,
  Swords,
  Users,
  PlusCircle,
  Tag,
  Shield,
  ChevronRight
} from 'lucide-react';
import { APP_VERSION, APP_SUBTITLE } from '../../config/version';
import { THEME_CLASSES } from '../../config/theme';

const NAV_ITEMS = [
  { id: 'overview', label: 'HQ', subtitle: 'Pulse, Draft & Threats', icon: LayoutDashboard },
  { id: 'maps', label: 'MAPS', subtitle: 'Veto Sheet & Starting 5', icon: Compass },
  { id: 'matches', label: 'MATCHES', subtitle: 'Series & Scoreboards', icon: Swords },
  { id: 'players', label: 'ROSTER', subtitle: 'Roles, Form & Compare', icon: Users },
  { id: 'add', label: 'ADD MATCH', subtitle: 'OCR Upload & Verify', icon: PlusCircle }
];

export default function Sidebar({
  activeTab,
  onTabChange,
  isWaking,
  wakingMsg,
  serverError,
  loading,
  matchCount = 0,
  onOpenAliasModal
}) {
  const statusDot = serverError
    ? 'bg-[#ff334b] animate-ping'
    : isWaking || loading
    ? 'bg-[#f5b700] animate-pulse'
    : 'bg-[#10b981]';

  const statusText = serverError
    ? 'OFFLINE'
    : isWaking
    ? 'WAKING...'
    : loading
    ? 'SYNCING...'
    : 'ONLINE';

  return (
    <aside className="hidden lg:flex fixed top-0 bottom-0 left-0 w-64 xl:w-72 bg-[#0c111a]/98 backdrop-blur-xl border-r border-[#223046] z-40 flex-col shadow-2xl">
      <div className="flex flex-col h-full select-none">
        {/* Brand Header */}
        <div className="p-5 border-b border-[#223046] bg-[#080c14]/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded bg-[#f5b700]/10 border border-[#f5b700]/40 flex items-center justify-center text-[#f5b700] shadow-[0_0_12px_rgba(245,183,0,0.25)]">
              <Shield size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display font-semibold text-white text-lg tracking-wider m-0 leading-none flex items-baseline gap-1.5">
                  <span>HORIZON</span>
                  <span className="text-xs font-mono-num font-bold text-[#f5b700] tracking-wider uppercase">
                    TATTA
                  </span>
                </h1>
                <span className={`text-[10px] font-mono-num ${THEME_CLASSES.badgeGold} px-1.5 rounded-xs font-bold`}>
                  {APP_VERSION}
                </span>
              </div>
              <span className="text-[10px] font-mono-num text-[#7d90a6] tracking-wider block mt-0.5 leading-tight">
                {APP_SUBTITLE}
              </span>
            </div>
          </div>

          {/* Live Database status chip */}
          <div className="mt-3.5 flex items-center justify-between bg-[#111723] border border-[#243044] px-2.5 py-1 rounded text-[11px] font-mono-num">
            <div className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${statusDot}`} />
              <span className={serverError ? 'text-[#ff334b] font-bold' : 'text-[#a0aec0]'}>
                {statusText}
              </span>
            </div>
            <span className="text-[#f5b700] font-bold">{matchCount} MAPS</span>
          </div>
        </div>

        {/* Navigation Links */}
        <div className="p-3 flex-1 overflow-y-auto space-y-1">
          <div className="px-3 py-1.5 text-[10px] font-mono-num uppercase tracking-widest text-[#5a6b82]">
            Command Deck
          </div>

          {NAV_ITEMS.map(item => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-sm transition-all group cursor-pointer text-left ${
                  isActive
                    ? 'bg-gradient-to-r from-[#f5b700]/15 to-transparent border-l-4 border-l-[#f5b700] text-white font-bold shadow-[inset_0_0_12px_rgba(245,183,0,0.08)]'
                    : 'text-[#7d90a6] hover:text-white hover:bg-[#111723]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon
                    size={18}
                    className={`transition-colors ${
                      isActive ? 'text-[#f5b700]' : 'text-[#7d90a6] group-hover:text-white'
                    }`}
                  />
                  <div>
                    <span className="font-display tracking-wider text-sm block">{item.label}</span>
                    <span className="text-[10px] font-mono-num text-[#5a6b82] block">
                      {item.subtitle}
                    </span>
                  </div>
                </div>
                <ChevronRight
                  size={14}
                  className={`transition-transform ${
                    isActive ? 'text-[#f5b700] translate-x-0.5' : 'text-transparent group-hover:text-[#7d90a6]'
                  }`}
                />
              </button>
            );
          })}

          {onOpenAliasModal && (
            <div className="pt-4 px-3 space-y-2">
              <div className="text-[10px] font-mono-num uppercase tracking-widest text-[#5a6b82] mb-1.5">
                Operations
              </div>
              <button
                type="button"
                onClick={onOpenAliasModal}
                className="w-full flex items-center justify-between px-3 py-2 bg-[#111723] hover:bg-[#171f2e] border border-[#243044] hover:border-[#f5b700] text-xs font-display text-[#f5b700] rounded-sm transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-2">
                  <Tag size={14} />
                  <span>ROSTER & ALIASES</span>
                </div>
                <ChevronRight size={12} className="text-[#f5b700]/60 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[#243044] bg-[#0a0d14]/80 text-[10px] font-mono-num text-[#5a6b82]">
          <div className="flex items-center justify-between">
            <span>HORIZON {APP_VERSION}</span>
            <span className={serverError ? 'text-[#ff334b] font-bold' : 'text-[#f5b700] font-bold'}>
              {serverError ? 'ERROR' : 'READY'}
            </span>
          </div>
          {wakingMsg && (
            <div className="mt-1 text-[#ffd700] animate-pulse">
              {wakingMsg}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
