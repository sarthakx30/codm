/**
 * Series Grouping & Scrim Set Analytics Engine
 * Automatically clusters consecutive maps into series without changing DB schema.
 */
import {
  defaultSeriesFormat,
  normalizeGameType,
  normalizeMode
} from '../config/matchOptions.js';

const SERIES_GAP_MS = 90 * 60 * 1000; // 90 minutes between maps in the same set

function getMatchTime(m = {}) {
  const ts = new Date(m.played_at || m.added_at || 0).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

/**
 * Group matches into series sorted newest-series-first.
 * A new series begins when opponent changes, game_type changes, or gap > 90 min.
 */
export function groupMatchesIntoSeries(matches = []) {
  if (!matches || !matches.length) return [];

  const chronological = matches.slice().sort((a, b) => getMatchTime(a) - getMatchTime(b));
  const groups = [];

  for (const m of chronological) {
    const prevGroup = groups[groups.length - 1];
    const opp = (m.opponent || '').trim().toLowerCase();
    const gameType = normalizeGameType(m.game_type);
    const ts = getMatchTime(m);

    let joinPrev = false;
    if (prevGroup) {
      const timeGap = ts - prevGroup.lastTs;
      const sameOpp = opp === prevGroup.oppKey;
      const sameType = gameType === prevGroup.gameType;
      if (sameOpp && sameType && timeGap >= 0 && timeGap <= SERIES_GAP_MS) {
        joinPrev = true;
      }
    }

    if (joinPrev) {
      prevGroup.matches.push(m);
      prevGroup.lastTs = ts;
      if (m.tier) prevGroup.tier = m.tier;
    } else {
      groups.push({
        id: `series-${m.id}`,
        oppKey: opp,
        opponent: (m.opponent || '').trim() || 'Unknown Opponent',
        tier: m.tier || '',
        gameType,
        firstTs: ts,
        lastTs: ts,
        matches: [m]
      });
    }
  }

  return groups
    .map(g => {
      const wins = g.matches.filter(m => m.result === 'W').length;
      const losses = g.matches.length - wins;
      const result = wins > losses ? 'W' : wins < losses ? 'L' : 'D';

      // Series MVP: prefer actual MVP count, then average impact
      const playerTotals = new Map();
      g.matches.forEach(m => {
        (m.us || []).forEach(p => {
          const name = (p.name || '?').trim();
          const cur = playerTotals.get(name) || { name, games: 0, impact: 0, kills: 0, deaths: 0, mvps: 0 };
          cur.games += 1;
          cur.impact += p.impact || 0;
          cur.kills += p.kills || 0;
          cur.deaths += p.deaths || 0;
          if (p.mvp) cur.mvps += 1;
          playerTotals.set(name, cur);
        });
      });

      const topPlayer = Array.from(playerTotals.values())
        .map(p => ({
          ...p,
          avgImpact: Math.round(p.impact / p.games),
          kd: (p.kills / Math.max(p.deaths, 1)).toFixed(2)
        }))
        .sort((a, b) => b.mvps - a.mvps || b.avgImpact - a.avgImpact)[0] || null;

      return {
        id: g.id,
        opponent: g.opponent,
        tier: g.tier,
        gameType: g.gameType,
        startedAt: g.matches[0]?.played_at || g.matches[0]?.added_at || '',
        endedAt: g.matches[g.matches.length - 1]?.played_at || g.matches[g.matches.length - 1]?.added_at || '',
        firstTs: g.firstTs,
        lastTs: g.lastTs,
        matches: g.matches,
        mapCount: g.matches.length,
        wins,
        losses,
        result,
        format: defaultSeriesFormat(g.matches.length),
        mvp: topPlayer
      };
    })
    .sort((a, b) => b.lastTs - a.lastTs);
}

/**
 * Group matches by opponent team (sorted by most recent match against that team).
 */
export function groupMatchesByTeam(matches = []) {
  if (!matches || !matches.length) return [];

  const teamMap = new Map();

  matches.forEach(m => {
    const rawOpp = (m.opponent || '').trim();
    const key = rawOpp.toLowerCase() || '__unknown__';
    const ts = getMatchTime(m);

    if (!teamMap.has(key)) {
      teamMap.set(key, {
        id: `team-${key}`,
        opponent: rawOpp || 'Unknown Opponent',
        tier: m.tier || '',
        lastTs: ts,
        matches: []
      });
    }

    const group = teamMap.get(key);
    group.matches.push(m);
    if (ts >= group.lastTs) {
      group.lastTs = ts;
      if (m.tier) group.tier = m.tier;
    }
  });

  return Array.from(teamMap.values())
    .map(g => {
      const sortedMatches = g.matches.slice().sort((a, b) => getMatchTime(b) - getMatchTime(a));
      const wins = sortedMatches.filter(m => m.result === 'W').length;
      const losses = sortedMatches.length - wins;
      const result = wins > losses ? 'W' : wins < losses ? 'L' : 'D';

      const totals = new Map();
      sortedMatches.forEach(m => {
        (m.us || []).forEach(p => {
          const name = (p.name || '?').trim();
          const cur = totals.get(name) || { name, games: 0, impact: 0, mvps: 0 };
          cur.games += 1;
          cur.impact += p.impact || 0;
          if (p.mvp) cur.mvps += 1;
          totals.set(name, cur);
        });
      });

      const mvp = Array.from(totals.values())
        .map(p => ({ ...p, avgImpact: Math.round(p.impact / p.games) }))
        .sort((a, b) => b.mvps - a.mvps || b.avgImpact - a.avgImpact)[0] || null;

      return {
        id: g.id,
        opponent: g.opponent,
        tier: g.tier,
        startedAt: sortedMatches[0]?.played_at || sortedMatches[0]?.added_at || '',
        lastTs: g.lastTs,
        matches: sortedMatches,
        mapCount: sortedMatches.length,
        wins,
        losses,
        result,
        mvp
      };
    })
    .sort((a, b) => b.lastTs - a.lastTs);
}

/**
 * Compute series-level record, opener/closer win rate, and bounce-back rate.
 */
export function calculateSeriesIntel(matches = []) {
  const series = groupMatchesIntoSeries(matches);
  if (!series.length) {
    return {
      seriesRecord: { wins: 0, losses: 0, draws: 0, total: 0, winRate: 0 },
      opener: { won: 0, total: 0, pct: 'N/A' },
      closer: { won: 0, total: 0, pct: 'N/A' },
      bounceBack: { won: 0, total: 0, pct: 'N/A' }
    };
  }

  let wins = 0;
  let losses = 0;
  let draws = 0;
  let openerWon = 0;
  let openerTotal = 0;
  let closerWon = 0;
  let closerTotal = 0;
  let bounceWon = 0;
  let bounceTotal = 0;

  series.forEach(s => {
    if (s.result === 'W') wins++;
    else if (s.result === 'L') losses++;
    else draws++;

    if (s.matches.length >= 2) {
      openerTotal++;
      if (s.matches[0].result === 'W') openerWon++;
    }
    if (s.matches.length >= 3) {
      closerTotal++;
      if (s.matches[s.matches.length - 1].result === 'W') closerWon++;
    }

    for (let i = 1; i < s.matches.length; i++) {
      if (s.matches[i - 1].result === 'L') {
        bounceTotal++;
        if (s.matches[i].result === 'W') bounceWon++;
      }
    }
  });

  const decided = wins + losses;
  return {
    seriesRecord: {
      wins,
      losses,
      draws,
      total: series.length,
      winRate: decided > 0 ? Math.round((wins / decided) * 100) : 0
    },
    opener: {
      won: openerWon,
      total: openerTotal,
      pct: openerTotal > 0 ? `${Math.round((openerWon / openerTotal) * 100)}%` : 'N/A'
    },
    closer: {
      won: closerWon,
      total: closerTotal,
      pct: closerTotal > 0 ? `${Math.round((closerWon / closerTotal) * 100)}%` : 'N/A'
    },
    bounceBack: {
      won: bounceWon,
      total: bounceTotal,
      pct: bounceTotal > 0 ? `${Math.round((bounceWon / bounceTotal) * 100)}%` : 'N/A'
    }
  };
}

/**
 * Format a concise copyable Discord recap for a set of matches.
 */
export function formatDiscordRecap(matches = [], options = {}) {
  if (!matches.length) return '';
  const teamName = (options.teamName || 'HORIZON').toUpperCase();
  const opponent = (options.opponent || matches.find(m => m.opponent)?.opponent || 'OPPONENT').toUpperCase();
  const wins = matches.filter(m => m.result === 'W').length;
  const losses = matches.length - wins;
  const outcome = wins > losses ? 'WIN' : wins < losses ? 'LOSS' : 'DRAW';

  const lines = [
    `**${teamName} vs ${opponent}** — **${wins}-${losses} (${outcome})**`
  ];

  const tier = matches.find(m => m.tier)?.tier;
  if (tier) lines[0] += ` \`[${tier}]\``;

  matches.forEach((m, idx) => {
    const mode = normalizeMode(m.mode) || m.mode || 'Mode';
    const map = (m.map || 'Map').toUpperCase();
    const mark = m.result === 'W' ? '✅' : '❌';
    lines.push(`${mark} M${idx + 1}: ${map} (${mode}) — ${m.score_us}-${m.score_them}`);
  });

  // Series MVP by actual MVP flags then avg impact
  const totals = new Map();
  matches.forEach(m => {
    (m.us || []).forEach(p => {
      const name = (p.name || '?').trim();
      const cur = totals.get(name) || { name, games: 0, kills: 0, deaths: 0, impact: 0, mvps: 0 };
      cur.games++;
      cur.kills += p.kills || 0;
      cur.deaths += p.deaths || 0;
      cur.impact += p.impact || 0;
      if (p.mvp) cur.mvps++;
      totals.set(name, cur);
    });
  });

  const mvp = Array.from(totals.values())
    .sort((a, b) => b.mvps - a.mvps || (b.impact / b.games) - (a.impact / a.games))[0];

  if (mvp) {
    const kd = (mvp.kills / Math.max(mvp.deaths, 1)).toFixed(2);
    const avgImp = Math.round(mvp.impact / mvp.games);
    lines.push(`**Series MVP:** ${mvp.name} (${kd} K/D · ${avgImp} avg impact)`);
  }

  return lines.join('\n');
}
