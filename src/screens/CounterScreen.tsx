import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Volume2,
  X,
} from 'lucide-react';
import type {
  ContextAgentOutput,
  CounterType,
  PhraseCandidateInput,
  ReplyAgentOutput,
  UILanguage,
} from '../agents/prompts';
import {
  CONFIDENCE_THRESHOLD,
  orchestrateSignToStaff,
  orchestrateStaffReply,
} from '../agents/orchestrator';
import { ActionIconCard } from '../components/ActionIconCard';
import { WebcamSignCapture } from '../components/WebcamSignCapture';
import { COUNTER_LABELS, getUIStrings } from '../i18n/translations';
import { classifySignSequence, type RecognitionCandidate } from '../recognition/dtwKnn';
import {
  isSpeechRecognitionSupported,
  resolveBestVoice,
  speakSentence,
  startStaffSpeechRecognition,
  type SpeechLangCode,
  type SpeechRecognizerHandle,
} from '../speech/webSpeech';
import {
  saveSession,
  type EnrolledSample,
  type PhraseMetadata,
} from '../storage/indexedDb';
import type { AppRoute } from './HomeScreen';

interface CounterScreenProps {
  uiLang: UILanguage;
  counterType: CounterType;
  onChangeCounterType: (c: CounterType) => void;
  phrases: PhraseMetadata[];
  samples: EnrolledSample[];
  onNavigate: (route: AppRoute) => void;
  onSessionSaved: () => Promise<void>;
}

export function CounterScreen({
  uiLang,
  counterType,
  onChangeCounterType,
  phrases,
  samples,
  onNavigate,
  onSessionSaved,
}: CounterScreenProps) {
  const t = getUIStrings(uiLang);

  // Deaf side state
  const [candidates, setCandidates] = useState<RecognitionCandidate[]>([]);
  const [selectedCandidateIdx, setSelectedCandidateIdx] = useState<number>(0);
  const [chainedPhrases, setChainedPhrases] = useState<PhraseCandidateInput[]>([]);
  const [repeatGateMsg, setRepeatGateMsg] = useState<ContextAgentOutput | null>(null);
  const [isProcessingSign, setIsProcessingSign] = useState<boolean>(false);

  // Staff side state (strictly gated behind confirmation)
  const [confirmedOutput, setConfirmedOutput] = useState<
    (ContextAgentOutput & { source: 'gemini' | 'fallback' | 'repeat-gate'; warning?: string }) | null
  >(null);
  const [spokenLang, setSpokenLang] = useState<SpeechLangCode>(
    uiLang === 'ta' ? 'ta-LK' : 'si-LK'
  );
  const [voiceWarning, setVoiceWarning] = useState<string | null>(null);

  // Staff reply state
  const [replyTranscript, setReplyTranscript] = useState<string>('');
  const [isListening, setIsListening] = useState<boolean>(false);
  const [micLang, setMicLang] = useState<SpeechLangCode>('en-US');
  const [micError, setMicError] = useState<string | null>(null);
  const [recognizerRef, setRecognizerRef] = useState<SpeechRecognizerHandle | null>(null);
  const [isProcessingReply, setIsProcessingReply] = useState<boolean>(false);
  const [replyOutput, setReplyOutput] = useState<
    (ReplyAgentOutput & { source: 'gemini' | 'fallback'; warning?: string }) | null
  >(null);

  useEffect(() => {
    const checkVoice = () => {
      const res = resolveBestVoice(spokenLang);
      setVoiceWarning(res.warning);
    };
    checkVoice();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener('voiceschanged', checkVoice);
      return () => {
        window.speechSynthesis.removeEventListener('voiceschanged', checkVoice);
      };
    }
  }, [spokenLang]);

  const handleSequenceCaptured = useCallback(
    (frames: number[][]) => {
      setRepeatGateMsg(null);
      const top3 = classifySignSequence(frames, samples, phrases, 3);
      setCandidates(top3);
      setSelectedCandidateIdx(0);

      if (top3.length > 0 && top3[0].confidence < CONFIDENCE_THRESHOLD) {
        orchestrateSignToStaff(
          top3.map((c) => ({
            phraseId: c.phrase.id,
            english: c.phrase.english,
            sinhala: c.phrase.sinhala,
            tamil: c.phrase.tamil,
            confidence: c.confidence,
          })),
          counterType,
          phrases
        ).then((res) => {
          if (res.status === 'repeat_required') {
            setRepeatGateMsg(res.output);
          }
        });
      }
    },
    [samples, phrases, counterType]
  );

  const handleAddToChain = () => {
    const picked = candidates[selectedCandidateIdx];
    if (!picked) return;
    setChainedPhrases((prev) => [
      ...prev,
      {
        phraseId: picked.phrase.id,
        english: picked.phrase.english,
        sinhala: picked.phrase.sinhala,
        tamil: picked.phrase.tamil,
        confidence: picked.confidence,
      },
    ]);
    setCandidates([]);
    setRepeatGateMsg(null);
  };

  const handleConfirmYes = async () => {
    const picked = candidates[selectedCandidateIdx];
    const finalList: PhraseCandidateInput[] = [...chainedPhrases];
    if (picked) {
      finalList.push({
        phraseId: picked.phrase.id,
        english: picked.phrase.english,
        sinhala: picked.phrase.sinhala,
        tamil: picked.phrase.tamil,
        confidence: picked.confidence,
      });
    }
    if (finalList.length === 0) return;

    setIsProcessingSign(true);
    setRepeatGateMsg(null);
    try {
      const result = await orchestrateSignToStaff(finalList, counterType, phrases, {
        bypassConfidenceGate: true,
      });
      setConfirmedOutput({
        ...result.output,
        source: result.source,
        warning: result.warning,
      });

      const textToSpeak =
        spokenLang === 'si-LK'
          ? result.output.sinhala
          : spokenLang === 'ta-LK'
          ? result.output.tamil
          : result.output.english;
      const speechRes = speakSentence(textToSpeak, spokenLang);
      setVoiceWarning(speechRes.resolution.warning);

      setCandidates([]);
      setChainedPhrases([]);
    } finally {
      setIsProcessingSign(false);
    }
  };

  const handleConfirmNo = () => {
    setCandidates([]);
    setRepeatGateMsg(null);
    setSelectedCandidateIdx(0);
  };

  const handleSpeak = (lang: SpeechLangCode) => {
    setSpokenLang(lang);
    if (!confirmedOutput) return;
    const text =
      lang === 'si-LK'
        ? confirmedOutput.sinhala
        : lang === 'ta-LK'
        ? confirmedOutput.tamil
        : confirmedOutput.english;
    const res = speakSentence(text, lang);
    setVoiceWarning(res.resolution.warning);
  };

  const handleToggleVoiceReply = () => {
    if (isListening && recognizerRef) {
      recognizerRef.stop();
      setIsListening(false);
      return;
    }
    setMicError(null);
    setIsListening(true);
    const handle = startStaffSpeechRecognition(micLang, {
      onTranscript: (text) => {
        setReplyTranscript((prev) => (prev ? `${prev} ${text}` : text));
      },
      onError: (msg) => {
        setMicError(msg);
      },
      onEnd: () => {
        setIsListening(false);
        setRecognizerRef(null);
      },
    });
    setRecognizerRef(handle);
  };

  const handleSendReply = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = replyTranscript.trim();
    if (!text) return;

    setIsProcessingReply(true);
    try {
      const res = await orchestrateStaffReply(text, counterType);
      const replyData = {
        ...res.output,
        source: res.source,
        warning: res.warning,
      };
      setReplyOutput(replyData);

      if (confirmedOutput) {
        await saveSession({
          id: `session_${Date.now()}`,
          timestamp: new Date().toISOString(),
          counterType,
          mode: 'live',
          recognizedPhrases: [
            {
              phraseId: confirmedOutput.chosenInterpretation,
              english: confirmedOutput.chosenInterpretation,
              confidence: 1,
            },
          ],
          confirmedSentence: confirmedOutput,
          staffReplyTranscript: text,
          simplifiedReply: replyData,
        });
        await onSessionSaved();
      }
      setReplyTranscript('');
    } finally {
      setIsProcessingReply(false);
    }
  };

  const handleResetTurn = () => {
    setCandidates([]);
    setChainedPhrases([]);
    setRepeatGateMsg(null);
    setConfirmedOutput(null);
    setReplyOutput(null);
    setReplyTranscript('');
    setMicError(null);
  };

  const counterLabel = COUNTER_LABELS[counterType];

  return (
    <div className="space-y-4">
      {/* Compact Counter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#EAD8C8] bg-gradient-to-r from-[#FDF2EC] via-[#FFFDFB] to-[#FCF5E8] px-4 py-3 dark:border-[#443228] dark:from-[#261B16] dark:via-[#221915] dark:to-[#2B2113]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-[#2B1D16] dark:text-[#FAF3EC]">
            {counterLabel.english} · {counterLabel.sinhala} · {counterLabel.tamil}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select counter type"
            value={counterType}
            onChange={(e) => onChangeCounterType(e.target.value as CounterType)}
            className="min-h-[40px] rounded-xl border border-[#DFC3A6] bg-[#FFFDFB] px-3 text-sm font-semibold text-[#2B1D16] dark:border-[#574033] dark:bg-[#2D211B] dark:text-[#FAF3EC]"
          >
            <option value="Hospital">Hospital</option>
            <option value="Police">Police</option>
            <option value="Bank">Bank</option>
            <option value="Government">Government</option>
          </select>
          <button
            type="button"
            onClick={handleResetTurn}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#DFC3A6] bg-[#FFFDFB] px-3 py-1.5 text-sm font-semibold text-[#5E4436] hover:bg-[#F5E9DE] dark:border-[#574033] dark:bg-[#2D211B] dark:text-[#E5D3C4] dark:hover:bg-[#3B2B23]"
          >
            <RotateCcw className="h-4 w-4" />
            {t.clearTurn}
          </button>
        </div>
      </div>

      {/* Split Screen: Portrait Stacked, Landscape Side-by-Side */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-start">
        {/* LEFT / TOP: DEAF SIGNER SIDE */}
        <section className="space-y-4 rounded-3xl border-2 border-[#E2BFA7] bg-[#FFFDFB] p-4 sm:p-6 shadow-xs dark:border-[#6B4837] dark:bg-[#221915]">
          <div className="flex items-center justify-between border-b border-[#EAD8C8] pb-3 dark:border-[#443228]">
            <h2 className="text-xl font-extrabold text-[#8C3F23] dark:text-[#F0B28C]">
              {t.deafSideTitle}
            </h2>
            <span className="tabular-nums text-xs font-semibold text-[#6E5344] dark:text-[#CBB6A5]">
              {samples.length} saved recordings
            </span>
          </div>

          {/* Incoming Staff Reply for Deaf User (Icons + Simple Trilingual Text) */}
          {replyOutput && (
            <div className="space-y-4 rounded-2xl border-2 border-[#E7BCA7] bg-gradient-to-br from-[#FDF2EA] to-[#FAF0E6] p-4 dark:border-[#784934] dark:from-[#2C1E17] dark:to-[#281C16]">
              <p className="text-xs font-bold tracking-wide text-[#9E4A2A] dark:text-[#F0B28C]">
                Staff Reply · කාර්ය මණ්ඩල පිළිතුර · ஊழியர் பதில்
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {replyOutput.icons.map((iconKey) => (
                  <ActionIconCard key={iconKey} iconKey={iconKey} />
                ))}
              </div>

              <div className="space-y-2 rounded-xl bg-[#FFFDFB] p-4 border border-[#EAD8C8] dark:bg-[#1E1612] dark:border-[#443228]">
                <p className="text-lg font-bold text-[#2B1D16] dark:text-[#FAF3EC] trilingual-text">
                  {replyOutput.sinhala}
                </p>
                <p className="text-lg font-bold text-[#2B1D16] dark:text-[#FAF3EC] trilingual-text">
                  {replyOutput.tamil}
                </p>
                <p className="text-base font-semibold text-[#5A4033] dark:text-[#DFC8B7]">
                  {replyOutput.english}
                </p>
                {replyOutput.warning && (
                  <p className="text-xs text-[#9E5E18] dark:text-[#F4B878]">{replyOutput.warning}</p>
                )}
              </div>
            </div>
          )}

          {samples.length === 0 ? (
            <div className="rounded-2xl border-2 border-[#EBC89A] bg-[#FFF5E6] p-5 text-[#2B1D16] dark:border-[#78542C] dark:bg-[#2C2014] dark:text-[#F4D098]">
              <p className="text-base font-bold">No saved signs found on this device yet.</p>
              <p className="mt-1 text-sm text-[#6E4718] dark:text-[#E5C08D]">
                Live recognition matches against your saved SLSL signs. Record at least 1 phrase
                first or open the Hospital Demo to try the full experience.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('enrol')}
                  className="min-h-[44px] rounded-xl bg-gradient-to-r from-[#A85432] to-[#C97A53] px-4 py-2 text-sm font-bold text-white hover:opacity-95"
                >
                  {t.enrolSigns}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('demo')}
                  className="min-h-[44px] rounded-xl border border-[#DFB98A] bg-[#FFFDFB] px-4 py-2 text-sm font-bold text-[#6E4718] hover:bg-[#FCE6C5] dark:border-[#78542C] dark:bg-[#221915] dark:text-[#F4D098]"
                >
                  {t.tryDemo}
                </button>
              </div>
            </div>
          ) : null}

          <WebcamSignCapture
            onSequenceCaptured={handleSequenceCaptured}
            disabled={isProcessingSign}
            autoTriggerDefault={true}
            holdLabel={t.holdToSign}
            startLabel={t.startSigning}
            stopLabel={t.stopSigning}
          />

          {/* Chained Phrase Sequence */}
          {chainedPhrases.length > 0 && (
            <div className="rounded-2xl border-2 border-[#DFC3A6] bg-[#FAF0E4] px-4 py-3 dark:border-[#6B4E35] dark:bg-[#291E15]">
              <p className="text-xs font-bold text-[#8C5220] dark:text-[#E7B68A]">
                Signed Sequence Ready to Confirm:
              </p>
              <p className="mt-1 text-base font-bold text-[#2B1D16] dark:text-[#FAF3EC]">
                {chainedPhrases.map((p) => p.english).join(' + ')}
              </p>
            </div>
          )}

          {/* Repeat Gate Alert (< 0.6 confidence) */}
          {repeatGateMsg && (
            <div className="rounded-2xl border-2 border-[#EBC89A] bg-[#FFF5E6] p-4 dark:border-[#78542C] dark:bg-[#2C2014]">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="h-5 w-5 text-[#A65E18] dark:text-[#F4B878] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#6E4114] dark:text-[#F4D098]">
                    {repeatGateMsg.english}
                  </p>
                  <p className="text-sm font-semibold text-[#7A4A1A] dark:text-[#E5C08D] trilingual-text">
                    {repeatGateMsg.sinhala}
                  </p>
                  <p className="text-sm font-semibold text-[#7A4A1A] dark:text-[#E5C08D] trilingual-text">
                    {repeatGateMsg.tamil}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Top 3 Candidates + Confirmation Gate */}
          {(candidates.length > 0 || chainedPhrases.length > 0) && (
            <div className="space-y-3 rounded-2xl border-2 border-[#E2BFA7] bg-[#FDF2EC] p-4 dark:border-[#6B4837] dark:bg-[#2C1E17]">
              {candidates.length > 0 && (
                <>
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold text-[#2B1D16] dark:text-[#FAF3EC]">
                      Top Matches (Select & Confirm)
                    </p>
                    <button
                      type="button"
                      onClick={handleAddToChain}
                      className="text-xs font-bold text-[#9E4A2A] hover:underline dark:text-[#F0B28C]"
                    >
                      + Add to sequence
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2">
                    {candidates.map((c, idx) => {
                      const active = idx === selectedCandidateIdx;
                      return (
                        <button
                          key={c.phrase.id}
                          type="button"
                          onClick={() => setSelectedCandidateIdx(idx)}
                          className={`min-h-[56px] flex items-center justify-between gap-3 rounded-xl border-2 p-3 text-left transition-all ${
                            active
                              ? 'border-[#A85432] bg-[#FFFDFB] shadow-xs dark:border-[#E89970] dark:bg-[#221915]'
                              : 'border-[#EAD8C8] bg-[#FFFDFB]/80 hover:bg-[#FFFDFB] dark:border-[#443228] dark:bg-[#221915]/70'
                          }`}
                        >
                          <div>
                            <p className="text-base font-bold text-[#2B1D16] dark:text-[#FAF3EC]">
                              {c.phrase.english}
                            </p>
                            <p className="text-sm text-[#6E5344] dark:text-[#D8C4B4]">
                              {c.phrase.sinhala} · {c.phrase.tamil}
                            </p>
                          </div>
                          <span
                            className={`tabular-nums text-sm font-extrabold ${
                              c.confidence >= CONFIDENCE_THRESHOLD
                                ? 'text-[#3D6B48] dark:text-[#98CFA2]'
                                : 'text-[#A65E18] dark:text-[#F4B878]'
                            }`}
                          >
                            {Math.round(c.confidence * 100)}%
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  disabled={isProcessingSign}
                  onClick={handleConfirmYes}
                  className="min-h-[56px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#3D6B48] px-5 py-3 text-base font-bold text-white shadow-xs hover:bg-[#31583B] disabled:opacity-50"
                >
                  <Check className="h-5 w-5" />
                  {isProcessingSign ? 'Translating...' : t.confirmYes}
                </button>
                <button
                  type="button"
                  disabled={isProcessingSign}
                  onClick={handleConfirmNo}
                  className="min-h-[56px] inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#E8B5B8] bg-[#FDF0F0] px-5 py-3 text-base font-bold text-[#A83842] hover:bg-[#FAD9DC] dark:border-[#78383E] dark:bg-[#30181A] dark:text-[#F29BA3] dark:hover:bg-[#452125]"
                >
                  <X className="h-5 w-5" />
                  {t.confirmNo}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT / BOTTOM: COUNTER STAFF SIDE */}
        <section className="space-y-5 rounded-3xl border-2 border-[#DFC3A6] bg-[#FFFDFB] p-4 sm:p-6 shadow-xs dark:border-[#6B4E35] dark:bg-[#221915]">
          <div className="flex items-center justify-between border-b border-[#EAD8C8] pb-3 dark:border-[#443228]">
            <h2 className="text-xl font-extrabold text-[#7A4414] dark:text-[#F4B878]">
              {t.staffSideTitle}
            </h2>
            <span className="text-xs font-semibold text-[#6E5344] dark:text-[#CBB6A5]">
              {confirmedOutput
                ? confirmedOutput.source === 'gemini'
                  ? 'Smart Translation'
                  : 'Offline Phrase'
                : 'Waiting for confirmation'}
            </span>
          </div>

          {voiceWarning && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#EBC89A] bg-[#FFF5E6] p-3 text-xs text-[#6E4114] dark:border-[#78542C] dark:bg-[#2C2014] dark:text-[#F4D098]">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#A65E18] dark:text-[#F4B878]" />
              <span>{voiceWarning}</span>
            </div>
          )}

          {/* Confirmed Sentence Display (Trilingual Simultaneous) */}
          {!confirmedOutput ? (
            <div className="flex min-h-[180px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#DFC3A6] bg-[#FAF0E4]/65 p-6 text-center dark:border-[#6B4E35] dark:bg-[#291E15]/60">
              <p className="text-base font-semibold text-[#6E5344] dark:text-[#D8C4B4] max-w-sm">
                {t.nothingSentYet}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-3 rounded-2xl border-2 border-[#DFC3A6] bg-gradient-to-br from-[#FAF0E4] to-[#FDF2EC] p-5 dark:border-[#6B4E35] dark:from-[#291E15] dark:to-[#2C1E17]">
                <p className="text-xs font-bold text-[#8C5220] dark:text-[#F0B28C]">
                  {confirmedOutput.chosenInterpretation}
                </p>

                <div className="space-y-3">
                  <div>
                    <span className="text-xs font-bold text-[#6E5344] dark:text-[#CBB6A5]">
                      සිංහල (Sinhala)
                    </span>
                    <p className="text-xl sm:text-2xl font-bold text-[#2B1D16] dark:text-[#FAF3EC] trilingual-text">
                      {confirmedOutput.sinhala}
                    </p>
                  </div>

                  <div className="border-t border-[#DFC3A6]/80 pt-3 dark:border-[#574033]">
                    <span className="text-xs font-bold text-[#6E5344] dark:text-[#CBB6A5]">
                      தமிழ் (Tamil)
                    </span>
                    <p className="text-xl sm:text-2xl font-bold text-[#2B1D16] dark:text-[#FAF3EC] trilingual-text">
                      {confirmedOutput.tamil}
                    </p>
                  </div>

                  <div className="border-t border-[#DFC3A6]/80 pt-3 dark:border-[#574033]">
                    <span className="text-xs font-bold text-[#6E5344] dark:text-[#CBB6A5]">
                      English
                    </span>
                    <p className="text-lg font-bold text-[#4A3326] dark:text-[#F2E4D8]">
                      {confirmedOutput.english}
                    </p>
                  </div>
                </div>

                {confirmedOutput.warning && (
                  <p className="text-xs text-[#9E5E18] dark:text-[#F4B878]">
                    {confirmedOutput.warning}
                  </p>
                )}
              </div>

              {/* Speech Output Controls */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleSpeak('si-LK')}
                  className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all ${
                    spokenLang === 'si-LK'
                      ? 'bg-gradient-to-r from-[#A85432] to-[#C97A53] text-white shadow-xs'
                      : 'border border-[#EAD8C8] bg-[#FBF6F1] text-[#4A3326] hover:bg-[#F3E6DA] dark:border-[#443228] dark:bg-[#2D211B] dark:text-[#FAF3EC]'
                  }`}
                >
                  <Volume2 className="h-4 w-4" />
                  Speak සිංහල
                </button>
                <button
                  type="button"
                  onClick={() => handleSpeak('ta-LK')}
                  className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all ${
                    spokenLang === 'ta-LK'
                      ? 'bg-gradient-to-r from-[#A85432] to-[#C97A53] text-white shadow-xs'
                      : 'border border-[#EAD8C8] bg-[#FBF6F1] text-[#4A3326] hover:bg-[#F3E6DA] dark:border-[#443228] dark:bg-[#2D211B] dark:text-[#FAF3EC]'
                  }`}
                >
                  <Volume2 className="h-4 w-4" />
                  Speak தமிழ்
                </button>
                <button
                  type="button"
                  onClick={() => handleSpeak('en-US')}
                  className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all ${
                    spokenLang === 'en-US'
                      ? 'bg-gradient-to-r from-[#A85432] to-[#C97A53] text-white shadow-xs'
                      : 'border border-[#EAD8C8] bg-[#FBF6F1] text-[#4A3326] hover:bg-[#F3E6DA] dark:border-[#443228] dark:bg-[#2D211B] dark:text-[#FAF3EC]'
                  }`}
                >
                  <Volume2 className="h-4 w-4" />
                  Speak English
                </button>
              </div>
            </div>
          )}

          {/* Staff Reply Input (Voice + Typed Fallback) */}
          <div className="space-y-3 border-t border-[#EAD8C8] pt-5 dark:border-[#443228]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#2B1D16] dark:text-[#FAF3EC]">
                Staff Reply to Signer
              </h3>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Microphone recognition language"
                  value={micLang}
                  onChange={(e) => setMicLang(e.target.value as SpeechLangCode)}
                  className="min-h-[40px] rounded-xl border border-[#EAD8C8] bg-[#FBF6F1] px-2.5 text-xs font-semibold text-[#2B1D16] dark:border-[#443228] dark:bg-[#2D211B] dark:text-[#FAF3EC]"
                >
                  <option value="en-US">Mic: English</option>
                  <option value="si-LK">Mic: සිංහල</option>
                  <option value="ta-LK">Mic: தமிழ்</option>
                </select>
                <button
                  type="button"
                  onClick={handleToggleVoiceReply}
                  className={`min-h-[44px] inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all whitespace-nowrap ${
                    isListening
                      ? 'bg-[#B43F49] text-white hover:bg-[#963039]'
                      : 'bg-gradient-to-r from-[#8C4227] to-[#B85D38] text-white hover:opacity-95'
                  }`}
                >
                  {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  {isListening ? 'Listening... Stop' : t.replyByVoice}
                </button>
              </div>
            </div>

            {!isSpeechRecognitionSupported() && (
              <p className="text-xs text-[#6E5344] dark:text-[#CBB6A5]">
                Browser voice input is unavailable here — use the text box below.
              </p>
            )}

            {micError && (
              <p className="rounded-xl border border-[#E8B5B8] bg-[#FDF0F0] px-3 py-2 text-xs font-medium text-[#A83842] dark:border-[#78383E] dark:bg-[#30181A] dark:text-[#F29BA3]">
                {micError}
              </p>
            )}

            <form onSubmit={handleSendReply} className="space-y-3">
              <textarea
                rows={3}
                value={replyTranscript}
                onChange={(e) => setReplyTranscript(e.target.value)}
                placeholder={t.replyPlaceholder}
                className="w-full rounded-2xl border border-[#DFC3A6] bg-[#FBF6F1] p-3 text-base text-[#2B1D16] placeholder:text-[#9A7F6E] focus:border-[#A85432] focus:outline-none dark:border-[#574033] dark:bg-[#2D211B] dark:text-[#FAF3EC]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Please sit and wait, doctor will see you soon.',
                    'Please show your NIC and sign here.',
                    'Pay Rs. 500 at counter 2.',
                  ].map((quick) => (
                    <button
                      key={quick}
                      type="button"
                      onClick={() => setReplyTranscript(quick)}
                      className="rounded-lg border border-[#E2C9B6] bg-[#F7ECE3] px-2.5 py-1.5 text-xs font-semibold text-[#6E3D23] hover:bg-[#EFE0D3] dark:border-[#574033] dark:bg-[#2D211B] dark:text-[#E5D3C4]"
                    >
                      {quick}
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={!replyTranscript.trim() || isProcessingReply}
                  className="min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#9E4A2A] to-[#C97A53] px-5 py-2.5 text-sm font-bold text-white shadow-xs hover:opacity-95 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  {isProcessingReply ? 'Simplifying...' : t.sendReply}
                </button>
              </div>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
