import {
  FilesetResolver,
  HandLandmarker,
  PoseLandmarker,
  type HandLandmarkerResult,
  type PoseLandmarkerResult,
} from '@mediapipe/tasks-vision';

export const TARGET_FRAME_COUNT = 30;
// 6 upper-body pose joints * 3 + 21 left hand * 3 + 21 right hand * 3 = 144 features
export const FEATURE_DIM = 144;

const VISION_WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm';
const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const POSE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

export interface VisionModels {
  handLandmarker: HandLandmarker;
  poseLandmarker: PoseLandmarker;
}

let cachedModelsPromise: Promise<VisionModels> | null = null;

export async function loadVisionModels(): Promise<VisionModels> {
  if (!cachedModelsPromise) {
    cachedModelsPromise = (async () => {
      const vision = await FilesetResolver.forVisionTasks(VISION_WASM_URL);
      const [handLandmarker, poseLandmarker] = await Promise.all([
        HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: HAND_MODEL_URL,
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 2,
          minHandDetectionConfidence: 0.45,
          minHandPresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        }).catch(() =>
          HandLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: HAND_MODEL_URL },
            runningMode: 'VIDEO',
            numHands: 2,
          })
        ),
        PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: POSE_MODEL_URL,
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.45,
          minPosePresenceConfidence: 0.45,
          minTrackingConfidence: 0.45,
        }).catch(() =>
          PoseLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: POSE_MODEL_URL },
            runningMode: 'VIDEO',
            numPoses: 1,
          })
        ),
      ]);
      return { handLandmarker, poseLandmarker };
    })().catch((err) => {
      cachedModelsPromise = null;
      throw err;
    });
  }
  return cachedModelsPromise;
}

interface Landmark3D {
  x: number;
  y: number;
  z: number;
}

/**
 * Normalizes pose + hand landmarks relative to shoulder midpoint and scales by shoulder width.
 * Pose indices used: 11 (L shoulder), 12 (R shoulder), 13 (L elbow), 14 (R elbow), 15 (L wrist), 16 (R wrist).
 */
export function extractNormalizedFeatureVector(
  handResult: HandLandmarkerResult | null,
  poseResult: PoseLandmarkerResult | null
): { vector: number[]; hasHands: boolean; handsRaised: boolean } {
  const vector = new Array<number>(FEATURE_DIM).fill(0);

  const pose = poseResult?.landmarks?.[0];
  let originX = 0.5;
  let originY = 0.5;
  let originZ = 0;
  let scale = 0.25;

  if (pose && pose.length > 16) {
    const ls = pose[11];
    const rs = pose[12];
    originX = (ls.x + rs.x) / 2;
    originY = (ls.y + rs.y) / 2;
    originZ = ((ls.z ?? 0) + (rs.z ?? 0)) / 2;
    const shoulderWidth = Math.hypot(ls.x - rs.x, ls.y - rs.y);
    scale = Math.max(shoulderWidth, 0.08);

    const poseIndices = [11, 12, 13, 14, 15, 16];
    poseIndices.forEach((idx, i) => {
      const pt = pose[idx];
      vector[i * 3] = (pt.x - originX) / scale;
      vector[i * 3 + 1] = (pt.y - originY) / scale;
      vector[i * 3 + 2] = ((pt.z ?? 0) - originZ) / scale;
    });
  }

  let leftHand: Landmark3D[] | null = null;
  let rightHand: Landmark3D[] | null = null;

  const hands = handResult?.landmarks ?? [];
  const handedness = handResult?.handedness ?? [];

  hands.forEach((lm, idx) => {
    const label = handedness[idx]?.[0]?.categoryName?.toLowerCase();
    if (label === 'left' && !leftHand) {
      leftHand = lm;
    } else if (label === 'right' && !rightHand) {
      rightHand = lm;
    } else if (!leftHand) {
      leftHand = lm;
    } else if (!rightHand) {
      rightHand = lm;
    }
  });

  const writeHand = (hand: Landmark3D[] | null, offset: number) => {
    if (!hand || hand.length < 21) return;
    for (let i = 0; i < 21; i += 1) {
      const pt = hand[i];
      vector[offset + i * 3] = (pt.x - originX) / scale;
      vector[offset + i * 3 + 1] = (pt.y - originY) / scale;
      vector[offset + i * 3 + 2] = ((pt.z ?? 0) - originZ) / scale;
    }
  };

  writeHand(leftHand, 18);
  writeHand(rightHand, 18 + 63);

  const hasHands = hands.length > 0;
  // Determine if hands are raised in signing space (above chest/hip zone)
  let handsRaised = false;
  if (hasHands) {
    for (const lm of hands) {
      const wrist = lm[0];
      if (wrist && wrist.y < originY + scale * 1.45) {
        handsRaised = true;
        break;
      }
    }
  } else if (pose && pose.length > 16) {
    const lw = pose[15];
    const rw = pose[16];
    if (lw.y < originY + scale * 1.1 || rw.y < originY + scale * 1.1) {
      handsRaised = true;
    }
  }

  return { vector, hasHands, handsRaised };
}

/**
 * Resamples an arbitrary length sequence of feature vectors to a fixed frame count (30)
 * using linear temporal interpolation.
 */
export function resampleSequence(
  sequence: number[][],
  targetFrames = TARGET_FRAME_COUNT
): number[][] {
  if (sequence.length === 0) {
    return Array.from({ length: targetFrames }, () => new Array<number>(FEATURE_DIM).fill(0));
  }
  if (sequence.length === 1) {
    return Array.from({ length: targetFrames }, () => [...sequence[0]]);
  }

  const dim = sequence[0].length;
  const out: number[][] = [];
  for (let i = 0; i < targetFrames; i += 1) {
    const pos = (i * (sequence.length - 1)) / (targetFrames - 1);
    const low = Math.floor(pos);
    const high = Math.min(sequence.length - 1, Math.ceil(pos));
    const t = pos - low;
    const frame = new Array<number>(dim);
    for (let d = 0; d < dim; d += 1) {
      frame[d] = sequence[low][d] * (1 - t) + sequence[high][d] * t;
    }
    out.push(frame);
  }
  return out;
}

const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

const POSE_UPPER_CONNECTIONS: [number, number][] = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
];

export function drawLandmarksOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  handResult: HandLandmarkerResult | null,
  poseResult: PoseLandmarkerResult | null,
  mirrored = true
) {
  ctx.clearRect(0, 0, width, height);
  const mapX = (x: number) => (mirrored ? (1 - x) * width : x * width);
  const mapY = (y: number) => y * height;

  // Draw upper-body pose skeleton
  const pose = poseResult?.landmarks?.[0];
  if (pose && pose.length > 16) {
    ctx.strokeStyle = 'rgba(245, 208, 169, 0.92)';
    ctx.lineWidth = 3;
    for (const [a, b] of POSE_UPPER_CONNECTIONS) {
      const pa = pose[a];
      const pb = pose[b];
      if (!pa || !pb) continue;
      ctx.beginPath();
      ctx.moveTo(mapX(pa.x), mapY(pa.y));
      ctx.lineTo(mapX(pb.x), mapY(pb.y));
      ctx.stroke();
    }
    for (const idx of [11, 12, 13, 14, 15, 16]) {
      const pt = pose[idx];
      if (!pt) continue;
      ctx.fillStyle = '#f5d0a9';
      ctx.beginPath();
      ctx.arc(mapX(pt.x), mapY(pt.y), 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Draw hands
  const hands = handResult?.landmarks ?? [];
  for (const hand of hands) {
    ctx.strokeStyle = 'rgba(251, 176, 138, 0.95)';
    ctx.lineWidth = 2.75;
    for (const [a, b] of HAND_CONNECTIONS) {
      const pa = hand[a];
      const pb = hand[b];
      if (!pa || !pb) continue;
      ctx.beginPath();
      ctx.moveTo(mapX(pa.x), mapY(pa.y));
      ctx.lineTo(mapX(pb.x), mapY(pb.y));
      ctx.stroke();
    }
    for (let i = 0; i < hand.length; i += 1) {
      const pt = hand[i];
      ctx.fillStyle = i === 0 ? '#fde68a' : '#fdba74';
      ctx.beginPath();
      ctx.arc(mapX(pt.x), mapY(pt.y), i === 0 ? 5.5 : 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
