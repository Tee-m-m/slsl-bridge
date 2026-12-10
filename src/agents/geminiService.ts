import type {
  ContextAgentOutput,
  CounterType,
  PhraseCandidateInput,
  ReplyAgentOutput,
  ReplyIconKey,
} from './prompts';
import type { PhraseMetadata } from '../storage/indexedDb';

const MAX_RETRIES = 2;
const REQUEST_TIMEOUT_MS = 12000;

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

async function postJsonWithRetry<T>(url: string, payload: unknown): Promise<T> {
  let lastError: Error = new Error('Request failed');
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        throw new Error('OFFLINE');
      }
      const res = await fetchWithTimeout(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const msg = body?.message || `HTTP ${res.status}`;
        // Do not retry 400 or 503 key missing
        if (res.status === 400 || res.status === 503) {
          throw new Error(msg);
        }
        throw new Error(msg);
      }
      return (await res.json()) as T;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error('Network error');
      if (attempt < MAX_RETRIES && lastError.message !== 'OFFLINE') {
        const backoff = 350 * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, backoff));
      }
    }
  }
  throw lastError;
}

export function buildContextFallback(
  candidates: PhraseCandidateInput[],
  counterType: CounterType,
  phraseCatalog: PhraseMetadata[]
): ContextAgentOutput {
  const top = candidates[0];
  const matched = phraseCatalog.find((p) => p.id === top?.phraseId);

  if (candidates.length > 1) {
    const ids = candidates.map((c) => c.phraseId);
    if (ids.includes('pain') && ids.includes('chest') && ids.includes('since_morning')) {
      return {
        chosenInterpretation: 'Chest pain since this morning',
        englishGloss: 'PAIN + CHEST + SINCE MORNING',
        sinhala: 'මට අද උදේ සිට පපුවේ වේදනාවක් තිබෙනවා. කරුණාකර මට උදව් කරන්න.',
        tamil: 'இன்று காலையிலிருந்து எனக்கு நெஞ்சு வலி இருக்கிறது. தயவுசெய்து உதவுங்கள்.',
        english: 'I have had chest pain since this morning. Please help me.',
        counterContextNote: `Offline fallback sentence for ${counterType} counter.`,
      };
    }
    if (ids.includes('help') && ids.includes('complaint') && ids.includes('form')) {
      return {
        chosenInterpretation: 'Need help filing a police complaint form',
        englishGloss: 'HELP + COMPLAINT + FORM',
        sinhala: 'කරුණාකර මට උදව් කරන්න. මට පැමිණිල්ලක් ඉදිරිපත් කිරීමට පෝරමයක් අවශ්‍යයි.',
        tamil: 'தயவுசெய்து எனக்கு உதவுங்கள். நான் புகார் பதிவு செய்ய படிவம் வேண்டும்.',
        english: 'Please help me. I need a form to file a police complaint.',
        counterContextNote: `Offline fallback sentence for ${counterType} counter.`,
      };
    }
    if (ids.includes('payment') && ids.includes('form') && ids.includes('help')) {
      return {
        chosenInterpretation: 'Need help with bank payment and form',
        englishGloss: 'PAYMENT + FORM + HELP',
        sinhala: 'කරුණාකර මට ගෙවීමක් කිරීමට අවශ්‍ය පෝරමය පුරවා ගැනීමට උදව් කරන්න.',
        tamil: 'தயவுசெய்து நான் கட்டணம் செலுத்த படிவத்தை நிரப்ப எனக்கு உதவுங்கள்.',
        english: 'Please help me fill out the form to make a payment.',
        counterContextNote: `Offline fallback sentence for ${counterType} counter.`,
      };
    }
    if (ids.includes('form') && ids.includes('payment') && ids.includes('since_morning')) {
      return {
        chosenInterpretation: 'Waiting since morning regarding form and fee payment',
        englishGloss: 'FORM + PAYMENT + SINCE MORNING',
        sinhala: 'මම අද උදේ සිට රැඳී සිටිනවා. කරුණාකර මගේ පෝරමය සහ ගෙවීම් කටයුතු සඳහා උදව් කරන්න.',
        tamil: 'நான் இன்று காலையிலிருந்து காத்திருக்கிறேன். தயவுசெய்து என் படிவம் மற்றும் கட்டணத்திற்கு உதவுங்கள்.',
        english: 'I have been waiting since this morning. Please help me with my form and fee payment.',
        counterContextNote: `Offline fallback sentence for ${counterType} counter.`,
      };
    }
  }

  if (matched) {
    return {
      chosenInterpretation: matched.english,
      englishGloss: matched.english.toUpperCase(),
      sinhala: matched.fallbackSentences.sinhala,
      tamil: matched.fallbackSentences.tamil,
      english: matched.fallbackSentences.english,
      counterContextNote: `Offline pre-written polite phrase for ${counterType} counter.`,
    };
  }

  return {
    chosenInterpretation: top?.english || 'Need assistance',
    englishGloss: (top?.english || 'HELP').toUpperCase(),
    sinhala: 'කරුණාකර මට මෙම කවුළුවෙන් සහාය ලබා දෙන්න.',
    tamil: 'தயவுசெய்து இந்த முகப்பில் எனக்கு உதவுங்கள்.',
    english: 'Please assist me at this counter.',
    counterContextNote: `Offline fallback message for ${counterType} counter.`,
  };
}

export function buildReplyFallback(transcript: string): ReplyAgentOutput {
  const lower = transcript.toLowerCase();
  const icons: ReplyIconKey[] = [];

  if (/\bsit\b|seat|chair|වාඩි|உட்கார/.test(lower)) icons.push('sit');
  if (/\bwait\b|minute|soon|moment|රැඳී|காத்திரு/.test(lower)) icons.push('wait');
  if (/\bsign\b|signature|අත්සන්|கையொப்பம்/.test(lower)) icons.push('sign_here');
  if (/\bpay\b|fee|money|rupee|rs|ගෙව|கட்டணம்/.test(lower)) icons.push('pay');
  if (/\bdoctor\b|nurse|ward|clinic|වෛද්‍ය|மருத்துவர்/.test(lower)) icons.push('doctor');
  if (/\bpolice\b|officer|statement|පොලිස්|காவல்/.test(lower)) icons.push('police');
  if (/\bform\b|id\b|nic|document|passport|paper|පෝරම|ලියකියවිලි|ஆவண/.test(lower)) icons.push('documents');
  if (/\bwater\b|drink|වතුර|தண்ணீர்/.test(lower)) icons.push('water');
  if (/\byes\b|ok|okay|sure|ඔව්|ஆம்/.test(lower)) icons.push('yes');
  if (/\bno\b|not|cannot|can't|නැත|இல்லை/.test(lower)) icons.push('no');
  if (/\brepeat\b|again|sorry|නැවත|மீண்டும்/.test(lower)) icons.push('repeat');

  const uniqueIcons = Array.from(new Set(icons)).slice(0, 3);
  if (uniqueIcons.length === 0) uniqueIcons.push('wait');

  return {
    sinhala: `කාර්ය මණ්ඩල පණිවිඩය: ${transcript}`,
    tamil: `ஊழியர் தகவல்: ${transcript}`,
    english: transcript,
    icons: uniqueIcons,
  };
}

export async function callContextAgentWithFallback(
  candidates: PhraseCandidateInput[],
  counterType: CounterType,
  phraseCatalog: PhraseMetadata[]
): Promise<{ output: ContextAgentOutput; source: 'gemini' | 'fallback'; warning?: string }> {
  try {
    const output = await postJsonWithRetry<ContextAgentOutput>('/api/gemini/context', {
      candidates,
      counterType,
    });
    return { output, source: 'gemini' };
  } catch {
    return {
      output: buildContextFallback(candidates, counterType, phraseCatalog),
      source: 'fallback',
      warning: 'Using saved offline phrase while smart translation is unavailable.',
    };
  }
}

export async function callReplyAgentWithFallback(
  transcript: string,
  counterType: CounterType
): Promise<{ output: ReplyAgentOutput; source: 'gemini' | 'fallback'; warning?: string }> {
  try {
    const output = await postJsonWithRetry<ReplyAgentOutput>('/api/gemini/reply', {
      transcript,
      counterType,
    });
    return { output, source: 'gemini' };
  } catch {
    return {
      output: buildReplyFallback(transcript),
      source: 'fallback',
      warning: 'Using offline visual icon matching while smart translation is unavailable.',
    };
  }
}
