import {seed,calculate,historyRules,type Cost} from './trucking';
import { truckingExamples, demoReviewer, feeValue, loadReceivables, localDateTime, sampleReceivables, saveReceivableChanges, splitBillExampleWaybill, type ReceivableFee, type ReceivableRow } from './receivableDetailsData';

import { receivableChargeType, receivableRowKey, type ReceivableIdentifiers } from './receivableSplitFields';

export interface ReceivableExpense extends ReceivableIdentifiers {
  rowKey: string;
  id: string;
  waybillNo: string;
  groupNo: string;
  businessUnit: string;
  customer: string;
  customerLevel: string;
  service: string;
  salesRep: string;
  financeRep: string;
  country: string;
  pieces: number;
  billedWeight: number;
  amountCents: number;
  currency: string;
  settlement: string;
  reviewer: string;
  orderedAt: string;
  pickedAt: string;
  reviewedAt: string;
  feeIds: string[];
}

interface DraftLine {
  rowKey?: string;
  waybillNo: string;
  feeIds: string[];
  amountCents: number;
}

export const billStatuses = ['未审核', '待核销', '已核销'] as const;
export type BillStatus = typeof billStatuses[number];

export interface BillFee extends ReceivableFee, ReceivableIdentifiers {
  settlement: string;
  truckingAmount?:string|null;
  waybillNo: string;
  groupNo: string;
  references: string[];
  pickedAt: string;
  service: string;
  station: string;
  departurePort: string;
}

export interface DraftBill {
  settlement?: string;
  trucking?: Record<string,Cost>;
  id: string;
  createdAt: string;
  customer: string;
  businessUnit: string;
  currency: string;
  lines: DraftLine[];
  status?: BillStatus;
  cancelled?: boolean;
  log?: { text: string; time: string }[];
}

const draftsKey = 'tiantu-receivable-bill-drafts-demo-v1';

export function loadDraftBills(): DraftBill[] {
  const stored = localStorage.getItem(draftsKey);
  const value = stored ? JSON.parse(stored) as DraftBill[] : demoBills;
  if (!Array.isArray(value) || value.some(bill => !Array.isArray(bill?.lines) || bill.lines.some(line => !Array.isArray(line?.feeIds)))) {
    throw new Error('本地账单草稿数据无法读取');
  }
  return stored ? [...value, ...demoBills.filter(bill => (bill.id.startsWith('DEMO-SPLIT-AR-')||bill.id==='DEMO-AR-TRUCK-01') && !value.some(item => item.id === bill.id))] : value;
}

export function listReceivableExpenses(rows: ReceivableRow[], drafts: DraftBill[]): ReceivableExpense[] {
  const draftFeeIds = new Set(drafts.filter(bill => !bill.cancelled).flatMap(bill => bill.lines.flatMap(line => line.feeIds)));
  return rows.flatMap(row => {
    const byCurrency = new Map<string, ReceivableFee[]>();
    for (const fee of [...row.fees, ...row.additions]) {
      if (!fee.reviewedAt || draftFeeIds.has(fee.id)) continue;
      const fees = byCurrency.get(fee.currency) ?? [];
      fees.push(fee);
      byCurrency.set(fee.currency, fees);
    }
    return [...byCurrency].map(([currency, fees]) => ({
      id: `${receivableRowKey(row)}:${currency}`, rowKey: receivableRowKey(row), waybillNo: row.waybillNo, groupNo: row.groupNo,
      chargeType: row.chargeType, instructionNo: row.instructionNo, customerOrderNo: row.customerOrderNo, references: row.references,
      businessUnit: row.businessUnit, customer: row.customer, customerLevel: row.customerLevel, service: row.service,
      salesRep: row.salesRep, financeRep: row.financeRep, country: row.country, pieces: row.pieces, billedWeight: row.billedWeight,
      amountCents: fees.reduce((total, fee) => total + Math.round(fee.amount * 100), 0), currency,
      settlement: row.internalSettlement ?? row.settlement, reviewer: demoReviewer, orderedAt: row.orderedAt, pickedAt: row.pickedAt,
      reviewedAt: fees.map(fee => fee.reviewedAt ?? '').sort().at(-1) ?? '', feeIds: fees.map(fee => fee.id),
    }));
  }).sort((first, second) => first.orderedAt.localeCompare(second.orderedAt) || first.id.localeCompare(second.id));
}

export function expenseTotals(expenses: ReceivableExpense[]) {
  const totals = new Map<string, number>();
  for (const expense of expenses) {
    totals.set(expense.currency, (totals.get(expense.currency) ?? 0) + expense.amountCents);
  }
  return totals;
}

export const mixedBillExpenseMessage = '头程与尾程费用不能合并生成同一张对账单，请按费用类型分别勾选。';

export function hasMixedExpenseTypes(expenses: ReceivableExpense[]) {
  return new Set(expenses.map(receivableChargeType)).size > 1;
}

export function groupExpensesForBilling(expenses: ReceivableExpense[]) {
  if (hasMixedExpenseTypes(expenses)) throw new Error(mixedBillExpenseMessage);
  const groups = new Map<string, Omit<DraftBill, 'id' | 'createdAt'>>();
  for (const expense of expenses) {
    const { businessUnit, customer, currency, waybillNo, feeIds, amountCents, rowKey } = expense;
    const key = JSON.stringify([businessUnit, customer, currency, expense.settlement]);
    const group = groups.get(key) ?? { businessUnit, customer, currency, settlement: expense.settlement, lines: [] };
    group.lines.push({ rowKey, waybillNo, feeIds, amountCents });
    groups.set(key, group);
  }
  return [...groups.values()];
}

export function billFees(bill: DraftBill, rows: ReceivableRow[]): BillFee[] {
  const byWaybill = new Map(rows.map(row => [receivableRowKey(row), row]));
  return bill.lines.flatMap(line => {
    const row = byWaybill.get(line.rowKey ?? line.waybillNo);
    if (!row) return [];
    return [...row.fees, ...row.additions].filter(fee => line.feeIds.includes(fee.id)).map(fee => ({
      ...fee, settlement: row.internalSettlement ?? row.settlement, truckingAmount:bill.trucking?.[fee.id]?.amount, mockRowKey: row.mockRowKey, waybillNo: row.waybillNo, groupNo: row.groupNo, pickedAt: row.pickedAt, service: row.service, references: row.references,
      station: row.station || '', departurePort: row.departurePort || '',
      chargeType: row.chargeType, instructionNo: row.instructionNo, customerOrderNo: row.customerOrderNo,
    }));
  });
}


export function freezeCosts(bill:DraftBill,rows:ReceivableRow[],prior:Record<string,Cost>={},rules=historyRules()){
  const fees=billFees(bill,rows).sort((a,b)=>a.id.localeCompare(b.id));
  if (fees.length!==bill.lines.reduce((n,l)=>n+l.feeIds.length,0)) throw Error('账单费用已变化，请刷新后重试');

  const costs:Record<string,Cost>={...prior};
  const base=(fee:BillFee)=>receivableChargeType(fee)==='头程'&&['基础运费','头程基础运费'].includes(fee.name);
  const used=new Set(fees.filter(f=>base(f)&&prior[f.id]&&prior[f.id].weight!==undefined).map(f=>f.waybillNo));
  for(const fee of fees){
    if(costs[fee.id])continue;
    if(!base(fee)||used.has(fee.waybillNo)){ costs[fee.id]={amount:'0.00'};continue }
    const row=rows.find(r=>receivableRowKey(r)===receivableRowKey(fee))!;
    costs[fee.id]={weight:String(row.billedWeight),...calculate(row,rules)};
    used.add(fee.waybillNo);
  }
  return costs;
}

export function billExpenseCandidates(bill: DraftBill, fees: BillFee[], expenses: ReceivableExpense[]) {
  if (!fees.length) return [];
  return expenses.filter(expense =>
    expense.businessUnit === bill.businessUnit && expense.customer === bill.customer && expense.currency === bill.currency);
}

export function billAmounts(bill: DraftBill, fees: BillFee[]) {
  const original = bill.lines.reduce((total, line) => total + line.amountCents, 0);
  const cny = fees.reduce((total, fee) => total + Math.round(feeValue(fee) * 100), 0);
  const writtenOff = bill.status === '已核销' ? cny : 0;
  return { original, cny, writtenOff, outstanding: cny - writtenOff };
}

const seededExpenses = listReceivableExpenses(sampleReceivables, []);
const historicalExpenses = seededExpenses.filter(expense => !expense.chargeType);
const splitExampleExpenses = seededExpenses.filter(expense => expense.waybillNo === splitBillExampleWaybill);
const demoBills: DraftBill[] = [historicalExpenses[0], ...historicalExpenses.slice(-7), ...splitExampleExpenses].map((expense, index) => ({
  ...groupExpensesForBilling([expense])[0], id: `${expense.chargeType ? 'DEMO-SPLIT-AR' : 'DEMO-AR'}-20261208-${String(index + 1).padStart(3, '0')}`,
  createdAt: '2026-12-08 18:43:17', status: expense.chargeType || index < 4 ? '未审核' : index < 6 ? '待核销' : '已核销',
}));

const exampleBill:DraftBill={...groupExpensesForBilling(listReceivableExpenses(truckingExamples.slice(0,2),[]))[0],
 id:'DEMO-AR-TRUCK-01',createdAt:'2026-12-08 19:00:00',status:'未审核'};
demoBills.unshift({...exampleBill,trucking:freezeCosts(exampleBill,truckingExamples,{},seed)});

export function updateReceivableBills(action: 'writeoff' | 'approve' | 'cancel' | 'remove' | 'add', ids: string[], expected: DraftBill[], selectedIds: string[] = []) {
  const bills = loadDraftBills();
  const rows = loadReceivables();
  const selected = bills.filter(bill => ids.includes(bill.id));
  if (!selected.length || selected.length !== ids.length || selected.some(bill => bill.cancelled || (bill.status ?? '未审核') !== (action === 'writeoff' ? '待核销' : '未审核') || JSON.stringify(bill) !== JSON.stringify(expected.find(item => item.id === bill.id)))) {
    throw new Error('所选账单已发生变化或已审核，请刷新后重新选择。');
  }
  if ((action === 'add' || action === 'remove') && (selected.length !== 1 || !selectedIds.length)) throw new Error('请选择需要操作的费用。');

  const available = action === 'add' ? listReceivableExpenses(rows, bills) : [];
  if (action === 'remove') {
    const fees = new Set(billFees(selected[0], rows).map(fee => fee.id));
    if (selectedIds.some(id => !fees.has(id))) throw new Error('部分费用已变化，请重新选择。');
  }
  const time = localDateTime();
  const next = bills.map(bill => {
    if (!ids.includes(bill.id)) return bill;
    if (action === 'writeoff') return { ...bill, status: '已核销' as const, log: [...(bill.log ?? []), { time, text: '收款核销' }] };
    if (action === 'approve') return { ...bill, status: '待核销' as const, log: [...(bill.log ?? []), { time, text: '审核账单' }] };
    if (action === 'cancel') return { ...bill, cancelled: true, log: [...(bill.log ?? []), { time, text: '撤销账单' }] };
    if (action === 'add') {
      const currentFees = billFees(bill, rows);
      const additions = billExpenseCandidates(bill, currentFees, available).filter(expense => selectedIds.includes(expense.id));
      if (additions.length !== selectedIds.length) throw new Error('部分费用已变化，请重新选择。');
      if (additions.some(item => currentFees.some(fee => receivableChargeType(fee) !== receivableChargeType(item)))) {
        throw new Error('费用类型不一致，无法添加至该对账单。');
      }
      if (additions.some(item => currentFees.some(fee => fee.settlement !== item.settlement))) {
        throw new Error('账期不一致，无法添加至该对账单。');
      }
      const newLines = groupExpensesForBilling(additions).flatMap(group => group.lines);
      const lines = new Map(bill.lines.map(line => [line.rowKey ?? line.waybillNo, line]));
      for (const line of newLines) {
        const key = line.rowKey ?? line.waybillNo;
        const existing = lines.get(key);
        lines.set(key, existing ? { ...line, feeIds: [...existing.feeIds, ...line.feeIds], amountCents: existing.amountCents + line.amountCents } : line);
      }
      const expanded={...bill,lines:[...lines.values()]};
      return { ...expanded, trucking:bill.trucking?freezeCosts(expanded,rows,bill.trucking):undefined, log: [...(bill.log ?? []), { time, text: '添加费用' }] };
    }
    const amounts = new Map(billFees(bill, rows).map(fee => [fee.id, Math.round(fee.amount * 100)]));
    const lines = bill.lines.map(line => {
      const feeIds = line.feeIds.filter(id => !selectedIds.includes(id));
      return { ...line, feeIds, amountCents: feeIds.reduce((total, id) => total + (amounts.get(id) ?? 0), 0) };
    }).filter(line => line.feeIds.length);
    if (!lines.length) throw new Error('账单至少保留一笔费用。需要移出全部费用时，请撤销账单。');
    return { ...bill, lines, log: [...(bill.log ?? []), { time, text: '移出费用' }] };
  });
  localStorage.setItem(draftsKey, JSON.stringify(next));
  return next;
}

export function applyReceivableExpenseAction(action: 'bill' | 'review', selection: ReceivableExpense[]) {
  const rows = loadReceivables();
  const drafts = loadDraftBills();
  const currentEntries = new Map(listReceivableExpenses(rows, drafts).map(expense => [expense.id, expense]));
  if (!selection.length || selection.some(expense => JSON.stringify(currentEntries.get(expense.id)) !== JSON.stringify(expense))) {
    throw new Error('所选费用已发生变化，请关闭弹窗后重新勾选。');
  }

  if (action === 'bill') {
    const createdAt = localDateTime();
    const created = groupExpensesForBilling(selection).map(group => ({
      ...group, id: `DEMO-AR-${createdAt.slice(0, 10).replaceAll('-', '')}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`, createdAt,
      status: '未审核' as const,
    })).map(bill=>({...bill,trucking:freezeCosts(bill,rows)}));
    localStorage.setItem(draftsKey, JSON.stringify([...drafts, ...created]));
    return { expenses: listReceivableExpenses(rows, [...drafts, ...created]), created };
  }

  const selectedFeeIds = new Set(selection.flatMap(expense => expense.feeIds));
  const resetReview = (fees: ReceivableFee[]) => fees.map(fee => selectedFeeIds.has(fee.id) ? { ...fee, reviewedAt: undefined } : fee);
  const updated = rows.map(row => {
    const hasSelected = [...row.fees, ...row.additions].some(fee => selectedFeeIds.has(fee.id));
    return hasSelected ? { ...row, fees: resetReview(row.fees), additions: resetReview(row.additions) } : row;
  });
  saveReceivableChanges(updated);
  return { expenses: listReceivableExpenses(updated, drafts), created: [] };
}
