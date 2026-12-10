import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, XCircle } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { UILanguage } from '../agents/prompts';
import { WebcamSignCapture } from '../components/WebcamSignCapture';
import { getUIStrings } from '../i18n/translations';
import { classifySignSequence, type RecognitionCandidate } from '../recognition/dtwKnn';
import {
  saveSelfTestTrial,
  type EnrolledSample,
  type PhraseMetadata,
  type SelfTestTrial,
} from '../storage/indexedDb';

interface SelfTestScreenProps {
  uiLang: UILanguage;
  phrases: PhraseMetadata[];
  samples: EnrolledSample[];
  trials: SelfTestTrial[];
  onRefreshData: () => Promise<void>;
}

const SKIN_TONE_BAR_COLORS = [
  '#E0A47E',
  '#C97A53',
  '#A85432',
  '#D68E73',
  '#B8744B',
  '#8C4227',
];

export function SelfTestScreen({
  uiLang,
  phrases,
  samples,
  trials,
  onRefreshData,
}: SelfTestScreenProps) {
  const t = getUIStrings(uiLang);

  const enrolledPhrases = useMemo(
    () => phrases.filter((p) => samples.some((s) => s.phraseId === p.id)),
    [phrases, samples]
  );

  const [targetPhraseId, setTargetPhraseId] = useState<string>(
    enrolledPhrases[0]?.id || phrases[0]?.id || 'pain'
  );
  const [lastTop3, setLastTop3] = useState<RecognitionCandidate[]>([]);

  const phraseNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of phrases) {
      map.set(p.id, p.english);
    }
    return map;
  }, [phrases]);

  const handleCaptured = (frames: number[][]) => {
    const top3 = classifySignSequence(frames, samples, phrases, 3);
    setLastTop3(top3);
  };

  const handleMarkTrial = async (isCorrect: boolean) => {
    const top = lastTop3[0];
    await saveSelfTestTrial({
      id: `trial_${Date.now()}`,
      timestamp: new Date().toISOString(),
      targetPhraseId,
      predictedPhraseId: top ? top.phrase.id : null,
      confidence: top ? top.confidence : 0,
      isCorrect,
    });
    setLastTop3([]);
    await onRefreshData();
  };

  const chartData = useMemo(() => {
    const stats = new Map<string, { total: number; correct: number }>();
    for (const tr of trials) {
      const prev = stats.get(tr.targetPhraseId) || { total: 0, correct: 0 };
      prev.total += 1;
      if (tr.isCorrect) prev.correct += 1;
      stats.set(tr.targetPhraseId, prev);
    }
    return phrases
      .filter((p) => stats.has(p.id))
      .map((p) => {
        const s = stats.get(p.id)!;
        return {
          phrase: p.english,
          accuracy: Math.round((s.correct / s.total) * 100),
          trials: s.total,
          correct: s.correct,
        };
      });
  }, [trials, phrases]);

  const overallAccuracy = useMemo(() => {
    if (trials.length === 0) return 0;
    const correct = trials.filter((tr) => tr.isCorrect).length;
    return Math.round((correct / trials.length) * 100);
  }, [trials]);

  const handleExportCsv = () => {
    const header = 'id,timestamp,targetPhraseId,predictedPhraseId,confidence,isCorrect\n';
    const rows = trials
      .map(
        (tr) =>
          `${tr.id},${tr.timestamp},${tr.targetPhraseId},${tr.predictedPhraseId ?? ''},${tr.confidence.toFixed(
            4
          )},${tr.isCorrect}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `slsl-bridge-selftest-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-[#EBC89A] bg-gradient-to-r from-[#FFF5E6] to-[#FDF0E6] px-5 py-4 dark:border-[#78542C] dark:from-[#2C2014] dark:to-[#2C1E17]">
        <div className="flex items-center gap-3">
          <AlertCircle className="h-5 w-5 text-[#A65E18] dark:text-[#F4B878] shrink-0" />
          <div>
            <p className="text-base font-bold text-[#6E4114] dark:text-[#F4D098]">
              {t.selfTestBanner}
            </p>
            <p className="text-xs text-[#8C5620] dark:text-[#E5C08D]">
              Practice accuracy check using your saved sign recordings only.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={trials.length === 0}
          onClick={handleExportCsv}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border-2 border-[#DFB98A] bg-[#FFFDFB] px-4 py-2 text-sm font-bold text-[#6E4114] hover:bg-[#FCE6C5] disabled:opacity-50 dark:border-[#78542C] dark:bg-[#221915] dark:text-[#F4D098]"
        >
          <Download className="h-4 w-4" />
          Download Report ({trials.length})
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Live Test Runner */}
        <section className="lg:col-span-6 space-y-4 rounded-3xl border-2 border-[#E2BFA7] bg-[#FFFDFB] p-5 sm:p-6 dark:border-[#6B4837] dark:bg-[#221915]">
          <h2 className="text-xl font-bold text-[#2B1D16] dark:text-[#FAF3EC]">
            Run Recognition Practice
          </h2>

          <div>
            <label className="block text-sm font-bold text-[#5A4033] dark:text-[#D8C4B4] mb-1.5">
              Target Phrase Being Signed
            </label>
            <select
              value={targetPhraseId}
              onChange={(e) => setTargetPhraseId(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-[#EAD8C8] bg-[#FBF6F1] px-3 text-base font-semibold text-[#2B1D16] dark:border-[#443228] dark:bg-[#2D211B] dark:text-[#FAF3EC]"
            >
              {(enrolledPhrases.length > 0 ? enrolledPhrases : phrases).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.english} ({p.sinhala} · {p.tamil})
                </option>
              ))}
            </select>
          </div>

          <WebcamSignCapture
            onSequenceCaptured={handleCaptured}
            disabled={samples.length === 0}
            autoTriggerDefault={true}
            holdLabel={t.holdToSign}
            startLabel="Record Test Sign"
            stopLabel="Stop & Score"
          />

          {lastTop3.length > 0 && (
            <div className="space-y-3 rounded-2xl border-2 border-[#E2BFA7] bg-[#FDF2EC] p-4 dark:border-[#6B4837] dark:bg-[#2C1E17]">
              <p className="text-sm font-bold text-[#2B1D16] dark:text-[#FAF3EC]">
                Top 3 Matches
              </p>
              <div className="space-y-1.5">
                {lastTop3.map((c, idx) => (
                  <div
                    key={c.phrase.id}
                    className="flex items-center justify-between text-sm font-semibold"
                  >
                    <span className="text-[#2B1D16] dark:text-[#FAF3EC]">
                      #{idx + 1} {c.phrase.english}
                    </span>
                    <span className="tabular-nums font-extrabold text-[#9E4A2A] dark:text-[#F0B28C]">
                      {Math.round(c.confidence * 100)}%
                    </span>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleMarkTrial(true)}
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#3D6B48] px-4 py-2 text-sm font-bold text-white hover:bg-[#31583B]"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Mark Correct
                </button>
                <button
                  type="button"
                  onClick={() => handleMarkTrial(false)}
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#B43F49] px-4 py-2 text-sm font-bold text-white hover:bg-[#963039]"
                >
                  <XCircle className="h-4 w-4" />
                  Mark Incorrect
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Chart & Metrics */}
        <section className="lg:col-span-6 space-y-5 rounded-3xl border-2 border-[#DFC3A6] bg-[#FFFDFB] p-5 sm:p-6 dark:border-[#6B4E35] dark:bg-[#221915]">
          <div className="flex items-center justify-between border-b border-[#EAD8C8] pb-4 dark:border-[#443228]">
            <div>
              <h2 className="text-xl font-bold text-[#2B1D16] dark:text-[#FAF3EC]">
                Accuracy Per Phrase
              </h2>
              <p className="text-xs text-[#6E5344] dark:text-[#CBB6A5] mt-0.5">
                Based on {trials.length} logged practice checks
              </p>
            </div>
            <div className="text-right">
              <p className="tabular-nums text-3xl font-extrabold text-[#9E4A2A] dark:text-[#F0B28C]">
                {overallAccuracy}%
              </p>
              <p className="text-xs font-semibold text-[#6E5344] dark:text-[#CBB6A5]">
                Overall Accuracy
              </p>
            </div>
          </div>

          {chartData.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-2xl border border-dashed border-[#DFC3A6] bg-[#FAF0E4]/65 p-6 text-center text-sm text-[#6E5344] dark:border-[#6B4E35] dark:bg-[#291E15] dark:text-[#D8C4B4]">
              No practice checks logged yet. Record a sign and mark it Correct or Incorrect to plot
              accuracy.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                  <XAxis dataKey="phrase" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(value: unknown) => [`${value}%`, 'Accuracy']} />
                  <Bar dataKey="accuracy" radius={[8, 8, 0, 0]}>
                    {chartData.map((entry, idx) => (
                      <Cell
                        key={entry.phrase}
                        fill={SKIN_TONE_BAR_COLORS[idx % SKIN_TONE_BAR_COLORS.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {trials.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#EAD8C8] text-xs font-bold text-[#6E5344] dark:border-[#443228] dark:text-[#CBB6A5]">
                    <th className="py-2 pr-3">Target</th>
                    <th className="py-2 pr-3">Matched</th>
                    <th className="py-2 pr-3 text-right">Match</th>
                    <th className="py-2 text-right">Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3E6DA] dark:divide-[#443228]">
                  {trials.slice(0, 8).map((tr) => (
                    <tr key={tr.id}>
                      <td className="py-2 pr-3 font-semibold text-[#2B1D16] dark:text-[#FAF3EC]">
                        {phraseNameMap.get(tr.targetPhraseId) || tr.targetPhraseId}
                      </td>
                      <td className="py-2 pr-3 text-[#6E5344] dark:text-[#D8C4B4]">
                        {tr.predictedPhraseId
                          ? phraseNameMap.get(tr.predictedPhraseId) || tr.predictedPhraseId
                          : '—'}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {Math.round(tr.confidence * 100)}%
                      </td>
                      <td
                        className={`py-2 text-right font-bold ${
                          tr.isCorrect
                            ? 'text-[#3D6B48] dark:text-[#98CFA2]'
                            : 'text-[#A83842] dark:text-[#F29BA3]'
                        }`}
                      >
                        {tr.isCorrect ? 'Correct' : 'Incorrect'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
