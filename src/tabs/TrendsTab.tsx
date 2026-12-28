import { useLiveQuery } from 'dexie-react-hooks';
import { db, type DailyLog } from '../db';
import { addDays, formatShort, todayTokyo } from '../lib/date';
import TrendTab from '../components/TrendTab';
import Segment from '../components/Segment';
import { avg, Graphs, Metric, Search, Summary } from './SleepTab';

export type TrendView = 'summary' | 'weight' | 'sleep' | 'calorie' | 'search';

/** 推移: 今週のまとめ、体重・睡眠・カロリーのグラフ、メモ検索 */
export default function TrendsTab({ view, setView, openInput }: { view: TrendView; setView: (v: TrendView) => void; openInput: (d: string) => void }) {
  const logs = useLiveQuery(() => db.logs.orderBy('date').toArray());
  return (
    <div>
      <Segment
        value={view}
        onChange={setView}
        options={[
          ['summary', 'まとめ'],
          ['weight', '体重'],
          ['sleep', '睡眠'],
          ['calorie', 'カロリー'],
          ['search', '検索'],
        ]}
      />
      {!logs ? (
        <p className="text-stone-400">読み込み中…</p>
      ) : view === 'summary' ? (
        <div className="space-y-4">
          <BodySummary logs={logs} />
          <Summary logs={logs} openInput={openInput} heading="睡眠" />
        </div>
      ) : view === 'weight' ? (
        <TrendTab field="weightKg" unit="kg" kind="line" showChange openInput={openInput} />
      ) : view === 'sleep' ? (
        <Graphs logs={logs} openInput={openInput} />
      ) : view === 'calorie' ? (
        <TrendTab field="calories" unit="kcal" kind="bar" decimals={0} showChange={false} emptyText="「食事」タブで記録するとグラフが出ます。" openInput={openInput} />
      ) : (
        <Search logs={logs} openInput={openInput} />
      )}
    </div>
  );
}

/** 体重とカロリーの今週のまとめ（直近7日と、その前の7日の比較） */
function BodySummary({ logs }: { logs: DailyLog[] }) {
  const today = todayTokyo();
  const from = addDays(today, -6);
  const inRange = (a: string, b: string) => logs.filter((l) => l.date >= a && l.date <= b);
  const week = inRange(from, today);
  const prev = inRange(addDays(from, -7), addDays(from, -1));
  const w = avg(week.map((l) => l.weightKg).filter((x): x is number => x !== undefined));
  const wPrev = avg(prev.map((l) => l.weightKg).filter((x): x is number => x !== undefined));
  const kcal = avg(week.map((l) => l.calories).filter((x): x is number => x !== undefined));
  const kcalDays = week.filter((l) => l.calories !== undefined).length;
  const diff = w !== undefined && wPrev !== undefined ? w - wPrev : undefined;
  return (
    <div>
      <p className="mb-2 text-sm font-bold text-stone-700">
        直近7日（{formatShort(from)}〜{formatShort(today)}）
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Metric
          label="平均体重"
          value={w !== undefined ? `${w.toFixed(1)}kg` : '—'}
          sub={diff !== undefined ? `前の7日より ${diff > 0 ? '+' : diff < 0 ? '−' : '±'}${Math.abs(diff).toFixed(1)}kg` : '前の7日と比べる記録なし'}
          target="—"
        />
        <Metric label="平均摂取カロリー" value={kcal !== undefined ? `${Math.round(kcal).toLocaleString('ja-JP')}kcal` : '—'} sub={`${kcalDays}/7日の記録`} target="—" />
      </div>
    </div>
  );
}
