import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { ashBars, ashCoat, ashPool } from '../../shapes/ash-dimmed-bars.ts';

type Param =
  | 'count'
  | 'spacing'
  | 'barWidth'
  | 'height'
  | 'glowSpread'
  | 'dimTime'
  | 'stagger'
  | 'smother'
  | 'emberGlow'
  | 'wind'
  | 'ashfall'
  | 'flakeSize'
  | 'cinders'
  | 'flutter';

/** Whole play, in seconds: the ash rolls in, coats the bars, holds over the dark bars, then everything fades. */
const DURATION = 4.4;
/** Seconds after the start when the bars begin to dim. */
const DIM_START = 0.25;
/** Seconds the fully coated bars hold before they fade away. */
const HOLD = 0.35;
/** Seconds the bars and their pool take to fade away at the end. */
const OUT = 0.6;
/** Height of the plinth under the bars, in units. */
const RAIL = 0.22;
/** Downward acceleration on the falling ash, in units per second squared. */
const FALL = 6.0;
/** Air drag on the falling ash: terminal fall speed is FALL / DRAG. */
const DRAG = 3.0;
/** Seconds the ash keeps falling from the top of the frame. */
const ASH_EMIT = DURATION - 2.0 - 0.1;

/** Shared builder for the full and reduced-motion plays (`calm` stills the fluttering). */
function make(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const n = Math.max(1, Math.round(p.count));
  const H = p.height;
  const barW = p.barWidth;
  const spacing = p.spacing;
  const halfRow = ((n - 1) * spacing + barW) / 2;
  const halo = p.glowSpread;
  const pad = 0.34 * halo + 0.1;
  const flat = fx.look.solid > 0;
  const dimEnd = DIM_START + p.dimTime;
  const outStart = dimEnd + HOLD;
  const outEnd = Math.min(DURATION - 0.04, outStart + OUT);
  const outSpan = Math.max(0.05, outEnd - outStart);

  const sweepAt = (t: number): number => ease.smooth(clamp01((t - DIM_START) / Math.max(0.05, p.dimTime)));
  const poolAt = (t: number): number => 1 - sweepAt(t);
  const fadeAt = (t: number): number => 1 - ease.smooth(clamp01((t - outStart) / outSpan));

  // ---- The pools of light the bars spill on the floor, dimming bar by bar as the ash coats them, plus the host light.
  const poolHalfW = halfRow + 0.62 * spacing + 0.05;
  fx.shape(ashPool, {
    name: 'pool',
    space: 'ground',
    pos: [0, 0.02],
    dur: DURATION,
    size: [poolHalfW, 0.45 + 0.14 * halo],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    alpha: (u) => fadeAt(u * DURATION),
    glow: 0.9,
    p: {
      count: n,
      spacing,
      sweep: (u) => sweepAt(u * DURATION),
      stagger: p.stagger,
      coat: p.smother,
    },
  });

  // ---- The glowing bars (object): the row of light bars on its plinth, dimming as the ash coat deepens.
  fx.shape(ashBars, {
    name: 'bars',
    pos: [0, 0.5 * H],
    dur: DURATION,
    size: [halfRow + pad, 0.5 * H + pad],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    alpha: (u) => fadeAt(u * DURATION),
    glow: 0.85,
    p: {
      count: n,
      spacing,
      barW,
      top: H,
      rail: RAIL,
      sweep: (u) => sweepAt(u * DURATION),
      stagger: p.stagger,
      coat: p.smother,
      halo,
    },
  });

  // ---- The pale ash coat creeping down each bar and the hot ember line at its front, drawn over the lit bars.
  fx.shape(ashCoat, {
    name: 'bars',
    pos: [0, 0.5 * H],
    dur: DURATION,
    size: [halfRow + pad, 0.5 * H + pad],
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    alpha: (u) => fadeAt(u * DURATION),
    glow: 0.35,
    p: {
      count: n,
      spacing,
      barW,
      top: H,
      rail: RAIL,
      sweep: (u) => sweepAt(u * DURATION),
      stagger: p.stagger,
      coat: p.smother,
      heat: p.emberGlow,
    },
  });
  fx.light({
    name: 'pool',
    dur: DURATION,
    pos: [0, 0.55 * H],
    color: 'primary',
    radius: poolHalfW + 1.1 * halo + 0.6,
    intensity: (u) => 1.5 * poolAt(u * DURATION),
  });

  // ---- Falling ash: charred flakes, pale flakes and fine drifting motes, all carried down by gravity and the wind.
  const wind = p.wind;
  const drift = wind * (FALL / DRAG) * 1.75;
  const clipX = halfRow + 0.45 + 0.2 * halo;
  const spawnX = -0.5 * drift;
  const spawnW = 2 * clipX + Math.abs(drift);
  const spawnTop = H + 0.55;
  const flutter = calm ? 0 : p.flutter;
  const ashSize = p.flakeSize * (flat ? 0.62 : 0.95);
  const fallDir = Math.atan2(-1, wind);

  // Boundary clipping: soft themes fade flakes near the side edges and the floor, flat themes shrink them shut so
  // toon and pixel never show a grey ghost or a checkerboard.
  const edgeClip = (q: Particle): void => {
    const ex = clamp01((clipX - Math.abs(q.x)) / 0.45);
    const ey = clamp01((q.y - 0.02) / 0.26);
    const k = ease.smooth(ex) * ease.smooth(ey);
    if (flat) {
      q.size *= k;
      if (k < 0.08) q.alpha = 0;
    } else {
      q.alpha *= k;
    }
  };

  const flakeSizeOver = flat
    ? keys([0, 0], [0.12, 1], [0.82, 0.92], [1, 0])
    : keys([0, 0.35], [0.14, 1], [0.8, 0.88], [1, 0.25]);
  const flakeAlphaOver = flat ? 1 : fade(0.14, 0.24);
  const cinderSizeOver = flat
    ? keys([0, 0], [0.12, 1], [0.78, 0.8], [1, 0])
    : keys([0, 0.4], [0.12, 1.05], [0.76, 0.85], [1, 0.2]);

  // Charred flakes: deeper and heavier, tumbling through the falling cloud.
  fx.sprites({
    name: 'ash',
    sprite: 'shard',
    rate: 24 * p.ashfall * fx.intensity,
    dur: ASH_EMIT,
    life: [1.35, 1.95],
    from: { shape: 'box', w: spawnW, h: 0.55, at: [spawnX, spawnTop] },
    dir: fallDir,
    spread: 0.42,
    speed: [0.25, 0.8],
    gravity: [wind * FALL, -FALL],
    drag: DRAG,
    size: [0.1 * ashSize, 0.165 * ashSize],
    aspect: [1.45, 2.35],
    sizeOver: flakeSizeOver,
    rot: [0, 6.2831853],
    spin: [-2.4 * flutter, 2.4 * flutter],
    wobble: flutter > 0 ? { amp: 0.3 * flutter, freq: 1.5 } : undefined,
    color: 'secondary',
    alpha: flat ? 1 : 0.95,
    alphaOver: flakeAlphaOver,
    glow: 0.16,
    each: edgeClip,
  });

  // Pale papery flakes catching the light: the brighter share of the fall.
  fx.sprites({
    name: 'ash',
    sprite: 'shard',
    rate: 18 * p.ashfall * fx.intensity,
    dur: ASH_EMIT,
    life: [1.3, 1.9],
    from: { shape: 'box', w: spawnW, h: 0.5, at: [spawnX, spawnTop + 0.05] },
    dir: fallDir,
    spread: 0.4,
    speed: [0.2, 0.7],
    gravity: [wind * (FALL * 0.92), -FALL * 0.92],
    drag: DRAG,
    size: [0.085 * ashSize, 0.135 * ashSize],
    aspect: [1.25, 1.95],
    sizeOver: flakeSizeOver,
    rot: [0, 6.2831853],
    spin: [-2.0 * flutter, 2.0 * flutter],
    wobble: flutter > 0 ? { amp: 0.26 * flutter, freq: 1.35 } : undefined,
    color: ['core', 'accent'],
    alpha: flat ? 1 : 0.9,
    alphaOver: flakeAlphaOver,
    glow: 0.32,
    each: edgeClip,
  });

  // Fine grey motes in the middle distance, giving the ashfall depth.
  fx.sprites({
    name: 'ash',
    sprite: 'mote',
    rate: 13 * p.ashfall * fx.intensity,
    dur: ASH_EMIT,
    life: [1.25, 1.85],
    from: { shape: 'box', w: spawnW, h: 0.45, at: [spawnX, spawnTop + 0.1] },
    dir: fallDir,
    spread: 0.42,
    speed: [0.2, 0.65],
    gravity: [wind * (FALL * 1.05), -FALL * 1.05],
    drag: DRAG,
    size: [0.065 * ashSize, 0.1 * ashSize],
    aspect: [1.05, 1.35],
    sizeOver: flakeSizeOver,
    rot: [0, 6.2831853],
    spin: [-1.5 * flutter, 1.5 * flutter],
    color: 'accent',
    alpha: flat ? 1 : 0.75,
    alphaOver: flakeAlphaOver,
    glow: 0.22,
    each: edgeClip,
  });

  // ---- Embers still glowing in the fall, cooling as they drop.
  if (p.cinders > 0) {
    fx.sprites({
      name: 'cinders',
      sprite: 'spark',
      rate: 20 * p.cinders * p.ashfall * fx.intensity,
      dur: ASH_EMIT,
      life: [0.95, 1.45],
      from: { shape: 'box', w: spawnW, h: 0.5, at: [spawnX, spawnTop + 0.05] },
      dir: fallDir,
      spread: 0.45,
      speed: [0.25, 0.85],
      gravity: [wind * FALL, -FALL * 1.05],
      drag: DRAG,
      size: [0.075 * ashSize, 0.125 * ashSize],
      aspect: [1.35, 2.1],
      sizeOver: cinderSizeOver,
      rot: [0, 6.2831853],
      spin: [-1.8 * flutter, 1.8 * flutter],
      wobble: flutter > 0 ? { amp: 0.22 * flutter, freq: 1.7 } : undefined,
      color: ['core', 'accent', 'primary', 'secondary'],
      alpha: 1,
      alphaOver: flat ? 1 : fade(0.08, 0.22),
      glow: 0.95,
      each: edgeClip,
    });
  }

  // ---- Sound: the ash wind rolls in, and each bar hisses as the ash front bites into it.
  fx.sound('wind', { volume: 0.42, pitch: 0.8 });
  for (let i = 0; i < n; i += 1) {
    const oi = n > 1 ? i / (n - 1) : 0;
    const frac = clamp01(0.15 + oi * p.stagger + 0.4 * (1 - p.stagger));
    fx.sound('hiss', {
      at: DIM_START + p.dimTime * frac,
      volume: 0.3,
      pitch: 0.82 + 0.08 * oi,
    });
  }
}

export default defineEffect({
  id: 'ambient.ash-dimmed-bars',
  title: 'Ash dims glowing bars',
  category: 'ambient',
  kind: 'lamprow',
  objects: ['bars'],
  use: 'Play over a row of glowing light bars when falling ash rolls in and smothers them one after another until their glow goes out.',
  find: {
    en: [
      'falling ash dims glowing bars',
      'ash smothers light bars',
      'ash covers glowing bars',
      'volcanic ash dims lights',
      'soot smothered bars',
      'ash blackout',
      'glowing bars go dark',
      'ashfall light dimmer',
    ],
    zh: ['落灰熄灭灯柱', '火山灰盖住发光灯条', '灰烬使灯条变暗', '落灰变暗的灯', '灰覆盖亮条'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.8,
  extentMax: 4.4,
  center: [0, 1.35],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'How many glowing bars stand in the row. Rounded to a whole number.' },
    spacing: { default: 0.92, min: 0.64, max: 1.06, about: 'Distance between neighbouring bar centres in units.' },
    barWidth: { default: 0.42, min: 0.26, max: 0.6, about: 'Thickness of each glowing bar in units.' },
    height: { default: 2.5, min: 1.6, max: 3.3, about: 'Height of the bars from the floor in units.' },
    glowSpread: { default: 1, min: 0.5, max: 1.6, about: 'How far the glow around the bars and the pool of light on the floor spread.' },
    dimTime: { default: 2.5, min: 1.2, max: 3.1, about: 'Seconds the ash takes to coat the bars and dim them from bright to dark.' },
    stagger: { default: 0.65, min: 0, max: 0.9, about: 'How much the bars dim one after another from left to right; 0 dims them all together.' },
    smother: { default: 1, min: 0.4, max: 1, about: 'How far the ash buries the glow: 1 puts the bars fully out, lower leaves them glowing through a thinner coat.' },
    emberGlow: { default: 1, min: 0, max: 2, about: 'Glow of the hot ember line where the ash front creeps over each bar; 0 for none.' },
    wind: { default: 0.25, min: -0.45, max: 0.5, about: 'Sideways drift of the falling ash: negative blows left, 0 drops straight down, positive blows right.' },
    ashfall: { default: 1, min: 0.3, max: 2.2, about: 'How thickly the ash falls: 0.3 a thin drift, 1 a steady fall, 2.2 a dense shower.' },
    flakeSize: { default: 1, min: 0.5, max: 1.8, about: 'Size of the falling ash flakes and glowing cinders.' },
    cinders: { default: 0.35, min: 0, max: 1, about: 'Share of the falling ash that still glows as embers; 0 for none.' },
    flutter: { default: 1, min: 0, max: 2, about: 'How strongly the flakes sway and tumble on the ash cloud drafts; 0 lets them drop steadily.' },
  },
  variants: {
    rush: {
      about: 'A fast, windless avalanche of grey ash buries all the bars at once, thick flakes and almost no embers.',
      colors: ['#d8cfc2', '#6f675f', '#f6efe2', '#fffaf0'],
      params: { dimTime: 1.4, stagger: 0.15, smother: 1, ashfall: 1.9, flakeSize: 1.35, emberGlow: 0.2, cinders: 0.1, wind: 0.05 },
    },
    emberTrail: {
      about: 'A slow glowing smother: the ash creeps bar by bar leaving a long hot ember line and falling cinders.',
      colors: ['#ff8a2a', '#a33b1e', '#ffd27a', '#fff2d0'],
      glow: 1.25,
      params: { dimTime: 3.1, stagger: 0.9, smother: 1, emberGlow: 1.9, cinders: 0.85, ashfall: 0.85, flakeSize: 1.15, wind: -0.12 },
    },
    dusting: {
      about: 'A thin cold dusting: sparse fine ash drifts past while the bars stay half lit with no embers.',
      colors: ['#9fb8d0', '#3d4c63', '#dbe9f5', '#f4faff'],
      params: { dimTime: 2.0, stagger: 0.35, smother: 0.45, emberGlow: 0, cinders: 0, ashfall: 0.35, flakeSize: 0.65, wind: 0.1, flutter: 1.4 },
    },
    tallTrio: {
      about: 'Three tall narrow bars on a windy night: heavy ash slants across and puts them out one at a time.',
      params: { count: 3, spacing: 1, barWidth: 0.34, height: 3.2, dimTime: 2.7, stagger: 0.8, wind: 0.45, ashfall: 1.4, flakeSize: 1.1 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
