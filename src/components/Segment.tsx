/** 画面上部の切り替え（丸いボタンの並び）。dot を渡すと右上に印を付ける */
export default function Segment<T extends string>({
  value, options, onChange, dots,
}: {
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
  dots?: Partial<Record<T, string>>;
}) {
  return (
    <div className="mb-4 grid gap-1 rounded-2xl bg-white p-1 shadow-sm" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map(([v, label]) => (
        <button
          key={v}
          onClick={() => {
            onChange(v);
            window.scrollTo(0, 0);
          }}
          className={`relative min-h-10 whitespace-nowrap rounded-xl px-0.5 leading-tight ${options.length >= 5 ? 'text-[12px]' : 'text-[13px]'} ${value === v ? 'bg-brand-500 font-bold text-white' : 'text-stone-500'}`}
        >
          {label}
          {dots?.[v] && <span className={`absolute right-1 top-1 h-2 w-2 rounded-full ring-2 ring-white ${dots[v]}`} />}
        </button>
      ))}
    </div>
  );
}
