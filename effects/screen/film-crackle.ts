import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { crazing, emulsion } from '../../shapes/film-crackle.ts';

export default defineEffect({
  id: 'screen.film-crackle',
  title: 'Spreading film crackle',
  category: 'screen',
  use: 'Play over the full frame as a memory breaks up or a projected film ages and clears.',
  find: {
    en: ['spreading film crackle overlay', 'old film crazing', 'cracked emulsion', 'creeping film damage', 'vintage film grain and hairline cracks'],
    zh: ['胶片龟裂扩散叠层', '老电影裂纹', '胶片乳剂开裂', '旧胶片颗粒'],
  },
  events: ['scene.change', 'player.death'],
  timing: 'once',
  duration: 2.4,
  extent: 4,
  kind: 'wash',
  objects: [],
  params: {
    cells: { default: 4.2, min: 2.2, max: 6.5, about: 'Number of large cracked flakes per half frame height.' },
    width: { default: 0.014, min: 0.007, max: 0.024, about: 'Opening of the main seams in half frame heights.' },
    spread: { default: 0.64, min: 0.36, max: 0.8, about: 'Share of the play spent spreading across the picture.' },
    start: { default: -0.63, min: -1, max: 1, about: 'Horizontal origin of the damage, from left edge to right edge.' },
    buckle: { default: 0.16, min: 0.04, max: 0.32, about: 'Amount of wrinkling along the edges of the flakes.' },
    grain: { default: 0.85, min: 0.25, max: 1.6, about: 'Strength of the stained film and pinholes.' },
    hairlines: { default: 0.68, min: 0.15, max: 1, about: 'Opacity of the finer fractures inside each worn patch.' },
  },
  variants: {
    archive: { about: 'A faded amber print develops fine cracks slowly from the right.',
      colors: ['#ffdd9e', '#855239', '#fff2cf'], params: { start: 0.93, cells: 6.1, width: 0.008, grain: 1.3, spread: 0.78 } },
    brittle: { about: 'Broad pale seams break a cold, brittle negative from the middle.',
      colors: ['#d0e6f5', '#43536f', '#93cded'], params: { start: 0, cells: 2.5, width: 0.023, spread: 0.4, hairlines: 0.24 } },
    vinegar: { about: 'A badly shrivelled reel buckles into dense copper hairlines.',
      colors: ['#e99065', '#582c44', '#ffd378'], params: { buckle: 0.31, grain: 1.5, hairlines: 1, start: -1 }, speed: 0.78 },
  },
  build(fx) {
    const { cells, width, spread, start, buckle, grain, hairlines } = fx.p as Record<
      'cells' | 'width' | 'spread' | 'start' | 'buckle' | 'grain' | 'hairlines', number>;
    const key = 2 + 13 * fx.rand.next();
    const height = (fx.rand.next() - 0.5) * 1.12;
    const limit = Math.hypot(1 + Math.abs(start), 0.82 * (1 + Math.abs(height))) + 0.35;
    // In reduced motion, expose the whole negative together rather than sweeping a bright edge across it.
    const front = (u: number) => {
      const t = clamp01(u / spread);
      return fx.reduced ? limit : -0.08 + (limit + 0.08) * (0.7 * t + 0.3 * ease.out(t));
    };
    const reveal = { start, height, key, front };
    const strength = Math.sqrt(fx.intensity);
    const seam = width * strength * (fx.look.theme.pixel > 0 ? 0.84 : Math.sqrt(fx.look.chunk));
    const opacity = keys([0, 0], [fx.reduced ? 0.34 : 0.12, 1], [0.67, 1], [0.87, 0.34], [0.97, 0]);
    fx.post(emulsion, {
      name: 'grain', color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: opacity, p: { ...reveal, grain: grain * strength },
    });
    fx.post(crazing, {
      name: 'hairlines', color: 'accent', color2: 'secondary', color3: 'primary',
      alpha: u => opacity(u) * hairlines, p: { ...reveal, cells: cells * 2.4, width: seam * 0.5, buckle, fine: 1 },
    });
    fx.post(crazing, {
      name: 'cracks', color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: opacity, p: { ...reveal, cells, width: seam, buckle },
    });
    fx.sound('hit', { at: 0.08 * spread * fx.duration, pitch: 1.7, volume: 0.18 });
  },
});
