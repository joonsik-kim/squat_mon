import { useEffect, useRef, useState, useCallback } from 'react';
import { Pose, POSE_CONNECTIONS } from '@mediapipe/pose';
import { Camera } from '@mediapipe/camera_utils';
import { drawConnectors, drawLandmarks } from '@mediapipe/drawing_utils';

/**
 * Camera component that accesses the webcam and runs MediaPipe Pose
 * to detect body landmarks in real time.
 *
 * Props:
 *  - onLandmarks(landmarks): called with the normalized pose landmarks array
 *    each time a new frame is processed.
 */
export default function CameraComponent({ onLandmarks }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const cameraRef = useRef(null);
  const poseRef = useRef(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Stable callback ref so we don't recreate Pose on every render
  const onLandmarksRef = useRef(onLandmarks);
  useEffect(() => {
    onLandmarksRef.current = onLandmarks;
  }, [onLandmarks]);

  useEffect(() => {
    let cancelled = false;

    async function initPose() {
      try {
        const videoEl = videoRef.current;
        const canvasEl = canvasRef.current;
        if (!videoEl || !canvasEl) return;

        const ctx = canvasEl.getContext('2d');

        // ---------- MediaPipe Pose setup ----------
        const pose = new Pose({
          locateFile: (file) => {
            return `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`;
          },
        });

        pose.setOptions({
          modelComplexity: 1,
          smoothLandmarks: true,
          enableSegmentation: false,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        pose.onResults((results) => {
          if (cancelled) return;

          // Draw video frame
          canvasEl.width = videoEl.videoWidth;
          canvasEl.height = videoEl.videoHeight;
          ctx.save();
          ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
          ctx.drawImage(results.image, 0, 0, canvasEl.width, canvasEl.height);

          // Draw pose skeleton
          if (results.poseLandmarks) {
            // Draw connectors (skeleton lines)
            drawConnectors(ctx, results.poseLandmarks, POSE_CONNECTIONS, {
              color: '#00FF00',
              lineWidth: 3,
            });

            // Draw landmark dots
            drawLandmarks(ctx, results.poseLandmarks, {
              color: '#FF0000',
              lineWidth: 1,
              radius: 4,
            });

            // Highlight the key squat landmarks (hips, knees, ankles)
            const squatIndices = [23, 24, 25, 26, 27, 28];
            const squatLandmarks = squatIndices.map(
              (i) => results.poseLandmarks[i]
            );
            drawLandmarks(ctx, squatLandmarks, {
              color: '#00BFFF',
              lineWidth: 2,
              radius: 7,
            });

            // Send landmarks to parent
            if (onLandmarksRef.current) {
              onLandmarksRef.current(results.poseLandmarks);
            }
          }

          ctx.restore();
        });

        poseRef.current = pose;

        // ---------- Camera setup ----------
        const camera = new Camera(videoEl, {
          onFrame: async () => {
            await pose.send({ image: videoEl });
          },
          width: 640,
          height: 480,
        });

        cameraRef.current = camera;
        await camera.start();

        if (!cancelled) {
          setIsLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Camera / MediaPipe init error:', err);
          setError(err.message || 'Failed to initialize camera');
          setIsLoading(false);
        }
      }
    }

    initPose();

    return () => {
      cancelled = true;
      if (cameraRef.current) {
        cameraRef.current.stop();
      }
      if (poseRef.current) {
        poseRef.current.close();
      }
    };
  }, []);

  return (
    <div className="relative w-full max-w-[640px] mx-auto">
      {/* Hidden video element used as source for MediaPipe */}
      <video
        ref={videoRef}
        className="hidden"
        playsInline
        autoPlay
        muted
      />

      {/* Canvas overlay showing video + pose landmarks */}
      <canvas
        ref={canvasRef}
        className="w-full rounded-xl border-2 border-slate-600 shadow-lg"
        width={640}
        height={480}
      />

      {/* Loading overlay */}
      {isLoading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/80 rounded-xl">
          <div className="text-4xl animate-bounce mb-4">📷</div>
          <p className="text-slate-300 text-lg">카메라 로딩 중...</p>
          <p className="text-slate-500 text-sm mt-1">
            카메라 접근 권한을 허용해 주세요
          </p>
        </div>
      )}

      {/* Error overlay */}
      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-red-900/80 rounded-xl">
          <div className="text-4xl mb-4">⚠️</div>
          <p className="text-red-200 text-lg font-bold">카메라 오류</p>
          <p className="text-red-300 text-sm mt-1 px-4 text-center">{error}</p>
          <button
            className="mt-4 px-4 py-2 bg-red-700 hover:bg-red-600 text-white rounded-lg transition-colors"
            onClick={() => window.location.reload()}
          >
            다시 시도
          </button>
        </div>
      )}
    </div>
  );
}
