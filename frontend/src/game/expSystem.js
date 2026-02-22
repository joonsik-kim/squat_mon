/**
 * Experience Point System
 *
 * Handles all XP calculation logic for the Squat Pet Battle app.
 *
 * Rules:
 *  - 1 squat = 10 XP (base)
 *  - If accuracy >= 90%, add +5 XP bonus per squat
 *  - Level up requires: level * 100 XP
 *  - Level 1 needs 100 XP, Level 2 needs 200 more (300 total), etc.
 */

/**
 * Calculate XP earned from a set of squats.
 *
 * @param {number} squatCount - Number of squats performed
 * @param {number} accuracy  - Average accuracy percentage (0-100)
 * @returns {{ baseXP: number, bonusXP: number, totalXP: number }}
 */
export function calculateXP(squatCount, accuracy) {
  const baseXP = squatCount * 10;
  const bonusXP = accuracy >= 90 ? squatCount * 5 : 0;
  const totalXP = baseXP + bonusXP;

  return { baseXP, bonusXP, totalXP };
}

/**
 * Get the XP required to advance from the given level to the next level.
 *
 * @param {number} level - Current level (1-based)
 * @returns {number} XP required for this level-up
 */
export function getRequiredXP(level) {
  return level * 100;
}

/**
 * Given a total accumulated XP value, determine the current level and progress.
 *
 * The XP thresholds form a triangular series:
 *   Level 1 -> 2 requires 100 XP  (cumulative: 100)
 *   Level 2 -> 3 requires 200 XP  (cumulative: 300)
 *   Level 3 -> 4 requires 300 XP  (cumulative: 600)
 *   ...
 *
 * @param {number} totalXP - Total accumulated XP
 * @returns {{ level: number, currentXP: number, requiredXP: number, progress: number }}
 *   - level:      current level (minimum 1)
 *   - currentXP:  XP accumulated toward the next level
 *   - requiredXP: XP needed to reach the next level
 *   - progress:   fraction (0-1) of progress toward next level
 */
export function calculateLevel(totalXP) {
  let level = 1;
  let xpRemaining = totalXP;

  while (xpRemaining >= getRequiredXP(level)) {
    xpRemaining -= getRequiredXP(level);
    level++;
  }

  const requiredXP = getRequiredXP(level);
  const progress = requiredXP > 0 ? xpRemaining / requiredXP : 0;

  return {
    level,
    currentXP: xpRemaining,
    requiredXP,
    progress,
  };
}
