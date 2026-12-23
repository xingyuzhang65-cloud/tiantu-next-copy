import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ChevronDown, Copy, Plus, X } from 'lucide-react';
import { Photo, requestImages } from './SurchargeImages';
import type { Waybill } from '../types';
import { ReceivableDialog } from './ReceivableDetailsDrawer';
import { feeTotal, type ReceivableFee } from './receivableDetailsData';
import { requestTypes } from './surchargeReviewData';
import { feeName, noAccess, submitApplication, useMode, useWorkflow } from './surchargeWorkflow';

export function FeeLines({ fees, showTotal = false }: { fees: ReceivableFee[]; showTotal?: boolean }) {
  return fees.length ? <>{fees.map(fee =>
    <span className="rv-fee-line" key={fee.id}>{fee.amount} {fee.currency} {fee.name} ({fee.unitPrice}/{fee.unit})</span>)}
    {showTotal && fees.some(f => f.billingWeight != null) && <strong className="sc-total">合计 {feeTotal(fees).toFixed(2)} CNY</strong>}
  </> : <>—</>;
}

function Field({ title, children, error, select }: { title: string; children: ReactNode; error?: string; select?: boolean }) {
  return <label className="sc-row">
    <span>{title}:</span>
    <span className="sc-control">{children}{select && <ChevronDown size={14} />}
      {error && <small role="alert">{error}</small>}
    </span>
  </label>;
}

export function SurchargeApplication({ waybill, names, onClose, onSaved }: {
  waybill: Waybill; names: string[]; onClose: () => void; onSaved: () => void;
}) {
  const state = useWorkflow();
  const mode = useMode();
  const [type, setType] = useState('附加费');
  const [name, setName] = useState('');
  const [kind, setKind] = useState('减免');
  const [value, setValue] = useState('');
  const [remark, setRemark] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const special = type === '附加费' && name === feeName;
  const history = state?.applications.filter(row => row.waybillNo === waybill.id) ?? [];
  const [files, setFiles] = useState<File[]>([]);
  const [photoError, setPhotoError] = useState('');
  const [tried, setTried] = useState(false);
  const [touched, setTouched] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const missingName = type === '附加费' && !name;
  const missingRemark = !remark.trim();
  const manual = !missingName && !special;
  const invalidValue = manual && (!value.trim() || !Number.isFinite(Number(value)));

  function addFiles(incoming: File[]) {
    if (busy) return;
    if (!incoming.length) return setPhotoError('剪贴板中没有图片');
    if (files.length + incoming.length > 5) return setPhotoError('最多上传5张图片');
    if (incoming.some(f => !/^image\/(jpe?g|png|gif)$/i.test(f.type) || !/\.(jpe?g|png|gif)$/i.test(f.name)))
      return setPhotoError('只支持jpg,png,jpeg,gif文件');
    if (incoming.some(f => f.size > 5 * 1024 * 1024)) return setPhotoError('单个文件不超过5M');
    setFiles([...files, ...incoming]);
    setPhotoError('');
  }
  async function pastePhotos() {
    try {
      const items = await navigator.clipboard.read();
      const photos: File[] = [];
      for (const item of items) {
        const mime = item.types.find(t => t.startsWith('image/'));
        if (mime) photos.push(new File([await item.getType(mime)], '粘贴图片.' + mime.split('/')[1], { type: mime }));
      }
      addFiles(photos);
    } catch { setPhotoError('无法读取剪贴板，请使用 Ctrl+V 粘贴图片'); }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setTried(true);
    if (missingName || missingRemark || invalidValue) {
      e.currentTarget.querySelector<HTMLElement>(missingName ? 'select:invalid' : invalidValue ? 'input[required]' : 'textarea')?.focus();
      return;
    }
    setBusy(true);
    try {
      const id = crypto.randomUUID();
      if (files.length) {
        try { await requestImages(id, files); }
        catch { throw new Error('图片保存失败，请检查浏览器存储空间后重试'); }
      }
      try { await submitApplication(waybill, { type, name, kind, value, remark }, id, files.length); }
      catch (reason) {
        if (files.length) await requestImages(id, []).catch(() => {});
        throw reason;
      }
      onSaved();
    } catch (e) { setError(e instanceof Error ? e.message : '申请提交失败，请重试'); }
    finally { setBusy(false); }
  }
  return <div className="sc-overlay sc-apply">
    <ReceivableDialog title="附加费申请" onClose={() => { if (!busy) onClose(); }}>
      <form noValidate onSubmit={submit} onChange={() => setError('')} onPaste={e => {
        if (e.clipboardData.files.length) {
          e.preventDefault();
          addFiles(Array.from(e.clipboardData.files));
        }
      }}>
        <fieldset className="sc-scroll" disabled={busy}>
          <div className="sc-row"><span>运单号:</span><span>{waybill.id}</span></div>
          <Field title="类型" select>
            <select required value={type} onChange={e => { setType(e.target.value); setName(''); setValue(''); setTried(false); }}>
              {requestTypes.map(t => <option key={t}>{t}</option>)}
            </select>
          </Field>
          {type === '附加费' && <>
            <Field title="费用名称" select error={tried && missingName ? '请选择费用名称' : ''}>
              <select required aria-invalid={tried && missingName} value={name} onChange={e => { setName(e.target.value); setValue(''); }}>
                <option value="">请选择</option>
                {[...new Set([feeName, '清关费', '报关费', ...names])].map(n => <option key={n}>{n}</option>)}
              </select>
            </Field>
            <Field title="申请类型" select>
              <select required disabled={special} value={special ? '减免' : kind} onChange={e => setKind(e.target.value)}>
                <option>减免</option><option>增加</option>
              </select>
            </Field>
          </>}
          {manual && <Field title={type === '附加费' ? '费用金额(元)' : type === '单价' ? '申请单价(元)' : '申请收费重(KG)'} error={tried && invalidValue ? '请输入有效数值' : ''}>
            <input required inputMode="decimal" aria-invalid={tried && invalidValue} placeholder="请输入" value={value} onChange={e => setValue(e.target.value)} />
          </Field>}
          <Field title="申请备注" error={(tried || touched) && missingRemark ? '请填写备注!' : ''}>
            <textarea rows={2} required aria-invalid={(tried || touched) && missingRemark} value={remark} placeholder="请输入内容"
              onBlur={() => setTouched(true)} onChange={e => setRemark(e.target.value)} />
          </Field>
          <div className="sc-row">
            <span>上传图片:</span>
            <div>
              <input hidden type="file" ref={picker} accept=".jpg,.png,.jpeg,.gif" multiple onChange={e => {
                addFiles(Array.from(e.target.files ?? [])); e.target.value = '';
              }} />
              <div className="sc-tiles">
                {files.map((file, i) => <div className="sc-tile" key={i}>
                  <Photo file={file} />
                  <button type="button" aria-label={'删除图片' + (i+1)} onClick={() => { setFiles(files.filter((_, index) => i !== index)); setPhotoError(''); }}><X size={15} /></button>
                </div>)}
                {files.length < 5 && <button type="button" className="sc-add" aria-label="上传图片" onClick={() => picker.current?.click()}><Plus size={36} strokeWidth={1.3} /></button>}
              </div>
              <p className="sc-help">最多上传5张,只支持jpg,png,jpeg,gif文件，单个文件不超过5M</p>
              {photoError && <p role="alert">{photoError}</p>}
              {files.length < 5 && <button type="button" className="sc-paste" onClick={pastePhotos}><Copy size={14} />粘贴图片上传</button>}
            </div>
          </div>
          {!!history.length && <details>
            <summary>申请记录（{history.length}）</summary>
            <div className="sc-table"><table><thead><tr><th>申请内容</th><th>提交单价</th><th>申请时间</th><th>状态</th></tr></thead>
              <tbody>{history.map(row => <tr key={row.id}><td>{row.content}</td>
                <td>{row.application?.feeName === feeName ? row.application.unitPrice.toFixed(2) + ' 元/KG' : '—'}</td>
                <td>{row.application?.createdAt}</td><td>{row.status}</td></tr>)}</tbody></table></div>
          </details>}
        </fieldset>
        <div className="rv-dialog-actions">
          {(!mode.apply || error) && <p role="alert">{!mode.apply ? noAccess : error}</p>}
          <button type="button" className="rv-button" disabled={busy} onClick={onClose}>取消</button>
          <button className="rv-button rv-primary" disabled={busy || !mode.apply}>{busy ? '提交中…' : '确定'}</button>
        </div>
      </form>
    </ReceivableDialog>
  </div>;
}
