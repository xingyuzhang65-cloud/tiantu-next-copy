import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { billExportTemplates, buildBillExport, downloadBillExport, type BillExportRecord } from './billOfLadingExport';
import type { SubmitBillExport } from './useBillExportDownloads';
import './BillOfLadingExportDialog.css';

export default function BillOfLadingExportDialog({ open, records, allResults, submitAllExport, onSubmitted, onClose }: {
  open: boolean;
  records: BillExportRecord[];
  allResults: boolean;
  submitAllExport: SubmitBillExport;
  onSubmitted: () => void;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState({ text: '', error: false });
  const [confirmError, setConfirmError] = useState('');
  const dialog = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const selectAll = useRef<HTMLInputElement>(null);
  const confirmDialog = useRef<HTMLDialogElement>(null);
  const cancelConfirm = useRef<HTMLButtonElement>(null);
  const pendingTemplates = useRef<string[]>([]);
  const allChecked = selected.length === billExportTemplates.length;

  useEffect(() => {
    if (!open) return;
    setSelected([]); setNotice({ text: '', error: false });
    const previous = document.activeElement as HTMLElement | null;
    closeButton.current?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (confirmDialog.current?.open) return;
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); }
      if (event.key !== 'Tab') return;
      const controls = [...(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)') || [])];
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', keydown, true);
    return () => { document.removeEventListener('keydown', keydown, true); previous?.focus(); };
  }, [open, onClose]);

  useEffect(() => {
    if (selectAll.current) selectAll.current.indeterminate = selected.length > 0 && !allChecked;
  }, [selected, allChecked, open]);

  if (!open) return null;
  const toggle = (name: string) => {
    setSelected(current => current.includes(name) ? current.filter(item => item !== name) : [...current, name]);
    setNotice({ text: '', error: false });
  };
  const exportTemplates = async (names: string[]) => {
    if (busy) return;
    setBusy(true); setNotice({ text: '', error: false });
    try {
      const file = await buildBillExport(names, records);
      downloadBillExport(file);
      setNotice({ text: `已生成 ${file.fileCount} 个文件`, error: false });
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : '导出失败，请重试', error: true });
    } finally { setBusy(false); }
  };

  const requestExport = (names: string[]) => {
    if (!allResults || !names.length) {
      void exportTemplates(names);
      return;
    }
    if (!records.length) {
      setNotice({ text: '暂无符合当前搜索条件的提单', error: true });
      return;
    }
    pendingTemplates.current = names;
    setConfirmError('');
    confirmDialog.current?.showModal();
    cancelConfirm.current?.focus();
  };

  return <div className="bill-export-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="bill-export-dialog" ref={dialog} role="dialog" aria-modal="true" aria-labelledby="bill-export-title" aria-busy={busy}>
      <header className="bill-export-header"><h2 id="bill-export-title">提单导出</h2><button type="button" ref={closeButton} onClick={onClose} aria-label="关闭提单导出"><X size={17} /></button></header>
      <div className="bill-export-body">
        <div className="bill-export-table-wrap">
          <table className="bill-export-table">
            <colgroup><col className="bill-export-check-col" /><col /><col className="bill-export-action-col" /></colgroup>
            <thead><tr><th><input type="checkbox" ref={selectAll} aria-label="全选导出模板" checked={allChecked} disabled={busy} onChange={event => { setSelected(event.target.checked ? [...billExportTemplates] : []); setNotice({ text: '', error: false }); }} /></th><th>模板名称</th><th>操作</th></tr></thead>
            <tbody>{billExportTemplates.map(name => <tr key={name}>
              <td><input type="checkbox" aria-label={`选择${name}模板`} checked={selected.includes(name)} disabled={busy} onChange={() => toggle(name)} /></td>
              <td>{name}</td>
              <td><button type="button" className="bill-export-row-action" aria-label={`导出${name}模板`} disabled={busy} onClick={() => requestExport([name])}>导出</button></td>
            </tr>)}</tbody>
          </table>
        </div>
      </div>
      <footer className="bill-export-footer">
        <span className={notice.error ? 'is-error' : ''} role={notice.error ? 'alert' : 'status'}>{notice.text}</span>
        <button type="button" className="bill-export-batch" disabled={busy} onClick={() => requestExport(selected)}>{busy ? '正在导出…' : '批量导出'}</button>
      </footer>
    </div>
    <dialog ref={confirmDialog} aria-labelledby="bill-scope-title" aria-describedby="bill-scope-description"
      className="m-auto w-[480px] max-w-[calc(100vw-32px)] rounded-lg border border-[#ebeef5] bg-white p-0 text-[#606266] shadow-xl backdrop:bg-black/50">
      <header className="bill-export-header">
        <h2 id="bill-scope-title">确认导出</h2>
        <button type="button" aria-label="关闭" onClick={() => confirmDialog.current?.close()}><X size={17} /></button>
      </header>
      <p id="bill-scope-description" className="px-5 py-6 text-sm">当前未勾选提单，将导出当前搜索范围内的全部提单，共 <strong>{records.length.toLocaleString('zh-CN')} 条</strong>。是否继续？</p>
      <p className="px-5 pb-4 text-xs text-slate-500">文件将异步生成，完成后可在右上角「下载任务」下载。</p>
      {confirmError && <p role="alert" className="px-5 pb-4 text-xs text-red-600">{confirmError}</p>}
      <footer className="flex justify-end gap-2 border-t border-[#ebeef5] px-5 py-3">
        <button type="button" ref={cancelConfirm} className="h-7 rounded border border-[#dfe4e8] px-4 hover:bg-slate-50" onClick={() => confirmDialog.current?.close()}>取消</button>
        <button type="button" className="bill-export-batch" onClick={() => {
          const error = submitAllExport(pendingTemplates.current, records);
          if (error) {
            setConfirmError(error);
            return;
          }
          confirmDialog.current?.close();
          onClose();
          onSubmitted();
        }}>确认导出</button>
      </footer>
    </dialog>
  </div>;
}
