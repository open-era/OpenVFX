import { bump, clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { icyFeather } from '../../shapes/icy-feather-curl.ts';

type Param = 'count' | 'size' | 'curl' | 'spread' | 'rise' | 'swirl' | 'bob' | 'motes' | 'glints';

const duration = 3.4;
const smooth = (t: number) => ease.smooth(clamp01(t));
const UP = Math.PI / 2;

function build(fx: Fx<Param>): void {
  const { count, size, curl, spread, rise, swirl, bob, motes, glints } = fx.p as Record<Param, number>;
  const calm = fx.reduced;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const solid = fx.look.solid > 0;
  const n = Math.max(3, Math.round(count));
  const sway = bob * (calm ? 0.45 : 1);
  const turn = swirl * (calm ? 0.3 : 1);
  const curlAmt = curl * (calm ? 0.72 : 1);
  const fluff = size * k * 0.95;
  const reach = spread * k;
  const lift = rise * k;
  const vis = (u: number) => smooth(u / 0.075) * smooth((1 - u) / 0.16);

  // ---- 1. Frost halo and an ice ring opening beneath the flock as the first feathers start to curl.
  if (soft) {
    fx.shape(glow, {
      name: 'frost', at: 0.03, dur: 1.15, pos: [0, lift * 0.62], size: reach * 0.9 + fluff * 0.35,
      color: 'primary', color2: 'secondary', glow: 0.85,
      alpha: keys([0, 0], [0.2, 0.38], [0.58, 0.2], [1, 0]),
      p: { radius: 1, power: 2 },
    });
  }
  fx.shape(ring, {
    name: 'frost', at: 0.05, dur: 1.0, pos: [0, lift * 0.45], size: reach * 0.95 + fluff * 0.3,
    color: 'accent', color2: 'core', glow: soft ? 0.8 : 0.14,
    alpha: keys([0, 0.5], [0.12, 0.88], [0.5, 0.52], [0.86, 0.2], [1, 0]),
    p: { radius: ramp(0.12, 0.94, ease.outCubic), width: keys([0, 0.12], [0.38, 0.07], [1, 0.006]), bloom: 1 },
  });

  // ---- 2. Ice motes and small shards drifting up around the flock while it curls into place.
  fx.sprites({
    name: 'motes', sprite: 'mote', at: 0.03, count: Math.round(motes * 0.8 * fx.intensity),
    emit: 0.72, life: [0.55, 1.0],
    from: { shape: 'disc', r: reach * 0.42 },
    speed: [0.08 * k, 0.42 * k], drag: 1.6, gravity: -0.24 * k,
    wobble: { amp: 0.1 * k, freq: 1.6 },
    size: [0.085 * size * k, 0.16 * size * k],
    sizeOver: keys([0, 0.1], [0.18, 1], [0.7, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.15, 0.95], [0.64, 0.82], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: soft ? 0.95 : 0.2,
  });
  fx.sprites({
    name: 'motes', sprite: 'shard', at: 0.06, count: Math.round(motes * 0.5 * fx.intensity),
    emit: 0.68, life: [0.55, 1.0],
    from: { shape: 'disc', r: reach * 0.46 },
    speed: [0.08 * k, 0.42 * k], drag: 1.5, gravity: -0.28 * k,
    size: [0.06 * size * k, 0.115 * size * k], aspect: [1.5, 2.3],
    rot: [0, TAU], spin: calm ? 0 : [-1.2, 1.2],
    sizeOver: keys([0, 0.2], [0.14, 1], [0.72, 0.88], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.68, 0.88], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.55 : 0.12,
  });

  // ---- 3. The frost feathers: each spirals inward and up, curls tight on the way, then hovers and bobs.
  for (let i = 0; i < n; i++) {
    const salt = fx.rand.next();
    const a = (i / n) * TAU + (salt - 0.5) * 0.5 + 0.4;
    const ringR = reach * (0.68 + 0.32 * fx.rand.next());
    const hx = ringR * Math.cos(a);
    const hy = lift + reach * 0.42 * Math.sin(a) + (fx.rand.next() - 0.5) * 0.12 * k;
    const tilt = a + Math.PI / 2 + (salt - 0.5) * 0.85;
    const dir = salt < 0.5 ? -1 : 1;
    const startA = a + turn * dir * 1.05;
    const startR = reach * (0.2 + 0.16 * fx.rand.next());
    const startY = -0.3 * k + 0.18 * salt;
    const delay = 0.015 + (i / n) * 0.1 + fx.rand.next() * 0.06;
    const travel = 0.62;
    const phase = fx.rand.next() * TAU;
    const own = fluff * (0.78 + 0.34 * fx.rand.next());
    const travelU = (u: number) => ease.outCubic(clamp01((u - delay) / travel));
    const settleU = (u: number) => smooth((u - delay - travel) / 0.09);
    const hovT = (u: number) => u * duration * 1.7;
    const pos = (u: number): [number, number] => {
      const c = travelU(u);
      const ang = startA + (a - startA) * c;
      const rad = startR + (ringR - startR) * c;
      const arc = Math.sin(Math.PI * c) * 0.22 * reach * dir;
      const st = settleU(u);
      const bx = sway * 0.55 * Math.cos(phase + hovT(u) * 1.05) * st;
      const by = sway * Math.sin(phase + hovT(u)) * st;
      return [
        rad * Math.cos(ang) - arc * Math.sin(ang) + bx,
        startY + (hy - startY) * c + arc * Math.cos(ang) * 0.5 + by,
      ];
    };
    const rot = (u: number) => {
      const c = travelU(u);
      const spin = (1 - c) * turn * dir * 1.15;
      return tilt + spin + Math.sin(phase + hovT(u) * 0.85) * 0.14 * settleU(u);
    };
    const curlCurve = (u: number) => {
      const c = travelU(u);
      const tight = smooth((u - 0.82) / 0.16);
      return curlAmt * (1.35 - 0.5 * c) * (1 + 0.25 * tight);
    };
    const role = i % 2;
    fx.shape(icyFeather, {
      name: 'feathers', dur: duration,
      pos,
      rot,
      size: u => own * (solid ? vis(u) : 0.6 + 0.4 * vis(u)),
      alpha: solid ? 1 : vis,
      color: role === 1 ? 'accent' : 'primary',
      color2: role === 1 ? 'primary' : 'secondary',
      color3: 'core',
      glow: soft ? 0.16 : 0,
      p: { curl: curlCurve, bow: 0.1 + 0.16 * salt, jag: 0.45 + 0.35 * fx.rand.next(), salt },
    });
  }

  // ---- 4. Ice glints twinkling around the hovering flock.
  if (glints >= 1) {
    fx.sprites({
      name: 'glints', sprite: 'flare', at: 0.36, count: Math.round(glints * fx.intensity),
      emit: 1.45, life: [0.26, 0.52],
      from: { shape: 'disc', at: [0, lift * 0.85], r: reach * 0.8 },
      speed: [0, 0.16 * k], drag: 2.5,
      size: [0.08 * k, 0.15 * k], sizeOver: bump(0.32),
      rot: [0, Math.PI], spin: calm ? 0 : [-1.4, 1.4],
      color: ['core', 'accent', 'primary'], glow: soft ? 1 : 0.22,
    });
  }

  // ---- 5. Loose down flakes shed from the hovering feathers.
  fx.sprites({
    name: 'down', sprite: 'petal', at: 0.42, count: Math.round(motes * 0.32 * fx.intensity),
    emit: 1.55, life: [0.55, 1.0],
    from: { shape: 'disc', at: [0, lift * 0.75], r: reach * 0.45 },
    dir: UP, spread: 2.6, speed: [0.12 * k, 0.4 * k], drag: 1.8, gravity: 0.26 * k,
    size: [0.07 * size * k, 0.13 * size * k], aspect: [1.5, 2.2],
    rot: [0, TAU], spin: calm ? 0 : [-1.6, 1.6],
    wobble: { amp: 0.14 * k, freq: 1.5 },
    sizeOver: keys([0, 0.12], [0.15, 1], [0.72, 0.92], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.62, 0.95], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.65 : 0.14,
  });

  fx.sound('whoosh', { at: 0.02, pitch: 1.4, volume: 0.16 });
  fx.sound('sparkle', { at: 0.4, pitch: 1.32, volume: 0.32 });
}

export default defineEffect({
  id: 'ice.curling-frost-feathers',
  title: 'Curling frost feathers',
  category: 'ice',
  kind: 'motes',
  objects: [],
  use: 'Play above a frozen spell target as a flock of ice feathers curls inward, then hangs hovering in the air.',
  find: {
    en: ['icy feathers curling then hovering', 'frost feathers hover', 'ice feather flock', 'curling snow feathers'],
    zh: ['冰羽卷起后悬浮', '寒霜羽毛盘旋巡航', '冰晶羽毛', '羽毛卷曲悬停'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration,
  elemental: true,
  center: [0, 0.65],
  extent: 2.0,
  extentMax: 2.6,
  params: {
    count: { default: 7, min: 4, max: 12, about: 'Number of frost feathers in the hover.' },
    size: { default: 0.52, min: 0.36, max: 0.72, about: 'Length of each frost feather in units.' },
    curl: { default: 0.4, min: 0.14, max: 0.66, about: 'How tightly each feather tip curls over.' },
    spread: { default: 1.45, min: 0.9, max: 1.9, about: 'Radius of the hovering feather ring in units.' },
    rise: { default: 0.95, min: 0.5, max: 1.4, about: 'Height the feathers hover at in units.' },
    swirl: { default: 1.6, min: 0.6, max: 2.4, about: 'Radians each feather turns while curling in.' },
    bob: { default: 0.14, min: 0.04, max: 0.26, about: 'Amplitude of the slow hover bob in units.' },
    motes: { default: 24, min: 8, max: 48, about: 'Loose ice motes and down shed around the feathers.' },
    glints: { default: 10, min: 0, max: 18, about: 'Twinkling ice glints around the hover; 0 for none.' },
  },
  variants: {
    slowHover: {
      about: 'A calm, lingering drift of larger feathers that hang longer before they fade.',
      speed: 0.82, colors: ['#9fdcff', '#3b69d6', '#ffffff'],
      params: { count: 6, size: 0.66, curl: 0.52, bob: 0.17, swirl: 1.1, glints: 8 },
    },
    tightFlurry: {
      about: 'A quick, dense swirl of many small feathers curling tightly into a tight hover.',
      speed: 1.32, params: { count: 12, size: 0.42, curl: 0.3, spread: 0.96, rise: 0.82, swirl: 2.3, bob: 0.06, motes: 42, glints: 16 },
    },
    frostCrown: {
      about: 'A few broad, deeply curled feathers hovering high like a frozen crown.',
      colors: ['#b7f0e6', '#2f86a8', '#f2ffff'],
      params: { count: 5, size: 0.72, curl: 0.64, spread: 1.65, rise: 1.2, swirl: 0.7, bob: 0.09, motes: 14, glints: 6 },
    },
  },
  build,
  reduced: build,
});
