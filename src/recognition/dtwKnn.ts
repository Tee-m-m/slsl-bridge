import type { EnrolledSample, PhraseMetadata } from '../storage/indexedDb';

export interface RecognitionCandidate {
  phrase: PhraseMetadata;
  confidence: number;
  distance: number;
}

/**
 * Computes root-mean-square distance between two normalized frame feature vectors,
 * weighting pose + active hand joints fairly.
 */
function frameDistance(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let sumSq = 0;
  let activeCount = 0;
  for (let i = 0; i < len; i += 1) {
    const va = a[i];
    const vb = b[i];
    // Weight pose slightly lower than hand articulation, and ignore dual-zero inactive slots
    if (va === 0 && vb === 0) continue;
    const weight = i < 18 ? 0.65 : 1.0;
    const diff = va - vb;
    sumSq += weight * diff * diff;
    activeCount += weight;
  }
  if (activeCount === 0) return 10;
  return Math.sqrt(sumSq / activeCount);
}

/**
 * Multivariate Dynamic Time Warping with Sakoe-Chiba band constraint.
 */
export function dtwDistance(seqA: number[][], seqB: number[][], windowSize = 6): number {
  const n = seqA.length;
  const m = seqB.length;
  if (n === 0 || m === 0) return Infinity;

  const w = Math.max(windowSize, Math.abs(n - m));
  const dp: number[][] = Array.from({ length: n + 1 }, () =>
    new Array<number>(m + 1).fill(Infinity)
  );
  dp[0][0] = 0;

  for (let i = 1; i <= n; i += 1) {
    const jStart = Math.max(1, i - w);
    const jEnd = Math.min(m, i + w);
    for (let j = jStart; j <= jEnd; j += 1) {
      const cost = frameDistance(seqA[i - 1], seqB[j - 1]);
      const prev = Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
      dp[i][j] = cost + prev;
    }
  }

  return dp[n][m] / Math.max(n, m);
}

/**
 * Classifies an input normalized 30-frame sequence against enrolled samples
 * using DTW + k-nearest-neighbour (k = 3) and returns the top 3 phrase candidates.
 */
export function classifySignSequence(
  querySequence: number[][],
  samples: EnrolledSample[],
  phrases: PhraseMetadata[],
  k = 3
): RecognitionCandidate[] {
  if (samples.length === 0 || phrases.length === 0) {
    return [];
  }

  const phraseMap = new Map<string, PhraseMetadata>(phrases.map((p) => [p.id, p]));
  const scoredSamples: Array<{ phraseId: string; distance: number }> = [];

  for (const sample of samples) {
    if (!phraseMap.has(sample.phraseId)) continue;
    const dist = dtwDistance(querySequence, sample.frames);
    scoredSamples.push({ phraseId: sample.phraseId, distance: dist });
  }

  if (scoredSamples.length === 0) return [];

  scoredSamples.sort((a, b) => a.distance - b.distance);

  // Aggregate best distance + k-NN inverse distance vote per phrase
  const phraseStats = new Map<
    string,
    { bestDist: number; knnScore: number; hits: number }
  >();

  const topNeighbors = scoredSamples.slice(0, Math.min(Math.max(k * 2, 5), scoredSamples.length));
  topNeighbors.forEach((item, rank) => {
    const weight = rank < k ? 1 / (item.distance + 0.15) : 0.25 / (item.distance + 0.15);
    const prev = phraseStats.get(item.phraseId);
    if (!prev) {
      phraseStats.set(item.phraseId, {
        bestDist: item.distance,
        knnScore: weight,
        hits: 1,
      });
    } else {
      prev.bestDist = Math.min(prev.bestDist, item.distance);
      prev.knnScore += weight;
      prev.hits += 1;
    }
  });

  // Also ensure every enrolled phrase with a close distance is represented
  for (const item of scoredSamples) {
    if (!phraseStats.has(item.phraseId)) {
      phraseStats.set(item.phraseId, {
        bestDist: item.distance,
        knnScore: 0.1 / (item.distance + 0.15),
        hits: 0,
      });
    }
  }

  const totalKnnScore =
    Array.from(phraseStats.values()).reduce((sum, s) => sum + s.knnScore, 0) || 1;

  const candidates: RecognitionCandidate[] = [];
  for (const [phraseId, stat] of phraseStats.entries()) {
    const phrase = phraseMap.get(phraseId);
    if (!phrase) continue;
    // Calibrate confidence combining absolute DTW distance decay and relative k-NN share.
    // Lower distance (< 0.45) gives strong absolute match; high distance (> 1.1) stays < 0.55.
    const absoluteFit = Math.exp(-Math.pow(stat.bestDist / 0.85, 1.6));
    const relativeShare = stat.knnScore / totalKnnScore;
    const confidence = Math.max(0.05, Math.min(0.98, absoluteFit * 0.65 + relativeShare * 0.35));

    candidates.push({
      phrase,
      confidence,
      distance: stat.bestDist,
    });
  }

  candidates.sort((a, b) => b.confidence - a.confidence);
  return candidates.slice(0, 3);
}
