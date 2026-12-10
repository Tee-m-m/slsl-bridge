import { useRef, useState } from 'react';
import { Download, Plus, Trash2, Upload } from 'lucide-react';
import type { CounterType, UILanguage } from '../agents/prompts';
import { WebcamSignCapture } from '../components/WebcamSignCapture';
import { getUIStrings } from '../i18n/translations';
import {
  deleteSample,
  deleteSamplesForPhrase,
  exportSamplesPackage,
  importSamplesPackage,
  saveCustomPhrase,
  saveSample,
  type EnrolledSample,
  type PhraseMetadata,
} from '../storage/indexedDb';

interface EnrolScreenProps {
  uiLang: UILanguage;
  phrases: PhraseMetadata[];
  samples: EnrolledSample[];
  onRefreshData: () => Promise<void>;
}

const TARGET_SAMPLES = 5;

export function EnrolScreen({
  uiLang,
  phrases,
  samples,
  onRefreshData,
}: EnrolScreenProps) {
  const t = getUIStrings(uiLang);
  const [selectedPhraseId, setSelectedPhraseId] = useState<string>(phrases[0]?.id || 'pain');
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  const [newEnglish, setNewEnglish] = useState('');
  const [newSinhala, setNewSinhala] = useState('');
  const [newTamil, setNewTamil] = useState('');
  const [newCategory, setNewCategory] = useState<CounterType>('Hospital');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedPhrase = phrases.find((p) => p.id === selectedPhraseId) ?? phrases[0];
  const phraseSamples = samples.filter((s) => s.phraseId === selectedPhrase?.id);

  const handleCapturedSample = async (frames: number[][]) => {
    if (!selectedPhrase) return;
    const sample: EnrolledSample = {
      id: `${selectedPhrase.id}_${Date.now()}`,
      phraseId: selectedPhrase.id,
      frames,
      frameCount: frames.length,
      createdAt: new Date().toISOString(),
      source: 'webcam',
    };
    await saveSample(sample);
    await onRefreshData();
    setStatusNote(
      `Saved recording #${phraseSamples.length + 1} for "${selectedPhrase.english}".`
    );
  };

  const handleDeleteSample = async (id: string) => {
    await deleteSample(id);
    await onRefreshData();
    setStatusNote('Recording deleted.');
  };

  const handleClearPhrase = async () => {
    if (!selectedPhrase) return;
    await deleteSamplesForPhrase(selectedPhrase.id);
    await onRefreshData();
    setStatusNote(`Cleared all recordings for "${selectedPhrase.english}".`);
  };

  const handleExport = async () => {
    const json = await exportSamplesPackage();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `slsl-bridge-samples-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusNote('Saved your sign library backup file.');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = await importSamplesPackage(text);
      await onRefreshData();
      setStatusNote(
        `Restored ${res.importedSamples} sign recordings and ${res.importedPhrases} custom phrases.`
      );
    } catch {
      setStatusNote('Could not read that backup file. Please choose a valid SLSL Bridge backup.');
    } finally {
      e.target.value = '';
    }
  };

  const handleAddPhrase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEnglish.trim() || !newSinhala.trim() || !newTamil.trim()) return;
    const id = newEnglish
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    const phrase: PhraseMetadata = {
      id: id || `custom_${Date.now()}`,
      english: newEnglish.trim(),
      sinhala: newSinhala.trim(),
      tamil: newTamil.trim(),
      category: newCategory,
      fallbackSentences: {
        english: `I need help regarding ${newEnglish.trim().toLowerCase()}.`,
        sinhala: `${newSinhala.trim()} සම්බන්ධයෙන් කරුණාකර මට සහාය වන්න.`,
        tamil: `${newTamil.trim()} தொடர்பாக தயவுசெய்து எனக்கு உதவுங்கள்.`,
      },
      isCustom: true,
    };
    await saveCustomPhrase(phrase);
    await onRefreshData();
    setSelectedPhraseId(phrase.id);
    setNewEnglish('');
    setNewSinhala('');
    setNewTamil('');
    setShowAddForm(false);
    setStatusNote(`Added custom phrase "${phrase.english}".`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-[#EAD8C8] bg-gradient-to-r from-[#FFF7F0] via-[#FCEEE3] to-[#FAF0E4] p-5 dark:border-[#523B2D] dark:from-[#261B16] dark:via-[#2C1E17] dark:to-[#291E15]">
        <div>
          <h1 className="text-2xl font-extrabold text-[#2B1D16] dark:text-[#FAF3EC]">
            {t.enrolSigns}
          </h1>
          <p className="text-sm text-[#5A4033] dark:text-[#DFC8B7] mt-1">
            Record 5 sign samples per phrase with your camera. Everything stays private on this device.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border-2 border-[#DFC3A6] bg-[#FFFDFB] px-4 py-2 text-sm font-bold text-[#6E4427] hover:bg-[#FAF0E4] dark:border-[#6B4E35] dark:bg-[#221915] dark:text-[#F0C69E] whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Save Backup
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border-2 border-[#E2BFA7] bg-[#FFFDFB] px-4 py-2 text-sm font-bold text-[#8C3F23] hover:bg-[#FDF2EC] dark:border-[#6B4837] dark:bg-[#221915] dark:text-[#F0B28C] whitespace-nowrap"
          >
            <Upload className="h-4 w-4" />
            Load Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImport}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#A85432] to-[#C97A53] px-4 py-2 text-sm font-bold text-white shadow-xs hover:opacity-95 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Add Phrase
          </button>
        </div>
      </div>

      {statusNote && (
        <div className="rounded-2xl border-2 border-[#B9CFAF] bg-[#F2F6EE] px-4 py-3 text-sm font-semibold text-[#3D6B48] dark:border-[#3F5C41] dark:bg-[#1B261C] dark:text-[#98CFA2]">
          {statusNote}
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={handleAddPhrase}
          className="grid grid-cols-1 gap-3 rounded-2xl border-2 border-[#E2BFA7] bg-[#FFFDFB] p-5 sm:grid-cols-4 dark:border-[#6B4837] dark:bg-[#221915]"
        >
          <input
            type="text"
            required
            placeholder="English (e.g. X-Ray)"
            value={newEnglish}
            onChange={(e) => setNewEnglish(e.target.value)}
            className="min-h-[44px] rounded-xl border border-[#EAD8C8] bg-[#FBF6F1] px-3 text-sm dark:border-[#443228] dark:bg-[#2D211B] dark:text-[#FAF3EC]"
          />
          <input
            type="text"
            required
            placeholder="Sinhala (e.g. එක්ස්-රේ)"
            value={newSinhala}
            onChange={(e) => setNewSinhala(e.target.value)}
            className="min-h-[44px] rounded-xl border border-[#EAD8C8] bg-[#FBF6F1] px-3 text-sm dark:border-[#443228] dark:bg-[#2D211B] dark:text-[#FAF3EC]"
          />
          <input
            type="text"
            required
            placeholder="Tamil (e.g. எக்ஸ்-ரே)"
            value={newTamil}
            onChange={(e) => setNewTamil(e.target.value)}
            className="min-h-[44px] rounded-xl border border-[#EAD8C8] bg-[#FBF6F1] px-3 text-sm dark:border-[#443228] dark:bg-[#2D211B] dark:text-[#FAF3EC]"
          />
          <div className="flex gap-2">
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as CounterType)}
              className="min-h-[44px] flex-1 rounded-xl border border-[#EAD8C8] bg-[#FBF6F1] px-3 text-sm dark:border-[#443228] dark:bg-[#2D211B] dark:text-[#FAF3EC]"
            >
              <option value="Hospital">Hospital</option>
              <option value="Police">Police</option>
              <option value="Bank">Bank</option>
              <option value="Government">Government</option>
            </select>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-gradient-to-r from-[#A85432] to-[#C97A53] px-4 text-sm font-bold text-white hover:opacity-95"
            >
              Save
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Phrase Picker */}
        <div className="lg:col-span-5 space-y-2">
          <h2 className="text-sm font-bold text-[#5A4033] dark:text-[#D8C4B4]">
            Select Phrase ({phrases.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 max-h-[540px] overflow-y-auto pr-1">
            {phrases.map((phrase) => {
              const count = samples.filter((s) => s.phraseId === phrase.id).length;
              const active = phrase.id === selectedPhrase?.id;
              return (
                <button
                  key={phrase.id}
                  type="button"
                  onClick={() => setSelectedPhraseId(phrase.id)}
                  className={`min-h-[60px] flex items-center justify-between gap-3 rounded-2xl border-2 p-3.5 text-left transition-all ${
                    active
                      ? 'border-[#B85D38] bg-[#FDF2EC] dark:border-[#E89970] dark:bg-[#3A271E]'
                      : 'border-[#EAD8C8] bg-[#FFFDFB] hover:bg-[#FAF0E6] dark:border-[#443228] dark:bg-[#221915] dark:hover:bg-[#2D211B]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-base font-bold text-[#2B1D16] dark:text-[#FAF3EC] truncate">
                      {phrase.english}
                    </p>
                    <p className="text-xs text-[#6E5344] dark:text-[#CBB6A5] truncate">
                      {phrase.sinhala} · {phrase.tamil} · {phrase.category}
                    </p>
                  </div>
                  <span
                    className={`tabular-nums text-xs font-extrabold shrink-0 ${
                      count >= TARGET_SAMPLES
                        ? 'text-[#3D6B48] dark:text-[#98CFA2]'
                        : 'text-[#A65E18] dark:text-[#F4B878]'
                    }`}
                  >
                    {count}/{TARGET_SAMPLES}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Camera Capture + Sample List */}
        <div className="lg:col-span-7 space-y-5 rounded-3xl border-2 border-[#EAD8C8] bg-[#FFFDFB] p-5 sm:p-6 dark:border-[#443228] dark:bg-[#221915]">
          {selectedPhrase && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAD8C8] pb-4 dark:border-[#443228]">
              <div>
                <h2 className="text-xl font-bold text-[#2B1D16] dark:text-[#FAF3EC]">
                  {selectedPhrase.english}
                </h2>
                <p className="text-sm text-[#6E5344] dark:text-[#CBB6A5]">
                  {selectedPhrase.sinhala} · {selectedPhrase.tamil}
                </p>
              </div>
              <div className="text-right">
                <p className="tabular-nums text-lg font-extrabold text-[#9E4A2A] dark:text-[#F0B28C]">
                  {phraseSamples.length} / {TARGET_SAMPLES} recorded
                </p>
                {phraseSamples.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearPhrase}
                    className="mt-1 text-xs font-bold text-[#A83842] hover:underline dark:text-[#F29BA3]"
                  >
                    Clear all for phrase
                  </button>
                )}
              </div>
            </div>
          )}

          <WebcamSignCapture
            onSequenceCaptured={handleCapturedSample}
            autoTriggerDefault={false}
            holdLabel={t.holdToSign}
            startLabel="Record Sample"
            stopLabel="Finish Sample"
          />

          <div className="space-y-2">
            <h3 className="text-sm font-bold text-[#2B1D16] dark:text-[#FAF3EC]">
              Saved Recordings ({phraseSamples.length})
            </h3>
            {phraseSamples.length === 0 ? (
              <p className="text-sm text-[#6E5344] dark:text-[#CBB6A5]">
                No recordings saved yet for this phrase. Record 5 clear repetitions for reliable sign
                matching.
              </p>
            ) : (
              <div className="divide-y divide-[#F3E6DA] rounded-2xl border border-[#EAD8C8] dark:divide-[#443228] dark:border-[#443228]">
                {phraseSamples.map((s, idx) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between px-4 py-2.5 text-sm"
                  >
                    <span className="font-semibold text-[#2B1D16] dark:text-[#FAF3EC]">
                      Recording #{idx + 1} ·{' '}
                      <span className="text-xs font-normal text-[#6E5344] dark:text-[#CBB6A5]">
                        Saved from camera
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteSample(s.id)}
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[#A83842] hover:bg-[#FDF0F0] dark:text-[#F29BA3] dark:hover:bg-[#30181A]"
                      aria-label={`Delete recording ${idx + 1}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
