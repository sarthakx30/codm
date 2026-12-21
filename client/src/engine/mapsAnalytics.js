/**
 * Maps Analytics Engine
 * Combines evaluateMapPool() with share-based Starting 5 MPI and lineup synergy.
 */
import { evaluateMapPool, getRecencyWeight } from './mapEvaluation.js';
import { assignStartingFiveRoles } from './roleEngine.js';
import { calculateLineupSynergy } from './synergyAnalytics.js';
import { getTierDifficulty } from './tierAnalytics.js';

function getTimestamp(m = {}) {
  const ts = new Date(m.played_at || m.added_at || 0).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

export function calculateMapsIntel(matches = []) {
  const evaluated = evaluateMapPool(matches);
  if (!evaluated.length) return [];

  const allTimestamps = matches.map(getTimestamp).filter(t => t > 0);
  const maxTs = allTimestamps.length ? Math.max(...allTimestamps) : Date.now();

  return evaluated
    .map(group => {
      const isHP = group.modeId === 'hardpoint';
      const isSnD = group.modeId === 'snd';
      const playerTotals = new Map();

      group.matches.forEach(m => {
        const diff = getTierDifficulty(m.tier);
        const recency = getRecencyWeight(getTimestamp(m), maxTs);
        const weight = diff * recency;

        const squad = m.us || [];
        const tKills = Math.max(squad.reduce((s, p) => s + (p.kills || 0), 0), 1);
        const tDeaths = Math.max(squad.reduce((s, p) => s + (p.deaths || 0), 0), 1);
        const tAssists = Math.max(squad.reduce((s, p) => s + (p.assists || 0), 0), 1);
        const tScore = Math.max(squad.reduce((s, p) => s + (p.score || 0), 0), 1);
        const tTime = Math.max(squad.reduce((s, p) => s + (p.time || 0), 0), 1);
        const tImpact = Math.max(squad.reduce((s, p) => s + (p.impact || 0), 0), 1);

        squad.forEach(p => {
          const name = (p.name || '?').trim();
          const cur = playerTotals.get(name) || {
            name,
            games: 0,
            weightSum: 0,
            kills: 0,
            deaths: 0,
            assists: 0,
            score: 0,
            time: 0,
            impact: 0,
            mvps: 0,
            killShareSum: 0,
            deathShareSum: 0,
            assistShareSum: 0,
            scoreShareSum: 0,
            objShareSum: 0,
            impactShareSum: 0,
            engagementShareSum: 0,
            weightedKdSum: 0
          };

          const k = p.kills || 0;
          const d = p.deaths || 0;
          const a = p.assists || 0;
          const sc = p.score || 0;
          const tm = p.time || 0;
          const imp = p.impact || 0;
          const matchKd = k / Math.max(d, 1);
          const kdMult = k >= d ? diff : (2.0 - diff);

          cur.games += 1;
          cur.weightSum += weight;
          cur.kills += k;
          cur.deaths += d;
          cur.assists += a;
          cur.score += sc;
          cur.time += tm;
          cur.impact += imp;
          if (p.mvp) cur.mvps += 1;

          cur.killShareSum += (k / tKills) * 100 * weight;
          cur.deathShareSum += (d / tDeaths) * 100 * weight;
          cur.assistShareSum += (a / tAssists) * 100 * weight;
          cur.scoreShareSum += (sc / tScore) * 100 * weight;
          cur.objShareSum += (isHP ? (tm / tTime) * 100 : 0) * weight;
          cur.impactShareSum += (imp / tImpact) * 100 * weight;
          cur.engagementShareSum += ((k + d) / (tKills + tDeaths)) * 100 * weight;
          cur.weightedKdSum += matchKd * kdMult * recency;

          playerTotals.set(name, cur);
        });
      });

      const rankedPlayers = Array.from(playerTotals.values())
        .map(p => {
          const w = Math.max(p.weightSum, 0.01);
          const games = p.games;
          const kd = p.kills / Math.max(p.deaths, 1);
          const weightedKd = p.weightedKdSum / Math.max(games, 1);
          const kpm = p.kills / games;
          const apm = p.assists / games;
          const avgScore = Math.round(p.score / games);
          const avgHpTime = Math.round(p.time / games);
          const avgImpact = Math.round(p.impact / games);
          const mvpRate = p.mvps / games;

          const killShare = p.killShareSum / w;
          const deathShare = p.deathShareSum / w;
          const assistShare = p.assistShareSum / w;
          const scoreShare = p.scoreShareSum / w;
          const objShare = p.objShareSum / w;
          const impactShare = p.impactShareSum / w;
          const engagementShare = p.engagementShareSum / w;

          // Mode-normalized MPI built on team-share percentages + MVP rate + sample factor
          let rawMpi = 0;
          if (isHP) {
            rawMpi =
              killShare * 1.1 +
              objShare * 1.2 +
              impactShare * 1.0 +
              scoreShare * 0.5 +
              mvpRate * 15 +
              weightedKd * 10;
          } else if (isSnD) {
            rawMpi =
              impactShare * 1.3 +
              killShare * 1.0 +
              (25 - Math.min(deathShare, 25)) * 0.7 +
              mvpRate * 20 +
              weightedKd * 16;
          } else {
            rawMpi =
              killShare * 1.1 +
              scoreShare * 1.0 +
              impactShare * 1.0 +
              assistShare * 0.5 +
              mvpRate * 15 +
              weightedKd * 12;
          }

          // Soft shrinkage so 1-game outliers don't jump regulars with proven reps
          const sampleFactor = games / (games + 0.75);
          const selectionScore = rawMpi * (0.65 + 0.35 * sampleFactor);

          return {
            name: p.name,
            games,
            kd,
            weightedKd: Math.round(weightedKd * 100) / 100,
            kpm,
            apm,
            avgScore,
            avgHpTime,
            mvp: p.mvps,
            mvpRate,
            impact: avgImpact,
            killShare,
            deathShare,
            assistShare,
            scoreShare,
            objShare,
            impactShare,
            engagementShare,
            selectionScore: Math.round(selectionScore * 10) / 10
          };
        })
        .sort((a, b) => b.selectionScore - a.selectionScore);

      const top5 = rankedPlayers.slice(0, 5);
      const roleMap = assignStartingFiveRoles(top5, group.modeId);

      const optimalSquad = top5.map(p => {
        const role = roleMap.get(p.name) || 'Flex';
        let reason = '';
        if (role === 'Slayer') {
          reason = `${Math.round(p.killShare)}% kill share · ${p.weightedKd.toFixed(2)} wt K/D`;
        } else if (role === 'OBJ') {
          reason = isHP
            ? `${Math.round(p.objShare)}% team hill share (${p.avgHpTime}s avg)`
            : `${Math.round(p.scoreShare)}% team score (objective pressure)`;
        } else if (role === 'Support') {
          reason = `${Math.round(p.assistShare)}% team assist share`;
        } else {
          reason = `Balanced rotation (${Math.round(p.impactShare)}% impact share)`;
        }

        return {
          ...p,
          role,
          reason,
          time: p.avgHpTime
        };
      });

      const topTrio = calculateLineupSynergy(group.matches, 3, 2)[0] || null;

      return {
        ...group,
        optimalSquad,
        allPlayers: rankedPlayers,
        topTrio
      };
    })
    .sort((a, b) => {
      if (a.mode !== b.mode) return a.mode.localeCompare(b.mode);
      return a.priority - b.priority || b.totalGames - a.totalGames;
    });
}
