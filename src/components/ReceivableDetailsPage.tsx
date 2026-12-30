import {amountTitle,calculate,historyRules} from './trucking';
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, RotateCcw, Search, Settings } from 'lucide-react';
import OvertimeDateRange from './OvertimeDateRange';
import { FeeLines } from './SurchargeApplication';
import { useWorkflow } from './surchargeWorkflow';
import ReceivableDetailsDrawer, { ReceivableDialog } from './ReceivableDetailsDrawer';
import { createWorkbook } from './overtimeWorkbook';
import { demoReviewer, feeTotal, feeValue, loadReceivables, localDateTime, receivableStatuses, reviewTime, saveReceivableChanges, type ReceivableRow, type ReceivableStatus } from './receivableDetailsData';
import './ReceivableDetailsPage.css';
import { ChargeType, ReceivableNumbers } from './ReceivableIdentifiers';
import { instructionSearchPlaceholder, matchesInstruction, receivableChargeType, receivableIdentifiers, receivableRowKey, splitChargeTypes } from './receivableSplitFields';
import { departureOptions, departureLabel, departurePortText } from './departurePorts';

type DateKey = 'pickedAt' | 'orderedAt' | 'reviewedAt';
type TextKey = Exclude<keyof ReceivableRow, DateKey> | 'keyword' | 'auditStatus' | 'reviewer';
type DateRange = [string, string];
type Filters = Partial<Record<TextKey, string>> & Partial<Record<DateKey, DateRange>> & { searchBy: 'keyword' | 'waybillNo' | 'references' | 'instructionNo' };
type FilterField =
  | { key: DateKey; label: string; kind: 'date' }
  | { key: TextKey; label: string; kind?: 'batch' | 'select' | 'multi'; placeholder?: string };

const filterFields: FilterField[] = [
  { key: 'keyword', label: '关键字', kind: 'batch', placeholder: '输入运单号、指令单号等，多个用“;”隔开' },
  { key: 'groupNo', label: '集团单号', kind: 'batch', placeholder: '支持批量查询' },
  { key: 'businessUnit', label: '经营单位' },
  { key: 'billOfLadingNo', label: '提单号', kind: 'batch', placeholder: '输入提单号（支持批量）' },
  { key: 'instructionNo', label: '指令单号', kind: 'batch', placeholder: instructionSearchPlaceholder },
  { key: 'chargeType', label: '费用类型', kind: 'select', placeholder: '全部' },
  { key: 'confirmed', label: '确认数据', kind: 'select' },
  { key: 'customer', label: '客户' },
  { key: 'service', label: '服务', kind: 'select' },
  { key: 'pickedAt', label: '拣货时间', kind: 'date' },
  { key: 'settlement', label: '结算方式', kind: 'select' },
  { key: 'zip', label: '邮编', placeholder: '支持模糊查询' },
  { key: 'warehouse', label: '仓库代码' },
  { key: 'flag', label: '标识', kind: 'select' },
  { key: 'customerType', label: '客户类型', kind: 'select' },
  { key: 'salesRep', label: '销售代表', kind: 'select' },
  { key: 'followUpRep', label: '跟单代表' },
  { key: 'financeRep', label: '财务代表' },
  { key: 'country', label: '国家' },
  { key: 'station', label: '拣货货站' },
  { key: 'departurePort', label: '起运港', kind: 'multi' },
  { key: 'auditStatus', label: '审核状态', kind: 'select' },
  { key: 'locked', label: '锁单', kind: 'select' },
  { key: 'customs', label: '报关方式', kind: 'select' },
  { key: 'tax', label: '交税方式', kind: 'select' },
  { key: 'goods', label: '物品属性', kind: 'select' },
  { key: 'containerNo', label: '柜号', kind: 'batch', placeholder: '输入柜号，多个用“;”隔开' },
  { key: 'orderedAt', label: '下单时间', kind: 'date' },
  { key: 'reviewedAt', label: '审核时间', kind: 'date' },
  { key: 'reviewer', label: '审核人', kind: 'select' },
];

const initialFilters: Filters = { searchBy: 'keyword', pickedAt: ['2026-11-08 16:38:00', '2026-12-08 23:59:59'] };
const tabs = [...receivableStatuses, '全部'] as const;
type StatusTab = ReceivableStatus | '全部';

function filterValue(row: ReceivableRow, key: TextKey) {
  if (key === 'chargeType') return receivableChargeType(row);
  if (key === 'auditStatus') return reviewTime(row) ? '已审核' : '未审核';
  if (key === 'reviewer') return reviewTime(row) ? demoReviewer : '';
  if (key === 'keyword') return row.waybillNo;
  return String(row[key] ?? '');
}

function matchesFilters(row: ReceivableRow, filters: Filters) {
  return filterFields.every((field) => {
    if (field.kind === 'multi') return true;
    if (field.kind === 'date') {
      const [from, to] = filters[field.key] ?? ['', ''];
      if (!from && !to) return true;
      const value = field.key === 'reviewedAt' ? reviewTime(row) : row[field.key];
      return !!value && (!from || value >= from) && (!to || value <= to);
    }
    const query = filters[field.key]?.trim().toLowerCase();
    if (!query) return true;
    const keywordType = field.key === 'keyword' ? filters.searchBy : undefined;
    if (field.key === 'instructionNo' || keywordType === 'instructionNo') return matchesInstruction(row.instructionNo, query);
    const value = filterValue(row, field.key).toLowerCase();
    if (field.kind === 'select') return value === query;
    if (field.kind !== 'batch') return value.includes(query);
    const tokens = query.split(/[;,，；\s]+/).filter(Boolean);
    const searchValues = keywordType ? {
      keyword: [row.waybillNo, row.groupNo, row.instructionNo ?? '', ...row.references],
      waybillNo: [row.waybillNo],
      references: row.references,
    }[keywordType].map(item => item.toLowerCase()) : [value];
    return tokens.length === 0 || tokens.some(token => searchValues.some(item => item.includes(token)));
  });
}

interface Column {
  key: keyof ReceivableRow | 'receivable' | 'trucking';
  label: string;
  width: number;
  render?: (row: ReceivableRow) => ReactNode;
}

const columns: Column[] = [
  { key: 'chargeType', label: '费用类型', width: 83, render: row => <ChargeType value={receivableChargeType(row)} /> },
  { key: 'groupNo', label: '集团单号', width: 132 }, { key: 'customer', label: '客户名称', width: 118 },
  { key:'trucking',label:amountTitle,width:164 },
  { key: 'service', label: '服务', width: 158 }, { key: 'businessUnit', label: '经营单位', width: 90 },
  { key: 'applicationNote', label: '申请备注', width: 115 }, { key: 'extraRequest', label: '附加费申请', width: 108 },
  { key: 'salesRep', label: '销售代表', width: 90 }, { key: 'followUpRep', label: '跟单代表', width: 90 },
  { key: 'financeRep', label: '财务代表', width: 90 }, { key: 'country', label: '国家或地区', width: 95 },
  { key: 'density', label: '密度比', width: 72 }, { key: 'customerLevel', label: '客户等级', width: 85 },
  { key: 'settlement', label: '结算方式', width: 87 }, { key: 'pieces', label: '件数', width: 62 },
  { key: 'actualWeight', label: '实重', width: 70 }, { key: 'volumeWeight', label: '材重', width: 70 },
  { key: 'volume', label: '体积', width: 64 }, { key: 'billedWeight', label: '收费重', width: 72 },
  { key: 'flag', label: '标识', width: 112 },
  { key: 'receivable', label: '应收', width: 230, render: row => <FeeLines fees={row.fees} showTotal /> },
  { key: 'internalNote', label: '内部备注', width: 122 }, { key: 'note', label: '备注', width: 115 },
  { key: 'station', label: '拣货货站', width: 92 }, { key: 'departurePort', label: '起运港', width: 92, render: row => departurePortText(row.departurePort) }, { key: 'pickedAt', label: '拣货时间', width: 152 },
  { key: 'orderedAt', label: '下单时间', width: 152 }, { key: 'locked', label: '锁单', width: 62 },
  { key: 'warehouse', label: '仓库代码', width: 94 }, { key: 'zip', label: '邮编', width: 82 },
  { key: 'customs', label: '报关方式', width: 94 }, { key: 'tax', label: '交税方式', width: 90 },
  { key: 'goods', label: '物品属性', width: 105 }, { key: 'vatNo', label: 'VAT号', width: 106 },
  { key: 'itemCount', label: '品名数量', width: 80 }, { key: 'declaredValue', label: '申报价值', width: 80 },
  { key: 'commissionRate', label: '提成单价', width: 80 }, { key: 'commission', label: '提成金额', width: 80, render: (row) => row.commission === '' ? '—' : row.commission.toFixed(2) },
];

const fixedColumns = [
  { label: '审核状态', width: 86, render: (row: ReceivableRow) => {
    const reviewed = !!reviewTime(row);
    return <span className={`rv-status${reviewed ? ' is-reviewed' : ''}`}>{reviewed ? '已审核' : '未审核'}</span>;
  } },
  { label: '审核时间', width: 132, render: (row: ReceivableRow) => reviewTime(row) || '—' },
  { label: '审核人', width: 78, render: (row: ReceivableRow) => reviewTime(row) ? demoReviewer : '—' },
  { label: '操作', width: 62 },
];
const fixedWidth = fixedColumns.reduce((width, column) => width + column.width, 0);
const fixedStyles = fixedColumns.map((column, index): CSSProperties => ({
  width: column.width,
  right: fixedColumns.slice(index + 1).reduce((width, item) => width + item.width, 0),
}));

function exportRows(rows: ReceivableRow[], byWaybill: boolean) {
  const rules=historyRules();
  const headers = byWaybill
    ? ['指令单号', '运单号', '客户单号', '费用类型', '集团单号', '客户名称', amountTitle, '经营单位', '服务', '起运港', '运单状态', '审核状态', '应收合计(CNY)', '应收追加合计(CNY)']
    : ['指令单号', '运单号', '客户单号', '费用类型', '集团单号', '客户名称', amountTitle, '起运港', '费用归属', '费用名称', '计量单位', '单价(原币)', '币种', '原币应收金额', '汇率', '人民币应收金额', '审核状态', '计费重量(KG)', '费用创建时间'];
  const values = byWaybill
    ? rows.map(row => [...receivableIdentifiers(row), receivableChargeType(row), row.groupNo, row.customer, calculate(row,rules).amount ?? '', row.businessUnit, row.service, row.departurePort || '', row.status, filterValue(row, 'auditStatus'), feeTotal(row.fees), feeTotal(row.additions)])
    : rows.flatMap(row => [
      ...row.fees.map(fee => ({ fee, source: '应收明细' })),
      ...row.additions.map(fee => ({ fee, source: '应收追加明细' })),
    ].map(({ fee, source }) => [...receivableIdentifiers(row), receivableChargeType(row), row.groupNo, row.customer, calculate(row,rules).amount ?? '', row.departurePort || '', source, fee.name, fee.unit, fee.unitPrice, fee.currency, fee.amount, fee.rate, feeValue(fee), fee.reviewedAt ? '已审核' : '未审核', fee.billingWeight ?? '', fee.addedAt]));
  if (!values.length) return false;
  const title = byWaybill ? '应收明细-运单维度' : '应收明细-费用维度';
  const url = URL.createObjectURL(createWorkbook(headers, values, title));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${title}.xlsx`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

interface PageProps {
  target?: string;
  addToast: (text: string, type: 'success' | 'info' | 'warning') => void;
}

export default function ReceivableDetailsPage({ addToast, target }: PageProps) {
  const [rows, setRows] = useState(loadReceivables);
  const workflow = useWorkflow();
  useEffect(() => { setRows(loadReceivables()); }, [workflow]);
  const withDiscounts = rows.some(r => r.fees.some(f => f.billingWeight != null));
  const defaults: Filters = withDiscounts || rows.some(row => row.service === '海外拦截') ? { searchBy: 'keyword' } : initialFilters;
  const start: Filters = target ? { searchBy: 'waybillNo', keyword: target } : defaults;
  const [draft, setDraft] = useState<Filters>(start);
  const [filters, setFilters] = useState<Filters>(start);
  const [draftPorts, setDraftPorts] = useState<string[]>([]);
  const [portFilters, setPortFilters] = useState<string[]>([]);
  const [portDropdownOpen, setPortDropdownOpen] = useState(false);
  const [expanded, setExpanded] = useState(true);
  const [tab, setTab] = useState<StatusTab>(target || withDiscounts ? '全部' : '已收货');
  const [selected, setSelected] = useState<string[]>([]);
  const [pageSize, setPageSize] = useState(100);
  const [page, setPage] = useState(1);
  const [jumpPage, setJumpPage] = useState('1');
  const [hiddenColumns, setHiddenColumns] = useState<string[]>([]);
  const [batchMenu, setBatchMenu] = useState(false);
  const [panel, setPanel] = useState<'columns' | 'statistics' | 'audit' | null>(null);
  const [auditError, setAuditError] = useState('');
  const [drawerId, setDrawerId] = useState<string | null>(() => {
    const match = target && rows.find(row => row.waybillNo === target && !row.instructionNo);
    return match ? receivableRowKey(match) : null;
  });
  const table = useRef<HTMLDivElement>(null);
  const selectAll = useRef<HTMLInputElement>(null);
  const portOptions = [...new Set([...departureOptions().map(departureLabel), ...rows.map(row => row.departurePort).filter(Boolean)])];
  const filtered = rows.filter(row => matchesFilters(row, filters) && (!portFilters.length || portFilters.includes(row.departurePort)));
  const inTab = tab === '全部' ? filtered : filtered.filter(row => row.status === tab);
  const pageCount = Math.max(1, Math.ceil(inTab.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageRows = inTab.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const selectedInTab = inTab.filter(row => selected.includes(receivableRowKey(row)));
  const auditCandidates = selectedInTab.filter(row => [...row.fees, ...row.additions].some(fee => !fee.reviewedAt));
  let rules:ReturnType<typeof historyRules>|undefined;
  try {rules=historyRules()} catch {rules=undefined}
  const visibleColumns = columns.filter(column => !hiddenColumns.includes(column.key));
  const drawerRow = rows.find(row => receivableRowKey(row) === drawerId);
  const allOnPageSelected = pageRows.length > 0 && pageRows.every(row => selected.includes(receivableRowKey(row)));
  const partialPageSelected = !allOnPageSelected && pageRows.some(row => selected.includes(receivableRowKey(row)));

  useEffect(() => { if (selectAll.current) selectAll.current.indeterminate = partialPageSelected; }, [partialPageSelected]);
  useEffect(() => { table.current?.scrollTo({ top: 0 }); setJumpPage(String(currentPage)); }, [currentPage, filters, tab, pageSize]);

  function apply(next: Filters, nextPorts: string[] = portFilters) {
    setFilters(next);
    setPortFilters(nextPorts);
    setSelected([]);
    setPage(1);
  }

  function updateRows(next: ReceivableRow[], message: string) {
    try {
      saveReceivableChanges(next);
      setRows(next);
      addToast(message, 'success');
      return true;
    } catch {
      addToast('浏览器存储不可用，本次操作未保存。', 'warning');
      return false;
    }
  }

  function auditSelected() {
    const reviewedAt = localDateTime();
    const ids = new Set(auditCandidates.map(receivableRowKey));
    const next = rows.map(row => ids.has(receivableRowKey(row)) ? {
      ...row,
      fees: row.fees.map(fee => fee.reviewedAt ? fee : { ...fee, reviewedAt }),
      additions: row.additions.map(fee => fee.reviewedAt ? fee : { ...fee, reviewedAt }),
    } : row);
    if (updateRows(next, `已审核 ${ids.size} 票运单的费用`)) {
      setSelected([]);
      setPanel(null);
    } else {
      setAuditError('浏览器存储不可用，审核结果未保存。');
    }
  }

  function download(byWaybill: boolean, selectedOnly = false) {
    const exportData = selectedInTab.length || selectedOnly ? selectedInTab : inTab;
    try { if (!exportRows(exportData, byWaybill)) addToast('当前没有可导出的数据', 'warning'); } catch {addToast('导出失败，请重试','warning')}
  }

  function togglePageSelection() {
    const ids = pageRows.map(receivableRowKey);
    setSelected(current => allOnPageSelected ? current.filter(id => !ids.includes(id)) : [...new Set([...current, ...ids])]);
  }

  function goToPage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = Math.max(1, Math.min(Number(jumpPage) || 1, pageCount));
    setPage(next);
    setJumpPage(String(next));
  }

  return (
    <main className="rv-page" aria-label="应收明细">
      <form className="rv-filters rv-card" aria-label="应收明细查询" onSubmit={(event) => { event.preventDefault(); setPortDropdownOpen(false); apply(draft, draftPorts); }}>
        <div className="rv-filter-grid">
          {filterFields.slice(0, expanded ? filterFields.length : 8).map((field) => {
            if (field.key === 'departurePort') {
              const allPortsSelected = portOptions.length > 0 && portOptions.every(port => draftPorts.includes(port));
              return <div className="rv-field rv-multi-field" key={field.key}><span>{field.label}</span>
                <div className="rv-multi" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPortDropdownOpen(false); }}>
                  <button type="button" className="rv-multi-toggle" aria-haspopup="listbox" aria-expanded={portDropdownOpen} onClick={() => setPortDropdownOpen(open => !open)}>
                    <span>{draftPorts.length === 0 ? '全部' : draftPorts.length === 1 ? draftPorts[0] : `已选 ${draftPorts.length} 个`}</span>
                    <ChevronDown size={14} />
                  </button>
                  {portDropdownOpen && <div className="rv-multi-menu" role="listbox" aria-multiselectable="true" aria-label="起运港">
                    <label className="rv-multi-all"><input type="checkbox" checked={allPortsSelected} onChange={() => setDraftPorts(allPortsSelected ? [] : [...portOptions])} />全选</label>
                    {portOptions.map(port => <label key={port}><input type="checkbox" checked={draftPorts.includes(port)} onChange={event => setDraftPorts(current => event.target.checked ? [...current, port] : current.filter(item => item !== port))} />{port}</label>)}
                  </div>}
                </div>
              </div>;
            }
            if (field.kind === 'date') {
              const [from, to] = draft[field.key] ?? ['', ''];
              return <div className="rv-date-filter" data-date-field={field.key} key={field.key}><OvertimeDateRange label={field.label} from={from} to={to} onChange={(start, end) => setDraft(current => ({ ...current, [field.key]: [start, end] }))} /></div>;
            }
            if (field.key === 'keyword') {
              return <div className="rv-keyword" key={field.key}>
                <select aria-label="查询单号类型" value={draft.searchBy} onChange={(event) => setDraft(current => ({ ...current, searchBy: event.target.value as Filters['searchBy'] }))}>
                  <option value="keyword">关键字</option><option value="waybillNo">运单号</option><option value="references">参考号</option><option value="instructionNo">指令单号</option>
                </select>
                <input aria-label="关键字" maxLength={2000} placeholder={draft.searchBy === 'instructionNo' ? instructionSearchPlaceholder : field.placeholder} value={draft.keyword ?? ''} onChange={(event) => setDraft(current => ({ ...current, keyword: event.target.value }))} />
              </div>;
            }
            const options = field.key === 'chargeType' ? splitChargeTypes : field.kind === 'select' ? [...new Set(rows.map(row => filterValue(row, field.key)).filter(Boolean))] : [];
            return <label className="rv-field" key={field.key}><span>{field.label}</span>
              {field.kind === 'select' ? <select value={draft[field.key] ?? ''} onChange={(event) => setDraft(current => ({ ...current, [field.key]: event.target.value }))}>
                <option value="">{field.placeholder ?? field.label}</option>{options.map(option => <option key={option}>{option}</option>)}
              </select> : <input value={draft[field.key] ?? ''} maxLength={field.kind === 'batch' ? 2000 : 100} placeholder={field.placeholder ?? field.label} onChange={(event) => setDraft(current => ({ ...current, [field.key]: event.target.value }))} />}
            </label>;
          })}
        </div>
        <div className="rv-filter-actions">
          <button className="rv-button rv-primary"><Search size={14} />查询</button>
          <button type="button" className="rv-button" onClick={() => { setDraft(defaults); setDraftPorts([]); setPortDropdownOpen(false); apply(defaults, []); }}><RotateCcw size={13} />重置</button>
          <button type="button" className="rv-button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}{expanded ? '收起' : '展开'}</button>
        </div>
      </form>

      <section className="rv-card rv-list" aria-label="应收明细列表">
        <div className="rv-tabs" role="tablist" aria-label="运单状态">
          {tabs.map(status => <button type="button" role="tab" aria-selected={tab === status} key={status} onClick={() => {
            setTab(status);
            setPage(1);
            setSelected([]);
          }}>{status}<span>({status === '全部' ? filtered.length : filtered.filter(row => row.status === status).length})</span></button>)}
        </div>
        <div className="rv-toolbar">
          <button type="button" className="rv-button rv-primary" disabled={!auditCandidates.length} onClick={() => { setAuditError(''); setPanel('audit'); }}>批量审核</button>
          <button type="button" className="rv-button rv-primary" disabled={!inTab.length} onClick={() => download(false)}>导出</button>
          <button type="button" className="rv-button rv-primary" disabled={!inTab.length} onClick={() => download(true)}>运单维度导出</button>
          <button type="button" className="rv-button rv-primary" onClick={() => setPanel('statistics')}>查看统计</button>
          <div className="rv-batch-menu" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setBatchMenu(false); }}>
            <button type="button" className="rv-button rv-primary" aria-expanded={batchMenu} onClick={() => setBatchMenu(!batchMenu)}>批量操作<ChevronDown size={13} /></button>
            {batchMenu && <div className="rv-menu-popover">
              <button type="button" disabled={!selectedInTab.length} onClick={() => { download(true, true); setBatchMenu(false); }}>导出已选运单</button>
              <button type="button" disabled={!selectedInTab.length} onClick={() => { setSelected([]); setBatchMenu(false); }}>取消选择</button>
            </div>}
          </div>
          {selectedInTab.length > 0 && <span className="rv-selected" role="status">已选 {selectedInTab.length} 票</span>}
          <button type="button" className="rv-button rv-primary rv-column-button" aria-label="列设置" title="列设置" onClick={() => setPanel('columns')}><Settings size={15} /></button>
        </div>
        <div ref={table} className="rv-scroll-table">
          <table style={{ width: 252 + fixedWidth + visibleColumns.reduce((width, column) => width + column.width, 0) }}>
            <thead><tr>
              <th scope="col" className="rv-sticky-start rv-check"><input ref={selectAll} type="checkbox" aria-label="选择本页运单" checked={allOnPageSelected} disabled={!pageRows.length} onChange={togglePageSelection} /></th>
              <th scope="col" className="rv-sticky-start rv-waybill">运单号</th>
              {visibleColumns.map(column => <th scope="col" key={column.key} style={{ width: column.width }}>{column.label}</th>)}
              {fixedColumns.map((column, index) => <th scope="col" className="rv-sticky-end" key={column.label} style={fixedStyles[index]}>{column.label}</th>)}
            </tr></thead>
            <tbody>
              {pageRows.map(row => <tr key={receivableRowKey(row)} className={selected.includes(receivableRowKey(row)) ? 'is-selected' : undefined}>
                <td className="rv-sticky-start rv-check"><input type="checkbox" aria-label={`选择 ${row.waybillNo}`} checked={selected.includes(receivableRowKey(row))} onChange={(event) => {
                  const checked = event.target.checked;
                  setSelected(current => checked ? [...current, receivableRowKey(row)] : current.filter(id => id !== receivableRowKey(row)));
                }} /></td>
                <td className="rv-sticky-start rv-waybill"><ReceivableNumbers row={row} onOpen={() => setDrawerId(receivableRowKey(row))} />{row.fbaCode && <div title={row.fbaCode}>{row.fbaCode}</div>}</td>
                {visibleColumns.map((column) => {
                  const value = column.key === 'trucking' ? (rules ? calculate(row,rules).amount ?? '--' : '查询失败，请重试') : column.key === 'receivable' ? '' : row[column.key];
                  return <td key={column.key} title={typeof value === 'string' ? value : undefined}>{column.render ? column.render(row) : value == null || value === '' ? '—' : String(value)}</td>;
                })}
                {fixedColumns.map((column, index) => <td className="rv-sticky-end" key={column.label} style={fixedStyles[index]}>{column.render ? column.render(row) : <button type="button" className="rv-link" aria-label={`查看 ${row.waybillNo}`} onClick={() => setDrawerId(receivableRowKey(row))}>查看</button>}</td>)}
              </tr>)}
              {!pageRows.length && <tr><td className="rv-empty" colSpan={visibleColumns.length + 6}>暂无符合条件的应收明细</td></tr>}
            </tbody>
          </table>
          {!pageRows.length && <div className="rv-empty-visible" aria-hidden="true">暂无符合条件的应收明细</div>}
        </div>
        <footer className="rv-pagination">
          <span aria-live="polite">共 {inTab.length} 条</span>
          <select aria-label="每页条数" value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }}>{[20, 50, 100].map(size => <option key={size} value={size}>{size} 条/页</option>)}</select>
          <button type="button" className="rv-icon" aria-label="上一页" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={15} /></button>
          {Array.from({ length: pageCount }, (_, index) => index + 1).map(number => <button type="button" key={number} className="rv-page-number" aria-current={currentPage === number ? 'page' : undefined} onClick={() => setPage(number)}>{number}</button>)}
          <button type="button" className="rv-icon" aria-label="下一页" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}><ChevronRight size={15} /></button>
          <form className="rv-page-jump" onSubmit={goToPage}><label>前往<input aria-label="页码" type="number" min="1" max={pageCount} value={jumpPage} onChange={(event) => setJumpPage(event.target.value)} />页</label></form>
        </footer>
      </section>

      {panel === 'columns' && <ReceivableDialog title="列设置" onClose={() => setPanel(null)}>
        <div className="rv-column-settings">{columns.map(column => <label key={column.key}><input type="checkbox" checked={!hiddenColumns.includes(column.key)} onChange={(event) => {
          const checked = event.target.checked;
          setHiddenColumns(current => checked ? current.filter(key => key !== column.key) : [...current, column.key]);
        }} />{column.label}</label>)}</div>
        <div className="rv-dialog-actions"><button type="button" className="rv-button" onClick={() => setHiddenColumns([])}>恢复默认</button><button type="button" className="rv-button rv-primary" onClick={() => setPanel(null)}>完成</button></div>
      </ReceivableDialog>}
      {panel === 'statistics' && <ReceivableDialog title={`${tab} · 应收统计`} onClose={() => setPanel(null)}>
        <dl className="rv-route">
          <dt>运单数</dt><dd>{inTab.length}</dd><dt>已审核</dt><dd>{inTab.filter(row => !!reviewTime(row)).length}</dd>
          <dt>未审核</dt><dd>{inTab.filter(row => !reviewTime(row)).length}</dd>
          <dt>应收合计(CNY)</dt><dd>{feeTotal(inTab.flatMap(row => row.fees)).toFixed(2)}</dd>
          <dt>应收追加合计(CNY)</dt><dd>{feeTotal(inTab.flatMap(row => row.additions)).toFixed(2)}</dd>
        </dl>
      </ReceivableDialog>}
      {panel === 'audit' && <ReceivableDialog title="批量审核" onClose={() => setPanel(null)}>
        <p>确认审核所选运单中 {auditCandidates.length} 票运单的全部未审核费用？</p>
        {auditError && <p role="alert" className="rv-error">{auditError}</p>}
        <div className="rv-dialog-actions"><button type="button" className="rv-button" onClick={() => setPanel(null)}>取消</button><button type="button" className="rv-button rv-primary" onClick={auditSelected}>确认审核</button></div>
      </ReceivableDialog>}
      {drawerRow && <ReceivableDetailsDrawer row={drawerRow} onClose={() => setDrawerId(null)} onRefresh={() => setRows(loadReceivables())} onChange={(next, message) => updateRows(rows.map(row => receivableRowKey(row) === receivableRowKey(next) ? next : row), message)} />}
    </main>
  );
}
