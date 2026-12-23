import { useMemo, useState, type FormEvent } from 'react';
import { TriangleAlert } from 'lucide-react';
import { ReceivableDialog } from './ReceivableDetailsDrawer';
import { SurchargeDialogForm, SurchargeSummary } from './SurchargeDialogForm';
import { RequestPhotos } from './SurchargeImages';
import { FinanceFilters, FinanceList, downloadFinanceWorkbook, matchesFinanceFilters,
  type FilterValues, type FinanceColumn, type FinanceField } from './ReceivableList';
import { createRequests, requestTypes, statuses, type ReviewStatus, type SurchargeRequest } from './surchargeReviewData';
import { amount, billedWeight, feeName, isDiscount, reviewApplications, useMode, useWorkflow, weightError } from './surchargeWorkflow';
import './SurchargeReviewPage.css';

const fields: FinanceField[] = [
  { key: 'waybillNo', label: '运单号', placeholder: '支持批量搜索' },
  { key: 'customer', label: '客户名称' },
  { key: 'businessUnit', label: '经营单位' },
  { key: 'type', label: '类型', options: requestTypes, emptyOption: '全部' },
  { key: 'service', label: '服务' },
  { key: 'station', label: '拣货货站' },
  { key: 'applicant', label: '申请人' },
  { key: 'salesRep', label: '销售代表' },
  { key: 'financeRep', label: '财务代表' },
  { key: 'country', label: '国家' },
  { key: 'pickedAt', label: '拣货时间', date: true },
];
type Column = [keyof SurchargeRequest, string, number, ('left' | 'right')?];
const baseColumns: Column[] = [
  ['waybillNo', '运单号', 160, 'left'], ['customer', '客户名称', 120], ['type', '类型', 90],
  ['businessUnit', '经营单位', 120], ['service', '服务', 150], ['station', '拣货货站', 150],
  ['content', '申请内容', 160], ['remark', '申请备注', 160], ['attachment', '图片', 140],
  ['applicant', '申请人', 90], ['salesRep', '销售代表', 90], ['financeRep', '财务代表', 90],
  ['country', '国家', 90], ['pieces', '件数', 70], ['weight', '实重', 70],
  ['volumeWeight', '材积重', 70], ['volume', '体积', 70], ['density', '密度比', 78],
  ['pickedAt', '拣货时间', 150, 'right'],
];
const transitions = { 审核: '审核通过', 驳回: '已驳回', 撤回待审核: '待审核' } as const;
type Batch = keyof typeof transitions | '申请备注';
type Panel = { action: Batch | '编辑' | '运单详情' | '图片预览'; rows: SurchargeRequest[] };

function cellText(row: SurchargeRequest, key: keyof SurchargeRequest) {
  return key === 'attachment' ? (row.attachment ? (row.photoCount || 1) + ' 张' : '') : String(row[key] ?? '');
}

function WeightSlip({ row }: { row: SurchargeRequest }) {
  return <svg viewBox="0 0 400 200" role="img" aria-label="称重记录示例">
    <rect width="400" height="200" fill="#354853" />
    <rect x="14" y="14" width="372" height="172" rx="4" fill="#eef2f1" />
    <rect x="26" y="26" width="348" height="96" fill="#193747" />
    <text x="200" y="96" textAnchor="middle" fontFamily="monospace" fontSize="64" fill="#c0fae4">{row.weight.toFixed(2)} kg</text>
    <text x="200" y="163" textAnchor="middle" fontSize="24" fill="#263d4a">{row.waybillNo}</text>
  </svg>;
}

function Calculation({ rows }: { rows: SurchargeRequest[] }) {
  const state = useWorkflow();
  const items = rows.filter(isDiscount);
  if (!items.length) return null;
  return <div className="sc-table sc-review">
    <table><thead><tr><th>运单号</th><th>申请收费重<br />(KG)</th><th>计费重量<br />(KG)</th><th>申请单价<br />(元/KG)</th><th>小货件差价<br />(元)</th></tr></thead>
      <tbody>{items.map(row => {
        const app = row.application!;
        const weight = app.fee?.billingWeight ?? (row.status === '已驳回' ? null : billedWeight(app.shipment, state));
        return <tr key={row.id}><td>{row.waybillNo}</td><td>{app.weight}</td><td>{weight ?? '—'}</td>
          <td>{app.unitPrice.toFixed(2)}</td><td>{app.fee?.amount.toFixed(2) ?? (weightError(weight) ? '—' : amount(weight, app.unitPrice).toFixed(2))}</td></tr>;
      })}</tbody>
    </table>
    {items.some(r => r.status === '待审核') && <p className="sc-hint">金额按当前收费重预估，审核通过时以最新收费重和申请时的单价计费。</p>}
  </div>;
}

export default function SurchargeReviewPage({ addToast, openDetails }: {
  openDetails: (id: string) => void;
  addToast: (text: string, type: 'success' | 'info' | 'warning') => void;
}) {
  const [samples] = useState(createRequests);
  const state = useWorkflow();
  const changes = state?.changes;
  const mode = useMode();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<ReviewStatus>('待审核');
  const [selected, setSelected] = useState<string[]>([]);
  const [filters, setFilters] = useState<FilterValues>({});
  const [panel, setPanel] = useState<Panel | null>(null);
  const [error, setError] = useState('');
  const pending = status === '待审核';
  const rows = useMemo(() => {
    const list: SurchargeRequest[] = [];
    const changed: SurchargeRequest[] = [];
    if (!changes) return [];
    const activeFields = fields.filter(field => filters[field.key]);
    for (const row of state.applications) {
      if (row.status !== status) continue;
      if (activeFields.length && !matchesFinanceFilters(activeFields, filters, key => String(row[key as keyof SurchargeRequest]))) continue;
      changed.push(row);
    }
    for (const sample of samples) {
      const change = changes[sample.id];
      if ((change?.status ?? sample.status) !== status) continue;
      const row = change ? { ...sample, ...change } : sample;
      if (activeFields.length && !matchesFinanceFilters(activeFields, filters, key => String(row[key as keyof SurchargeRequest]))) continue;
      if (change && (change.status !== sample.status || change.decisionAt !== sample.decisionAt)) changed.push(row);
      else list.push(row);
    }
    return [...changed.sort((a, b) => b.decisionAt.localeCompare(a.decisionAt)), ...list];
  }, [samples, state, status, filters]);

  const schema = [...baseColumns];
  if (!pending) schema.push(['decisionAt', status === '审核通过' ? '审核时间' : '驳回时间', 150, 'right']);
  const columns: FinanceColumn<SurchargeRequest>[] = schema.map(([key, label, width, fixed]) => ({
    label, width, fixed,
    read(row) {
      switch (key) {
        case 'waybillNo': return <span className="sr-waybill">
          <button className="rv-link" onClick={() => setPanel({ action: '运单详情', rows: [row] })}>{row.waybillNo}</button>
          {row.warning && <span title="运单有预警"><TriangleAlert size={16} aria-label="运单有预警" /></span>}
        </span>;
        case 'content': {
          const app = row.application;
          if (!app || !isDiscount(row)) return row.content;
          const weight = app.fee?.billingWeight ?? app.weight;
          return <button type="button" className="rv-link" onClick={() => setPanel({ action: '运单详情', rows: [row] })}>
            {row.content}<span className="sc-rate">{weight} KG × {app.unitPrice.toFixed(2)} 元/KG</span>
          </button>;
        }
        case 'type': return <span className="sr-type">{row.type}</span>;
        case 'attachment': return row.attachment ? <button className="sr-photo" aria-label={`预览 ${row.photoCount || 1} 张图片`} onClick={() => setPanel({ action: '图片预览', rows: [row] })}>
          {row.photoCount ? <RequestPhotos id={row.id} thumbnail /> : <WeightSlip row={row} />}<span>{row.photoCount || 1}</span>
        </button> : <></>;
        default: return cellText(row, key) || <></>;
      }
    },
  }));
  columns.push({ label: '操作', width: 100, fixed: 'right', read: row => pending && mode.review
    ? <button className="rv-link" onClick={() => setPanel({ action: '编辑', rows: [row] })}>编辑</button>
    : row.application?.fee && row.status === '审核通过'
      ? <button className="rv-link" onClick={() => openDetails(row.waybillNo)}>查看应收</button> : <></> });

  function targets() {
    const ids = new Set(selected);
    return rows.filter(row => ids.has(row.id));
  }
  function request(action: Batch) {
    const checked = targets();
    if (!checked.length) return addToast('请先选择申请记录', 'warning');
    setPanel({ action, rows: checked });
  }
  function exportRows() {
    const records = selected.length ? targets() : rows;
    downloadFinanceWorkbook('附加费审核-' + status, schema.map(([, label]) => label),
      records.map(row => schema.map(([key]) => {
        const app = row.application;
        if (key !== 'content' || !isDiscount(row) || !app) return cellText(row, key);
        return row.content + ' · ' + (app.fee?.billingWeight ?? app.weight) + ' KG × ' + app.unitPrice.toFixed(2) + ' 元/KG' +
          (app.fee ? ' = ' + app.fee.amount.toFixed(2) + ' 元' : '');
      })));
  }
  function close() {
    setPanel(null);
    setError('');
  }
  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!panel || panel.action === '图片预览' || panel.action === '运单详情') return;
    const { action, rows: requests } = panel;
    const form = new FormData(event.currentTarget);
    const remark = String(form.get('remark') ?? '').trim();
    const content = String(form.get('content') ?? '').trim();
    if (busy) return;
    if (action === '编辑' && !isDiscount(requests[0]) && !content) return setError('请输入申请内容');
    if (action === '申请备注' && requests.length > 1 && !remark) return setError('请输入申请备注');
    const destination = action === '编辑' || action === '申请备注' ? null : transitions[action];
    try {
      setBusy(true);
      await reviewApplications(requests, destination ? { destination } : action === '编辑' ? { content, remark } : { remark });
      setSelected([]);
      close();
      addToast(destination ? `${requests.length} 条申请已移至「${destination}」` : '已保存申请信息', 'success');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : '本地保存失败，请检查浏览器存储后重试。');
    } finally {
      setBusy(false);
    }
  }
  const first = panel?.rows[0];
  return <main className="rv-page rf-page sr-page" aria-label="附加费审核">
    <FinanceFilters label="附加费审核查询" fields={fields} collapsedCount={3} defaultExpanded={false}
      onApply={next => { setFilters({ ...next }); setSelected([]); }} />
    {!changes && <p className="rv-error" role="alert">无法读取本地申请记录，请检查浏览器存储并刷新页面。</p>}
    <FinanceList label="附加费审核列表" rows={rows} columns={columns} selected={selected} onSelect={setSelected} defaultPageSize={100}
      tabs={<div className="rv-tabs" role="tablist" aria-label="审核状态">
        {statuses.map(item => <button type="button" role="tab" aria-selected={status === item} key={item}
          onClick={() => { setStatus(item); setSelected([]); }}>{item}</button>)}
      </div>}
      actions={<>
        {mode.review && <>
        {pending && <button className="rv-button" onClick={() => request('审核')}>审核</button>}
        {status === '已驳回'
          ? <button className="rv-button sr-danger" onClick={() => request('撤回待审核')}>撤回待审核</button>
          : <button className="rv-button sr-danger" onClick={() => request('驳回')}>驳回</button>}
        {pending && <button className="rv-button" onClick={() => request('申请备注')}>申请备注</button>}
        </>}
        <button className="rv-button" disabled={!rows.length} onClick={exportRows}>导出</button>
      </>} />
    {panel && first && <ReceivableDialog title={panel.action} onClose={close}>
      {panel.action === '图片预览' ? (first.photoCount ? <RequestPhotos id={first.id} /> : <WeightSlip row={first} />) : panel.action === '运单详情' ?
        <><SurchargeSummary fields={schema.map(([key, label]) => [label, cellText(first, key)])} />
          <Calculation rows={panel.rows} /></> :
        <SurchargeDialogForm onSubmit={confirm} onCancel={close} busy={busy} error={error}
          submitText={panel.action === '编辑' || panel.action === '申请备注' ? '保存' : '确定'}>
          {panel.action === '编辑' || panel.action === '申请备注' ? <div className="rv-editor-grid">
            <p className="rv-wide-field">{panel.rows.length === 1 ? first.waybillNo + ' · ' + first.type : `将覆盖已选 ${panel.rows.length} 条申请的备注`}</p>
            {panel.action === '编辑' && <label className="rv-wide-field">申请内容<textarea name="content" readOnly={isDiscount(first)} required rows={3} defaultValue={first.content} /></label>}
            <label className="rv-wide-field">申请备注<textarea name="remark" rows={4} required={panel.rows.length > 1} defaultValue={panel.rows.length === 1 ? first.remark : ''} /></label>
          </div> : <p>确认将选中的 {panel.rows.length} 条申请从「{status}」移至「{transitions[panel.action]}」？</p>}
          {(panel.action === '审核' || panel.action === '编辑') && <Calculation rows={panel.rows} />}
        </SurchargeDialogForm>}
    </ReceivableDialog>}
  </main>;
}
