import { useMemo, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import type { CounterType, UILanguage } from '../agents/prompts';
import { getUIStrings, REPLY_ICON_LABELS } from '../i18n/translations';
import { deleteAllData, type SessionRecord } from '../storage/indexedDb';

interface HistoryScreenProps {
  uiLang: UILanguage;
  sessions: SessionRecord[];
  samplesCount: number;
  trialsCount: number;
  onDataCleared: () => Promise<void>;
}

export function HistoryScreen({
  uiLang,
  sessions,
  samplesCount,
  trialsCount,
  onDataCleared,
}: HistoryScreenProps) {
  const t = getUIStrings(uiLang);
  const [query, setQuery] = useState('');
  const [counterFilter, setCounterFilter] = useState<'ALL' | CounterType>('ALL');
  const [confirmWipe, setConfirmWipe] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sessions.filter((s) => {
      if (counterFilter !== 'ALL' && s.counterType !== counterFilter) return false;
      if (!q) return true;
      const hay = [
        s.confirmedSentence.english,
        s.confirmedSentence.sinhala,
        s.confirmedSentence.tamil,
        s.staffReplyTranscript || '',
        s.counterType,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [sessions, query, counterFilter]);

  const handleDeleteAll = async () => {
    await deleteAllData();
    setConfirmWipe(false);
    await onDataCleared();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-[#EAD8C8] bg-gradient-to-r from-[#FFF7F0] via-[#FCEEE3] to-[#FAF0E4] p-5 dark:border-[#523B2D] dark:from-[#261B16] dark:via-[#2C1E17] dark:to-[#291E15]">
        <div>
          <h1 className="text-2xl font-extrabold text-[#2B1D16] dark:text-[#FAF3EC]">
            Conversation History
          </h1>
          <p className="text-sm text-[#5A4033] dark:text-[#DFC8B7] mt-1 tabular-nums">
            Saved privately on this device only · {sessions.length} conversations · {samplesCount}{' '}
            sign recordings · {trialsCount} practice checks. Nothing is sent to a server.
          </p>
        </div>

        {!confirmWipe ? (
          <button
            type="button"
            onClick={() => setConfirmWipe(true)}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border-2 border-[#E8B5B8] bg-[#FDF0F0] px-4 py-2 text-sm font-bold text-[#A83842] hover:bg-[#FAD9DC] dark:border-[#78383E] dark:bg-[#30181A] dark:text-[#F29BA3] dark:hover:bg-[#452125]"
          >
            <Trash2 className="h-4 w-4" />
            {t.deleteAllData}
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border-2 border-[#E8B5B8] bg-[#FDF0F0] px-3 py-2 dark:border-[#78383E] dark:bg-[#30181A]">
            <span className="text-xs font-bold text-[#8A2A34] dark:text-[#FAD9DC]">
              Delete all recordings, history & tests?
            </span>
            <button
              type="button"
              onClick={handleDeleteAll}
              className="min-h-[36px] rounded-lg bg-[#B43F49] px-3 text-xs font-bold text-white hover:bg-[#963039]"
            >
              Confirm Delete
            </button>
            <button
              type="button"
              onClick={() => setConfirmWipe(false)}
              className="min-h-[36px] rounded-lg border border-[#EAD8C8] bg-[#FFFDFB] px-3 text-xs font-bold text-[#5A4033] dark:border-[#443228] dark:bg-[#221915] dark:text-[#E5D3C4]"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A7F6E]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Sinhala, Tamil, English, or staff reply..."
            className="w-full min-h-[44px] rounded-xl border border-[#EAD8C8] bg-[#FFFDFB] pl-10 pr-4 text-sm text-[#2B1D16] dark:border-[#443228] dark:bg-[#221915] dark:text-[#FAF3EC]"
          />
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-[#EAD8C8] bg-[#F5EBE1] p-1 dark:border-[#443228] dark:bg-[#2D211B]">
          {(['ALL', 'Hospital', 'Police', 'Bank', 'Government'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCounterFilter(c)}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-bold transition-colors ${
                counterFilter === c
                  ? 'bg-gradient-to-r from-[#A85432] to-[#C97A53] text-white shadow-xs'
                  : 'text-[#6E5344] hover:text-[#2B1D16] dark:text-[#D8C4B4]'
              }`}
            >
              {c === 'ALL' ? 'All' : c}
            </button>
          ))}
        </div>
      </div>

      {/* Session List */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-[#DFC3A6] bg-[#FFFDFB] p-8 text-center text-sm text-[#6E5344] dark:border-[#6B4E35] dark:bg-[#221915] dark:text-[#CBB6A5]">
          No local conversation exchanges recorded yet. Complete a Counter Mode or Demo Mode exchange
          to see history here.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((s) => (
            <article
              key={s.id}
              className="rounded-2xl border-2 border-[#EAD8C8] bg-[#FFFDFB] p-5 dark:border-[#443228] dark:bg-[#221915] space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E5344] dark:text-[#CBB6A5]">
                <span>
                  {s.counterType} · {s.mode === 'demo' ? 'Demo' : 'Live Counter'} ·{' '}
                  {new Date(s.timestamp).toLocaleString()}
                </span>
                <span className="font-semibold text-[#9E4A2A] dark:text-[#F0B28C]">
                  {s.confirmedSentence.chosenInterpretation}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-1.5 rounded-xl bg-[#FDF2EC] p-4 dark:bg-[#2C1E17]">
                  <p className="text-xs font-bold text-[#9E4A2A] dark:text-[#F0B28C]">
                    Confirmed Signer Message
                  </p>
                  <p className="text-base font-bold text-[#2B1D16] dark:text-[#FAF3EC] trilingual-text">
                    {s.confirmedSentence.sinhala}
                  </p>
                  <p className="text-base font-bold text-[#2B1D16] dark:text-[#FAF3EC] trilingual-text">
                    {s.confirmedSentence.tamil}
                  </p>
                  <p className="text-sm text-[#5A4033] dark:text-[#DFC8B7]">
                    {s.confirmedSentence.english}
                  </p>
                </div>

                {s.simplifiedReply && (
                  <div className="space-y-1.5 rounded-xl bg-[#FAF0E4] p-4 dark:bg-[#291E15]">
                    <p className="text-xs font-bold text-[#8C5220] dark:text-[#E7B68A]">
                      Staff Reply (
                      {s.simplifiedReply.icons
                        .map((k) => REPLY_ICON_LABELS[k]?.english || k)
                        .join(', ')}
                      )
                    </p>
                    <p className="text-base font-bold text-[#2B1D16] dark:text-[#FAF3EC] trilingual-text">
                      {s.simplifiedReply.sinhala}
                    </p>
                    <p className="text-base font-bold text-[#2B1D16] dark:text-[#FAF3EC] trilingual-text">
                      {s.simplifiedReply.tamil}
                    </p>
                    <p className="text-sm text-[#5A4033] dark:text-[#DFC8B7]">
                      {s.simplifiedReply.english}
                    </p>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
