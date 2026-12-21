/**
 * Opponent Tier, Head-to-Head & Enemy Scouting Engine
 */
import { normalizeTier } from '../config/matchOptions.js';
import { getConfidence } from './roleEngine.js';

export const TIER_DIFFICULTY = {
  'T1H': 1.62,
  'T1M': 1.45,
  'T1L': 1.28,
  'T2H': 1.12,
  'T2M': 1.00,
  'T2L': 0.88,
  'T3H': 0.72,
  'T3M': 0.58,
  'T3L': 0.44
};

function splitTier(raw = '') {
  const tier = normalizeTier(raw);
  if (!tier) return { main: '', sub: '' };
  return { main: tier.slice(0, 2), sub: tier.slice(2) };
}

export function getTierDifficulty(tier = '') {
  const clean = normalizeTier(tier);
  if (!clean) return 1.00;
  return TIER_DIFFICULTY[clean] || 1.00;
}

/**
 * Symmetric Tier Multiplier:
 * - Good performance vs higher tier (D > 1) -> boosted reward (D)
 * - Poor performance vs lower tier (D < 1) -> equal penalty (2 - D)
 */
export function getTierMultiplier(tier = '', isPositive = true) {
  const d = getTierDifficulty(tier);
  return isPositive ? d : (2.0 - d);
}

/**
 * Mode-neutral and tier-weighted score margin for a single match.
 */
export function calculateMatchWeightedMargin(m = {}) {
  const scoreUs = Number(m.score_us) || 0;
  const scoreThem = Number(m.score_them) || 0;
  const totalScore = scoreUs + scoreThem;
  const rawDiff = scoreUs - scoreThem;

  const rawMarginPct = totalScore > 0 ? (rawDiff / totalScore) * 100 : 0;
  const tier = m.tier || '';
  const tierDifficulty = getTierDifficulty(tier);
  const multiplier = getTierMultiplier(tier, rawMarginPct >= 0);
  const weightedMarginPct = rawMarginPct * multiplier;

  const isWin = m.result === 'W';
  const effectiveWinCredit = isWin ? tierDifficulty : 0;
  const effectiveLossPenalty = !isWin ? (2.0 - tierDifficulty) : 0;

  return {
    rawDiff,
    totalScore,
    rawMarginPct,
    tierDifficulty,
    multiplier,
    weightedMarginPct,
    isWin,
    effectiveWinCredit,
    effectiveLossPenalty
  };
}

export function getTierWeight(tier = '') {
  const pt = splitTier(tier);
  if (!pt.main) return 999;
  const mainWeight = pt.main === 'T1' ? 10 : pt.main === 'T2' ? 20 : pt.main === 'T3' ? 30 : 40;
  const subWeight = pt.sub === 'H' ? 1 : pt.sub === 'M' ? 2 : pt.sub === 'L' ? 3 : 4;
  return mainWeight + subWeight;
}

export function compareTiers(tierA = '', tierB = '') {
  return getTierWeight(tierA) - getTierWeight(tierB);
}

/**
 * Aggregate tier performance using mode-neutral Weighted Win % and Weighted Margin %.
 * Fixes the invalid cross-mode addition of Hardpoint points and S&D/Control rounds.
 */
export function calculateTierPerformance(matches = []) {
  const makeNode = (name) => ({
    name,
    played: 0,
    wins: 0,
    weightedMarginSum: 0,
    effectiveWins: 0,
    effectiveLosses: 0,
    subtiers: {}
  });

  const tiers = {
    'Tier 1': makeNode('Tier 1'),
    'Tier 2': makeNode('Tier 2'),
    'Tier 3': makeNode('Tier 3'),
    'Other': makeNode('Other')
  };

  matches.forEach(m => {
    const pt = splitTier(m.tier);
    const mainKey = pt.main === 'T1' ? 'Tier 1' : pt.main === 'T2' ? 'Tier 2' : pt.main === 'T3' ? 'Tier 3' : 'Other';
    const node = tiers[mainKey];
    const intel = calculateMatchWeightedMargin(m);

    node.played++;
    if (intel.isWin) node.wins++;
    node.weightedMarginSum += intel.weightedMarginPct;
    node.effectiveWins += intel.effectiveWinCredit;
    node.effectiveLosses += intel.effectiveLossPenalty;

    if (m.tier) {
      const subKey = normalizeTier(m.tier);
      const subNode = node.subtiers[subKey] = node.subtiers[subKey] || makeNode(subKey);
      subNode.played++;
      if (intel.isWin) subNode.wins++;
      subNode.weightedMarginSum += intel.weightedMarginPct;
      subNode.effectiveWins += intel.effectiveWinCredit;
      subNode.effectiveLosses += intel.effectiveLossPenalty;
    }
  });

  const finalize = (n) => {
    const decisions = n.effectiveWins + n.effectiveLosses;
    const winRate = n.played > 0 ? Math.round((n.wins / n.played) * 100) : 0;
    return {
      name: n.name,
      played: n.played,
      wins: n.wins,
      losses: n.played - n.wins,
      winRate,
      weightedWinRate: decisions > 0 ? Math.round((n.effectiveWins / decisions) * 100) : winRate,
      weightedMargin: n.played > 0 ? Math.round((n.weightedMarginSum / n.played) * 10) / 10 : 0,
      confidence: getConfidence(n.played)
    };
  };

  return Object.values(tiers)
    .filter(t => t.played > 0)
    .map(t => ({
      ...finalize(t),
      subtierList: Object.values(t.subtiers)
        .sort((a, b) => compareTiers(a.name, b.name))
        .map(finalize)
    }));
}

/**
 * Aggregate head-to-head opponent records including recurring top enemy threat.
 */
export function calculateOpponents(matches = []) {
  const oppMap = {};
  const chronological = matches.slice().sort((a, b) => {
    const ta = new Date(a.played_at || a.added_at || 0).getTime();
    const tb = new Date(b.played_at || b.added_at || 0).getTime();
    return ta - tb;
  });

  chronological.forEach(m => {
    if (!m.opponent) return;
    const cleanName = m.opponent.trim();
    if (!cleanName) return;
    const key = cleanName.toLowerCase();
    const node = oppMap[key] = oppMap[key] || {
      name: cleanName,
      tier: '',
      played: 0,
      wins: 0,
      weightedMarginSum: 0,
      enemyPlayers: {}
    };
    const intel = calculateMatchWeightedMargin(m);
    node.played++;
    if (intel.isWin) node.wins++;
    node.weightedMarginSum += intel.weightedMarginPct;
    if (m.tier) node.tier = normalizeTier(m.tier);

    (m.them || []).forEach(p => {
      const pname = (p.name || '').trim();
      if (!pname || pname === '?') return;
      const e = node.enemyPlayers[pname] = node.enemyPlayers[pname] || {
        name: pname,
        games: 0,
        kills: 0,
        deaths: 0,
        impact: 0,
        mvps: 0
      };
      e.games++;
      e.kills += p.kills || 0;
      e.deaths += p.deaths || 0;
      e.impact += p.impact || 0;
      if (p.mvp) e.mvps++;
    });
  });

  return Object.values(oppMap)
    .map(opp => {
      const threats = Object.values(opp.enemyPlayers)
        .map(e => ({
          name: e.name,
          games: e.games,
          kd: (e.kills / Math.max(e.deaths, 1)).toFixed(2),
          avgImpact: Math.round(e.impact / e.games),
          mvps: e.mvps
        }))
        .sort((a, b) => b.avgImpact - a.avgImpact || b.mvps - a.mvps);

      return {
        name: opp.name,
        tier: opp.tier,
        played: opp.played,
        wins: opp.wins,
        losses: opp.played - opp.wins,
        winRate: Math.round((opp.wins / opp.played) * 100),
        weightedMargin: Math.round((opp.weightedMarginSum / opp.played) * 10) / 10,
        topThreat: threats[0] || null,
        confidence: getConfidence(opp.played)
      };
    })
    .sort((a, b) => {
      const tierDiff = compareTiers(a.tier, b.tier);
      if (tierDiff !== 0) return tierDiff;
      return b.played - a.played;
    });
}
