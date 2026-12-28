/** "HH:mm" → 分 */
export const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

/** 就寝時刻を、夜をまたいでも続くように表す（正午より前は 24 時以降として扱う）。例: 00:30 → 24:30 → 1470 分 */
export const bedtimeMin = (t: string) => {
  const m = toMin(t);
  return m < 12 * 60 ? m + 24 * 60 : m;
};

/** 分 → "H:mm"（24 以上は翌日の時刻に戻す） */
export const fmtMin = (m: number) => {
  const x = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`;
};

/** 分の長さ → "1時間15分" */
export const fmtDuration = (m: number) => {
  const r = Math.round(m);
  const h = Math.floor(r / 60);
  const mm = r % 60;
  return h ? `${h}時間${mm ? `${mm}分` : ''}` : `${mm}分`;
};

/** 就寝から起床までの「布団にいた時間」（時間、小数1桁） */
export function timeInBed(bed: string | undefined, wake: string | undefined): number | undefined {
  if (!bed || !wake) return undefined;
  let d = toMin(wake) - toMin(bed);
  if (d <= 0) d += 1440;
  return Math.round((d / 60) * 10) / 10;
}

/** 東京の今の時（0〜23） */
export const tokyoHour = () => Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Tokyo', hour: 'numeric', hourCycle: 'h23' }).format(new Date()));
