import type { Waybill } from '../types';
import { uparcelExpressConfig, type ExpressChannel } from './expressAccountSettings';
import { getWaybillCustomerOrderNo, getWaybillIdentity, summarizeWaybillPicking } from './reservationWaybillLinks';
import { reservationPickingStore } from './reservationPickingStore';

export interface ExpressOrderRow {
  waybillNo: string;
  customerOrderNo: string;
  platform: string;
  businessUnit: string;
  expressType: string;
  customerName: string;
  shippingAccount: string;
  service: string;
  recipient: string;
  destination: string;
  zipCode: string;
  pieces: number;
  weight: string;
  declaredValue: string;
  currency: string;
  remote: string;
  error: string;
  createTime: string;
}

const storageKey = 'tiantu-uparcel-pending-express-orders-v1';

export function loadUparcelExpressOrders(): ExpressOrderRow[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (Array.isArray(saved)) return saved;
  } catch {
    // Keep the prototype list available when browser storage cannot be read.
  }
  return [];
}

export function saveUparcelExpressOrders(waybills: Waybill[], channels: ExpressChannel[]) {
  const existing = loadUparcelExpressOrders();
  const seen = new Set(existing.map((row) => row.waybillNo));
  const { records } = reservationPickingStore.getSnapshot();
  const createTime = new Date().toLocaleString('sv-SE');
  const added: ExpressOrderRow[] = [];

  for (const waybill of waybills) {
    if (seen.has(waybill.id)) continue;
    seen.add(waybill.id);
    const picking = summarizeWaybillPicking(getWaybillIdentity(waybill), records);
    const services = [...new Set(channels.filter((channel) => channel.country === waybill.country).map((channel) => channel.name))];
    added.push({
      ...uparcelExpressConfig,
      waybillNo: waybill.id,
      customerOrderNo: getWaybillCustomerOrderNo(waybill),
      businessUnit: waybill.carrier,
      customerName: waybill.customerName || '',
      service: services.length === 1 ? services[0] : '',
      recipient: waybill.consignee || '',
      destination: waybill.country,
      zipCode: waybill.zipCode,
      pieces: waybill.packagesCount,
      weight: picking.records ? String(picking.weight) : '',
      declaredValue: '',
      currency: '',
      remote: '',
      error: '',
      createTime,
    });
  }

  const orders = [...added, ...existing];
  if (added.length) localStorage.setItem(storageKey, JSON.stringify(orders));
  return { orders, addedCount: added.length };
}
