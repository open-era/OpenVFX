import { defineEffect, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { rustLedge } from '../../shapes/rust-chip-dust-puff.ts';

type Param =
  | 'panelWidth'
  | 'fallTime'
  | 'flakeCount'
  | 'flakeSize'
  | 'tumble'
  | 'puffSize'
  | 'puffCount'
  | 'dustLife'
  | 'gritCount';

const DURATION = 2.15;
const FLOOR_Y = -0.92;
const PANEL_Y = 1.12;
const PANEL_H = 0.3;
const RELEASE_Y = 0.99;
const START = 0.14;
const SMALL_DELAY = 0.02;
const SMALL_EMIT = 0.05;
const DRAG = 0.45;
const DROP = RELEASE_Y - FLOOR_Y;

/** Closed-form fall under constant drag, matching the core's sprite motion: distance factor d, gravity factor g. */
function flight(t: number): { d: number; g: number } {
  const d = (1 - Math.exp(-DRAG * t)) / DRAG;
  return { d, g: (t - d) / DRAG };
}

/** Seconds for a free fall of `drop` under net downward acceleration `accel` (sprite gravity units). */
function crossing(accel: number, drop: number, nominal: number): number {
  if (!(accel > 0.06)) return nominal;
  let lo = 0;
  let hi = 3.5;
  for (let i = 0; i < 26; i++) {
    const mid = (lo + hi) * 0.5;
    if (accel * flight(mid).g < drop) lo = mid; else hi = mid;
  }
  return (lo + hi) * 0.5;
}

function build(fx: Fx<Param>): void {
  const { panelWidth, fallTime, flakeCount, flakeSize, tumble, puffSize, puffCount, dustLife, gritCount } =
    fx.p as Record<Param, number>;
  const calm = fx.reduced;
  const r = puffSize / Math.sqrt(fx.look.chunk);
  const spin = calm ? Math.min(tumble, 2) * 0.4 : tumble;

  // The chips drop under the game's real gravity; the dust puffs are cued to the actual landing moment.
  const nominal = DROP / flight(fallTime).g;
  const accel = nominal * fx.look.gravity - fx.look.lift;
  const dropT = crossing(accel, DROP, fallTime);
  const hitAt = START + dropT;
  const scatterAt = START + SMALL_DELAY + SMALL_EMIT * 0.5 + dropT;
  const windShift = fx.look.wind * flight(dropT).g;
  const dustSpan = Math.max(0.35, Math.min(dustLife, DURATION - scatterAt - 0.08));

  // ---- 1. The corroded ledge, with the fresh torn notch the big flake has just left ----
  const hold = keys([0, 0.35], [0.055, 1], [0.76, 1], [0.985, 0], [1, 0]);
  fx.shape(rustLedge, {
    name: 'panel', dur: DURATION, pos: [0, PANEL_Y],
    size: [u => panelWidth * hold(u), u => PANEL_H * hold(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { notch: 0, tear: keys([0, 0.18], [0.055, 1], [1, 1]), phase: fx.rand.range(0, 1), fat: panelWidth / PANEL_H },
  });

  // ---- 2. The loose rust flakes tumbling down from under the ledge ----
  const shrink = keys([0, 0.4], [0.08, 1], [0.9, 1], [0.985, 0.35], [1, 0]);
  fx.sprites({
    name: 'chips', sprite: 'shard', at: START, count: 1,
    from: { shape: 'point', at: [0, RELEASE_Y] },
    speed: 0, dir: 0, spread: 0,
    gravity: nominal, drag: DRAG, life: dropT,
    rot: [-0.9, 0.9], spin: [-spin * 0.75, spin * 0.75],
    size: [flakeSize, flakeSize], aspect: [1.5, 1.9],
    sizeOver: shrink, color: ['core', 'accent', 'primary', 'secondary'], glow: 0.3,
    each(p) {
      const face = Math.abs(Math.cos(p.r[0] * TAU + p.age * spin * 1.35));
      p.size *= 0.9 + 0.1 * face;
      p.aspect *= 0.56 + 0.44 * face;
      const shade = 0.66 + 0.34 * face;
      p.rgb[0] *= shade;
      p.rgb[1] *= shade;
      p.rgb[2] *= shade;
    },
  });
  const xSpan = panelWidth * 0.66;
  const smallCount = Math.max(1, Math.round((flakeCount - 1) * fx.intensity));
  fx.sprites({
    name: 'chips', sprite: 'shard', at: START + SMALL_DELAY, emit: SMALL_EMIT, count: smallCount,
    from: { shape: 'line', from: [-xSpan, RELEASE_Y], to: [xSpan, RELEASE_Y] },
    speed: 0, dir: 0, spread: 0, wobble: { amp: 0.035, freq: 6 },
    gravity: nominal, drag: DRAG, life: dropT,
    rot: [-1.2, 1.2], spin: [-spin, spin],
    size: [flakeSize * 0.48, flakeSize * 0.78], aspect: [1.3, 1.75],
    sizeOver: shrink, color: ['core', 'accent', 'primary', 'secondary'], glow: 0.3,
    each(p) {
      const face = Math.abs(Math.cos(p.r[1] * TAU + p.age * spin * 1.55));
      p.size *= 0.82 + 0.18 * face;
      p.aspect *= 0.5 + 0.5 * face;
      const shade = 0.6 + 0.4 * face;
      p.rgb[0] *= shade;
      p.rgb[1] *= shade;
      p.rgb[2] *= shade;
    },
  });

  // ---- 3. The landing dust: two low shoulders rolling out, a central billow and small puffs along the base ----
  const landX = windShift;
  const swell = keys([0, 0.5], [0.14, 0.98], [0.55, 1.18], [1, 0]);
  for (const side of [-1, 1]) {
    fx.sprites({
      name: 'puff', sprite: 'puff', at: hitAt, emit: 0.03,
      from: { shape: 'disc', r: r * 0.34, at: [landX, FLOOR_Y + 0.07] },
      count: Math.max(1, puffCount * fx.intensity * 0.28),
      dir: side === 1 ? 0.04 : Math.PI - 0.04, spread: 0.55,
      speed: [5.0 * r, 10.0 * r], drag: 3.8, gravity: -0.28,
      life: [dustSpan * 0.62, dustSpan * 0.95],
      size: [r * 0.55, r * 1.0],
      sizeOver: swell, color: ['core', 'primary', 'secondary'], alphaOver: fall(0.36), glow: 0.15,
    });
  }
  fx.sprites({
    name: 'puff', sprite: 'puff', at: hitAt, emit: 0.045,
    from: { shape: 'disc', r: r * 0.4, at: [landX, FLOOR_Y + 0.1] },
    count: Math.max(1, puffCount * fx.intensity * 0.44),
    dir: Math.PI / 2, spread: 2.15,
    speed: [3.8 * r, 8.2 * r], drag: 4.2, gravity: -0.8,
    life: [dustSpan * 0.56, dustSpan * 0.9],
    size: [r * 0.5, r * 0.92],
    sizeOver: swell, color: ['core', 'primary', 'secondary'], alphaOver: fall(0.34), glow: 0.15,
  });
  const scatterSpan = xSpan + windShift;
  fx.sprites({
    name: 'puff', sprite: 'puff', at: scatterAt, emit: 0.06,
    from: { shape: 'line', from: [-scatterSpan, FLOOR_Y + 0.055], to: [scatterSpan, FLOOR_Y + 0.055] },
    count: Math.max(1, Math.round((flakeCount - 1) * 2.2 * fx.intensity)),
    dir: Math.PI / 2, spread: 2.15,
    speed: [2.8 * r, 6.2 * r], drag: 4.4, gravity: -0.34,
    life: [dustSpan * 0.45, dustSpan * 0.75],
    size: [r * 0.42, r * 0.7],
    sizeOver: keys([0, 0.36], [0.18, 0.96], [0.56, 1.12], [1, 0]),
    color: ['core', 'primary', 'secondary'], alphaOver: fall(0.4), glow: 0.15,
  });

  // ---- 4. Crumbs and grit kicked up where the main flake struck ----
  fx.sprites({
    name: 'grit', sprite: 'mote', at: hitAt + 0.008, emit: 0.05, count: Math.max(1, Math.round(gritCount * fx.intensity)),
    from: { shape: 'line', from: [landX - r * 0.55, FLOOR_Y + 0.035], to: [landX + r * 0.55, FLOOR_Y + 0.035] },
    dir: Math.PI / 2, spread: 2.5,
    speed: [1.5, 3.3], gravity: nominal * 0.5, drag: 0.8,
    life: [0.38, 0.6], size: [flakeSize * 0.26, flakeSize * 0.48],
    sizeOver: keys([0, 0.7], [0.12, 1], [0.85, 0.8], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: 0,
  });

  // ---- sound ----
  fx.sound('tick', { at: START, volume: 0.34, pitch: 1.35 });
  fx.sound('pop', { at: hitAt, volume: 0.4, pitch: 0.82 });
  fx.sound('rain', { at: hitAt + 0.04, volume: 0.2, pitch: 1.55 });
  if (flakeCount > 2) fx.sound('tick', { at: scatterAt, volume: 0.15, pitch: 1.62 });
}

export default defineEffect({
  id: 'ambient.rust-chip-dust-puff',
  title: 'Rust flake landing dust puff',
  category: 'ambient',
  use: 'Play beneath a corroded ledge or panel when a rust flake breaks free, drops, and kicks up a small landing puff of dust.',
  find: {
    en: [
      'falling rust chip dust puff',
      'rust flake landing dust puff',
      'rust chips shedding and puffing dust',
      'corroded panel drops rust flakes',
      'flaking rust debris landing puff',
      'rust scale falling dust cloud',
    ],
    zh: ['铁锈片掉落扬尘', '锈皮脱落尘团', '腐蚀铁板掉渣', '锈屑落地起灰', '锈片坠落尘雾'],
  },
  events: ['hit.light', 'break.stone'],
  timing: 'once',
  duration: DURATION,
  extent: 1.82,
  extentMax: 2.35,
  center: [0, 0.04],
  kind: 'vapour',
  objects: ['panel'],
  params: {
    panelWidth: { default: 1.38, min: 1, max: 1.65, about: 'Half-width of the corroded ledge the flakes shed from.' },
    fallTime: { default: 0.62, min: 0.48, max: 0.84, about: 'Seconds a rust flake takes to drop from the ledge to the ground.' },
    flakeCount: { default: 5, min: 2, max: 8, about: 'Total rust flakes that break loose, including the big one.' },
    flakeSize: { default: 0.145, min: 0.09, max: 0.175, about: 'Half-width of the largest falling rust flake.' },
    tumble: { default: 6.5, min: 1.5, max: 11, about: 'How fast the flakes tumble end over end as they fall.' },
    puffSize: { default: 0.42, min: 0.28, max: 0.56, about: 'Radius of the largest landing dust billows.' },
    puffCount: { default: 16, min: 6, max: 24, about: 'Number of billows in the landing dust cloud.' },
    dustLife: { default: 0.98, min: 0.6, max: 1.05, about: 'Seconds the landing dust billows take to spread and settle.' },
    gritCount: { default: 12, min: 3, max: 22, about: 'Number of crumbs kicked up when the big flake lands.' },
  },
  variants: {
    heavyScale: {
      about: 'A few heavy rust scutes drop fast and smack out a low dense cloud.',
      colors: ['#c66a32', '#5a2416', '#ffb066'],
      params: { flakeSize: 0.17, flakeCount: 3, fallTime: 0.54, tumble: 3.2, puffSize: 0.5, puffCount: 18, dustLife: 0.84, gritCount: 12, panelWidth: 1.4 },
    },
    fineDust: {
      about: 'A slow trickle of thin flakes raises a broad pale haze that hangs in the air.',
      colors: ['#d9b98c', '#8a5d3c', '#fff0cf'],
      speed: 0.85,
      params: { flakeCount: 8, flakeSize: 0.1, fallTime: 0.82, tumble: 9.5, puffSize: 0.56, puffCount: 22, dustLife: 1.05, gritCount: 6, panelWidth: 1.56 },
    },
    dryCrumble: {
      about: 'A dry crumbly edge sheds many small chips with a quick sharp puff and lots of bouncing grit.',
      colors: ['#e2914c', '#7c3a22', '#ffd39a'],
      params: { flakeCount: 8, flakeSize: 0.11, fallTime: 0.58, tumble: 9, puffSize: 0.34, puffCount: 10, dustLife: 0.62, gritCount: 19, panelWidth: 1.48 },
    },
    bareFall: {
      about: 'The rust flakes and their landing dust alone, for a scene that draws its own ledge.',
      colors: ['#c98f5a', '#6b3a22', '#ffe2b3'],
      parts: { panel: { off: true } },
      params: { flakeCount: 6, flakeSize: 0.17, puffSize: 0.56, puffCount: 20, dustLife: 1.05, gritCount: 16 },
    },
  },
  build,
});
