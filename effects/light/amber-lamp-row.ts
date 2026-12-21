import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { lampFlare, lampGlow, lampPools, lampPulse, lampRow } from '../../shapes/amber-lamp-row.ts';

type Params = 'count' | 'spacing' | 'depth' | 'height' | 'glowSize' | 'stepTime' | 'flicker' | 'reverse' | 'sparks';

/** Whole play length in seconds. The last lamp flips before the fade-out starts. */
const DURATION = 2.6;
/** Seconds into the play when the first lamp starts changing colour. */
const START = 0.2;
/** Screen height of the nearest lamp's base in effect units (before intensity scaling). */
const BASE_Y = -0.8;
/** How much higher the far end of the row stands on screen per unit of depth. */
const RISE = 0.34;
/** How much smaller a far lamp is than the nearest one (0.32 of its size). */
const FAR = 0.32;

/**
 * The row. `calm` is the reduced-motion build: the same row changing colour in the same order, with steadier
 * lamps and fewer thrown sparks.
 */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { count, spacing, depth, height, glowSize, stepTime, flicker, reverse, sparks } = fx.p;
  const n = Math.max(3, Math.round(count));
  const k = Math.sqrt(fx.intensity);
  const sp = spacing * k;
  const dp = depth * k;
  const hgt = height * k;
  const gs = glowSize * k;
  const baseY = BASE_Y * k;
  const spanX = sp * (n - 1);
  // One quad holds the whole row in its projected layout, and every layer shares it.
  const halfW = spanX * 0.5 + gs * 1.55 + 0.14 * k;
  const topY = baseY + hgt + gs * 1.5 + 0.12 * k;
  const botY = baseY - gs * 0.88 * 0.4 * 1.3 - 0.12 * k;
  const halfH = Math.max(topY, -botY);
  const flipDur = Math.min(0.18, stepTime * 0.82);
  const flip = flipDur / Math.max(stepTime, 0.001);

  // The two states are painted with roles a recolour reaches: cool (the row before) and warm (after). If the game
  // gave colours, the first takes the cool state and the second the warm one; in the theme's own colours the cool
  // state is the flat theme's accent (blue in toon and pixel) or the soft theme's primary, and the warm state is gold.
  const recol = fx.recoloured();
  const flat = fx.look.solid > 0;
  const cool: Role = recol ? 'primary' : flat ? 'accent' : 'primary';
  const warm: Role = recol ? 'secondary' : 'gold';
  const flash: Role = recol ? 'accent' : 'core';
  const hot: Role = 'core';

  const phase = (u: number): number => (u * DURATION - START) / Math.max(stepTime, 0.001);
  const fade = keys([0, 0], [0.035, 1], [0.90, 1], [1, 0]);
  const common = {
    dur: DURATION,
    alpha: fade,
    size: [halfW, halfH] as const,
    p: {
      count: n, spacing: sp, depth: dp, height: hgt, glowSize: gs, phase, flip, reverse,
      flicker: calm ? flicker * 0.3 : flicker, halfW, halfH, fade, unit: k, baseY,
    },
  };
  const colors = { color: cool, color2: warm, color3: hot } as const;

  // 1. The standing lamp posts and their glass globes: the physical row the light happens to.
  fx.shape(lampRow, { ...common, name: 'lamps', ...colors, glow: 0.1 });

  // 2. Glow halos around the lamp heads, turning from the cool light to warm as each lamp flips.
  fx.shape(lampGlow, { ...common, name: 'glows', ...colors, glow: 0.85 });

  // 3. Pools of light on the floor beneath each lamp, lying flat on the ground in a 3D host.
  fx.shape(lampPools, { ...common, name: 'pools', space: 'ground', ...colors, glow: 0.35 });

  // 4. The flip flash: a four-point flare at the head and a ring racing out across the ground at the same lamp.
  const flashColors = { color: flash, color2: hot } as const;
  fx.shape(lampFlare, { ...common, name: 'flash', ...flashColors, glow: 0.95 });
  fx.shape(lampPulse, { ...common, name: 'flash', space: 'ground', ...flashColors, glow: 0.6 });

  // 5. Sparks thrown up in 3D around each head as its lamp changes colour, then the lamp ticks.
  const perLamp = Math.max(2, Math.round(sparks * fx.intensity * (calm ? 0.6 : 1)));
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const s = 1 - FAR * t;
    const bx = spanX * (t - 0.5);
    const by = baseY + t * dp * RISE;
    const hy = by + hgt * s;
    const rank = reverse > 0.5 ? n - 1 - i : i;
    const at = START + rank * stepTime;
    fx.field({
      name: 'sparks', sprite: 'mote', at, emit: 0.03, count: perLamp, life: [0.32, 0.62],
      from3d: { shape: 'sphere', at: [bx, hy, -by], r: 0.11 * s * k },
      speed: [0.8 * s * k, 2.3 * s * k], drag: 2.3, gravity: -1.3,
      size: [0.055 * k, 0.095 * k], sizeOver: keys([0, 1], [0.3, 0.85], [1, 0]),
      alphaOver: keys([0, 0.85], [0.18, 1], [0.68, 0.8], [1, 0]),
      color: [hot, flash, warm], glow: 0.95,
    });
    fx.sound('tick', { at, volume: 0.26 + 0.18 * (1 - t), pitch: 1.28 - 0.42 * t });
  }
}

export default defineEffect({
  id: 'light.amber-lamp-row',
  title: 'Amber lamp row',
  category: 'light',
  use: 'Play on a row of standing lamps when they shift from cool blue to amber one by one along the row.',
  find: {
    en: [
      'blue lamps turning amber sequentially',
      'row of lamps changing colour one by one',
      'sequential lamp colour change',
      'street lamps switching from blue to amber',
      'lamps turn amber in sequence',
      'warning lamps shifting colour down the row',
    ],
    zh: ['蓝灯依次变成琥珀色', '一排灯逐个变色', '路灯由蓝转琥珀', '灯列依次变色'],
  },
  events: ['attack.warning', 'scene.change'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  extentMax: 4.7,
  kind: 'lamprow',
  objects: ['lamps'],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of lamps standing in the row.' },
    spacing: { default: 0.9, min: 0.7, max: 1.2, about: 'Gap between neighbouring lamp posts along the row.' },
    depth: { default: 1.2, min: 0.7, max: 1.8, about: 'How far the row recedes into depth from the near end to the far end.' },
    height: { default: 1.15, min: 0.85, max: 1.5, about: 'Height of each lamp post from the floor to the glass globe.' },
    glowSize: { default: 0.52, min: 0.36, max: 0.72, about: 'Radius of the glow halo and the floor pool around each lamp.' },
    stepTime: { default: 0.24, min: 0.12, max: 0.28, about: 'Seconds between one lamp changing colour and the next.' },
    flicker: { default: 0.3, min: 0, max: 0.8, about: 'How much each lamp wavers in brightness; 0 for steady light.' },
    reverse: { default: 0, min: 0, max: 1, about: '0 starts at the near end; above halfway the change runs from the far end back.' },
    sparks: { default: 14, min: 6, max: 30, about: 'Sparks thrown up as each lamp changes colour.' },
  },
  variants: {
    blueToAmber: {
      about: 'Blue lamps turn amber one after another down the row, the plain warning signal.',
      colors: ['#2f8cff', '#ffb020', '#bfe8ff'],
    },
    farFirst: {
      about: 'Six shorter lamps start at the far end and race the change back toward the near end.',
      colors: ['#3fa9ff', '#ffae2a', '#d8ecff'],
      params: { reverse: 1, count: 6, spacing: 0.78, stepTime: 0.16 },
    },
    slowPatrol: {
      about: 'Three tall widely spaced lamps turn slowly, one long beat after another.',
      colors: ['#6fe8e0', '#ffbd4a', '#fff2c8'],
      params: { count: 3, spacing: 1.16, height: 1.42, stepTime: 0.28, glowSize: 0.66, sparks: 10 },
      speed: 0.82,
    },
    quickAlert: {
      about: 'A dense row of short lamps snaps to amber in a fast rapid-fire sweep.',
      colors: ['#59b8ff', '#ffca45', '#ffe9b0'],
      params: { count: 7, spacing: 0.72, stepTime: 0.12, height: 0.9, glowSize: 0.46, sparks: 24, flicker: 0.55 },
      speed: 1.12,
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
