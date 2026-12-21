import type { Theme } from '../core/types.ts';

/** Grim dark fantasy: desaturated ash palette, blood-red accents, heavy smoke, slower motion. */
export const grim: Theme = {
  id: 'grim',
  title: 'Grim',
  about: 'Desaturated ash and iron with dried-blood accents, heavy billowing smoke and slower, weighted motion. Suits dark-fantasy and gothic games.',
  roles: {
    core: '#d8d0c0', primary: '#86807b', secondary: '#6e2429', accent: '#d91c24', dark: '#2e2628', light: '#b5ada1',
    good: '#4d9460', bad: '#d91c24', gold: '#b5933d', ink: '#0d0a0b',
  },
  onLight: {
    core: '#332728', primary: '#5c5652', secondary: '#5e1c21', accent: '#a81118', dark: '#292224', light: '#7f7770',
    good: '#2f6b43', bad: '#a81118', gold: '#8c6b1f',
  },
  sprites: { spark: 'triangle', mote: 'smoke', puff: 'smoke', shard: 'triangle', flare: 'smoke' },
  edge: 0.78,
  outline: 0,
  glow: 0.18,
  fps: 0,
  pixel: 0,
  chunk: 1.65,
  solid: 0,
  motion: { speed: 0.7, snap: 0.08 },
  sound: { pitch: 0.75, bright: 0.35 },
  font: { family: 'Georgia, "Times New Roman", serif', weight: 800, outline: 0.14 },
  styles: ['grim', 'dark-fantasy', 'gothic', 'horror', 'gritty', 'souls', 'bleak'],
};
