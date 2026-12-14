import { useMemo, useState } from 'react';
import { ReceivableDialog } from './ReceivableDetailsDrawer';
import { FinanceFilters, FinanceList, downloadFinanceWorkbook, filterOptions, formatMoney, matchesFinanceFilters, type FilterValues, type FinanceColumn, type FinanceField } from './ReceivableList';
import { applyReceivableExpenseAction, expenseTotals, groupExpensesForBilling, hasMixedExpenseTypes, listReceivableExpenses, loadDraftBills, mixedBillExpenseMessage, type DraftBill, type ReceivableExpense } from './receivableExpensesData';
import { loadReceivables } from './receivableDetailsData';
import { ChargeType, ReceivableNumbers } from './ReceivableIdentifiers';
import { instructionSearchPlaceholder, receivableChargeType, receivableIdentifiers, splitChargeTypes } from './receivableSplitFields';

const batchPlaceholder = '支持批量搜索，多个用逗号隔开';
const columns: FinanceColumn<ReceivableExpense>[] = [
  { label: '运单号', width: 216, fixed: 'left', read: row => <ReceivableNumbers row={row} /> },
  { label: '集团单号', width: 145, read: row => row.groupNo },
  { label: '指令单号', width: 150, read: row => <span>{row.instructionNo?.trim()}</span> },
  { label: '费用类型', width: 83, read: row => <ChargeType value={receivableChargeType(row)} /> },
  { label: '经营单位', width: 112, read: row => row.businessUnit },
  { label: '客户', width: 146, read: row => row.customer },
  { label: '服务', width: 185, read: row => row.service },
  { label: '销售代表', width: 90, read: row => row.salesRep },
  { label: '财务代表', width: 90, read: row => row.financeRep },
  { label: '国家', width: 82, read: row => row.country },
  { label: '件数', width: 72, read: row => row.pieces },
  { label: '收费重', width: 82, read: row => row.billedWeight },
  { label: '费用', width: 105, read: row => formatMoney(row.amountCents) },
  { label: '币种', width: 75, read: row => row.currency },
  { label: '内部结算方式', width: 116, read: row => row.settlement },
  { label: '审核人', width: 96, read: row => row.reviewer },
  { label: '下单时间', width: 138, fixed: 'right', read: row => row.orderedAt },
  { label: '拣货时间', width: 138, fixed: 'right', read: row => row.pickedAt },
  { label: '审核时间', width: 138, fixed: 'right', read: row => row.reviewedAt },
];

function readExpenses() {
  try {
    return { rows: listReceivableExpenses(loadReceivables(), loadDraftBills()), error: '' };
  } catch {
    return { rows: [], error: '无法读取本地费用，请刷新后重试。' };
  }
}

export default function ReceivableExpensesPage({ addToast, openBills }: { addToast: (text: string, type: 'success' | 'info' | 'warning') => void; openBills: () => void }) {
  const [data, setData] = useState<ReturnType<typeof readExpenses>>(readExpenses);
  const [filters, setFilters] = useState<FilterValues>({});
  const [selected, setSelected] = useState<string[]>([]);
  const [panel, setPanel] = useState<'bill' | 'review' | 'stats' | 'created' | null>(null);
  const [created, setCreated] = useState<DraftBill[]>([]);
  const [error, setError] = useState('');
  const fields = useMemo<FinanceField[]>(() => [
    { key: 'waybillNo', label: '运单号', placeholder: batchPlaceholder },
    { key: 'groupNo', label: '集团单号', placeholder: batchPlaceholder },
    { key: 'instructionNo', label: '指令单号', placeholder: instructionSearchPlaceholder },
    { key: 'chargeType', label: '费用类型', emptyOption: '全部', options: [...splitChargeTypes] },
    { key: 'businessUnit', label: '经营单位' }, { key: 'country', label: '国家' }, { key: 'customer', label: '客户' },
    { key: 'salesRep', label: '销售代表', placeholder: '请选择', options: filterOptions<ReceivableExpense>(data.rows, row => row.salesRep) },
    { key: 'financeRep', label: '财务代表' },
    { key: 'settlement', label: '结算方式', options: filterOptions<ReceivableExpense>(data.rows, row => row.settlement) },
    { key: 'customerLevel', label: '客户等级', options: filterOptions<ReceivableExpense>(data.rows, row => row.customerLevel) },
    { key: 'pickedAt', label: '拣货时间', date: true }, { key: 'orderedAt', label: '下单时间', date: true },
    { key: 'reviewer', label: '审核人' }, { key: 'reviewedAt', label: '审核时间', date: true },
  ], [data.rows]);
  const rows = useMemo(() => data.rows.filter(row => matchesFinanceFilters(fields, filters, key => key === 'chargeType' ? receivableChargeType(row) : String(row[key as keyof ReceivableExpense] ?? ''))), [data.rows, fields, filters]);
  const checked = rows.filter(row => selected.includes(row.id));
  const exportRows = checked.length ? checked : rows;

  function confirm(action: 'bill' | 'review') {
    try {
      const { expenses, created: bills } = applyReceivableExpenseAction(action, checked);
      setData({ rows: expenses, error: '' });
      setSelected([]);
      setCreated(bills);
      setPanel(bills.length ? 'created' : null);
      if (action === 'review') addToast(`已将 ${checked.length} 条费用退回「应收明细」重新审核`, 'success');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : '本地操作未保存，请重试。');
    }
  }

  const expenseExportColumns = columns.filter(column => !['运单号', '指令单号', '费用类型'].includes(column.label));

  return <main className="rv-page rf-page rf-expenses" aria-label="应收费用">
    <FinanceFilters label="应收费用查询" fields={fields} onApply={next => { setFilters(next); setSelected([]); }} />
    {data.error && <p className="rv-error" role="alert">{data.error}</p>}
    <FinanceList label="应收费用列表" rows={rows} columns={columns} selected={selected} onSelect={setSelected} defaultPageSize={500} actions={<>
      <button type="button" className="rv-button rv-primary" disabled={!checked.length} onClick={() => {
        if (hasMixedExpenseTypes(checked)) return addToast(mixedBillExpenseMessage, 'warning');
        setError('');
        setPanel('bill');
      }}>生成账单</button>
      <button type="button" className="rv-button rv-primary" disabled={!checked.length} onClick={() => { setError(''); setPanel('review'); }}>重新审核</button>
      <button type="button" className="rv-button rv-primary" disabled={!exportRows.length} onClick={() => downloadFinanceWorkbook('应收费用', ['指令单号', '运单号', '客户单号', '费用类型', ...expenseExportColumns.map(column => column.label)], exportRows.map(row => [...receivableIdentifiers(row), receivableChargeType(row), ...expenseExportColumns.map(column => String(column.read(row) ?? ''))]))}>导出</button>
      <button type="button" className="rv-button rv-primary" onClick={() => setPanel('stats')}>查看统计</button>
    </>} />
    {panel === 'stats' && <ReceivableDialog title="应收费用统计" onClose={() => setPanel(null)}>
      <dl className="rv-route"><dt>记录数</dt><dd>{exportRows.length}</dd>{[...expenseTotals(exportRows)].map(([currency, cents]) => <div className="rf-stat-row" key={currency}><dt>{currency} 费用合计</dt><dd>{formatMoney(cents)}</dd></div>)}</dl>
    </ReceivableDialog>}
    {(panel === 'bill' || panel === 'review') && <ReceivableDialog title={panel === 'bill' ? '生成账单' : '重新审核'} onClose={() => { setPanel(null); setData(readExpenses()); setSelected([]); }}>
      {panel === 'bill' ? <>
        <p>将所选 {checked.length} 条费用按经营单位、客户和币种生成演示账单。</p>
        <ul className="rf-dialog-list">{groupExpensesForBilling(checked).map(group => <li key={JSON.stringify([group.businessUnit, group.customer, group.currency])}>{group.businessUnit} · {group.customer} · {group.currency} {formatMoney(group.lines.reduce((total, line) => total + line.amountCents, 0))}</li>)}</ul>
      </> : <p>将所选 {checked.length} 条费用退回「应收明细」。重新审核通过后，费用将再次显示在本列表。</p>}
      {error && <p role="alert" className="rv-error">{error}</p>}
      <div className="rv-dialog-actions"><button type="button" className="rv-button" onClick={() => { setPanel(null); if (error) { setData(readExpenses()); setSelected([]); } }}>取消</button><button type="button" className="rv-button rv-primary" onClick={() => confirm(panel)}>确认</button></div>
    </ReceivableDialog>}
    {panel === 'created' && <ReceivableDialog title="已生成演示对账单" onClose={() => setPanel(null)}>
      <ul className="rf-dialog-list">{created.map(bill => <li key={bill.id}>{bill.id} · {bill.customer} · {bill.currency}</li>)}</ul>
      <div className="rv-dialog-actions"><button type="button" className="rv-button rv-primary" onClick={openBills}>前往应收对账单</button></div>
    </ReceivableDialog>}
  </main>;
}
