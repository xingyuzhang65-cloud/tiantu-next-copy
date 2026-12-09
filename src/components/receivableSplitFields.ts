export const splitChargeTypes = ['头程', '尾程'] as const;
export type SplitChargeType = typeof splitChargeTypes[number];

export const defaultTailFinance = { tailSettlement: '现结', tailFinanceRep: '天枚' };

export interface ReceivableIdentifiers {
  chargeType?: SplitChargeType;
  instructionNo?: string;
  waybillNo: string;
  customerOrderNo?: string;
  references?: string[];
}

export function receivableRowKey(row: ReceivableIdentifiers) {
  return row.chargeType === '尾程' && row.instructionNo ? `尾程:${row.instructionNo}` : row.waybillNo;
}

export function receivableIdentifiers(row: ReceivableIdentifiers) {
  return [row.instructionNo ?? '', row.waybillNo ?? '', row.customerOrderNo ?? row.references?.join(', ') ?? ''];
}

export function receivableChargeType(row?: Pick<ReceivableIdentifiers, 'instructionNo'>): SplitChargeType {
  return row?.instructionNo?.trim() ? '尾程' : '头程';
}

export function matchesInstruction(value: string | undefined, query: string) {
  return !!value && value.toUpperCase() === query.trim().toUpperCase();
}

export const splitDemoWaybill = 'DEMO-TR-PUSH-01';
export const splitDemoInstructions = ['DEMO-INS-PUSH-01', 'DEMO-INS-PUSH-02', 'DEMO-INS-PUSH-03'];
