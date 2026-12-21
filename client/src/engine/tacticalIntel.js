/**
 * Tactical Intelligence, Record, Slay Matrix, Hill Control & Scrim-vs-Tourney Engine
 */
import { getModeId, normalizeGameType } from '../config/matchOptions.js';
import { calculateSeriesIntel } from './seriesGrouping.js';
import { calculateMatchWeightedMargin } from './tierAnalytics.js';

export function calculateTacticalIntel(matches = []) {
  if (!matches || !matches.length) {
    return {
      record: { wins: 0, losses: 0, winRate: 0, weightedWinRate: 0, streak: 0, streakType: null, recentPips: [], recentMatches: [] },
      slayMatrix: { outslayedWon: 0, outslayedLost: 0, underslayedWon: 0, underslayedLost: 0, evenWon: 0, evenLost: 0 },
      clutch: { won: 0, total: 0, pct: 'N/A', pctNum: 0 },
      hpHillControl: { games: 0, avgUs: 0, avgThem: 0, avgDiff: 0 },
      lobbyPace: 0,
      scrimVsTourney: { scrim: null, tournament: null },
      seriesIntel: calculateSeriesIntel([]),
      trendSeries: [],
      modeSummary: []
    };
  }

  const sorted = matches.slice().sort((a, b) => {
    const ta = new Date(a.played_at || a.added_at || 0).getTime();
    const tb = new Date(b.played_at || b.added_at || 0).getTime();
    return ta - tb;
  });

  let wins = 0;
  let effWins = 0;
  let effLosses = 0;
  let outslayedWon = 0;
  let outslayedLost = 0;
  let underslayedWon = 0;
  let underslayedLost = 0;
  let evenWon = 0;
  let evenLost = 0;
  let clutchWon = 0;
  let clutchTotal = 0;
  let hpGames = 0;
  let hpUsTotal = 0;
  let hpThemTotal = 0;
  let totalKillsAll = 0;

  const byType = {
    scrim: { games: 0, wins: 0, effW: 0, effL: 0, marginSum: 0 },
    tournament: { games: 0, wins: 0, effW: 0, effL: 0, marginSum: 0 }
  };

  const byMode = {
    hardpoint: { id: 'hardpoint', label: 'Hardpoint', short: 'HP', games: 0, wins: 0 },
    snd: { id: 'snd', label: 'Search & Destroy', short: 'S&D', games: 0, wins: 0 },
    control: { id: 'control', label: 'Control', short: 'CTL', games: 0, wins: 0 }
  };

  const trendSeries = [];

  sorted.forEach(m => {
    const isWin = m.result === 'W';
    if (isWin) wins++;

    const intel = calculateMatchWeightedMargin(m);
    effWins += intel.effectiveWinCredit;
    effLosses += intel.effectiveLossPenalty;

    trendSeries.push({
      id: m.id,
      value: Math.round(intel.weightedMarginPct),
      color: isWin ? '#10b981' : '#ff334b',
      label: `${(m.map || 'Map').toUpperCase()} (${m.score_us}-${m.score_them})`,
      sublabel: m.opponent ? `vs ${m.opponent}` : ''
    });

    const mId = getModeId(m.mode);
    if (byMode[mId]) {
      byMode[mId].games++;
      if (isWin) byMode[mId].wins++;
    }

    const gt = normalizeGameType(m.game_type);
    if (byType[gt]) {
      byType[gt].games++;
      if (isWin) byType[gt].wins++;
      byType[gt].effW += intel.effectiveWinCredit;
      byType[gt].effL += intel.effectiveLossPenalty;
      byType[gt].marginSum += intel.weightedMarginPct;
    }

    const squadKills = (m.us || []).reduce((acc, p) => acc + (p.kills || 0), 0);
    const enemyKills = (m.them || []).reduce((acc, p) => acc + (p.kills || 0), 0);
    totalKillsAll += squadKills + enemyKills;

    if (squadKills > enemyKills) {
      if (isWin) outslayedWon++;
      else outslayedLost++;
    } else if (squadKills < enemyKills) {
      if (isWin) underslayedWon++;
      else underslayedLost++;
    } else {
      if (isWin) evenWon++;
      else evenLost++;
    }

    const modeId = getModeId(m.mode);
    if (modeId === 'hardpoint') {
      const usHill = (m.us || []).reduce((acc, p) => acc + (p.time || 0), 0);
      const themHill = (m.them || []).reduce((acc, p) => acc + (p.time || 0), 0);
      if (usHill > 0 || themHill > 0) {
        hpGames++;
        hpUsTotal += usHill;
        hpThemTotal += themHill;
      }
    }

    const diff = Math.abs((m.score_us || 0) - (m.score_them || 0));
    let isClutch = false;
    if (modeId === 'hardpoint' && diff <= 30) isClutch = true;
    else if ((modeId === 'snd' || modeId === 'control') && diff <= 1) isClutch = true;
    else if (modeId === 'other' && diff <= 15) isClutch = true;

    if (isClutch) {
      clutchTotal++;
      if (isWin) clutchWon++;
    }
  });

  const total = sorted.length;
  const losses = total - wins;
  const totalDecisions = effWins + effLosses;

  let streak = 0;
  const lastResult = sorted[total - 1].result;
  for (let i = total - 1; i >= 0; i--) {
    if (sorted[i].result === lastResult) streak++;
    else break;
  }

  const recentMatches = sorted.slice(-10);

  const summarizeType = (t) => {
    if (!t.games) return null;
    const dec = t.effW + t.effL;
    return {
      games: t.games,
      wins: t.wins,
      losses: t.games - t.wins,
      winRate: Math.round((t.wins / t.games) * 100),
      weightedWinRate: dec > 0 ? Math.round((t.effW / dec) * 100) : Math.round((t.wins / t.games) * 100),
      weightedMargin: Math.round((t.marginSum / t.games) * 10) / 10
    };
  };

  return {
    record: {
      wins,
      losses,
      winRate: Math.round((wins / total) * 100),
      weightedWinRate: totalDecisions > 0 ? Math.round((effWins / totalDecisions) * 100) : Math.round((wins / total) * 100),
      streak,
      streakType: lastResult,
      recentPips: recentMatches.map(m => m.result),
      recentMatches
    },
    slayMatrix: {
      outslayedWon,
      outslayedLost,
      underslayedWon,
      underslayedLost,
      evenWon,
      evenLost
    },
    clutch: {
      won: clutchWon,
      total: clutchTotal,
      pct: clutchTotal ? `${Math.round((clutchWon / clutchTotal) * 100)}%` : 'N/A',
      pctNum: clutchTotal ? Math.round((clutchWon / clutchTotal) * 100) : 0
    },
    hpHillControl: {
      games: hpGames,
      avgUs: hpGames ? Math.round(hpUsTotal / hpGames) : 0,
      avgThem: hpGames ? Math.round(hpThemTotal / hpGames) : 0,
      avgDiff: hpGames ? Math.round((hpUsTotal - hpThemTotal) / hpGames) : 0
    },
    lobbyPace: Math.round(totalKillsAll / total),
    scrimVsTourney: {
      scrim: summarizeType(byType.scrim),
      tournament: summarizeType(byType.tournament)
    },
    seriesIntel: calculateSeriesIntel(matches),
    trendSeries: trendSeries.slice(-16),
    modeSummary: Object.values(byMode).map(item => ({
      ...item,
      losses: item.games - item.wins,
      winRate: item.games ? Math.round((item.wins / item.games) * 100) : 0
    }))
  };
}
