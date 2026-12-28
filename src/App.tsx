import { useState } from 'react';
import { todayTokyo } from './lib/date';
import TodayTab from './tabs/TodayTab';
import CalorieTab from './tabs/CalorieTab';
import TrendsTab, { type TrendView } from './tabs/TrendsTab';
import SkinTab from './tabs/SkinTab';
import Settings from './settings/Settings';

export type Tab = 'today' | 'meal' | 'trend' | 'skin';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'today', label: '今日', icon: 'M5 4h14v16H5zM9 9l2 2 4-4M8 15h8' },
  { id: 'meal', label: '食事', icon: 'M12 2c1 4 5 6 5 11a5 5 0 01-10 0c0-3 2-4 2-7 1.5 1 2 2.5 2 4 1-2 1-5 1-8z' },
  { id: 'trend', label: '推移', icon: 'M4 18l5-6 4 3 7-9' },
  { id: 'skin', label: '肌', icon: 'M12 3c4.5 0 7 3.5 7 8 0 5-3.5 10-7 10s-7-5-7-10c0-4.5 2.5-8 7-8zM9.5 10h.01M14.5 10h.01M9.5 15c1.5 1.2 3.5 1.2 5 0' },
];

const TITLE: Record<Tab, string> = { today: '今日の記録', meal: '食事', trend: '推移', skin: '肌' };

export default function App() {
  const [tab, setTab] = useState<Tab>('today');
  const [date, setDate] = useState(todayTokyo());
  const [mealDate, setMealDate] = useState(todayTokyo());
  const [trendView, setTrendView] = useState<TrendView>('summary');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const go = (t: Tab) => {
    setTab(t);
    window.scrollTo(0, 0);
  };
  const openInput = (d: string) => {
    setDate(d);
    go('today');
  };

  if (settingsOpen) return <Settings onClose={() => setSettingsOpen(false)} />;

  return (
    <div className="mx-auto flex min-h-full max-w-lg flex-col">
      <header
        className="sticky top-0 z-10 flex items-center justify-center bg-white px-4 shadow-[0_1px_6px_rgba(120,60,70,0.06)]"
        style={{ paddingTop: 'env(safe-area-inset-top)' }}
      >
        <h1 className="py-3.5 text-lg font-bold text-stone-700">{TITLE[tab]}</h1>
        <button
          aria-label="設定"
          onClick={() => setSettingsOpen(true)}
          className="absolute right-2 flex h-11 w-11 items-center justify-center text-stone-500"
          style={{ top: 'env(safe-area-inset-top)' }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 110 4h-.09a1.65 1.65 0 00-1.51 1z" />
          </svg>
        </button>
      </header>

      <main className="flex-1 px-4 pt-4" style={{ paddingBottom: 'calc(5rem + env(safe-area-inset-bottom))' }}>
        {tab === 'today' && (
          <TodayTab
            date={date}
            setDate={setDate}
            openMeals={(d) => {
              setMealDate(d);
              go('meal');
            }}
          />
        )}
        {tab === 'meal' && (
          <CalorieTab
            date={mealDate}
            setDate={setMealDate}
            openTrend={() => {
              setTrendView('calorie');
              go('trend');
            }}
          />
        )}
        {tab === 'trend' && <TrendsTab view={trendView} setView={setTrendView} openInput={openInput} />}
        {tab === 'skin' && <SkinTab openInput={openInput} />}
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-10 bg-white shadow-[0_-1px_8px_rgba(120,60,70,0.08)]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="mx-auto flex max-w-lg">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                // 別のタブから戻ったときは今日の日付にする
                if (t.id === 'today' && tab !== 'today') setDate(todayTokyo());
                if (t.id === 'meal' && tab !== 'meal') setMealDate(todayTokyo());
                go(t.id);
              }}
              className={`flex flex-1 flex-col items-center gap-1 pt-2.5 pb-2 text-xs ${tab === t.id ? 'font-bold text-brand-500' : 'text-stone-400'}`}
            >
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d={t.icon} />
              </svg>
              {t.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
