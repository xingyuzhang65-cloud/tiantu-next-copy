import { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { Waybill } from '../types';
import './NiuKuOrderDrawer.css';
import './XiaoYunOrderDrawer.css';

type OrderRow = {
  id: number;
  waybill: string;
  method: string;
  pieces: string;
  weight: string;
  volume: string;
  city: string;
  state: string;
  zip: string;
  recipient: string;
  phone: string;
  email: string;
  warehouse: string;
  address1: string;
  address2: string;
  fba: string;
  po: string;
  note: string;
};

const methods = ['Truck-TIKTOK', 'Truck-Other', 'Truck-Amazon'];
const destinations = [
  { city:'Port Reading', state:'NJ', zip:'07064', warehouse:'FC14_EWR4' },
  { city:'Carteret', state:'NJ', zip:'07008', warehouse:'NJ01' },
  { city:'Lansing', state:'MI', zip:'48917', warehouse:'IMI1' },
  { city:'Baltimore', state:'MD', zip:'21219', warehouse:'DCA6' },
  { city:'Logan Township', state:'NJ', zip:'08085', warehouse:'TEB3' },
  { city:'Linden', state:'NJ', zip:'07036', warehouse:'FC29_EWR6' },
];

const blankRow = (id: number): OrderRow => ({
  id, waybill:'', method:'', pieces:'', weight:'', volume:'', city:'', state:'', zip:'',
  recipient:'', phone:'', email:'', warehouse:'', address1:'', address2:'', fba:'', po:'', note:'',
});
const demoQuantities = [
  [5, '33.68','0.555'], [51,'632.36','5.759'], [643,'6791.90','36.070'], [6,'70.20','0.414'],
  [30,'301.14','2.676'], [4,'87.53','0.358'], [191,'1733.13','13.715'], [35,'425.90','4.260'],
] as const;

function initialRows(bill: string, waybills: Waybill[]): OrderRow[] {
  if (waybills.length) return waybills.map((waybill,id)=>({
    ...blankRow(id), waybill:waybill.id, pieces:String(waybill.packagesCount), city:waybill.city??'',
    state:waybill.state??'', zip:waybill.zipCode, recipient:waybill.consignee??'', phone:waybill.phone??'',
    email:waybill.email??'', warehouse:waybill.warehouseCode??'', address1:waybill.address1??'',
    address2:waybill.address2??'', fba:waybill.fbaCode, po:waybill.poNumber??'',
  }));
  if (bill!=='950805741') return [];
  return demoQuantities.map(([pieces,weight,volume],id)=>{
    const destination = destinations[[0,1,2,3,0,4,5,1][id]];
    return {
      ...blankRow(id), ...destination, waybill:`DEMO-XO-${String(id+1).padStart(3,'0')}`,
      method:methods[[0,1,2,2,0,2,0,1][id]], pieces:String(pieces), weight, volume,
      recipient:destination.warehouse, fba:id%3===1?'':`DEMO-FBA-${id+1}`, po:`DEMO-PO-${id+1}`,
    };
  });
}

const numbers = [['pieces','件数','1'],['weight','重量','0.01'],['volume','体积','0.001']] as const;
const placeFields = [['city','城市'],['state','州'],['zip','邮编'],['recipient','收件人'],['phone','联系电话'],['email','邮箱']] as const;
const otherFields = [['fba','FBA单号'],['po','PO Number'],['note','备注']] as const;

export default function XiaoYunOrderDrawer({bill,container,waybills,onClose,onSubmit}:{
  bill:string; container:string; waybills:Waybill[]; onClose:()=>void; onSubmit:(count:number)=>void;
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const titleId=useId();
  const [containerNo,setContainerNo]=useState(container);
  const [containerType,setContainerType]=useState('40HC');
  const [carrier,setCarrier]=useState(bill==='950805741'?'COSCO':'');
  const [eta,setEta]=useState(bill==='950805741'?'2027-01-23':'');
  const [remark,setRemark]=useState('');
  const [chassis,setChassis]=useState('');
  const [rows,setRows]=useState(()=>initialRows(bill,waybills));
  const [error,setError]=useState('');
  const nextId=useRef(rows.length);

  useEffect(()=>{ dialog.current?.showModal(); },[]);

  function changeRow(id:number,key:Exclude<keyof OrderRow,'id'>,value:string) {
    setRows(current=>current.map(row=>row.id===id?{...row,[key]:value}:row));
    setError('');
  }

  function addRow() {
    const row=blankRow(nextId.current++);
    setRows(current=>[...current,row]);
    setError('');
    requestAnimationFrame(()=>dialog.current?.querySelector<HTMLInputElement>(`[data-waybill-input="${row.id}"]`)?.focus());
  }

  return <dialog ref={dialog} className="xiaoyun-drawer niuku-drawer" aria-labelledby={titleId} onCancel={event=>{event.preventDefault();onClose();}}>
    <form className="xiaoyun-layout" onSubmit={event=>{
      event.preventDefault();
      if (!containerNo.trim()) {setError('请输入柜号');return;}
      if (!rows.length) {setError('请至少增加一条运单');return;}
      if (rows.some(row=>!row.waybill.trim())) {setError('请填写运单号');return;}
      onSubmit(rows.length);
    }}>
      <header className="niuku-header flex shrink-0 items-center justify-between">
        <h2 id={titleId} className="flex items-center gap-2 text-sm font-bold"><span className="niuku-title-mark"/>推送晓运下单-{bill}</h2>
        <button type="button" className="niuku-close" aria-label="关闭抽屉" onClick={onClose}><X size={16}/></button>
      </header>
      <div className="xiaoyun-toolbar">
        <button type="button" className="niuku-btn niuku-btn-primary" onClick={addRow}>增加</button>
        <div className="flex gap-2">
          <button type="submit" className="niuku-btn niuku-btn-primary">推送下单</button>
          <button type="button" className="niuku-btn niuku-btn-secondary" onClick={onClose}>关闭</button>
        </div>
      </div>
      <section className="xiaoyun-inbound" aria-label="入库信息">
        <h3 className="niuku-section-title">入库信息</h3>
        <div className="xiaoyun-inbound-grid">
          <label className="niuku-field"><span className="niuku-label"><span className="niuku-required">*</span>柜号</span><input required value={containerNo} onChange={event=>setContainerNo(event.target.value)} className="niuku-input"/></label>
          <label className="niuku-field"><span className="niuku-label">柜型</span><select value={containerType} onChange={event=>setContainerType(event.target.value)} className="niuku-input">
            {['20GP','40GP','40HC','45HC'].map(option=><option key={option}>{option}</option>)}</select></label>
          <label className="niuku-field"><span className="niuku-label">船司代码</span><select value={carrier} onChange={event=>setCarrier(event.target.value)} className="niuku-input">
            <option value="">请选择船司</option>{['COSCO','OOCL','ONE','MSK','MSC','HMM'].map(option=><option key={option}>{option}</option>)}</select></label>
          <label className="niuku-field"><span className="niuku-label">提单到达时间</span><input type="date" value={eta} onChange={event=>setEta(event.target.value)} className="niuku-input"/></label>
          <label className="niuku-field niuku-note-field"><span className="niuku-label">备注</span><span className="niuku-note-control">
            <textarea value={remark} maxLength={200} placeholder="请输入内容" className="niuku-input" onChange={event=>setRemark(event.target.value)}/>
            <span className="niuku-note-count">{remark.length}/200</span></span></label>
          <fieldset aria-label="是否带托架" className="niuku-field">
            <legend className="sr-only">是否带托架</legend><span className="niuku-label" aria-hidden="true"><span className="niuku-required">*</span>是否带托架</span>
            <span className="niuku-radio-group">{['是','否'].map(option=><label key={option} className="niuku-radio">
              <input type="radio" name="xiaoyun-chassis" value={option} required checked={chassis===option} onChange={()=>setChassis(option)}/>{option}
            </label>)}</span>
          </fieldset>
        </div>
      </section>
      {error&&<p className="xiaoyun-error" role="alert">{error}</p>}
      <div className="xiaoyun-table-scroll">
        <table className="xiaoyun-table" aria-label="派送明细">
          <colgroup>{[40,155,155,200,355,240,70].map((width,index)=><col key={index} style={{width}}/>)}</colgroup>
          <thead><tr>{['#','运单号','派送方式','件数/重量/体积','目的地','其他信息','操作'].map(heading=><th key={heading} scope="col">{heading}</th>)}</tr></thead>
          <tbody>
            {rows.map((row,index)=><tr key={row.id}>
              <td>{index+1}</td>
              <td><input data-waybill-input={row.id} aria-label={`第 ${index+1} 行运单号`} className="niuku-input" placeholder="运单号" value={row.waybill} onChange={event=>changeRow(row.id,'waybill',event.target.value)}/></td>
              <td><select aria-label={`第 ${index+1} 行派送方式`} className="niuku-input" value={row.method} onChange={event=>changeRow(row.id,'method',event.target.value)}>
                <option value="">请选择</option>{methods.map(method=><option key={method}>{method}</option>)}</select></td>
              <td><div className="xiaoyun-stack">{numbers.map(([key,label,step])=><label key={key} className="xiaoyun-inline">{label}:
                <input aria-label={`第 ${index+1} 行${label}`} type="number" min="0" step={step} className="niuku-input" value={row[key]} onChange={event=>changeRow(row.id,key,event.target.value)}/>
              </label>)}</div></td>
              <td><div className="xiaoyun-destination">
                {placeFields.map(([key,label])=><input key={key} aria-label={`第 ${index+1} 行${label}`} className="niuku-input" placeholder={label} value={row[key]} onChange={event=>changeRow(row.id,key,event.target.value)}/>)}
                <select aria-label={`第 ${index+1} 行目的仓`} className="niuku-input" value={row.warehouse} onChange={event=>changeRow(row.id,'warehouse',event.target.value)}>
                  <option value="">目的仓</option>{[...new Set([...destinations.map(item=>item.warehouse),row.warehouse].filter(Boolean))].map(item=><option key={item}>{item}</option>)}
                </select>
                {(['address1','address2'] as const).map((key,i)=><input key={key} aria-label={`第 ${index+1} 行地址${i+1}`} className="niuku-input" placeholder={i===0?'地址一':'地址二'} value={row[key]} onChange={event=>changeRow(row.id,key,event.target.value)}/>)}
              </div></td>
              <td><div className="xiaoyun-stack">{otherFields.map(([key,label])=><label key={key} className="xiaoyun-inline">{label}:
                <input aria-label={`第 ${index+1} 行${label}`} className="niuku-input" placeholder={label} value={row[key]} onChange={event=>changeRow(row.id,key,event.target.value)}/>
              </label>)}</div></td>
              <td><button type="button" aria-label={`删除第 ${index+1} 行`} className="text-red-600 hover:underline" onClick={()=>{setRows(current=>current.filter(item=>item.id!==row.id));setError('');}}>删除</button></td>
            </tr>)}
            {!rows.length&&<tr><td colSpan={7} className="py-6 text-center text-slate-500">暂无运单，请点击「增加」</td></tr>}
          </tbody>
        </table>
      </div>
    </form>
  </dialog>;
}
