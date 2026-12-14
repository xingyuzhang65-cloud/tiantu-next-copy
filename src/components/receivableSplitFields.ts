export const splitChargeTypes = ['头程', '尾程'] as const;
export type SplitChargeType = typeof splitChargeTypes[number];

export const defaultTailFinance = { tailSettlement: '现结', tailFinanceRep: '天枚' };

export interface ReceivableIdentifiers {
  mockRowKey?: string;
  chargeType?: SplitChargeType;
  instructionNo?: string;
  waybillNo: string;
  customerOrderNo?: string;
  references?: string[];
}

export function receivableRowKey(row: ReceivableIdentifiers) {
  return row.mockRowKey ?? (row.chargeType === '尾程' && row.instructionNo ? `尾程:${row.instructionNo}` : row.waybillNo);
}

export function receivableIdentifiers(row: ReceivableIdentifiers) {
  return [row.instructionNo ?? '', row.waybillNo ?? '', row.customerOrderNo ?? row.references?.join(', ') ?? ''];
}

export function receivableChargeType(row?: Pick<ReceivableIdentifiers, 'instructionNo'>): SplitChargeType {
  return row?.instructionNo?.trim() ? '尾程' : '头程';
}

export const instructionSearchPlaceholder = '单个精确，批量模糊（逗号或分号分隔）';

export function matchesInstruction(value: string | undefined, query: string) {
  const terms = query.toUpperCase().split(/[;,，；\s]+/).filter(Boolean);
  const instruction = value?.trim().toUpperCase();
  if (!terms.length) return true;
  if (!instruction) return false;
  return terms.length === 1 ? instruction === terms[0] : terms.some(term => instruction.includes(term));
}

export function mockWaybillNumber(prefix: 'USSZ' | 'USSZAS' | 'UKSZ', date: string, serial: number) {
  const dateDigits = date.replaceAll('-', '');
  return `${prefix}${prefix === 'USSZAS' ? dateDigits.slice(2) : dateDigits}${String(serial).padStart(4, '0')}`;
}

export function mockInstructionNumber(prefix: 'TT' | 'AS', date: string, serial: number) {
  return `${prefix}-${date.replaceAll('-', '')}-${String(serial).padStart(4, '0')}`;
}

export const splitDemoWaybill = mockWaybillNumber('USSZ', '2026-12-06', 51);
export const splitDemoInstructions = [31, 32, 33].map(serial => mockInstructionNumber('TT', '2026-12-08', serial));
