import { useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { getSplitDemoCustomer } from './CustomerManagementPage';
import { ReceivableDialog } from './ReceivableDetailsDrawer';
import { ChargeType, ReceivableNumbers } from './ReceivableIdentifiers';
import { loadSplitPushRows, pushSplitReceivable, type ReceivableRow } from './receivableDetailsData';
import { receivableChargeType, splitDemoInstructions, splitDemoWaybill } from './receivableSplitFields';
import './ReceivableDetailsPage.css';

export default function ReceivableSplitDemo({ openReceivables }: { openReceivables: () => void }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<ReceivableRow[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const customer = open ? getSplitDemoCustomer() : null;

  function show() {
    try {
      setRows(loadSplitPushRows());
      setMessage('');
      setError(false);
    } catch {
      setError(true);
      setMessage('无法读取本地演示记录。');
    }
    setOpen(true);
  }

  async function push(instructionNo: string) {
    setBusy(true);
    try {
      const result = await pushSplitReceivable(instructionNo, getSplitDemoCustomer());
      setRows(result.rows);
      setError(!result.created);
      setMessage(result.created
        ? `${instructionNo || splitDemoWaybill} 已生成${instructionNo ? '尾程' : '头程'}应收记录，可在应收明细查看。`
        : `${instructionNo || splitDemoWaybill} 已生成应收记录，本次推送已拒绝。`);
    } catch {
      setError(true);
      setMessage('演示记录保存失败，请重试。');
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="mb-3 flex justify-end">
      <button type="button" className="inline-flex items-center gap-2 rounded border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-50" onClick={show}><ArrowLeftRight size={14} />应收拆分演示</button>
    </div>
    {open && customer && <div className="[--rv-blue:#0752aa] [--rv-ink:#314054] [--rv-line:#e1e7ee]">
      <ReceivableDialog drawer title="海外中转单 · 应收拆分演示" onClose={() => setOpen(false)}>
        <dl className="rv-summary">
          <div><dt>头程运单号</dt><dd>{splitDemoWaybill}</dd></div>
          <div><dt>客户</dt><dd>{customer.customer} · {customer.code}</dd></div>
          <div><dt>头程财务配置</dt><dd>{customer.headSettlement} · {customer.headFinanceRep}</dd></div>
          <div><dt>尾程财务配置</dt><dd>{customer.tailSettlement} · {customer.tailFinanceRep}</dd></div>
        </dl>
        <section className="rv-fee-section">
          <div className="rv-section-heading"><h3>应收推送</h3><strong>已生成 {rows.length} / 4 条</strong></div>
          <div className="overflow-auto border border-slate-200">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead className="bg-slate-50"><tr>{['费用类型', '运单号', '账期 / 财务代表', '推送结果', '操作'].map(column => <th className="p-2.5" key={column} scope="col">{column}</th>)}</tr></thead>
              <tbody>{['', ...splitDemoInstructions].map(instructionNo => {
                const row = rows.find(item => item.instructionNo === instructionNo);
                return <tr className="border-t border-slate-200" key={instructionNo || 'head'}>
                  <td className="p-2.5"><ChargeType value={receivableChargeType({ instructionNo })} /></td>
                  <td className="p-2.5"><ReceivableNumbers row={{ instructionNo, waybillNo: splitDemoWaybill, customerOrderNo: `CUS-${splitDemoWaybill}` }} /></td>
                  <td className="p-2.5">{row ? `${row.settlement} · ${row.financeRep}` : '—'}</td>
                  <td className="p-2.5"><span className={`rv-status ${row ? 'is-reviewed' : ''}`}>{row ? '已生成' : '待推送'}</span></td>
                  <td className="p-2.5"><button type="button" className="rv-button" disabled={busy} onClick={() => void push(instructionNo)}>{row ? '模拟重复推送' : '模拟推送'}</button></td>
                </tr>;
              })}</tbody>
            </table>
          </div>
          {message && <p className={error ? 'rv-error' : 'mt-3 text-xs text-teal-800'} role={error ? 'alert' : 'status'}>{message}</p>}
          <div className="rv-dialog-actions"><button type="button" className="rv-button rv-primary" onClick={openReceivables}>查看应收明细</button></div>
        </section>
      </ReceivableDialog>
    </div>}
  </>;
}
