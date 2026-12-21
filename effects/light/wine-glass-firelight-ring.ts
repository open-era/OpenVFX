import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { firePool, firelightRing, wineGoblet } from '../../shapes/wine-glass-firelight-ring.ts';

type Params = 'ringRadius' | 'ringWidth' | 'cusp' | 'facets' | 'sway' | 'flicker' | 'motes' | 'gobletSize' | 'wine';

/** Three seconds: 45 frames in toon (15 fps) and 36 in pixel (12 fps), so whole-cycle motion loops cleanly. */
const PERIOD = 3;

/** One builder for the full and the calm (reduced-motion) play, so parts, curves and the sound never drift apart. */
function make(fx: Fx<Params>): void {
  const pr = fx.p;
  const calm = fx.reduced === true;
  const k = Math.sqrt(fx.intensity);
  const R = pr.ringRadius * k;
  const gs = pr.gobletSize * k;
  const facets = Math.max(3, Math.round(pr.facets));
  const width = pr.ringWidth * k;
  const flicker = pr.flicker;
  const swing = pr.sway * (calm ? 0.22 : 1);
  const drift = calm ? 0.2 : 1;
  const phase = fx.rand.next() * TAU;
  const phase2 = fx.rand.next() * TAU;
  const base = fx.rand.next() * TAU;

  // Whole harmonics per period: the firelight flicker and sway close without a seam at 12 and 15 drawings a second.
  const breath = (u: number): number => {
    const t = u * TAU;
    return 0.88 + 0.12 * flicker * (calm ? 0.35 : 1) * (0.62 * Math.sin(t * 3 + phase) + 0.38 * Math.sin(t * 5 + phase2));
  };
  const ringScale = (u: number): number => 1 + 0.014 * flicker * (calm ? 0.35 : 1) * Math.sin(u * TAU * 2 + phase);
  const cx = (u: number): number => swing * 0.9 * Math.sin(u * TAU + phase2);
  const cy = (u: number): number => swing * 0.34 * Math.sin(u * TAU * 2 + phase);
  const lit = flicker * (calm ? 0.4 : 1);

  // Clean shrink-out for stop() so flat themes leave no ghost.
  const closeAll = { size: keys([0, 1], [0.32, 1], [0.74, 0]) };
  const closeRing = { size: keys([0, 1], [0.34, 1], [0.74, 0]) };
  const closeArc = { size: keys([0, 1], [0.55, 0]), alpha: keys([0, 1], [0.60, 1], [0.84, 0]) };

  // 1. Warm pool of spilled firelight on the tabletop around the foot (ground plane, 3D first).
  fx.shape(firePool, {
    name: 'warmPool', space: 'ground',
    pos: u => [cx(u), cy(u)],
    size: R * 1.20,
    color: 'primary', color2: 'secondary',
    glow: 0.25,
    p: { radius: 0.94, power: 1.7, flicker: lit, open: 1 },
    close: closeRing,
  });

  // 2. The caustic ring cast through the goblet onto the table (ground plane).
  const ringQuad = R * 1.18;
  fx.shape(firelightRing, {
    name: 'fireRing', space: 'ground',
    pos: u => [cx(u), cy(u)],
    size: u => ringQuad * ringScale(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.5,
    p: { radius: 1 / 1.18, width: width / ringQuad, cusp: pr.cusp, facets, flicker: lit, open: 1 },
    close: closeRing,
  });

  // Hot travelling highlights riding the cast ring and its inner fold.
  const arc = (factor: number, span: number, offset: number, spin: number) => (s: number, u: number): Vec2 => {
    const ang = base + offset + spin * drift * 0.55 * Math.sin(u * TAU + phase + offset) + (s - 0.5) * span;
    const rr = R * factor * ringScale(u);
    return [cx(u) + Math.cos(ang) * rr, cy(u) + Math.sin(ang) * rr];
  };
  fx.ribbon({
    name: 'fireRing', space: 'ground', segments: 40,
    path: arc(1.0, 1.15, 0.0, 1),
    width: u => width * 0.8 * ringScale(u),
    taper: s => Math.sin(Math.PI * s) ** 1.3,
    color: ['primary', 'accent', 'core', 'accent', 'primary'],
    glow: 0.9,
    close: closeArc,
  });
  fx.ribbon({
    name: 'fireRing', space: 'ground', segments: 30,
    path: arc(1.0 - pr.cusp, 0.85, Math.PI, -1),
    width: u => width * 0.55 * ringScale(u),
    taper: s => Math.sin(Math.PI * s) ** 1.3,
    color: ['accent', 'core', 'accent', 'primary', 'accent'],
    glow: 0.85,
    close: closeArc,
  });

  // Warm point light thrown by the fire through the goblet.
  fx.light({
    name: 'fireRing', color: 'primary',
    intensity: u => 0.55 * breath(u),
    radius: R * 2.0,
    pos: [0.12 * gs, 0.86 * gs],
  });

  // 3. The wine goblet stands in front of the light it casts, firelit from one side.
  fx.shape(wineGoblet, {
    name: 'goblet',
    pos: [0, 0.9062 * gs],
    size: [0.48 * gs, 0.92 * gs],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0.22,
    p: { wine: pr.wine, flicker: lit, open: 1 },
    close: closeAll,
  });

  // 4. Fire motes drifting up through the light around the goblet (from3d depth cloud).
  fx.field({
    name: 'motes', sprite: 'mote',
    from3d: { shape: 'sphere', at: [0, 0.82 * gs, 0], r: 0.62 * gs },
    rate: pr.motes * fx.intensity,
    life: [0.5, 0.75],
    speed: [0.04, 0.18],
    gravity: -0.16,
    drag: 0.8,
    flow: { strength: 0.1, scale: 0.7, scroll: 0.8 },
    size: [0.055 * k, 0.105 * k],
    sizeOver: keys([0, 0], [0.22, 1], [1, 0]),
    alphaOver: fade(0.18, 0.35),
    color: ['accent', 'core', 'accent', 'secondary'],
    glow: 0.82,
    close: { size: keys([0, 1], [0.25, 0]) },
  });

  fx.sound('fire', { loop: true, pitch: 1.06, volume: 0.16 });
}

export default defineEffect({
  id: 'light.wine-glass-firelight-ring',
  title: 'Wine glass casts firelight ring',
  category: 'light',
  use: 'Play on a tavern table beside a hearth or candle: a stemmed wine goblet refracts the warm firelight into a flickering caustic ring on the tabletop.',
  find: {
    en: [
      'wine glass casts firelight ring',
      'goblet casts firelight ring',
      'firelight through wine glass',
      'warm caustic ring from goblet',
      'candlelight ring on table',
    ],
    zh: ['酒杯投下火光环', '高脚杯折射火光光环', '酒杯烛光光环', '桌面暖色光环', '酒杯投下暖色光环'],
  },
  events: ['fire.burn', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.5,
  extent: 1.69,
  extentMax: 2.75,
  center: [0, 0.22],
  elemental: true,
  kind: 'lightcast',
  objects: ['goblet'],
  params: {
    ringRadius: { default: 1.12, min: 0.95, max: 1.85, about: 'Radius of the firelight ring cast on the table.' },
    ringWidth: { default: 0.11, min: 0.055, max: 0.19, about: 'Thickness of the bright caustic ring.' },
    cusp: { default: 0.34, min: 0.18, max: 0.56, about: 'How far the inner caustic fold sits from the ring.' },
    facets: { default: 7, min: 3, max: 12, about: 'Number of cut-glass facets around the ring.' },
    sway: { default: 0.12, min: 0, max: 0.3, about: 'How far flickering firelight drifts the ring across the table; 0 keeps it centred on the goblet.' },
    flicker: { default: 0.7, min: 0.15, max: 1, about: 'How strongly the firelight breathes and wavers.' },
    motes: { default: 16, min: 0, max: 26, about: 'Fire motes drifting around the goblet per second; 0 for none.' },
    gobletSize: { default: 1, min: 0.82, max: 1.18, about: 'Height of the wine goblet standing at the centre.' },
    wine: { default: 0.45, min: 0.15, max: 0.75, about: 'How full the goblet bowl is of wine.' },
  },
  variants: {
    hearthFire: {
      about: 'A big bright ring with many facets and a strong swaying firelight for a hearth behind the table.',
      colors: ['#ff8a2c', '#a31f08', '#ffd166', '#fff3cc'],
      params: { ringRadius: 1.62, ringWidth: 0.145, facets: 9, sway: 0.22, flicker: 0.95, motes: 22 },
    },
    candleSupper: {
      about: 'A small steady golden ring with few facets and only a few dim motes for a quiet candlelit table.',
      colors: ['#ffcf73', '#9c4510', '#ffeab3', '#fff8e6'],
      speed: 0.85,
      params: { ringRadius: 1.05, ringWidth: 0.08, cusp: 0.44, facets: 5, sway: 0.05, flicker: 0.4, motes: 6, gobletSize: 0.92 },
    },
    emberDraught: {
      about: 'A wide trembling ring swept from side to side in a gusty draught with a swarm of motes.',
      colors: ['#ff6a2a', '#7c1408', '#ffb347', '#ffe9b0'],
      speed: 1.3,
      params: { ringRadius: 1.72, ringWidth: 0.16, cusp: 0.26, facets: 11, sway: 0.3, flicker: 1, motes: 26 },
    },
    moonlitGoblet: {
      about: 'A pale cool silver-blue ring and a clear goblet for moonlit or ghostly tavern scenes.',
      colors: ['#a6d8ff', '#274a9e', '#d9f0ff', '#ffffff'],
      params: { ringRadius: 1.22, ringWidth: 0.1, facets: 6, flicker: 0.35, motes: 10, gobletSize: 1.08 },
    },
    ringOnTable: {
      about: 'Only the warm projected ring and its motes remain, for drawing over a goblet the game already shows.',
      parts: { goblet: { off: true } },
      params: { ringRadius: 1.4, facets: 8, flicker: 0.65, motes: 16 },
    },
  },
  build(fx) {
    make(fx);
  },
  reduced(fx) {
    make(fx);
  },
});
