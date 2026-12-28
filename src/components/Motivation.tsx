import { useLiveQuery } from 'dexie-react-hooks';
import { db, getMeta } from '../db';
import { addDays, daysBetween, todayTokyo } from '../lib/date';

/** 連続記録日数と、大会までの日数 */
export default function Motivation() {
  const data = useLiveQuery(async () => {
    const dates = new Set((await db.logs.toCollection().primaryKeys()) as string[]);
    const contest = await getMeta('contestDate');
    return { dates, contest };
  });
  if (!data) return null;
  const today = todayTokyo();
  let d = data.dates.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (data.dates.has(d)) {
    streak++;
    d = addDays(d, -1);
  }
  const left = data.contest ? daysBetween(today, data.contest) : undefined;
  const recordedToday = data.dates.has(today);

  return (
    <span className="block text-[11px] font-normal text-brand-700/80">
      連続 <b className="text-brand-600">{streak}</b>日・記録 {data.dates.size}日
      {left !== undefined && left >= 0 ? (
        <>
          ・大会まで <b className="text-brand-600">{left}</b>日
        </>
      ) : recordedToday ? (
        ''
      ) : (
        '・今日も記録しよう'
      )}
    </span>
  );
}
