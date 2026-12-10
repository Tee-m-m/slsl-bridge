export type SpeechLangCode = 'si-LK' | 'ta-LK' | 'en-US';

export interface VoiceResolution {
  voice: SpeechSynthesisVoice | null;
  exactMatch: boolean;
  warning: string | null;
  supported: boolean;
}

export function listVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  return window.speechSynthesis.getVoices();
}

export function resolveBestVoice(targetLang: SpeechLangCode): VoiceResolution {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return {
      voice: null,
      exactMatch: false,
      warning: 'Text-to-speech is not supported in this browser.',
      supported: false,
    };
  }

  const voices = window.speechSynthesis.getVoices();
  const prefix = targetLang.split('-')[0].toLowerCase();

  const exact = voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase());
  if (exact) {
    return { voice: exact, exactMatch: true, warning: null, supported: true };
  }

  const langPrefix = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
  if (langPrefix) {
    return { voice: langPrefix, exactMatch: true, warning: null, supported: true };
  }

  const fallbackEn =
    voices.find((v) => v.lang.toLowerCase().startsWith('en-in')) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
    voices[0] ||
    null;

  const langLabel =
    targetLang === 'si-LK' ? 'Sinhala' : targetLang === 'ta-LK' ? 'Tamil' : 'English';

  return {
    voice: fallbackEn,
    exactMatch: false,
    warning:
      voices.length === 0
        ? `No system speech voices detected yet for ${langLabel}. Text remains visible on screen.`
        : `No ${langLabel} voice is installed on this device; using ${fallbackEn?.name || 'default voice'} instead.`,
    supported: true,
  };
}

export function speakSentence(
  text: string,
  targetLang: SpeechLangCode
): { resolution: VoiceResolution; started: boolean } {
  const resolution = resolveBestVoice(targetLang);
  if (!resolution.supported || typeof window === 'undefined') {
    return { resolution, started: false };
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  if (resolution.voice) {
    utterance.voice = resolution.voice;
    utterance.lang = resolution.voice.lang;
  } else {
    utterance.lang = targetLang;
  }
  utterance.rate = 0.94;
  utterance.pitch = 1.0;

  window.speechSynthesis.speak(utterance);
  return { resolution, started: true };
}

export interface SpeechRecognizerHandle {
  stop: () => void;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function startStaffSpeechRecognition(
  lang: SpeechLangCode,
  callbacks: {
    onTranscript: (text: string) => void;
    onError: (message: string) => void;
    onEnd: () => void;
  }
): SpeechRecognizerHandle | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) {
    callbacks.onError('Voice input is not supported in this browser. Please type the reply below.');
    callbacks.onEnd();
    return null;
  }

  const recognition = new Ctor();
  recognition.lang = lang;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.continuous = false;

  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript?.trim() ?? '';
    if (transcript) {
      callbacks.onTranscript(transcript);
    } else {
      callbacks.onError('No speech detected. Please try again or type your reply.');
    }
  };

  recognition.onerror = (event) => {
    if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
      callbacks.onError('Microphone permission denied. Allow microphone access or type your reply below.');
    } else if (event.error === 'no-speech') {
      callbacks.onError('No speech heard. Hold/speak clearly or type your reply.');
    } else {
      callbacks.onError(`Voice recognition error (${event.error}). You can type your reply below.`);
    }
  };

  recognition.onend = () => {
    callbacks.onEnd();
  };

  try {
    recognition.start();
    return {
      stop: () => {
        try {
          recognition.stop();
        } catch {
          // ignore stop errors when already ended
        }
      },
    };
  } catch {
    callbacks.onError('Could not start microphone recognition. Use typed input below.');
    callbacks.onEnd();
    return null;
  }
}
