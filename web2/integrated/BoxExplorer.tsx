// Box-model explorer shown in the box-model topic: the classic boxExplorerMarkup()/updateBoxExplorer(), same controls,
// ranges, defaults and result text. Local to this panel; nothing is saved.
import { useState } from 'react';

const CONTROLS = [['width', 'Kenglik', 120, 80, 180], ['padding', 'Ichki bo‘shliq', 8, 0, 24], ['border', 'Chegara', 3, 0, 10], ['margin', 'Tashqi bo‘shliq', 8, 0, 24]] as const;
type Name = (typeof CONTROLS)[number][0];

export function BoxExplorer() {
  const [v, setV] = useState<Record<Name, number>>({ width: 120, padding: 8, border: 3, margin: 8 });
  const [mode, setMode] = useState<'content-box' | 'border-box'>('content-box');
  const { width, padding, border, margin } = v;
  const outer = mode === 'border-box' ? width : width + 2 * (padding + border);
  return (
    <details id="boxExplorer" className="v2-boxx">
      <summary>Quti o‘lchamlarini sinab ko‘ring</summary>
      {CONTROLS.map(([name, label, , min, max]) => (
        <label key={name}>{label} <input type="range" name={name} min={min} max={max} value={v[name]} onChange={e => setV({ ...v, [name]: +e.target.value })} /><output>{v[name] + 'px'}</output></label>
      ))}
      <label>Hisoblash usuli <select value={mode} onChange={e => setMode(e.target.value as typeof mode)}><option>content-box</option><option>border-box</option></select></label>
      <div className="box-scroll"><div className="box-margin"><div className="box-border" style={{ boxSizing: mode, width: width + 'px', padding: padding + 'px', borderWidth: border + 'px', margin: margin + 'px' }}><div>Kontent</div></div></div></div>
      <output className="box-result">{'Kontent: ' + (outer - 2 * (padding + border)) + 'px · Chegaragacha: ' + outer + 'px · Tashqi bo‘shliq bilan: ' + (outer + 2 * margin) + 'px'}</output>
    </details>
  );
}
