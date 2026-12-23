import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, RotateCcw, Search, Settings } from 'lucide-react';
import OvertimeDateRange from './OvertimeDateRange';
import { ReceivableDialog } from './ReceivableDetailsDrawer';
import { createWorkbook } from './overtimeWorkbook';
import './ReceivableDetailsPage.css';
import './ReceivableList.css';
import { matchesInstruction } from './receivableSplitFields';
import SearchSelect from './SearchSelect';

export type FilterValues = Record<string, string | [string, string]>;
export interface FinanceField {
  key: string;
  label: string;
  options?: string[];
  optionsFor?: (draft: FilterValues) => string[];
  searchable?: boolean;
  date?: boolean;
  emptyOption?: string;
  placeholder?: string;
  amount?: boolean;
}

export function filterOptions<T>(rows: T[], select: (row: T) => string) {
  return [...new Set(rows.map(select).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'zh-CN'));
}

export function matchesQuery(values: string | string[], query: string, exactBatch = false) {
  const terms = query.toLowerCase().split(/[,，;；\s]+/).filter(Boolean);
  const candidates = (Array.isArray(values) ? values : [values]).map(value => value.toLowerCase());
  return !terms.length || terms.some(term => candidates.some(value => exactBatch && terms.length > 1 ? value === term : value.includes(term)));
}

export function matchesFinanceFilters(fields: FinanceField[], values: FilterValues, read: (key: string) => string | string[] | number) {
  return fields.every(({ key, date, options, amount }) => {
    const query = values[key];
    if (!query) return true;
    const value = read(key);
    if (date && Array.isArray(query)) {
      const [from, to] = query;
      return (!from && !to) || (!!value && (!from || String(value) >= from) && (!to || String(value) <= to));
    }
    if (typeof query !== 'string') return true;
    if (key === 'instructionNo') return (Array.isArray(value) ? value : [String(value)]).some(item => matchesInstruction(item, query));
    if (amount) return Number.isFinite(Number(query)) && value === Math.round(Number(query) * 100);
    if (options) return value === query;
    return matchesQuery(typeof value === 'number' ? String(value) : value, query, key === 'waybillNo' || key === 'groupNo' || key === 'billNo' || key === 'referenceNo');
  });
}

export const formatMoney = (cents: number) => (cents / 100).toLocaleString('zh-CN', { useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function downloadFinanceWorkbook(title: string, headers: string[], data: (string | number)[][]) {
  const url = URL.createObjectURL(createWorkbook(headers, data, title));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${title}.xlsx`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function FinanceFilters({ label, fields, onApply, collapsedCount = 4, defaultExpanded = true }: {
  label: string;
  fields: FinanceField[];
  onApply: (filters: FilterValues) => void;
  collapsedCount?: number;
  defaultExpanded?: boolean;
}) {
  const [draft, setDraft] = useState<FilterValues>({});
  const [expanded, setExpanded] = useState(defaultExpanded);
  return <form className="rv-card rv-filters rf-filters" aria-label={label} onSubmit={event => { event.preventDefault(); onApply(draft); }}>
    <div className="rv-filter-grid">
      {fields.slice(0, expanded ? fields.length : collapsedCount).map(field => {
        const value = draft[field.key];
        if (field.date) {
          const [from, to] = Array.isArray(value) ? value : ['', ''];
          return <div className="rv-date-filter" key={field.key}><OvertimeDateRange label={field.label} from={from} to={to} onChange={(start, end) => setDraft(current => ({ ...current, [field.key]: [start, end] }))} /></div>;
        }
        const options = field.optionsFor?.(draft) ?? field.options;
        const change = (next: string) => setDraft(current => {
          const updated = { ...current, [field.key]: next };
          for (const dependent of fields) {
            const selected = updated[dependent.key];
            if (dependent.optionsFor && typeof selected === 'string' && selected && !dependent.optionsFor(updated).includes(selected)) {
              delete updated[dependent.key];
            }
          }
          return updated;
        });
        if (options && field.searchable) return <div className="rv-field" key={field.key}>
          <span>{field.label}</span>
          <SearchSelect label={field.label} options={options} value={String(value ?? '')} onChange={change} placeholder={field.emptyOption ?? field.label} />
        </div>;
        return <label className="rv-field" key={field.key}>
          <span>{field.label}</span>
          {options ? <select value={String(value ?? '')} onChange={event => change(event.target.value)}>
            <option value="">{field.emptyOption ?? field.placeholder ?? field.label}</option>{options.map(option => <option key={option}>{option}</option>)}
          </select> : <input type={field.amount ? 'number' : 'text'} step={field.amount ? '0.01' : undefined} placeholder={field.placeholder ?? field.label} maxLength={2000} value={String(value ?? '')} onChange={event => change(event.target.value)} />}
        </label>;
      })}
      <div className="rv-filter-actions">
        <button className="rv-button rv-primary"><Search size={14} />查询</button>
        <button type="button" className="rv-button" onClick={() => { setDraft({}); onApply({}); }}><RotateCcw size={13} />重置</button>
        <button type="button" className="rv-button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}{expanded ? '收起' : '展开'}</button>
      </div>
    </div>
  </form>;
}

export interface FinanceColumn<T> {
  label: string;
  width: number;
  read: (row: T) => ReactNode;
  fixed?: 'left' | 'right';
}

interface FinanceListProps<T> {
  label: string;
  rows: T[];
  columns: FinanceColumn<T>[];
  selected: string[];
  onSelect: (ids: string[]) => void;
  defaultPageSize: number;
  tabs?: ReactNode;
  actions: ReactNode;
}

export function FinanceList<T extends { id: string }>({ label, rows, columns, selected, onSelect, defaultPageSize, tabs, actions }: FinanceListProps<T>) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [jumpPage, setJumpPage] = useState('1');
  const [hidden, setHidden] = useState<string[]>([]);
  const [settings, setSettings] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const selectAll = useRef<HTMLInputElement>(null);
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const first = Math.max(2, Math.min(currentPage - 2, pageCount - 5));
  const pageNumbers = pageCount <= 7 ? Array.from({ length: pageCount }, (_, i) => i + 1)
    : [1, ...Array.from({ length: 5 }, (_, i) => first + i), pageCount];
  const pageRows = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const pageIds = pageRows.map(row => row.id);
  const all = pageIds.length > 0 && pageIds.every(id => selected.includes(id));
  const some = !all && pageIds.some(id => selected.includes(id));
  const visible = columns.filter(column => !hidden.includes(column.label));

  useEffect(() => { setPage(1); }, [rows]);
  useEffect(() => { if (selectAll.current) selectAll.current.indeterminate = some; }, [some]);
  useEffect(() => { setJumpPage(String(currentPage)); scroller.current?.scrollTo({ top: 0 }); }, [currentPage, pageSize, rows]);

  const columnProps = visible.map((column, index) => ({
    className: column.fixed ? `rv-sticky-${column.fixed === 'left' ? 'start' : 'end'}` : undefined,
    style: {
      width: column.width,
      left: column.fixed === 'left' ? 36 : undefined,
      right: column.fixed === 'right' ? visible.slice(index + 1).filter(item => item.fixed === 'right').reduce((sum, item) => sum + item.width, 0) : undefined,
    },
  }));

  return <section className="rv-card rv-list rf-list" aria-label={label}>
    {tabs}
    <div className="rv-toolbar">{actions}{selected.length > 0 && <span className="rv-selected" role="status">已选 {selected.length} 条</span>}
      <button type="button" className="rv-button rv-primary rv-column-button" aria-label="列设置" title="列设置" onClick={() => setSettings(true)}><Settings size={15} /></button>
    </div>
    <div className="rv-scroll-table" ref={scroller}>
      <table style={{ width: 36 + visible.reduce((sum, column) => sum + column.width, 0) }}>
        <thead><tr><th scope="col" className="rv-sticky-start rv-check"><input type="checkbox" ref={selectAll} aria-label="选择本页" disabled={!pageIds.length} checked={all} onChange={() => onSelect(all ? selected.filter(id => !pageIds.includes(id)) : [...new Set([...selected, ...pageIds])])} /></th>
          {visible.map((column, index) => <th scope="col" key={column.label} {...columnProps[index]}>{column.label}</th>)}
        </tr></thead>
        <tbody>{pageRows.map(row => <tr key={row.id} className={selected.includes(row.id) ? 'is-selected' : undefined}>
          <td className="rv-sticky-start rv-check"><input type="checkbox" aria-label={`选择 ${row.id}`} checked={selected.includes(row.id)} onChange={event => onSelect(event.target.checked ? [...selected, row.id] : selected.filter(id => id !== row.id))} /></td>
          {visible.map((column, index) => {
            const value = column.read(row);
            return <td key={column.label} {...columnProps[index]} title={typeof value === 'string' ? value : undefined}>{value === '' || value == null ? '—' : value}</td>;
          })}
        </tr>)}</tbody>
      </table>
      {!pageRows.length && <div className="rv-empty-visible" role="status">暂无符合条件的记录</div>}
    </div>
    <footer className="rv-pagination">
      <span aria-live="polite">共 {rows.length} 条</span>
      <select aria-label="每页条数" value={pageSize} onChange={event => { setPageSize(Number(event.target.value)); setPage(1); }}>{[20, 50, 100, 500].map(size => <option key={size} value={size}>{size} 条/页</option>)}</select>
      <button type="button" className="rv-icon" aria-label="上一页" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={15} /></button>
      {pageNumbers.map((number, index) => <span key={number}>
        {index > 0 && number > pageNumbers[index - 1] + 1 && <span aria-hidden="true"> … </span>}
        <button type="button" className="rv-page-number" aria-current={currentPage === number ? 'page' : undefined} onClick={() => setPage(number)}>{number}</button>
      </span>)}
      <button type="button" className="rv-icon" aria-label="下一页" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}><ChevronRight size={15} /></button>
      <form className="rv-page-jump" onSubmit={event => { event.preventDefault(); setPage(Math.max(1, Math.min(Number(jumpPage) || 1, pageCount))); }}><label>前往<input aria-label="页码" type="number" min="1" max={pageCount} value={jumpPage} onChange={event => setJumpPage(event.target.value)} />页</label></form>
    </footer>
    {settings && <ReceivableDialog title="列设置" onClose={() => setSettings(false)}>
      <div className="rv-column-settings">{columns.filter(column => !column.fixed).map(column => <label key={column.label}><input type="checkbox" checked={!hidden.includes(column.label)} onChange={event => setHidden(event.target.checked ? hidden.filter(name => name !== column.label) : [...hidden, column.label])} />{column.label}</label>)}</div>
      <div className="rv-dialog-actions"><button type="button" className="rv-button" onClick={() => setHidden([])}>恢复默认</button><button type="button" className="rv-button rv-primary" onClick={() => setSettings(false)}>完成</button></div>
    </ReceivableDialog>}
  </section>;
}
