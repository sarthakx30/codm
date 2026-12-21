/**
 * Role Classification & Mode Specialist Engine
 * Core Roles (4): OBJ, Slayer, Support, Flex (or Unproven when <3 maps).
 * Mode Specialist Tag (separate): HP Specialist, S&D Specialist, Control Specialist.
 */
import { getModeId } from '../config/matchOptions.js';

export function getConfidence(games = 0) {
  if (games >= 6) return { level: 'HIGH', label: 'High', dots: 3 };
  if (games >= 3) return { level: 'MED', label: 'Med', dots: 2 };
  return { level: 'LOW', label: 'Low', dots: 1 };
}

/**
 * Classify a player into one of 4 clear roles: OBJ, Slayer, Support, Flex.
 */
export function classifyModeRole(stats) {
  const games = stats?.games || 0;
  const confidence = getConfidence(games);

  if (games < 3) {
    return {
      role: 'Unproven',
      shortRole: 'New',
      reason: `${games} ${games === 1 ? 'map' : 'maps'} logged (need 3+)`,
      confidence
    };
  }

  const killShare = stats.killShare || 0;
  const assistShare = stats.assistShare || 0;
  const objShare = stats.objShare || 0;
  const kd = stats.kd || 0;
  const teamKd = stats.teamKd || 1;
  const hpGames = stats.hpGames || 0;

  if (objShare >= 26 && (hpGames >= 2 || games >= 3)) {
    return {
      role: 'OBJ',
      shortRole: 'OBJ',
      reason: `${Math.round(objShare)}% team hill share`,
      confidence
    };
  }

  if (killShare >= 22.5 && kd >= Math.max(teamKd * 0.98, 1.0)) {
    return {
      role: 'Slayer',
      shortRole: 'Slayer',
      reason: `${Math.round(killShare)}% team kills · ${kd.toFixed(2)} K/D`,
      confidence
    };
  }

  if (assistShare >= 22.5) {
    return {
      role: 'Support',
      shortRole: 'Support',
      reason: `${Math.round(assistShare)}% team assists`,
      confidence
    };
  }

  return {
    role: 'Flex',
    shortRole: 'Flex',
    reason: `Balanced output across ${games} maps`,
    confidence
  };
}

/**
 * Detect a separate mode-specific specialist tag if the player excels in one mode (3+ maps).
 */
export function detectModeSpecialist(modeStatsMap = {}) {
  const candidates = [];

  const hp = modeStatsMap.hardpoint;
  if (hp && hp.games >= 3 && (hp.objShare >= 27 || hp.kd >= 1.32)) {
    const score = Math.max(hp.objShare / 27, hp.kd / 1.32);
    candidates.push({
      tag: 'HP Specialist',
      modeId: 'hardpoint',
      reason: hp.objShare >= 27
        ? `${Math.round(hp.objShare)}% hill share across ${hp.games} HP maps`
        : `${hp.kd.toFixed(2)} K/D across ${hp.games} HP maps`,
      score
    });
  }

  const snd = modeStatsMap.snd;
  if (snd && snd.games >= 3 && (snd.kd >= 1.25 || (snd.mvpRate || 0) >= 30)) {
    const score = Math.max(snd.kd / 1.25, (snd.mvpRate || 0) / 30);
    candidates.push({
      tag: 'S&D Specialist',
      modeId: 'snd',
      reason: `${snd.kd.toFixed(2)} K/D · ${snd.mvpRate || 0}% MVP across ${snd.games} S&D maps`,
      score
    });
  }

  const ctl = modeStatsMap.control;
  if (ctl && ctl.games >= 3 && (ctl.kd >= 1.22 || ctl.scoreShare >= 23)) {
    const score = Math.max(ctl.kd / 1.22, ctl.scoreShare / 23);
    candidates.push({
      tag: 'Control Specialist',
      modeId: 'control',
      reason: `${ctl.kd.toFixed(2)} K/D · ${Math.round(ctl.scoreShare)}% score across ${ctl.games} Control maps`,
      score
    });
  }

  if (!candidates.length) return null;
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0];
}

/**
 * Determine primary core role + optional separate mode specialist tag.
 */
export function resolvePlayerRoles(overallStats, modeStatsMap = {}) {
  const primary = classifyModeRole(overallStats);
  const specialist = detectModeSpecialist(modeStatsMap);

  return {
    primary,
    specialist
  };
}

/**
 * Assign balanced roles (OBJ, Slayer, Support, Flex) to the Starting 5 on a map.
 */
export function assignStartingFiveRoles(candidates = [], modeId = 'hardpoint') {
  const isHP = modeId === 'hardpoint';
  const assigned = new Map();

  const pickBest = (role, scoreFn) => {
    let best = null;
    let bestVal = -Infinity;
    candidates.forEach(p => {
      if (assigned.has(p.name)) return;
      const val = scoreFn(p);
      if (val > bestVal) {
        bestVal = val;
        best = p;
      }
    });
    if (best) assigned.set(best.name, role);
  };

  pickBest('Slayer', p => (p.killShare || 0) * 0.6 + (p.weightedKd || 0) * 18);
  pickBest('OBJ', p => (isHP ? (p.objShare || 0) : (p.scoreShare || 0)));
  pickBest('Support', p => p.assistShare || 0);
  candidates.forEach(p => {
    if (!assigned.has(p.name)) assigned.set(p.name, 'Flex');
  });

  return assigned;
}

export function getModeLabelShort(modeId = '') {
  if (modeId === 'hardpoint') return 'HP';
  if (modeId === 'snd') return 'S&D';
  if (modeId === 'control') return 'CTL';
  return 'ALL';
}

export function resolveModeIdFromMatch(m = {}) {
  return getModeId(m.mode);
}
