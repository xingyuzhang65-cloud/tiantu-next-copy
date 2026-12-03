import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Plus, RotateCcw, Search, X } from 'lucide-react';
import type { ExpressAccount, ExpressAccountSettings, ExpressChannel } from './expressAccountSettings';

interface Props {
  settings: ExpressAccountSettings;
  onChange: (settings: ExpressAccountSettings) => boolean;
}

type Editor =
  | { kind: 'account' | 'channels' | 'postal' | 'delete'; account: ExpressAccount }
  | { kind: 'rules'; enabled: boolean }
  | { kind: 'warehouses'; value: string };

const field = 'h-8 w-full rounded border border-slate-300 bg-white px-2 text-xs outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500';
const primary = 'inline-flex h-8 items-center justify-center gap-1 rounded bg-[#004bb1] px-4 text-xs font-semibold text-white hover:bg-[#003b91]';
const secondary = 'inline-flex h-8 items-center justify-center gap-1 rounded border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50';
const link = 'text-blue-600 hover:underline';
const cell = 'border-b border-r border-slate-200 px-3 py-2';
const channelFields = [
  ['name', '渠道名称'], ['carrier', '承运商'], ['port', '目的港'], ['country', '国家'],
] as const;

const parseList = (value: string) => [...new Set(value.split(/[,，、\s]+/).map((item) => item.trim().toUpperCase()).filter(Boolean))];

function Status({ enabled }: { enabled: boolean }) {
  return <span className={`rounded border px-1.5 py-0.5 ${enabled ? 'border-green-200 bg-green-50 text-green-700' : 'border-red-200 bg-red-50 text-red-600'}`}>{enabled ? '启用' : '停用'}</span>;
}

export default function ExpressAccountPage({ settings, onChange }: Props) {
  const [query, setQuery] = useState('');
  const [platform, setPlatform] = useState('');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [error, setError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const hasEditor = editor !== null;
  useEffect(() => {
    if (hasEditor && !dialog.current?.open) dialog.current?.showModal();
  }, [hasEditor]);

  const visible = settings.accounts.filter((account) => account.platform.toLowerCase().includes(platform.toLowerCase()));
  const open = (next: Editor) => {
    setError('');
    setEditor(next);
  };
  const close = () => {
    dialog.current?.close();
    setEditor(null);
  };
  const saveAccount = (account: ExpressAccount) => {
    const accounts = settings.accounts.some((item) => item.id === account.id)
      ? settings.accounts.map((item) => item.id === account.id ? account : item)
      : [...settings.accounts, account];
    return onChange({ ...settings, accounts });
  };
  const updateChannel = (editing: Extract<Editor, { account: ExpressAccount }>, id: string, change: Partial<ExpressChannel>) => {
    setEditor({ ...editing, account: { ...editing.account, channels: editing.account.channels.map((item) => item.id === id ? { ...item, ...change } : item) } });
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editor) return;
    switch (editor.kind) {
      case 'rules':
        if (onChange({ ...settings, useSystemRules: editor.enabled })) close();
        return;
      case 'warehouses':
        if (onChange({ ...settings, unsupportedWarehouses: parseList(editor.value) })) close();
        return;
      case 'delete':
        if (onChange({ ...settings, accounts: settings.accounts.filter((account) => account.id !== editor.account.id) })) close();
        return;
      default: {
        const account = { ...editor.account, platform: editor.account.platform.trim() };
        if (!account.platform) { setError('请输入平台名称'); return; }
        if (editor.kind === 'postal') {
          account.postalPrefixes = parseList(String(new FormData(event.currentTarget).get('prefixes') || ''));
        }
        if (editor.kind === 'channels') {
          account.channels = account.channels.map((channel) => ({
            ...channel, name: channel.name.trim(), carrier: channel.carrier.trim(), port: channel.port.trim(), country: channel.country.trim(),
          }));
          if (account.channels.some((channel) => !channel.name || !channel.carrier || !channel.port || !channel.country || !Number.isFinite(channel.demoRate) || channel.demoRate < 0)) {
            setError('请填写每条渠道的名称、承运商、目的港、国家和有效费率');
            return;
          }
        }
        if (saveAccount(account)) close();
      }
    }
  };
  const titles = { account: '快递账号', channels: '渠道', postal: '邮编分区', delete: '删除快递账号', rules: '自动打单规则', warehouses: '无服务仓库' };

  return (
    <main className="flex min-h-0 flex-1 flex-col gap-3 bg-slate-100 p-3 text-xs text-slate-700">
      <form onSubmit={(event) => { event.preventDefault(); setPlatform(query.trim()); }} className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
        <label className="flex min-w-0 items-center gap-3">
          <span className="shrink-0 font-medium">账号平台</span>
          <input className={`${field} w-[min(34vw,420px)]`} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="账号平台" />
        </label>
        <button className={primary} type="submit"><Search className="h-3.5 w-3.5" />查询</button>
        <button className={secondary} type="button" onClick={() => { setQuery(''); setPlatform(''); }}><RotateCcw className="h-3.5 w-3.5" />重置</button>
      </form>

      <section className="flex min-h-0 flex-1 flex-col rounded-lg border border-slate-200 bg-white p-3 shadow-sm" aria-label="快递账号列表">
        <div className="mb-3 flex flex-wrap gap-2">
          <button className={secondary} type="button" onClick={() => open({ kind: 'rules', enabled: settings.useSystemRules })}>自动打单规则</button>
          <button className={primary} type="button" onClick={() => open({ kind: 'account', account: { id: crypto.randomUUID(), platform: '', weightType: '重量', automatic: false, enabled: true, channels: [], postalPrefixes: [] } })}><Plus className="h-3.5 w-3.5" />新增</button>
          <button className={primary} type="button" onClick={() => open({ kind: 'warehouses', value: settings.unsupportedWarehouses.join('、') })}>无服务仓库</button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto border border-slate-200">
          <table className="w-full min-w-[740px] table-fixed border-collapse text-left">
            <thead className="sticky top-0 bg-slate-50 text-slate-800">
              <tr>{['平台', '取重类型', '自动打单状态', '状态', '操作'].map((label, index) => <th key={label} scope="col" className={`${cell} ${index === 4 ? 'w-72' : ''}`}>{label}</th>)}</tr>
            </thead>
            <tbody>
              {visible.map((account) => (
                <tr key={account.id} className="hover:bg-blue-50/50">
                  <td className={cell}>{account.platform}</td>
                  <td className={cell}>{account.weightType}</td>
                  <td className={cell}><Status enabled={account.automatic} /></td>
                  <td className={cell}><Status enabled={account.enabled} /></td>
                  <td className={cell}>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <button type="button" className={link} onClick={() => open({ kind: 'account', account })}>编辑</button>
                      <button type="button" className="text-red-600 hover:underline" onClick={() => open({ kind: 'delete', account })}>删除</button>
                      <button type="button" className={account.enabled ? 'text-red-600 hover:underline' : link} onClick={() => saveAccount({ ...account, enabled: !account.enabled })}>{account.enabled ? '停用' : '启用'}</button>
                      <button type="button" className={link} onClick={() => saveAccount({ ...account, automatic: !account.automatic })}>自动打单{account.automatic ? '停用' : '启用'}</button>
                      <button type="button" className={link} onClick={() => open({ kind: 'channels', account })}>渠道</button>
                      {account.weightType === '邮编' && <button type="button" className={link} onClick={() => open({ kind: 'postal', account })}>邮编分区</button>}
                    </div>
                  </td>
                </tr>
              ))}
              {!visible.length && <tr><td colSpan={5} className="py-12 text-center text-slate-500">没有匹配的快递账号</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-right text-slate-500">共 {visible.length} 条</p>
      </section>

      {editor && (
        <dialog ref={dialog} onCancel={(event) => { event.preventDefault(); close(); }} aria-labelledby="express-account-editor-title" className="m-auto max-h-[90dvh] w-[min(94vw,820px)] rounded-lg border border-slate-200 p-0 text-slate-800 shadow-xl backdrop:bg-slate-950/40">
          <form onSubmit={submit} className="text-xs">
            <header className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
              <h2 id="express-account-editor-title" className="text-sm font-semibold">{titles[editor.kind]}</h2>
              <button type="button" onClick={close} className="rounded p-1 hover:bg-slate-100" aria-label="关闭"><X className="h-4 w-4" /></button>
            </header>
            <div className="space-y-4 p-5">
              {editor.kind === 'account' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1.5"><span>平台</span><input autoFocus required className={field} value={editor.account.platform} onChange={(event) => setEditor({ ...editor, account: { ...editor.account, platform: event.target.value } })} /></label>
                  <label className="space-y-1.5"><span>取重类型</span><select className={field} value={editor.account.weightType} onChange={(event) => setEditor({ ...editor, account: { ...editor.account, weightType: event.target.value as ExpressAccount['weightType'] } })}><option>重量</option><option>邮编</option></select></label>
                </div>
              )}
              {editor.kind === 'channels' && (
                <>
                  <div className="flex justify-between"><strong>{editor.account.platform}</strong><button type="button" className={secondary} onClick={() => setEditor({ ...editor, account: { ...editor.account, channels: [...editor.account.channels, { id: crypto.randomUUID(), name: '', carrier: '', port: '', country: '', demoRate: 0 }] } })}>新增渠道</button></div>
                  {editor.account.channels.map((channel) => (
                    <div key={channel.id} className="grid grid-cols-2 items-end gap-2 rounded border border-slate-200 p-2 sm:grid-cols-[repeat(5,minmax(0,1fr))_auto]">
                      {channelFields.map(([key, label]) => <label key={key} className="space-y-1"><span>{label}</span><input required className={field} value={channel[key]} onChange={(event) => updateChannel(editor, channel.id, { [key]: event.target.value })} /></label>)}
                      <label className="space-y-1"><span>演示费率（USD/kg）</span><input required type="number" min="0" step="0.01" className={field} value={Number.isNaN(channel.demoRate) ? '' : channel.demoRate} onChange={(event) => updateChannel(editor, channel.id, { demoRate: event.target.valueAsNumber })} /></label>
                      <button type="button" className="h-8 px-2 text-red-600 hover:underline" onClick={() => setEditor({ ...editor, account: { ...editor.account, channels: editor.account.channels.filter((item) => item.id !== channel.id) } })}>移除</button>
                    </div>
                  ))}
                  {!editor.account.channels.length && <p className="text-slate-500">暂无渠道</p>}
                </>
              )}
              {editor.kind === 'rules' && <label className="flex items-center gap-2"><input type="checkbox" checked={editor.enabled} onChange={(event) => setEditor({ ...editor, enabled: event.target.checked })} />美线打单默认使用系统渠道设置的规则</label>}
              {editor.kind === 'warehouses' && <label className="block space-y-2"><span>仓库代码（用逗号或空格分隔）</span><textarea rows={3} autoFocus className="block w-full rounded border border-slate-300 p-2" value={editor.value} onChange={(event) => setEditor({ ...editor, value: event.target.value })} /></label>}
              {editor.kind === 'postal' && <label className="block space-y-2"><span>邮编前缀（用逗号或空格分隔）</span><textarea name="prefixes" autoFocus rows={3} className="block w-full rounded border border-slate-300 p-2" defaultValue={editor.account.postalPrefixes.join(', ')} /></label>}
              {editor.kind === 'delete' && <p>确认删除「{editor.account.platform}」及其渠道配置？</p>}
              {error && <p role="alert" className="text-red-600">{error}</p>}
            </div>
            <footer className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">
              <button className={secondary} type="button" onClick={close}>取消</button>
              <button className={editor.kind === 'delete' ? 'rounded bg-red-600 px-4 text-white hover:bg-red-700' : primary} type="submit">{editor.kind === 'delete' ? '删除' : '保存'}</button>
            </footer>
          </form>
        </dialog>
      )}
    </main>
  );
}
