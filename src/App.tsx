import { useCallback, useEffect, useState } from 'react';
import {
  ClipboardCheck,
  History,
  Home,
  Moon,
  PlayCircle,
  Sun,
  Video,
} from 'lucide-react';
import type { CounterType, UILanguage } from './agents/prompts';
import { getUIStrings } from './i18n/translations';
import { CounterScreen } from './screens/CounterScreen';
import { DemoScreen } from './screens/DemoScreen';
import { EnrolScreen } from './screens/EnrolScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { HomeScreen, type AppRoute } from './screens/HomeScreen';
import { SelfTestScreen } from './screens/SelfTestScreen';
import {
  getAllPhrases,
  getAllSamples,
  getAllSelfTests,
  getAllSessions,
  type EnrolledSample,
  type PhraseMetadata,
  type SelfTestTrial,
  type SessionRecord,
} from './storage/indexedDb';

export default function App() {
  const [route, setRoute] = useState<AppRoute>('home');
  const [uiLang, setUiLang] = useState<UILanguage>('en');
  const [counterType, setCounterType] = useState<CounterType>('Hospital');
  const [darkMode, setDarkMode] = useState<boolean>(false);

  const [phrases, setPhrases] = useState<PhraseMetadata[]>([]);
  const [samples, setSamples] = useState<EnrolledSample[]>([]);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [trials, setTrials] = useState<SelfTestTrial[]>([]);

  const refreshData = useCallback(async () => {
    const [p, s, sess, tr] = await Promise.all([
      getAllPhrases(),
      getAllSamples(),
      getAllSessions(),
      getAllSelfTests(),
    ]);
    setPhrases(p);
    setSamples(s);
    setSessions(sess);
    setTrials(tr);
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  const t = getUIStrings(uiLang);
  const enrolledPhraseCount = new Set(samples.map((s) => s.phraseId)).size;

  const navItems: Array<{ id: AppRoute; label: string }> = [
    { id: 'home', label: t.navHome },
    { id: 'enrol', label: t.navEnrol },
    { id: 'demo', label: t.navDemo },
    { id: 'test', label: t.navTest },
    { id: 'history', label: t.navHistory },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF6F1] text-[#2B1D16] dark:bg-[#17110E] dark:text-[#FAF3EC] pb-20 md:pb-8">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#EAD8C8] bg-[#FFFDFB]/92 backdrop-blur-md dark:border-[#443228] dark:bg-[#221915]/92">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => setRoute('home')}
            className="bg-gradient-to-r from-[#8C3F23] via-[#B85D38] to-[#D18258] bg-clip-text text-xl font-extrabold tracking-tight text-transparent dark:from-[#F7D1B5] dark:via-[#E8A076] dark:to-[#D48056] whitespace-nowrap shrink-0"
          >
            {t.brand}
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoute(item.id)}
                className={`whitespace-nowrap shrink-0 transition-colors hover:underline underline-offset-4 ${
                  route === item.id
                    ? 'font-bold text-[#A85432] dark:text-[#F0B28C] underline decoration-2'
                    : 'text-[#6E5344] hover:text-[#2B1D16] dark:text-[#D8C4B4] dark:hover:text-[#FAF3EC]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setRoute('counter')}
              className="min-h-[40px] rounded-xl bg-gradient-to-r from-[#9E4A2A] via-[#BA613D] to-[#C97A53] px-4 py-2 text-sm font-bold text-white shadow-xs hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
            >
              {t.navCounter}
            </button>
          </div>
        </div>
      </header>

      {/* Secondary Workspace Controls (Language + Theme + Disclaimer) */}
      <div className="border-b border-[#EAD8C8] bg-gradient-to-r from-[#FDF3EA] via-[#FBF0E4] to-[#F7EAE0] dark:border-[#443228] dark:from-[#1F1612] dark:via-[#241A14] dark:to-[#291D17]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2 text-xs sm:px-6">
          <p className="font-medium text-[#5E4436] dark:text-[#D8C4B4]">
            {t.disclaimer}
          </p>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 rounded-lg border border-[#E0C7B4] bg-[#FFFDFB] p-0.5 dark:border-[#574033] dark:bg-[#2D211B]">
              {(['en', 'si', 'ta'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setUiLang(code)}
                  className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
                    uiLang === code
                      ? 'bg-gradient-to-r from-[#A85432] to-[#C97A53] text-white'
                      : 'text-[#5E4436] hover:bg-[#F5E9DE] dark:text-[#E5D3C4] dark:hover:bg-[#3B2B23]'
                  }`}
                >
                  {code === 'en' ? 'EN' : code === 'si' ? 'සිං' : 'தமி'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#E0C7B4] bg-[#FFFDFB] px-2.5 py-1 text-xs font-semibold text-[#5E4436] hover:bg-[#F5E9DE] dark:border-[#574033] dark:bg-[#2D211B] dark:text-[#FAF3EC] dark:hover:bg-[#3B2B23]"
              aria-label="Toggle dark mode"
            >
              {darkMode ? (
                <Sun className="h-3.5 w-3.5 text-[#F4B878]" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-[#9E4A2A]" />
              )}
              {darkMode ? 'Light' : 'Dark'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {route === 'home' && (
          <HomeScreen
            uiLang={uiLang}
            onChangeUiLang={setUiLang}
            counterType={counterType}
            onChangeCounterType={setCounterType}
            enrolledPhraseCount={enrolledPhraseCount}
            totalPhraseCount={phrases.length}
            totalSamplesCount={samples.length}
            onNavigate={setRoute}
          />
        )}

        {route === 'counter' && (
          <CounterScreen
            uiLang={uiLang}
            counterType={counterType}
            onChangeCounterType={setCounterType}
            phrases={phrases}
            samples={samples}
            onNavigate={setRoute}
            onSessionSaved={refreshData}
          />
        )}

        {route === 'enrol' && (
          <EnrolScreen
            uiLang={uiLang}
            phrases={phrases}
            samples={samples}
            onRefreshData={refreshData}
          />
        )}

        {route === 'demo' && (
          <DemoScreen
            uiLang={uiLang}
            counterType={counterType}
            onChangeCounterType={setCounterType}
            phrases={phrases}
            onSessionSaved={refreshData}
          />
        )}

        {route === 'test' && (
          <SelfTestScreen
            uiLang={uiLang}
            phrases={phrases}
            samples={samples}
            trials={trials}
            onRefreshData={refreshData}
          />
        )}

        {route === 'history' && (
          <HistoryScreen
            uiLang={uiLang}
            sessions={sessions}
            samplesCount={samples.length}
            trialsCount={trials.length}
            onDataCleared={refreshData}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (respects <= 15% mobile height cap) */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-[#EAD8C8] bg-[#FFFDFB]/95 backdrop-blur-md md:hidden dark:border-[#443228] dark:bg-[#221915]/95 h-16">
        {(
          [
            { id: 'home', label: t.navHome, Icon: Home },
            { id: 'enrol', label: t.navEnrol, Icon: Video },
            { id: 'demo', label: t.navDemo, Icon: PlayCircle },
            { id: 'test', label: t.navTest, Icon: ClipboardCheck },
            { id: 'history', label: t.navHistory, Icon: History },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = route === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setRoute(id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold ${
                active
                  ? 'text-[#A85432] dark:text-[#F0B28C]'
                  : 'text-[#846858] dark:text-[#B59E8C]'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="truncate max-w-[64px]">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
