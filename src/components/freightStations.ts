export const stationKey='tiantu-freight-stations-v1';
export const regions=['华南','华北','西南','华东','华中'];
export type Station={id:string;name:string;code:string;amount:string;region:string;address:string;updated:string;aliases:string[]};
const source=`平湖仓|PH|700|华南|SHEN ZHEN PING HU
保定仓|BD|0|华北|BAO DING
沧州仓|CZ|0|华北|CANG ZHOU
潍坊仓|WF|0|华北|Wei Fang|27
济南仓|JN|0|华北|JI NAN
西安仓|XA|0|西南|xi an|27
合肥仓|HFC|0|华北|Hefei
南京仓|NJC|0|华北|Nanjing
金义仓|JHYW|0|华东|jinhua/yiwu
天津仓|TJC|0|华北|Tianjin|27
石家庄仓|SJZ|0|华北|Shijiazhuang|27
惠州仓|HZC|0|华南|Huizhou
南昌仓|NCC|0|华东|Nanchang|27
重庆仓|CQC|0|西南|Chongqing
成都仓|CDC|0|西南|Chengdu
绍兴仓|SX|600|华东|Shaoxing|27
杭州仓|HZ|600|华东|Hangzhou|2026-11-21 17:36:23
台州仓|TZ|600|华东|Taizhou|27
温州仓|WZ|600|华东|Wenzhou|27
连云港仓|LYG|600|华东|Lianyungang
苏州仓|SZC|600|华东|SuZhou|27
港投仓|GTC|0|华南|港投
晟诚仓|SCC|0|华南|晟诚
安速仓|ASC|0|华东|安速
金华仓|jhc|800|华南|zhejiang
郑州仓|zzc|0|华北|Zhengzhou|27
长沙仓|csc|0|华中|Changsha
武汉仓|whc|0|华中|Wuhan|27
青岛仓|qdc|0|华北|Qingdao
南城仓|ncc|0|华南|Dongguan
汕头仓|stc|0|华南|Shantou|27
福州仓|fzc|0|华南|Fuzhou
宁波仓|nbc|600|华东|Ningbo
上海仓|shc|600|华东|Shanghai
泉州仓|czc|600|华东|Quanzhou|27
佛山仓|fsc|600|华南|Foshan|2026-11-21 16:59:45
中山仓|zsc|600|华南|Zhongshan|27
厦门仓|xmc|600|华东|Xiamen
福永仓|fyc|800|华南|Shenzhen
义乌仓|ywc|600|华东|Yiwu
广州仓|gzc|700|华南|Guangzhou
塘厦仓|txc|700|华南|Dongguan|27`;
export const initialStations:Station[]=source.split('\n').map(line=>{
 const [name,code,amount,region,address,time='26']=line.split('|');
 return {id:code,name,code,amount,region,address,updated:time.length===2?'2026-11-20 14:46:'+time:time,
 aliases:name==='南城仓'?['东莞南城仓']:name==='潍坊仓'?['潍坊仓仓']:[]};
});
export function stations():Station[]{
 const saved=globalThis.localStorage?.getItem(stationKey);
 return saved?JSON.parse(saved):initialStations;
}
export function stationMap(list:Station[]){
 return new Map(list.flatMap(s=>[s.name,...s.aliases].map(n=>[n,s] as const)));
}
