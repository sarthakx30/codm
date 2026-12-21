/**
 * Player Performance, Mode-Split, Consistency, Form & MER Engine
 */
import { getModeId, normalizeTier } from '../config/matchOptions.js';
import { PALETTE } from '../config/theme.js';
import { classifyModeRole, resolvePlayerRoles } from './roleEngine.js';
import { calculateWithWithout } from './synergyAnalytics.js';

export function parseTier(t = '') {
  const tier = normalizeTier(t);
  if (!tier) return { main: '', sub: '' };
  return { main: tier.slice(0, 2), sub: tier.slice(2) };
}

function getTimestamp(m = {}) {
  const ts = new Date(m.played_at || m.added_at || 0).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

function getConsistency(impacts = []) {
  if (impacts.length < 3) {
    return { score: null, stdDev: null, label: 'LOW DATA' };
  }
  const mean = impacts.reduce((s, v) => s + v, 0) / impacts.length;
  const variance = impacts.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / impacts.length;
  const stdDev = Math.sqrt(variance);
  const cv = mean > 0 ? stdDev / mean : 1;

  if (cv <= 0.16) return { score: Math.round((1 - cv) * 100), stdDev: Math.round(stdDev), label: 'LOCKED IN' };
  if (cv <= 0.28) return { score: Math.round((1 - cv) * 100), stdDev: Math.round(stdDev), label: 'STEADY' };
  return { score: Math.max(0, Math.round((1 - cv) * 100)), stdDev: Math.round(stdDev), label: 'SWINGY' };
}

function buildBucket() {
  return {
    records: [],
    kills: 0,
    deaths: 0,
    assists: 0,
    score: 0,
    impact: 0,
    mvps: 0,
    teamKills: 0,
    teamDeaths: 0,
    teamAssists: 0,
    teamScore: 0,
    teamImpact: 0,
    hpTime: 0,
    hpGames: 0,
    teamHpTime: 0,
    wins: 0
  };
}

function finalizeBucket(b) {
  const games = b.records.length;
  if (!games) return null;
  const teamKd = b.teamKills / Math.max(b.teamDeaths, 1);
  const totalEngagements = b.teamKills + b.teamDeaths;

  return {
    games,
    wins: b.wins,
    win: (b.wins / games) * 100,
    kd: b.kills / Math.max(b.deaths, 1),
    teamKd,
    kpm: b.kills / games,
    dpm: b.deaths / games,
    apm: b.assists / games,
    killShare: b.teamKills ? (b.kills / b.teamKills) * 100 : 0,
    deathShare: b.teamDeaths ? (b.deaths / b.teamDeaths) * 100 : 0,
    assistShare: b.teamAssists ? (b.assists / b.teamAssists) * 100 : 0,
    scoreShare: b.teamScore ? (b.score / b.teamScore) * 100 : 0,
    impactShare: b.teamImpact ? (b.impact / b.teamImpact) * 100 : 0,
    engagementShare: totalEngagements ? ((b.kills + b.deaths) / totalEngagements) * 100 : 0,
    objShare: b.teamHpTime ? (b.hpTime / b.teamHpTime) * 100 : 0,
    avgHpTime: b.hpGames ? b.hpTime / b.hpGames : null,
    hpGames: b.hpGames,
    netSpread: b.kills - b.deaths,
    netPerMap: (b.kills - b.deaths) / games,
    score: b.score / games,
    impact: b.impact / games,
    mvp: b.mvps,
    mvpRate: Math.round((b.mvps / games) * 100)
  };
}

/**
 * Compute full player stats, optional mode filter, mode splits, consistency, and form delta.
 */
export function calculatePlayerStats(matches = [], modeFilter = 'all') {
  if (!matches || !matches.length) return [];

  const sortedMatches = matches.slice().sort((a, b) => getTimestamp(a) - getTimestamp(b));
  const scopedMatches = modeFilter && modeFilter !== 'all'
    ? sortedMatches.filter(m => getModeId(m.mode) === modeFilter)
    : sortedMatches;

  if (!scopedMatches.length) return [];

  const playersMap = {};

  scopedMatches.forEach(m => {
    const squad = m.us || [];
    const modeId = getModeId(m.mode);
    const isHp = modeId === 'hardpoint';
    const pt = parseTier(m.tier);
    const isHighTier = pt.main === 'T1' || pt.main === 'T2';
    const isLowTier = pt.main === 'T3';

    const tKills = squad.reduce((s, p) => s + (p.kills || 0), 0);
    const tDeaths = squad.reduce((s, p) => s + (p.deaths || 0), 0);
    const tAssists = squad.reduce((s, p) => s + (p.assists || 0), 0);
    const tScore = squad.reduce((s, p) => s + (p.score || 0), 0);
    const tImpact = squad.reduce((s, p) => s + (p.impact || 0), 0);
    const tHpTime = isHp ? squad.reduce((s, p) => s + (p.time || 0), 0) : 0;

    squad.forEach(p => {
      const name = (p.name || '?').trim();
      const node = playersMap[name] = playersMap[name] || {
        name,
        overall: buildBucket(),
        modes: {
          hardpoint: buildBucket(),
          snd: buildBucket(),
          control: buildBucket()
        },
        highImpact: 0,
        highGames: 0,
        lowImpact: 0,
        lowGames: 0
      };

      const addTo = (bucket) => {
        bucket.records.push({ ...p, result: m.result, modeId });
        bucket.kills += p.kills || 0;
        bucket.deaths += p.deaths || 0;
        bucket.assists += p.assists || 0;
        bucket.score += p.score || 0;
        bucket.impact += p.impact || 0;
        bucket.teamKills += tKills;
        bucket.teamDeaths += tDeaths;
        bucket.teamAssists += tAssists;
        bucket.teamScore += tScore;
        bucket.teamImpact += tImpact;
        if (m.result === 'W') bucket.wins += 1;
        if (p.mvp) bucket.mvps += 1;
        if (isHp) {
          bucket.hpTime += p.time || 0;
          bucket.teamHpTime += tHpTime;
          bucket.hpGames += 1;
        }
      };

      addTo(node.overall);
      if (node.modes[modeId]) addTo(node.modes[modeId]);

      if (isHighTier) {
        node.highImpact += p.impact || 0;
        node.highGames += 1;
      } else if (isLowTier) {
        node.lowImpact += p.impact || 0;
        node.lowGames += 1;
      }
    });
  });

  return Object.values(playersMap).map(node => {
    const overall = finalizeBucket(node.overall);
    const modeBreakdown = {
      hardpoint: finalizeBucket(node.modes.hardpoint),
      snd: finalizeBucket(node.modes.snd),
      control: finalizeBucket(node.modes.control)
    };

    const impacts = node.overall.records.map(r => r.impact || 0);
    const consistency = getConsistency(impacts);

    // Recent form delta: last 5 matches vs all-time avg impact
    const recentSlice = impacts.slice(-5);
    const recentAvgImpact = recentSlice.length
      ? recentSlice.reduce((s, v) => s + v, 0) / recentSlice.length
      : overall.impact;
    const formDelta = overall.games >= 5
      ? Math.round(recentAvgImpact - overall.impact)
      : null;

    // Tier diff returns null when either bucket is missing (no fake +0)
    const tierDiff = node.highGames > 0 && node.lowGames > 0
      ? (node.highImpact / node.highGames) - (node.lowImpact / node.lowGames)
      : null;

    const roles = modeFilter && modeFilter !== 'all'
      ? { primary: classifyModeRole(overall), specialist: null }
      : resolvePlayerRoles(overall, modeBreakdown);

    const withWithout = calculateWithWithout(scopedMatches, node.name);

    return {
      name: node.name,
      ...overall,
      trend: impacts.slice(-12),
      consistency,
      recentAvgImpact: Math.round(recentAvgImpact),
      formDelta,
      tierDiff,
      tierDiffSample: { highGames: node.highGames, lowGames: node.lowGames },
      roleTag: roles.primary.role,
      roleInfo: roles.primary,
      specialist: roles.specialist,
      modeBreakdown,
      withWithout
    };
  });
}

export function getPlayerMapBreakdown(matches = [], playerName = '') {
  const mm = {};

  matches
    .filter(m => (m.us || []).some(u => u.name === playerName))
    .forEach(m => {
      const u = m.us.find(x => x.name === playerName);
      const teammates = (m.us || []).filter(x => x.name !== playerName);
      const mapName = m.map || 'Unknown';
      const modeName = m.mode || 'Unknown';
      const label = `${mapName} - ${modeName}`;

      const node = mm[label] = mm[label] || {
        label,
        map: mapName,
        mode: modeName,
        played: 0,
        wins: 0,
        kills: 0,
        deaths: 0,
        score: 0,
        time: 0,
        teammateKills: 0,
        teammateDeaths: 0,
        teammateScore: 0,
        teammateTime: 0,
        teammateSlots: 0
      };

      node.played++;
      if (m.result === 'W') node.wins++;
      node.kills += u.kills || 0;
      node.deaths += u.deaths || 0;
      node.score += u.score || 0;
      node.time += u.time || 0;

      teammates.forEach(t => {
        node.teammateKills += t.kills || 0;
        node.teammateDeaths += t.deaths || 0;
        node.teammateScore += t.score || 0;
        node.teammateTime += t.time || 0;
        node.teammateSlots++;
      });
    });

  return Object.values(mm)
    .sort((a, b) => b.played - a.played)
    .map(v => {
      const slots = Math.max(v.teammateSlots, 1);
      const modeId = getModeId(v.mode);
      const isHp = modeId === 'hardpoint';
      const isSnd = modeId === 'snd';

      const pKd = v.kills / Math.max(v.deaths, 1);
      const pKpm = v.kills / v.played;
      const pAvgScore = v.score / v.played;
      const pAvgHpTime = v.time ? v.time / v.played : 0;

      const tmKd = v.teammateKills / Math.max(v.teammateDeaths, 1);
      const tmAvgKills = v.teammateKills / slots;
      const tmAvgScore = v.teammateScore / slots;
      const tmAvgHpTime = v.teammateTime / slots;

      const kdRatio = Math.min(Math.max(tmKd > 0 ? pKd / tmKd : 1.0, 0.2), 3.0);
      const scoreRatio = Math.min(Math.max(tmAvgScore > 0 ? pAvgScore / tmAvgScore : 1.0, 0.2), 3.0);
      const killsRatio = Math.min(Math.max(tmAvgKills > 0 ? pKpm / tmAvgKills : 1.0, 0.2), 3.0);
      const objRatio = isHp && tmAvgHpTime > 0 ? Math.min(Math.max(pAvgHpTime / tmAvgHpTime, 0.2), 3.0) : 1.0;

      let wKd = 0.40, wScore = 0.30, wKills = 0.30, wObj = 0.00;
      if (isHp) {
        wKd = 0.30; wScore = 0.25; wKills = 0.25; wObj = 0.20;
      } else if (isSnd) {
        wKd = 0.50; wScore = 0.30; wKills = 0.20; wObj = 0.00;
      }

      const rating = Math.round((wKd * kdRatio + wScore * scoreRatio + wKills * killsRatio + wObj * objRatio) * 100);
      const delta = rating - 100;

      let tag = 'PAR';
      let tagColor = PALETTE.neutral;
      if (isHp && pAvgHpTime >= 50 && objRatio >= 1.4) {
        tag = 'ANCHOR';
        tagColor = PALETTE.primary;
      } else if (delta >= 20) {
        tag = 'CARRY';
        tagColor = PALETTE.primaryBright;
      } else if (delta >= 8) {
        tag = 'IMPACT';
        tagColor = PALETTE.win;
      } else if (delta <= -8) {
        tag = 'DRAG';
        tagColor = PALETTE.loss;
      }

      return {
        label: v.label,
        map: v.map,
        mode: v.mode,
        played: v.played,
        wins: v.wins,
        winRate: Math.round((v.wins / v.played) * 100),
        kd: pKd.toFixed(2),
        teamKd: tmKd.toFixed(2),
        avgScore: Math.round(pAvgScore),
        teamAvgScore: Math.round(tmAvgScore),
        avgHpTime: Math.round(pAvgHpTime),
        teamAvgHpTime: Math.round(tmAvgHpTime),
        rating,
        delta,
        tag,
        tagColor,
        isHp,
        isSnd,
        componentDeltas: {
          kdDelta: Math.round((kdRatio - 1) * 100),
          scoreDelta: Math.round((scoreRatio - 1) * 100),
          killsDelta: Math.round((killsRatio - 1) * 100),
          objDelta: isHp ? Math.round((objRatio - 1) * 100) : 0
        }
      };
    });
}

export function getPlayerMapHighlights(breakdown = []) {
  if (!breakdown || !breakdown.length) return { best: null, worst: null };
  const qualified = breakdown.filter(b => b.played >= 2);
  const pool = qualified.length ? qualified : breakdown;
  const sorted = [...pool].sort((a, b) => b.delta - a.delta);
  return {
    best: sorted[0] && sorted[0].delta > 0 ? sorted[0] : null,
    worst: sorted[sorted.length - 1] && sorted[sorted.length - 1].delta < 0 ? sorted[sorted.length - 1] : null
  };
}
