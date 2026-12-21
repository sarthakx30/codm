/**
 * Lineup Synergy & With/Without Chemistry Engine
 */

function getCombinations(arr, size) {
  if (size <= 0 || arr.length < size) return [];
  if (size === 1) return arr.map(item => [item]);
  const results = [];
  for (let i = 0; i <= arr.length - size; i++) {
    const head = arr[i];
    const tails = getCombinations(arr.slice(i + 1), size - 1);
    for (const tail of tails) results.push([head, ...tail]);
  }
  return results;
}

/**
 * Return top played combinations (duos, trios, or full 5-stacks).
 * Uses Bayesian-shrunk win rate (prior weight 2) to prevent 1-game noise.
 */
export function calculateLineupSynergy(matches = [], size = 3, minGames = 2) {
  const combos = new Map();

  matches.forEach(m => {
    const names = Array.from(new Set((m.us || []).map(p => (p.name || '').trim()).filter(Boolean))).sort();
    if (names.length < size) return;
    const isWin = m.result === 'W';

    for (const combo of getCombinations(names, size)) {
      const key = combo.join(' + ');
      const cur = combos.get(key) || { players: combo, key, games: 0, wins: 0 };
      cur.games++;
      if (isWin) cur.wins++;
      combos.set(key, cur);
    }
  });

  return Array.from(combos.values())
    .filter(c => c.games >= minGames)
    .map(c => ({
      ...c,
      losses: c.games - c.wins,
      winRate: Math.round((c.wins / c.games) * 100),
      shrunkWinRate: Math.round(((c.wins + 1) / (c.games + 2)) * 100)
    }))
    .sort((a, b) => b.shrunkWinRate - a.shrunkWinRate || b.games - a.games);
}

/**
 * Calculate a player's team win rate WITH vs WITHOUT them in the lineup.
 */
export function calculateWithWithout(matches = [], playerName = '') {
  let withGames = 0;
  let withWins = 0;
  let withoutGames = 0;
  let withoutWins = 0;

  const target = playerName.trim().toLowerCase();

  matches.forEach(m => {
    const played = (m.us || []).some(p => (p.name || '').trim().toLowerCase() === target);
    const isWin = m.result === 'W';
    if (played) {
      withGames++;
      if (isWin) withWins++;
    } else {
      withoutGames++;
      if (isWin) withoutWins++;
    }
  });

  const withWinRate = withGames > 0 ? Math.round((withWins / withGames) * 100) : null;
  const withoutWinRate = withoutGames > 0 ? Math.round((withoutWins / withoutGames) * 100) : null;
  const delta = withWinRate !== null && withoutWinRate !== null ? withWinRate - withoutWinRate : null;

  return {
    withGames,
    withWins,
    withWinRate,
    withoutGames,
    withoutWins,
    withoutWinRate,
    delta
  };
}
