// Interactive drawer extracted from the supplied jiayou-oms.html prototype (V1.1).
import { privateAddress } from './waybillWarehouseCodes';

const warehouseCodes = ['YYZ9', 'XYY1', 'XYY4', 'YHM1', 'VAN01', 'TOR01'];
const destinations = Object.fromEntries([...warehouseCodes, privateAddress].map(code => [code, code]));
const needsAddress = code => code === privateAddress;

export function mountJiaYouPrototype(root, initialBill, onClose) {
  const events = new AbortController();
  const listen = (name, handler) => root.addEventListener(name, handler, { signal: events.signal });
  const $=id=>root.querySelector('#'+CSS.escape(id)), q=s=>root.querySelector(s), all=s=>[...root.querySelectorAll(s)];
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const paths={x:'M5 5l14 14M5 19L19 5',book:'M12 6Q8 3 2 5v15q6-2 10 0 4-2 10 0V5q-6-2-10 1v14',settings:'M3 6h6m4 0h8M3 18h11m4 0h3M3 12h2m4 0h12M9 4v4h4V4zM5 10v4h4v-4zM14 16v4h4v-4z',list:'M4 4h16v16H4zM4 9h16m-16 5h16M10 9v11',doc:'M8 5H5v16h14V5h-3M8 3h8v4H8zM9 12h6m-6 4h6',check:'M3 3h18v18H3zM7 12l3 3 7-7',send:'M21 3L3 10l8 3 3 8 7-18zm-10 10L21 3',warn:'M12 8v5m0 3v.1M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',down:'M6 9l6 6 6-6',up:'M6 15l6-6 6 6',pin:'M3 12h5m8 0h5M12 3v5m0 8v5M19 12a7 7 0 1 1-14 0 7 7 0 0 1 14 0'};
  const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
  const btn=(a,t,c='link',attr='')=>'<button type="button" data-act="'+a+'" class="'+c+'" '+attr+'>'+t+'</button>';
  const methods={truck:'卡车派送',pickup:'客户自提',express:'快递派送',storage:'海外存仓',single:'一件代发'};
  const ports={van:'温哥华 VAN',prr:'鲁珀特港 PRR',cal:'卡尔加里 CAL',edm:'埃德蒙顿 EDM',sas:'萨斯喀彻温 SAS',reg:'里贾纳 REG',wpg:'温尼伯 WPG',tor:'多伦多 TOR',mon:'蒙特利尔 MTR',hal:'哈利法克斯 HAL'};
  const carriers={cos:'COSCO 中远海运',msc:'MSC 地中海航运',one:'ONE 海洋网联',evg:'EMC 长荣海运'};
  const yn={yes:'是',no:'否'}, types={SEA:'海运预报',US_CA:'美转加预报'},payers={CUSTOMER:'贵方自付',PREPAID_BY_US:'佳邮代付'};
  const transits={Vancouver:'温哥华 Vancouver','Prince Rupert':'鲁珀特港 Prince Rupert',Montreal:'蒙特利尔 Montreal',Halifax:'哈利法克斯 Halifax',Others:'其他 Others'};
  const containers={'20GP':'20GP','40GP':'40GP','40HQ':'40HQ','45HQ':'45HQ'},loadings={FCL:'整柜（FCL）'};
  // 天图柜型 → 佳邮柜型：一一对应直接映射（天图 45GP 对应佳邮 45HQ；40HC/45HC 为历史写法）
  const containerMap={'20GP':'20GP','40GP':'40GP','40HQ':'40HQ','40HC':'40HQ','45GP':'45HQ','45HC':'45HQ'};
  const steps={CUSTOMS:'清关',PICKUP:'提柜',DEVANNING:'拆柜',DELIVERY:'派送'};
  const customs=()=>h.operationSteps.includes('CUSTOMS');
  const direct=()=>isSea()&&h.operationSteps.includes('DELIVERY')&&!h.operationSteps.includes('DEVANNING');
  const findValue=(dict,value)=>Object.keys(dict).find(k=>dict[k]===value)||'';
  const scenarios={ok:'两阶段成功',fail:'拆柜计划首次失败',forecast:'预报失败（422）',timeout:'预报超时，待核对',duplicate:'重复提单（409）',state:'计划状态受限（409）',token:'认证过期（401）',deny:'权限或白名单受限（403）',missing:'柜型为空',unknown:'柜型未映射',empty:'无关联运单',dict:'字典获取失败'};
  const stateKey='jy-demo-oms-v11', noteKey='jy-notes-v11-us-ca-totals';
  function read(k,f){try{return JSON.parse(localStorage.getItem(k))||f}catch{return f}}
  function save(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}
  let beforeEmpty;
  let saved=read(stateKey,{}), bill,h,lines,mode,more,dirty,busy,errors,rec,review,editing,anchor;
  let operationsOpen=false;
  // 派送方式仅保留两类代码自动映射，不再根据仓库代码 TTHWC / CA01 识别
  const autoDelivery={'Truck-Amazon-CA':'truck',UPS:'express','UPS-CA':'express'};
  const mapping=code=>autoDelivery[code]?[autoDelivery[code]]:[];
  function sample(b){
  const inputs=[
   ['Truck-Amazon-CA','','YYZ9','安大略省','布兰普顿','L6Y 5Z5','李安','018-555-0101','斯蒂尔斯大道 16 号','FBA9CA001','CA-1001','箱唛 A01-A120'],
   ['UPS','',privateAddress,'卑诗省','列治文','V6X 1A1','陈珊','018-555-0102','河滨路 28 号','','CA-1002',''],
   ['UPS-CA','','VAN01','卑诗省','温哥华','V5K 0A1','王凯','018-555-0103','港湾路 38 号','','CA-1003',''],
   ['Truck-Other-CA','','TOR01','安大略省','多伦多','M5V 2T6','林静','018-555-0104','国王西街 20 号','','CA-1004',''],
   ['Other-CA','',privateAddress,'安大略省','渥太华','K1A 0A9','赵明','018-555-0105','枫叶街 56 号','','CA-1005',''],
   ['Truck-Walmart-CA','',privateAddress,'魁北克省','蒙特利尔','H2Y 1C6','刘佳','018-555-0106','圣保罗街 68 号','','CA-1006','']];
  const split=(v,p)=>{const a=[.22,.13,.28,.15,.12].map(r=>Math.round(v*r*10**p));a.push(Math.round(v*10**p)-a.reduce((x,y)=>x+y));return a.map(x=>(x/10**p).toFixed(p))};
  const boxes=split(b.boxes,0),wt=split(b.actual,2),vol=split(b.volume,2);
  return inputs.map(([code,wh,destination,provinceState,city,deliveryZip,receiverName,receiverPhone,addressDetail,fbaNo,poNo,remark],i)=>{
   const hits=mapping(code);
   return {code,wh,hits,manual:false,waybillNo:'TT-MOCK-00'+(i+1),deliveryMethod:hits.length===1?hits[0]:'',boxCount:boxes[i],weight:wt[i],volume:vol[i],destination,provinceState,city,deliveryZip,receiverName,receiverPhone,addressDetail,receiverEmail:i===5?'liu@demo.ca':'',fbaNo,poNo,remark}
  })
  }
  function systemData(){
   const mappedType=mode==='missing'||mode==='unknown'?'':containerMap[bill.containerType]||'';
   return {
     orderType:'SEA',operationSteps:Object.keys(steps),loadingType:'FCL',isTransit:'',transitPort:'',ersService:'',ersPayer:'',customsTickets:'',
     customerRefNo:'TT-'+bill.bill,mblNo:bill.bill,containerNo:bill.container||'',containerType:mappedType,
     carrier:Object.keys(carriers).find(k=>carriers[k].split(' ')[0]===bill.carrierCode)||'',
     destPort:findValue(ports,bill.destPort),totalBoxCount:bill.boxes?String(bill.boxes):'',
     weight:bill.actual?Number(bill.actual).toFixed(2):'',volume:bill.volume?Number(bill.volume).toFixed(2):'',
     bookingNo:bill.bookingNo||'',hblNos:(bill.hblNos||[]).join('，'),remark:bill.remark||'',etd:bill.etd||'',eta:bill.eta||'',transitEta:''
   }
  }
  function reset(){
   beforeEmpty=null;
   operationsOpen=false;
   mode='ok';
   h=systemData();
   lines=bill.boxes?sample(bill):[];more=false;dirty=false;errors={};rec={status:'new',log:[]};
  }
  function open(b){
   bill=b;busy=review=editing=false;anchor=1;reset();
   const old=saved[b.bill];if(old){({rec,h,lines}=structuredClone(old));more=!!(h.hblNos||h.bookingNo)}
   if(old){
    for(const row of lines){
     if(/^PA\/(DL|PU)-/.test(row.destination))row.destination=privateAddress;
     else if(!Object.hasOwn(destinations,row.destination))row.destination='';
    }
   }
   root.innerHTML='<div class="mask"><div role="dialog" aria-modal="true" aria-label="佳邮国际下单" class="drawer"><div class="head"><h1>佳邮国际下单－'+esc(b.bill)+'</h1><span class="demo">模拟环境 · V1.1</span><div class="right row">'+btn('scene',icon('settings')+'模拟场景')+btn('notes',icon('book')+'原型说明')+'<i class="sep"></i>'+btn('close',icon('x'),'icon','aria-label="关闭抽屉"')+'</div></div><div class="body"><section id="forecast"><div class="bar"><div class="title">'+icon('doc')+'预报信息</div>'+btn('more','')+btn('restore','重新带入提单')+'<span class="legend"><i></i>天图带入，可修改</span><div class="row right" id="ops"></div></div><div class="form" id="fields"></div></section><div id="msg" class="notice" aria-live="polite"></div><section class="detail" id="detail"><div class="bar"><div class="title">'+icon('list')+'运单明细</div><span class="sep"></span><div class="tabs" id="tabs"></div><span class="right muted tips">重量单位 KG　体积单位 CBM</span></div><div class="grid"><table><colgroup><col style="width:4%"><col style="width:13%"><col style="width:16%"><col style="width:14%"><col style="width:34%"><col style="width:19%"></colgroup><thead><tr><th>序号</th><th>运单号</th><th><i>*</i> 派送方式</th><th>件数 / 重量 / 体积</th><th><i>*</i> 目的地及收件信息</th><th>其他信息</th></tr></thead><tbody id="rows"></tbody></table></div><footer id="summary"></footer></section></div></div></div>';
   render();q('.drawer').tabIndex=-1;q('.drawer').focus({preventScroll:true})
  };
  const opts=(dict,v,ph)=>'<option value="">'+ph+'</option>'+Object.entries(dict).map(([k,t])=>'<option value="'+k+'" '+(v===k?'selected':'')+'>'+t+'</option>').join('');
  const locked=()=>rec.status!=='new';
  const frozen=()=>busy||['success','unknown','blocked','duplicate'].includes(rec.status);
  const destPorts=()=>h.orderType==='US_CA'?{...ports,la:'洛杉矶 LA'}:ports;
  const isSea=()=>h.orderType==='SEA', transit=()=>isSea()&&h.isTransit==='yes',ers=()=>transit()&&h.ersService==='yes';
  function err(id){return errors[id]?' aria-invalid="true" title="'+esc(errors[id])+'"':''}
  function field(id,label,required=true,dict=null,ph=''){
   const v=h[id],off=locked()||busy||id==='weight'||id==='volume',dd=mode==='dict'&&[containers,carriers,transits,loadings].includes(dict)||mode==='dict'&&id==='destPort';
   const attr=' id="'+id+'" data-key="'+id+'" aria-label="'+label+'" '+(required?'aria-required="true" ':'')+err(id)+' class="'+(errors[id]?'error ':'')+(!v?'empty':'')+'" ';
   const html=dict?'<select '+attr+(off||dd?'disabled':'')+'>'+opts(dd?{}:dict,v,dd?'字典不可用':ph||'请选择')+'</select>':id==='remark'?'<textarea '+attr+(off?'readonly':'')+' rows="3" placeholder="'+esc(ph)+'">'+esc(v)+'</textarea>':'<input '+attr+' type="text" '+(off?'readonly':'')+' value="'+esc(v)+'" placeholder="'+esc(ph)+'">';
   const auto=['containerType','destPort','carrier','mblNo','containerNo','totalBoxCount','weight','volume'].includes(id)&&v&&systemData()[id]===v;
   return '<label class="field'+(id==='remark'?' remarkField':'')+(auto?' sourced':'')+'"><span class="'+(required?'req':'')+'">'+label+'</span><div>'+html+(id==='remark'?'<span class="counter">'+v.length+'/500</span>':'')+'</div></label>'
  }
  function operations(){
   const disabled=locked()||busy;
   const selected=h.operationSteps.map(key=>steps[key]).filter(Boolean).join('、');
   const checkboxes=Object.entries(steps).map(([key,name])=>'<label><input type="checkbox" data-step="'+key+'" '+(h.operationSteps.includes(key)?'checked':'')+'>'+name+'</label>').join('');
   return '<div class="field opField"><span class="req" id="operationsLabel">操作类型</span><div class="opSelect"><button type="button" id="operationSteps" class="opToggle '+(errors.operationSteps?'error ':'')+(!selected?'empty':'')+'" aria-label="操作类型" aria-controls="operationsOptions" aria-expanded="'+(operationsOpen&&!disabled)+'" data-act="operations" '+err('operationSteps')+(disabled?'disabled':'')+'><span>'+(selected||'请选择操作类型')+'</span>'+icon('down')+'</button><div id="operationsOptions" class="opSet" role="group" aria-labelledby="operationsLabel" '+(operationsOpen&&!disabled?'':'hidden')+'>'+checkboxes+'</div></div></div>'
  }
  function setOperationsOpen(open){
   operationsOpen=open;
   $('operationSteps')?.setAttribute('aria-expanded',String(open));
   const options=$('operationsOptions');
   if(options)options.hidden=!open;
  }
  function form(){
   const us=h.orderType==='US_CA',sea=isSea(),tr=transit();
   q('[data-act=more]').innerHTML=(more?'收起选填':'更多选填')+icon(more?'up':'down');
   q('[data-act=restore]').disabled=busy||locked();
   const route=sea?field('isTransit','是否中转',true,yn,'请选择是否中转'):'';
   const extra=tr?'<div class="dependent">'+field('transitPort','中转港',true,transits,'请选择中转港')+field('ersService','ERS 服务',true,yn,'是否需要 ERS 服务')+(ers()?field('ersPayer','ERS 付款方',true,payers,'请选择付款方'):'<span class="placeholder-note">'+(h.ersService==='no'?'无需填写 ERS 付款方':'需要 ERS 服务时，请选择付款方。')+'</span>')+'</div>':'';
   const explain=direct()?'仅选派送、不选拆柜属于整柜直送。当前仅支持拆柜计划，请调整操作类型。':'';
   $('fields').innerHTML=
   field('orderType','订单类型',true,types,'请选择订单类型')+operations()+(customs()?field('customsTickets','清关票数',true,null,'请输入实际票数'):'')+
   field('loadingType',us?'货物类型':'装柜类型',true,loadings,'请选择')+field('containerNo','柜号',true,null,'请输入柜号')+field('containerType','柜型',true,containers,'请选择柜型')+
   field('carrier','船司',true,carriers,'请选择船司')+field('mblNo','MBL 提单号',true,null,'请输入提单号')+field('destPort',us?'目的地':'终到港',true,destPorts(),us?'请选择目的地':'请选择终到港')+
   route+
   extra+(explain?'<div class="form-info caution">'+icon('warn')+explain+'</div>':'')+
   field('totalBoxCount','总箱数',true,null,'请输入总箱数')+
   (us?field('volume','总体积（CBM）',true,null,'提单未带入')+field('weight','总重量（KG）',true,null,'提单未带入'):'')+
   (more?'<div class="more">'+(sea?field('hblNos','HBL 提单号',false,null,'多个单号用逗号分隔'):'')+field('bookingNo','订舱号',false,null,'请输入订舱号')+'</div>':'')+
   field('remark','备注',false,null,'请输入备注');
  }
  const addrKeys={receiverName:'收件人',receiverPhone:'联系电话',provinceState:'省份',city:'城市',addressDetail:'详细地址',deliveryZip:'邮编'};
  function controls(r,i){
   const pa=needsAddress(r.destination),k='l'+i+'-';
   function input(key,title,req=false,cl='',ph=title){
   const id=k+key;
   const readOnly=key==='waybillNo'||frozen();
   return '<input data-i="'+i+'" data-key="'+key+'" id="'+id+'" aria-label="第'+(i+1)+'行'+title+'" '+err(id)+' '+(readOnly?'readonly':'')+' class="'+cl+(errors[id]?' error':'')+(req?' necessary':'')+'" value="'+esc(r[key])+'" placeholder="'+(req?'* ':'')+esc(ph)+'" '+(errors[id]?'':'title="'+esc(title+(req?'（必填）':'')+' · '+r[key])+'"')+'>'
   }
   const row=(key,title,required=false)=>'<label class="inline"><span class="'+(required?'req':'')+'">'+title+'</span>'+input(key,title,false,'',key==='fbaNo'?'FBA 编号':title)+'</label>';
   const id=k+'deliveryMethod',m=r.deliveryMethod;
   const destinationId=k+'destination';
   const destination='<select id="'+destinationId+'" data-i="'+i+'" data-key="destination" aria-label="第'+(i+1)+'行目的地" aria-required="true" '+err(destinationId)+' class="'+(r.destination?'':'empty ')+(errors[destinationId]?'error':'')+'" '+(frozen()?'disabled':'')+'>'+opts(destinations,r.destination,'请选择目的地')+'</select>';
   const status=m?r.manual?'人工选择':'系统带入':r.manual?'已清空':'未匹配';
   return '<td>'+(i+1)+'</td><td><div class="wb">'+input('waybillNo','运单号')+'</div><div class="source">'+esc(r.code)+(r.wh?'<br>仓库 '+esc(r.wh):'')+'</div></td><td><select id="'+id+'" data-i="'+i+'" data-key="deliveryMethod" aria-label="第'+(i+1)+'行派送方式" '+err(id)+' class="'+(m?'':'empty unselectedSelect ')+(errors[id]?'error':'')+'" '+(frozen()||mode==='dict'?'disabled':'')+'>'+opts(mode==='dict'?{}:methods,m,mode==='dict'?'字典不可用':'请选择派送方式')+'</select><div class="status '+(!m?'unselected':r.manual?'manual':'')+'">'+status+'</div></td><td><div class="stack metric">'+row('boxCount','件数',true)+row('weight','重量')+row('volume','体积')+'</div></td>'+
   '<td><div class="addr">'+destination+input('provinceState','省份',pa)+input('city','城市',pa)+input('receiverName','收件人',pa)+input('receiverPhone','联系电话',pa)+input('receiverEmail','邮箱',false,'',m==='pickup'?'建议填写邮箱':'邮箱')+input('addressDetail','详细地址',pa,'span')+input('deliveryZip','邮编',pa)+'</div></td><td><div class="stack">'+row('fbaNo','FBA')+row('poNo','PO#')+row('remark','箱唛标签说明')+'</div></td>'
  }
  function summary(){
   const count=lines.filter(r=>!r.deliveryMethod).length;
   $('tabs').innerHTML=btn('all','全部 ('+lines.length+')','on');
   const sum=(k,n)=>lines.reduce((t,r)=>t+(Number(r[k])||0),0).toLocaleString('en-US',{minimumFractionDigits:n,maximumFractionDigits:Math.max(n,3)});
   $('summary').innerHTML='<span>合计 <strong>'+lines.length+'</strong> 票运单</span><span class="sep"></span><span><strong>'+sum('boxCount',0)+'</strong> 件</span><span><strong>'+sum('weight',2)+'</strong> KG</span><span><strong>'+sum('volume',2)+'</strong> CBM</span><span class="right"></span>'+(count?btn('locate',icon('pin')+'定位待选运单'):'<span class="status manual" style="margin:0">派送方式已选齐</span>');
  }
  function table(){
   $('rows').innerHTML=lines.map((r,i)=>'<tr id="tr'+i+'">'+controls(r,i)+'</tr>').join('')||'<tr><td class="emptyrow" colspan="6">当前提单无可推送运单</td></tr>';
   summary()
  }
  function ops(){
   $('ops').innerHTML=(rec.log.length?btn('log','推送记录'):'')+btn(rec.status==='unknown'?'check':'submit',busy?'处理中…':({partial:'补传拆柜计划',success:'已推送',unknown:'核对结果',duplicate:'已存在订单',blocked:'状态受限'})[rec.status]||icon('send')+'推送下单','primary',busy||frozen()&&rec.status!=='unknown'?'disabled':'')+btn('close','关闭','',busy?'disabled':'');
   q('[data-act=scene]').disabled=busy;q('[aria-label="关闭抽屉"]').disabled=busy
  }
  function notify(text='',cls='bad',actions=''){
   $('msg').className='notice '+cls;
   $('msg').innerHTML=text?icon('warn')+'<span>'+esc(text)+'</span><div class="right row">'+actions+'</div>':''
  }
  function render(){
   form();table();ops();
   if(busy)return;
   if(rec.status==='success')notify('推送下单成功　 OMS 订单号 '+rec.no+'　预报待确收，拆柜计划已上传。','good',btn('log','查看记录'));
   else if(rec.status==='partial')notify('部分成功 · '+rec.no+' 预报已创建，'+rec.reason+'。仅补传整份拆柜计划。','',btn('log','查看记录'));
   else if(rec.status==='unknown')notify('预报请求超时，结果未确认。请先用 '+h.customerRefNo+' 核对订单。','',btn('check','核对结果'));
   else if(rec.status==='blocked'||rec.status==='duplicate')notify(rec.reason+'　'+rec.no,'bad',btn('log','查看记录'));
   else if(mode!=='ok')notify(mode==='dict'?'佳邮国际字典获取失败，请重试':'模拟场景 · '+scenarios[mode],mode==='dict'?'bad':'neutral',btn(mode==='dict'?'retryDict':'scene',mode==='dict'?'重试':'切换场景'));
   else notify()
  }
  function validate(){
   errors={};let firstMethod='';
   const fail=(id,text)=>{errors[id]=text};
   const integer=v=>/^[0-9]+$/.test(v)&&Number.isSafeInteger(+v)&&+v>0;
   const decimal=(v,d=false)=>!v||((d?/^\d+(\.\d{1,2})?$/:/^\d+(\.\d+)?$/).test(v)&&Number.isFinite(+v));
   if(!locked()){
   for(const [k,name,dict] of [['orderType','订单类型',types],['carrier','船司',carriers],['destPort',h.orderType==='US_CA'?'目的地':'终到港',destPorts()],...(isSea()?[['isTransit','是否中转',yn]]:[]),...(transit()?[['transitPort','中转港',transits],['ersService','ERS 服务',yn]]:[]),...(ers()?[['ersPayer','ERS 付款方',payers]]:[])]){
   if(!Object.hasOwn(dict,h[k]))fail(k,'请选择'+name)
   }
   if(!h.containerNo.trim())fail('containerNo','请补充柜号');
   if(!containers[h.containerType])fail('containerType',mode==='unknown'?'柜型未映射，请选择柜型':'请选择柜型');
   if(!h.operationSteps.length||h.operationSteps.some(s=>!steps[s]))fail('operationSteps','请至少勾选一项操作类型');
   if(direct())fail('operationSteps','本次不支持整柜直送，请调整派送或拆柜选项');
   if(!loadings[h.loadingType])fail('loadingType',h.orderType==='US_CA'?'请选择货物类型':'请选择装柜类型');
   if(!h.mblNo.trim())fail('mblNo','请补充提单号');
   if(customs()&&!integer(h.customsTickets))fail('customsTickets','清关票数必须是大于或等于 1 的整数');
   if(!integer(h.totalBoxCount))fail('totalBoxCount','总箱数必须是大于或等于 1 的整数');
   const invalidSystemFields=[];
   if(!h.customerRefNo||h.customerRefNo.length>64)invalidSystemFields.push('客户唯一单号');
   for(const [key,label] of [['weight','总重量'],['volume','总体积']]){
    if(h.orderType==='US_CA'&&(!h[key]||!decimal(h[key],true)))fail(key,'提单'+label+'缺失或格式无效，请核对源提单后重新带入');
    else if(!decimal(h[key],true))invalidSystemFields.push(label);
   }
   if(invalidSystemFields.length)fail('forecast','提单的'+invalidSystemFields.join('、')+'缺失或格式无效，请核对源提单后重新带入');
   if(h.remark.length>500)fail('remark','预报备注不能超过 500 个字符');
   }
   lines.forEach((r,i)=>{
   const k='l'+i+'-',m=r.deliveryMethod,d=r.destination.trim(),bad=(key,msg)=>fail(k+key,'第 '+(i+1)+' 行 · '+msg);
   if(!Object.hasOwn(methods,m)){bad('deliveryMethod','请完善运单派送方式后再提交');firstMethod||=k+'deliveryMethod'}
   if(!r.waybillNo.trim()&&!r.fbaNo.trim())bad('fbaNo','运单号或 FBA 编号至少填写一项');
   if(!integer(r.boxCount))bad('boxCount','件数须为大于或等于 1 的整数');
   for(const a of ['weight','volume'])if(!decimal(r[a]))bad(a,'请填写有效的'+(a==='weight'?'重量':'体积'));
   if(!Object.hasOwn(destinations,d))bad('destination','请选择仓库代码或私人地址');
   if(needsAddress(d))for(const [key,t] of Object.entries(addrKeys))if(!r[key].trim())bad(key,'私人地址请补充'+t);
   for(const [key,max,t] of [['fbaNo',64,'FBA 编号'],['poNo',64,'PO#'],['waybillNo',64,'运单号']])if(r[key].length>max)bad(key,t+' 不能超过 '+max+' 个字符');
   if(r.receiverEmail){
   const mails=r.receiverEmail.split(/[;,，；]/).map(x=>x.trim());
   if(mails.length>10||r.receiverEmail.length>512||mails.some(x=>x.length>128||!/^\S+@[^\s@]+\.[^\s@]+$/.test(x)))bad('receiverEmail','请检查邮箱格式。最多 10 个，每个限 128 字符，合计限 512 字符')
   }
   });
   return firstMethod||Object.keys(errors)[0]
  }
  function focusField(id){
   const el=id==='forecast'?q('[data-act=restore]'):$(id);if(!el)return;
   el.scrollIntoView({block:'center',inline:'nearest'});el.focus({preventScroll:true});flash(el.closest('tr')||el.closest('label'))
  }
  function showErrors(id){
   const keys=Object.keys(errors);
   if(!keys.length){if(!locked())notify();else if(rec.status==='partial')notify('预报已创建，确认明细后请补传拆柜计划。','');return}
   if(!errors[id])id=keys[0];
   const msg=id.endsWith('deliveryMethod')?'请完善运单派送方式后再提交':errors[id];
   notify(msg+'　共 '+keys.length+' 处待完善','bad',keys.length>1?btn('next','下一处 ›','','data-id="'+id+'"'):'')
  }
  function submit(){
   if(frozen())return;
   if(mode==='dict')return render();
   if(!lines.length)return notify('当前提单无可推送运单');
   let id=validate();
   if(['unknown','missing'].includes(mode)&&errors.containerType)id='containerType';
   if(id){form();table();showErrors(id);focusField(id);return}
   const partial=locked();
   const totals=!partial&&h.orderType==='US_CA'?'<p>总体积　'+esc(h.volume)+' CBM　　总重量　'+esc(h.weight)+' KG</p>':'';
   modal(partial?'确认补传拆柜计划':'确认推送下单','<p>提单号　<strong>'+esc(h.mblNo)+'</strong></p><p>'+esc(types[h.orderType])+' · '+esc(carriers[h.carrier])+' · '+esc(destPorts()[h.destPort])+'</p>'+totals+'<p>操作　'+h.operationSteps.map(k=>steps[k]).join('、')+(customs()?'（清关 '+esc(h.customsTickets)+' 票）':'')+'</p><p>共 '+lines.length+' 条运单明细。</p><p class="muted">'+(partial?'将覆盖订单 '+esc(rec.no)+' 的整份拆柜计划，不会重新创建预报。':'将先创建预报，再上传整份拆柜计划。')+'仅本地模拟，不发送真实订单。</p>',btn('cancel','取消','')+btn('confirm',partial?'确认补传':'确认推送','primary'))
  }
  function forecast(){
   const p={customerRefNo:h.customerRefNo,orderType:h.orderType,operationSteps:[...h.operationSteps],loadingType:h.loadingType,containerNo:h.containerNo.trim(),containerType:h.containerType,carrier:carriers[h.carrier],mblNo:h.mblNo.trim(),destPort:destPorts()[h.destPort],totalBoxCount:+h.totalBoxCount};
   if(customs())p.customsTickets=+h.customsTickets;
   if(h.bookingNo.trim())p.bookingNo=h.bookingNo.trim();
   if(isSea()&&h.hblNos.trim())p.hblNos=h.hblNos.split(/[,，;；]/).map(v=>v.trim()).filter(Boolean);
   const eta=transit()?h.transitEta:h.eta;
   for(const k of ['weight','volume'])if(h[k])p[k]=+Number(h[k]).toFixed(2);
   if(h.etd)p.etd=h.etd;if(eta)p.eta=eta+':00+08:00';if(h.remark)p.remark=h.remark;
   if(isSea())p.isTransit=transit();
   if(transit()){p.transitPort=h.transitPort;p.ersService=ers()}
   if(ers())p.ersPayer=h.ersPayer;
   return p
  }
  function plan(){
   return {lines:lines.map(({code,wh,hits,manual,...r})=>{
   for(const k of ['boxCount','weight','volume'])if(r[k])r[k]=Number(r[k]);
   r.destination=r.destination.trim();r.deliveryMethod=methods[r.deliveryMethod];r.waybillNo=r.waybillNo.trim();
   r.remark=r.remark.trim();
   if(r.receiverEmail)r.receiverEmail=r.receiverEmail.split(/[;,，；]/).map(x=>x.trim()).join('；');
   return Object.fromEntries(Object.entries(r).filter(([k,v])=>v!==''))
   })}
  }
  function log(t){rec.log.push(new Date().toLocaleTimeString('zh-CN')+'　'+t)}
  function persist(){
   dirty=false;
   saved[bill.bill]=structuredClone({h,lines,rec});save(stateKey,saved)
  }
  const wait=()=>new Promise(resolve=>setTimeout(resolve,650));
  async function run(check=false){
   if(busy)return;
   busy=true;render();
   const no='JY-MOCK-'+h.mblNo.replace(/[^A-Za-z0-9]/g,'');
   if(!locked()||check){
   rec.forecast=forecast();
   notify(check?'正在按客户唯一单号核对预报…':'1 / 2　正在创建'+types[h.orderType]+'…','neutral');await wait();
   if (events.signal.aborted) return;
   if(check){log('按 '+h.customerRefNo+' 核对，已找到原预报');rec.no=no;rec.status='partial';rec.reason='拆柜计划尚未上传';busy=false;persist();return render()}
   if(['forecast','token','deny'].includes(mode)){
   const t=({forecast:'422 · 船司与当前航线不匹配，请重新选择船司',token:'401 · 刷新令牌后认证仍失败，请联系管理员',deny:'403 · 无操作权限或 IP 未加入白名单'})[mode];
   log('预报失败　'+t);busy=false;if(mode==='forecast')errors.carrier=t;
   mode='ok';render();notify(t);if(errors.carrier)focusField('carrier');return
   }
   if(mode==='timeout'){rec.status='unknown';log('预报超时，结果未确认');busy=false;persist();return render()}
   rec.no=no;
   if(mode==='duplicate'){rec.status='duplicate';rec.reason='409 · 柜号和提单号重复，已核对到现有订单，未重新创建。';log(rec.reason);busy=false;persist();return render()}
   rec.status='partial';rec.reason='拆柜计划待上传';log('预报已创建 · SUBMITTED（待确收）');persist()
   }
   notify('2 / 2　正在上传 '+lines.length+' 条拆柜计划…','neutral');
   rec.plan=plan();await wait();
   if (events.signal.aborted) return;
   if(mode==='fail'){rec.status='partial';rec.reason='拆柜计划上传失败（模拟网络中断）';log(rec.reason);mode='ok'}
   else if(mode==='state'){rec.status='blocked';rec.reason='409 · 订单状态不允许覆盖拆柜计划，已停止重试。';log(rec.reason)}
   else{rec.status='success';log('拆柜计划上传成功 · '+lines.length+' 条')}
   busy=false;persist();render()
  }
  function modal(t,html,actions=''){
   dismiss();
   q('.drawer').insertAdjacentHTML('beforeend','<div class="shade"><div class="modal" role="dialog" aria-modal="true"><div class="head">'+t+'<div class="right">'+btn('cancel',icon('x'),'icon','aria-label="关闭对话框"')+'</div></div><div class="content">'+html+'</div><div class="actions">'+(actions||btn('cancel','知道了','primary'))+'</div></div></div>');
   q('.drawer>.body').inert=true;q('.drawer>.head').inert=true;if(q('.notes'))q('.notes').inert=true;
   q('.modal button').focus()
  }
  function dismiss(){q('.shade')?.remove();all('.drawer>.body,.drawer>.head,.notes').forEach(e=>e.inert=false)}
  function close(){
   if(busy)return;
   if(dirty)return modal('放弃本次编辑？','关闭后未提交的修改将丢失。已创建的模拟订单会保留。',btn('cancel','继续编辑','')+btn('discard','放弃并关闭','primary'));
   onClose()
  }
  function scene(){
   modal('模拟场景','<p class="muted">仅用于原型演示，操作不会写入天图或佳邮。</p>'+(locked()?'<p>当前已有推送记录，可重置本提单后重新演示。</p>':'<label class="field"><span>场景</span><div><select id="scenario">'+opts(scenarios,mode,'请选择')+'</select></div></label><p><label class="inline"><input type="checkbox" id="complete" style="width:15px;height:15px"> 填入可推送样例（海运直航、3 票清关）</label></p><p class="muted">勾选后将替换当前表单与明细。取消勾选可保留编辑并切换模拟结果。</p>'),btn('reset','重置本提单','')+(locked()?btn('cancel','返回','primary'):btn('apply','应用场景','primary')))
  }
  function apply(){
   const val=$('scenario').value||'ok',fill=$('complete').checked;
   if(fill){
   reset();Object.assign(h,{orderType:'SEA',loadingType:'FCL',operationSteps:Object.keys(steps),destPort:'van',carrier:'cos',customsTickets:'3',isTransit:'no'});
   if(lines.length)for(const i of [3,4,5])if(lines[i]&&!lines[i].deliveryMethod){lines[i].deliveryMethod=i===5?'pickup':'truck';lines[i].manual=true}
   dirty=true
   }
   mode=val;errors={};
   h.containerType=systemData().containerType;
   if(mode==='empty'){if(lines.length)beforeEmpty=lines;lines=[]}else if(!lines.length&&bill.boxes)lines=beforeEmpty||sample(bill);
   dismiss();render()
  }
  function showLog(){
   modal('推送记录 · 本地模拟','<p>客户唯一单号　'+esc(h.customerRefNo)+'</p><p>OMS 订单号　'+esc(rec.no||'尚未确认')+'</p><hr>'+rec.log.map(l=>'<p>'+esc(l)+'</p>').join('')+'<details><summary style="cursor:pointer;color:#0759b6">查看模拟报文</summary><p class="muted">字典值均为模拟标识，仅演示字段联动及提交范围。</p><pre>'+esc(JSON.stringify({forecast:rec.forecast,unloadingPlan:rec.plan},null,2))+'</pre></details>')
  }
  const notes=[
   ['下单入口与预报信息','在提单列表勾选一张海运提单，点击「推送下单 → 佳邮国际下单」。操作类型下拉多选，默认勾选清关、提柜、拆柜、派送。选中清关时显示清关票数，必填且须为正整数。取消清关后隐藏并清空票数，报文不包含此字段。装柜类型默认整柜。柜号、柜型、MBL 提单号、总箱数由提单带出。柜型为下拉选择，按天图与佳邮柜型一一对应直接映射自动带入（20GP→20GP、40GP→40GP、40HQ→40HQ、45GP→45HQ），可手动修改；未带入时需选择后才能推送。客户唯一单号由系统生成并隐藏。海运预报隐藏总体积和总重量。备注为多行文本框，支持上下滚动查看完整内容，内容随预报备注推送；字符上限暂按 500，最终以接口确认为准。海运仅有派送而无拆柜时属于整柜直送，本期不支持。','forecast'],
   ['中转与 ERS','订单类型默认为海运预报，可切换为美转加预报。海运（含美国海运）必须手选是否中转。选是后中转港和 ERS 服务必填，需要 ERS 时付款方必填。预报表单隐藏 ETD 和 ETA（含中转港及终到港）。选否不传中转港、ERS 和付款方。美转加支持洛杉矶。选择美转加预报时，系统只读显示提单体积和实重，推送时将总体积（volume，CBM）和总重量（weight，KG）作为数字写入预报报文，保留两位小数。任一项缺失或格式无效时，提示核对源提单并重新带入，阻止推送。美转加不提交海运中转字段。','orderType'],
   ['派送方式映射','仅保留两类自动映射：Truck-Amazon-CA → 卡车派送，UPS / UPS-CA → 快递派送；不再根据仓库代码 TTHWC、CA01 识别海外存仓及一件代发。第 4–6 行（Truck-Other-CA、Other-CA、Truck-Walmart-CA）未匹配，留空并以红色标示，由客服手动选择；未选择派送方式时不能推送。','l4-deliveryMethod'],
   ['目的地及收件信息','所有派送方式共用同一组目的地选项，必选仓库代码或私人地址。切换派送方式时保留已选目的地。选择私人地址时须填写收件人、电话、省份、城市、详细地址和邮编。每行箱唛标签说明选填，留空时不提交。扣货、贴面单在佳邮 OMS 的特殊指令中处理。','l5-destination'],
   ['两阶段推送','可在「模拟场景」填入可推送样例。校验通过后人工确认，先创建预报，再上传整表。部分成功只补传计划，超时先核对结果。推送记录可查看模拟报文。重置仅清除本提单的模拟记录。','ops'],
   ['待确认 1–4 · 原型暂定','① 字典、柜型、权限及渠道映射仅本地模拟。② 按单张提单、全量明细演示，无明细拦截。③ 运单明细中的运单号由系统带入，仅可查看和复制。总体积和总重量只读。提交前其他可见业务字段允许修改，不回写源数据。客户唯一单号由系统生成。④ 按一运单一行，汇总取提单。','l0-waybillNo'],
   ['待确认 5–8 · 原型暂定','⑤ 美转加的目的地对应 destPort，预报表单隐藏 ISF 申请且无需校验。⑥ 存仓和代发使用模拟仓库代码，正式格式待确认。私人地址校验完整地址，邮箱演示支持逗号或分号。⑦ 关闭需确认放弃修改。⑧ 唯一单号按提单模拟，结果存于当前浏览器，重试入口及正式幂等规则待确认。','detail']
  ];
  const defaults=notes.map(n=>n[1]);
  let copy=read(noteKey,read('jy-notes-v11-waybill-readonly',read('jy-notes-v11',defaults)));
  copy[1]=copy[1]?.replace(/^海运（含美国海运）必须手选是否中转。/,'订单类型默认为海运预报，可切换为美转加预报。海运（含美国海运）必须手选是否中转。');
  copy[5]=copy[5]?.replace('提交前除客户唯一单号外的可见业务字段允许修改','运单明细中的运单号由系统带入，仅可查看和复制。提交前其他可见业务字段允许修改');
  if(copy[3]?.startsWith('目的地与系统运单的仓库代码共用')||copy[3]?.startsWith('先选择派送方式，再选择目的地。'))copy[3]=defaults[3];
  if(copy[0]?.includes('柜型按字典映射后只读'))copy[0]=defaults[0];
  if(copy[0]?.includes('预报体积、重量和客户唯一单号隐藏，由系统取值。海运仅有派送')&&!copy[0].includes('备注为多行文本框'))copy[0]=defaults[0];
  if(copy[0]?.includes('区域加大并支持上下滚动'))copy[0]=defaults[0];
  if(copy[2]?.includes('仓库 TTHWC → 海外存仓'))copy[2]=defaults[2];
  if(copy[5]?.includes('提交前除柜型外'))copy[5]=defaults[5];
  copy[0]=copy[0]?.replace('预报体积、重量和客户唯一单号隐藏，由系统取值。','客户唯一单号由系统生成并隐藏。海运预报隐藏总体积和总重量。');
  copy[1]=copy[1]?.replace('美转加支持洛杉矶，报文所需重量与体积由提单带入，不提交海运中转字段。','美转加支持洛杉矶。选择美转加预报时，系统只读显示提单体积和实重，推送时将总体积（volume，CBM）和总重量（weight，KG）作为数字写入预报报文，保留两位小数。任一项缺失或格式无效时，提示核对源提单并重新带入，阻止推送。美转加不提交海运中转字段。');
  copy[5]=copy[5]?.replace('仅可查看和复制。提交前其他可见业务字段允许修改','仅可查看和复制。总体积和总重量只读。提交前其他可见业务字段允许修改');
  function notesPanel(){
   q('.mask').classList.toggle('review',review);q('.notes')?.remove();
   if(!review)return;
   q('.mask').insertAdjacentHTML('beforeend','<aside class="notes"><div class="head"><h1>原型说明</h1><div class="right row">'+(editing?btn('cancelEdit','取消')+btn('save','保存','primary'):btn('edit','编辑说明'))+btn('notes',icon('x'),'icon','aria-label="隐藏说明"')+'</div></div><div class="content"><p class="muted">本期仅处理佳邮推单，包含模拟预报及拆柜计划。运踪与附件流程列入二期。</p><div class="muted" id="noteinfo">V1.1 · 佳邮截图及 API §3.2、§4.1　点击左侧字段可定位说明</div>'+notes.map(([t,s,id],i)=>'<div id="note'+i+'" class="note"><div class="row"><b>0'+(i+1)+'　'+t+'</b>'+btn('jump',icon('pin')+'定位','link right','data-n="'+i+'"')+'</div>'+(editing?'<textarea>'+esc(copy[i])+'</textarea>':'<p>'+esc(copy[i])+'</p>')+'</div>').join('')+'</div></aside>');
   highlight(anchor)
  }
  function highlight(n){
   anchor=n;if(!review||editing)return;
   all('.note').forEach(x=>x.classList.toggle('active',x.id==='note'+n));$('note'+n)?.scrollIntoView({block:'nearest'})
  }
  function flash(el){if(el){el.classList.remove('flash');void el.offsetWidth;el.classList.add('flash');setTimeout(()=>el.classList.remove('flash'),1600)}}
  function jump(n){
   const el=$(notes[n][2])||$('detail');el.scrollIntoView({block:'center',inline:'nearest'});flash(el);highlight(n)
  }
  function locate(){
   const i=lines.findIndex(r=>!r.deliveryMethod);
   if(i!==-1)focusField('l'+i+'-deliveryMethod')
  }
  listen('click',e=>{
   if(operationsOpen&&!e.target.closest('.opField'))setOperationsOpen(false);
   const t=e.target.closest('button');
   if(!t){
   if(e.target===q('.mask')&&!q('.shade'))close();
   else if(e.target.closest('#fields'))highlight(['orderType','volume','weight','isTransit','ersService','ersPayer','transitPort','destPort'].includes(e.target.id)?1:0);
   else if(e.target.closest('.wb'))highlight(5);
   else if(e.target.closest('#detail'))highlight(e.target.closest('.addr')?3:2);
   return
   }
   const a=t.dataset.act;
   if(busy&&a!=='log')return;
   switch(a){
   case 'operations':setOperationsOpen(!operationsOpen);break;
   case 'notes':review=!review;editing=false;notesPanel();break;
   case 'edit':editing=true;notesPanel();break;
   case 'save':copy=all('.note textarea').map(t=>t.value);editing=false;notesPanel();$('noteinfo').textContent=save(noteKey,copy)?'说明已保存到当前浏览器':'说明仅保留到本次页面关闭';break;
   case 'cancelEdit':editing=false;notesPanel();break;
   case 'jump':jump(+t.dataset.n);break;
   case 'scene':scene();break;
   case 'apply':apply();break;
   case 'retryDict':mode='ok';render();break;
   case 'reset':modal('重置本提单？','将清除当前提单的模拟推送记录及本次编辑。',btn('cancel','取消','')+btn('clear','确认重置','primary'));break;
   case 'clear':delete saved[bill.bill];save(stateKey,saved);dismiss();reset();render();break;
   case 'close':close();break;
   case 'discard':dirty=false;close();break;
   case 'cancel':dismiss();break;
   case 'restore':modal('重新带入提单？','将恢复天图提单的柜号、柜型、船司、MBL 提单号、终到港、总箱数、重量和体积。手动选择的操作类型、中转信息和运单明细不变。',btn('cancel','取消','')+btn('restoreConfirmed','确认带入','primary'));break;
   case 'restoreConfirmed':{const initial=systemData();for(const k of ['containerNo','containerType','carrier','mblNo','destPort','totalBoxCount','weight','volume','customerRefNo'])h[k]=initial[k];dirty=true;dismiss();if(Object.keys(errors).length){validate();showErrors()}form();table();break}
   case 'more':more=!more;form();break;
   case 'all':table();q('.grid').scrollTop=0;break;
   case 'locate':locate();break;
   case 'submit':highlight(4);submit();break;
   case 'confirm':dismiss();run();break;
   case 'check':run(true);break;
   case 'log':showLog();break;
   case 'next':{const keys=Object.keys(errors),id=keys[(keys.indexOf(t.dataset.id)+1)%keys.length];table();showErrors(id);focusField(id);break}
   }
  });
  listen('input',e=>{
   const t=e.target,{key:k,i,step}=t.dataset;
   if(busy||k==='waybillNo'||(i===undefined&&(k==='weight'||k==='volume')))return;
   if(step){
     h.operationSteps=Object.keys(steps).filter(s=>s===step?t.checked:h.operationSteps.includes(s));dirty=true;
     if(!customs())h.customsTickets='';
     const had=Object.keys(errors).length>0;
     if(had){validate();showErrors();table()}
     form();q('[data-step="'+step+'"]').focus({preventScroll:true});return
   }
   if(!k)return;
   const obj=i===undefined?h:lines[+i];
   obj[k]=t.value;dirty=true;
   const had=Object.keys(errors).length>0;
   delete errors[t.id];t.classList.remove('error');t.removeAttribute('aria-invalid');
   if(i===undefined){
   t.closest('.field')?.classList.toggle('sourced',!!t.value&&systemData()[k]===t.value);
   if(k==='remark')q('.counter').textContent=h.remark.length+'/500';
   if(t.tagName==='SELECT'){
   if(k==='orderType'&&!Object.hasOwn(destPorts(),h.destPort))h.destPort='';
   if(k==='orderType'){
     h.isTransit='';
   }
   if(!transit()){h.transitPort='';h.ersService='';h.transitEta=''}
   if(!ers())h.ersPayer='';

   if(had){validate();table()}form();$(k)?.focus({preventScroll:true})
   }
   }else{
   if(k==='deliveryMethod'){
   obj.manual=true;
   if(had){validate();form()}
   table();
   }else{
   if(k==='destination'){
   const pa=needsAddress(t.value);
   t.classList.toggle('empty',!t.value);
   if(had)validate();
   for(const [key,name] of Object.entries(addrKeys)){
   const inp=$('l'+i+'-'+key);inp.placeholder=(pa?'* ':'')+name;inp.classList.toggle('necessary',pa)
   if(had){
    inp.classList.toggle('error',!!errors[inp.id]);
    if(errors[inp.id])inp.setAttribute('aria-invalid','true');
    else inp.removeAttribute('aria-invalid');
   }
   }
   }
   if(['boxCount','weight','volume'].includes(k))summary()
   }
   }
   if(had)showErrors()
  });
  function rowHint(t){
   const tip=q('.tips');if(!tip)return;
   const key=t.dataset.key,i=t.dataset.i;
   if(i===undefined){tip.classList.remove('fieldtip');tip.textContent='重量单位 KG　体积单位 CBM';return}
   const r=lines[+i],pa=needsAddress(r.destination);
   const hint=key==='destination'?'请选择仓库代码或私人地址':({weight:'KG',volume:'CBM',receiverEmail:'最多 10 个，模拟支持逗号或分号分隔',deliveryMethod:'请按实际派送方式确认，未匹配需手动选择',boxCount:'必填，正整数',remark:'选填，仅填写箱唛标签说明'})[key]||(key in addrKeys&&pa?'私人地址必填':'');
   tip.classList.add('fieldtip');tip.textContent=t.getAttribute('aria-label')+(hint?' · '+hint:'')
  }
  listen('focusin',e=>rowHint(e.target));
  listen('focusout',()=>{if(q('.drawer'))rowHint(root)});
  listen('keydown',e=>{
   if(!root.firstChild||busy||e.key!=='Escape')return;
   e.preventDefault();
   if(operationsOpen){setOperationsOpen(false);$('operationSteps').focus();return}
   if(q('.shade'))dismiss();
   else if(review){review=false;notesPanel()}
   else close()
  });
  open(initialBill);
  return () => { events.abort(); root.replaceChildren(); };
}
