/**
 * CODM Streamer Mode ID Detection Helpers
 * Detects anonymous/scrambled player names like "[a93ee6CF", "[4F9c2a1B]", or "7b2E91dA".
 */

/**
 * Return true when a player name looks like a CODM Streamer Mode identifier.
 */
export function isStreamerModeName(rawName = '') {
  const s = String(rawName || '').trim();
  if (!s || s === '?') return false;

  // Rule 1: Bracketed anonymous code (closing bracket often clipped by UI or OCR)
  // Example: [a93ee6CF, [4F9c2a1B], [7b2E91dA
  if (/^\[\s*[A-Za-z0-9]{6,14}\]?$/.test(s)) {
    const inner = s.replace(/[[\]\s]/g, '');
    const hasDigit = /\d/.test(inner);
    const hasLetter = /[A-Za-z]/.test(inner);
    if (hasDigit && hasLetter) return true;
  }

  // Rule 2: Pure hexadecimal ID (typical 7-12 char CODM streamer tag without bracket)
  // Example: a93ee6CF, 7b2E91dA
  if (/^[0-9A-Fa-f]{7,12}$/.test(s)) {
    const digitCount = (s.match(/\d/g) || []).length;
    const letterCount = (s.match(/[A-Fa-f]/g) || []).length;
    if (digitCount >= 2 && letterCount >= 2) return true;
  }

  // Rule 3: OCR-corrupted random alphanumeric code (no spaces, mixed case, 3+ digits)
  // Example: a93ee6GF (when OCR turned C into G and dropped leading "[")
  if (/^[A-Za-z0-9]{8,12}$/.test(s)) {
    const digitCount = (s.match(/\d/g) || []).length;
    const hasUpper = /[A-Z]/.test(s);
    const hasLower = /[a-z]/.test(s);
    if (digitCount >= 3 && hasUpper && hasLower) return true;
  }

  return false;
}

/**
 * Extract all unique streamer-mode player entries from a team roster.
 */
export function findStreamerPlayers(players = []) {
  const seen = new Set();
  const found = [];

  (players || []).forEach((p, index) => {
    const name = String(p?.name || '').trim();
    if (!name || seen.has(name.toLowerCase())) return;
    if (isStreamerModeName(name)) {
      seen.add(name.toLowerCase());
      found.push({
        name,
        index,
        kills: p.kills || 0,
        deaths: p.deaths || 0,
        assists: p.assists || 0,
        score: p.score || 0,
        impact: p.impact || 0,
        mvp: !!p.mvp
      });
    }
  });

  return found;
}

/**
 * Replace a streamer-mode name with a canonical player name inside a match object.
 */
export function replacePlayerNameInMatch(match, oldName, newName) {
  if (!match || !oldName || !newName) return match;
  const target = oldName.trim().toLowerCase();
  const cleanNew = newName.trim();

  const mapRoster = (list = []) =>
    list.map(p =>
      String(p?.name || '').trim().toLowerCase() === target
        ? { ...p, name: cleanNew, raw_name: p.raw_name || p.name }
        : p
    );

  return {
    ...match,
    us: mapRoster(match.us),
    them: match.them
  };
}

/**
 * Build a sorted list of existing non-streamer squad player names from match history.
 */
export function getKnownSquadPlayers(matches = []) {
  const counts = new Map();
  (matches || []).forEach(m => {
    (m.us || []).forEach(p => {
      const name = String(p?.name || '').trim();
      if (!name || name === '?' || isStreamerModeName(name)) return;
      counts.set(name, (counts.get(name) || 0) + 1);
    });
  });

  return Array.from(counts.entries())
    .map(([name, games]) => ({ name, games }))
    .sort((a, b) => b.games - a.games || a.name.localeCompare(b.name));
}
