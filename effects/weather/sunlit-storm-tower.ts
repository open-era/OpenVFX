import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { sunHalo, towerBillow } from '../../shapes/storm-tower.ts';

type Params = 'height' | 'girth' | 'tiers' | 'lean' | 'rise' | 'puffs' | 'sun' | 'billow';

const UP = Math.PI / 2;
// 6 s: a whole number of drawings in the stepped themes (90 at 15 fps, 72 at 12 fps).
const PERIOD = 6;

function buildTower(fx: Fx<Params>, calm: boolean): void {
  const { height, girth, tiers, lean, rise, puffs, sun, billow } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const motion = calm ? 0.22 : 1;
  const gs = girth * k;
  const count = Math.max(3, Math.round(tiers));
  const baseY = 0.48 * gs;
  const topY = height * k - 0.60 * gs;
  const span = Math.max(0.5 * gs, topY - baseY);
  const shrink = keys([0, 1], [0.42, 0.88], [0.8, 0], [1, 0]);
  const shrinkFast = keys([0, 1], [0.3, 0], [1, 0]);
  const breath = (u: number, phase: number, amp: number): number =>
    1 + amp * motion * Math.sin(TAU * (u + phase));
  const swayX = (u: number, lift: number): number =>
    motion * 0.045 * gs * lift * Math.sin(TAU * (u + 0.18));

  // 1. sunHalo: a low sun peeking out behind the sunlit crown, keeping the tower framed.
  const crownX = lean * gs * 1.6 * 0.78;
  const sunX = crownX + 0.50 * gs;
  const sunY = topY + 0.20 * gs;
  fx.shape(sunHalo, {
    name: 'sunHalo', dur: PERIOD,
    pos: (u) => [sunX, sunY + (calm ? 0 : 0.03 * gs * Math.sin(TAU * (u + 0.1)))],
    size: (u) => gs * (0.86 + 0.24 * sun) * breath(u, 0.3, 0.025),
    color: 'core', color2: 'gold', color3: 'primary',
    glow: soft ? 0.75 : 0,
    p: { sun, rays: 0.85, phase: (u) => u },
    close: { size: shrink },
  });

  // 2. Cloud tiers: a heavy base, billowing body and sunlit crown, each a ray-marched volume whose billow
  //    fallback is the same cloud lobe on ordinary 2D hosts. Water droplets keep each tier's theme colours.
  for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1);
    const seed = fx.rand.next();
    const jx = fx.rand.next() - 0.5;
    const jw = fx.rand.next() - 0.5;
    const bottom = i === 0;
    const top = i === count - 1;
    const cool = bottom || t < 0.36;
    const name = bottom ? 'stormBase' : top ? 'sunCrown' : 'towerBody';
    const profile = 1.23 - 0.50 * Math.sin(Math.PI * t) + 0.15 * t * t;
    const w = gs * profile * (1 + 0.07 * jw);
    const vh = gs * (0.59 + 0.16 * t) * (1 + 0.05 * jx);
    const x0 = lean * gs * 1.6 * (t - 0.22) + 0.04 * gs * jx;
    const y0 = baseY + span * t;
    const lit = bottom ? 0.34 + 0.38 * sun : top ? Math.min(1, sun * 1.12) : sun;
    fx.volume({
      name, material: 'water', fallback: towerBillow,
      dur: PERIOD,
      pos: (u) => [x0 + swayX(u, t + 0.2), y0 + (calm ? 0 : 0.014 * gs * Math.sin(TAU * (u + seed)))],
      size: [(u) => w * breath(u, seed, 0.024), (u) => vh * breath(u, seed + 0.12, 0.022)],
      thickness: 0.82,
      density: bottom ? 1.15 : top ? 0.85 : 1,
      turbulence: 0.45 + 0.4 * billow,
      flow: 0.28 + 0.14 * motion,
      color: cool ? 'primary' : 'core',
      color2: cool ? 'accent' : 'primary',
      color3: 'secondary',
      glow: soft ? (top ? 0.22 : 0.05) : 0,
      p: { relief: billow, sun: lit, roll: calm ? 0.35 : 1, seed },
      close: { size: shrink },
    });
  }

  // 3. Shoulders and low foot: side lobes that merge the middle tiers into a billowing cauliflower body
  //    and widen the heavy dark base.
  for (const [t, side, kind] of [[0.30, -1, 'towerBody'], [0.62, 1, 'towerBody'], [0.94, -1, 'sunCrown'], [0.86, 1, 'towerBody'], [0.04, -1, 'stormBase'], [0.04, 1, 'stormBase']] as const) {
    const seed = fx.rand.next();
    const body = kind === 'towerBody';
    const crown = kind === 'sunCrown';
    const cool = kind === 'stormBase' || t < 0.36;
    const w = gs * (body ? 0.63 : crown ? 0.60 : 0.67) * (1 + 0.08 * (fx.rand.next() - 0.5));
    const vh = gs * (body ? 0.48 : crown ? 0.50 : 0.37);
    const x0 = lean * gs * 1.6 * (t - 0.22) + side * gs * (crown ? 0.44 : body ? 0.40 : 0.74);
    const y0 = baseY + span * t;
    fx.volume({
      name: kind, material: 'water', fallback: towerBillow,
      dur: PERIOD,
      pos: (u) => [x0 + swayX(u, t + 0.15), y0 + (calm ? 0 : 0.012 * gs * Math.sin(TAU * (u + seed + 0.4)))],
      size: [(u) => w * breath(u, seed, 0.022), (u) => vh * breath(u, seed + 0.1, 0.02)],
      thickness: 0.8, density: body ? 0.95 : 1.1, turbulence: 0.4 + 0.35 * billow, flow: 0.24 + 0.1 * motion,
      color: cool ? 'primary' : 'core',
      color2: cool ? 'accent' : 'primary',
      color3: 'secondary',
      glow: soft ? (crown ? 0.2 : 0.05) : 0,
      p: { relief: billow, sun: body || crown ? sun : 0.3 + 0.35 * sun, roll: calm ? 0.3 : 1, seed },
      close: { size: shrink },
    });
  }

  // 4. risingPuffs: 3D puffs of vapour born in a box at the storm base and climbing through the tower,
  //    darkening in the base shade and brightening into sunlit cream as they rise.
  const pace = calm ? 0.6 : 1;
  const lifeScale = 1 / (0.65 + 0.35 * rise) / Math.sqrt(pace);
  fx.field({
    name: 'risingPuffs', sprite: 'puff',
    rate: puffs * fx.intensity * (calm ? 0.5 : 1) * (flat ? 0.32 : 1),
    life: [1.55 * lifeScale, 2.75 * lifeScale],
    from3d: { shape: 'box', w: gs * 1.85, h: 0.52 * gs, d: gs * 1.25, at: [0, baseY + 0.08 * gs, 0] },
    dir: UP, spread: 0.66, tilt: 0.08,
    speed: [0.17 * span * rise * pace, 0.32 * span * rise * pace],
    gravity: -0.22 * span * pace, drag: 0.5, gravityZ: 0, dragZ: 0.5,
    size: [0.30 * gs * (flat ? 1.3 : 1), 0.64 * gs * (flat ? 1.3 : 1)],
    sizeOver: keys([0, 0.32], [0.28, 0.86], [0.68, 1], [1, 0.42]),
    alphaOver: keys([0, 0], [0.14, 1], [0.68, 0.92], [1, 0]),
    rot: [0, TAU], spin: [-0.5, 0.5],
    flow: { strength: 0.2 * motion, scale: 0.75, scroll: 0.55, z: 0.16 * motion },
    color: ['secondary', 'primary', 'gold'],
    glow: soft ? 0.12 : 0,
    close: { size: shrinkFast },
  });

  // 5. sunMotes: specks of sunlit vapour catching the warm light around the crown.
  fx.field({
    name: 'sunMotes', sprite: 'mote',
    rate: (8 + 0.7 * puffs) * fx.intensity * (calm ? 0.6 : 1),
    life: [1.1, 2.3],
    from3d: { shape: 'box', w: gs * 1.8, h: gs * 1.1, d: gs * 0.9, at: [sunX * 0.4, sunY * 0.82 - 0.2, 0] },
    dir: UP, spread: 1.6, tilt: 0.1,
    speed: [0.04, 0.2],
    gravity: -0.05, drag: 0.4,
    size: [0.045, 0.095],
    sizeOver: keys([0, 0.2], [0.4, 1], [1, 0.25]),
    alphaOver: keys([0, 0], [0.18, 1], [0.72, 0.85], [1, 0]),
    flow: { strength: 0.12 * motion, scale: 0.6, scroll: 0.7, z: 0.06 },
    color: ['core', 'gold', 'accent'],
    glow: soft ? 0.9 : 0,
    close: { size: shrinkFast },
  });

  fx.sound('wind', { loop: true, volume: 0.14, pitch: 0.7 });
}

export default defineEffect({
  id: 'weather.sunlit-storm-tower',
  title: 'Tall sunlit storm cloud',
  category: 'weather',
  use: 'Place over an open sky when a tall sunlit storm cloud should tower up and billow, for weather backdrops and storm build-ups.',
  find: {
    en: ['tall sunlit storm cloud rising', 'rising cumulonimbus tower', 'sunlit storm cloud', 'towering storm cloud building', 'billowing thunderhead rising', 'tall cloud column rising'],
    zh: ['高耸的晴光雷暴云升起', '升起的巨大积雨云', '阳光照亮的雷暴云塔', '翻涌上升的乌云', '高耸风暴云'],
  },
  events: ['weather.fog', 'weather.storm'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.9,
  attack: 0,
  extent: 2.05,
  extentMax: 3.8,
  center: [0.1, 1.95],
  kind: 'vapour',
  objects: [],
  params: {
    height: { default: 3.7, min: 2.6, max: 4.8, about: 'Height of the tower from base to crown top in units.' },
    girth: { default: 0.95, min: 0.7, max: 1.25, about: 'Half-width of the broadest billows in units.' },
    tiers: { default: 5, min: 3, max: 7, about: 'Number of cloud tiers stacked up the tower.' },
    lean: { default: 0.16, min: -0.42, max: 0.42, about: 'Sideways lean of the crown from base to top, as a share of the girth.' },
    rise: { default: 1, min: 0.4, max: 1.8, about: 'Upward speed of the rising puffs, 1 is a steady climb.' },
    puffs: { default: 28, min: 14, max: 64, about: 'Puffs of vapour born each second at the storm base.' },
    sun: { default: 0.8, min: 0.25, max: 1, about: 'Strength and reach of the warm sunlight on the crown and halo.' },
    billow: { default: 0.8, min: 0.35, max: 1, about: 'Depth of the lumpy billows across each cloud tier.' },
  },
  variants: {
    anvil: {
      about: 'A short, broad storm cloud with a wide sunlit anvil top at sunset.',
      colors: ['#ffd27a', '#8a6a9c', '#f6a56b', '#fff6d6'],
      params: { height: 3, girth: 1.15, tiers: 4, lean: 0.3, billow: 0.55, sun: 0.9 },
    },
    tempest: {
      about: 'A very tall dark thunderhead with a narrow sunlit edge and many fast rising puffs.',
      colors: ['#9fb6d8', '#243152', '#5f7ba8', '#e8f4ff'],
      speed: 0.85,
      params: { height: 4.5, girth: 1, tiers: 6, sun: 0.42, puffs: 58, rise: 1.35, billow: 0.95 },
    },
    morningMini: {
      about: 'A small bright morning cloud tower for calm weather.',
      colors: ['#fff0c2', '#6f93c4', '#ffc58a', '#ffffff'],
      scale: 0.8,
      params: { height: 2.7, girth: 0.74, tiers: 3, sun: 0.95, puffs: 20, lean: 0.1 },
    },
    sheared: {
      about: 'A high wind-sheared tower leaning hard with fast streaming puffs.',
      colors: ['#fff0c8', '#5c6f96', '#d9a165', '#ffffff'],
      speed: 1.1,
      params: { height: 4.2, lean: 0.42, rise: 1.55, billow: 0.9, puffs: 44 },
    },
  },
  build(fx) { buildTower(fx, false); },
  reduced(fx) { buildTower(fx, true); },
});
