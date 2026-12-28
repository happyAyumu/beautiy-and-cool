import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { addDays, todayTokyo } from '../lib/date';

/** 連続記録日数と、これまでの記録日数 */
export default function Motivation() {
  const dates = useLiveQuery(async () => new Set((await db.logs.toCollection().primaryKeys()) as string[]));
  if (!dates) return null;
  const today = todayTokyo();
  let d = dates.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (dates.has(d)) {
    streak++;
    d = addDays(d, -1);
  }
  return (
    <span className="block text-[11px] font-normal text-brand-700/80">
      連続 <b className="text-brand-600">{streak}</b>日・記録 {dates.size}日{dates.has(today) ? '' : '・今日も記録しよう'}
    </span>
  );
}
