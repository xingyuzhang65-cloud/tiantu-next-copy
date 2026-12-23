import { useMemo, useSyncExternalStore } from 'react';
import type { Waybill } from '../types';
import type { ReceivableFee } from './receivableDetailsData';
import { loadChanges, type Changes, type ReviewStatus, type SurchargeRequest } from './surchargeReviewData';

export const feeName = '小货件差价';
export const halfCommission = '提成减半';
export const noAccess = '您没有该操作权限';
export const badPrice = '费用单价必须为负数，且最多保留2位小数';
const duplicate = '该运单已申请小货件差价，请勿重复申请';
const missingPrice = '小货件差价单价未配置，请联系管理员';
const feeFailed = '小货件差价费用生成失败，请重试';
const storageKey = 'tiantu-surcharge-workflow-v1';
const modeKey = 'tiantu-surcharge-preview-v1';
export const exampleWaybill: Waybill = {
  id: 'USSZ202612180042', fbaCode: 'FBA19S042CN', description: '家居用品',
  createTime: '2026-12-18 08:15:00', pickupTime: '2026-12-18 09:10:00',
  groupCode: 'USSZ202612180042', carrier: '美森15日达-快递派', zipCode: '90001',
  station: '平湖仓', departurePort: '盐田港', customerType: '基础价格', status: '已收货', packagesCount: 7,
  country: '美国', insurance: false, customerName: '塘厦测试客户', customsDeclarationType: '托管报关',
};
export const reviewExample: Waybill = {
  ...exampleWaybill, id: 'USSZ202612180045', groupCode: 'USSZ202612180045', fbaCode: 'FBA19S045CN',
  createTime: '2026-12-18 08:00:00', pickupTime: '2026-12-18 09:00:00',
};
export const grants = { apply: '附加费申请', review: '附加费审核', view: '附加费规则查看', edit: '附加费规则编辑', log: '附加费规则日志' };
export const faults = { noPrice: '单价未配置', saveFailed: '配置保存失败', submitFailed: '申请提交失败', feeFailed: '费用生成失败' };
export type Mode = Record<keyof typeof grants | keyof typeof faults, boolean>;
export const defaultMode: Mode = { apply: true, review: true, view: true, edit: true, log: true, noPrice: false, saveFailed: false, submitFailed: false, feeFailed: false };

export type Shipment = Pick<Waybill, 'id' | 'packagesCount' | 'carrier' | 'station' | 'departurePort' | 'country' | 'customerName' | 'groupCode' | 'pickupTime' | 'createTime' | 'zipCode' | 'status' | 'fbaCode' | 'customerType'>;
export interface Application {
  shipment: Shipment;
  feeName: string;
  kind: string;
  weight: number | null;
  unitPrice: number;
  createdAt: string;
  fee?: ReceivableFee;
}
interface PriceLog { before: number; after: number; operator: string; time: string }
export interface Workflow {
  smallCargoDiscountUnitPrice: number;
  logs: PriceLog[];
  applications: SurchargeRequest[];
  waybillFlags?: Record<string, string[]>;
  weights: Record<string, number | null>;
  changes: Changes;
}
export function localDateTime(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 19).replace('T', ' ');
}
function initial(): Workflow {
  const pending: SurchargeRequest = {
    id: 'discount-example-45', waybillNo: reviewExample.id, status: '待审核', type: '附加费',
    customer: reviewExample.customerName!, businessUnit: '深圳天图', station: reviewExample.station, country: reviewExample.country,
    service: reviewExample.carrier, content: feeName + '减免', remark: '申请时收费重 42 KG', applicant: '天朗（付豪）',
    salesRep: '演示销售', financeRep: '演示财务', pieces: 7, weight: 42, volume: 0.55, volumeWeight: 90.02, density: 76.364,
    pickedAt: reviewExample.pickupTime, decisionAt: '',
    application: { shipment: reviewExample, feeName, kind: '减免', weight: 42, unitPrice: -1, createdAt: '2026-12-18 09:30:00' },
  };
  return { smallCargoDiscountUnitPrice: -1, logs: [], applications: [pending], weights: { [reviewExample.id]: 45 }, changes: loadChanges() };
}
function parseWorkflow(raw: string | null): Workflow {
  if (!raw) return initial();
  const state: Workflow = JSON.parse(raw);
  // Earlier local previews saved the approval and generated fee without its flag.
  // Only reconcile linked prototype approvals, never unrelated historical receivables.
  for (const row of state.applications) {
    const app = row.application;
    const fee = app?.fee;
    if (row.status === '审核通过' && app?.feeName === feeName && app.shipment.id === row.waybillNo &&
        fee?.id === 'discount-' + row.id && fee.name === feeName && fee.amount < 0) {
      addCommissionFlag(state, row.waybillNo);
    }
  }
  return state;
}
export function readWorkflow(): Workflow {
  return parseWorkflow(localStorage.getItem(storageKey));
}
const notify = () => window.dispatchEvent(new Event('surcharge-change'));
function subscribe(update: () => void) {
  window.addEventListener('surcharge-change', update);
  window.addEventListener('storage', update);
  return () => {
    window.removeEventListener('surcharge-change', update);
    window.removeEventListener('storage', update);
  };
}
const snapshot = () => { try { return localStorage.getItem(storageKey); } catch { return 'invalid'; } };
export function useWorkflow() {
  const raw = useSyncExternalStore(subscribe, snapshot);
  return useMemo((): Workflow | null => {
    try { return parseWorkflow(raw); } catch { return null; }
  }, [raw]);
}
const readMode = () => { try { return sessionStorage.getItem(modeKey); } catch { return null; } };
function parseMode(raw: string | null): Mode {
  try { return { ...defaultMode, ...JSON.parse(raw || '{}') }; } catch { return defaultMode; }
}
export function useMode() { return parseMode(useSyncExternalStore(subscribe, readMode)); }
export function setMode(mode: Mode) {
  sessionStorage.setItem(modeKey, JSON.stringify(mode));
  notify();
}
export function permission(key: keyof typeof grants) {
  const mode = parseMode(readMode());
  if (!mode[key] || ((key === 'edit' || key === 'log') && !mode.view)) throw new Error(noAccess);
  return mode;
}

// Commit review status, fees, waybill flags and batch changes in one browser-local write.
async function commit(update: (state: Workflow) => void, failure: string) {
  const run = () => {
    const state = readWorkflow();
    update(state);
    try { localStorage.setItem(storageKey, JSON.stringify(state)); }
    catch { throw new Error(failure); }
    notify();
  };
  if (navigator.locks) await navigator.locks.request(storageKey, run);
  else run();
}

export function price(input: string) {
  const value = Number(input);
  return /^-(?:\d+|\d*\.\d{1,2})$/.test(input) && value < 0 &&
    Number.isSafeInteger(Math.round(value * 100)) ? value : null;
}
export function currentPrice(state: Workflow, mode: Mode) {
  return mode.noPrice ? null : price(String(state.smallCargoDiscountUnitPrice));
}
export function updatePrice(input: string) {
  return commit(state => {
    const mode = permission('edit');
    const value = price(input.trim());
    if (value === null) throw new Error(badPrice);
    if (mode.saveFailed) throw new Error('保存失败，请重试');
    if (value === state.smallCargoDiscountUnitPrice) return;
    state.logs.unshift({ before: state.smallCargoDiscountUnitPrice, after: value, operator: '天朗（付豪）', time: localDateTime() });
    state.smallCargoDiscountUnitPrice = value;
  }, '保存失败，请重试');
}

export function billedWeight(w: Shipment, state: Workflow | null) {
  if (state && Object.hasOwn(state.weights, w.id)) return state.weights[w.id];
  return w.id === reviewExample.id ? 45 : Math.max(w.packagesCount * 6, 1);
}
export function waybillFlags(state: Workflow | null, id: string): string[] {
  return state?.waybillFlags?.[id] ?? [];
}
function addCommissionFlag(state: Workflow, id: string) {
  const flags = waybillFlags(state, id);
  if (flags.includes(halfCommission)) return;
  state.waybillFlags ??= {};
  state.waybillFlags[id] = [...flags, halfCommission];
}
export function hasApprovedDiscount(state: Workflow | null, id: string) {
  return state?.applications.some(r => r.waybillNo === id && isDiscount(r) && r.status === '审核通过' && r.application?.fee);
}
export function simulateShipment(id: string, weight: number | null | undefined, existingFlag?: boolean) {
  return commit(state => {
    if (weight === undefined) delete state.weights[id];
    else state.weights[id] = weight;
    if (existingFlag === undefined || hasApprovedDiscount(state, id)) return;
    if (existingFlag) addCommissionFlag(state, id);
    else if (state.waybillFlags?.[id]) state.waybillFlags[id] = waybillFlags(state, id).filter(f => f !== halfCommission);
  }, '模拟运单数据保存失败');
}
export function weightError(weight: number | null, review = false) {
  if (weight == null || !Number.isFinite(weight) || weight <= 0)
    return review ? '当前运单收费重异常，不允许审核通过' : '运单收费重异常，无法申请小货件差价';
  if (weight >= 50)
    return review ? '当前运单收费重≥50KG，不允许审核通过' : '运单收费重≥50KG，不允许申请小货件差价';
  return '';
}
export function amount(weight: number, unitPrice: number) {
  return Math.round(weight * Math.round(unitPrice * 100)) / 100;
}
export function isDiscount(row: SurchargeRequest) { return row.application?.feeName === feeName; }
function ensureEligible(state: Workflow, w: Shipment, mode: Mode) {
  const weight = billedWeight(w, state);
  const invalid = weightError(weight);
  if (invalid) throw new Error(invalid);
  if (state.applications.some(row => row.waybillNo === w.id && isDiscount(row) && row.status !== '已驳回')) throw new Error(duplicate);
  const unitPrice = currentPrice(state, mode);
  if (unitPrice == null) throw new Error(missingPrice);
  return { weight, unitPrice };
}
export type Draft = { type: string; name: string; kind: string; value: string; remark: string };
export function submitApplication(waybill: Waybill, draft: Draft, requestId: string, photoCount: number) {
  return commit(state => {
    const mode = permission('apply');
    const { id, packagesCount, carrier, station, departurePort, country, customerName, groupCode, pickupTime, createTime, zipCode, status, fbaCode, customerType } = waybill;
    const shipment = { id, packagesCount, carrier, station, departurePort, country, customerName, groupCode, pickupTime, createTime, zipCode, status, fbaCode, customerType };
    const special = draft.type === '附加费' && draft.name === feeName;
    if (draft.type === '附加费' && !draft.name) throw new Error('请选择费用名称');
    if (!draft.remark.trim()) throw new Error('请填写备注!');
    const { weight, unitPrice } = special ? ensureEligible(state, shipment, mode)
      : { weight: billedWeight(shipment, state), unitPrice: Number(draft.value) };
    if (!special && (!draft.value.trim() || !Number.isFinite(unitPrice))) throw new Error('请输入有效数值');
    if (mode.submitFailed) throw new Error('申请提交失败，请重试');
    const actual = Math.max(packagesCount * 6, 1);
    const volume = Number((packagesCount * 0.078).toFixed(2));
    const kind = special ? '减免' : draft.kind;
    state.applications.unshift({
      id: requestId, waybillNo: id, status: '待审核', type: draft.type, attachment: photoCount > 0, photoCount,
      customer: customerName || '塘厦测试客户', businessUnit: '深圳天图', station, country, service: carrier,
      content: special ? feeName + '减免' : draft.type === '附加费' ? draft.name + kind + ' ' + draft.value + ' 元' : draft.type + ' ' + draft.value,
      remark: draft.remark.trim(), applicant: '天朗（付豪）', salesRep: '演示销售', financeRep: '演示财务',
      pieces: packagesCount, weight: actual, volume, volumeWeight: Number((packagesCount * 12.86).toFixed(1)),
      density: volume ? Number((actual / volume).toFixed(3)) : 0, pickedAt: pickupTime, decisionAt: '',
      application: { shipment, feeName: draft.type === '附加费' ? draft.name : '', kind, unitPrice, weight, createdAt: localDateTime() },
    });
  }, '申请提交失败，请重试');
}

type ReviewUpdate = { destination: ReviewStatus } | { remark: string; content?: string };
export function reviewApplications(rows: SurchargeRequest[], update: ReviewUpdate) {
  const approving = 'destination' in update && update.destination === '审核通过' && rows.some(isDiscount);
  return commit(state => {
    const mode = permission('review');
    const now = localDateTime();
    for (const selected of rows) {
      const stored = state.applications.find(r => r.id === selected.id);
      const row = stored ?? { ...selected, ...state.changes[selected.id] };
      if ((!stored && selected.application) || row.status !== selected.status || row.decisionAt !== selected.decisionAt ||
        row.remark !== selected.remark || row.content !== selected.content) throw new Error('申请已变更，请刷新页面后重试。');
      if ('destination' in update) {
        const next = update.destination;
        const app = row.application;
        if (app && isDiscount(row)) {
          if (app.fee || row.status === '审核通过') throw new Error('该申请已生成小货件差价费用，不能重复处理');
          if (next === '审核通过') {
            if (row.status !== '待审核') throw new Error('请选择待审核的申请');
            const weight = billedWeight(app.shipment, state);
            const invalid = weightError(weight, true);
            if (invalid) throw new Error(invalid);
            const total = amount(weight, app.unitPrice);
            if (mode.feeFailed || total >= 0 || !Number.isSafeInteger(Math.round(total * 100))) throw new Error(feeFailed);
            app.fee = {
              id: 'discount-' + row.id, name: feeName, unit: 'KG', unitPrice: app.unitPrice, billingWeight: weight,
              amount: total, currency: 'CNY', rate: 1, note: '计费重量 ' + weight + ' KG', internalNote: '',
              addedBy: '系统', chargeTime: now, addedAt: now,
            };
            addCommissionFlag(state, row.waybillNo);
          } else if (next === '待审核') {
            if (row.status !== '已驳回') throw new Error('请选择已驳回的申请');
            // Restoring an existing request keeps its original price. A new application takes the new price.
            if (state.applications.some(r => r.waybillNo === row.waybillNo && isDiscount(r) && r.status !== '已驳回')) throw new Error(duplicate);
          }
        }
        row.status = next;
        row.decisionAt = next === '待审核' ? '' : now;
      } else {
        if (row.status !== '待审核') throw new Error('请选择待审核的申请');
        row.remark = update.remark;
        if (!isDiscount(row) && update.content !== undefined) row.content = update.content;
      }
      if (!stored) {
        const { status, decisionAt, content, remark } = row;
        state.changes[row.id] = { status, decisionAt, content, remark };
      }
    }
  }, approving ? feeFailed : '本地保存失败，请检查浏览器存储后重试。');
}
