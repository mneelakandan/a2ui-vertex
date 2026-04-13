import { useState } from 'react';
import { resolveText } from '../lib/engine.js';
import { useA2UI } from '../hooks/useA2UI.jsx';

// ─── Root surface renderer ────────────────────────────────────────────────────
export function A2UISurface({ surfaceId }) {
  const { sm } = useA2UI();
  const [surf, setSurf] = useState(() => sm.get(surfaceId));

  // Re-render when surface updates
  useState(() => sm.subscribe(() => setSurf({ ...sm.get(surfaceId) })));

  if (!surf?.root) return (
    <div className="flex items-center gap-2 text-text-dim text-sm p-6">
      <span className="w-2 h-2 rounded-full bg-accent animate-pulse-dot" />
      Waiting for agent response...
    </div>
  );

  return (
    <div className="a2ui-surface-wrap">
      <A2UINode id={surf.root} surfaceId={surfaceId} components={surf.components} />
    </div>
  );
}

// ─── Component dispatcher ─────────────────────────────────────────────────────
function A2UINode({ id, surfaceId, components }) {
  const def = components?.[id];
  if (!def?.component) return null;
  const type = typeof def.component === 'string' ? def.component : Object.keys(def.component)[0];
  const props = typeof def.component === 'string' ? {} : def.component[type];
  const ctx = { surfaceId, components };

  const map = {
    Text: A2Text, Button: A2Button, TextField: A2TextField,
    DateTimeInput: A2DateTime, Card: A2Card, Row: A2Row,
    Column: A2Column, Divider: A2Divider, Badge: A2Badge,
    Select: A2Select, Checkbox: A2Checkbox, Slider: A2Slider,
    List: A2List, Image: A2Image,
  };
  const Comp = map[type];
  return Comp
    ? <Comp id={id} props={props} {...ctx} />
    : <span className="text-xs font-mono text-amber-400 border border-amber-500/30 rounded px-2 py-0.5">?{type}</span>;
}

function Children({ ids = [], surfaceId, components }) {
  return ids.map(id => <A2UINode key={id} id={id} surfaceId={surfaceId} components={components} />);
}

// ─── Text ─────────────────────────────────────────────────────────────────────
function A2Text({ props }) {
  const text = resolveText(props?.text);
  const hint = props?.usageHint || 'body';
  const styles = {
    h1:      'font-display text-2xl font-700 text-text',
    h2:      'font-display text-xl font-600 text-text',
    h3:      'font-display text-lg font-600 text-text',
    label:   'font-body text-[11px] font-500 uppercase tracking-widest text-text-dim',
    body:    'font-body text-sm text-text-dim leading-relaxed',
    caption: 'font-body text-xs text-muted',
  };
  const Tag = { h1:'h1', h2:'h2', h3:'h3' }[hint] || 'p';
  return <Tag className={styles[hint] || styles.body}>{text}</Tag>;
}

// ─── Button ───────────────────────────────────────────────────────────────────
function A2Button({ id, props, surfaceId, components }) {
  const { dispatchAction } = useA2UI();
  const action = props?.action;
  const variant = props?.variant || 'primary';
  const onClick = () => action && dispatchAction({ actionName: action.name, surfaceId, payload: action.payload });

  const v = {
    primary:   'bg-accent hover:bg-accent-lite text-white border border-accent/30 shadow-lg shadow-accent/15',
    secondary: 'bg-transparent border border-border text-text hover:bg-white/5',
    ghost:     'bg-transparent text-text-dim hover:text-text border border-transparent hover:border-border',
    danger:    'bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-500/20',
  };

  return (
    <button onClick={onClick} className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-body font-500 transition-all duration-150 cursor-pointer ${v[variant]||v.primary}`}>
      {props?.child
        ? <A2UINode id={props.child} surfaceId={surfaceId} components={components} />
        : (props?.label || 'Button')}
    </button>
  );
}

// ─── TextField ────────────────────────────────────────────────────────────────
function A2TextField({ id, props, surfaceId }) {
  const { dm } = useA2UI();
  const label = resolveText(props?.label);
  const placeholder = resolveText(props?.placeholder);
  const path = props?.value?.path;
  const [val, setVal] = useState(() => path ? dm.get(surfaceId, path) ?? '' : '');

  return (
    <div className="flex flex-col gap-1.5">
      {label && <label className="font-body text-[11px] font-500 uppercase tracking-widest text-text-dim">{label}</label>}
      <input
        value={val}
        onChange={e => { setVal(e.target.value); if(path) dm.update(surfaceId, path, e.target.value); }}
        placeholder={placeholder}
        className="bg-surface border border-border rounded-lg px-3 py-2 text-sm font-body text-text placeholder-muted focus:outline-none focus:border-accent/50 focus:ring-1 focus:ring-accent/20 transition-all"
      />
    </div>
  );
}

// ─── DateTimeInput ────────────────────────────────────────────────────────────
function A2DateTime({ id, props, surfaceId }) {
  const { dm } = useA2UI();
  const label = resolveText(props?.label);
  const path = props?.value?.path;
  const enableDate = props?.enableDate !== false;
  const enableTime = props?.enableTime !== false;
  const type = enableDate && enableTime ? 'datetime-local' : enableDate ? 'date' : 'time';
  const [val, setVal] = useState(() => path ? dm.get(surfaceId, path) ?? '' : '');

  return (
    <div className="flex flex-col gap-1.5">
      {label && <label className="font-body text-[11px] font-500 uppercase tracking-widest text-text-dim">{label}</label>}
      <input type={type} value={val}
        onChange={e => { setVal(e.target.value); if(path) dm.update(surfaceId, path, e.target.value); }}
        className="bg-surface border border-border rounded-lg px-3 py-2 text-sm font-body text-text focus:outline-none focus:border-accent/50 transition-all [color-scheme:dark]"
      />
    </div>
  );
}

// ─── Card ─────────────────────────────────────────────────────────────────────
function A2Card({ props, surfaceId, components }) {
  const children = props?.children || [];
  return (
    <div className="bg-card border border-border rounded-xl p-5 flex flex-col gap-4">
      <Children ids={children} surfaceId={surfaceId} components={components} />
    </div>
  );
}

// ─── Row / Column ─────────────────────────────────────────────────────────────
function A2Row({ props, surfaceId, components }) {
  const children = props?.children || [];
  const gap = props?.gap ?? 3;
  return (
    <div className={`flex flex-row flex-wrap items-center gap-${gap}`}>
      <Children ids={children} surfaceId={surfaceId} components={components} />
    </div>
  );
}
function A2Column({ props, surfaceId, components }) {
  const children = props?.children || [];
  const gap = props?.gap ?? 4;
  return (
    <div className={`flex flex-col gap-${gap}`}>
      <Children ids={children} surfaceId={surfaceId} components={components} />
    </div>
  );
}

// ─── Divider ──────────────────────────────────────────────────────────────────
function A2Divider() { return <hr className="border-border" />; }

// ─── Badge ────────────────────────────────────────────────────────────────────
function A2Badge({ props }) {
  const label = resolveText(props?.label);
  const color = props?.color || 'default';
  const cls = {
    default: 'bg-white/5 text-text-dim border-border',
    success: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
    warning: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
    error:   'bg-red-500/10 text-red-400 border-red-500/30',
    info:    'bg-accent/10 text-accent-lite border-accent/30',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-mono font-500 border ${cls[color]||cls.default}`}>{label}</span>
  );
}

// ─── Select ───────────────────────────────────────────────────────────────────
function A2Select({ id, props, surfaceId }) {
  const { dm } = useA2UI();
  const label = resolveText(props?.label);
  const path = props?.value?.path;
  const options = props?.options || [];
  const [val, setVal] = useState(() => path ? dm.get(surfaceId, path) ?? '' : '');

  return (
    <div className="flex flex-col gap-1.5">
      {label && <label className="font-body text-[11px] font-500 uppercase tracking-widest text-text-dim">{label}</label>}
      <select value={val}
        onChange={e => { setVal(e.target.value); if(path) dm.update(surfaceId, path, e.target.value); }}
        className="bg-surface border border-border rounded-lg px-3 py-2 text-sm font-body text-text focus:outline-none focus:border-accent/50 transition-all"
      >
        <option value="">Select...</option>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

// ─── Checkbox ─────────────────────────────────────────────────────────────────
function A2Checkbox({ id, props, surfaceId }) {
  const { dm } = useA2UI();
  const label = resolveText(props?.label);
  const path = props?.value?.path;
  const [checked, setChecked] = useState(() => path ? !!dm.get(surfaceId, path) : false);
  return (
    <label className="flex items-center gap-2.5 cursor-pointer">
      <input type="checkbox" checked={checked}
        onChange={e => { setChecked(e.target.checked); if(path) dm.update(surfaceId, path, e.target.checked); }}
        className="w-4 h-4 rounded accent-accent"
      />
      <span className="font-body text-sm text-text">{label}</span>
    </label>
  );
}

// ─── Slider ───────────────────────────────────────────────────────────────────
function A2Slider({ id, props, surfaceId }) {
  const { dm } = useA2UI();
  const label = resolveText(props?.label);
  const min = props?.min ?? 0; const max = props?.max ?? 100;
  const path = props?.value?.path;
  const [val, setVal] = useState(() => path ? dm.get(surfaceId, path) ?? min : min);
  return (
    <div className="flex flex-col gap-2">
      {label && (
        <div className="flex justify-between">
          <span className="font-body text-[11px] font-500 uppercase tracking-widest text-text-dim">{label}</span>
          <span className="font-mono text-xs text-accent-lite">{val}</span>
        </div>
      )}
      <input type="range" min={min} max={max} value={val}
        onChange={e => { const n=Number(e.target.value); setVal(n); if(path) dm.update(surfaceId, path, n); }}
        className="w-full accent-accent"
      />
    </div>
  );
}

// ─── List ─────────────────────────────────────────────────────────────────────
function A2List({ props }) {
  const items = props?.items || [];
  return (
    <ul className="flex flex-col gap-1.5">
      {items.map((item,i) => (
        <li key={i} className="flex items-start gap-2 text-sm font-body text-text-dim">
          <span className="text-accent mt-0.5 shrink-0">▸</span>
          <span>{resolveText(item)}</span>
        </li>
      ))}
    </ul>
  );
}

// ─── Image ────────────────────────────────────────────────────────────────────
function A2Image({ props }) {
  return (
    <div className="rounded-lg overflow-hidden border border-border">
      <img src={resolveText(props?.src)} alt={resolveText(props?.alt)} className="w-full object-cover" />
    </div>
  );
}
