import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  History,
  Hospital,
  Landmark,
  PlayCircle,
  Shield,
  Video,
} from 'lucide-react';
import type { CounterType, UILanguage } from '../agents/prompts';
import { COUNTER_LABELS, getUIStrings } from '../i18n/translations';

export type AppRoute = 'home' | 'counter' | 'enrol' | 'demo' | 'test' | 'history';

interface HomeScreenProps {
  uiLang: UILanguage;
  onChangeUiLang: (lang: UILanguage) => void;
  counterType: CounterType;
  onChangeCounterType: (counter: CounterType) => void;
  enrolledPhraseCount: number;
  totalPhraseCount: number;
  totalSamplesCount: number;
  onNavigate: (route: AppRoute) => void;
}

const COUNTER_OPTIONS: Array<{
  type: CounterType;
  Icon: typeof Hospital;
  idleBg: string;
  activeBg: string;
  iconColor: string;
}> = [
  {
    type: 'Hospital',
    Icon: Hospital,
    idleBg:
      'border-[#ECC4AE] bg-[#FDF2EC] hover:bg-[#F9E3D7] text-[#6B2D18] dark:border-[#784934] dark:bg-[#2C1D16] dark:text-[#F4C4A8] dark:hover:bg-[#3A271E]',
    activeBg:
      'border-[#B85D38] bg-[#F8DFD0] ring-2 ring-[#C97A53]/45 text-[#5E2310] dark:border-[#E89970] dark:bg-[#3F281E] dark:text-white',
    iconColor: 'text-[#A85432] dark:text-[#F0A886]',
  },
  {
    type: 'Police',
    Icon: Shield,
    idleBg:
      'border-[#E4C998] bg-[#FCF5E8] hover:bg-[#F7E8CC] text-[#5E4114] dark:border-[#785A2C] dark:bg-[#2B2113] dark:text-[#F4D098] dark:hover:bg-[#392B19]',
    activeBg:
      'border-[#B07A28] bg-[#F6E4C2] ring-2 ring-[#D99B43]/45 text-[#4E340E] dark:border-[#F4B878] dark:bg-[#3D2E1A] dark:text-white',
    iconColor: 'text-[#9E681B] dark:text-[#F4B878]',
  },
  {
    type: 'Bank',
    Icon: Landmark,
    idleBg:
      'border-[#DDB892] bg-[#FAF0E4] hover:bg-[#F3E1CC] text-[#5C3A1B] dark:border-[#6B4E35] dark:bg-[#291E15] dark:text-[#ECC49D] dark:hover:bg-[#36281C]',
    activeBg:
      'border-[#9E602A] bg-[#F1DBC1] ring-2 ring-[#C9884B]/45 text-[#4B2E12] dark:border-[#E7B68A] dark:bg-[#3B2B1E] dark:text-white',
    iconColor: 'text-[#8C5220] dark:text-[#E7B68A]',
  },
  {
    type: 'Government',
    Icon: Building2,
    idleBg:
      'border-[#E2BABA] bg-[#F9EDED] hover:bg-[#F2DBDB] text-[#662B2B] dark:border-[#6E443F] dark:bg-[#2C1B1B] dark:text-[#ECA69B] dark:hover:bg-[#3B2524]',
    activeBg:
      'border-[#A34B4B] bg-[#F0D6D6] ring-2 ring-[#C47272]/45 text-[#542020] dark:border-[#ECA69B] dark:bg-[#3E2626] dark:text-white',
    iconColor: 'text-[#943E3E] dark:text-[#ECA69B]',
  },
];

export function HomeScreen({
  uiLang,
  onChangeUiLang,
  counterType,
  onChangeCounterType,
  enrolledPhraseCount,
  totalPhraseCount,
  totalSamplesCount,
  onNavigate,
}: HomeScreenProps) {
  const t = getUIStrings(uiLang);

  return (
    <div className="space-y-8">
      {/* Hero + Configuration Grid */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between rounded-3xl border-2 border-[#E6CBB7] bg-gradient-to-br from-[#FFF8F2] via-[#FCEEE3] to-[#F7E5D6] p-6 sm:p-8 shadow-xs dark:border-[#523B2D] dark:from-[#261B16] dark:via-[#2C1E17] dark:to-[#332219]">
          <div>
            <p className="text-xs font-bold tracking-wide text-[#9E4A2A] dark:text-[#F0B28C]">
              Sri Lankan Sign Language · සිංහල · தமிழ் · English
            </p>
            <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#2B1D16] dark:text-[#FAF3EC] text-balance">
              {t.heroTitle}
            </h1>
            <p className="mt-4 text-base text-[#5A4033] dark:text-[#DFC8B7] leading-relaxed max-w-2xl">
              {t.heroSubtitle}
            </p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('counter')}
              className="min-h-[54px] inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#9E4A2A] via-[#B85D38] to-[#C97A53] px-6 py-3 text-base font-bold text-white shadow-sm hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
            >
              {t.startCounter}
              <ArrowRight className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('demo')}
              className="min-h-[54px] inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[#EBC89A] bg-[#FFF5E6] px-5 py-3 text-base font-bold text-[#7A4414] hover:bg-[#FCE6C5] dark:border-[#78542C] dark:bg-[#2C2014] dark:text-[#F4B878] dark:hover:bg-[#3A2A1A] transition-colors whitespace-nowrap shrink-0"
            >
              <PlayCircle className="h-5 w-5 text-[#B35E18] dark:text-[#F4B878]" />
              {t.tryDemo}
            </button>

            <button
              type="button"
              onClick={() => onNavigate('enrol')}
              className="min-h-[54px] inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[#DFC3A6] bg-[#FFFDFB] px-5 py-3 text-base font-bold text-[#5E3A24] hover:bg-[#F7EAE0] dark:border-[#6B4E35] dark:bg-[#2A2018] dark:text-[#F0C69E] dark:hover:bg-[#382A20] transition-colors whitespace-nowrap shrink-0"
            >
              <Video className="h-5 w-5 text-[#9E4A2A] dark:text-[#E7B68A]" />
              {t.enrolSigns}
            </button>
          </div>
        </div>

        {/* Language & Counter Selector Card */}
        <div className="lg:col-span-5 flex flex-col justify-between rounded-3xl border-2 border-[#EAD8C8] bg-[#FFFDFB] p-6 sm:p-8 shadow-xs dark:border-[#443228] dark:bg-[#221915] space-y-6">
          <div>
            <h2 className="text-sm font-bold text-[#2B1D16] dark:text-[#FAF3EC]">
              {t.selectLanguage}
            </h2>
            <p className="text-xs text-[#6E5344] dark:text-[#CBB6A5] mt-1">
              Translations always display Sinhala, Tamil, and English together.
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {(
                [
                  { code: 'en', label: 'English' },
                  { code: 'si', label: 'සිංහල' },
                  { code: 'ta', label: 'தமிழ்' },
                ] as const
              ).map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => onChangeUiLang(item.code)}
                  className={`min-h-[48px] rounded-xl border-2 px-3 py-2 text-sm font-bold transition-all whitespace-nowrap ${
                    uiLang === item.code
                      ? 'border-[#9E4A2A] bg-gradient-to-r from-[#A85432] to-[#C97A53] text-white shadow-xs'
                      : 'border-[#EAD8C8] bg-[#FBF6F1] text-[#5A4033] hover:bg-[#F3E6DA] dark:border-[#443228] dark:bg-[#2D211B] dark:text-[#E5D3C4] dark:hover:bg-[#3B2B23]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-sm font-bold text-[#2B1D16] dark:text-[#FAF3EC]">
              {t.selectCounter}
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {COUNTER_OPTIONS.map(({ type, Icon, idleBg, activeBg, iconColor }) => {
                const active = counterType === type;
                const labels = COUNTER_LABELS[type];
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => onChangeCounterType(type)}
                    className={`min-h-[72px] flex flex-col items-start justify-center rounded-2xl border-2 p-3 text-left transition-all ${
                      active ? activeBg : idleBg
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-sm">
                      <Icon className={`h-4 w-4 shrink-0 ${iconColor}`} />
                      <span>{type}</span>
                    </div>
                    <span className="mt-1 text-xs opacity-85 truncate max-w-full">
                      {uiLang === 'si'
                        ? labels.sinhala
                        : uiLang === 'ta'
                        ? labels.tamil
                        : labels.english}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Quick Tools & Local Status Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => onNavigate('enrol')}
          className="flex items-start gap-4 rounded-2xl border-2 border-[#ECC4AE] bg-[#FDF2EC] p-5 text-left hover:bg-[#F8E3D8] transition-colors dark:border-[#784934] dark:bg-[#2C1E17] dark:hover:bg-[#38271E]"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F6D8C6] text-[#9E4A2A] dark:bg-[#452B20] dark:text-[#F0A886]">
            <Video className="h-6 w-6" />
          </div>
          <div>
            <p className="text-base font-bold text-[#2B1D16] dark:text-[#FAF3EC]">
              Saved Sign Library
            </p>
            <p className="mt-1 text-sm text-[#5E4436] dark:text-[#DFC8B7] tabular-nums">
              {enrolledPhraseCount} / {totalPhraseCount} phrases ready · {totalSamplesCount}{' '}
              recordings on this device
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('test')}
          className="flex items-start gap-4 rounded-2xl border-2 border-[#E4C998] bg-[#FCF5E8] p-5 text-left hover:bg-[#F6E8CE] transition-colors dark:border-[#785A2C] dark:bg-[#2B2113] dark:hover:bg-[#382B19]"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F4DEB5] text-[#9E6418] dark:bg-[#42321C] dark:text-[#F4B878]">
            <ClipboardCheck className="h-6 w-6" />
          </div>
          <div>
            <p className="text-base font-bold text-[#2B1D16] dark:text-[#FAF3EC]">
              Practice & Accuracy
            </p>
            <p className="mt-1 text-sm text-[#5E4436] dark:text-[#DFC8B7]">
              Test your saved signs with a visual chart and downloadable report.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('history')}
          className="flex items-start gap-4 rounded-2xl border-2 border-[#E2BABA] bg-[#F9EDED] p-5 text-left hover:bg-[#F2DBDB] transition-colors dark:border-[#6E443F] dark:bg-[#2C1B1B] dark:hover:bg-[#3A2423]"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EFD4D4] text-[#8F3B3B] dark:bg-[#422828] dark:text-[#ECA69B]">
            <History className="h-6 w-6" />
          </div>
          <div>
            <p className="text-base font-bold text-[#2B1D16] dark:text-[#FAF3EC]">
              Conversation History
            </p>
            <p className="mt-1 text-sm text-[#5E4436] dark:text-[#DFC8B7]">
              Review past counter exchanges or delete all stored device data.
            </p>
          </div>
        </button>
      </section>
    </div>
  );
}
