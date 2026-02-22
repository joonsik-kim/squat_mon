/**
 * Pet System
 *
 * Manages pet evolution, stats, persistence (localStorage), and
 * post-workout updates for the Squat Pet Battle app.
 */

import { calculateXP, calculateLevel } from './expSystem.js';

// --------------- Constants ---------------

const STORAGE_KEY = 'squat-pet-data';

const PET_STAGES = [
  { maxLevel: 5, emoji: '🥚', stageName: 'Egg', stageNameKR: '알' },
  { maxLevel: 15, emoji: '🐣', stageName: 'Baby', stageNameKR: '아기' },
  { maxLevel: 30, emoji: '🐥', stageName: 'Growing', stageNameKR: '성장기' },
  { maxLevel: 50, emoji: '🐔', stageName: 'Mature', stageNameKR: '성숙기' },
  { maxLevel: Infinity, emoji: '🦅', stageName: 'Final Form', stageNameKR: '완전체' },
];

const DEFAULT_PET_DATA = {
  level: 1,
  totalXP: 0,
  totalSquats: 0,
  consecutiveDays: 0,
  avgAccuracy: 0,
  lastWorkoutDate: null,
};

// --------------- Pet Stage ---------------

/**
 * Determine the pet's evolution stage based on level.
 *
 * @param {number} level
 * @returns {{ emoji: string, stageName: string, stageNameKR: string }}
 */
export function getPetStage(level) {
  for (const stage of PET_STAGES) {
    if (level <= stage.maxLevel) {
      return {
        emoji: stage.emoji,
        stageName: stage.stageName,
        stageNameKR: stage.stageNameKR,
      };
    }
  }
  // Fallback (should never happen since last stage has maxLevel = Infinity)
  const last = PET_STAGES[PET_STAGES.length - 1];
  return {
    emoji: last.emoji,
    stageName: last.stageName,
    stageNameKR: last.stageNameKR,
  };
}

// --------------- Pet Stats ---------------

/**
 * Calculate the pet's battle stats.
 *
 * @param {number} level
 * @param {number} totalSquats      - Lifetime squat count
 * @param {number} consecutiveDays  - Consecutive workout days
 * @param {number} avgAccuracy      - Average squat accuracy (0-100)
 * @returns {{ hp: number, attack: number, defense: number, speed: number }}
 */
export function getPetStats(level, totalSquats, consecutiveDays, avgAccuracy) {
  return {
    hp: level * 50,
    attack: Math.floor(totalSquats / 10),
    defense: consecutiveDays * 5,
    speed: Math.round(avgAccuracy),
  };
}

// --------------- Persistence ---------------

/**
 * Save pet data to localStorage.
 *
 * @param {object} data - Pet data object
 */
export function savePetData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.error('[petSystem] Failed to save pet data:', err);
  }
}

/**
 * Load pet data from localStorage.
 * Returns default data if nothing is stored or data is corrupted.
 *
 * @returns {object} Pet data object
 */
export function loadPetData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PET_DATA };
    const parsed = JSON.parse(raw);
    // Merge with defaults to ensure all keys exist (forward-compatible)
    return { ...DEFAULT_PET_DATA, ...parsed };
  } catch (err) {
    console.error('[petSystem] Failed to load pet data, returning defaults:', err);
    return { ...DEFAULT_PET_DATA };
  }
}

// --------------- Post-Workout Update ---------------

/**
 * Check whether two date strings (YYYY-MM-DD) represent consecutive days.
 *
 * @param {string|null} dateStr - The previous workout date
 * @returns {boolean}
 */
function isYesterday(dateStr) {
  if (!dateStr) return false;

  const previous = new Date(dateStr);
  const today = new Date();

  // Normalize both to midnight local time
  previous.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);

  const diffMs = today.getTime() - previous.getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);

  return diffDays === 1;
}

/**
 * Check if a date string represents today.
 *
 * @param {string|null} dateStr
 * @returns {boolean}
 */
function isToday(dateStr) {
  if (!dateStr) return false;

  const d = new Date(dateStr);
  const today = new Date();

  return (
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate()
  );
}

/**
 * Get today's date as a YYYY-MM-DD string.
 *
 * @returns {string}
 */
function getTodayStr() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Update pet data after completing a workout session.
 *
 * @param {number} squatCount   - Number of squats in this session
 * @param {number} avgAccuracy  - Average accuracy for this session (0-100)
 * @returns {object} Updated pet data with an extra `leveledUp` boolean and
 *                   `xpGained` object ({ baseXP, bonusXP, totalXP }),
 *                   `previousLevel` number
 */
export function updatePetAfterWorkout(squatCount, avgAccuracy) {
  const data = loadPetData();

  // ---- XP Calculation ----
  const xpGained = calculateXP(squatCount, avgAccuracy);
  const previousLevel = data.level;

  data.totalXP += xpGained.totalXP;
  data.totalSquats += squatCount;

  // ---- Level Recalculation ----
  const levelInfo = calculateLevel(data.totalXP);
  data.level = levelInfo.level;

  // ---- Consecutive Days ----
  if (!isToday(data.lastWorkoutDate)) {
    // Only update streak if this is a new workout day
    if (isYesterday(data.lastWorkoutDate)) {
      data.consecutiveDays += 1;
    } else if (!data.lastWorkoutDate) {
      // First ever workout
      data.consecutiveDays = 1;
    } else {
      // Streak broken - reset to 1 (today counts)
      data.consecutiveDays = 1;
    }
    data.lastWorkoutDate = getTodayStr();
  }
  // If already worked out today, don't change streak or lastWorkoutDate

  // ---- Running Average Accuracy ----
  // Weighted average: combine previous average with session average
  if (data.totalSquats > 0) {
    const previousSquats = data.totalSquats - squatCount;
    if (previousSquats > 0) {
      data.avgAccuracy = Math.round(
        (data.avgAccuracy * previousSquats + avgAccuracy * squatCount) /
          data.totalSquats
      );
    } else {
      data.avgAccuracy = Math.round(avgAccuracy);
    }
  }

  // ---- Persist ----
  savePetData(data);

  return {
    ...data,
    leveledUp: data.level > previousLevel,
    previousLevel,
    xpGained,
    levelInfo,
  };
}
