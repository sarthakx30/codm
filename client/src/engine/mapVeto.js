/**
 * Map Veto & Pick/Ban Strategy Engine
 * Delegates directly to evaluateMapPool so Overview and Maps stay 100% consistent.
 */
import { evaluateMapPool } from './mapEvaluation.js';

export function calculateMapVeto(matches = []) {
  return evaluateMapPool(matches).sort(
    (a, b) => a.priority - b.priority || b.shrunkWinRate - a.shrunkWinRate || b.played - a.played
  );
}
