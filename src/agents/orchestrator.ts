import type {
  ContextAgentOutput,
  CounterType,
  PhraseCandidateInput,
  ReplyAgentOutput,
} from './prompts';
import type { PhraseMetadata } from '../storage/indexedDb';
import { runContextAgent } from './contextAgent';
import { runReplyAgent } from './replyAgent';

export const CONFIDENCE_THRESHOLD = 0.6;

export interface OrchestratedSignResult {
  status: 'ok' | 'repeat_required';
  output: ContextAgentOutput;
  source: 'gemini' | 'fallback' | 'repeat-gate';
  warning?: string;
}

export interface OrchestratedReplyResult {
  output: ReplyAgentOutput;
  source: 'gemini' | 'fallback';
  warning?: string;
}

export function buildRepeatMessage(counterType: CounterType): ContextAgentOutput {
  return {
    chosenInterpretation: 'Confidence too low — please repeat sign',
    englishGloss: 'PLEASE REPEAT SIGN CLEARLY',
    sinhala: 'සමාවන්න, සංඥාව පැහැදිලිව හඳුනා ගැනීමට නොහැකි විය. කරුණාකර නැවත සංඥා කරන්න.',
    tamil: 'மன்னிக்கவும், சைகையைத் தெளிவாக அடையாளம் காண முடியவில்லை. தயவுசெய்து மீண்டும் சைகை செய்யவும்.',
    english: 'Sorry, the sign could not be matched confidently. Please repeat the sign clearly.',
    counterContextNote: `Confidence below ${(CONFIDENCE_THRESHOLD * 100).toFixed(0)}% safety threshold at ${counterType} counter.`,
  };
}

/**
 * Orchestrator: routes confirmed/recognised sign candidates to Context Agent,
 * or rejects without guessing when top confidence < 0.6.
 */
export async function orchestrateSignToStaff(
  candidates: PhraseCandidateInput[],
  counterType: CounterType,
  phraseCatalog: PhraseMetadata[],
  options?: { bypassConfidenceGate?: boolean }
): Promise<OrchestratedSignResult> {
  const topConfidence = candidates[0]?.confidence ?? 0;

  if (!options?.bypassConfidenceGate && (candidates.length === 0 || topConfidence < CONFIDENCE_THRESHOLD)) {
    return {
      status: 'repeat_required',
      output: buildRepeatMessage(counterType),
      source: 'repeat-gate',
    };
  }

  const res = await runContextAgent(candidates, counterType, phraseCatalog);
  return {
    status: 'ok',
    output: res.output,
    source: res.source,
    warning: res.warning,
  };
}

/**
 * Orchestrator: routes staff reply transcript to Reply Agent.
 */
export async function orchestrateStaffReply(
  transcript: string,
  counterType: CounterType
): Promise<OrchestratedReplyResult> {
  return runReplyAgent(transcript, counterType);
}
