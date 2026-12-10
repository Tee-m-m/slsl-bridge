import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Hand, Loader2, RefreshCw, VideoOff } from 'lucide-react';
import {
  drawLandmarksOverlay,
  extractNormalizedFeatureVector,
  loadVisionModels,
  resampleSequence,
  type VisionModels,
} from '../recognition/landmarks';

interface WebcamSignCaptureProps {
  onSequenceCaptured: (frames: number[][]) => void;
  disabled?: boolean;
  autoTriggerDefault?: boolean;
  holdLabel: string;
  startLabel: string;
  stopLabel: string;
}

type CameraStatus = 'loading_models' | 'requesting_camera' | 'ready' | 'permission_denied' | 'error';

export function WebcamSignCapture({
  onSequenceCaptured,
  disabled = false,
  autoTriggerDefault = true,
  holdLabel,
  startLabel,
  stopLabel,
}: WebcamSignCaptureProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const modelsRef = useRef<VisionModels | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastVideoTimeRef = useRef<number>(-1);

  const [status, setStatus] = useState<CameraStatus>('loading_models');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [autoMode, setAutoMode] = useState<boolean>(autoTriggerDefault);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [handsDetected, setHandsDetected] = useState<boolean>(false);

  const isRecordingRef = useRef<boolean>(false);
  const autoModeRef = useRef<boolean>(autoTriggerDefault);
  const disabledRef = useRef<boolean>(disabled);
  const bufferRef = useRef<number[][]>([]);
  const restFramesRef = useRef<number>(0);
  const raisedFramesRef = useRef<number>(0);
  const onCapturedRef = useRef(onSequenceCaptured);

  useEffect(() => {
    autoModeRef.current = autoMode;
  }, [autoMode]);

  useEffect(() => {
    disabledRef.current = disabled;
  }, [disabled]);

  useEffect(() => {
    onCapturedRef.current = onSequenceCaptured;
  }, [onSequenceCaptured]);

  const finalizeRecording = useCallback(() => {
    isRecordingRef.current = false;
    setIsRecording(false);
    const raw = bufferRef.current;
    bufferRef.current = [];
    restFramesRef.current = 0;
    raisedFramesRef.current = 0;

    if (raw.length >= 6) {
      const normalized = resampleSequence(raw, 30);
      onCapturedRef.current(normalized);
    }
  }, []);

  const beginRecording = useCallback(() => {
    if (disabledRef.current || isRecordingRef.current) return;
    bufferRef.current = [];
    restFramesRef.current = 0;
    isRecordingRef.current = true;
    setIsRecording(true);
  }, []);

  const startPipeline = useCallback(async () => {
    setErrorMessage(null);
    setStatus('loading_models');

    try {
      const models = await loadVisionModels();
      modelsRef.current = models;
    } catch (err) {
      setStatus('error');
      setErrorMessage(
        err instanceof Error
          ? `Could not prepare camera sign tracking (${err.message}). Check internet connection.`
          : 'Could not prepare camera sign tracking.'
      );
      return;
    }

    setStatus('requesting_camera');
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('error');
      setErrorMessage('Camera API is unavailable in this browser or context.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setStatus('ready');
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setStatus('permission_denied');
        setErrorMessage(
          'Camera permission was denied. Enable camera access in your browser address bar and retry.'
        );
      } else {
        setStatus('error');
        setErrorMessage(
          err instanceof Error ? `Camera error: ${err.message}` : 'Unable to start camera.'
        );
      }
    }
  }, []);

  useEffect(() => {
    startPipeline();
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [startPipeline]);

  useEffect(() => {
    if (status !== 'ready') return;

    let cancelled = false;
    const loop = () => {
      if (cancelled) return;
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const models = modelsRef.current;

      if (video && canvas && models && video.readyState >= 2) {
        if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
          canvas.width = video.videoWidth || 640;
          canvas.height = video.videoHeight || 480;
        }

        const nowMs = performance.now();
        if (video.currentTime !== lastVideoTimeRef.current) {
          lastVideoTimeRef.current = video.currentTime;
          const handRes = models.handLandmarker.detectForVideo(video, nowMs);
          const poseRes = models.poseLandmarker.detectForVideo(video, nowMs);

          const ctx = canvas.getContext('2d');
          if (ctx) {
            drawLandmarksOverlay(ctx, canvas.width, canvas.height, handRes, poseRes, true);
          }

          const { vector, hasHands, handsRaised } = extractNormalizedFeatureVector(handRes, poseRes);
          setHandsDetected(hasHands);

          // Auto-trigger logic: start when hands rise for 4 consecutive frames; stop when rested for 12 frames
          if (autoModeRef.current && !disabledRef.current) {
            if (!isRecordingRef.current) {
              if (hasHands && handsRaised) {
                raisedFramesRef.current += 1;
                if (raisedFramesRef.current >= 4) {
                  raisedFramesRef.current = 0;
                  beginRecording();
                }
              } else {
                raisedFramesRef.current = 0;
              }
            } else {
              if (!hasHands || !handsRaised) {
                restFramesRef.current += 1;
                if (restFramesRef.current >= 12) {
                  finalizeRecording();
                }
              } else {
                restFramesRef.current = 0;
              }
            }
          }

          if (isRecordingRef.current && !disabledRef.current) {
            bufferRef.current.push(vector);
            if (bufferRef.current.length >= 90) {
              finalizeRecording();
            }
          }
        }
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => {
      cancelled = true;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [status, beginRecording, finalizeRecording]);

  return (
    <div className="space-y-3">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border-2 border-[#E2BFA7] bg-[#1F1612] dark:border-[#594033]">
        <video
          ref={videoRef}
          playsInline
          muted
          className="h-full w-full -scale-x-100 object-cover"
        />
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full"
        />

        {status === 'loading_models' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#17110E]/85 p-6 text-center text-[#FAF3EC]">
            <Loader2 className="h-9 w-9 animate-spin text-[#F4B886] mb-3" />
            <p className="text-base font-semibold">Preparing sign camera...</p>
            <p className="text-xs text-[#DFC8B7] mt-1">
              Hand and body tracking runs privately on your device.
            </p>
          </div>
        )}

        {status === 'requesting_camera' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#17110E]/85 p-6 text-center text-[#FAF3EC]">
            <Camera className="h-9 w-9 text-[#F4B886] mb-3" />
            <p className="text-base font-semibold">Waiting for camera permission...</p>
          </div>
        )}

        {(status === 'permission_denied' || status === 'error') && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#17110E]/92 p-6 text-center text-[#FAF3EC]">
            <VideoOff className="h-10 w-10 text-[#F29BA3] mb-3" />
            <p className="text-base font-semibold text-[#FAD9DC] max-w-sm">
              {errorMessage || 'Camera unavailable.'}
            </p>
            <button
              type="button"
              onClick={startPipeline}
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#A85432] to-[#C97A53] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 transition-opacity"
            >
              <RefreshCw className="h-4 w-4" />
              Retry Camera
            </button>
          </div>
        )}

        {status === 'ready' && (
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between rounded-xl bg-[#1A120E]/80 px-3.5 py-2 text-xs text-[#FAF3EC] backdrop-blur-sm">
            <span className="font-semibold">
              {isRecording
                ? 'Recording sign...'
                : handsDetected
                ? 'Hands visible in frame'
                : 'Raise hands into frame to sign'}
            </span>
            <span className="font-semibold text-[#F5C59A]">
              {autoMode ? 'Hands-Free' : 'Manual'}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={status !== 'ready' || disabled}
          onClick={() => (isRecording ? finalizeRecording() : beginRecording())}
          className={`flex-1 min-h-[52px] inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-base font-bold transition-all whitespace-nowrap shrink-0 shadow-xs ${
            isRecording
              ? 'bg-[#B43F49] text-white hover:bg-[#963039]'
              : 'bg-gradient-to-r from-[#A85432] via-[#BC6642] to-[#C97A53] text-white hover:opacity-95'
          } disabled:opacity-50 disabled:cursor-not-allowed`}
        >
          <Hand className="h-5 w-5" />
          {isRecording ? stopLabel : startLabel}
        </button>

        <button
          type="button"
          disabled={status !== 'ready' || disabled}
          onPointerDown={() => {
            if (!isRecording) beginRecording();
          }}
          onPointerUp={() => {
            if (isRecording) finalizeRecording();
          }}
          onPointerLeave={() => {
            if (isRecording && !autoMode) finalizeRecording();
          }}
          className="min-h-[52px] inline-flex items-center justify-center rounded-xl border-2 border-[#E2BFA7] bg-[#FDF1EB] px-4 py-3 text-sm font-bold text-[#6E351F] hover:bg-[#F7E0D4] active:bg-[#EFCDBB] dark:border-[#6B4837] dark:bg-[#2C1E17] dark:text-[#F4C4A8] dark:hover:bg-[#3A271E] disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {holdLabel}
        </button>

        <button
          type="button"
          onClick={() => setAutoMode((v) => !v)}
          className={`min-h-[52px] rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
            autoMode
              ? 'border-[#DFC3A6] bg-[#FAF0E4] text-[#7A4424] dark:border-[#6B4E35] dark:bg-[#2B2016] dark:text-[#F0C69E]'
              : 'border-[#EAD8C8] bg-[#FFFDFB] text-[#6E5344] dark:border-[#443228] dark:bg-[#221915] dark:text-[#CBB6A5]'
          }`}
        >
          Hands-Free: {autoMode ? 'On' : 'Off'}
        </button>
      </div>
    </div>
  );
}
