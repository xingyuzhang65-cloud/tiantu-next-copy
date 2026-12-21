import {useState,useEffect} from 'react';
import {Plus,Trash2} from 'lucide-react';
import {FinanceFilters,FinanceList,type FinanceColumn,type FilterValues} from './ReceivableList';
import {ReceivableDialog} from './ReceivableDetailsDrawer';
import {stations,regions,stationKey,type Station} from './freightStations';
import {historyRules} from './trucking';

const fields=[{key:'name',label:'站点名称'},{key:'address',label:'站点地址'},{key:'code',label:'code码'}] as const;
const blank:Station={id:'',name:'',code:'',region:'',amount:'0',address:'',updated:'',aliases:[]};
export default function FreightStationsPage({addToast}:{addToast:(msg:string,type:'success'|'warning')=>void}){
 const [list,setList]=useState(stations);
 const [filters,filter]=useState<FilterValues>({});
 const [ids,select]=useState<string[]>([]);
 const [draft,edit]=useState<Station>();
 const [remove,confirm]=useState<string[]>([]);
 const [error,warn]=useState('');
 const close=()=>{edit(undefined);confirm([]);warn('')};
 useEffect(()=>{
   function reload(e:StorageEvent){
     if(e.key===stationKey||!e.key){setList(stations());select([]);close()}
   }
   window.addEventListener('storage',reload);
   return ()=>window.removeEventListener('storage',reload);
 },[]);
 const rows=list.filter(s=>fields.every(({key})=>s[key].includes(String(filters[key]||'').trim())));
 function save(){
   try{
     if(JSON.stringify(stations())!==JSON.stringify(list))return warn('货站数据已更新，请刷新后重试');
     let next:Station[];
     if(draft){
       const name=draft.name.trim(),code=draft.code.trim(),address=draft.address.trim();
       if(!name||!code||!draft.region||!address)return warn('请完整填写站点名称、站点Code、类型和站点地址');
       if(!/^\d+(\.\d{1,2})?$/.test(draft.amount))return warn('装柜金额请输入非负数，最多两位小数');
       if(list.some(s=>s.id!==draft.id&&(s.name===name||s.aliases.includes(name)||s.code===code)))return warn('站点名称或站点Code已存在');
       const old=list.find(s=>s.id===draft.id);
       const aliases=old?[...new Set([...old.aliases,old.name])].filter(n=>n!==name):[];
       const item={...draft,id:draft.id||crypto.randomUUID(),name,code,address,aliases,updated:new Date().toLocaleString('sv-SE',{timeZone:'Asia/Shanghai'})};
       next=old?list.map(s=>s.id===old.id?item:s):[item,...list];
     }else{
       const active=new Map(historyRules().map(r=>[r.id,r]));
       const used=new Set([...active.values()].map(r=>r.warehouse));
       const locked=list.filter(s=>remove.includes(s.id)&&used.has(s.name));
       if(locked.length)return warn(locked.map(s=>s.name).join('、')+'已关联拖车费单价，本次未删除任何货站。');
       next=list.filter(s=>!remove.includes(s.id));
     }
     localStorage.setItem(stationKey,JSON.stringify(next));
     setList(next);select([]);close();addToast(draft?'保存成功':'删除成功','success');
   }catch{warn('操作失败，请重试')}
 }
 const columns:FinanceColumn<Station>[]=[
   {label:'站点名称',width:136,read:s=>s.name},{label:'站点Code',width:116,read:s=>s.code},
   {label:'装柜金额',width:110,read:s=>s.amount},{label:'类型',width:96,read:s=>s.region},
   {label:'站点地址',width:176,read:s=>s.address},{label:'更新时间',width:175,read:s=>s.updated},
   {label:'操作',width:110,fixed:'right',read:s=><div className="flex gap-4"><button className="rv-link" onClick={()=>edit(s)}>编辑</button><button className="text-red-600" onClick={()=>confirm([s.id])}>删除</button></div>}
 ];
 const input='block mt-1 w-full border border-slate-300 rounded px-3 py-2';
 return <main className="rv-page rf-page" aria-label="货站">
 <FinanceFilters fields={[...fields]} label="查询货站" onApply={f=>{filter(f);select([])}}/>
 <FinanceList label="货站列表" rows={rows} columns={columns} selected={ids} onSelect={select} defaultPageSize={100}
 actions={<><button className="rv-button rv-primary" onClick={()=>edit(blank)}><Plus size={14}/>新建站点</button>
 <button className="rv-button" style={{background:'#dc3535',color:'white',borderColor:'#dc3535'}} disabled={!ids.length} onClick={()=>confirm(ids)}><Trash2 size={14}/>删除</button></>}/>
 {(draft||remove.length>0)&&<ReceivableDialog title={draft?draft.id?'编辑站点':'新建站点':'删除站点'} onClose={close}>
 <form className="text-sm space-y-4" onChange={()=>warn('')} onSubmit={e=>{e.preventDefault();save()}}>
 {draft?<div className="grid grid-cols-2 gap-4">{(['name','code','amount','region','address'] as const).map((key,i)=>
 <label key={key} className={i===4?'col-span-2':''}><span className="text-red-500">* </span>{columns[i].label}
 {key==='region'?<select required className={input} value={draft.region} onChange={e=>edit({...draft,region:e.target.value})}>
 <option value="">请选择类型</option>{regions.map(r=><option key={r}>{r}</option>)}</select>:
 <input required className={input} value={draft[key]} onChange={e=>edit({...draft,[key]:e.target.value})}/>}</label>)}
 <p className="col-span-2 text-xs text-slate-500">站点名称和类型将同步到拖车费配置的拣货仓库和区域。</p></div>:
 <p>确认删除所选的 {remove.length} 个货站吗？</p>}
 {error&&<div role="alert" className="text-red-600">{error}</div>}
 <div className="rv-dialog-actions"><button type="button" className="rv-button" onClick={close}>取消</button>
 <button className="rv-button rv-primary">{draft?'保存':'确认删除'}</button></div>
 </form></ReceivableDialog>}
 </main>
}
