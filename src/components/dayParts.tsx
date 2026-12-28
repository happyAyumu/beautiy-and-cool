import { useRef, useState } from 'react';
import { SLOT_LABEL, TIMING_LABEL, TIMINGS, type PhotoSlot, type Product, type ProductKind, type Timing } from '../db';
import { resizeToJpeg } from '../lib/image';
import { useObjectUrl } from '../lib/useObjectUrl';
import { chip } from './ScoreButtons';
import PhotoViewer from './PhotoViewer';

// 「今日」の入力シートで使う部品
export const norm = (s: string) => s.trim().replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[，,．。]/g, '.');

export function parseDecimal(s: string, min: number, max: number): number | undefined | 'error' {
  const t = norm(s);
  if (t === '') return undefined;
  if (!/^\d+(\.\d*)?$/.test(t)) return 'error';
  const n = Math.round(Number(t) * 10) / 10;
  return n < min || n > max ? 'error' : n;
}

export function parseInt0(s: string, max = 999): number | undefined | 'error' {
  const t = norm(s);
  if (t === '') return undefined;
  if (!/^\d+$/.test(t)) return 'error';
  const n = Number(t);
  return n > max ? 'error' : n;
}

export function usageSummary(items: Product[], usage: Record<string, Timing[]>): string {
  if (items.length === 0) return 'まだ登録がありません';
  const used = items.filter((p) => usage[p.id]?.length);
  if (used.length === 0) return `${items.length}件・まだ記録なし`;
  return used.map((p) => `${p.name} ${usage[p.id].map((t) => TIMING_LABEL[t]).join('・')}`).join(' / ');
}

export function EditButton({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex h-9 items-center gap-1 text-sm text-stone-400">
      編集する
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" />
      </svg>
    </button>
  );
}

export function UsageList({
  items, usage, toggle, kind, onAdd,
}: {
  items: Product[];
  usage: Record<string, Timing[]>;
  toggle: (id: string, t: Timing) => void;
  kind: ProductKind;
  onAdd: () => void;
}) {
  if (items.length === 0)
    return (
      <button onClick={onAdd} className="h-12 w-full rounded-xl border-2 border-dashed border-stone-200 text-sm text-stone-400">
        ＋ {kind === 'medicine' ? '使っている薬' : kind === 'supplement' ? '飲んでいるサプリ・薬' : kind === 'makeup' ? '使っているメイク用品' : '使っている化粧水など'}を追加する
      </button>
    );
  return (
    <ul className="divide-y divide-stone-100">
      {items.map((p) => (
        <li key={p.id} className="py-3 first:pt-0 last:pb-0">
          <p className="mb-2 text-stone-700">
            {p.category && <span className="mr-2 rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-500">{p.category}</span>}
            {p.name}
            {!p.active && <span className="ml-2 text-xs text-stone-400">（使用をやめたもの）</span>}
          </p>
          <div className="grid grid-cols-4 gap-2">
            {TIMINGS.map((t) => (
              <button key={t} onClick={() => toggle(p.id, t)} className={chip(!!usage[p.id]?.includes(t))}>
                {TIMING_LABEL[t]}
              </button>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-sm font-bold text-stone-600">{label}</p>
      {hint && <p className="mb-1.5 text-xs text-stone-400">{hint}</p>}
      <div className={hint ? '' : 'mt-1'}>{children}</div>
    </div>
  );
}

export function PhotoInput({ slot, blob, onChange }: { slot: PhotoSlot; blob?: Blob; onChange: (b?: Blob) => void }) {
  const url = useObjectUrl(blob);
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState(false);
  return (
    <div className="text-center">
      <button
        type="button"
        onClick={() => (blob ? setView(true) : ref.current?.click())}
        className="flex aspect-square w-full flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-brand-200 bg-brand-50 text-sm text-brand-500"
      >
        {busy ? (
          '処理中…'
        ) : url ? (
          <img src={url} alt={SLOT_LABEL[slot]} className="h-full w-full object-cover" />
        ) : (
          <>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
            <span className="mt-1 text-xs">追加</span>
          </>
        )}
      </button>
      <p className="mt-1 text-xs text-stone-500">{SLOT_LABEL[slot]}</p>
      {blob && (
        <div className="flex justify-center gap-3 text-xs">
          <button className="h-8 text-brand-600" onClick={() => ref.current?.click()}>
            変更
          </button>
          <button className="h-8 text-stone-400" onClick={() => onChange(undefined)}>
            削除
          </button>
        </div>
      )}
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          setBusy(true);
          try {
            onChange(await resizeToJpeg(f));
          } catch {
            alert('画像を読み込めませんでした');
          } finally {
            setBusy(false);
          }
        }}
      />
      {view && blob && <PhotoViewer blob={blob} onClose={() => setView(false)} />}
    </div>
  );
}
