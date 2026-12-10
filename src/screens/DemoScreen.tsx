import { useEffect, useState } from 'react';
import {
  Building2,
  Check,
  Hospital,
  Landmark,
  Play,
  RotateCcw,
  Send,
  Shield,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type {
  ContextAgentOutput,
  CounterType,
  PhraseCandidateInput,
  ReplyAgentOutput,
  UILanguage,
} from '../agents/prompts';
import { orchestrateSignToStaff, orchestrateStaffReply } from '../agents/orchestrator';
import { ActionIconCard } from '../components/ActionIconCard';
import { COUNTER_LABELS, getUIStrings } from '../i18n/translations';
import { speakSentence, type SpeechLangCode } from '../speech/webSpeech';
import { saveSession, type PhraseMetadata } from '../storage/indexedDb';

interface DemoScreenProps {
  uiLang: UILanguage;
  counterType: CounterType;
  onChangeCounterType: (counter: CounterType) => void;
  phrases: PhraseMetadata[];
  onSessionSaved: () => Promise<void>;
}

interface DemoScenario {
  counterType: CounterType;
  Icon: typeof Hospital;
  deafRoleLabel: string;
  staffRoleLabel: string;
  candidates: PhraseCandidateInput[];
  defaultStaffReply: string;
  quickReplies: string[];
}

const DEMO_SCENARIOS: Record<CounterType, DemoScenario> = {
  Hospital: {
    counterType: 'Hospital',
    Icon: Hospital,
    deafRoleLabel: 'Hospital OPD Patient',
    staffRoleLabel: 'OPD Nurse',
    candidates: [
      {
        phraseId: 'pain',
        english: 'Pain',
        sinhala: 'වේදනාව',
        tamil: 'வலி',
        confidence: 0.94,
      },
      {
        phraseId: 'chest',
        english: 'Chest',
        sinhala: 'පපුව',
        tamil: 'நெஞ்சு',
        confidence: 0.91,
      },
      {
        phraseId: 'since_morning',
        english: 'Since morning',
        sinhala: 'උදේ සිට',
        tamil: 'காலையிலிருந்து',
        confidence: 0.88,
      },
    ],
    defaultStaffReply:
      'Please sit down and wait in Room 3. The doctor will examine you in 10 minutes.',
    quickReplies: [
      'Please sit down and wait in Room 3. The doctor will examine you in 10 minutes.',
      'Please drink some water and wait for the doctor.',
      'Please take this prescription to the pharmacy counter.',
    ],
  },
  Police: {
    counterType: 'Police',
    Icon: Shield,
    deafRoleLabel: 'Citizen at Police Desk',
    staffRoleLabel: 'Police Desk Officer',
    candidates: [
      {
        phraseId: 'help',
        english: 'Help',
        sinhala: 'උදව්',
        tamil: 'உதவி',
        confidence: 0.95,
      },
      {
        phraseId: 'complaint',
        english: 'Complaint',
        sinhala: 'පැමිණිල්ල',
        tamil: 'புகார்',
        confidence: 0.92,
      },
      {
        phraseId: 'form',
        english: 'Form',
        sinhala: 'පෝරමය',
        tamil: 'படிவம்',
        confidence: 0.86,
      },
    ],
    defaultStaffReply:
      'Please sit down and wait. Show your NIC documents and the officer will record your complaint.',
    quickReplies: [
      'Please sit down and wait. Show your NIC documents and the officer will record your complaint.',
      'Please sign here on the complaint form.',
      'Please wait here, a senior police officer is coming.',
    ],
  },
  Bank: {
    counterType: 'Bank',
    Icon: Landmark,
    deafRoleLabel: 'Bank Customer',
    staffRoleLabel: 'Bank Counter Officer',
    candidates: [
      {
        phraseId: 'payment',
        english: 'Payment',
        sinhala: 'ගෙවීම',
        tamil: 'கட்டணம்',
        confidence: 0.93,
      },
      {
        phraseId: 'form',
        english: 'Form',
        sinhala: 'පෝරමය',
        tamil: 'படிவம்',
        confidence: 0.89,
      },
      {
        phraseId: 'help',
        english: 'Help',
        sinhala: 'උදව්',
        tamil: 'உதவி',
        confidence: 0.87,
      },
    ],
    defaultStaffReply:
      'Please show your NIC documents, sign here on the deposit slip, and pay at Counter 2.',
    quickReplies: [
      'Please show your NIC documents, sign here on the deposit slip, and pay at Counter 2.',
      'Yes, your payment is complete. Please wait for the receipt.',
      'Please sit down while we verify your account documents.',
    ],
  },
  Government: {
    counterType: 'Government',
    Icon: Building2,
    deafRoleLabel: 'Citizen at Public Counter',
    staffRoleLabel: 'Government Counter Officer',
    candidates: [
      {
        phraseId: 'form',
        english: 'Form',
        sinhala: 'පෝරමය',
        tamil: 'படிவம்',
        confidence: 0.94,
      },
      {
        phraseId: 'payment',
        english: 'Payment',
        sinhala: 'ගෙවීම',
        tamil: 'கட்டணம்',
        confidence: 0.90,
      },
      {
        phraseId: 'since_morning',
        english: 'Since morning',
        sinhala: 'උදේ සිට',
        tamil: 'காலையிலிருந்து',
        confidence: 0.85,
      },
    ],
    defaultStaffReply:
      'Please wait in the seating area with your documents. Pay the fee and sign here on the form.',
    quickReplies: [
      'Please wait in the seating area with your documents. Pay the fee and sign here on the form.',
      'Yes, your application documents are approved.',
      'Please come back after paying the fee at the cashier.',
    ],
  },
};

const SCENARIO_ORDER: CounterType[] = ['Hospital', 'Police', 'Bank', 'Government'];

export function DemoScreen({
  uiLang,
  counterType,
  onChangeCounterType,
  phrases,
  onSessionSaved,
}: DemoScreenProps) {
  const t = getUIStrings(uiLang);
  const scenario = DEMO_SCENARIOS[counterType] ?? DEMO_SCENARIOS.Hospital;

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [loading, setLoading] = useState(false);
  const [contextOutput, setContextOutput] = useState<
    (ContextAgentOutput & { source: 'gemini' | 'fallback' | 'repeat-gate'; warning?: string }) | null
  >(null);
  const [staffTranscript, setStaffTranscript] = useState(scenario.defaultStaffReply);
  const [replyOutput, setReplyOutput] = useState<
    (ReplyAgentOutput & { source: 'gemini' | 'fallback'; warning?: string }) | null
  >(null);
  const [voiceWarning, setVoiceWarning] = useState<string | null>(null);

  useEffect(() => {
    setStep(1);
    setContextOutput(null);
    setReplyOutput(null);
    setVoiceWarning(null);
    setStaffTranscript(DEMO_SCENARIOS[counterType].defaultStaffReply);
  }, [counterType]);

  const handleSelectScenario = (nextType: CounterType) => {
    onChangeCounterType(nextType);
  };

  const handleConfirmDemoSign = async () => {
    setLoading(true);
    try {
      const res = await orchestrateSignToStaff(scenario.candidates, counterType, phrases);
      const out = {
        ...res.output,
        source: res.source,
        warning: res.warning,
      };
      setContextOutput(out);
      setStep(2);

      const targetLang: SpeechLangCode = uiLang === 'ta' ? 'ta-LK' : 'si-LK';
      const spoken = targetLang === 'ta-LK' ? out.tamil : out.sinhala;
      const speechRes = speakSentence(spoken, targetLang);
      setVoiceWarning(speechRes.resolution.warning);
    } finally {
      setLoading(false);
    }
  };

  const handleSpeakDemo = (lang: SpeechLangCode) => {
    if (!contextOutput) return;
    const text =
      lang === 'si-LK'
        ? contextOutput.sinhala
        : lang === 'ta-LK'
        ? contextOutput.tamil
        : contextOutput.english;
    const res = speakSentence(text, lang);
    setVoiceWarning(res.resolution.warning);
  };

  const handleRunStaffReply = async () => {
    if (!staffTranscript.trim()) return;
    setLoading(true);
    try {
      const res = await orchestrateStaffReply(staffTranscript.trim(), counterType);
      const replyData = {
        ...res.output,
        source: res.source,
        warning: res.warning,
      };
      setReplyOutput(replyData);
      setStep(4);

      if (contextOutput) {
        await saveSession({
          id: `demo_${Date.now()}`,
          timestamp: new Date().toISOString(),
          counterType,
          mode: 'demo',
          recognizedPhrases: scenario.candidates.map((c) => ({
            phraseId: c.phraseId,
            english: c.english,
            confidence: c.confidence,
          })),
          confirmedSentence: contextOutput,
          staffReplyTranscript: staffTranscript.trim(),
          simplifiedReply: replyData,
        });
        await onSessionSaved();
      }
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setStep(1);
    setContextOutput(null);
    setReplyOutput(null);
    setVoiceWarning(null);
    setStaffTranscript(scenario.defaultStaffReply);
  };

  const counterLabel = COUNTER_LABELS[counterType];

  return (
    <div className="space-y-6">
      {/* Persistent Unmistakable DEMO Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#EBC89A] bg-gradient-to-r from-[#FFF5E6] to-[#FDF0E6] px-5 py-4 text-[#6E4114] dark:border-[#78542C] dark:from-[#2C2014] dark:to-[#2C1E17] dark:text-[#F4D098]">
        <div className="flex items-center gap-3">
          <Sparkles className="h-5 w-5 text-[#A65E18] dark:text-[#F4B878] shrink-0" />
          <div>
            <p className="text-sm sm:text-base font-bold">{t.demoBadge}</p>
            <p className="text-xs opacity-85">
              {counterLabel.english} · {counterLabel.sinhala} · {counterLabel.tamil}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#DFB98A] bg-[#FFFDFB] px-3.5 py-1.5 text-sm font-bold text-[#6E4114] hover:bg-[#FCE6C5] dark:border-[#78542C] dark:bg-[#221915] dark:text-[#F4D098]"
        >
          <RotateCcw className="h-4 w-4" />
          Restart Demo
        </button>
      </div>

      {/* 4 Scenario Tabs: Hospital / Police / Bank / Government */}
      <div
        role="tablist"
        aria-label="Demo counter scenarios"
        className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
      >
        {SCENARIO_ORDER.map((type) => {
          const item = DEMO_SCENARIOS[type];
          const Icon = item.Icon;
          const active = counterType === type;
          const labels = COUNTER_LABELS[type];
          return (
            <button
              key={type}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleSelectScenario(type)}
              className={`min-h-[60px] flex items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-all ${
                active
                  ? 'border-[#A85432] bg-gradient-to-r from-[#A85432] to-[#C97A53] text-white shadow-xs'
                  : 'border-[#EAD8C8] bg-[#FFFDFB] text-[#4A3326] hover:bg-[#FAF0E6] dark:border-[#443228] dark:bg-[#221915] dark:text-[#E5D3C4] dark:hover:bg-[#2D211B]'
              }`}
            >
              <Icon className={`h-5 w-5 shrink-0 ${active ? 'text-white' : 'text-[#9E4A2A] dark:text-[#F0B28C]'}`} />
              <div className="min-w-0">
                <p className="text-sm font-extrabold leading-tight">{type}</p>
                <p className={`text-xs truncate ${active ? 'text-white/90' : 'text-[#6E5344] dark:text-[#CBB6A5]'}`}>
                  {uiLang === 'si' ? labels.sinhala : uiLang === 'ta' ? labels.tamil : labels.english}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Step Indicator */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-bold">
        {[
          { num: 1, label: '1. Sample Signs' },
          { num: 2, label: '2. Translated Speech' },
          { num: 3, label: '3. Staff Reply' },
          { num: 4, label: '4. Visual Signer Cards' },
        ].map((item) => (
          <div
            key={item.num}
            className={`rounded-2xl border-2 px-3.5 py-2.5 transition-colors ${
              step >= item.num
                ? 'border-[#E2BFA7] bg-gradient-to-r from-[#FDF2EC] to-[#FAF0E4] text-[#7A381D] dark:border-[#784934] dark:from-[#2C1E17] dark:to-[#291E15] dark:text-[#F0B28C]'
                : 'border-[#EAD8C8] bg-[#FFFDFB] text-[#846858] dark:border-[#443228] dark:bg-[#221915] dark:text-[#A99280]'
            }`}
          >
            {item.label}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-start">
        {/* Deaf Signer Simulation Pane */}
        <section className="space-y-4 rounded-3xl border-2 border-[#E2BFA7] bg-[#FFFDFB] p-5 sm:p-6 dark:border-[#6B4837] dark:bg-[#221915]">
          <h2 className="text-xl font-bold text-[#8C3F23] dark:text-[#F0B28C]">
            {t.deafSideTitle} ({scenario.deafRoleLabel})
          </h2>

          <div className="rounded-2xl border border-[#EAD8C8] bg-[#FBF6F1] p-4 dark:border-[#443228] dark:bg-[#2D211B]">
            <p className="text-xs font-bold text-[#9E4A2A] dark:text-[#F0B28C]">
              Simulated Sign Match
            </p>
            <div className="mt-3 space-y-2">
              {scenario.candidates.map((c) => (
                <div
                  key={c.phraseId}
                  className="flex items-center justify-between rounded-xl border border-[#EAD8C8] bg-[#FFFDFB] px-4 py-3 dark:border-[#443228] dark:bg-[#221915]"
                >
                  <div>
                    <p className="font-bold text-[#2B1D16] dark:text-[#FAF3EC]">{c.english}</p>
                    <p className="text-xs text-[#6E5344] dark:text-[#CBB6A5]">
                      {c.sinhala} · {c.tamil}
                    </p>
                  </div>
                  <span className="tabular-nums text-sm font-extrabold text-[#3D6B48] dark:text-[#98CFA2]">
                    {Math.round(c.confidence * 100)}%
                  </span>
                </div>
              ))}
            </div>
          </div>

          {step === 1 && (
            <button
              type="button"
              disabled={loading}
              onClick={handleConfirmDemoSign}
              className="w-full min-h-[56px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#3D6B48] px-6 py-3 text-base font-bold text-white shadow-xs hover:bg-[#31583B] disabled:opacity-50"
            >
              <Check className="h-5 w-5" />
              {loading ? 'Preparing natural sentence...' : t.confirmYes}
            </button>
          )}

          {replyOutput && (
            <div className="space-y-4 rounded-2xl border-2 border-[#E7BCA7] bg-gradient-to-br from-[#FDF2EA] to-[#FAF0E6] p-4 dark:border-[#784934] dark:from-[#2C1E17] dark:to-[#281C16]">
              <p className="text-xs font-bold text-[#9E4A2A] dark:text-[#F0B28C]">
                Visual Reply for Signer ·{' '}
                {replyOutput.source === 'gemini' ? 'Smart Translation' : 'Offline Match'}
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
              </div>
            </div>
          )}
        </section>

        {/* Counter Staff Pane */}
        <section className="space-y-4 rounded-3xl border-2 border-[#DFC3A6] bg-[#FFFDFB] p-5 sm:p-6 dark:border-[#6B4E35] dark:bg-[#221915]">
          <h2 className="text-xl font-bold text-[#7A4414] dark:text-[#F4B878]">
            {t.staffSideTitle} ({scenario.staffRoleLabel})
          </h2>

          {voiceWarning && (
            <p className="rounded-xl border border-[#EBC89A] bg-[#FFF5E6] p-3 text-xs text-[#6E4114] dark:border-[#78542C] dark:bg-[#2C2014] dark:text-[#F4D098]">
              {voiceWarning}
            </p>
          )}

          {!contextOutput ? (
            <div className="flex min-h-[160px] items-center justify-center rounded-2xl border border-dashed border-[#DFC3A6] bg-[#FAF0E4]/65 p-6 text-center text-sm font-semibold text-[#6E5344] dark:border-[#6B4E35] dark:bg-[#291E15]/60 dark:text-[#D8C4B4]">
              {t.nothingSentYet}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-3 rounded-2xl border border-[#DFC3A6] bg-[#FAF0E4] p-4 dark:border-[#6B4E35] dark:bg-[#291E15]">
                <p className="text-xs font-bold text-[#8C5220] dark:text-[#F0B28C]">
                  {contextOutput.chosenInterpretation} ·{' '}
                  {contextOutput.source === 'gemini' ? 'Smart Translation' : 'Offline Phrase'}
                </p>
                <p className="text-xl font-bold text-[#2B1D16] dark:text-[#FAF3EC] trilingual-text">
                  {contextOutput.sinhala}
                </p>
                <p className="text-xl font-bold text-[#2B1D16] dark:text-[#FAF3EC] trilingual-text">
                  {contextOutput.tamil}
                </p>
                <p className="text-base font-bold text-[#4A3326] dark:text-[#F2E4D8]">
                  {contextOutput.english}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleSpeakDemo('si-LK')}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#A85432] to-[#C97A53] px-4 py-2 text-sm font-bold text-white hover:opacity-95"
                >
                  <Volume2 className="h-4 w-4" />
                  Speak සිංහල
                </button>
                <button
                  type="button"
                  onClick={() => handleSpeakDemo('ta-LK')}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border-2 border-[#DFC3A6] bg-[#FAF0E4] px-4 py-2 text-sm font-bold text-[#6E4427] hover:bg-[#F3E1CC] dark:border-[#6B4E35] dark:bg-[#291E15] dark:text-[#F0C69E]"
                >
                  <Volume2 className="h-4 w-4" />
                  Speak தமிழ்
                </button>
                <button
                  type="button"
                  onClick={() => handleSpeakDemo('en-US')}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border-2 border-[#E2BABA] bg-[#F9EDED] px-4 py-2 text-sm font-bold text-[#7A3535] hover:bg-[#F2DBDB] dark:border-[#6E443F] dark:bg-[#2C1B1B] dark:text-[#ECA69B]"
                >
                  <Volume2 className="h-4 w-4" />
                  Speak English
                </button>
              </div>

              <div className="border-t border-[#EAD8C8] pt-4 space-y-3 dark:border-[#443228]">
                <label className="block text-sm font-bold text-[#2B1D16] dark:text-[#FAF3EC]">
                  {scenario.staffRoleLabel} Reply (Editable)
                </label>
                <textarea
                  rows={2}
                  value={staffTranscript}
                  onChange={(e) => setStaffTranscript(e.target.value)}
                  className="w-full rounded-xl border border-[#DFC3A6] bg-[#FBF6F1] p-3 text-base text-[#2B1D16] dark:border-[#574033] dark:bg-[#2D211B] dark:text-[#FAF3EC]"
                />
                <div className="flex flex-wrap gap-1.5">
                  {scenario.quickReplies.map((quick) => (
                    <button
                      key={quick}
                      type="button"
                      onClick={() => setStaffTranscript(quick)}
                      className="rounded-lg border border-[#E2C9B6] bg-[#F7ECE3] px-2.5 py-1.5 text-left text-xs font-semibold text-[#6E3D23] hover:bg-[#EFE0D3] dark:border-[#574033] dark:bg-[#2D211B] dark:text-[#E5D3C4]"
                    >
                      {quick}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleRunStaffReply}
                  className="w-full min-h-[52px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#9E4A2A] to-[#C97A53] px-5 py-3 text-base font-bold text-white shadow-xs hover:opacity-95 disabled:opacity-50"
                >
                  {step < 4 ? <Play className="h-4 w-4" /> : <Send className="h-4 w-4" />}
                  {loading ? 'Preparing Visual Reply...' : 'Send Staff Reply'}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
