import { useEffect, useRef, useState, useCallback } from 'react';

/**
 * Utility: Calculate the angle (in degrees) at point B given three points A, B, C.
 * Uses atan2 for a robust angle calculation.
 *
 * @param {object} a - point { x, y }
 * @param {object} b - point { x, y } (the vertex)
 * @param {object} c - point { x, y }
 * @returns {number} angle in degrees (0-180)
 */
function calculateAngle(a, b, c) {
  const radians =
    Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
  let angle = Math.abs((radians * 180) / Math.PI);
  if (angle > 180) {
    angle = 360 - angle;
  }
  return angle;
}

/**
 * Squat phase constants:
 *  STANDING  - knees are extended (angle >= 165)
 *  GOING_DOWN - transitioning from standing toward a squat
 *  SQUATTING - knees are fully bent (angle <= 90)
 *  COMING_UP - transitioning from squat toward standing
 */
const Phase = {
  STANDING: 'STANDING',
  GOING_DOWN: 'GOING_DOWN',
  SQUATTING: 'SQUATTING',
  COMING_UP: 'COMING_UP',
};

// Thresholds (degrees)
const STANDING_ANGLE = 165;
const SQUAT_ANGLE = 90;

/**
 * SquatCounter component
 *
 * Props:
 *  - landmarks: array of 33 pose landmarks from MediaPipe Pose (or null)
 *  - onSquatComplete({ count, accuracy }): callback fired every time a squat rep is completed
 */
export default function SquatCounter({ landmarks, onSquatComplete }) {
  const [count, setCount] = useState(0);
  const [leftKneeAngle, setLeftKneeAngle] = useState(null);
  const [rightKneeAngle, setRightKneeAngle] = useState(null);
  const [phase, setPhase] = useState(Phase.STANDING);
  const [lastAccuracy, setLastAccuracy] = useState(null);
  const [accuracyHistory, setAccuracyHistory] = useState([]);
  const [feedback, setFeedback] = useState('서서 준비하세요');

  // Refs for mutable state that should not cause re-renders
  const phaseRef = useRef(Phase.STANDING);
  const minAngleInRep = useRef(180);
  const countRef = useRef(0);

  const onSquatCompleteRef = useRef(onSquatComplete);
  useEffect(() => {
    onSquatCompleteRef.current = onSquatComplete;
  }, [onSquatComplete]);

  useEffect(() => {
    if (!landmarks || landmarks.length < 33) return;

    // Extract the relevant landmarks
    const leftHip = landmarks[23];
    const leftKnee = landmarks[25];
    const leftAnkle = landmarks[27];
    const rightHip = landmarks[24];
    const rightKnee = landmarks[26];
    const rightAnkle = landmarks[28];

    // Check visibility – only process if all key landmarks are reasonably visible
    const minVisibility = 0.5;
    const allVisible = [leftHip, leftKnee, leftAnkle, rightHip, rightKnee, rightAnkle]
      .every((lm) => (lm.visibility ?? 0) >= minVisibility);

    if (!allVisible) {
      setFeedback('전신이 보이게 서주세요');
      return;
    }

    // Calculate knee angles
    const lAngle = calculateAngle(leftHip, leftKnee, leftAnkle);
    const rAngle = calculateAngle(rightHip, rightKnee, rightAnkle);

    setLeftKneeAngle(Math.round(lAngle));
    setRightKneeAngle(Math.round(rAngle));

    // Use the average of both knees for detection
    const avgAngle = (lAngle + rAngle) / 2;

    // Track the minimum angle during the rep (for accuracy calculation)
    if (avgAngle < minAngleInRep.current) {
      minAngleInRep.current = avgAngle;
    }

    // ---------- State machine for squat detection ----------
    const currentPhase = phaseRef.current;

    if (currentPhase === Phase.STANDING && avgAngle < STANDING_ANGLE) {
      // Started going down
      phaseRef.current = Phase.GOING_DOWN;
      minAngleInRep.current = avgAngle;
      setPhase(Phase.GOING_DOWN);
      setFeedback('더 내려가세요! ⬇️');
    } else if (currentPhase === Phase.GOING_DOWN && avgAngle <= SQUAT_ANGLE) {
      // Reached squat position
      phaseRef.current = Phase.SQUATTING;
      setPhase(Phase.SQUATTING);
      setFeedback('좋아요! 이제 일어나세요! ⬆️');
    } else if (currentPhase === Phase.GOING_DOWN && avgAngle >= STANDING_ANGLE) {
      // Went back up without completing – reset
      phaseRef.current = Phase.STANDING;
      setPhase(Phase.STANDING);
      setFeedback('서서 준비하세요');
    } else if (
      (currentPhase === Phase.SQUATTING || currentPhase === Phase.COMING_UP) &&
      avgAngle > SQUAT_ANGLE
    ) {
      // Coming back up
      phaseRef.current = Phase.COMING_UP;
      setPhase(Phase.COMING_UP);
      setFeedback('거의 다 됐어요! ⬆️');
    }

    if (currentPhase === Phase.COMING_UP && avgAngle >= STANDING_ANGLE) {
      // Completed one rep!
      phaseRef.current = Phase.STANDING;
      setPhase(Phase.STANDING);

      const newCount = countRef.current + 1;
      countRef.current = newCount;
      setCount(newCount);

      // Calculate accuracy: how close the minimum angle got to 90 degrees.
      // Perfect = 90 degrees. Accuracy decreases the further from 90.
      const minA = minAngleInRep.current;
      // If they went below 90, that's still good (slightly deeper). Cap accuracy at 100%.
      const deviation = Math.abs(minA - 90);
      const accuracy = Math.max(0, Math.min(100, 100 - deviation));
      setLastAccuracy(Math.round(accuracy));
      setAccuracyHistory((prev) => [...prev, accuracy]);

      setFeedback(
        accuracy >= 90
          ? '완벽한 스쿼트! 🎯'
          : accuracy >= 70
          ? '좋은 자세! 👍'
          : '더 깊이 앉아보세요 💪'
      );

      // Reset min-angle tracker for the next rep
      minAngleInRep.current = 180;

      // Notify parent
      if (onSquatCompleteRef.current) {
        onSquatCompleteRef.current({
          count: newCount,
          accuracy: Math.round(accuracy),
        });
      }
    }
  }, [landmarks]);

  // Average accuracy across all reps
  const avgAccuracy =
    accuracyHistory.length > 0
      ? Math.round(
          accuracyHistory.reduce((a, b) => a + b, 0) / accuracyHistory.length
        )
      : 0;

  // Phase label in Korean
  const phaseLabel = {
    [Phase.STANDING]: '서있음',
    [Phase.GOING_DOWN]: '내려가는 중',
    [Phase.SQUATTING]: '스쿼트 완료',
    [Phase.COMING_UP]: '올라가는 중',
  };

  return (
    <div className="w-full max-w-[640px] mx-auto mt-4">
      {/* Main count display */}
      <div className="bg-slate-800 rounded-2xl p-6 text-center shadow-lg border border-slate-700">
        <p className="text-slate-400 text-sm uppercase tracking-wider mb-1">
          스쿼트 횟수
        </p>
        <p className="text-7xl font-extrabold text-white tabular-nums">
          {count}
        </p>
        <p className="text-2xl mt-2">{feedback}</p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-3 mt-4">
        {/* Phase */}
        <div className="bg-slate-800/70 rounded-xl p-4 border border-slate-700">
          <p className="text-slate-400 text-xs uppercase tracking-wider">상태</p>
          <p className="text-lg font-semibold text-cyan-400 mt-1">
            {phaseLabel[phase]}
          </p>
        </div>

        {/* Last accuracy */}
        <div className="bg-slate-800/70 rounded-xl p-4 border border-slate-700">
          <p className="text-slate-400 text-xs uppercase tracking-wider">
            마지막 정확도
          </p>
          <p
            className={`text-lg font-semibold mt-1 ${
              lastAccuracy !== null
                ? lastAccuracy >= 90
                  ? 'text-green-400'
                  : lastAccuracy >= 70
                  ? 'text-yellow-400'
                  : 'text-red-400'
                : 'text-slate-500'
            }`}
          >
            {lastAccuracy !== null ? `${lastAccuracy}%` : '--'}
          </p>
        </div>

        {/* Average accuracy */}
        <div className="bg-slate-800/70 rounded-xl p-4 border border-slate-700">
          <p className="text-slate-400 text-xs uppercase tracking-wider">
            평균 정확도
          </p>
          <p className="text-lg font-semibold text-blue-400 mt-1">
            {avgAccuracy > 0 ? `${avgAccuracy}%` : '--'}
          </p>
        </div>

        {/* Knee angles (debug) */}
        <div className="bg-slate-800/70 rounded-xl p-4 border border-slate-700">
          <p className="text-slate-400 text-xs uppercase tracking-wider">
            무릎 각도 (좌/우)
          </p>
          <p className="text-lg font-semibold text-orange-400 mt-1 tabular-nums">
            {leftKneeAngle !== null ? `${leftKneeAngle}°` : '--'}
            {' / '}
            {rightKneeAngle !== null ? `${rightKneeAngle}°` : '--'}
          </p>
        </div>
      </div>
    </div>
  );
}
