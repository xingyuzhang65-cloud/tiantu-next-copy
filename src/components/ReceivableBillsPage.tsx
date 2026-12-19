import {amountTitle} from './trucking';
import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { ReceivableDialog } from './ReceivableDetailsDrawer';
import { FinanceFilters, FinanceList, downloadFinanceWorkbook, filterOptions, formatMoney, matchesFinanceFilters, type FilterValues, type FinanceColumn, type FinanceField } from './ReceivableList';
import { billAmounts, billExpenseCandidates, billFees, billStatuses, listReceivableExpenses, loadDraftBills, updateReceivableBills, type BillFee, type BillStatus, type DraftBill, type ReceivableExpense } from './receivableExpensesData';
import { demoReviewer, feeValue, loadReceivables, type ReceivableRow } from './receivableDetailsData';
import { ChargeType, ReceivableNumbers } from './ReceivableIdentifiers';
import { instructionSearchPlaceholder, receivableChargeType, receivableIdentifiers, receivableRowKey, splitChargeTypes } from './receivableSplitFields';
import { departurePortText } from './departurePorts';

function billStatus(bill: DraftBill): BillStatus {
  return bill.status ?? '未审核';
}

function StatusTag({ status }: { status: BillStatus }) {
  const style = status === '已核销' ? 'is-reviewed' : status === '未审核' ? 'is-pending' : '';
  return <span className={`rv-status ${style}`}>{status === '未审核' ? '待审核' : status}</span>;
}

function loadState() {
  try {
    return { bills: loadDraftBills(), waybills: loadReceivables(), error: '' };
  } catch {
    return { bills: [], waybills: loadReceivables(), error: '无法读取本地对账单，请刷新后重试。' };
  }
}

type BillRow = DraftBill & ReturnType<typeof billAmounts> & {
  fees: BillFee[];
  listFees: BillFee[];
  salesRep: string;
  followUpRep: string;
  financeRep: string;
  settlement: string;
  flag: string;
  note: string;
};

const splitBillFields: FinanceField[] = [
  { key: 'instructionNo', label: '指令单号', placeholder: instructionSearchPlaceholder },
  { key: 'chargeType', label: '费用类型', emptyOption: '全部', options: [...splitChargeTypes] },
];

function billIdentifierRows(fees: BillFee[]) {
  return [...new Map<string, BillFee>(fees.map(fee => [receivableRowKey(fee), fee])).values()];
}

const billFields: FinanceField[] = [
  { key: 'waybillNo', label: '运单号', placeholder: '支持批量搜索，多个用逗号隔开' },
  ...splitBillFields,
  { key: 'groupNo', label: '集团单号', placeholder: '支持批量搜索，多个用逗号隔开' },
  { key: 'businessUnit', label: '经营单位' }, { key: 'settlement', label: '结算方式', options: [] },
  { key: 'salesRep', label: '销售代表', placeholder: '请选择', options: [] },
  { key: 'cny', label: '应收金额', amount: true }, { key: 'outstanding', label: '未核销金额', amount: true }, { key: 'customer', label: '客户' },
  { key: 'financeRep', label: '财务代表' }, { key: 'followUpRep', label: '跟单代表' },
  { key: 'dunning', label: '催款状态', options: ['未催款'] }, { key: 'sent', label: '账单发送状态', options: ['未发送'] },
  { key: 'flag', label: '标识', options: ['问题件'] }, { key: 'billNo', label: '账单号', placeholder: '支持批量搜索，多个用逗号隔开' },
  { key: 'billStatus', label: '账单状态', options: [...billStatuses] }, { key: 'creator', label: '创建人', options: [demoReviewer] },
  { key: 'createdAt', label: '创建时间', date: true },
];

const mainColumns: FinanceColumn<BillRow>[] = [
  { label: '对账单号', width: 170, fixed: 'left', read: bill => bill.id },
  { label: '运单号', width: 216, read: bill => <div className="divide-y divide-slate-100">{billIdentifierRows(bill.listFees).map(fee => <div key={receivableRowKey(fee)} className="py-1"><ReceivableNumbers row={fee} /></div>)}</div> },
  { label: '费用类型', width: 83, read: bill => {
    const types = bill.listFees.length ? new Set(bill.listFees.map(receivableChargeType)) : new Set([receivableChargeType()]);
    return <div className="grid gap-1 justify-items-center">{[...types].map(type => <span key={type}><ChargeType value={type} /></span>)}</div>;
  } },
  { label: '核销状态', width: 94, read: bill => <StatusTag status={billStatus(bill)} /> },
  { label: '经营单位', width: 130, read: bill => bill.businessUnit },
  { label: '客户名称', width: 155, read: bill => bill.customer },
  { label: '账单币种', width: 90, read: bill => bill.currency },
  { label: '原币应收金额', width: 120, read: bill => formatMoney(bill.original) },
  { label: '人民币应收金额', width: 122, read: bill => formatMoney(bill.cny) },
  { label: '已核销金额（人民币）', width: 145, read: bill => formatMoney(bill.writtenOff) },
  { label: '未核销金额（人民币）', width: 145, read: bill => formatMoney(bill.outstanding) },
  { label: '账户余额（￥）', width: 119, read: () => '' },
  { label: '标识', width: 78, read: bill => bill.flag },
  { label: '备注', width: 125, read: bill => bill.note },
  { label: '账期备注', width: 120, read: () => '' },
  { label: '销售代表', width: 100, read: bill => bill.salesRep },
  { label: '财务代表', width: 100, read: bill => bill.financeRep },
  { label: '创建时间', width: 145, read: bill => bill.createdAt },
];

function LogList({ entries }: { entries: { text: string; time: string }[] }) {
  return <ul className="rf-bill-log">{entries.map(({ text, time }, index) => <li key={`${time}-${index}`}><time>{time}</time>{text}</li>)}</ul>;
}

function BillsDrawer({ bill, candidates, close, onEdit }: {
  bill: BillRow;
  candidates: ReceivableExpense[];
  close: () => void;
  onEdit: (action: 'add' | 'remove', selection: string[]) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const [filters, setFilters] = useState<FilterValues>({});
  const [selected, setSelected] = useState<string[]>([]);
  const [mode, setMode] = useState<'add' | 'remove' | null>(null);
  const [candidateIds, setCandidateIds] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const mutable = billStatus(bill) === '未审核';
  const feeStatus = billStatus(bill) === '已核销' ? '已核销' : '待核销';
  const fields: FinanceField[] = [
    { key: 'waybillNo', label: '运单号', placeholder: '单个模糊，批量精确' },
    ...splitBillFields,
    { key: 'referenceNo', label: '客户单号', placeholder: '单个模糊，批量精确' },
    { key: 'service', label: '服务', options: filterOptions(bill.fees, fee => fee.service) },
    { key: 'name', label: '费用名称', options: filterOptions(bill.fees, fee => fee.name) },
    { key: 'feeStatus', label: '核销状态', options: ['待核销', '已核销'] },
  ];
  const fees = bill.listFees.filter(fee => matchesFinanceFilters(fields, filters, key => {
    if (key === 'referenceNo') return fee.customerOrderNo ?? fee.references;
    if (key === 'feeStatus') return feeStatus;
    if (key === 'chargeType') return receivableChargeType(fee);
    return String(fee[key as keyof BillFee] ?? '');
  }));
  const all = fees.length > 0 && fees.every(fee => selected.includes(fee.id));
  const info = [['客户名称', bill.customer], ['销售代表', bill.salesRep], ['财务代表', bill.financeRep], ['经营单位', bill.businessUnit], ['未核销金额（人民币）', formatMoney(bill.outstanding)]];
  const closeModal = () => { setMode(null); setError(''); };

  return <ReceivableDialog drawer title="账单详情" onClose={close}>
    <dl className="rv-summary rf-bill-meta">{info.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}</dl>
    <div className="rf-drawer-toolbar">
      <h3>客户账单</h3>
      <button className="rv-button" type="button" onClick={() => setExpanded(false)}>一键收起</button>
      <button className="rv-button" type="button" onClick={() => setExpanded(true)}>一键展开</button>
      <button className="rv-button rv-primary" type="button" disabled={!mutable} onClick={() => { setCandidateIds([]); setMode('add'); }}>添加</button>
      <button className="rv-button" type="button" disabled={!mutable || !selected.length} onClick={() => setMode('remove')}>移出</button>
      <button className="rv-button" type="button" disabled={!mutable} onClick={() => setMessage(`已按当前费用明细汇总：${bill.currency} ${formatMoney(bill.original)}。`)}>重算账单</button>
      <strong>账单金额 {bill.currency} {formatMoney(bill.original)}</strong>
    </div>
    {message && <p className="rv-feedback" role="status">{message}</p>}
    <div className="rf-inline-filters"><FinanceFilters label="账单费用查询" fields={fields} collapsedCount={2} onApply={next => { setFilters(next); setSelected([]); }} /></div>
    <div className="rf-fee-scroll">
      <table>
        <thead><tr>{['', '对账单号', '核销状态', '币种', '原币应收金额', '人民币应收金额', '已核销金额(CNY)', '未核销金额(CNY)', '包含运单数量', '创建人', '账单生成日期'].map(name => <th key={name} scope="col">{name}</th>)}</tr></thead>
        <tbody><tr>
          <td><button type="button" className="rv-icon" aria-label={expanded ? '收起费用明细' : '展开费用明细'} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}</button></td>
          <td>{bill.id}</td><td><StatusTag status={billStatus(bill)} /></td><td>{bill.currency}</td><td>{formatMoney(bill.original)}</td><td>{formatMoney(bill.cny)}</td>
          <td>{formatMoney(bill.writtenOff)}</td><td>{formatMoney(bill.outstanding)}</td><td>{new Set(bill.fees.map(fee => fee.waybillNo)).size}</td><td>{demoReviewer}</td><td>{bill.createdAt}</td>
        </tr></tbody>
      </table>
    </div>
    {expanded && <div className="rf-fee-scroll rf-bill-breakdown">
      <table>
        <thead><tr><th scope="col"><input type="checkbox" aria-label="选择全部显示费用" checked={all} disabled={!mutable || !fees.length} onChange={() => setSelected(all ? [] : fees.map(fee => fee.id))} /></th>
          {['拣货时间', '运单号', '费用类型', '服务', '拣货站', '起运港', amountTitle, '费用名称', '单位', '单价(原币)', '原币应收金额', '币种', '汇率', '费用备注', '费用内部备注', '添加时间', '人民币应收金额', '核销状态'].map(name => <th key={name} scope="col">{name}</th>)}
        </tr></thead>
        <tbody>{fees.map(fee => <tr key={fee.id}><td><input type="checkbox" aria-label={`选择 ${fee.waybillNo} ${fee.name}`} disabled={!mutable} checked={selected.includes(fee.id)} onChange={event => setSelected(event.target.checked ? [...selected, fee.id] : selected.filter(id => id !== fee.id))} /></td>
          {[fee.pickedAt, <ReceivableNumbers row={fee} />, <ChargeType value={receivableChargeType(fee)} />, fee.service, departurePortText(fee.station), departurePortText(fee.departurePort), fee.truckingAmount ?? '--', fee.name, fee.unit, fee.unitPrice, fee.amount.toFixed(2), fee.currency, fee.rate, fee.note, fee.internalNote, fee.addedAt, feeValue(fee).toFixed(2)].map((value, index) => <td key={index}>{value === '' ? '—' : value}</td>)}
          <td><StatusTag status={feeStatus} /></td>
        </tr>)}
          {!fees.length && <tr><td colSpan={19} className="rv-empty">暂无符合条件的费用</td></tr>}
        </tbody>
      </table>
    </div>}
    {mode && <ReceivableDialog title={mode === 'add' ? '添加应收费用' : '移出费用'} onClose={closeModal}>
      {mode === 'add' ? <div className="rf-candidate-list">{candidates.length ? candidates.map(expense => <label key={expense.id}>
        <input type="checkbox" checked={candidateIds.includes(expense.id)} onChange={event => setCandidateIds(event.target.checked ? [...candidateIds, expense.id] : candidateIds.filter(id => id !== expense.id))} />
        {expense.instructionNo ? `${expense.instructionNo} · ` : ''}{expense.waybillNo} · {expense.service} · {expense.currency} {formatMoney(expense.amountCents)}
      </label>) : <p>暂无费用类型、经营单位、客户和币种均匹配的可添加费用。</p>}</div> : <p>将 {selected.length} 笔费用移回应收费用列表，账单金额随之更新。</p>}
      {error && <p className="rv-error" role="alert">{error}</p>}
      <div className="rv-dialog-actions"><button type="button" className="rv-button" onClick={closeModal}>取消</button><button type="button" className="rv-button rv-primary" disabled={mode === 'add' && !candidateIds.length} onClick={() => {
        try {
          onEdit(mode, mode === 'add' ? candidateIds : selected);
          setSelected([]);
          setMessage(mode === 'add' ? '费用已添加，账单金额已更新。' : '费用已移出，账单金额已更新。');
          closeModal();
        } catch (failure) {
          setError(failure instanceof Error ? failure.message : '本地账单未更新。');
        }
      }}>确认</button></div>
    </ReceivableDialog>}
  </ReceivableDialog>;
}

export default function ReceivableBillsPage({ addToast }: { addToast: (text: string, type: 'success' | 'info' | 'warning') => void }) {
  const [data, setData] = useState<ReturnType<typeof loadState>>(loadState);
  const [status, setStatus] = useState<BillStatus>('未审核');
  const [filters, setFilters] = useState<FilterValues>({});
  const [selected, setSelected] = useState<string[]>([]);
  const [drawerId, setDrawerId] = useState('');
  const [panel, setPanel] = useState<{ type: 'approve' | 'cancel' | 'logs' | 'stats'; ids?: string[] } | null>(null);
  const [menu, setMenu] = useState<'export' | 'other' | null>(null);
  const [error, setError] = useState('');
  const allRows = useMemo<BillRow[]>(() => {
    const waybills = new Map<string, ReceivableRow>(data.waybills.map((row: ReceivableRow) => [receivableRowKey(row), row]));
    return data.bills.filter(bill => !bill.cancelled).map(bill => {
      const waybill = waybills.get(bill.lines[0]?.rowKey ?? bill.lines[0]?.waybillNo);
      const fees = billFees(bill, data.waybills);
      return {
        ...bill, ...billAmounts(bill, fees), fees, listFees: fees, salesRep: waybill?.salesRep ?? '', financeRep: waybill?.financeRep ?? '',
        followUpRep: waybill?.followUpRep ?? '', settlement: waybill?.internalSettlement ?? waybill?.settlement ?? '',
        flag: bill.lines.some(line => !!waybills.get(line.rowKey ?? line.waybillNo)?.issues.length) ? '问题件' : '', note: waybill?.note ?? '',
      };
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [data]);
  const fields = useMemo(() => billFields.map(field => field.key === 'settlement' || field.key === 'salesRep' ? {
    ...field, options: filterOptions<BillRow>(allRows, bill => field.key === 'settlement' ? bill.settlement : bill.salesRep),
  } : field), [allRows]);
  const filtered = useMemo(() => allRows.flatMap((bill: BillRow) => {
    const hasSplitFilters = splitBillFields.some(field => !!filters[field.key]);
    const matchesSplit = (fee?: BillFee) => matchesFinanceFilters(splitBillFields, filters, key => key === 'chargeType' ? receivableChargeType(fee) : fee?.instructionNo ?? '');
    const listFees = hasSplitFilters ? bill.fees.filter(matchesSplit) : bill.fees;
    if (hasSplitFilters && !(bill.fees.length ? listFees.length : matchesSplit())) return [];
    const matches = matchesFinanceFilters(fields.filter(field => !splitBillFields.some(split => split.key === field.key)), filters, key => {
      if (key === 'waybillNo') return listFees.map(fee => fee.waybillNo);
      if (key === 'groupNo') return listFees.map(fee => fee.groupNo);
      if (key === 'billNo') return bill.id;
      if (key === 'billStatus') return billStatus(bill);
      if (key === 'dunning') return '未催款';
      if (key === 'sent') return '未发送';
      if (key === 'creator') return demoReviewer;
      if (key === 'cny' || key === 'outstanding') return bill[key];
      return String(bill[key as keyof BillRow] ?? '');
    });
    return matches ? [{ ...bill, listFees }] : [];
  }), [allRows, fields, filters]);
  const rows = useMemo(() => filtered.filter(bill => billStatus(bill) === status), [filtered, status]);
  const targetRows = selected.length ? rows.filter(row => selected.includes(row.id)) : rows;
  const drawer = filtered.find((row: BillRow) => row.id === drawerId);

  function request(type: 'approve' | 'cancel' | 'logs' | 'stats', ids?: string[]) {
    setError('');
    setPanel({ type, ids });
  }

  function update(action: 'approve' | 'cancel' | 'add' | 'remove', ids: string[], feeIds?: string[]) {
    const bills = updateReceivableBills(action, ids, data.bills, feeIds);
    setData({ bills, waybills: loadReceivables(), error: '' });
  }

  const columns: FinanceColumn<BillRow>[] = [...mainColumns, { label: '操作', width: 221, fixed: 'right', read: bill => <div className="rf-bill-row-actions">
    <button type="button" className="rv-link" aria-label={`查看 ${bill.id}`} onClick={() => setDrawerId(bill.id)}>查看</button>
    {billStatus(bill) === '未审核' && <>
      <button type="button" className="rv-link" onClick={() => request('cancel', [bill.id])}>撤销账单</button>
      <button type="button" className="rv-link" onClick={() => request('approve', [bill.id])}>审核账单</button>
    </>}
    <button type="button" className="rv-link" onClick={() => request('logs', [bill.id])}>账单日志</button>
  </div> }];

  function exportBills(byFee: boolean) {
    setMenu(null);
    if (byFee) {
      const values = targetRows.flatMap((bill: BillRow) => bill.listFees.map(fee => [bill.id, ...receivableIdentifiers(fee), receivableChargeType(fee), fee.station || '', fee.departurePort || '', fee.truckingAmount ?? '', fee.name, fee.currency, fee.amount, fee.rate, feeValue(fee)]));
      if (!values.length) { addToast('当前没有可导出的费用', 'warning'); return; }
      downloadFinanceWorkbook('对账单费用明细', ['对账单号', '指令单号', '运单号', '客户单号', '费用类型', '拣货站', '起运港', amountTitle, '费用名称', '币种', '原币应收金额', '汇率', '人民币应收金额'], values);
      return;
    }
    downloadFinanceWorkbook('应收对账单', ['对账单号', '指令单号', '运单号', '客户单号', '费用类型', '核销状态', '经营单位', '客户名称', '币种', '原币应收金额', '人民币应收金额', '已核销金额', '未核销金额', '创建时间'], targetRows.flatMap((bill: BillRow) => {
      const records = billIdentifierRows(bill.listFees);
      const base = (fee: BillFee | undefined) => [bill.id, ...(fee ? receivableIdentifiers(fee) : ['', '', '']), receivableChargeType(fee), billStatus(bill), bill.businessUnit, bill.customer, bill.currency];
      if (!records.length) return [[...base(undefined), bill.original / 100, bill.cny / 100, bill.writtenOff / 100, bill.outstanding / 100, bill.createdAt]];
      return records.map(record => {
        const fees = bill.listFees.filter(fee => receivableRowKey(fee) === receivableRowKey(record));
        const original = fees.reduce((total, fee) => total + Math.round(fee.amount * 100), 0);
        const cny = fees.reduce((total, fee) => total + Math.round(feeValue(fee) * 100), 0);
        const writtenOff = billStatus(bill) === '已核销' ? cny : 0;
        return [...base(record), original / 100, cny / 100, writtenOff / 100, (cny - writtenOff) / 100, bill.createdAt];
      });
    }));
  }

  return <main className="rv-page rf-page" aria-label="应收对账单">
    <FinanceFilters label="应收对账单查询" fields={fields} onApply={next => { setFilters(next); setSelected([]); }} />
    {data.error && <p className="rv-error" role="alert">{data.error}</p>}
    <FinanceList label="应收对账单列表" rows={rows} columns={columns} selected={selected} onSelect={setSelected} defaultPageSize={100}
      tabs={<div className="rv-tabs" role="tablist" aria-label="对账单状态">{billStatuses.map(item => <button type="button" role="tab" aria-selected={item === status} key={item} onClick={() => { setStatus(item); setSelected([]); }}>{item}<span>({filtered.filter(bill => billStatus(bill) === item).length})</span></button>)}</div>}
      actions={<>
        <button type="button" className="rv-button rv-primary" disabled={status !== '未审核' || !selected.length} onClick={() => request('approve', selected)}>审核账单</button>
        <div className="rv-batch-menu" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setMenu(null); }}>
          <button type="button" className="rv-button rv-primary" disabled={!targetRows.length} aria-expanded={menu === 'export'} onClick={() => setMenu(menu === 'export' ? null : 'export')}>导出<ChevronDown size={13} /></button>
          {menu === 'export' && <div className="rv-menu-popover"><button type="button" onClick={() => exportBills(false)}>导出账单</button><button type="button" onClick={() => exportBills(true)}>导出费用明细</button></div>}
        </div>
        <div className="rv-batch-menu" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setMenu(null); }}>
          <button type="button" className="rv-button rv-primary" aria-expanded={menu === 'other'} onClick={() => setMenu(menu === 'other' ? null : 'other')}>其他<ChevronDown size={13} /></button>
          {menu === 'other' && <div className="rv-menu-popover"><button type="button" disabled={status !== '未审核' || !selected.length} onClick={() => { request('cancel', selected); setMenu(null); }}>撤销所选账单</button></div>}
        </div>
        <button type="button" className="rv-button rv-primary" onClick={() => request('stats')}>查看统计</button>
        <button type="button" className="rv-button rv-primary" disabled={status !== '未审核' || !selected.length} onClick={() => {
          setData(loadState());
          addToast('已按本地费用明细汇总账单金额', 'info');
        }}>重算账单</button>
        <button type="button" className="rv-button rv-primary" onClick={() => request('logs')}>账单修改日志</button>
      </>} />
    {drawer && <BillsDrawer bill={drawer} candidates={billExpenseCandidates(drawer, drawer.fees, listReceivableExpenses(data.waybills, data.bills))}
      close={() => setDrawerId('')} onEdit={(action, ids) => update(action, [drawer.id], ids)} />}
    {panel?.type === 'stats' && <ReceivableDialog title="应收对账单统计" onClose={() => setPanel(null)}>
      <dl className="rv-route"><dt>账单数</dt><dd>{targetRows.length}</dd>{([['人民币应收金额', 'cny'], ['已核销金额', 'writtenOff'], ['未核销金额', 'outstanding']] as const).map(([label, key]) => <div className="rf-stat-row" key={key}><dt>{label}</dt><dd>{formatMoney(targetRows.reduce((total, bill) => total + bill[key], 0))}</dd></div>)}</dl>
    </ReceivableDialog>}
    {panel?.type === 'logs' && <ReceivableDialog title={panel.ids ? '账单日志' : '账单修改日志'} onClose={() => setPanel(null)}>
      <LogList entries={data.bills.filter(bill => !panel.ids || panel.ids.includes(bill.id)).flatMap(bill => [
        { time: bill.createdAt, text: `${bill.id} · 生成账单` },
        ...(bill.log ?? []).map(entry => ({ ...entry, text: `${bill.id} · ${entry.text}` })),
      ]).sort((a, b) => b.time.localeCompare(a.time))} />
    </ReceivableDialog>}
    {(panel?.type === 'approve' || panel?.type === 'cancel') && <ReceivableDialog title={panel.type === 'approve' ? '审核账单' : '撤销账单'} onClose={() => setPanel(null)}>
      <p>{panel.type === 'approve' ? `确认将 ${panel.ids?.length} 张账单流转至「待核销」？` : `确认撤销 ${panel.ids?.length} 张账单，并将费用退回应收费用列表？`}</p>
      {error && <p className="rv-error" role="alert">{error}</p>}
      <div className="rv-dialog-actions"><button type="button" className="rv-button" onClick={() => setPanel(null)}>取消</button><button type="button" className="rv-button rv-primary" onClick={() => {
        try {
          update(panel.type as 'approve' | 'cancel', panel.ids ?? []);
          setSelected([]);
          setPanel(null);
          addToast(panel.type === 'approve' ? '账单已审核，可在「待核销」查看' : '账单已撤销，费用已退回', 'success');
        } catch (failure) {
          setError(failure instanceof Error ? failure.message : '本地账单未更新。');
        }
      }}>确认</button></div>
    </ReceivableDialog>}
  </main>;
}
