import type { ContextAgentOutput, CounterType, PhraseCandidateInput } from './prompts';
import type { PhraseMetadata } from '../storage/indexedDb';
import { callContextAgentWithFallback } from './geminiService';

export interface ContextAgentResult {
  output: ContextAgentOutput;
  source: 'gemini' | 'fallback';
  warning?: string;
}

export async function runContextAgent(
  candidates: PhraseCandidateInput[],
  counterType: CounterType,
  phraseCatalog: PhraseMetadata[]
): Promise<ContextAgentResult> {
  return callContextAgentWithFallback(candidates, counterType, phraseCatalog);
}
