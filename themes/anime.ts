import type { Theme } from '../core/types.ts';

/** Anime cel action: thin ink line, razor cel edges, star sparks, snappy overshoot. */
export const anime: Theme = {
  id: 'anime',
  title: 'Anime',
  about: 'Crisp hard cel edges with a fine ink line, four-point star sparks and snappy overshoot. Suits anime, manga and action JRPGs.',
  roles: {
    core: '#ffffff', primary: '#ff427a', secondary: '#5544ff', accent: '#ffe042', dark: '#3a2a6b', light: '#f0f7ff',
    good: '#3ce396', bad: '#ff3b5c', gold: '#ffdd38', ink: '#140d26',
  },
  onLight: { core: '#ffe052', light: '#86c6f5' },
  sprites: { spark: 'star', mote: 'diamond', puff: 'smoke', shard: 'diamond', flare: 'star' },
  edge: 0.01,
  outline: 0.09,
  glow: 0.32,
  fps: 24,
  pixel: 0,
  chunk: 1.32,
  solid: 0.72,
  motion: { speed: 1.25, snap: 0.95 },
  sound: { pitch: 1.22, bright: 1.15 },
  font: { family: '"Trebuchet MS", "Segoe UI", "Hiragino Kaku Gothic ProN", "Microsoft YaHei", sans-serif', weight: 900, outline: 0.14 },
  styles: ['anime', 'manga', 'cel-shaded', 'jrpg', 'shonen', 'action-anime'],
};
