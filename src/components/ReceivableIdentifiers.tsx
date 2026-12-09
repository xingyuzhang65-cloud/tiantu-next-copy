import { receivableIdentifiers, type ReceivableIdentifiers, type SplitChargeType } from './receivableSplitFields';

export function ChargeType({ value }: { value: SplitChargeType }) {
  return <span className={`inline-flex rounded border px-1.5 py-0.5 text-[11px] leading-tight ${value === '头程' ? 'border-sky-200 bg-sky-50 text-sky-800' : 'border-teal-200 bg-teal-50 text-teal-800'}`}>{value}</span>;
}

export function ReceivableNumbers({ row, onOpen }: { row: ReceivableIdentifiers; onOpen?: () => void }) {
  return <span className="block space-y-0.5 text-left">
    {receivableIdentifiers(row).map((number, index) => {
      const value = number.trim();
      return <span key={index} className="block min-h-[1.35em] truncate text-slate-700" title={value || undefined}>
        {value && (index === 1 && onOpen ? <button type="button" className="rv-link font-semibold" onClick={onOpen}>{value}</button> : value)}
      </span>;
    })}
  </span>;
}
