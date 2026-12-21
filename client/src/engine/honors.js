/**
 * Honors Engine: 14-Day Rolling Spotlight
 * Uses team-relative shares and clear window labeling (live vs latest play window).
 */
import { getModeId } from '../config/matchOptions.js';

const TWO_WEEKS_MS = 14 * 24 * 60 * 60 * 1000;

export function calculateHonors(matches = []) {
  if (!matches || !matches.length) return null;

  const timestamps = matches
    .map(m => new Date(m.played_at || m.added_at || 0).getTime())
    .filter(t => Number.isFinite(t) && t > 0);

  const maxTime = timestamps.length ? Math.max(...timestamps) : Date.now();
  const isStale = Date.now() - maxTime > TWO_WEEKS_MS;
  const windowLabel = isStale ? 'Latest 14d of play' : 'Past 14 days';

  const recentMatches = matches.filter(m => {
    const t = new Date(m.played_at || m.added_at || 0).getTime();
    return maxTime - t <= TWO_WEEKS_MS;
  });

  const playersMap = {};

  recentMatches.forEach(m => {
    const isHp = getModeId(m.mode) === 'hardpoint';
    const won = m.result === 'W';
    const squad = m.us || [];
    const teamKills = Math.max(squad.reduce((s, p) => s + (p.kills || 0), 0), 1);
    const teamHpTime = isHp ? Math.max(squad.reduce((s, p) => s + (p.time || 0), 0), 1) : 1;

    squad.forEach(p => {
      const name = p.name || '?';
      const node = playersMap[name] = playersMap[name] || {
        name,
        games: 0,
        wins: 0,
        kills: 0,
        deaths: 0,
        impact: 0,
        mvps: 0,
        hpTime: 0,
        hpGames: 0,
        killShareSum: 0,
        hillShareSum: 0
      };

      node.games++;
      if (won) node.wins++;
      node.kills += p.kills || 0;
      node.deaths += p.deaths || 0;
      node.impact += p.impact || 0;
      node.killShareSum += ((p.kills || 0) / teamKills) * 100;
      if (p.mvp) node.mvps++;
      if (isHp) {
        node.hpGames++;
        node.hpTime += p.time || 0;
        node.hillShareSum += ((p.time || 0) / teamHpTime) * 100;
      }
    });
  });

  const qualified = Object.values(playersMap).filter(p => p.games >= 2);
  if (!qualified.length) return null;

  const topPerformer = qualified
    .slice()
    .sort((a, b) => (b.impact / b.games) - (a.impact / a.games))[0] || null;

  const topSlayer = qualified
    .slice()
    .sort((a, b) => (b.killShareSum / b.games) - (a.killShareSum / a.games))[0] || null;

  const hpQualified = Object.values(playersMap).filter(p => p.hpGames >= 2 && p.hpTime > 0);
  const hpPool = hpQualified.length
    ? hpQualified
    : Object.values(playersMap).filter(p => p.hpGames >= 1 && p.hpTime > 0);

  const bestObj = hpPool
    .slice()
    .sort((a, b) => (b.hillShareSum / b.hpGames) - (a.hillShareSum / a.hpGames))[0] || null;

  return {
    windowLabel,
    isStale,
    matchCount: recentMatches.length,
    topPerformer: topPerformer ? {
      name: topPerformer.name,
      avgImpact: Math.round(topPerformer.impact / topPerformer.games),
      kd: (topPerformer.kills / Math.max(topPerformer.deaths, 1)).toFixed(2),
      games: topPerformer.games,
      winRate: Math.round((topPerformer.wins / topPerformer.games) * 100),
      mvps: topPerformer.mvps
    } : null,
    topSlayer: topSlayer ? {
      name: topSlayer.name,
      killShare: Math.round(topSlayer.killShareSum / topSlayer.games),
      kpm: (topSlayer.kills / topSlayer.games).toFixed(1),
      kd: (topSlayer.kills / Math.max(topSlayer.deaths, 1)).toFixed(2)
    } : null,
    bestObj: bestObj ? {
      name: bestObj.name,
      avgTime: Math.round(bestObj.hpTime / bestObj.hpGames),
      hillShare: Math.round(bestObj.hillShareSum / bestObj.hpGames),
      hpGames: bestObj.hpGames,
      lowSample: bestObj.hpGames < 2
    } : null
  };
}
