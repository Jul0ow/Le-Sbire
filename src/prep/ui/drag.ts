import type { GestureResponderEvent } from 'react-native';

import { font, ink } from './kit';

/** En dessous, c'est un clic. */
const THRESHOLD = 5;

type Options = {
  /** Texte qui suit la souris. */
  label: string;
  /** Une zone peut refuser ce qu'on porte. */
  accept?: (zone: string) => boolean;
  onOver: (zone: string | null) => void;
  onDrop: (zone: string) => void;
};

let dragging = false;
/** Échap doit alors annuler le glisser, et rien d'autre. */
export const isDragging = () => dragging;

/** Zones de dépôt : `web({ dataSet: { drop: 'tile:3' } })`. */
const zoneAt = (x: number, y: number) =>
  document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop]')?.dataset.drop ?? null;

function makeGhost(text: string) {
  const el = document.createElement('div');
  el.textContent = text;
  el.setAttribute('aria-hidden', 'true');
  Object.assign(el.style, {
    position: 'fixed', left: '0', top: '0', zIndex: '1000', pointerEvents: 'none', padding: '6px 12px', borderRadius: '4px',
    font: `17px ${font.title}`, color: ink.text, background: ink.hover, border: `1px solid ${ink.selected}`, boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
  });
  document.body.appendChild(el);
  return el;
}

/**
 * Glisser à la souris, à brancher sur `onMouseDown`. Le glisser du navigateur ne part pas d'un bouton
 * dans Firefox, et toutes nos tuiles en sont. Échap annule.
 */
export function startDrag(event: GestureResponderEvent, { label, accept = () => true, onOver, onDrop }: Options) {
  const down = event.nativeEvent as unknown as MouseEvent;
  if (down.button !== 0) return;
  let ghost: HTMLElement | null = null;
  let over: string | null = null;

  const setOver = (zone: string | null) => {
    if (zone === over) return;
    over = zone;
    onOver(zone);
  };
  const move = (e: MouseEvent) => {
    if (!ghost) {
      if (Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < THRESHOLD) return;
      ghost = makeGhost(label);
      dragging = true;
      document.body.style.cursor = 'grabbing';
    }
    ghost.style.transform = `translate(${e.clientX + 12}px, ${e.clientY + 8}px)`;
    const zone = zoneAt(e.clientX, e.clientY);
    setOver(zone !== null && accept(zone) ? zone : null);
  };
  const swallow = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
  };
  const stop = () => {
    window.removeEventListener('mousemove', move);
    window.removeEventListener('mouseup', up);
    window.removeEventListener('keydown', key, true);
    window.removeEventListener('dragstart', swallow, true);
    window.removeEventListener('blur', stop);
    document.body.style.cursor = '';
    setTimeout(() => {
      dragging = false;
    }, 0);
    if (ghost) {
      // Le relâchement ferait aussi un clic sur la tuile.
      window.addEventListener('click', swallow, true);
      setTimeout(() => window.removeEventListener('click', swallow, true), 0);
      ghost.remove();
    }
    setOver(null);
  };
  const up = () => {
    const zone = ghost && over;
    stop();
    if (zone) onDrop(zone);
  };
  const key = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !ghost) return;
    swallow(e);
    stop();
  };
  window.addEventListener('mousemove', move);
  window.addEventListener('mouseup', up);
  window.addEventListener('keydown', key, true);
  window.addEventListener('dragstart', swallow, true);
  window.addEventListener('blur', stop);
}
