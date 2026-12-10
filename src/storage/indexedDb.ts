import starterPhrasesRaw from '../../data/phrases.json';
import type { ContextAgentOutput, CounterType, ReplyAgentOutput } from '../agents/prompts';

export interface PhraseMetadata {
  id: string;
  english: string;
  sinhala: string;
  tamil: string;
  category: CounterType;
  fallbackSentences: {
    sinhala: string;
    tamil: string;
    english: string;
  };
  isCustom?: boolean;
}

export interface EnrolledSample {
  id: string;
  phraseId: string;
  frames: number[][]; // 30 x featureDim
  frameCount: number;
  createdAt: string;
  source: 'webcam' | 'import';
}

export interface SessionRecord {
  id: string;
  timestamp: string;
  counterType: CounterType;
  mode: 'live' | 'demo';
  recognizedPhrases: Array<{
    phraseId: string;
    english: string;
    confidence: number;
  }>;
  confirmedSentence: ContextAgentOutput & { source: 'gemini' | 'fallback' | 'repeat-gate' };
  staffReplyTranscript?: string;
  simplifiedReply?: ReplyAgentOutput & { source: 'gemini' | 'fallback' };
}

export interface SelfTestTrial {
  id: string;
  timestamp: string;
  targetPhraseId: string;
  predictedPhraseId: string | null;
  confidence: number;
  isCorrect: boolean;
}

export const STARTER_PHRASES: PhraseMetadata[] = starterPhrasesRaw as PhraseMetadata[];

const DB_NAME = 'slsl-bridge-db';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('samples')) {
        const store = db.createObjectStore('samples', { keyPath: 'id' });
        store.createIndex('phraseId', 'phraseId', { unique: false });
      }
      if (!db.objectStoreNames.contains('customPhrases')) {
        db.createObjectStore('customPhrases', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('sessions')) {
        db.createObjectStore('sessions', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('selfTests')) {
        db.createObjectStore('selfTests', { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

async function putInStore<T>(storeName: string, item: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteFromStore(storeName: string, key: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getAllPhrases(): Promise<PhraseMetadata[]> {
  const custom = await getAllFromStore<PhraseMetadata>('customPhrases');
  const map = new Map<string, PhraseMetadata>();
  for (const p of STARTER_PHRASES) map.set(p.id, p);
  for (const p of custom) map.set(p.id, { ...p, isCustom: true });
  return Array.from(map.values());
}

export async function saveCustomPhrase(phrase: PhraseMetadata): Promise<void> {
  await putInStore('customPhrases', { ...phrase, isCustom: true });
}

export async function getAllSamples(): Promise<EnrolledSample[]> {
  return getAllFromStore<EnrolledSample>('samples');
}

export async function saveSample(sample: EnrolledSample): Promise<void> {
  await putInStore('samples', sample);
}

export async function deleteSample(id: string): Promise<void> {
  await deleteFromStore('samples', id);
}

export async function deleteSamplesForPhrase(phraseId: string): Promise<void> {
  const all = await getAllSamples();
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('samples', 'readwrite');
    const store = tx.objectStore('samples');
    for (const s of all) {
      if (s.phraseId === phraseId) {
        store.delete(s.id);
      }
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function exportSamplesPackage(): Promise<string> {
  const [samples, customPhrases] = await Promise.all([
    getAllSamples(),
    getAllFromStore<PhraseMetadata>('customPhrases'),
  ]);
  return JSON.stringify(
    {
      format: 'slsl-bridge-samples-v1',
      exportedAt: new Date().toISOString(),
      customPhrases,
      samples,
    },
    null,
    2
  );
}

export async function importSamplesPackage(jsonText: string): Promise<{ importedSamples: number; importedPhrases: number }> {
  const parsed = JSON.parse(jsonText) as {
    format?: string;
    customPhrases?: PhraseMetadata[];
    samples?: EnrolledSample[];
  };
  if (!parsed || !Array.isArray(parsed.samples)) {
    throw new Error('Invalid sample export file: missing samples array.');
  }

  let importedPhrases = 0;
  if (Array.isArray(parsed.customPhrases)) {
    for (const p of parsed.customPhrases) {
      if (p.id && p.english && p.sinhala && p.tamil) {
        await saveCustomPhrase(p);
        importedPhrases += 1;
      }
    }
  }

  let importedSamples = 0;
  for (const s of parsed.samples) {
    if (s.id && s.phraseId && Array.isArray(s.frames) && s.frames.length > 0) {
      await saveSample({ ...s, source: 'import' });
      importedSamples += 1;
    }
  }
  return { importedSamples, importedPhrases };
}

export async function getAllSessions(): Promise<SessionRecord[]> {
  const list = await getAllFromStore<SessionRecord>('sessions');
  return list.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export async function saveSession(record: SessionRecord): Promise<void> {
  await putInStore('sessions', record);
}

export async function getAllSelfTests(): Promise<SelfTestTrial[]> {
  const list = await getAllFromStore<SelfTestTrial>('selfTests');
  return list.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export async function saveSelfTestTrial(trial: SelfTestTrial): Promise<void> {
  await putInStore('selfTests', trial);
}

export async function deleteAllData(): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(['samples', 'customPhrases', 'sessions', 'selfTests'], 'readwrite');
    tx.objectStore('samples').clear();
    tx.objectStore('customPhrases').clear();
    tx.objectStore('sessions').clear();
    tx.objectStore('selfTests').clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
