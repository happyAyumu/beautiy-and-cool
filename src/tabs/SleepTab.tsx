import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  ACTION_KEYS, DAWN_CONDITION_LABEL, DAWN_LABEL_SCREEN, db, hasNightRecord, NIGHT_KEYS, NIGHT_SHORT, ROUTINE_KEYS, SLEEP_ONSET_LABEL,
  type DailyLog,
} from '../db';
import { addDays, formatLong, formatShort, periodStart, todayTokyo, type Period } from '../lib/date';
import { bedtimeMin, fmtDuration, fmtMin, toMin } from '../lib/sleep';
import TrendTab from '../components/TrendTab';
import PeriodSwitch from '../components/PeriodSwitch';
import Card from '../components/Card';

type View = 'summary' | 'graph' | 'search';

export default function SleepTab({ openInput }: { openInput: (date: string) => void }) {
  const [view, setView] = useState<View>('summary');
  const logs = useLiveQuery(() => db.logs.orderBy('date').toArray());
  return (
    <div>
      <div className="mb-4 grid grid-cols-3 gap-1 rounded-full bg-white p-1 shadow-sm">
        {(
          [
            ['summary', 'まとめ'],
            ['graph', 'グラフ'],
            ['search', 'メモ検索'],
          ] as const
        ).map(([v, label]) => (
          <button
            key={v}
            onClick={() => {
              setView(v);
              window.scrollTo(0, 0);
            }}
            className={`h-10 rounded-full text-sm ${view === v ? 'bg-brand-500 font-bold text-white' : 'text-stone-500'}`}
          >
            {label}
          </button>
        ))}
      </div>
      {!logs ? (
        <p className="text-stone-400">読み込み中…</p>
      ) : view === 'summary' ? (
        <Summary logs={logs} openInput={openInput} />
      ) : view === 'graph' ? (
        <Graphs logs={logs} openInput={openInput} />
      ) : (
        <Search logs={logs} openInput={openInput} />
      )}
    </div>
  );
}

const byDate = (logs: DailyLog[]) => new Map(logs.map((l) => [l.date, l]));
const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : undefined);

function Metric({ label, value, sub, good, target }: { label: string; value: string; sub?: string; good?: boolean; target: string }) {
  const color = good === undefined ? 'text-stone-700' : good ? 'text-emerald-600' : 'text-amber-600';
  return (
    <div className="rounded-2xl bg-white p-3 shadow-[0_1px_6px_rgba(120,60,70,0.06)]">
      <p className="text-[11px] text-stone-500">{label}</p>
      <p className={`text-xl font-bold ${color}`}>{value}</p>
      {sub && <p className="text-[11px] text-stone-500">{sub}</p>}
      <p className="mt-0.5 text-[10px] text-stone-400">目標 {target}</p>
    </div>
  );
}

/** 前夜（D-1）の行動を ✓／× で並べる */
function NightMarks({ l }: { l?: DailyLog }) {
  if (!hasNightRecord(l)) return <span className="text-xs text-stone-400">前夜の記録なし</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {NIGHT_KEYS.map((k) => (
        <span key={k} className={`rounded-full px-2 py-0.5 text-[11px] ${l![k] ? 'bg-brand-100 font-bold text-brand-700' : 'bg-stone-100 text-stone-400 line-through'}`}>
          {NIGHT_SHORT[k]}
        </span>
      ))}
    </span>
  );
}

function morningText(l: DailyLog) {
  const parts: string[] = [];
  if (l.bedtime || l.wakeTime) parts.push(`${l.bedtime ?? '?'}→${l.wakeTime ?? '?'}`);
  if (l.sleepHours !== undefined) parts.push(`睡眠 ${l.sleepHours.toFixed(1)}h`);
  if (l.sleepOnset) parts.push(`寝つき ${SLEEP_ONSET_LABEL[l.sleepOnset].replace('（15分以内）', '')}`);
  if (l.wakeFatigue) parts.push(`疲労 ${l.wakeFatigue}`);
  return parts.join('・');
}

function Summary({ logs, openInput }: { logs: DailyLog[]; openInput: (d: string) => void }) {
  const today = todayTokyo();
  const from = addDays(today, -6);
  const week = logs.filter((l) => l.date >= from && l.date <= today);
  const map = byDate(logs);

  const sleeps = week.map((l) => l.sleepHours).filter((x): x is number => x !== undefined);
  const avgSleep = avg(sleeps);
  const beds = week.filter((l) => l.bedtime).map((l) => bedtimeMin(l.bedtime!));
  const minBed = beds.length ? Math.min(...beds) : undefined;
  const maxBed = beds.length ? Math.max(...beds) : undefined;
  const range = minBed !== undefined && maxBed !== undefined ? maxBed - minBed : undefined;
  const fatigues = week.map((l) => l.wakeFatigue).filter((x): x is NonNullable<typeof x> => x !== undefined);
  const avgFatigue = avg(fatigues);
  const nights = week.filter(hasNightRecord);
  const routineDone = nights.reduce((s, l) => s + ROUTINE_KEYS.filter((k) => l[k]).length, 0);
  const routineRate = nights.length ? routineDone / (nights.length * ROUTINE_KEYS.length) : undefined;

  // 明け方の比較: 当日 D の朝の記録と、前日 D-1 の夜の記録
  const yesDays = logs.filter((l) => l.dawnCondition === 'yes').reverse();
  const rateOf = (cond: 'yes' | 'no') => {
    const prevs = logs.filter((l) => l.dawnCondition === cond).map((l) => map.get(addDays(l.date, -1))).filter(hasNightRecord) as DailyLog[];
    return { n: prevs.length, rate: Object.fromEntries(NIGHT_KEYS.map((k) => [k, prevs.length ? prevs.filter((p) => p[k]).length / prevs.length : undefined])) };
  };
  const yes = rateOf('yes');
  const no = rateOf('no');
  const pct = (x: number | undefined) => (x === undefined ? '—' : `${Math.round(x * 100)}%`);

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-sm font-bold text-stone-700">
          直近7日（{formatShort(from)}〜{formatShort(today)}）
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Metric
            label="平均睡眠時間"
            value={avgSleep !== undefined ? `${avgSleep.toFixed(1)}時間` : '—'}
            sub={`${sleeps.length}/7日の記録`}
            good={avgSleep !== undefined ? avgSleep >= 7 : undefined}
            target="7時間以上"
          />
          <Metric
            label="就寝時刻のばらつき"
            value={range !== undefined ? fmtDuration(range) : '—'}
            sub={minBed !== undefined ? `${fmtMin(minBed)}〜${fmtMin(maxBed!)}（${beds.length}日）` : '就寝時刻の記録なし'}
            good={range !== undefined && beds.length >= 2 ? range <= 60 : undefined}
            target="1時間以内"
          />
          <Metric
            label="起床時の疲労感の平均"
            value={avgFatigue !== undefined ? avgFatigue.toFixed(1) : '—'}
            sub={`${fatigues.length}/7日の記録（1=スッキリ）`}
            good={avgFatigue !== undefined ? avgFatigue <= 3 : undefined}
            target="3以下"
          />
          <Metric
            label="夜ルーティンの達成率"
            value={pct(routineRate)}
            sub={nights.length ? `${nights.length}/7夜の記録` : '夜の記録なし'}
            target="—（3項目の平均）"
          />
        </div>
        {nights.length > 0 && (
          <p className="mt-2 text-center text-[11px] text-stone-500">
            {NIGHT_KEYS.map((k) => `${NIGHT_SHORT[k]} ${nights.filter((l) => l[k]).length}/${nights.length}`).join('・')}
          </p>
        )}
      </div>

      <Card title={`${DAWN_LABEL_SCREEN}が「あり」の日の前夜`}>
        <p className="-mt-2 mb-3 text-xs text-stone-400">「前日の夜の記録＋当日の朝の記録」で並べています。</p>
        {yes.n + no.n > 0 && (
          <div className="mb-3 overflow-x-auto">
            <table className="w-full text-center text-xs">
              <thead>
                <tr className="text-stone-400">
                  <th className="py-1 text-left font-normal">前夜にしたこと</th>
                  <th className="font-normal">「{DAWN_CONDITION_LABEL.yes}」の前夜（{yes.n}）</th>
                  <th className="font-normal">「{DAWN_CONDITION_LABEL.no}」の前夜（{no.n}）</th>
                </tr>
              </thead>
              <tbody>
                {NIGHT_KEYS.map((k) => (
                  <tr key={k} className="border-t border-stone-100">
                    <td className="py-1.5 text-left text-stone-600">{NIGHT_SHORT[k]}</td>
                    <td className="font-bold text-brand-600">{pct(yes.rate[k])}</td>
                    <td className="text-stone-500">{pct(no.rate[k])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-1 text-[10px] text-stone-400">前夜の記録がある日だけで数えています。日数が少ないうちは参考程度に。</p>
          </div>
        )}
        {yesDays.length === 0 ? (
          <p className="text-sm text-stone-400">まだ「あり」の日はありません。</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {yesDays.slice(0, 60).map((l) => (
              <li key={l.date}>
                <button onClick={() => openInput(l.date)} className="w-full py-2 text-left">
                  <p className="text-sm font-bold text-stone-700">
                    {formatLong(l.date)} <span className="font-normal text-stone-400">の朝</span>
                  </p>
                  <p className="text-xs text-stone-500">{morningText(l) || '朝の記録のほかの項目なし'}</p>
                  <div className="mt-1 flex items-start gap-2">
                    <span className="shrink-0 text-[11px] text-stone-400">前夜</span>
                    <NightMarks l={map.get(addDays(l.date, -1))} />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Graphs({ logs, openInput }: { logs: DailyLog[]; openInput: (d: string) => void }) {
  const [period, setPeriod] = useState<Period>('1m');
  const today = todayTokyo();
  const timed = logs.filter((l) => l.bedtime || l.wakeTime);
  const start = periodStart(period, today, timed[0]?.date ?? logs[0]?.date);
  const map = byDate(logs);
  const days: string[] = [];
  for (let d = start; d <= today; d = addDays(d, 1)) days.push(d);
  const data = days.map((d) => {
    const l = map.get(d);
    return { date: d, bed: l?.bedtime ? bedtimeMin(l.bedtime) / 60 : null, wake: l?.wakeTime ? toMin(l.wakeTime) / 60 : null };
  });

  return (
    <div className="space-y-4">
      <PeriodSwitch value={period} onChange={setPeriod} />
      <TimeChart title="就寝時刻" data={data} k="bed" color="#8f4250" />
      <TimeChart title="起床時刻" data={data} k="wake" color="#c96f7c" />
      <div>
        <p className="mb-2 font-bold text-stone-700">睡眠時間</p>
        <TrendTab field="sleepHours" unit="時間" kind="bar" showChange={false} openInput={openInput} period={period} />
      </div>
    </div>
  );
}

function TimeChart({ title, data, k, color }: { title: string; data: { date: string; bed: number | null; wake: number | null }[]; k: 'bed' | 'wake'; color: string }) {
  const vals = data.map((d) => d[k]).filter((v): v is number => v !== null);
  if (!vals.length)
    return (
      <Card title={title}>
        <p className="text-sm text-stone-400">この期間の記録はありません。「入力」の「朝の記録」から入れられます。</p>
      </Card>
    );
  const lo = Math.floor(Math.min(...vals) - 0.5);
  const hi = Math.ceil(Math.max(...vals) + 0.5);
  const ticks: number[] = [];
  for (let h = lo; h <= hi; h++) ticks.push(h);
  return (
    <div className="rounded-2xl bg-white p-3 shadow-[0_1px_6px_rgba(120,60,70,0.06)]">
      <div className="mb-1 flex items-baseline justify-between">
        <p className="font-bold text-stone-700">{title}</p>
        <p className="text-xs text-stone-500">平均 {fmtMin((vals.reduce((s, v) => s + v, 0) / vals.length) * 60)}</p>
      </div>
      <div className="h-40">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 6, right: 8, bottom: 0, left: -18 }}>
            <CartesianGrid stroke="#eee5e6" vertical={false} />
            <XAxis dataKey="date" tickFormatter={formatShort} tick={{ fontSize: 11 }} minTickGap={24} />
            <YAxis domain={[lo, hi]} ticks={ticks} tickFormatter={(h: number) => fmtMin(h * 60)} tick={{ fontSize: 11 }} reversed={false} />
            <Tooltip labelFormatter={(d) => formatLong(String(d))} formatter={(v) => [v == null ? '—' : fmtMin(Number(v) * 60), title]} />
            <Line dataKey={k} stroke={color} strokeWidth={1.5} dot={{ r: 3, fill: color, stroke: 'none' }} connectNulls={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function Search({ logs, openInput }: { logs: DailyLog[]; openInput: (d: string) => void }) {
  const [q, setQ] = useState('');
  const map = byDate(logs);
  const query = q.trim().toLowerCase();
  const hits = query ? logs.filter((l) => l.note?.toLowerCase().includes(query)).reverse() : [];

  const highlight = (text: string) => {
    const i = text.toLowerCase().indexOf(query);
    if (i < 0) return text;
    return (
      <>
        {text.slice(0, i)}
        <mark className="rounded bg-brand-100 px-0.5 text-brand-700">{text.slice(i, i + query.length)}</mark>
        {text.slice(i + query.length)}
      </>
    );
  };

  return (
    <div className="space-y-3">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="メモを検索（例: 飲酒）"
        className="h-12 w-full rounded-full border-2 border-stone-200 bg-white px-4"
        type="search"
      />
      <div className="flex flex-wrap gap-2">
        {['飲酒', '夜中', '眠気', '喫煙'].map((w) => (
          <button key={w} onClick={() => setQ(w)} className="h-9 rounded-full bg-white px-3 text-sm text-stone-600 shadow-sm">
            {w}
          </button>
        ))}
      </div>
      {query && <p className="text-xs text-stone-500">{hits.length}日 見つかりました</p>}
      <ul className="space-y-2">
        {hits.slice(0, 200).map((l) => {
          const prev = map.get(addDays(l.date, -1));
          const pr = hasNightRecord(prev) ? ROUTINE_KEYS.filter((k) => prev![k]).length : undefined;
          return (
            <li key={l.date}>
              <button onClick={() => openInput(l.date)} className="w-full rounded-2xl bg-white p-3 text-left shadow-[0_1px_6px_rgba(120,60,70,0.06)]">
                <p className="text-sm font-bold text-stone-700">{formatLong(l.date)}</p>
                <p className="mt-0.5 whitespace-pre-wrap text-sm text-stone-600">{highlight(l.note!)}</p>
                <p className="mt-1 text-[11px] text-stone-400">
                  {[morningText(l), pr !== undefined ? `前夜のルーティン ${pr}/3` : '前夜の記録なし', hasNightRecord(l) ? `その夜 ${ACTION_KEYS.filter((k) => l[k]).map((k) => NIGHT_SHORT[k]).join('・') || '行動なし'}` : '']
                    .filter(Boolean)
                    .join(' ／ ')}
                </p>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
