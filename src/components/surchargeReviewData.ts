import type { Application } from './surchargeWorkflow';

export const statuses = ['待审核', '审核通过', '已驳回'] as const;
export type ReviewStatus = typeof statuses[number];
export const requestTypes = ['附加费', '收费重', '单价'];
export interface SurchargeRequest {
  id: string;
  status: ReviewStatus;
  waybillNo: string;
  customer: string;
  type: string;
  businessUnit: string;
  service: string;
  station: string;
  content: string;
  remark: string;
  applicant: string;
  salesRep: string;
  financeRep: string;
  country: string;
  pieces: number;
  weight: number;
  volumeWeight: number;
  volume: number;
  density: number;
  pickedAt: string;
  decisionAt: string;
  warning?: boolean;
  attachment?: boolean;
  photoCount?: number;
  application?: Application;
}

type Change = Pick<SurchargeRequest, 'status' | 'decisionAt' | 'content' | 'remark'>;
export type Changes = Record<string, Change>;
const storageKey = 'tiantu-surcharge-review-demo-v1';
const counts = { 待审核: 161, 审核通过: 35547, 已驳回: 888 };

// One waybill can have several applications. Selection and local edits use the application id.
const pending: Partial<SurchargeRequest>[] = [
  { waybillNo: 'USSZ202611060002', type: '附加费', content: '清关费减免', remark: '测试', applicant: '刘晓银', pickedAt: '2026-11-06 11:16:03', service: '美森15日达-UPS派包税' },
  { waybillNo: 'USSZ202608210010', weight: 20, volume: 0.002, pieces: 2, content: '原:0.50,现100.00', warning: true, service: 'FBT经济海卡-休斯顿专线', pickedAt: '2026-08-21 11:22:56' },
  { waybillNo: 'USSZAS2608260050', customer: '郑志强', weight: 10, volume: 0.001, pieces: 1, content: '原:21.00,现100.00', service: 'TK 极速达', pickedAt: '2026-08-27 16:12:19' },
  { waybillNo: 'USSZ202608270006', weight: 30, volume: 0.003, pieces: 3, content: '原:30.00,现100.00', service: '洛杉矶22日达-快递派送', pickedAt: '2026-08-27 16:12:07' },
  { waybillNo: 'USSZ202608250006', weight: 13.2, volume: 0.099, pieces: 1, content: '原:17.00,现16.00', remark: '', service: '美国海外仓中转-OUT', pickedAt: '2026-08-25 14:04:42' },
  { waybillNo: 'USSZAS2608260041', weight: 10, volume: 0.001, pieces: 1, content: '原:10.00,现8.00', remark: '', pickedAt: '2026-08-27 14:19:19' },
  { waybillNo: 'USSZ202607220006', weight: 248, volume: 0.27, pieces: 3, content: '原:248.00,现247.00', remark: '1111', pickedAt: '2026-07-22 14:48:45' },
  { waybillNo: 'USSZAS2607110016', type: '单价', weight: 15, volume: 0.036, pieces: 1, content: '单价 原123.00,实际12.00', remark: '123', station: '中山仓', pickedAt: '2026-07-13 09:38:50' },
  { waybillNo: 'USSZAS2607110016', weight: 15, volume: 0.036, pieces: 1, content: '原:154.00,现105.00', remark: '21313', station: '中山仓', pickedAt: '2026-07-13 09:38:50' },
];
const recent = {
  waybillNo: 'USSZAS2612070007', customer: '郑志强', station: '平湖仓', weight: 10, volume: 0.001, pieces: 1,
  content: '原:42.00,现41.00', remark: '123', pickedAt: '2026-12-17 11:40:56', salesRep: '公司', financeRep: '天蔓',
};
const examples: Record<ReviewStatus, Partial<SurchargeRequest>[]> = {
  待审核: pending,
  审核通过: [
    { ...recent, decisionAt: '2026-12-18 10:20:37' },
    { ...recent, type: '单价', content: '单价 原4.00,减少1.00', decisionAt: '2026-12-18 10:17:54' },
    { waybillNo: 'UKSZ202612170005', country: '英国', service: '英国海卡-NBS-KG', station: '中山仓', type: '单价', content: '单价 原3.00,减少1.00', remark: '11', pieces: 1, weight: 42, volume: 0.1713, pickedAt: '2026-12-17 11:49:05', decisionAt: '2026-12-18 10:15:46' },
    { ...pending[0], content: '报关费减免', decisionAt: '2026-11-09 14:43:14' },
  ],
  已驳回: [
    { ...recent, decisionAt: '2026-12-18 10:19:55' },
    { waybillNo: 'UKSZ202607170003', country: '英国', service: '英国（普货）-五日提', type: '附加费', content: '报关费,按照330.00/票', remark: '俄文', pieces: 2, weight: 54, volume: 0.162, pickedAt: '2026-07-17 14:18:28', decisionAt: '2026-07-22 09:45:22' },
  ],
};

function sample(status: ReviewStatus, index: number): SurchargeRequest {
  const preset = examples[status][index];
  const seq = statuses.indexOf(status) * 100000 + index;
  const uk = !preset && index % 4 === 1;
  const weight = preset ? 500 : 10 + seq % 130;
  const type = preset ? '收费重' : requestTypes[index % 3];
  const picked = Date.UTC(2026, 6, 15, 12) - index * 300000;
  const time = (ms: number) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
  const row = {
    id: 'SC' + seq, status, waybillNo: (uk ? 'UKSZ' : 'USSZ') + '2026' + String(seq).padStart(8, '0'),
    customer: preset ? '塘厦测试客户' : ['塘厦测试客户', '示例客户 B', '郑志强', '火箭国际物流'][index % 4],
    type, businessUnit: !preset && index % 7 === 0 ? '厦门天图' : '深圳天图',
    service: uk ? '英国（普货）-五日提' : '美森15日达-快递派', station: uk ? '中山仓' : '塘厦仓',
    content: type === '附加费' ? '报关费,按照11.00/票' : type === '单价' ? '单价 原4.00,减少1.00' : `原:${weight.toFixed(2)},现${(weight - 1).toFixed(2)}`,
    remark: preset ? 'test' : ['', '核实重量', '客户申请', '测试', ''][index % 5],
    applicant: preset ? '管理员' : ['天翔', '张惜情', '金龙'][index % 3],
    salesRep: index % 3 === 2 ? '公司' : '天香', financeRep: index % 3 === 2 ? '天蔓' : '天纷',
    country: uk ? '英国' : '美国', pieces: preset ? 20 : 1 + seq % 5, weight,
    volume: preset ? 0.54 : (seq % 100 + 10) / 1000,
    pickedAt: time(picked), decisionAt: status === '待审核' ? '' : time(picked + 86400000),
    attachment: status === '已驳回' && index === 10, ...preset,
  };
  return { ...row, density: Number((row.weight / row.volume).toFixed(3)), volumeWeight: Number((row.volume / 0.006).toFixed(2)) };
}

export function createRequests() {
  return statuses.flatMap(status => Array.from({ length: counts[status] }, (_, i) => sample(status, i)));
}

export function loadChanges(): Changes {
  const parsed = JSON.parse(localStorage.getItem(storageKey) || '{}');
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('无法读取本地申请记录');
  return parsed;
}
