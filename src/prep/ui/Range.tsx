import { createElement } from 'react';

import { ink } from './kit';

type Props = { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; onDone: () => void };

/** Curseur du navigateur : React Native n'en a pas, et « Préparer » ne vit que sur le web. */
export function Range({ label, onChange, onDone, ...range }: Props) {
  return createElement('input', {
    type: 'range',
    'aria-label': label,
    ...range,
    onChange: (e: { target: { value: string } }) => onChange(Number(e.target.value)),
    onPointerUp: onDone,
    onKeyUp: onDone,
    onBlur: onDone,
    style: { width: '100%', margin: '2px 0', accentColor: ink.selected },
  });
}
