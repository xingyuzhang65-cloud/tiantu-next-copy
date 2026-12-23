import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { ChargeType, ReceivableNumbers } from './ReceivableIdentifiers';
import { receivableChargeType } from './receivableSplitFields';
import { demoReviewer, feeTotal, feeValue, localDateTime, type FeeSection, type ReceivableFee, type ReceivableRow } from './receivableDetailsData';

interface DialogProps {
  title: string;
  drawer?: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function ReceivableDialog({ title, drawer, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog?.open) dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog ref={ref} className={`rv-dialog${drawer ? ' rv-drawer' : ''}`} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); event.stopPropagation(); onClose(); }} onClick={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <div className="rv-dialog-shell">
        <header className="rv-dialog-header">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="rv-icon" aria-label="关闭" onClick={onClose}><X size={17} /></button>
        </header>
        <div className="rv-dialog-body">{children}</div>
      </div>
    </dialog>
  );
}

const feeHeaders = ['费用名称', '计量单位', '单价(原币)', '币种', '原币应收金额', '汇率', '人民币应收金额', '费用备注', '费用内部备注', '添加人', '计费时间', '添加时间', '操作'];

type ConfirmationAction = { mode: 'auditAll' } | { mode: 'delete' | 'audit'; section: FeeSection; fee: ReceivableFee };
type DrawerAction = ConfirmationAction | { mode: 'route' } | { mode: 'edit'; section: FeeSection; fee?: ReceivableFee };

interface DrawerProps {
  row: ReceivableRow;
  onClose: () => void;
  onChange: (row: ReceivableRow, message: string) => boolean;
  onRefresh: () => void;
}

function FeeTable({ fees, section, onAction }: { fees: ReceivableFee[]; section: FeeSection; onAction: (action: DrawerAction) => void }) {
  return (
    <div className="rv-fee-table">
      <table>
        <thead><tr>{feeHeaders.map((name) => <th key={name} scope="col">{name}</th>)}</tr></thead>
        <tbody>{fees.length ? fees.map((fee) => (
          <tr key={fee.id}>
            {[fee.name, fee.unit, fee.unitPrice, fee.currency, fee.amount.toFixed(2), fee.rate, feeValue(fee).toFixed(2), fee.note, fee.internalNote, fee.addedBy, fee.chargeTime, fee.addedAt].map((value, index) => <td key={feeHeaders[index]}>{value || value === 0 ? value : '—'}</td>)}
            <td>{fee.reviewedAt ? <span className="rv-status is-reviewed">已审核</span> : <div className="rv-fee-actions">
              {fee.billingWeight == null && <button type="button" className="rv-link" onClick={() => onAction({ mode: 'edit', section, fee })}>编辑</button>}
              <button type="button" className="rv-link" onClick={() => onAction({ mode: 'audit', section, fee })}>审核</button>
              {fee.billingWeight == null && <button type="button" className="rv-link is-danger" onClick={() => onAction({ mode: 'delete', section, fee })}>删除</button>}
            </div>}</td>
          </tr>
        )) : <tr><td colSpan={feeHeaders.length} className="rv-empty">暂无数据</td></tr>}</tbody>
      </table>
    </div>
  );
}

function FeeEditor({ fee, onSave, onClose }: { fee?: ReceivableFee; onSave: (fee: ReceivableFee) => boolean; onClose: () => void }) {
  const [currency, setCurrency] = useState(fee?.currency ?? 'CNY');
  const [exchangeRate, setExchangeRate] = useState(fee && fee.currency !== 'CNY' ? String(fee.rate) : '');
  const [error, setError] = useState('');

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name') ?? '').trim();
    const unitPrice = Number(form.get('unitPrice'));
    const amount = Number(form.get('amount'));
    const rate = currency === 'CNY' ? 1 : Number(exchangeRate);
    if (!name || !Number.isFinite(unitPrice) || !Number.isFinite(amount) || !Number.isFinite(rate) || rate <= 0) {
      setError('请输入费用名称、有效的单价、金额和汇率。');
      return;
    }
    const now = localDateTime();
    const saved = onSave({
      id: fee?.id ?? crypto.randomUUID(), name, unit: String(form.get('unit')),
      unitPrice, currency, amount, rate, note: String(form.get('note')).trim(),
      internalNote: String(form.get('internalNote')).trim(), addedBy: fee?.addedBy ?? demoReviewer,
      chargeTime: fee?.chargeTime ?? now, addedAt: fee?.addedAt ?? now,
    });
    if (!saved) setError('浏览器存储不可用，费用未保存。');
  }

  return (
    <form onSubmit={submit}>
      <div className="rv-editor-grid">
        <label>费用名称<input name="name" required maxLength={40} defaultValue={fee?.name} /></label>
        <label>计量单位<select name="unit" defaultValue={fee?.unit ?? '票'}>{['票', 'KG', '件', '箱', 'CBM'].map((unit) => <option key={unit}>{unit}</option>)}</select></label>
        <label>单价(原币)<input name="unitPrice" type="number" required step="0.01" min="0" max="99999999" defaultValue={fee?.unitPrice} /></label>
        <label>币种<select name="currency" value={currency} onChange={(event) => setCurrency(event.target.value)}>{['CNY', 'USD', 'CAD', 'GBP', 'EUR'].map((item) => <option key={item}>{item}</option>)}</select></label>
        <label>原币应收金额<input name="amount" type="number" required step="0.01" min="0" max="99999999" defaultValue={fee?.amount} /></label>
        <label>汇率<input name="rate" type="number" required readOnly={currency === 'CNY'} step="0.000001" min="0.000001" max="9999" value={currency === 'CNY' ? '1' : exchangeRate} onChange={(event) => setExchangeRate(event.target.value)} /></label>
        <label className="rv-wide-field">费用备注<textarea name="note" rows={2} maxLength={200} defaultValue={fee?.note} /></label>
        <label className="rv-wide-field">费用内部备注<textarea name="internalNote" rows={2} maxLength={200} defaultValue={fee?.internalNote} /></label>
      </div>
      {error && <p role="alert" className="rv-error">{error}</p>}
      <div className="rv-dialog-actions"><button type="button" className="rv-button" onClick={onClose}>取消</button><button className="rv-button rv-primary">保存</button></div>
    </form>
  );
}

export default function ReceivableDetailsDrawer({ row, onClose, onChange, onRefresh }: DrawerProps) {
  const [action, setAction] = useState<DrawerAction | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const canAudit = [...row.fees, ...row.additions].some(fee => !fee.reviewedAt);
  const receivable = feeTotal(row.fees);
  const additions = feeTotal(row.additions);
  const summary: [string, ReactNode][] = [
    ['运单号', <ReceivableNumbers row={row} />], ['费用类型', <ChargeType value={receivableChargeType(row)} />],
    ['账期', row.settlement], ['财务代表', row.financeRep], ['服务', row.service], ['目的地', row.country], ['总费用', (receivable + additions).toFixed(2)], ['运单状态', row.status],
    ['收费重', row.billedWeight], ['实重', row.actualWeight], ['材积重', row.volumeWeight], ['计泡系数', '6000'],
    ['体积', `${row.volume} m³`], ['箱数', row.pieces], ['提单号', row.billOfLadingNo], ['拣货货站', row.station],
    ['是否申报', '是'], ['应收费用', receivable.toFixed(2)], ['附加费申请', row.extraRequest], ['密度比', row.density],
    ['仓库代码', row.warehouse], ['城市', row.city], ['邮编', row.zip], ['报关方式', row.customs],
    ['交税方式', row.tax], ['申报价值', row.declaredValue], ['物品属性', row.goods], ['品名数量', row.itemCount],
    ['VAT号', row.vatNo], ['路由', <button type="button" className="rv-link" onClick={() => setAction({ mode: 'route' })}>查看</button>],
  ];
  const closeAction = () => { setAction(null); setError(''); };

  function save(next: ReceivableRow, text: string) {
    if (!onChange(next, text)) return false;
    setMessage(text);
    closeAction();
    return true;
  }

  function confirm(current: ConfirmationAction) {
    const reviewedAt = localDateTime();
    let saved: boolean;
    if (current.mode === 'auditAll') {
      const auditFees = (fees: ReceivableFee[]) => fees.map(fee => fee.reviewedAt ? fee : { ...fee, reviewedAt });
      saved = save({ ...row, fees: auditFees(row.fees), additions: auditFees(row.additions) }, '费用审核完成');
    } else {
      const { fee, section, mode } = current;
      const fees = mode === 'delete'
        ? row[section].filter(item => item.id !== fee.id)
        : row[section].map(item => item.id === fee.id ? { ...item, reviewedAt } : item);
      saved = save({ ...row, [section]: fees }, mode === 'delete' ? '费用已删除' : '费用已审核');
    }
    if (!saved) setError('浏览器存储不可用，本次操作未保存。');
  }

  return (
    <ReceivableDialog drawer title={`${row.waybillNo} / ${row.groupNo} / ${row.customer} / ${row.service}`} onClose={onClose}>
      <dl className="rv-summary">{summary.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || value === 0 ? value : '—'}</dd></div>)}</dl>
      <section className="rv-fee-section">
        <div className="rv-section-heading"><h3>应收明细</h3><strong>应收合计(CNY) {receivable.toFixed(2)}</strong></div>
        <FeeTable fees={row.fees} section="fees" onAction={setAction} />
        <div className="rv-dialog-actions">
          <span className="rv-feedback" role="status">{message}</span>
          <button type="button" className="rv-button" onClick={() => setMessage('重算附加费需接入计费规则，当前费用未变更。')}>重算附加费</button>
          <button type="button" className="rv-button" onClick={() => setMessage('重算费用需接入计费规则，当前费用未变更。')}>重算费用</button>
          <button type="button" className="rv-button" onClick={() => { onRefresh(); setMessage('已读取本地演示费用。'); }}>更新费用</button>
          <button type="button" className="rv-button" onClick={() => setAction({ mode: 'edit', section: 'fees' })}>添加费用</button>
          <button type="button" className="rv-button rv-primary" disabled={!canAudit} onClick={() => setAction({ mode: 'auditAll' })}>费用审核</button>
        </div>
      </section>
      <section className="rv-fee-section">
        <div className="rv-section-heading"><h3>应收追加明细</h3><strong>应收追加合计(CNY) {additions.toFixed(2)}</strong></div>
        <FeeTable fees={row.additions} section="additions" onAction={setAction} />
        <div className="rv-dialog-actions"><button type="button" className="rv-button" onClick={() => setAction({ mode: 'edit', section: 'additions' })}>添加费用</button></div>
      </section>
      <section className="rv-fee-section">
        <div className="rv-section-heading"><h3>费用问题件</h3><strong>费用合计(CNY) {feeTotal(row.issues).toFixed(2)}</strong></div>
        <div className="rv-fee-table"><table>
          <thead><tr>{['运单', '费用名称', '单价', '币种', '汇率', '人民币应收金额'].map(name => <th key={name} scope="col">{name}</th>)}</tr></thead>
          <tbody>{row.issues.length ? row.issues.map(fee => <tr key={fee.id}><td>{row.waybillNo}</td><td>{fee.name}</td><td>{fee.unitPrice}</td><td>{fee.currency}</td><td>{fee.rate}</td><td>{feeValue(fee).toFixed(2)}</td></tr>) : <tr><td colSpan={6} className="rv-empty">暂无数据</td></tr>}</tbody>
        </table></div>
      </section>
      {action?.mode === 'route' && <ReceivableDialog title="运单路由" onClose={closeAction}>
        <dl className="rv-route"><dt>下单</dt><dd>{row.orderedAt}</dd><dt>拣货</dt><dd>{row.pickedAt} · {row.station}</dd><dt>当前状态</dt><dd>{row.status}</dd></dl>
      </ReceivableDialog>}
      {action?.mode === 'edit' && <ReceivableDialog title={action.fee ? '编辑费用' : action.section === 'fees' ? '添加应收费用' : '添加应收追加费用'} onClose={closeAction}>
        <FeeEditor fee={action.fee} onClose={closeAction} onSave={(fee) => {
          const { section } = action;
          const fees = action.fee ? row[section].map(item => item.id === fee.id ? fee : item) : [...row[section], fee];
          return save({ ...row, [section]: fees }, '费用已保存');
        }} />
      </ReceivableDialog>}
      {action && action.mode !== 'edit' && action.mode !== 'route' && <ReceivableDialog title={action.mode === 'delete' ? '删除费用' : '费用审核'} onClose={closeAction}>
        <p>{action.mode === 'auditAll' ? '确认审核该运单下所有未审核的应收费用和追加费用？' : action.mode === 'delete' ? `确认删除「${action.fee.name}」？` : `确认审核「${action.fee.name}」？`}</p>
        {error && <p role="alert" className="rv-error">{error}</p>}
        <div className="rv-dialog-actions"><button type="button" className="rv-button" onClick={closeAction}>取消</button><button type="button" className="rv-button rv-primary" onClick={() => confirm(action)}>确认</button></div>
      </ReceivableDialog>}
    </ReceivableDialog>
  );
}
