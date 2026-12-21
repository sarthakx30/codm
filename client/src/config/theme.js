/**
 * Call of Duty: Mobile (CODM) Refined Design System Tokens
 */

export const PALETTE = {
  primary: '#e8b225',
  primaryBright: '#f5c84c',
  primaryDark: '#b88b1b',
  primaryBg: 'rgba(232, 178, 37, 0.12)',
  primaryBorder: 'rgba(232, 178, 37, 0.35)',
  primaryGlow: 'rgba(232, 178, 37, 0.22)',

  secondary: '#f5c84c',
  secondaryMuted: '#cfa026',

  surfaceBase: '#090b0f',
  surfacePanel: '#0f131a',
  surfaceCard: '#131822',
  surfaceElevated: '#0c0f15',
  surfaceSubtle: 'rgba(255, 255, 255, 0.03)',

  borderSubtle: 'rgba(255, 255, 255, 0.06)',
  borderDefault: 'rgba(255, 255, 255, 0.09)',
  borderBright: 'rgba(255, 255, 255, 0.16)',
  borderPrimary: '#e8b225',

  textPrimary: '#f4f6f9',
  textSecondary: '#cbd5e1',
  textMuted: '#8b95a5',
  textSubtle: '#647082',
  textOnPrimary: '#090b0f',

  win: '#22c55e',
  winBg: 'rgba(34, 197, 94, 0.12)',
  winBorder: 'rgba(34, 197, 94, 0.32)',
  loss: '#f43f5e',
  lossBg: 'rgba(244, 63, 94, 0.12)',
  lossBorder: 'rgba(244, 63, 94, 0.32)',
  neutral: '#8b95a5'
};

export const THEME_CLASSES = {
  btnPrimary: 'bg-[#e8b225] hover:bg-[#f5c84c] text-[#090b0f] font-display font-medium tracking-wider transition-all duration-150 active:scale-[0.98]',
  btnSecondary: 'bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.1] text-[#f4f6f9] font-display font-medium tracking-wider transition-all duration-150 active:scale-[0.98]',
  btnGhost: 'bg-transparent border border-white/[0.1] hover:border-[#e8b225]/60 text-[#9aa5b5] hover:text-[#f5c84c] transition-all duration-150 active:scale-[0.98]',

  badgeGold: 'bg-[#e8b225]/12 border border-[#e8b225]/35 text-[#f5c84c]',
  badgeWin: 'bg-[#22c55e]/12 border border-[#22c55e]/30 text-[#4ade80]',
  badgeLoss: 'bg-[#f43f5e]/12 border border-[#f43f5e]/30 text-[#fb7185]',
  badgeNeutral: 'bg-white/[0.05] border border-white/[0.09] text-[#9aa5b5]',

  panel: 'bg-[#0f131a] border border-white/[0.065]',
  card: 'bg-[#131822] border border-white/[0.065]',
  elevated: 'bg-[#0c0f15] border border-white/[0.065]',

  accentText: 'text-[#f5c84c]',
  primaryText: 'text-[#e8b225]'
};
