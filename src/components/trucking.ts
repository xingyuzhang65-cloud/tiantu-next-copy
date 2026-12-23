import type { ReceivableRow } from './receivableDetailsData';
import { receivableChargeType } from './receivableSplitFields';
import { departureAirports, departureCode, departureOptions } from './departurePorts';
import matrix from './truckingMatrix.json';

import {regions,stations,stationMap,initialStations} from './freightStations';
export {regions};
const initialMap=stationMap(initialStations);
export function warehousesFor(region:string,list=stations()){
 return list.filter(s=>!region||s.region===region).map(s=>s.name);
}
export const amountTitle = '拖车费金额（CNY）';
export const priceTitle = '拖车费单价（CNY/KG）';
export const headers = ['区域','拣货仓库','起运港',priceTitle];
export const importHeaders = headers.slice(1);
const launch = Date.parse('2026-12-01T00:00:00+08:00');
export const storage = 'tiantu-trucking-v13';
export type Input = {region?:string; warehouse:string; port:string; price:string; line?:number};
export type Rule = Input & {region:string; id:string; time:number; actor:string; action:string};
const key = (warehouse:string,port:string)=>warehouse+'::'+port;
export const seed:Rule[] = matrix.groups.flatMap(({region,names,prices})=>names.filter(w=>w!=='潍坊仓仓'&&initialMap.has(w)).flatMap(warehouse=>
 matrix.ports.flatMap((port,i)=>prices[i]==='—'?[]:[{region:initialMap.get(warehouse)!.region,warehouse:initialMap.get(warehouse)!.name,port,price:prices[i],id:key(warehouse,port),time:launch,actor:'系统初始化',action:'初始化'}])));
export function historyRules():Rule[]{
 const stored=localStorage.getItem(storage);
 const index=stationMap(stations());
 return [...seed,...(stored===null?[]:JSON.parse(stored))].map((r:Rule)=>{
   const s=index.get(r.warehouse);
   return s?{...r,warehouse:s.name,region:s.region}:r;
 });
}
export function commit(inputs:Input[],edit?:Rule){
 const index=stationMap(stations()), ports=departureOptions();
 const rules=historyRules();
 const current=new Map(rules.map(r=>[r.id,r]));
 if(edit && current.get(edit.id)?.time!==edit.time) throw Error('配置已被其他用户修改，请刷新后重试');
 // The record keeps its ID when the route changes. Only the latest version owns a route.
 const occupied=new Map(Array.from(current.values(),r=>[key(r.warehouse,r.port),r.id]));
 const original=edit && inputs.find(input=>index.get(input.warehouse)?.name===edit.warehouse && departureCode(input.port)===edit.port);
 const retained=original ?? inputs.find(input=>input.warehouse===edit?.warehouse) ?? inputs[0];
 const errors:string[]=[];
 const seen=new Set<string>();
 if(!inputs.length) throw Error('未读取到配置数据');
 const time=Math.max(Date.now(),rules.at(-1)!.time+1);
 const changes=inputs.map(input=>{
 const {price,line}=input;
 const station=index.get(input.warehouse);
 const warehouse=station?.name ?? input.warehouse;
 const region=station?.region ?? '';
 const port=departureCode(input.port);
 const route=key(warehouse,port);
 const id=edit && input===retained ? edit.id : current.has(route) ? route+'@'+time : route;
 const error=(msg:string)=>errors.push((line?'第 '+line+' 行 · ':'')+msg);
 const missing=[!station&&'拣货仓库',station&&!regions.includes(region)&&'仓库所属区域',!ports.includes(port)&&'起运港'].filter(Boolean);
 if(missing.length) error(missing.join('、')+'：请选择有效的基础配置');
 if(!/^\d+(\.\d{1,2})?$/.test(price))error('请输入非负数的拖车费单价，最多保留2位小数');
 else if(Number(price)>9999999999.99)error('拖车费单价超出允许范围');

 if(!missing.length&&(seen.has(route)||(occupied.has(route)&&occupied.get(route)!==edit?.id)))error('拣货仓库与起运港配置已存在：'+warehouse+' → '+port);
 seen.add(route);
 return {id,region,warehouse,port,price:Number(price).toFixed(2),time,actor:'演示财务',action:edit&&input===retained?'编辑':line?'导入':'新建'};
 });
 if(errors.length)throw Error(errors.join('\n'));
 const result=[...rules,...changes];
 localStorage.setItem(storage,JSON.stringify(result.slice(seed.length)));
 return result;
}
export type Cost={amount:string|null; version?:string; price?:string; weight?:string};
export function calculate(row:ReceivableRow, rules:Rule[]):Cost{
 const created=Date.parse((row.orderedAt||'').replace(' ','T')+'+08:00');
 const weight=String(row.billedWeight);
 if(receivableChargeType(row)==='尾程'||!row.billOfLadingNo?.trim()||!row.station||!row.departurePort||!(created>=launch)||!/^\d+(\.\d+)?$/.test(weight))return {amount:null};
 const port=departureCode(row.departurePort);
 const route=key(stationMap(stations()).get(row.station)?.name||row.station,port);
 const visited=new Set<string>();
 for(let i=rules.length-1;i>=0;i--){
 const r=rules[i];
 if(r.time>created||visited.has(r.id))continue;
 visited.add(r.id);
 if(key(r.warehouse,r.port)!==route)continue;
 // Air zero-price handling is awaiting business confirmation.
 if(Number(r.price)===0 && (port.endsWith('机场') || departureAirports().includes(port)))return {amount:null};
 const scale=10n**BigInt(weight.split('.')[1]?.length??0);
 const cents=(BigInt(weight.replace('.',''))*BigInt(r.price.replace('.',''))+scale/2n)/scale;
 return {amount:String(cents/100n)+'.'+String(cents%100n).padStart(2,'0'),price:r.price,weight,version:r.id+'@'+r.time};
 }
 return {amount:null};
}
