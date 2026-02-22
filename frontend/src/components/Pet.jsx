import { useState, useEffect } from 'react';
import { getPetStage, getPetStats } from '../game/petSystem';
import { calculateLevel } from '../game/expSystem';

/**
 * Pet component - displays the pet and its stats.
 *
 * Props:
 *  - petData: {
 *      level, totalXP, totalSquats, consecutiveDays, avgAccuracy, lastWorkoutDate
 *    }
 *  - leveledUp: boolean (triggers bounce animation when true)
 */
export default function Pet({ petData, leveledUp }) {
  const [showBounce, setShowBounce] = useState(false);

  // Trigger bounce animation on level up
  useEffect(() => {
    if (leveledUp) {
      setShowBounce(true);
      const timer = setTimeout(() => setShowBounce(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [leveledUp, petData?.level]);

  if (!petData) return null;

  const { level, totalXP, totalSquats, consecutiveDays, avgAccuracy } = petData;

  const stage = getPetStage(level);
  const stats = getPetStats(level, totalSquats, consecutiveDays, avgAccuracy);
  const levelInfo = calculateLevel(totalXP);

  const progressPercent = Math.round(levelInfo.progress * 100);

  return (
    <div className="bg-slate-800 rounded-2xl p-6 border border-slate-700 shadow-lg">
      {/* Pet Emoji + Stage Name */}
      <div className="text-center mb-4">
        <div
          className={`text-8xl transition-transform ${
            showBounce ? 'animate-bounce' : ''
          }`}
          style={
            showBounce
              ? {
                  animation: 'petPulse 0.5s ease-in-out 4',
                }
              : {}
          }
        >
          {stage.emoji}
        </div>
        <p className="text-slate-300 text-lg font-semibold mt-2">
          {stage.stageNameKR}
        </p>
        <p className="text-cyan-400 text-sm">
          Lv.{level}
        </p>
      </div>

      {/* XP Progress Bar */}
      <div className="mb-4">
        <div className="flex justify-between text-xs text-slate-400 mb-1">
          <span>XP</span>
          <span>
            {levelInfo.currentXP} / {levelInfo.requiredXP}
          </span>
        </div>
        <div className="w-full bg-slate-700 rounded-full h-3 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500 ease-out"
            style={{
              width: `${progressPercent}%`,
              background: 'linear-gradient(90deg, #06b6d4, #8b5cf6)',
            }}
          />
        </div>
        <p className="text-xs text-slate-500 text-right mt-1">
          {progressPercent}%
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-2">
        <StatBox label="HP" value={stats.hp} icon="❤️" color="text-red-400" />
        <StatBox
          label="공격력"
          value={stats.attack}
          icon="⚔️"
          color="text-orange-400"
        />
        <StatBox
          label="방어력"
          value={stats.defense}
          icon="🛡️"
          color="text-blue-400"
        />
        <StatBox
          label="속도"
          value={stats.speed}
          icon="⚡"
          color="text-yellow-400"
        />
      </div>

      {/* Cumulative info */}
      <div className="mt-4 pt-3 border-t border-slate-700 flex justify-between text-xs text-slate-500">
        <span>누적 스쿼트: {totalSquats}회</span>
        <span>연속 운동: {consecutiveDays}일</span>
      </div>

      {/* Pulse animation keyframes (injected once) */}
      <style>{`
        @keyframes petPulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.2); }
        }
      `}</style>
    </div>
  );
}

/**
 * Small stat display box.
 */
function StatBox({ label, value, icon, color }) {
  return (
    <div className="bg-slate-900/50 rounded-lg p-2 text-center">
      <p className="text-xs text-slate-500">
        {icon} {label}
      </p>
      <p className={`text-lg font-bold ${color}`}>{value}</p>
    </div>
  );
}
