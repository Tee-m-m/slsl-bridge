import type { CounterType, ReplyAgentOutput } from './prompts';
import { callReplyAgentWithFallback } from './geminiService';

export interface ReplyAgentResult {
  output: ReplyAgentOutput;
  source: 'gemini' | 'fallback';
  warning?: string;
}

export async function runReplyAgent(
  transcript: string,
  counterType: CounterType
): Promise<ReplyAgentResult> {
  return callReplyAgentWithFallback(transcript, counterType);
}
