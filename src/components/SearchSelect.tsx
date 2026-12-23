import { useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export default function SearchSelect({ label, options, value, onChange, placeholder = '请选择' }: {
  label: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const listId = useId();
  const list = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState<string | null>(null);
  const [active, setActive] = useState(-1);
  const open = query !== null;
  const text = query?.trim().toLowerCase() ?? '';
  const matching = options.filter(option => option.toLowerCase().includes(text));
  const choices = !text && value ? ['', ...matching] : matching;

  function close() {
    setQuery(null);
    setActive(-1);
  }

  function choose(option: string) {
    onChange(option);
    close();
  }

  return <div className="relative min-w-0">
    <input
      type="text"
      role="combobox"
      autoComplete="off"
      aria-label={label}
      aria-autocomplete="list"
      aria-expanded={open}
      aria-controls={open ? listId : undefined}
      aria-activedescendant={open && active >= 0 && active < choices.length ? listId+'-'+active : undefined}
      placeholder={open ? value || '搜索'+label : placeholder}
      value={query ?? value}
      className="h-[30px] w-full min-w-0 rounded-[3px] border border-[#d6deea] bg-white px-2"
      style={{paddingRight:30}}
      onFocus={()=>setQuery('')}
      onClick={()=>{if (!open) setQuery('');}}
      onBlur={close}
      onChange={event=>{setQuery(event.target.value);setActive(-1);}}
      onKeyDown={event=>{
        if (event.nativeEvent.isComposing) return;
        if (event.key==='Escape' && open) {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
        if (event.key==='ArrowDown' || event.key==='ArrowUp') {
          event.preventDefault();
          if (!open) setQuery('');
          if (!choices.length) return;
          const next = event.key==='ArrowDown' ? Math.min(active+1,choices.length-1) : active<0 ? choices.length-1 : Math.max(active-1,0);
          setActive(next);
          requestAnimationFrame(()=>list.current?.children[next]?.scrollIntoView({block:'nearest'}));
        }
        if (event.key==='Enter' && open) {
          event.preventDefault();
          const option = choices[active] ?? matching.find(candidate=>candidate.toLowerCase()===text);
          if (option !== undefined) choose(option);
        }
      }}
    />
    <ChevronDown size={14} aria-hidden="true" className="pointer-events-none absolute right-2 top-2 text-slate-500" />
    {open && <div id={listId} ref={list} role="listbox" aria-label={label}
      className="absolute inset-x-0 top-full z-30 mt-1 max-h-52 overflow-auto rounded border border-[#d6deea] bg-white py-1 text-left shadow-lg">
      {choices.length ? choices.map((option,index)=><div
        key={option}
        id={listId+'-'+index}
        role="option"
        aria-selected={option===value}
        onMouseDown={event=>event.preventDefault()}
        onClick={()=>choose(option)}
        className={'cursor-pointer px-2 py-1.5 hover:bg-blue-50 '+(active===index||option===value?'bg-[#E5F0FD] text-[#206BCC]':'')}
      >{option||'清除选择'}</div>) : <p role="status" className="px-2 py-1.5 text-slate-500">未找到匹配项</p>}
    </div>}
  </div>;
}
