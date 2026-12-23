import { departureLabel, departureOptions } from './departurePorts';

export type DepartureBill = { bill: string; container: string; departure: string };
const billsKey = 'tiantu-demo-departure-bills-v1';
const linksKey = 'tiantu-demo-waybill-departure-links-v1';
const exampleBill = { bill: 'BL-TRUCK-01', container: '', departure: '盐田' };

function saved<T>(key: string, fallback: T): T {
  try { return JSON.parse(globalThis.localStorage?.getItem(key) ?? 'null') ?? fallback; }
  catch { return fallback; }
}

export function createdDepartureBills() {
  return saved<DepartureBill[]>(billsKey, []);
}

export function departureBills() {
  return [exampleBill, ...createdDepartureBills()];
}

export function createDepartureBill(input: DepartureBill, existingBillNumbers: string[]) {
  const row = { bill: input.bill.trim(), container: input.container.trim(), departure: input.departure };
  if (!row.bill) throw Error('请输入提单号');
  if (!departureOptions().includes(row.departure)) throw Error('请选择有效的出发地点');
  const existing = createdDepartureBills();
  if (existingBillNumbers.includes(row.bill) || departureBills().some(item => item.bill===row.bill)) throw Error('提单号已存在');
  const next = [...existing, row];
  localStorage.setItem(billsKey, JSON.stringify(next));
  return next;
}

export function billLinks(): Record<string,string> {
  return saved(linksKey, {});
}

export function linkedDeparture(waybill: string, links = billLinks(), bills = departureBills()) {
  const billNo = links[waybill];
  if (!billNo) return undefined;
  const bill = bills.find(item=>item.bill===billNo);
  return bill && { billOfLadingNo: bill.bill, departurePort: departureLabel(bill.departure) };
}

export function linkDepartureBill(waybill: string, bill: string) {
  const link = linkedDeparture(waybill,{[waybill]:bill});
  if (!link) throw Error('请选择有效的提单');
  localStorage.setItem(linksKey, JSON.stringify({...billLinks(),[waybill]:bill}));
  return link;
}
