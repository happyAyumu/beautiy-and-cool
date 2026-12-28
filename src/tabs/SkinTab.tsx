import { useCallback, useState } from 'react';
import BeautyTab from './BeautyTab';
import CareTab, { useCareStatus, type CareView } from './CareTab';
import Segment from '../components/Segment';

type View = 'calendar' | CareView;

/** 肌: 美容のカレンダーと、ケア（週間チェック・購入判断・手持ち品・成分辞書） */
export default function SkinTab({ openInput }: { openInput: (date: string) => void }) {
  const [view, setView] = useState<View>('calendar');
  const [openSheet, setOpenSheet] = useState<string>();
  const status = useCareStatus();
  const onOpened = useCallback(() => setOpenSheet(undefined), []);

  return (
    <div>
      <Segment
        value={view}
        onChange={setView}
        options={[
          ['calendar', 'カレンダー'],
          ['weekly', '週間'],
          ['purchase', '購入判断'],
          ['owned', '手持ち'],
          ['dict', '辞書'],
        ]}
        dots={{ weekly: status && !status.weekDone ? 'bg-brand-500' : undefined, purchase: status?.due.length ? 'bg-amber-500' : undefined }}
      />
      {status?.due.map((s) => (
        <button
          key={s.id}
          onClick={() => {
            setView('purchase');
            setOpenSheet(s.id);
          }}
          className="mb-3 w-full rounded-2xl border-2 border-amber-200 bg-amber-50 p-3 text-left text-sm text-amber-900"
        >
          「{s.name}」を使い始めて2週間です。良い / 変化なし / 悪化 を記録してください ›
        </button>
      ))}
      {view === 'calendar' ? <BeautyTab openInput={openInput} /> : <CareTab view={view} openSheet={openSheet} onOpened={onOpened} />}
    </div>
  );
}
