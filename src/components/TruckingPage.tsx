import {stationKey, stations, stationMap} from './freightStations';
import {departureAirportKey, departureOptions} from './departurePorts';
import SearchSelect from './SearchSelect';
import {fillTemplate} from './truckingTemplate';
import {useState,useMemo,useEffect,useRef} from 'react';
import {Plus,Download,Upload,FileDown,ChevronDown} from 'lucide-react';
import {FinanceFilters,FinanceList,downloadFinanceWorkbook,type FilterValues,type FinanceColumn} from './ReceivableList';
import {ReceivableDialog} from './ReceivableDetailsDrawer';
import {commit,historyRules,headers,importHeaders,regions,warehousesFor,storage,priceTitle,type Rule,type Input} from './trucking';

const date=(t:number)=>new Date(t).toLocaleString('sv-SE',{timeZone:'Asia/Shanghai'});

const empty={region:'',warehouse:'',port:'',price:''};
const invalid='文件格式错误，请使用标准 Excel 模板';
async function workbook(){
 if(!(window as any).ExcelJS)await new Promise<void>((resolve,reject)=>{
 const script=document.createElement('script');
 script.src='/tiantu-next-copy/'+'exceljs.min.js';
 script.onload=()=>resolve();script.onerror=()=>reject(Error('导入组件加载失败，请重试'));document.head.append(script);
 });
 const book=new (window as any).ExcelJS.Workbook();
 return book;
}
async function read(file:File):Promise<Input[]>{
 if(!file||!file.name.toLowerCase().endsWith('.xlsx'))throw Error('请选择标准模板填写的 .xlsx 文件');
 const book=await workbook();
 try{await book.xlsx.load(await file.arrayBuffer())}catch{
   throw Error('未读取到配置，请用 Excel 或 WPS 填写标准模板并保存为 .xlsx 后重试');
 }
 const sheet=book.worksheets[0];
 if(!sheet)throw Error(invalid);
 const legacy=sheet.getRow(1).getCell(1).text.trim()===headers[0];
 const columns=legacy?headers:importHeaders;
 const values=(n:number)=>columns.map((_,i)=>sheet.getRow(n).getCell(i+1).text.trim());
 if(values(1).some((v,i)=>v!==columns[i])||sheet.actualColumnCount>columns.length)throw Error('第 1 行 · 列名错误，请使用标准模板：'+importHeaders.join('、'));
 const inputs:Input[]=[];
 for(let line=2;line<=sheet.rowCount;line++){
 const [warehouse,port,price]=values(line).slice(legacy?1:0);
 if(!warehouse&&!port&&!price&&!sheet.getRow(line).actualCellCount)continue;
 if(sheet.getRow(line).actualCellCount>columns.length)throw Error('第 '+line+' 行 · 列数错误');
 inputs.push({warehouse,port,price,line});
 }
 return inputs;
}

function WarehousePicker({chosen,onChange}:{
  chosen:string[]; onChange:(next:string[])=>void;
}) {
  const [expanded,setExpanded]=useState(false);
  const [query,setQuery]=useState('');
  const root=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const options=warehousesFor('').filter(name=>name.includes(query.trim()));
  const caption=chosen.join('、') || '请选择拣货仓库（可多选）';
  useEffect(()=>{
    if(!expanded)return;
    const outside=(event:PointerEvent)=>{
      if(!root.current?.contains(event.target as Node))setExpanded(false);
    };
    document.addEventListener('pointerdown',outside);
    return ()=>document.removeEventListener('pointerdown',outside);
  },[expanded]);
  return <div className="rv-multi" ref={root} onBlur={event=>{
    if(event.relatedTarget&&!event.currentTarget.contains(event.relatedTarget))setExpanded(false);
  }} onKeyDown={event=>{
    if(expanded&&event.key==='Escape'){
      event.preventDefault();
      event.stopPropagation();
      setExpanded(false);
      trigger.current?.focus();
    }
  }}>
    <label htmlFor="truck-warehouses"><span className="text-red-500">* </span>拣货仓库</label>
    {chosen.length>0&&<span className="ml-2 text-blue-600 text-xs">已选 {chosen.length} 个</span>}
    <button ref={trigger} type="button" id="truck-warehouses" className="rv-multi-toggle mt-1 disabled:bg-slate-50"
      style={{height:38}} aria-expanded={expanded} title={caption} onClick={()=>{setQuery('');setExpanded(!expanded)}}>
      <span className={chosen.length?'':'text-slate-400'}>{caption}</span>
      <ChevronDown size={15} className={expanded?'rotate-180':''}/>
    </button>
    {expanded&&<div role="group" aria-label="选择拣货仓库" className="rv-multi-menu w-full" style={{maxHeight:184,padding:0}}
      onClick={event=>event.stopPropagation()}>
      <input aria-label="搜索拣货仓库" placeholder="搜索拣货仓库" value={query} onChange={event=>setQuery(event.target.value)}
        className="sticky top-0 h-8 w-full border-b border-[#D9DEE4] bg-white px-3" />
      {!options.length&&<p className="p-3 text-slate-500">未找到匹配仓库</p>}
      {options.map(w=>{
        const checked=chosen.includes(w);
        return <label key={w} className="w-full min-h-8" style={{backgroundColor:checked?'#edf4ff':undefined}}>
          <input type="checkbox" checked={checked}
            onChange={e=>onChange(e.target.checked?[...chosen,w]:chosen.filter(v=>v!==w))}/>
          <span className="flex-1">{w}</span>
        </label>;
      })}
    </div>}
  </div>;
}

export default function TruckingPage({addToast}:{addToast:(msg:string,type:'success'|'warning')=>void}){
 const warehouses=warehousesFor('');
 const ports=departureOptions();
 const fields=[{key:'region',label:'区域',options:regions},{key:'warehouse',label:'拣货仓库',searchable:true,options:warehouses,optionsFor:(draft:FilterValues)=>draft.region?warehousesFor(String(draft.region)):warehouses},{key:'port',label:'起运港',searchable:true,options:ports}];
 const [rules,setRules]=useState<Rule[]>([]);
 const [filters,setFilters]=useState<FilterValues>({});
 const [selected,select]=useState<string[]>([]);
 const [mode,show]=useState('');
 const [target,setTarget]=useState<Rule>();
 const [form,setForm]=useState<Input>(empty);
 const [chosen,choose]=useState<string[]>([]);
 const [file,setFile]=useState<File>();
 const [error,fail]=useState('');
 const [busy,setBusy]=useState(false);
 const [failed,setFailed]=useState(false);
 function refresh(){
 try{setRules(historyRules());setFailed(false)}catch{setFailed(true)}
 }
 useEffect(()=>{refresh();const update=(e:StorageEvent)=>{if(e.key===stationKey||e.key===departureAirportKey){show('');setFilters({});select([]);refresh()}else if(e.key===storage||!e.key)refresh()};
 window.addEventListener('storage',update);return ()=>window.removeEventListener('storage',update)},[]);
 const rows=useMemo(()=>Array.from(new Map<string,Rule>(rules.map(r=>[r.id,r])).values()).filter(r=>fields.every(({key})=>!filters[key]||filters[key]===r[key as keyof Rule])).sort((a,b)=>b.time-a.time),[rules,filters]);
 const first=new Map<string,Rule>([...rules].reverse().map(r=>[r.id,r]));
 function open(name:string,r?:Rule){
 setTarget(r);setForm(r||empty);choose(r&&warehousesFor(r.region).includes(r.warehouse)?[r.warehouse]:[]);setFile(undefined);fail('');show(name);
 }
 async function save(){
 if(busy)return;
 setBusy(true);fail('');
 try{
 const inputs=mode==='导入'?await read(file!):[...new Set(chosen.length?chosen:[''])].map(warehouse=>({...form,warehouse}));
 const persist=()=>setRules(commit(inputs,target));
 if(navigator.locks)await navigator.locks.request(storage,persist);
 else persist();
 show('');select([]);addToast(mode==='导入'?'成功导入 '+inputs.length+' 条配置':'保存成功','success');
 }catch(e){fail(e instanceof Error&&!(e instanceof DOMException)?e.message:'保存失败，请重试')}
 finally{setBusy(false)}
 }
 const columns:FinanceColumn<Rule>[]=[
 {label:'区域',width:88,read:r=>r.region},{label:'拣货仓库',width:132,read:r=>r.warehouse},
 {label:'起运港',width:98,read:r=>r.port},{label:priceTitle,width:184,read:r=><b className="font-medium tabular-nums">{r.price}</b>},
 {label:'创建人',width:108,read:r=>first.get(r.id)!.actor},{label:'创建时间',width:168,read:r=>date(first.get(r.id)!.time)},
 {label:'更新人',width:108,read:r=>r.actor},{label:'更新时间',width:168,read:r=>date(r.time)},
 {label:'操作',width:112,fixed:'right',read:r=><div className="flex gap-4">{['编辑','日志'].map(name=><button key={name} className="rv-link" onClick={()=>open(name,r)}>{name}</button>)}</div>}
 ];
 const logs=rules.filter(r=>r.id===target?.id);
 const text=(r:Rule)=>r.region+' · '+r.warehouse+' → '+r.port+' · '+r.price+' CNY/KG';
 const template=async()=>{
   try{
     const book=await workbook();
     const data=await fillTemplate(book,warehousesFor(''),departureOptions(),importHeaders);
     const link=document.createElement('a');
     link.href=URL.createObjectURL(new Blob([data],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
     link.download='拖车费单价配置导入模板.xlsx';
     link.click();
     setTimeout(()=>URL.revokeObjectURL(link.href),30000);
   }catch{addToast('模板生成失败，请重试','warning')}
 };
 if(failed)return <main className="rv-page"><div role="alert">配置查询失败，<button className="rv-link" onClick={refresh}>重新加载</button></div></main>;
 const warehouseDirectory=stationMap(stations());
 const matchedRegions=[...new Set(chosen.map(warehouse=>warehouseDirectory.get(warehouse)?.region).filter(Boolean))];
 return <main key={JSON.stringify([warehouses,ports])} className="rv-page rf-page" aria-label="拖车费单价配置">
 <FinanceFilters fields={fields} label="查询拖车费单价" onApply={f=>{refresh();setFilters(f);select([])}}/>
 <FinanceList label="拖车费单价配置列表" rows={rows} columns={columns} selected={selected} onSelect={select} defaultPageSize={50}
 actions={<>
 <button className="rv-button rv-primary" onClick={()=>open('新建')}><Plus size={14}/>新建</button>
 <button className="rv-button" onClick={()=>open('导入')}><Upload size={14}/>导入</button>
 <button className="rv-button" disabled={!rows.length} onClick={()=>downloadFinanceWorkbook('拖车费单价配置',[...headers,'更新人','更新时间'],rows.map(r=>[r.region,r.warehouse,r.port,r.price,r.actor,date(r.time)]))}><Download size={14}/>导出</button>
 <button className="rv-link flex items-center gap-1 ml-2" onClick={template}><FileDown size={14}/>下载标准模板</button>
 </>}/>
 {mode&&<ReceivableDialog title={mode==='日志'?'操作日志':mode+'拖车费单价配置'} onClose={()=>!busy&&show('')}>
 {mode==='日志'?<div className="text-sm"><b>{target!.warehouse} → {target!.port}</b>
 {logs.map((r,i)=><div key={r.time} className="border-b border-slate-200 py-3"><div className="flex justify-between mb-2"><strong className="text-blue-600">{r.action}</strong><span className="text-slate-500">{r.actor}　{date(r.time)}</span></div>{i>0&&<div className="text-slate-500">修改前　{text(logs[i-1])}</div>}<div>{i>0?'修改后　':''}{text(r)}</div></div>).reverse()}</div>:
 <form onSubmit={e=>{e.preventDefault();save()}} className="text-sm space-y-4">
 {mode==='导入'?<>
 <div className="bg-blue-50 p-3 leading-6 text-slate-600">每行填写拣货仓库、起运港（港口或机场）和拖车费单价，区域由系统按仓库自动匹配。已有组合请通过编辑修改。任一行校验失败，整批不导入。<br/><button type="button" className="rv-link" onClick={template}>下载标准模板</button></div>
 <input aria-label="上传配置" type="file" accept=".xlsx" className="w-full border border-dashed border-blue-300 p-4 rounded file:text-blue-600 file:mr-4" onChange={e=>{setFile(e.target.files?.[0]);fail('')}}/>
 </>:<>
 {target?<p>拣货仓库：{target.warehouse}</p>:<WarehousePicker chosen={chosen} onChange={next=>{choose(next);fail('')}}/>}
 <div><span>区域</span><output aria-label="自动匹配区域" className="ml-3">{matchedRegions.join('、')||'选择仓库后自动匹配'}</output></div>
 {target?<p>起运港：{target.port}</p>:<div><p className="mb-1"><span className="text-red-500">* </span>起运港（港口或机场）</p>
   <SearchSelect label="起运港" options={ports} value={form.port} onChange={port=>{setForm({...form,port});fail('')}} />
 </div>}
 <label className="block"><span className="text-red-500">* </span>{priceTitle}<input className="block w-full border border-slate-300 rounded p-2 mt-1" inputMode="decimal" placeholder="请输入非负数，最多保留2位小数" value={form.price} onChange={e=>setForm({...form,price:e.target.value.trim()})}/></label>
 <p className="text-xs text-slate-500">保存后仅对新建运单生效。</p>
 </>}
 {error&&<div role="alert" className="whitespace-pre-line text-red-600 text-xs leading-6 max-h-36 overflow-auto">{error}</div>}
 <div className="rv-dialog-actions"><button className="rv-button" type="button" disabled={busy} onClick={()=>show('')}>取消</button><button disabled={busy} className="rv-button rv-primary">{mode==='导入'?'确认导入':'保存'}</button></div>
 </form>}
 </ReceivableDialog>}
 </main>
}
