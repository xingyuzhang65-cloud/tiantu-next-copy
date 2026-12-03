import { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { Waybill } from '../types';
import { getExpressPlatformName, uparcelExpressConfig, type ExpressAccountSettings, type ExpressChannel } from './expressAccountSettings';
import { getWaybillCustomerOrderNo } from './reservationWaybillLinks';
import { reservationMockWaybillDetails } from './reservationWaybillMocks';

interface Props {
  waybills: Waybill[];
  settings: ExpressAccountSettings;
  onClose: () => void;
  onExport: (rows: (string | number)[][]) => void;
  onCreateUparcelOrders: (waybills: Waybill[], channels: ExpressChannel[]) => boolean;
}

const initialFilters = { platform: '', carrier: '', port: '', country: '' };
const columns = ['单号', '服务', '客户', '目的地', '收费重', '状态'];
const primary = 'h-8 rounded bg-[#004bb1] px-4 text-xs font-semibold text-white hover:bg-[#003b91] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500';
const secondary = 'h-8 rounded border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-400';
const cell = 'border-b border-r border-slate-200 px-3 py-2 last:border-r-0';
const unique = (items: string[]) => [...new Set(items.filter(Boolean))];
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', currencyDisplay: 'code' });

export default function NorthAmericanExpressDrawer({ waybills, settings, onClose, onExport, onCreateUparcelOrders }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const selectAll = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const [filters, setFilters] = useState(initialFilters);
  const [applied, setApplied] = useState<typeof initialFilters | null>(null);
  const [selectedChannels, setSelectedChannels] = useState<string[]>([]);
  const [useRules, setUseRules] = useState(settings.useSystemRules);
  const [results, setResults] = useState<Record<string, string[]> | null>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  const accounts = settings.accounts.filter((account) => account.enabled);
  const channels = accounts.flatMap((account) => account.channels.map((channel) => ({ ...channel, account })));
  const available = applied ? channels.filter((channel) => (
    (!applied.platform || getExpressPlatformName(channel.account.platform) === applied.platform) &&
    (!applied.carrier || channel.carrier === applied.carrier) &&
    (!applied.port || channel.port === applied.port) &&
    (!applied.country || channel.country === applied.country)
  )) : [];
  const isUparcel = filters.platform === uparcelExpressConfig.platform;
  const options = {
    platform: unique(accounts.map((account) => getExpressPlatformName(account.platform))),
    carrier: unique(channels.map((channel) => channel.carrier)),
    port: unique(channels.map((channel) => channel.port)),
    country: unique([...channels.map((channel) => channel.country), ...waybills.map((waybill) => waybill.country)]),
  };
  const rows = waybills.map((waybill) => ({
    waybill,
    customerOrderNo: getWaybillCustomerOrderNo(waybill),
    chargeableWeight: reservationMockWaybillDetails[waybill.id]?.chargeableWeight ?? (waybill.packagesCount > 0 ? waybill.packagesCount * 6 : 0),
    address: [
      waybill.warehouseCode,
      waybill.consignee,
      waybill.address1,
      waybill.address2,
      waybill.address3,
      [waybill.city, waybill.state, waybill.zipCode].filter(Boolean).join(' '),
      waybill.country,
      waybill.phone,
    ].filter(Boolean),
  }));

  useEffect(() => {
    if (selectAll.current) selectAll.current.indeterminate = selectedChannels.length > 0 && selectedChannels.length < available.length;
  }, [available.length, selectedChannels.length]);

  const close = () => { dialog.current?.close(); onClose(); };
  const changeChannels = (ids: string[]) => { setSelectedChannels(ids); setResults(null); };
  const calculate = () => {
    const chosen = available.filter((channel) => selectedChannels.includes(channel.id));
    setResults(Object.fromEntries(rows.map(({ waybill, chargeableWeight }) => {
      if (chargeableWeight <= 0) return [waybill.id, ['缺少收费重']];
      if (useRules && settings.unsupportedWarehouses.includes(waybill.warehouseCode?.trim().toUpperCase() || '')) {
        return [waybill.id, ['无服务仓库']];
      }
      const applicable = chosen.filter(({ account, country }) => country === waybill.country && (
        !useRules || account.weightType !== '邮编' || !account.postalPrefixes.length ||
        account.postalPrefixes.some((prefix) => waybill.zipCode.toUpperCase().startsWith(prefix))
      ));
      return [waybill.id, applicable.length ? applicable.map((channel) => (
        `${channel.account.platform} · ${channel.name} ${usd.format(channel.demoRate * chargeableWeight)}`
      )) : ['无适用渠道']];
    })));
  };

  return (
    <dialog
      ref={dialog}
      onCancel={(event) => { event.preventDefault(); close(); }}
      aria-labelledby={titleId}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-none overflow-hidden border-l border-slate-200 bg-white p-0 text-slate-700 shadow-2xl backdrop:bg-slate-950/45 md:w-[72vw] xl:w-[58vw]"
    >
      <section className="flex h-full min-h-0 flex-col text-xs">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5">
          <h2 id={titleId} className="border-l-4 border-[#004bb1] pl-2 text-sm font-semibold text-slate-900">创建快递单</h2>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-[#004bb1]">
              <input type="checkbox" checked={useRules} onChange={(event) => { setUseRules(event.target.checked); setResults(null); }} />
              使用系统渠道设置的规则
            </label>
            <button type="button" onClick={close} className={secondary}>取消</button>
            <button type="button" onClick={close} aria-label="关闭创建快递单" className="rounded p-1 text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button>
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-slate-100 p-3">
          <div className="flex min-h-full flex-col rounded border border-slate-200 bg-white p-3">
            <form onSubmit={(event) => { event.preventDefault(); setApplied(filters); changeChannels([]); }} className="grid shrink-0 grid-cols-2 items-center gap-3 2xl:grid-cols-4">
              {([['platform', '打单平台'], ['carrier', '承运商'], ['port', '目的港'], ['country', '国家']] as const).map(([key, label]) => (
                <label key={key} className="flex min-w-0 items-center gap-2">
                  <span className="shrink-0">{label}</span>
                  <select className="h-8 w-full min-w-0 rounded border border-slate-300 bg-white px-2 focus:border-blue-500 focus:outline-none" value={filters[key]} onChange={(event) => setFilters({ ...filters, [key]: event.target.value })}>
                    <option value="">请选择</option>
                    {options[key].map((option) => <option key={option}>{option}</option>)}
                  </select>
                </label>
              ))}
              {isUparcel && (
                <dl className="col-span-full flex flex-wrap gap-x-6 gap-y-2">
                  <div className="flex items-baseline gap-2"><dt>快递类型</dt><dd>{uparcelExpressConfig.expressType}</dd></div>
                  <div className="flex min-w-0 items-baseline gap-2"><dt className="shrink-0">发货账号</dt><dd className="break-all">{uparcelExpressConfig.shippingAccount}</dd></div>
                </dl>
              )}
              <div className="col-span-full flex justify-end gap-2">
                <button type="submit" className={isUparcel ? secondary : primary}>查询</button>
                {isUparcel && (
                  <button type="button" className={primary} onClick={() => {
                    const matchingChannels = available.filter((channel) =>
                      getExpressPlatformName(channel.account.platform) === uparcelExpressConfig.platform
                      && selectedChannels.includes(channel.id),
                    );
                    if (onCreateUparcelOrders(waybills, matchingChannels)) close();
                  }}>创建待处理快递单</button>
                )}
              </div>
            </form>

            <div className="mb-5 space-y-3">
              <fieldset>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <span>费用试算渠道</span>
                  <label className="inline-flex items-center gap-1.5"><input ref={selectAll} type="checkbox" disabled={!available.length} checked={available.length > 0 && selectedChannels.length === available.length} onChange={(event) => changeChannels(event.target.checked ? available.map((channel) => channel.id) : [])} />全选</label>
                  {applied && !available.length && <span role="status" className="text-slate-500">没有匹配的启用渠道</span>}
                  {available.map((channel) => (
                    <label key={channel.id} className="inline-flex items-center gap-1.5">
                      <input type="checkbox" checked={selectedChannels.includes(channel.id)} onChange={(event) => changeChannels(event.target.checked ? [...selectedChannels, channel.id] : selectedChannels.filter((id) => id !== channel.id))} />
                      {channel.account.platform} · {channel.name}（{channel.port}）
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="flex items-center gap-3">
                <button type="button" className={primary} disabled={!selectedChannels.length} onClick={calculate}>费用试算</button>
                {results && <span role="status" className="text-slate-500">演示试算结果（USD）</span>}
              </div>
            </div>

            <div className="mb-2 flex justify-end">
              <button type="button" className={secondary} disabled={!results} onClick={() => {
                onExport([columns, ...rows.map(({ waybill, customerOrderNo, chargeableWeight, address }) => [
                  `${waybill.id} / ${customerOrderNo}`, waybill.carrier, waybill.customerName || '', address.join(' / '),
                  chargeableWeight || '', results?.[waybill.id]?.join(' / ') || '',
                ])]);
              }}>导出</button>
            </div>
            <div className="min-h-36 flex-1 overflow-auto border border-slate-200">
              <table className="w-full min-w-[660px] text-left text-xs">
                <thead className="bg-slate-50 text-slate-800">
                  <tr>{columns.map((column) => <th key={column} scope="col" className={cell}>{column}</th>)}</tr>
                </thead>
                <tbody>
                  {rows.map(({ waybill, customerOrderNo, chargeableWeight, address }) => (
                    <tr key={waybill.id}>
                      <td className={`${cell} leading-5`}><strong className="block font-medium">{waybill.id}</strong><div>{customerOrderNo}</div><div>未打单箱数 {waybill.packagesCount}</div><div>已打单箱数 0</div></td>
                      <td className={cell}>{waybill.carrier || '—'}</td>
                      <td className={cell}>{waybill.customerName || '—'}</td>
                      <td className={`${cell} leading-5`}>{address.length ? address.map((value, index) => <div key={index}>{value}</div>) : '—'}</td>
                      <td className={`${cell} whitespace-nowrap`}>{chargeableWeight ? `${chargeableWeight} kg` : '—'}</td>
                      <td className={cell}>{results?.[waybill.id]?.map((result) => <div key={result} className="py-0.5">{result}</div>) || '待试算'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </dialog>
  );
}
