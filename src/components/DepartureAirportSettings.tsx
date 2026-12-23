import { useState } from 'react';
import { departureAirportKey, departureAirports } from './departurePorts';

export default function DepartureAirportSettings() {
  const [airports, setAirports] = useState(departureAirports);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  return <form className="max-w-4xl rounded-xl border border-slate-200 bg-white p-6 text-sm" onSubmit={event=>{
    event.preventDefault();
    const airport = name.trim();
    const current = departureAirports();
    if (!airport.endsWith('机场') || airport.length > 60 || current.includes(airport)) {
      setMessage('请输入有效且未重复的机场名称');
      return;
    }
    try {
      const next = [...current,airport];
      localStorage.setItem(departureAirportKey,JSON.stringify(next));
      setAirports(next);
      setName('');
      setMessage('机场已加入原型基础配置');
    } catch {
      setMessage('保存失败，请重试');
    }
  }}>
    <h3 className="mb-3 font-semibold">提单出发地点 · 机场基础数据（原型）</h3>
    <p className="mb-3 text-slate-600">{airports.join('、')}</p>
    <label className="inline-flex items-center gap-2">机场名称
      <input className="h-8 rounded-lg border border-[#D9DEE4] px-2" value={name} maxLength={60} onChange={event=>setName(event.target.value)} />
    </label>
    <button className="rv-button rv-primary ml-2">添加机场</button>
    {message&&<p role="status" className="mt-2">{message}</p>}
  </form>;
}
