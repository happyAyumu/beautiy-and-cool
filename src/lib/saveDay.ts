import { db, type DailyLog } from '../db';

/**
 * その日の記録に、渡した項目だけを書き換えて保存する。
 * ほかの項目はそのまま残す。undefined の項目は消す。中身が空で写真もない日は記録を消す。
 */
export async function saveFields(date: string, fields: Partial<DailyLog>): Promise<DailyLog | undefined> {
  return db.transaction('rw', db.logs, db.photos, async () => {
    const cur = await db.logs.get(date);
    const log = { ...(cur ?? { date }), ...fields, date, updatedAt: new Date().toISOString() } as DailyLog;
    (Object.keys(log) as (keyof DailyLog)[]).forEach((k) => log[k] === undefined && delete log[k]);
    const empty = Object.keys(log).length === 2 && (await db.photos.where('date').equals(date).count()) === 0;
    if (empty) {
      if (cur) await db.logs.delete(date);
      return undefined;
    }
    await db.logs.put(log);
    return log;
  });
}
