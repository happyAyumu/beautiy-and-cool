import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { todayTokyo } from '../lib/date';
import WeeklyCheck, { weekOf } from '../care/WeeklyCheck';
import PurchaseSheets, { isResultDue } from '../care/PurchaseSheets';
import OwnedAndChanges from '../care/OwnedAndChanges';
import Dictionary from '../care/Dictionary';

export type CareView = 'weekly' | 'purchase' | 'owned' | 'dict';

/** 今週の週間チェックが済んだか、2週間たって結果が未記録の購入判断 */
export function useCareStatus() {
  const today = todayTokyo();
  return useLiveQuery(async () => {
    const [sheets, week] = await Promise.all([db.sheets.toArray(), db.weekly.get(weekOf(today))]);
    return { due: sheets.filter((s) => isResultDue(s, today)), weekDone: !!week };
  }, [today]);
}

/** ケア: 週間チェック・購入判断・手持ち品と変更メモ・成分辞書 */
export default function CareTab({ view, openSheet, onOpened }: { view: CareView; openSheet?: string; onOpened: () => void }) {
  if (view === 'weekly') return <WeeklyCheck />;
  if (view === 'purchase') return <PurchaseSheets openId={openSheet} onOpened={onOpened} />;
  if (view === 'owned') return <OwnedAndChanges />;
  return <Dictionary />;
}
