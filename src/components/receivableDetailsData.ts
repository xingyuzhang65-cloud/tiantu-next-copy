import { restoreInterceptTasks } from './interceptCancellationBridge';
import { defaultTailFinance, mockInstructionNumber, mockWaybillNumber, receivableRowKey, splitDemoInstructions, splitDemoWaybill, type ReceivableIdentifiers } from './receivableSplitFields';
import { billedWeight, exampleWaybill, reviewExample, isDiscount, readWorkflow, type Shipment, type Workflow } from './surchargeWorkflow';
import { billLinks, departureBills, linkedDeparture } from './billDepartureLinks';
export { localDateTime } from './surchargeWorkflow';

export const receivableStatuses = ['已收货', '已确认', '转运中', '已签收', '退件'] as const;
export type ReceivableStatus = typeof receivableStatuses[number];

export interface ReceivableFee {
  id: string;
  name: string;
  unit: string;
  unitPrice: number;
  billingWeight?: number;
  amount: number;
  currency: string;
  rate: number;
  note: string;
  internalNote: string;
  addedBy: string;
  chargeTime: string;
  addedAt: string;
  reviewedAt?: string;
}

export interface ReceivableRow extends ReceivableIdentifiers {
  references: string[];
  fbaCode?: string;
  groupNo: string;
  instructionNo: string;
  customer: string;
  customerType: string;
  customerLevel: string;
  service: string;
  businessUnit: string;
  billOfLadingNo: string;
  containerNo: string;
  confirmed: string;
  status: ReceivableStatus;
  settlement: string;
  internalSettlement?: string;
  flag: string;
  salesRep: string;
  followUpRep: string;
  financeRep: string;
  country: string;
  station: string;
  departurePort: string;
  city: string;
  zip: string;
  warehouse: string;
  customs: string;
  tax: string;
  goods: string;
  vatNo: string;
  locked: string;
  pieces: number;
  actualWeight: number;
  volumeWeight: number;
  billedWeight: number;
  volume: number;
  density: number;
  itemCount: number;
  declaredValue: number;
  commissionRate: number | '';
  commission: number | '';
  applicationNote: string;
  extraRequest: string;
  internalNote: string;
  note: string;
  pickedAt: string;
  orderedAt: string;
  fees: ReceivableFee[];
  additions: ReceivableFee[];
  issues: ReceivableFee[];
}

export type FeeSection = 'fees' | 'additions';
export const demoReviewer = '演示财务';


export function feeValue(fee: ReceivableFee) {
  return Math.round(fee.amount * fee.rate * 100) / 100;
}

export function feeTotal(fees: ReceivableFee[]) {
  return fees.reduce((cents, fee) => cents + Math.round(feeValue(fee) * 100), 0) / 100;
}

export function reviewTime(row: ReceivableRow) {
  const fees = [...row.fees, ...row.additions];
  if (!fees.length || fees.some(fee => !fee.reviewedAt)) return '';
  return fees.reduce((latest, fee) => fee.reviewedAt! > latest ? fee.reviewedAt! : latest, '');
}

function mockFee(id: string, name: string, unit: string, unitPrice: number, amount: number, chargeTime: string, reviewedAt?: string): ReceivableFee {
  return { id, name, unit, unitPrice, amount, currency: 'CNY', rate: 1, note: '', internalNote: '', addedBy: '系统', chargeTime, addedAt: chargeTime, reviewedAt };
}

const services = ['洛杉矶CLX13日达-卡派BS', '芝加哥海铁32日达-卡派', '特快线小包', '洛杉矶22日达-卡派BS'];
const departurePortCycle = ['青岛港', '上海港', '盐田港', '宁波港'];
const sampleWeights = [
  { pieces: 2, actual: 28.01, dimensional: 46.99, billed: 47, volume: 0.283, price: 9.8 },
  { pieces: 2, actual: 36.7, dimensional: 48.96, billed: 49, volume: 0.295, price: 8 },
  { pieces: 1, actual: 3.91, dimensional: 5.04, billed: 6, volume: 0.031, price: 170.7 },
  { pieces: 3, actual: 13.62, dimensional: 47.32, billed: 48, volume: 0.285, price: 10.3 },
  { pieces: 8, actual: 35.26, dimensional: 135.88, billed: 136, volume: 0.821, price: 7 },
];

// A fixed snapshot keeps the sample records and default date filter usable on any day.
const currentSampleReceivables: ReceivableRow[] = Array.from({ length: 146 }, (_, index) => {
  const serial = String(index + 1).padStart(4, '0');
  const mockRowKey = `DEMO-US-${serial}`;
  const date = `2026-12-${String(8 - Math.floor(index / 24)).padStart(2, '0')}`;
  const brand = index % 3 === 1 ? 'AS' : 'TT';
  const waybillNo = mockWaybillNumber(brand === 'AS' ? 'USSZAS' : 'USSZ', date, index + 101);
  const pickedAt = `${date} 16:${String(58 - index % 24).padStart(2, '0')}:00`;
  const orderedAt = `${date} 10:20:00`;
  const weight = sampleWeights[index % sampleWeights.length];
  const reviewedAt = index > 4 && index % 5 === 0 ? `${date} 18:30:00` : undefined;
  const base = mockFee(`${mockRowKey}-base`, '基础运费', 'KG', weight.price, index % 5 === 2 ? weight.price : Math.round(weight.billed * weight.price * 100) / 100, pickedAt, reviewedAt);
  const labelFee = mockFee(`${mockRowKey}-label`, '贴标费', '件', 0.5, weight.pieces * 0.5, pickedAt, reviewedAt);
  return {
    mockRowKey, waybillNo, references: [`DEMO-FBA-${serial}`], groupNo: waybillNo,
    instructionNo: index % 4 === 1 ? mockInstructionNumber(brand, date, index + 101) : '', customer: ['示例客户 A', '示例客户 B', '示例客户 C', '示例客户 D'][index % 4],
    customerType: index % 3 ? '直客' : '同行', customerLevel: index % 4 === 3 ? 'VIP' : '基础价格', service: services[index % 4],
    businessUnit: index % 4 === 1 ? '厦门天图' : '深圳天图', billOfLadingNo: index % 9 === 8 ? '' : `DEMO-BL-${serial}`,
    containerNo: index % 3 ? '' : `DEMO-CN-${serial}`, confirmed: index < 105 ? '否' : '是',
    status: index < 105 ? '已收货' : receivableStatuses[1 + index % 4], settlement: index % 8 === 6 ? '现结' : '月结30天',
    flag: ['需要补充资料', '合并报关', '', '已审核资料', ''][index % 5], salesRep: ['演示销售 A', '公司', '公司', '演示销售 B'][index % 4],
    followUpRep: index % 2 ? '演示跟单 B' : '演示跟单 A', financeRep: demoReviewer, country: '美国',
    station: index % 10 === 9 ? '' : ['中山仓', '福州仓', '平湖仓', '中山仓'][index % 4],
    departurePort: index % 9 === 8 ? '' : departurePortCycle[index % 4],
    city: ['洛杉矶', '印第安纳波利斯', 'El Segundo', '萨克拉门托'][index % 4],
    zip: ['90001', '46143', '90245', '95837'][index % 4], warehouse: ['ONT8', 'IND9', '私人地址', 'SMF6'][index % 4],
    customs: index % 5 === 1 ? '报关退税' : '托管报关', tax: '包税', goods: index % 5 === 2 ? '普货,纺织品' : '普货',
    vatNo: '', locked: index % 7 === 1 ? '是' : '否', pieces: weight.pieces, actualWeight: weight.actual,
    volumeWeight: weight.dimensional, billedWeight: weight.billed, volume: weight.volume, density: Math.round(weight.actual / weight.volume * 100) / 100,
    itemCount: index % 3 + 1, declaredValue: [120, 282.4, 9.15, 90, 224][index % 5],
    commissionRate: index % 5 === 2 ? '' : 0.15, commission: index % 5 === 2 ? '' : weight.billed * 0.15,
    applicationNote: index === 6 ? '请核对申报资料' : '', extraRequest: index === 6 ? '包装费' : '',
    internalNote: index === 8 ? '等待出库资料' : '', note: '', pickedAt, orderedAt,
    fees: index % 5 < 3 ? [base] : [base, labelFee],
    additions: index === 9 ? [mockFee(`${mockRowKey}-extra`, '包装费', '票', 15, 15, pickedAt)] : [],
    issues: index === 8 ? [mockFee(`${mockRowKey}-issue`, '复核重量差额', '票', 12, 12, pickedAt)] : [],
  };
});

const historicalAmounts = [-198, -346.5, 178.6, 0, 336, 0, 125.82, -91, 397.42, -14, -12, -43, 94.25, 270, -60, 210];
const historicalReceivables = historicalAmounts.map((amount, index): ReceivableRow => {
  const source = currentSampleReceivables[index];
  const yearMonth = index === 0 ? '2025-12' : `2026-${String(5 + Math.floor(index / 4)).padStart(2, '0')}`;
  const date = `${yearMonth}-${String(9 + index).padStart(2, '0')}`;
  const mockRowKey = `DEMO-FIN-${String(index + 1).padStart(4, '0')}`;
  const country = index === 0 ? '英国' : index % 5 === 0 ? '加拿大' : '美国';
  const waybillNo = mockWaybillNumber(country === '英国' ? 'UKSZ' : 'USSZ', date, index + 1);
  const internalSettlement = ['半月结', '半月结', '月结15天', '现结', '月结30天'][index % 5];
  const fee = mockFee(`${mockRowKey}-fee`, amount < 0 ? '应收调整' : '基础运费', '票', Math.abs(amount), amount, `${date} 16:42:00`, `${date} 18:30:00`);
  return {
    ...source, mockRowKey, waybillNo, groupNo: waybillNo, references: [], instructionNo: '', billOfLadingNo: '', containerNo: '', departurePort: '',
    country, city: '', zip: '', warehouse: '', service: country === '英国' ? '英国海派-NBS' : country === '加拿大' ? '加拿大海外仓中转-OUT' : source.service,
    businessUnit: index === 0 ? '义乌天图' : source.businessUnit, orderedAt: `${date} 10:26:00`, pickedAt: fee.chargeTime,
    settlement: internalSettlement, internalSettlement, confirmed: '是', status: '已确认',
    fees: [fee], additions: [], issues: [], applicationNote: '', extraRequest: '', internalNote: '',
  };
});

export interface SplitFinanceConfig {
  customer: string;
  headSettlement: string;
  headFinanceRep: string;
  tailSettlement: string;
  tailFinanceRep: string;
}

interface MockNumbers {
  waybillNo: string;
  instructions: string[];
}

function splitSampleRows(waybillNo: string, instructions: string[], config: SplitFinanceConfig, reviewed: boolean, previousNumbers?: MockNumbers): ReceivableRow[] {
  const source = currentSampleReceivables[2];
  const feeExamples = [
    { name: '头程基础运费', amount: 280 },
    { name: '尾程派送费', amount: 85 },
    { name: '尾程转仓费', amount: 120 },
    { name: '尾程操作费', amount: 45 },
    { name: '尾程增值服务费', amount: 60 },
  ];
  return ['', ...instructions].map((instructionNo, index) => {
    const chargeType = instructionNo ? '尾程' : '头程';
    const settlement = instructionNo ? config.tailSettlement || defaultTailFinance.tailSettlement : config.headSettlement;
    const { name, amount } = feeExamples[index] ?? feeExamples[4];
    // Existing local reviews and bills still reference these original fixture keys and fee IDs.
    const feeWaybillNo = previousNumbers?.waybillNo ?? waybillNo;
    const feeInstructionNo = previousNumbers?.instructions[index - 1] ?? instructionNo;
    const mockRowKey = previousNumbers ? receivableRowKey({ chargeType, waybillNo: feeWaybillNo, instructionNo: feeInstructionNo }) : undefined;
    const fee = mockFee(`${feeWaybillNo}-${feeInstructionNo || 'HEAD'}-fee`, name, '票', amount, amount, source.pickedAt, reviewed ? '2026-12-08 18:30:00' : undefined);
    return {
      ...source, mockRowKey, chargeType, instructionNo, waybillNo, groupNo: waybillNo, customerOrderNo: `CUS-${waybillNo}`, references: [],
      customer: config.customer, settlement, internalSettlement: settlement, applicationNote: '', internalNote: '',
      financeRep: instructionNo ? config.tailFinanceRep || defaultTailFinance.tailFinanceRep : config.headFinanceRep,
      service: instructionNo ? '海外中转 · 尾程' : '海外中转 · 头程', fees: [fee], additions: [], issues: [],
    };
  });
}

const exampleFinance: SplitFinanceConfig = { customer: '演示中转客户', headSettlement: '月结30天', headFinanceRep: '天贵（郑嘉慧）', ...defaultTailFinance };
const previousPushNumbers: MockNumbers = { waybillNo: 'DEMO-TR-PUSH-01', instructions: ['DEMO-INS-PUSH-01', 'DEMO-INS-PUSH-02', 'DEMO-INS-PUSH-03'] };
export const splitBillExampleWaybill = mockWaybillNumber('USSZ', '2026-12-03', 41);
// Local acceptance examples, independent of previously saved drafts.
export const truckingExamples:ReceivableRow[] = [100,200,235.6].map((billedWeight,i)=>{
 const id=['truck-a','truck-b','truck-c'][i];
 const pickedAt='2026-12-08 17:00:00';
 const fee=(suffix:string,name:string,amount:number)=>mockFee(id+'-'+suffix,name,'票',amount,amount,pickedAt,'2026-12-08 17:30:00');
 return {...currentSampleReceivables[2], mockRowKey:id,waybillNo:'TT-TRUCK-00'+(i+1),groupNo:'TT-TRUCK-00'+(i+1),
 customer:'演示客户 · 拖车费',references:[],station:'厦门仓',departurePort:'盐田港',billOfLadingNo:'BL-TRUCK-01',
 billedWeight,pickedAt,fees:i===0?[fee('base','基础运费',1200),fee('customs','报关费',150),fee('delta','小货件差价',-30)]:
 i===1?[fee('base','基础运费',2400),fee('extra','其他附加费',100)]:[fee('base','基础运费',2827.2)],issues:[],additions:[]};
});
const interceptHead = splitSampleRows('YDH2026080401', [], { ...exampleFinance, customer: 'TTTX' }, true)[0];
interceptHead.customerOrderNo = 'CO-20260804-01';
interceptHead.fbaCode = 'FBA2026080401';

interface InterceptCharge {
  no: string;
  waybillNo: string;
  customer: string;
  customerOrderNo: string;
  fbaCode?: string;
  boxes: number;
  container: string;
  appliedAt: string;
  fees: { total: number }[];
}

// Capture the billed amount once, separately from any linked warehouse operations.
export function createInterceptReceivable(task: InterceptCharge, finance: Pick<SplitFinanceConfig, 'tailSettlement' | 'tailFinanceRep'>, time: string) {
  const { tailSettlement, tailFinanceRep } = finance;
  if (![task.no, task.waybillNo, tailSettlement, tailFinanceRep].every(value => value?.trim())) return;
  const amount = task.fees.reduce((sum, fee) => sum + Math.round(fee.total * 100), 0) / 100;
  if (!Number.isFinite(amount)) return;
  const source = sampleReceivables.find(row => !row.instructionNo && row.waybillNo === task.waybillNo);
  const base = source ?? interceptHead;
  const fee = mockFee('intercept:' + task.no, '拦截费', '票', amount, amount, time);
  return {
    ...base, mockRowKey: undefined, waybillNo: task.waybillNo, groupNo: source?.groupNo || task.waybillNo,
    instructionNo: task.no, chargeType: '尾程' as const, customer: task.customer, customerOrderNo: task.customerOrderNo,
    fbaCode: task.fbaCode ?? source?.fbaCode, references: source?.references ?? [], containerNo: task.container,
    billOfLadingNo: source?.billOfLadingNo ?? '', service: '海外拦截', pieces: task.boxes,
    settlement: tailSettlement, internalSettlement: tailSettlement, financeRep: tailFinanceRep,
    orderedAt: source?.orderedAt ?? task.appliedAt, pickedAt: source?.pickedAt ?? task.appliedAt,
    fees: [fee], additions: [], issues: [], flag: '', note: '', applicationNote: '', internalNote: '',
  };
}

// The task and its finance snapshot share one storage write. Only approvals carry a snapshot.
function interceptReceivables() {
  const tasks = restoreInterceptTasks<{no: string; waybillNo: string; receivable?: ReceivableRow}>([]);
  const unique = new Map<string, ReceivableRow>();
  for (const { no, waybillNo, receivable: row } of tasks) {
    if (!row || row.chargeType !== '尾程' || !no.trim() || !waybillNo.trim() || row.instructionNo !== no ||
        row.waybillNo !== waybillNo || !row.settlement?.trim() || !row.financeRep?.trim() || unique.has(no)) continue;
    unique.set(no, row);
  }
  return [...unique.values()];
}

export const sampleReceivables = [
  interceptHead,
  ...splitSampleRows('USSZ202611300003', ['TT-20261202-0003', 'TT-20261202-0002'], exampleFinance, true),
  ...splitSampleRows('USSZAS2611230006', ['AS-20261126-0005', 'AS-20261126-0004', 'AS-20261126-0003', 'AS-20261126-0002'], exampleFinance, true),
  ...splitSampleRows('USSZ2611240004', ['TT-20261126-0007'], exampleFinance, true),
  ...splitSampleRows(mockWaybillNumber('USSZAS', '2026-12-01', 30), [11, 12, 13].map(serial => mockInstructionNumber('AS', '2026-12-02', serial)), exampleFinance, true,
    { waybillNo: 'DEMO-TR-0001', instructions: ['DEMO-INS-01', 'DEMO-INS-02', 'DEMO-INS-03'] }),
  ...splitSampleRows(splitBillExampleWaybill, [21, 22, 23].map(serial => mockInstructionNumber('TT', '2026-12-04', serial)), exampleFinance, true,
    { waybillNo: 'DEMO-TR-BILL-01', instructions: ['DEMO-INS-BILL-01', 'DEMO-INS-BILL-02', 'DEMO-INS-BILL-03'] }),
  ...currentSampleReceivables, ...historicalReceivables,
];

const storageKey = 'tiantu-receivable-details-demo-v1';
const splitPushKey = 'tiantu-receivable-split-push-demo-v1';
type FeeChanges = Pick<ReceivableRow, FeeSection>;

export function loadSplitPushRows(): ReceivableRow[] {
  const rows: unknown = JSON.parse(localStorage.getItem(splitPushKey) || '[]');
  if (!Array.isArray(rows)) throw new Error('无法读取拆分演示记录');
  return (rows as ReceivableRow[]).map(row => {
    const normalized: ReceivableRow = { ...row, departurePort: row.departurePort ?? currentSampleReceivables[2].departurePort };
    if (normalized.waybillNo !== previousPushNumbers.waybillNo) return normalized;
    const instructionIndex = previousPushNumbers.instructions.indexOf(normalized.instructionNo);
    return {
      ...normalized, mockRowKey: receivableRowKey(normalized), waybillNo: splitDemoWaybill, groupNo: splitDemoWaybill, customerOrderNo: `CUS-${splitDemoWaybill}`,
      instructionNo: splitDemoInstructions[instructionIndex] ?? normalized.instructionNo,
    };
  });
}

export async function pushSplitReceivable(instructionNo: string, config: SplitFinanceConfig) {
  const candidate = splitSampleRows(splitDemoWaybill, splitDemoInstructions, config, false, previousPushNumbers).find(row => row.instructionNo === instructionNo);
  if (!candidate) throw new Error('演示指令单不存在');
  const push = () => {
    const rows = loadSplitPushRows();
    if (rows.some(row => receivableRowKey(row) === receivableRowKey(candidate))) return { created: false, rows };
    const next = [...rows, candidate];
    localStorage.setItem(splitPushKey, JSON.stringify(next));
    return { created: true, rows: next };
  };
  return navigator.locks ? navigator.locks.request(splitPushKey, push) : push();
}

function shipmentRow(w: Shipment, state: Workflow): ReceivableRow {
  const actual = Math.max(w.packagesCount * 6, 1);
  const volume = Number((w.packagesCount * 0.078).toFixed(2));
  const requests = state.applications.filter(r => r.waybillNo === w.id);
  const fees = [exampleWaybill.id, reviewExample.id].includes(w.id) ? [mockFee('base-' + w.id, '基础运费', 'KG', 10, 420, w.pickupTime)] : [];
  return {
    waybillNo: w.id, references: [w.fbaCode], groupNo: w.groupCode, instructionNo: '',
    customer: w.customerName || '塘厦测试客户', customerType: w.customerType, customerLevel: w.customerType,
    service: w.carrier, businessUnit: '深圳天图', billOfLadingNo: '', containerNo: '', confirmed: '否',
    status: w.status === '转运中' ? '转运中' : w.status === '异常件' ? '退件' : '已收货',
    settlement: '月结30天', flag: '', salesRep: '演示销售', followUpRep: '演示跟单', financeRep: demoReviewer,
    country: w.country, station: w.station, departurePort: w.departurePort || '', city: '', zip: w.zipCode, warehouse: '', customs: '', tax: '', goods: '',
    vatNo: '', locked: '否', pieces: w.packagesCount, actualWeight: actual, volumeWeight: Number((w.packagesCount * 12.86).toFixed(1)),
    billedWeight: billedWeight(w, state) ?? 0, volume, density: volume ? Number((actual / volume).toFixed(3)) : 0,
    itemCount: 0, declaredValue: 0, commissionRate: '', commission: '', applicationNote: requests[0]?.remark ?? '',
    extraRequest: requests[0]?.content ?? '', internalNote: '', note: '', pickedAt: w.pickupTime, orderedAt: w.createTime,
    fees, additions: [], issues: [],
  };
}

function includeDiscounts(rows: ReceivableRow[], state: Workflow) {
  const shipments = new Map<string, Shipment>([[exampleWaybill.id, exampleWaybill], [reviewExample.id, reviewExample]]);
  for (const row of state.applications) {
    if (isDiscount(row) && row.status === '审核通过' && row.application?.fee) shipments.set(row.waybillNo, row.application.shipment);
  }
  const existing = new Set(rows.filter(row => !row.instructionNo).map(row => row.waybillNo));
  const added = [...shipments.values()].filter(w => !existing.has(w.id)).map(w => shipmentRow(w, state));
  return [...added, ...rows];
}

// Tail instruction fees reuse the linked head waybill's station & departure port.
// Missing head waybills are never backfilled from other waybills.
function linkedHeadWaybillFields(rows: ReceivableRow[]) {
  const heads = new Map<string, ReceivableRow>();
  for (const row of rows) {
    if (row.chargeType === '头程') heads.set(row.groupNo || row.waybillNo, row);
  }
  return rows.map(row => {
    if (row.chargeType !== '尾程') return row;
    const head = heads.get(row.groupNo || row.waybillNo);
    const station = head?.station ?? '';
    const departurePort = head?.departurePort ?? '';
    return row.station === station && row.departurePort === departurePort ? row : { ...row, station, departurePort };
  });
}

export function loadReceivables(): ReceivableRow[] {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '{}') as Record<string, FeeChanges> | null;
    const state = readWorkflow();
    const discounts = new Map(state.applications.filter(r => isDiscount(r) && r.status === '审核通过' && r.application?.fee)
      .map(r => [r.waybillNo, r.application!.fee!]));
  const links = billLinks();
  const bills = departureBills();
  const unlinkedExample:ReceivableRow = {...truckingExamples[0],mockRowKey:'truck-link',waybillNo:'TT-TRUCK-004',
    groupNo:'TT-TRUCK-004',billOfLadingNo:'',departurePort:'',orderedAt:'2026-12-08 10:20:00',
    fees:truckingExamples[0].fees.slice(0,1).map(fee=>({...fee,id:'truck-link-base'}))};
  return linkedHeadWaybillFields(includeDiscounts([...interceptReceivables(), ...truckingExamples, unlinkedExample, ...loadSplitPushRows(), ...sampleReceivables], state).map((row) => {
      const changes = saved?.[receivableRowKey(row)];
      const existing = changes && Array.isArray(changes.fees) && Array.isArray(changes.additions) ? { ...row, ...changes } : row;
      const current = row.instructionNo ? existing : {...existing,...linkedDeparture(row.waybillNo,links,bills)};
      const fee = !row.instructionNo && discounts.get(row.waybillNo);
      if (!fee || current.fees.some(f => f.id === fee.id)) return current;
      return { ...current, fees: [...current.fees, fee] };
    }));
  } catch {
    return linkedHeadWaybillFields([...truckingExamples, ...sampleReceivables]);
  }
}

export function saveReceivableChanges(rows: ReceivableRow[]) {
  const changes: Record<string, FeeChanges> = {};
  const originals = new Map([...interceptReceivables(), ...sampleReceivables, ...loadSplitPushRows()].map(row => [receivableRowKey(row), row]));
  rows.forEach((row) => {
    const key = receivableRowKey(row);
    const sample = originals.get(key);
    if (row.fees !== sample?.fees || row.additions !== sample?.additions) {
      changes[key] = { fees: row.fees, additions: row.additions };
    }
  });
  localStorage.setItem(storageKey, JSON.stringify(changes));
}
