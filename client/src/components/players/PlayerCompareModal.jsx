import React, { useState, useEffect } from 'react';
import { X, GitCompareArrows } from 'lucide-react';
import { RadarChart } from '../common/Charts';

const RADAR_AXES = ['SLAY', 'OBJ', 'SURV', 'SUP', 'IMP'];

function toRadar(p) {
  return [
    Math.min(100, Math.round((p.killShare || 0) * 3.4)),
    Math.min(100, Math.round((p.hpGames > 0 ? p.objShare : p.scoreShare || 0) * 2.4)),
    Math.min(100, Math.round(Math.max(0, 100 - (p.deathShare || 20) * 2.4))),
    Math.min(100, Math.round((p.assistShare || 0) * 3.2)),
    Math.min(100, Math.round(((p.impact || 0) / 130) * 100))
  ];
}

export default function PlayerCompareModal({ isOpen, onClose, players = [] }) {
  const [leftName, setLeftName] = useState('');
  const [rightName, setRightName] = useState('');

  useEffect(() => {
    if (isOpen && players.length >= 2) {
      if (!leftName || !players.some(p => p.name === leftName)) setLeftName(players[0].name);
      if (!rightName || !players.some(p => p.name === rightName)) setRightName(players[1].name);
    }
  }, [isOpen, players, leftName, rightName]);

  if (!isOpen) return null;

  const left = players.find(p => p.name === leftName) || null;
  const right = players.find(p => p.name === rightName) || null;

  const rows = [
    { label: 'K/D Ratio', get: p => p.kd, fmt: v => v.toFixed(2) },
    { label: 'Avg Impact', get: p => p.impact, fmt: v => Math.round(v) },
    { label: 'Kill Share', get: p => p.killShare, fmt: v => `${Math.round(v)}%` },
    { label: 'OBJ Share (HP)', get: p => (p.hpGames > 0 ? p.objShare : null), fmt: v => `${Math.round(v)}%` },
    { label: 'Assist Share', get: p => p.assistShare, fmt: v => `${Math.round(v)}%` },
    { label: 'Consistency', get: p => p.consistency?.score ?? null, fmt: v => `${v}/100` },
    { label: 'Last 5 Form', get: p => p.formDelta, fmt: v => (v >= 0 ? `+${v}` : `${v}`) },
    { label: 'S&D K/D', get: p => p.modeBreakdown?.snd?.kd ?? null, fmt: v => v.toFixed(2) },
    { label: 'HP K/D', get: p => p.modeBreakdown?.hardpoint?.kd ?? null, fmt: v => v.toFixed(2) },
    { label: 'Control K/D', get: p => p.modeBreakdown?.control?.kd ?? null, fmt: v => v.toFixed(2) }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="glass-card w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="p-4 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GitCompareArrows size={18} className="text-[#f5b700]" />
            <h2 className="font-display text-lg font-bold text-white tracking-wider m-0">
              HEAD-TO-HEAD COMPARE
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close compare modal" className="p-1.5 text-[#7d90a6] hover:text-white cursor-pointer">
            <X size={18} />
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex-1 space-y-4">
          {players.length < 2 ? (
            <p className="text-xs font-mono-num text-[#7d90a6] text-center py-6">Need at least 2 players to compare.</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={leftName}
                  onChange={e => setLeftName(e.target.value)}
                  className="bg-[#0b101b] border border-[#f5b700]/60 text-[#f5b700] font-display text-sm font-bold px-3 py-2 rounded-lg"
                >
                  {players.map(p => <option key={p.name} value={p.name}>{p.name} ({p.roleTag})</option>)}
                </select>
                <select
                  value={rightName}
                  onChange={e => setRightName(e.target.value)}
                  className="bg-[#0b101b] border border-[#10b981]/60 text-[#10b981] font-display text-sm font-bold px-3 py-2 rounded-lg"
                >
                  {players.map(p => <option key={p.name} value={p.name}>{p.name} ({p.roleTag})</option>)}
                </select>
              </div>

              {left && right && (
                <>
                  <div className="glass-card-subtle p-3">
                    <RadarChart
                      axes={RADAR_AXES}
                      size={220}
                      series={[
                        { name: left.name, values: toRadar(left), color: '#f5b700' },
                        { name: right.name, values: toRadar(right), color: '#10b981' }
                      ]}
                    />
                    <div className="flex justify-center gap-5 text-[11px] font-mono-num mt-1">
                      <span className="flex items-center gap-1.5 text-[#f5b700]">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#f5b700]" /> {left.name}
                      </span>
                      <span className="flex items-center gap-1.5 text-[#10b981]">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#10b981]" /> {right.name}
                      </span>
                    </div>
                  </div>

                  <div className="glass-card-subtle overflow-hidden divide-y divide-white/[0.05]">
                    {rows.map(row => {
                      const lv = row.get(left);
                      const rv = row.get(right);
                      const leftWins = lv !== null && rv !== null && lv > rv;
                      const rightWins = lv !== null && rv !== null && rv > lv;
                      return (
                        <div key={row.label} className="grid grid-cols-3 items-center px-3.5 py-2 text-xs font-mono-num">
                          <span className={`font-bold ${leftWins ? 'text-[#f5b700]' : 'text-[#cbd5e1]'}`}>
                            {lv !== null ? row.fmt(lv) : '—'}
                          </span>
                          <span className="text-center text-[10px] text-[#7d90a6] uppercase tracking-wider">{row.label}</span>
                          <span className={`text-right font-bold ${rightWins ? 'text-[#10b981]' : 'text-[#cbd5e1]'}`}>
                            {rv !== null ? row.fmt(rv) : '—'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
