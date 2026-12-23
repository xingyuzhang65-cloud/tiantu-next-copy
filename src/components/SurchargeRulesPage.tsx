import { useState, type FormEvent } from 'react';
import type { Waybill } from '../types';
import { ReceivableDialog } from './ReceivableDetailsDrawer';
import { billedWeight, defaultMode, exampleWaybill, faults, feeName, grants, noAccess, permission,
  halfCommission, hasApprovedDiscount, setMode, simulateShipment, updatePrice, useMode, useWorkflow, waybillFlags, type Mode } from './surchargeWorkflow';
import './SurchargeForms.css';

const fixedFields: [string, string][] = [
  ['规则名称', '小货件差价规则'], ['费用名称', feeName], ['适用条件', '0＜收费重＜50KG'], ['计费方式', '按收费重计费'],
];
type Notify = (text: string, type: 'success' | 'warning') => void;

export default function SurchargeRulesPage({ addToast }: { addToast: Notify }) {
  const mode = useMode();
  if (!mode.view) return <main className="rv-page"><div className="rv-card sc-empty" role="alert">{noAccess}</div></main>;
  return <Rules addToast={addToast} />;
}

function Rules({ addToast }: { addToast: Notify }) {
  const state = useWorkflow();
  const mode = useMode();
  const [panel, setPanel] = useState<'编辑' | '日志' | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!state) return <main className="rv-page"><p role="alert">配置读取失败，请刷新重试</p></main>;
  const latest = state.logs[0];
  const configured = mode.noPrice ? '未配置' : state.smallCargoDiscountUnitPrice.toFixed(2);
  function open(next: '编辑' | '日志') {
    try {
      permission(next === '编辑' ? 'edit' : 'log');
      setError('');
      setPanel(next);
    } catch { addToast(noAccess, 'warning'); }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await updatePrice(String(new FormData(event.currentTarget).get('smallCargoDiscountUnitPrice') ?? ''));
      setPanel(null);
      addToast('保存成功', 'success');
    } catch (e) { setError(e instanceof Error ? e.message : '保存失败，请重试'); }
    finally { setBusy(false); }
  }
  return <main className="rv-page" aria-label="附加费规则配置">
    <section className="rv-card sc-rules">
      <h2>附加费规则配置</h2>
      <div className="sc-table"><table>
        <thead><tr>{[...fixedFields.map(([name]) => name), '费用单价', '计费单位', '更新人', '更新时间', '操作'].map(v => <th key={v}>{v}</th>)}</tr></thead>
        <tbody><tr>
          {fixedFields.map(([name, value]) => <td key={name}>{value}</td>)}
          <td><strong>{configured}</strong></td><td>元/KG</td><td>{latest?.operator || '—'}</td><td>{latest?.time || '—'}</td>
          <td>{mode.edit && <button className="rv-link" onClick={() => open('编辑')}>编辑</button>}
            {mode.log && <button className="rv-link" onClick={() => open('日志')}>日志</button>}
            {!mode.edit && !mode.log && '—'}</td>
        </tr></tbody>
      </table></div>
    </section>
    {panel === '编辑' && mode.edit && <div className="sc-overlay sc-apply sc-rule-edit">
      <ReceivableDialog title="编辑附加费规则" onClose={() => { if (!busy) setPanel(null); }}>
        <form noValidate onSubmit={save} onChange={() => setError('')}>
          <fieldset className="sc-scroll" disabled={busy}>
            {fixedFields.map(([name, value]) => <div className="sc-row" key={name}><span>{name}:</span><span>{value}</span></div>)}
            <label className="sc-row"><span>费用单价:</span>
              <span className="sc-control sc-rule-price">
                <input required inputMode="decimal" autoFocus aria-required aria-invalid={!!error} aria-describedby="sc-price-hint"
                  name="smallCargoDiscountUnitPrice" defaultValue={state.smallCargoDiscountUnitPrice.toFixed(2)}
                  onChange={() => setError('')} />
                <span className="sc-price-unit">元/KG</span>
              </span>
            </label>
            <p className="sc-rule-hint" id="sc-price-hint">仅限负数，最多保留 2 位小数。保存后立即生效，仅影响新提交的申请。</p>
          </fieldset>
          <div className="rv-dialog-actions">
            {error && <p role="alert">{error}</p>}
            <button type="button" className="rv-button" disabled={busy} onClick={() => setPanel(null)}>取消</button>
            <button type="submit" className="rv-button rv-primary" disabled={busy}>{busy ? '保存中…' : '保存'}</button>
          </div>
        </form>
      </ReceivableDialog>
    </div>}
    {panel === '日志' && mode.log && <div className="sc-overlay sc-apply">
      <ReceivableDialog title="附加费规则修改日志" onClose={() => setPanel(null)}>
        <div className="sc-scroll sc-log-scroll">
          <div className="sc-table sc-logs"><table>
            <thead><tr>{['规则名称','修改字段','修改前值','修改后值','操作人','操作时间'].map(v => <th key={v}>{v}</th>)}</tr></thead>
            <tbody>{state.logs.map((log, i) => <tr key={i}><td>小货件差价规则</td><td>费用单价</td>
              <td>{log.before.toFixed(2)}</td><td>{log.after.toFixed(2)}</td><td>{log.operator}</td><td>{log.time}</td></tr>)}
              {!state.logs.length && <tr><td colSpan={6}>暂无修改记录</td></tr>}</tbody>
          </table></div>
        </div>
        <div className="rv-dialog-actions">
          <button type="button" className="rv-button rv-primary" onClick={() => setPanel(null)}>关闭</button>
        </div>
      </ReceivableDialog>
    </div>}
  </main>;
}

// Isolated prototype controls. They are not part of the configuration or application form.
export function SurchargeDemo({ waybills, addToast }: { waybills: Waybill[]; addToast: Notify }) {
  const [open, setOpen] = useState(false);
  return <>
    <button className="text-blue-700 hover:underline" onClick={() => setOpen(true)}>差价演示设置</button>
    {open && <div className="sc-overlay"><Scenario waybills={waybills} onClose={() => setOpen(false)} addToast={addToast} /></div>}
  </>;
}

function Scenario({ waybills, onClose, addToast }: { waybills: Waybill[]; onClose: () => void; addToast: Notify }) {
  const state = useWorkflow();
  const current = useMode();
  const [draft, setDraft] = useState(current);
  const [shipment, setShipment] = useState(waybills.find(w => w.id === exampleWaybill.id) ?? waybills[0]);
  const [weight, setWeight] = useState(String(shipment ? billedWeight(shipment, state) ?? '' : ''));
  const [flagOverride, setFlagOverride] = useState<boolean>();
  const locked = shipment && hasApprovedDiscount(state, shipment.id);
  const [error, setError] = useState('');
  async function save(reset = false) {
    try {
      if (shipment) await simulateShipment(shipment.id, reset ? undefined : weight.trim() === '' ? null : Number(weight), reset ? undefined : flagOverride);
      setMode(reset ? defaultMode : draft);
      onClose();
      addToast('演示设置已更新', 'success');
    } catch { setError('演示设置保存失败，请重试'); }
  }
  const choices = (items: typeof grants | typeof faults) => <div className="sc-checks">
    {(Object.keys(items) as (keyof Mode)[]).map(key => <label key={key}>
      <input type="checkbox" checked={draft[key]} onChange={e => setDraft({ ...draft, [key]: e.target.checked })} />{items[key]}
    </label>)}
  </div>;
  return <ReceivableDialog title="小货件差价 · 本地演示设置" onClose={onClose}>
    <form onSubmit={e => { e.preventDefault(); save(); }}>
      {shipment && <div className="rv-editor-grid sc-fields">
        <label>运单号<select value={shipment.id} onChange={e => {
          const next = waybills.find(w => w.id === e.target.value)!;
          setShipment(next); setWeight(String(billedWeight(next, state) ?? '')); setFlagOverride(undefined);
        }}>{waybills.map(w => <option key={w.id}>{w.id}</option>)}</select></label>
        <label>模拟最新收费重（KG）<input type="number" step="any" placeholder="留空模拟收费重缺失" value={weight} onChange={e => setWeight(e.target.value)} /></label>
      </div>}
      {shipment && <label className="mt-3 flex items-center gap-2">
        <input type="checkbox" disabled={locked} checked={flagOverride ?? waybillFlags(state, shipment.id).includes(halfCommission)}
          onChange={e => setFlagOverride(e.target.checked)} />
        {locked ? '已完成审核，标识不可在演示设置中修改' : '模拟运单原有「提成减半」标识'}
      </label>}
      <h3 className="sc-caption">当前标签页权限</h3>{choices(grants)}
      <h3 className="sc-caption">模拟异常</h3>{choices(faults)}
      <p className="sc-hint">恢复默认仅重置所选运单的演示重量、当前权限及异常开关，保留运单标识、单价、申请和已生成费用。</p>
      {error && <p role="alert" className="rv-error">{error}</p>}
      <div className="rv-dialog-actions"><button className="rv-button" type="button" onClick={() => save(true)}>恢复默认</button>
        <button className="rv-button" type="button" onClick={onClose}>取消</button><button className="rv-button rv-primary">应用</button></div>
    </form>
  </ReceivableDialog>;
}
