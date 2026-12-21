import type { Theme } from '../core/types.ts';

/** Sumi ink wash: brush black on paper, petal and drop marks, soft bleed. */
export const ink: Theme = {
  id: 'ink',
  title: 'Ink',
  about: 'Sumi brush black and pine-soot wash on paper, with vermilion seal accents, petal and drop marks, and soft pigment bleed.',
  roles: {
    core: '#f6f1e6', primary: '#c8ccd4', secondary: '#526280', accent: '#eb493a', dark: '#30394d', light: '#e8e4da',
    good: '#3ea875', bad: '#e64237', gold: '#dfb046', ink: '#0d1018',
  },
  // Light backdrop first: concentrated sumi black at the heart, bleeding out through indigo-charcoal wash on paper.
  onLight: {
    core: '#0d0e12', primary: '#1b202b', secondary: '#556278', accent: '#c4281c', dark: '#0b0c10', light: '#88919e',
    good: '#1e6e48', bad: '#b8241d', gold: '#a37517',
  },
  sprites: { spark: 'drop', mote: 'petal', puff: 'smoke', shard: 'petal', flare: 'drop' },
  edge: 0.55,
  outline: 0,
  glow: 0.04,
  fps: 0,
  pixel: 0,
  chunk: 1.25,
  solid: 0,
  motion: { speed: 0.9, snap: 0.35 },
  sound: { pitch: 0.88, bright: 0.45 },
  font: { family: 'Georgia, "Times New Roman", "Songti SC", serif', weight: 700, outline: 0.04 },
  styles: ['ink', 'sumi-e', 'brush', 'calligraphy', 'monochrome', 'wash'],
};
