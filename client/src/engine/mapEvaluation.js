/**
 * Unified Map Pool & Draft Evaluation Engine
 * Single source of truth for Overview Map Veto, Draft Sheet, and Maps Tab.
 * Applies tier difficulty, mild recency decay (45-day half-life), and Bayesian shrinkage.
 */
import { getModeId, normalizeMode } from '../config/matchOptions.js';
import { PALETTE } from '../config/theme.js';
import { getConfidence } from './roleEngine.js';
import { calculateMatchWeightedMargin } from './tierAnalytics.js';

const HALF_LIFE_MS = 45 * 24 * 60 * 60 * 1000;
const PRIOR_GAMES = 2;
const TIER_ORDER = ['T1', 'T2', 'T3', 'OTHER'];

function getTimestamp(m = {}) {
  const ts = new Date(m.played_at || m.added_at || 0).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

export function getRecencyWeight(matchTs, maxTs) {
  if (!matchTs || !maxTs || matchTs >= maxTs) return 1.0;
  const age = Math.max(0, maxTs - matchTs);
  return Math.pow(0.5, age / HALF_LIFE_MS);
}

function getTierMain(tier = '') {
  const clean = String(tier || '').trim().toUpperCase();
  if (clean.startsWith('T1')) return 'T1';
  if (clean.startsWith('T2')) return 'T2';
  if (clean.startsWith('T3')) return 'T3';
  return 'OTHER';
}

export function getDraftMeta(status = 'CONTESTED') {
  if (status === 'AUTO-PICK') {
    return { label: 'AUTO-PICK', color: PALETTE.win, priority: 1 };
  }
  if (status === 'LEAN PICK') {
    return { label: 'LEAN PICK', color: PALETTE.primary, priority: 2 };
  }
  if (status === 'CONTESTED') {
    return { label: 'CONTESTED', color: PALETTE.neutral, priority: 3 };
  }
  if (status === 'AUTO-BAN') {
    return { label: 'AUTO-BAN', color: PALETTE.loss, priority: 4 };
  }
  return { label: 'NEEDS REPS', color: '#5a6b82', priority: 5 };
}

/**
 * Evaluate every played mode + map pair with consistent draft recommendations.
 */
export function evaluateMapPool(matches = []) {
  if (!matches || !matches.length) return [];

  const validTimestamps = matches.map(getTimestamp).filter(t => t > 0);
  const maxTs = validTimestamps.length ? Math.max(...validTimestamps) : Date.now();
  const mapGroups = new Map();

  matches.forEach(m => {
    if (!m.mode && !m.map) return;
    const mode = normalizeMode(m.mode) || 'Unknown';
    const modeId = getModeId(mode);
    const map = (m.map || 'UNKNOWN').trim().toUpperCase();
    const key = `${mode}:::${map}`;

    if (!mapGroups.has(key)) {
      mapGroups.set(key, {
        name: `${map} - ${mode}`,
        mode,
        modeId,
        map,
        matches: [],
        wins: 0,
        losses: 0,
        scoreUsTotal: 0,
        scoreThemTotal: 0,
        weightedMarginsSum: 0,
        recencySum: 0,
        effectiveWins: 0,
        effectiveLosses: 0,
        hasHighTierWin: false,
        tierBreakdown: {}
      });
    }

    const group = mapGroups.get(key);
    group.matches.push(m);
    const isWin = m.result === 'W';
    if (isWin) group.wins++;
    else group.losses++;
    group.scoreUsTotal += m.score_us || 0;
    group.scoreThemTotal += m.score_them || 0;

    const recency = getRecencyWeight(getTimestamp(m), maxTs);
    const intel = calculateMatchWeightedMargin(m);

    group.recencySum += recency;
    group.weightedMarginsSum += intel.weightedMarginPct * recency;
    group.effectiveWins += intel.effectiveWinCredit * recency;
    group.effectiveLosses += intel.effectiveLossPenalty * recency;

    const tierCat = getTierMain(m.tier);
    if (isWin && (tierCat === 'T1' || tierCat === 'T2')) {
      group.hasHighTierWin = true;
    }

    if (!group.tierBreakdown[tierCat]) {
      group.tierBreakdown[tierCat] = { played: 0, wins: 0, losses: 0 };
    }
    group.tierBreakdown[tierCat].played++;
    if (isWin) group.tierBreakdown[tierCat].wins++;
    else group.tierBreakdown[tierCat].losses++;
  });

  return Array.from(mapGroups.values()).map(group => {
    const totalGames = group.matches.length;
    const rawWinRate = totalGames > 0 ? Math.round((group.wins / totalGames) * 100) : 0;
    const totalDecisions = group.effectiveWins + group.effectiveLosses;
    const weightedWinRate = totalDecisions > 0
      ? Math.round((group.effectiveWins / totalDecisions) * 100)
      : rawWinRate;

    // Bayesian shrinkage toward 50% with prior weight PRIOR_GAMES
    const shrunkWinRate = Math.round(
      ((group.effectiveWins + PRIOR_GAMES * 0.5) / (totalDecisions + PRIOR_GAMES)) * 100
    );

    const weightedMargin = group.recencySum > 0
      ? Math.round((group.weightedMarginsSum / group.recencySum) * 10) / 10
      : 0;

    const avgScoreUs = Math.round(group.scoreUsTotal / totalGames);
    const avgScoreThem = Math.round(group.scoreThemTotal / totalGames);
    const avgDiff = Math.round((group.scoreUsTotal - group.scoreThemTotal) / totalGames);

    // Unified 5-tier draft classification
    let status = 'CONTESTED';
    if (totalGames < 3) {
      status = 'NEEDS REPS';
    } else if (
      shrunkWinRate >= 62 &&
      weightedMargin >= 8 &&
      (totalGames >= 4 || group.hasHighTierWin)
    ) {
      status = 'AUTO-PICK';
    } else if (shrunkWinRate >= 55) {
      status = 'LEAN PICK';
    } else if (shrunkWinRate <= 38 || weightedMargin <= -12) {
      status = 'AUTO-BAN';
    }

    const meta = getDraftMeta(status);
    const confidence = getConfidence(totalGames);

    // Ordered tier breakdown T1 -> T2 -> T3 -> OTHER
    const sortedTierBreakdown = {};
    TIER_ORDER.forEach(t => {
      if (group.tierBreakdown[t]) sortedTierBreakdown[t] = group.tierBreakdown[t];
    });

    // Sort matches newest first
    const matchesDesc = group.matches.slice().sort((a, b) => getTimestamp(b) - getTimestamp(a));

    return {
      name: group.name,
      mode: group.mode,
      modeId: group.modeId,
      map: group.map,
      totalGames,
      played: totalGames,
      wins: group.wins,
      losses: group.losses,
      winRate: rawWinRate,
      rawWinRate,
      weightedWinRate,
      shrunkWinRate,
      weightedMargin,
      avgScoreUs,
      avgScoreThem,
      avgDiff,
      hasHighTierWin: group.hasHighTierWin,
      status,
      recommendation: status,
      statusColor: meta.color,
      priority: meta.priority,
      confidence,
      tierBreakdown: sortedTierBreakdown,
      matches: matchesDesc,
      recentMatches: matchesDesc.slice(0, 5)
    };
  });
}

/**
 * Format a clean copyable Discord Draft / Veto Sheet grouped by mode.
 */
export function formatDraftSheetText(mapResults = []) {
  const modeOrder = [
    { id: 'hardpoint', label: 'HARDPOINT' },
    { id: 'snd', label: 'SEARCH & DESTROY' },
    { id: 'control', label: 'CONTROL' }
  ];

  const lines = ['**HORIZON // MAP VETO SHEET**'];

  modeOrder.forEach(({ id, label }) => {
    const pool = mapResults
      .filter(m => m.modeId === id)
      .sort((a, b) => b.shrunkWinRate - a.shrunkWinRate);
    if (!pool.length) return;

    const picks = pool.filter(m => m.status === 'AUTO-PICK' || m.status === 'LEAN PICK').map(m => m.map);
    const bans = pool.filter(m => m.status === 'AUTO-BAN').map(m => m.map);
    const contested = pool.filter(m => m.status === 'CONTESTED').map(m => m.map);

    lines.push(`\n**${label}**`);
    if (picks.length) lines.push(`✅ Pick: ${picks.join(', ')}`);
    if (contested.length) lines.push(`⚖️ Flex: ${contested.join(', ')}`);
    if (bans.length) lines.push(`🚫 Ban: ${bans.join(', ')}`);
  });

  return lines.join('\n');
}
