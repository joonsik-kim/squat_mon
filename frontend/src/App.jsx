import { useState, useCallback, useEffect, useRef } from 'react';
import CameraComponent from './components/Camera';
import SquatCounter from './components/SquatCounter';
import Pet from './components/Pet';
import { loadPetData, updatePetAfterWorkout, getPetStage } from './game/petSystem';
import { calculateLevel } from './game/expSystem';

/**
 * Root application component for the Squat Pet Battle app.
 *
 * Manages shared state between Camera (pose detection), SquatCounter
 * (squat rep counting), and Pet (game / evolution system).
 */
export default function App() {
  // Shared pose landmarks from MediaPipe Pose
  const [landmarks, setLandmarks] = useState(null);

  // Cumulative squat data for the current session
  const [totalSquats, setTotalSquats] = useState(0);
  const [sessionAccuracies, setSessionAccuracies] = useState([]);

  // Camera started / active flag
  const [cameraActive, setCameraActive] = useState(false);

  // ---- Game / Pet State ----
  const [petData, setPetData] = useState(null);
  const [leveledUp, setLeveledUp] = useState(false);
  const [levelUpNotification, setLevelUpNotification] = useState(null);
  const [workoutSummary, setWorkoutSummary] = useState(null);

  // Session XP tracking for summary
  const sessionXPRef = useRef({ baseXP: 0, bonusXP: 0, totalXP: 0 });
  const sessionStartLevelRef = useRef(1);

  // Load pet data on mount
  useEffect(() => {
    const data = loadPetData();
    setPetData(data);
  }, []);

  /**
   * Called by Camera.jsx on every frame where pose landmarks are detected.
   */
  const handleLandmarks = useCallback((newLandmarks) => {
    setLandmarks(newLandmarks);
  }, []);

  /**
   * Called by SquatCounter.jsx when a squat rep is completed.
   * Updates pet data with XP from the new squat.
   *
   * @param {{ count: number, accuracy: number }} data
   */
  const handleSquatComplete = useCallback((data) => {
    setTotalSquats(data.count);
    setSessionAccuracies((prev) => [...prev, data.accuracy]);

    // ---- Game system integration ----
    // Update pet with a single squat's worth of data
    const result = updatePetAfterWorkout(1, data.accuracy);
    setPetData(result);

    // Accumulate session XP
    sessionXPRef.current = {
      baseXP: sessionXPRef.current.baseXP + result.xpGained.baseXP,
      bonusXP: sessionXPRef.current.bonusXP + result.xpGained.bonusXP,
      totalXP: sessionXPRef.current.totalXP + result.xpGained.totalXP,
    };

    // Handle level-up notification
    if (result.leveledUp) {
      setLeveledUp(true);
      const newStage = getPetStage(result.level);
      const prevStage = getPetStage(result.previousLevel);
      const evolved = newStage.emoji !== prevStage.emoji;

      setLevelUpNotification({
        level: result.level,
        emoji: newStage.emoji,
        stageNameKR: newStage.stageNameKR,
        evolved,
      });

      // Auto-hide notification after 3 seconds
      setTimeout(() => {
        setLevelUpNotification(null);
        setLeveledUp(false);
      }, 3000);
    }

    console.log(
      `[SquatComplete] Rep #${data.count} | Accuracy: ${data.accuracy}% | +${result.xpGained.totalXP} XP | Lv.${result.level}`
    );
  }, []);

  /**
   * Handle starting a workout session.
   */
  const handleStartSession = useCallback(() => {
    setCameraActive(true);
    setWorkoutSummary(null);

    // Record the level at session start for summary
    const currentData = loadPetData();
    sessionStartLevelRef.current = currentData.level;
    sessionXPRef.current = { baseXP: 0, bonusXP: 0, totalXP: 0 };
  }, []);

  /**
   * Handle ending a workout session.
   * Shows a workout summary overlay.
   */
  const handleEndSession = useCallback(() => {
    const currentData = loadPetData();
    const levelInfo = calculateLevel(currentData.totalXP);

    // Build workout summary
    if (totalSquats > 0) {
      setWorkoutSummary({
        squats: totalSquats,
        avgAccuracy:
          sessionAccuracies.length > 0
            ? Math.round(
                sessionAccuracies.reduce((a, b) => a + b, 0) /
                  sessionAccuracies.length
              )
            : 0,
        xpGained: sessionXPRef.current,
        startLevel: sessionStartLevelRef.current,
        endLevel: currentData.level,
        petEmoji: getPetStage(currentData.level).emoji,
      });
    }

    setCameraActive(false);
    setLandmarks(null);
    setTotalSquats(0);
    setSessionAccuracies([]);
    setPetData(currentData);
  }, [totalSquats, sessionAccuracies]);

  // Session summary stats
  const avgAccuracy =
    sessionAccuracies.length > 0
      ? Math.round(
          sessionAccuracies.reduce((a, b) => a + b, 0) /
            sessionAccuracies.length
        )
      : 0;

  // Pet stage for start screen (before camera is active)
  const startScreenEmoji = petData ? getPetStage(petData.level).emoji : '🥚';
  const startScreenLevel = petData ? petData.level : 1;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900 px-4 py-6">
      {/* Header */}
      <header className="text-center mb-6">
        <h1 className="text-3xl md:text-4xl font-bold text-white">
          🏋️ 스쿼트 펫 배틀
        </h1>
        <p className="text-slate-400 mt-1">
          스쿼트를 해서 펫을 키우고 배틀하세요!
        </p>
      </header>

      {/* Level-up notification toast */}
      {levelUpNotification && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 animate-bounce">
          <div className="bg-gradient-to-r from-cyan-600 to-purple-600 text-white px-6 py-4 rounded-2xl shadow-2xl text-center">
            <p className="text-3xl mb-1">{levelUpNotification.emoji}</p>
            <p className="text-lg font-bold">
              레벨 업! Lv.{levelUpNotification.level}
            </p>
            {levelUpNotification.evolved && (
              <p className="text-sm text-cyan-200 mt-1">
                펫이 {levelUpNotification.stageNameKR}로 진화했습니다!
              </p>
            )}
          </div>
        </div>
      )}

      {/* Workout Summary Overlay */}
      {workoutSummary && (
        <div className="fixed inset-0 bg-black/70 z-40 flex items-center justify-center p-4">
          <div className="bg-slate-800 rounded-2xl p-6 max-w-sm w-full border border-slate-700 shadow-2xl text-center">
            <p className="text-5xl mb-3">{workoutSummary.petEmoji}</p>
            <h2 className="text-2xl font-bold text-white mb-4">
              운동 완료!
            </h2>

            <div className="space-y-3 mb-6">
              <SummaryRow
                label="스쿼트"
                value={`${workoutSummary.squats}회`}
              />
              <SummaryRow
                label="평균 정확도"
                value={`${workoutSummary.avgAccuracy}%`}
              />
              <SummaryRow
                label="획득 XP"
                value={`+${workoutSummary.xpGained.totalXP}`}
                sub={
                  workoutSummary.xpGained.bonusXP > 0
                    ? `(기본 ${workoutSummary.xpGained.baseXP} + 보너스 ${workoutSummary.xpGained.bonusXP})`
                    : null
                }
              />
              <SummaryRow
                label="레벨"
                value={
                  workoutSummary.startLevel !== workoutSummary.endLevel
                    ? `Lv.${workoutSummary.startLevel} → Lv.${workoutSummary.endLevel}`
                    : `Lv.${workoutSummary.endLevel}`
                }
                highlight={workoutSummary.startLevel !== workoutSummary.endLevel}
              />
            </div>

            <button
              className="px-6 py-3 bg-cyan-600 hover:bg-cyan-500 text-white font-bold rounded-xl transition-colors w-full"
              onClick={() => setWorkoutSummary(null)}
            >
              확인
            </button>
          </div>
        </div>
      )}

      {/* Start screen (shown before camera is activated) */}
      {!cameraActive && !workoutSummary && (
        <div className="max-w-md mx-auto">
          {/* Pet display on start screen */}
          {petData && (
            <div className="mb-6">
              <Pet petData={petData} leveledUp={false} />
            </div>
          )}

          <div className="flex flex-col items-center justify-center py-8">
            <p className="text-slate-300 text-lg mb-6">
              카메라를 켜고 스쿼트를 시작하세요
            </p>
            <button
              className="px-8 py-4 bg-cyan-600 hover:bg-cyan-500 text-white text-xl font-bold rounded-2xl shadow-lg shadow-cyan-600/30 transition-all hover:scale-105 active:scale-95"
              onClick={handleStartSession}
            >
              운동 시작하기 💪
            </button>
          </div>
        </div>
      )}

      {/* Main content (shown when camera is active) */}
      {cameraActive && (
        <div className="max-w-2xl mx-auto">
          {/* Session summary bar */}
          <div className="flex items-center justify-between bg-slate-800/50 rounded-xl px-4 py-2 mb-4 border border-slate-700/50">
            <div className="flex items-center gap-2">
              <span className="text-xl">🏋️</span>
              <span className="text-slate-300 text-sm">
                세션 스쿼트: <strong className="text-white">{totalSquats}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xl">🎯</span>
              <span className="text-slate-300 text-sm">
                평균 정확도:{' '}
                <strong className="text-white">
                  {avgAccuracy > 0 ? `${avgAccuracy}%` : '--'}
                </strong>
              </span>
            </div>

            {/* Pet mini display in session bar */}
            {petData && (
              <div className="flex items-center gap-2" title={getPetStage(petData.level).stageNameKR}>
                <span className={`text-2xl ${leveledUp ? 'animate-bounce' : ''}`}>
                  {getPetStage(petData.level).emoji}
                </span>
                <span className="text-xs text-cyan-400 font-semibold">
                  Lv.{petData.level}
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Camera + squat counter (takes 2 columns on large screens) */}
            <div className="lg:col-span-2">
              {/* Camera feed with pose overlay */}
              <CameraComponent onLandmarks={handleLandmarks} />

              {/* Squat counter and stats */}
              <SquatCounter
                landmarks={landmarks}
                onSquatComplete={handleSquatComplete}
              />
            </div>

            {/* Pet panel (side panel on large screens) */}
            <div className="lg:col-span-1">
              {petData && <Pet petData={petData} leveledUp={leveledUp} />}
            </div>
          </div>

          {/* Stop button */}
          <div className="text-center mt-6">
            <button
              className="px-6 py-3 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-xl transition-colors"
              onClick={handleEndSession}
            >
              운동 종료
            </button>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="text-center text-slate-600 text-xs mt-10">
        Squat Pet Battle &copy; 2026
      </footer>
    </div>
  );
}

/**
 * Summary row component for the workout summary overlay.
 */
function SummaryRow({ label, value, sub, highlight }) {
  return (
    <div className="flex justify-between items-center bg-slate-900/50 rounded-lg px-4 py-2">
      <span className="text-slate-400 text-sm">{label}</span>
      <div className="text-right">
        <span
          className={`font-bold ${
            highlight ? 'text-cyan-400' : 'text-white'
          }`}
        >
          {value}
        </span>
        {sub && <p className="text-xs text-slate-500">{sub}</p>}
      </div>
    </div>
  );
}
