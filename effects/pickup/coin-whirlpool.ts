import { bump, clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { tidalSpiral } from '../../shapes/tidal-spiral.ts';

type Param = 'coins' | 'radius' | 'turns' | 'flip' | 'coinSize' | 'shimmer' | 'eye' | 'curl';

/** How much the pool is squashed to a tilted view: its height over its width. */
const TILT = 0.55;

function pool(fx: Fx<Param>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const R = fx.p.radius * Math.sqrt(fx.intensity);
  const eye = fx.p.eye;
  const turns = Math.max(1, Math.round(fx.p.turns));
  const start = TAU * fx.rand.next();
  const close = { size: keys([0, 1], [0.7, 0.5], [1, 0]) };

  // ---- The water: a slow spiral of current that turns whole turns each period, so the loop joins.
  const turn = (u: number): number => start + (calm ? 0 : TAU * u);
  fx.shape(tidalSpiral, {
    name: 'water', space: 'ground', pos: [0, 0, 0.04], size: [R, R * TILT], close, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.12,
    p: { turn, eye, curl: fx.p.curl, arms: 3, rough: 0.7, surge: 0.4 },
  });
  fx.shape(tidalSpiral, {
    name: 'foam', space: 'ground', pos: [0, 0, 0.075], size: [R, R * TILT], close, color: 'accent', color2: 'core', glow: 0.8,
    p: { turn, eye, curl: fx.p.curl, arms: 3, rough: 0.7, surge: 0.4, foam: 1 },
  });
  fx.ribbon({
    name: 'water', space: 'ground', segments: 42, glow: 0.4,
    color: ['accent', 'primary', 'secondary'],
    width: 0.055 * R,
    alpha: 0.46,
    taper: s => Math.sin(Math.PI * s) ** 0.5,
    close: { size: close.size, alpha: keys([0, 1], [0.5, 1], [0.82, 0]) },
    path: (s, u): Vec3 => {
      const r = R * (eye * 1.15 + (0.88 - eye * 1.15) * (1 - s));
      const a = turn(u) - fx.p.curl * (1 - s) * 0.9 - TAU * 1.2 * s;
      const h = 0.06 + 0.34 * (1 - s) ** 1.35;
      return [r * Math.cos(a), TILT * r * Math.sin(a), h];
    },
  });

  // ---- The coins: each rides one lap of a tightening spiral, turning over, and slips under at the eye.
  // A coin's phase offsets its clock, and it is pinched to nothing where the lap wraps, so the loop joins.
  const n = Math.round(fx.p.coins * Math.min(1.6, Math.sqrt(fx.intensity)));
  const face = fx.p.coinSize * 0.5;
  const lead = 0.8; // how far out a coin starts, as a share of the radius
  for (let i = 0; i < n; i++) {
    const phase = (i + 0.35 * fx.rand.next()) / n;
    const a0 = TAU * (i * 0.381966 + 0.1 * fx.rand.next());
    const flip = Math.max(1, Math.round(fx.p.flip)) + (i % 2);
    const v = (u: number): number => (u + phase) % 1;
    const rad = (k: number): number => R * (eye * 1.3 + (lead - eye * 1.3) * (1 - k));
    const sink = (k: number): number => ease.smooth(clamp01((k - 0.72) / 0.26));
    const intro = (k: number): number => ease.smooth(clamp01(k / 0.07));
    const alive = (k: number): number => intro(k) * (1 - sink(k)) * (calm ? 1 : 1);
    const angle = (k: number): number => a0 - (calm ? 0.35 : 1) * TAU * turns * (k + 0.7 * k * k);
    const pos = (u: number): Vec3 => {
      const k = v(u);
      const r = rad(k);
      const bob = calm ? 0 : 0.04 * Math.sin(TAU * k * 2 + a0);
      return [r * Math.cos(angle(k)), TILT * r * Math.sin(angle(k)) - 0.28 * face * 3 * sink(k), 0.11 + 0.24 * (1 - k) * (1 - sink(k)) + bob];
    };
    const wide = (u: number): number => {
      const k = v(u);
      const c = calm ? 0.8 : Math.abs(Math.cos(Math.PI * flip * k));
      return face * Math.max(0.2, c) * alive(k);
    };
    const tall = (u: number): number => {
      const k = v(u);
      return face * (0.8 + 0.2 * Math.abs(Math.sin(Math.PI * flip * k))) * alive(k) * (1 - 0.35 * sink(k));
    };
    fx.shape(disc, {
      name: 'coins', space: 'ground', size: [wide, tall], pos, close, color: 'gold', color2: 'core', glow: 0.4,
      p: { radius: 0.6, hole: -0.1, bloom: 0.3 },
    });
  }

  // ---- The eye: a bright point at the throat that pulses as each coin goes down it.
  const eyeSize = R * (0.12 + eye * 0.9);
  if (soft) {
    fx.shape(glow, {
      name: 'eye', space: 'ground', pos: [0, 0, 0.02], size: [eyeSize * 2.2, eyeSize * 2.2 * TILT], color: 'core', color2: 'primary', close,
      alpha: (u: number) => 0.45 + 0.3 * Math.sin(TAU * u * 3 + 1), glow: 1, p: { power: 1.8 },
    });
  } else {
    fx.shape(disc, {
      name: 'eye', space: 'ground', pos: [0, 0, 0.02], size: [eyeSize, eyeSize * TILT], color: 'core', color2: 'core', close, glow: 0, p: { radius: 0.8, hole: -0.1, bloom: 0 },
    });
  }

  // ---- The shimmer: sparkles flicking on over the water as the coins catch the light. Lives of 0.5 s divide the period.
  if (fx.p.shimmer >= 1) {
    fx.sprites({
      name: 'shimmer', space: 'ground', sprite: 'flare', rate: fx.p.shimmer * fx.intensity * (calm ? 0.6 : 1), life: [0.3, 0.5],
      from: { shape: 'box', w: 1.5 * R, h: 1.5 * R * TILT, at: [0, 0] },
      depthOffset: p => 0.08 + p.r[1] * 0.34 * R,
      speed: [0, 0.3], size: [0.07, 0.16],
      sizeOver: bump(0.4), rot: [0, 1.5], color: ['core', 'accent', 'core', 'primary'], glow: 1, alphaOver: flat ? fade(0, 0) : bump(0.4),
      close: { size: keys([0, 1], [0.35, 0]) },
    });
  }

  fx.sound('rain', { loop: true, volume: 0.3 });
  fx.sound('coin', { when: 'stop', volume: 0.5 });
}

export default defineEffect({
  id: 'pickup.coin-whirlpool',
  title: 'Coin whirlpool',
  category: 'pickup',
  use: 'Coins turn over and spiral down a glittering whirlpool: a treasure drain, a swallowed fortune, a gold sink. Play it at the middle of the pool.',
  find: {
    en: ['swirling coins sinking shimmer', 'spinning sinking coin whirlpool', 'coin whirlpool', 'coins swirling down a drain', 'sinking gold coins', 'treasure whirlpool', 'coin vortex'],
    zh: ['旋转下沉的金币', '金币漩涡', '金币旋涡', '闪烁的下沉金币'],
  },
  events: ['item.drop', 'water.splash'],
  kind: 'vortex',
  objects: ['coins'],
  timing: 'loop',
  duration: 3,
  release: 0.6,
  extent: 2.1,
  extentMax: 3.1,
  params: {
    coins: { default: 8, min: 3, max: 11, about: 'How many coins ride the whirlpool at once.' },
    radius: { default: 2, min: 1.2, max: 2.9, about: 'Reach of the pool in units.' },
    turns: { default: 2, min: 1, max: 4, about: 'Whole laps each coin makes on its way down; a higher number winds tighter.' },
    flip: { default: 2, min: 1, max: 5, about: 'How many times a coin turns over on its way down.' },
    coinSize: { default: 1, min: 0.5, max: 1.7, about: 'Size of each coin.' },
    shimmer: { default: 14, min: 0, max: 36, about: 'How many sparkles per second flick on over the water; 0 for none.' },
    eye: { default: 0.14, min: 0.06, max: 0.26, about: 'Share of the radius left open at the throat where the coins go under.' },
    curl: { default: 6, min: 3.2, max: 10, about: 'How tightly the current winds, in radians per radius.' },
  },
  variants: {
    drain: {
      about: 'A few coins corkscrew quickly down a small, tight drain of cool water.',
      colors: { primary: '#4ab8ff', secondary: '#1f5fb0', accent: '#9fe4ff', core: '#e6f8ff', gold: '#ffd24a' },
      speed: 1.3, params: { coins: 5, radius: 1.4, turns: 3, eye: 0.09, curl: 9, shimmer: 8 },
    },
    jackpot: {
      about: 'A wide golden pool crowded with big coins and plenty of sparkle.',
      colors: { primary: '#ffc83a', secondary: '#b8650a', accent: '#fff08a', core: '#fffbe0', gold: '#ffd24a' },
      params: { coins: 11, coinSize: 1.4, radius: 2.7, shimmer: 32, flip: 4 },
    },
    cursed: {
      about: 'A slow violet sinkhole that drags a handful of tarnished coins down without sparkle.',
      colors: { primary: '#9a5cff', secondary: '#3a1a80', accent: '#d2a8ff', core: '#f3e8ff', gold: '#a8a060' },
      speed: 0.6, params: { coins: 5, turns: 1, eye: 0.22, curl: 4, shimmer: 0, flip: 1 }, parts: { foam: { off: true } },
    },
  },
  build(fx) {
    pool(fx, false);
  },
  reduced(fx) {
    pool(fx, true);
  },
});
