import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ACTION_KEYS, DAWN_CONDITION_LABEL, DAWN_LABEL_SCREEN, db, hasNightRecord, KIND_LABEL, NIGHT_KEYS, NIGHT_LABEL, photoId, ROUTINE_KEYS,
  SLEEP_ONSET_LABEL, SLOT_LABEL, SLOTS, TIMING_LABEL,
  type DailyLog, type DawnCondition, type NightKey, type Photo, type Product, type ProductKind, type Score, type SleepOnset, type Timing,
} from '../db';
import { addDays, formatLong, formatShort, todayTokyo } from '../lib/date';
import { timeInBed, tokyoHour } from '../lib/sleep';
import { saveFields } from '../lib/saveDay';
import ScoreButtons, { chip } from '../components/ScoreButtons';
import Sheet from '../components/Sheet';
import Motivation from '../components/Motivation';
import ProductEditor from '../components/ProductEditor';
import { BackupNotice, InstallNotice } from '../components/Notices';
import { EditButton, Field, norm, parseDecimal, parseInt0, PhotoInput, UsageList } from '../components/dayParts';

type SheetKey = 'weight' | 'sleep' | 'meds' | 'skincare' | 'makeup' | 'photo' | 'skin' | 'memo' | 'night';
type DayData = { log?: DailyLog; photos: Photo[]; products: Product[]; prev?: DailyLog };

const MEDS: ProductKind[] = ['medicine', 'supplement'];
const SKINCARE: ProductKind[] = ['skincare'];
const MAKEUP: ProductKind[] = ['makeup'];

/** 今日: 項目をタイルで並べ、押すとその項目だけの入力シートを開く */
export default function TodayTab({ date, setDate, openMeals }: { date: string; setDate: (d: string) => void; openMeals: (d: string) => void }) {
  const today = todayTokyo();
  const [open, setOpen] = useState<SheetKey>();
  const data = useLiveQuery(async (): Promise<DayData> => {
    const [log, photos, products, prev] = await Promise.all([
      db.logs.get(date),
      db.photos.where('date').equals(date).toArray(),
      db.products.toCollection().sortBy('createdAt'),
      db.logs.where('date').below(date).reverse().filter((l) => l.weightKg !== undefined).first(),
    ]);
    return { log, photos, products, prev };
  }, [date]);

  return (
    <div>
      <InstallNotice />
      <BackupNotice />
      <div className="mb-2 flex items-center gap-2">
        <button className="h-11 w-11 rounded-full bg-white text-xl text-stone-500 shadow-sm" onClick={() => setDate(addDays(date, -1))} aria-label="前の日">
          ‹
        </button>
        <div className="flex-1 text-center">
          <label className="relative inline-flex h-8 items-center justify-center text-lg font-bold text-stone-700">
            {formatLong(date)}
            <span className="ml-1 text-sm text-stone-400">▾</span>
            {date === today && <span className="ml-2 rounded-full bg-brand-100 px-2 py-0.5 text-xs font-bold text-brand-600">今日</span>}
            <input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} className="absolute inset-0 opacity-0" aria-label="日付を選ぶ" />
          </label>
          <Motivation />
        </div>
        <button
          className="h-11 w-11 rounded-full bg-white text-xl text-stone-500 shadow-sm disabled:opacity-30"
          onClick={() => setDate(addDays(date, 1))}
          disabled={date >= today}
          aria-label="次の日"
        >
          ›
        </button>
      </div>

      {!data ? (
        <p className="text-stone-400">読み込み中…</p>
      ) : (
        <Tiles d={data} onOpen={setOpen} openMeals={() => openMeals(date)} />
      )}

      {data && open && (
        <DaySheet
          key={`${date}-${open}`}
          kind={open}
          date={date}
          d={data}
          onClose={() => setOpen(undefined)}
          onPrevDay={() => setDate(addDays(date, -1))}
        />
      )}
    </div>
  );
}

// ---------- タイル ----------

function Tile({ icon, title, summary, done, onClick }: { icon: string; title: string; summary: string; done: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`relative flex min-h-[3.6rem] flex-col justify-center rounded-2xl border-2 px-3 py-1.5 text-left shadow-[0_1px_6px_rgba(120,60,70,0.06)] ${done ? 'border-brand-200 bg-white' : 'border-transparent bg-white'}`}
    >
      <span className="flex items-center gap-1.5 text-[15px] font-bold text-stone-700">
        <span aria-hidden>{icon}</span>
        {title}
      </span>
      <span className={`mt-0.5 line-clamp-2 text-xs leading-snug ${done ? 'text-brand-700' : 'text-stone-400'}`}>{summary}</span>
      <span
        className={`absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${done ? 'bg-brand-500 text-white' : 'border-2 border-stone-200'}`}
        aria-label={done ? '記録済み' : '未記録'}
      >
        {done ? '✓' : ''}
      </span>
    </button>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-1.5">
      <p className="mb-0.5 px-1 text-xs font-bold text-stone-400">{title}</p>
      <div className="grid grid-cols-2 gap-2">{children}</div>
    </div>
  );
}

function usageTile(d: DayData, kinds: ProductKind[]): { summary: string; done: boolean } {
  const items = d.products.filter((p) => kinds.includes(p.kind) && p.active);
  const used = (d.log?.usage ?? []).filter((u) => u.times.length && d.products.find((p) => p.id === u.productId && kinds.includes(p.kind)));
  if (used.length) {
    const name = (id: string) => d.products.find((p) => p.id === id)?.name ?? '';
    return { summary: used.map((u) => `${name(u.productId)} ${u.times.map((t) => TIMING_LABEL[t]).join('・')}`).join(' / '), done: true };
  }
  return { summary: items.length ? `${items.length}件・まだ記録なし` : '押して登録', done: false };
}

function Tiles({ d, onOpen, openMeals }: { d: DayData; onOpen: (k: SheetKey) => void; openMeals: () => void }) {
  const l = d.log;
  const sleepParts = [
    l?.sleepHours !== undefined && `${l.sleepHours.toFixed(1)}時間`,
    (l?.bedtime || l?.wakeTime) && `${l?.bedtime ?? '?'}→${l?.wakeTime ?? '?'}`,
    l?.wakeFatigue && `疲労${l.wakeFatigue}`,
  ].filter(Boolean);
  const meds = usageTile(d, MEDS);
  const skincare = usageTile(d, SKINCARE);
  const makeup = usageTile(d, MAKEUP);
  const skin = skinSummary(l);
  const night = nightSummary(l);
  return (
    <>
      <Section title="朝">
        <Tile
          icon="⚖️"
          title="体重"
          summary={l?.weightKg !== undefined ? `${l.weightKg.toFixed(1)} kg` : d.prev?.weightKg !== undefined ? `前回 ${d.prev.weightKg.toFixed(1)} kg` : 'まだ記録なし'}
          done={l?.weightKg !== undefined}
          onClick={() => onOpen('weight')}
        />
        <Tile icon="🌙" title="睡眠" summary={sleepParts.length ? sleepParts.join('・') : 'まだ記録なし'} done={sleepParts.length > 0 || !!l?.sleepOnset || !!l?.dawnCondition} onClick={() => onOpen('sleep')} />
        <Tile icon="💊" title="薬・サプリ" summary={meds.summary} done={meds.done} onClick={() => onOpen('meds')} />
        <Tile icon="💄" title="メイク" summary={makeup.summary} done={makeup.done} onClick={() => onOpen('makeup')} />
      </Section>
      <Section title="日中">
        <Tile
          icon="🍚"
          title="食事"
          summary={l?.calories !== undefined ? `${l.calories.toLocaleString('ja-JP')} kcal${l.meals?.length ? `（${l.meals.length}品）` : ''}` : 'まだ記録なし'}
          done={l?.calories !== undefined}
          onClick={openMeals}
        />
        <Tile icon="✨" title="肌の状態" summary={skin ?? 'まだ記録なし'} done={!!skin} onClick={() => onOpen('skin')} />
      </Section>
      <Section title="夜">
        <Tile icon="🛏️" title="夜の記録" summary={night ?? 'まだ記録なし'} done={!!night} onClick={() => onOpen('night')} />
        <Tile icon="🧴" title="肌ケア" summary={skincare.summary} done={skincare.done} onClick={() => onOpen('skincare')} />
      </Section>
      <Section title="その他">
        <Tile
          icon="📷"
          title="写真"
          summary={d.photos.length ? `${SLOTS.filter((s) => d.photos.some((p) => p.slot === s)).map((s) => SLOT_LABEL[s]).join('・')}` : 'まだなし'}
          done={d.photos.length > 0}
          onClick={() => onOpen('photo')}
        />
        <Tile icon="📝" title="メモ" summary={l?.note ? l.note.split('\n')[0] : 'まだなし'} done={!!l?.note} onClick={() => onOpen('memo')} />
      </Section>
    </>
  );
}

function skinSummary(l?: DailyLog): string | undefined {
  if (!l) return undefined;
  const parts: string[] = [];
  if (l.newAcneCount !== undefined) parts.push(`ニキビ${l.newAcneCount}`);
  if (l.redness) parts.push(`赤み${l.redness}`);
  if (l.oiliness) parts.push(`テカリ${l.oiliness}`);
  if (l.poresScars) parts.push(`毛穴${l.poresScars}`);
  if (l.dryness !== undefined) parts.push(`乾燥${l.dryness ? 'あり' : 'なし'}`);
  if (l.beardArea) parts.push(`ひげ${l.beardArea}`);
  if (l.beardNote) parts.push('ひげメモ');
  return parts.length ? parts.join('・') : undefined;
}

function nightSummary(l?: DailyLog): string | undefined {
  if (!hasNightRecord(l)) return undefined;
  const r = ROUTINE_KEYS.filter((k) => l![k]).length;
  const a = ACTION_KEYS.filter((k) => l![k]).length;
  return r + a === 0 ? 'どれもしなかった' : `ルーティン ${r}/3・行動 ${a}/3`;
}

// ---------- 入力シート ----------

/** 完了で保存。変更してから外側を押したときも保存する。変更がなければそのまま閉じる */
function EditSheet({ title, dirty, onSave, onClose, children }: { title: string; dirty: boolean; onSave: () => Promise<string | void>; onClose: () => void; children: React.ReactNode }) {
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const finish = async (save: boolean) => {
    if (!save) return onClose();
    setBusy(true);
    const r = await onSave();
    setBusy(false);
    if (typeof r === 'string') return setError(r);
    onClose();
  };
  return (
    <Sheet
      title={title}
      onClose={() => finish(dirty)}
      right={
        <button onClick={() => finish(true)} disabled={busy} className="h-10 shrink-0 rounded-full bg-brand-500 px-5 font-bold text-white disabled:opacity-50">
          完了
        </button>
      }
    >
      {children}
      {error && <p className="mt-3 rounded-xl bg-red-50 p-2 text-sm text-red-700">{error}</p>}
    </Sheet>
  );
}

function DaySheet({ kind, date, d, onClose, onPrevDay }: { kind: SheetKey; date: string; d: DayData; onClose: () => void; onPrevDay: () => void }) {
  const p = { date, d, onClose };
  if (kind === 'weight') return <WeightSheet {...p} />;
  if (kind === 'sleep') return <SleepSheet {...p} />;
  if (kind === 'meds') return <UsageSheet {...p} kinds={MEDS} title="薬・サプリ" />;
  if (kind === 'skincare') return <UsageSheet {...p} kinds={SKINCARE} title="肌ケア" />;
  if (kind === 'makeup') return <UsageSheet {...p} kinds={MAKEUP} title="メイク" />;
  if (kind === 'photo') return <PhotoSheet {...p} />;
  if (kind === 'skin') return <SkinSheet {...p} />;
  if (kind === 'memo') return <MemoSheet {...p} />;
  return <NightSheet {...p} onPrevDay={onPrevDay} />;
}

type SheetProps = { date: string; d: DayData; onClose: () => void };

const bigInput = 'h-14 w-full min-w-0 rounded-xl border-2 border-stone-200 px-3 text-right text-2xl focus:border-brand-300 focus:outline-none';

function WeightSheet({ date, d, onClose }: SheetProps) {
  const saved = d.log?.weightKg?.toFixed(1);
  const initial = saved ?? d.prev?.weightKg?.toFixed(1) ?? '';
  const [v, setV] = useState(initial);
  return (
    <EditSheet
      title="体重"
      dirty={v !== initial}
      onClose={onClose}
      onSave={async () => {
        const w = parseDecimal(v, 20, 300);
        if (w === 'error') return '体重は 20〜300 の数字で入力してください';
        await saveFields(date, { weightKg: w });
      }}
    >
      <p className="-mt-2 mb-3 text-xs text-stone-400">朝起きてすぐの体重</p>
      <div className="flex items-baseline gap-2">
        <input type="text" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} placeholder="65.4" className={bigInput} autoFocus />
        <span className="text-stone-500">kg</span>
      </div>
      {saved === undefined && d.prev && <p className="mt-2 text-xs text-stone-400">前回（{formatShort(d.prev.date)}）の値を入れています。完了で保存します。</p>}
    </EditSheet>
  );
}

function SleepSheet({ date, d, onClose }: SheetProps) {
  const l = d.log;
  const init = {
    sleep: l?.sleepHours?.toFixed(1) ?? '',
    bedtime: l?.bedtime ?? '',
    wakeTime: l?.wakeTime ?? '',
    sleepOnset: l?.sleepOnset,
    wakeFatigue: l?.wakeFatigue,
    dawnCondition: l?.dawnCondition,
  };
  const [f, setF] = useState(init);
  const set = <K extends keyof typeof init>(k: K, v: (typeof init)[K]) => setF({ ...f, [k]: v });
  const inBed = timeInBed(f.bedtime, f.wakeTime);
  return (
    <EditSheet
      title="睡眠（朝の記録）"
      dirty={JSON.stringify(f) !== JSON.stringify(init)}
      onClose={onClose}
      onSave={async () => {
        const sleepHours = parseDecimal(f.sleep, 0, 24);
        if (sleepHours === 'error') return '睡眠時間は 0〜24 の数字で入力してください';
        await saveFields(date, {
          sleepHours, bedtime: f.bedtime || undefined, wakeTime: f.wakeTime || undefined,
          sleepOnset: f.sleepOnset, wakeFatigue: f.wakeFatigue, dawnCondition: f.dawnCondition,
        });
      }}
    >
      <p className="-mt-2 mb-3 text-xs text-stone-400">その日の朝の記録です。就寝時刻は、前の晩に寝た時刻を入れます。</p>
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3">
          <Field label="就寝時刻">
            <input type="time" value={f.bedtime} onChange={(e) => set('bedtime', e.target.value)} className="h-12 w-full rounded-xl border-2 border-stone-200 bg-white px-2 text-lg" />
          </Field>
          <Field label="起床時刻">
            <input type="time" value={f.wakeTime} onChange={(e) => set('wakeTime', e.target.value)} className="h-12 w-full rounded-xl border-2 border-stone-200 bg-white px-2 text-lg" />
          </Field>
        </div>
        <Field label="睡眠時間">
          <div className="flex items-baseline gap-2">
            <input type="text" inputMode="decimal" value={f.sleep} onChange={(e) => set('sleep', e.target.value)} placeholder="6.5" className="h-12 w-32 rounded-xl border-2 border-stone-200 px-3 text-right text-xl" />
            <span className="text-stone-500">時間</span>
          </div>
          {inBed !== undefined && (
            <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-stone-50 px-3 py-1.5 text-xs text-stone-500">
              <span>
                布団にいた時間（就寝→起床）<b className="ml-1 text-sm text-stone-700">{inBed.toFixed(1)}時間</b>
              </span>
              {norm(f.sleep) !== inBed.toFixed(1) && (
                <button onClick={() => set('sleep', inBed.toFixed(1))} className="h-9 shrink-0 rounded-full border border-brand-300 px-3 text-brand-600">
                  睡眠時間に入れる
                </button>
              )}
            </div>
          )}
        </Field>
        <Field label="寝つき">
          <div className="grid grid-cols-3 gap-2">
            {(['quick', 'normal', 'slow'] as SleepOnset[]).map((v) => (
              <button key={v} onClick={() => set('sleepOnset', f.sleepOnset === v ? undefined : v)} className={`${chip(f.sleepOnset === v)} text-sm`}>
                {SLEEP_ONSET_LABEL[v]}
              </button>
            ))}
          </div>
        </Field>
        <Field label="起床時の疲労感" hint="1 = スッキリ / 5 = だるい">
          <ScoreButtons value={f.wakeFatigue} onChange={(v) => set('wakeFatigue', v)} />
        </Field>
        <Field label={DAWN_LABEL_SCREEN}>
          <div className="grid grid-cols-3 gap-2">
            {(['yes', 'no', 'unknown'] as DawnCondition[]).map((v) => (
              <button key={v} onClick={() => set('dawnCondition', f.dawnCondition === v ? undefined : v)} className={chip(f.dawnCondition === v)}>
                {DAWN_CONDITION_LABEL[v]}
              </button>
            ))}
          </div>
        </Field>
        <p className="text-[11px] text-stone-400">夜中の目覚め・日中の眠気・飲酒などは「メモ」に書いてください（推移タブで検索できます）。</p>
      </div>
    </EditSheet>
  );
}

function UsageSheet({ date, d, onClose, kinds, title }: SheetProps & { kinds: ProductKind[]; title: string }) {
  const products = useLiveQuery(() => db.products.toCollection().sortBy('createdAt')) ?? d.products;
  const kindOf = new Map(products.map((p) => [p.id, p.kind]));
  const mine = (id: string) => kinds.includes(kindOf.get(id) as ProductKind);
  const init: Record<string, Timing[]> = {};
  (d.log?.usage ?? []).forEach((u) => d.products.some((p) => p.id === u.productId && kinds.includes(p.kind)) && (init[u.productId] = u.times));
  const [usage, setUsage] = useState(init);
  const [editing, setEditing] = useState<ProductKind>();
  const toggle = (id: string, t: Timing) => {
    const cur = usage[id] ?? [];
    setUsage({ ...usage, [id]: cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t] });
  };
  return (
    <EditSheet
      title={title}
      dirty={JSON.stringify(Object.entries(usage).filter(([, t]) => t.length).sort()) !== JSON.stringify(Object.entries(init).filter(([, t]) => t.length).sort())}
      onClose={onClose}
      onSave={async () => {
        const order: Timing[] = ['morning', 'noon', 'night', 'other'];
        const others = (d.log?.usage ?? []).filter((u) => !mine(u.productId) && !(u.productId in usage));
        const next = Object.entries(usage)
          .filter(([, t]) => t.length)
          .map(([productId, t]) => ({ productId, times: order.filter((x) => t.includes(x)) }));
        const all = [...others, ...next];
        await saveFields(date, { usage: all.length ? all : undefined });
      }}
    >
      <div className="space-y-5">
        {kinds.map((k) => {
          const items = products.filter((p) => p.kind === k && (p.active || usage[p.id]?.length));
          return (
            <div key={k}>
              <div className="mb-2 flex items-center justify-between">
                <p className="font-bold text-stone-700">{KIND_LABEL[k]}</p>
                <EditButton onClick={() => setEditing(k)} />
              </div>
              <UsageList items={items} usage={usage} toggle={toggle} kind={k} onAdd={() => setEditing(k)} />
            </div>
          );
        })}
      </div>
      {editing && <ProductEditor kind={editing} onClose={() => setEditing(undefined)} />}
    </EditSheet>
  );
}

function PhotoSheet({ date, d, onClose }: SheetProps) {
  const photos = useLiveQuery(() => db.photos.where('date').equals(date).toArray(), [date]) ?? d.photos;
  const change = async (slot: (typeof SLOTS)[number], blob?: Blob) => {
    if (blob) await db.photos.put({ id: photoId(date, slot), date, slot, blob });
    else await db.photos.delete(photoId(date, slot));
    await saveFields(date, {}); // 写真だけの日も記録として残す（空なら消す）
  };
  return (
    <EditSheet title="写真" dirty={false} onClose={onClose} onSave={async () => {}}>
      <p className="-mt-2 mb-3 text-xs text-stone-400">追加・変更・削除はその場で保存されます。</p>
      <div className="grid grid-cols-3 gap-2">
        {SLOTS.map((s) => (
          <PhotoInput key={s} slot={s} blob={photos.find((p) => p.slot === s)?.blob} onChange={(b) => change(s, b)} />
        ))}
      </div>
    </EditSheet>
  );
}

function SkinSheet({ date, d, onClose }: SheetProps) {
  const l = d.log;
  const init = {
    acne: l?.newAcneCount?.toString() ?? '',
    redness: l?.redness, oiliness: l?.oiliness, poresScars: l?.poresScars, dryness: l?.dryness, beardArea: l?.beardArea,
    beardNote: l?.beardNote ?? '',
  };
  const [f, setF] = useState(init);
  const set = <K extends keyof typeof init>(k: K, v: (typeof init)[K]) => setF({ ...f, [k]: v });
  const n = Number(norm(f.acne)) || 0;
  return (
    <EditSheet
      title="肌の状態"
      dirty={JSON.stringify(f) !== JSON.stringify(init)}
      onClose={onClose}
      onSave={async () => {
        const acne = parseInt0(f.acne);
        if (acne === 'error') return '新規ニキビは 0 以上の整数で入力してください';
        await saveFields(date, {
          newAcneCount: acne, redness: f.redness, oiliness: f.oiliness, poresScars: f.poresScars, dryness: f.dryness, beardArea: f.beardArea,
          beardNote: f.beardNote.trim() || undefined,
        });
      }}
    >
      <div className="space-y-5">
        <Field label="新規ニキビ" hint="その日に気づいた新しいニキビの個数">
          <div className="flex items-center gap-2">
            <button className="h-11 w-11 rounded-full border-2 border-stone-200 text-lg text-stone-500" onClick={() => set('acne', String(Math.max(0, n - 1)))}>
              −
            </button>
            <input type="text" inputMode="numeric" value={f.acne} onChange={(e) => set('acne', e.target.value)} className="h-11 w-16 rounded-xl border-2 border-stone-200 text-center text-lg" />
            <button className="h-11 w-11 rounded-full border-2 border-stone-200 text-lg text-stone-500" onClick={() => set('acne', String(n + 1))}>
              ＋
            </button>
            <span className="text-stone-500">個</span>
            {f.acne !== '' && (
              <button className="ml-auto h-11 text-sm text-stone-400" onClick={() => set('acne', '')}>
                クリア
              </button>
            )}
          </div>
        </Field>
        <Field label="赤み" hint="1 = ほぼ目立たない / 5 = 遠目でも赤いとわかる">
          <ScoreButtons value={f.redness} onChange={(v) => set('redness', v)} />
        </Field>
        <Field label="テカリ（昼時点）" hint="1 = ほぼ出ない / 5 = 午前中からはっきり出る">
          <ScoreButtons value={f.oiliness} onChange={(v) => set('oiliness', v)} />
        </Field>
        <Field label="毛穴・跡" hint="1 = 近くで見てもほぼわからない / 5 = 会話距離でも目に入る">
          <ScoreButtons value={f.poresScars} onChange={(v) => set('poresScars', v)} />
        </Field>
        <Field label="乾燥" hint="粉吹き・突っ張りがあったか">
          <div className="flex gap-2">
            {[
              { v: true, l: 'あり' },
              { v: false, l: 'なし' },
            ].map(({ v, l: label }) => (
              <button key={label} onClick={() => set('dryness', f.dryness === v ? undefined : v)} className={`${chip(f.dryness === v)} flex-1`}>
                {label}
              </button>
            ))}
          </div>
        </Field>
        <Field label="ひげ周り" hint="剃り跡の青み・赤み・剃刀負け。1 = ほぼなし / 5 = 青みや赤みが目立つ">
          <ScoreButtons value={f.beardArea as Score | undefined} onChange={(v) => set('beardArea', v)} />
        </Field>
        <Field label="ひげ周りメモ">
          <textarea value={f.beardNote} onChange={(e) => set('beardNote', e.target.value)} rows={2} className="w-full rounded-xl border-2 border-stone-200 p-2" />
        </Field>
      </div>
    </EditSheet>
  );
}

function MemoSheet({ date, d, onClose }: SheetProps) {
  const init = d.log?.note ?? '';
  const [v, setV] = useState(init);
  return (
    <EditSheet title="メモ" dirty={v !== init} onClose={onClose} onSave={async () => void (await saveFields(date, { note: v.trim() || undefined }))}>
      <p className="-mt-2 mb-2 text-xs text-stone-400">食事・薬・飲酒・夜中の目覚め・運動の種類など、その日の気づき</p>
      <textarea value={v} onChange={(e) => setV(e.target.value)} rows={6} className="w-full rounded-xl border-2 border-stone-200 p-3" autoFocus />
    </EditSheet>
  );
}

function NightSheet({ date, d, onClose, onPrevDay }: SheetProps & { onPrevDay: () => void }) {
  const init: Partial<Record<NightKey, boolean>> = Object.fromEntries(NIGHT_KEYS.filter((k) => d.log?.[k] !== undefined).map((k) => [k, d.log![k]]));
  const [n, setN] = useState(init);
  const touched = NIGHT_KEYS.some((k) => n[k] !== undefined);
  return (
    <EditSheet
      title="夜の記録"
      dirty={JSON.stringify(n) !== JSON.stringify(init)}
      onClose={onClose}
      onSave={async () => {
        // どれか1つでも入れた日は、押していない項目を「しなかった」として保存する
        await saveFields(date, Object.fromEntries(NIGHT_KEYS.map((k) => [k, touched ? !!n[k] : undefined])));
      }}
    >
      <p className="-mt-2 mb-2 text-xs text-stone-400">その日の夜の記録です。明け方の比較は「前日の夜の記録＋当日の朝の記録」で見ます。</p>
      {date === todayTokyo() && tokyoHour() < 5 && (
        <div className="mb-3 flex items-center justify-between gap-2 rounded-xl bg-amber-50 p-2 text-xs text-amber-900">
          <span>0時を過ぎています。昨夜の分なら、日付を前の日にしてください。</span>
          <button onClick={onPrevDay} className="h-9 shrink-0 rounded-full bg-white px-3 font-bold text-amber-900 shadow-sm">
            前の日にする
          </button>
        </div>
      )}
      <div className="space-y-4">
        {(
          [
            ['夜ルーティン（早起き用）', ROUTINE_KEYS],
            ['行動', ACTION_KEYS],
          ] as const
        ).map(([t, keys]) => (
          <div key={t}>
            <p className="mb-1.5 text-sm font-bold text-stone-600">{t}</p>
            <div className="space-y-2">
              {keys.map((k) => {
                const v = n[k];
                return (
                  <button
                    key={k}
                    onClick={() => setN({ ...n, [k]: !v })}
                    className={`flex min-h-12 w-full items-center gap-3 rounded-xl border-2 px-3 text-left ${v ? 'border-brand-500 bg-brand-50 font-bold text-brand-700' : 'border-stone-200 bg-white text-stone-600'}`}
                  >
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 text-sm ${v ? 'border-brand-500 bg-brand-500 text-white' : 'border-stone-300'}`}>
                      {v ? '✓' : ''}
                    </span>
                    {NIGHT_LABEL[k]}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <div className="flex gap-2">
          <button
            onClick={() => setN(Object.fromEntries(NIGHT_KEYS.map((k) => [k, false])))}
            className={`h-11 flex-1 rounded-xl border-2 text-sm ${NIGHT_KEYS.every((k) => n[k] === false) ? 'border-stone-500 bg-stone-100 font-bold text-stone-700' : 'border-stone-200 text-stone-500'}`}
          >
            どれもしなかった
          </button>
          {touched && (
            <button onClick={() => setN({})} className="h-11 shrink-0 px-2 text-xs text-stone-400">
              未入力に戻す
            </button>
          )}
        </div>
        <p className="text-[11px] text-stone-400">1つでも入れた日は、押していない項目を「しなかった」として保存します。</p>
      </div>
    </EditSheet>
  );
}
