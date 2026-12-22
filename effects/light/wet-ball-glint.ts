import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { wetBall, wetBallSheen, wetBallFlare, wetPuddle } from '../../shapes/wet-ball-glint.ts';

type Controls = 'radius' | 'width' | 'angle' | 'crossing' | 'trailing' | 'flare' | 'droplets' | 'pool' | 'beads' | 'ripples';

function paint(fx: Fx<Controls>, calm: boolean): void {
  const { radius, width, angle, crossing, trailing, flare, droplets, pool, beads, ripples } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.range(0, 20);
  // One shared envelope: the wet ball swells up from its contact point, holds, then recedes.
  const open = keys([0, 0], [0.07, 0.72], [0.15, 1], [0.79, 1], [0.88, 0.66], [0.97, 0], [1, 0]);
  const t0 = 0.12;
  const t1 = t0 + 0.76 * crossing;
  const prog = (u: number) => Math.max(0, Math.min(1, (u - t0) / (t1 - t0)));
  const pass = (u: number) => 2 * prog(u) - 1;
  const glintPulse = (u: number) => {
    if (calm) return Math.pow(Math.max(0, Math.sin(Math.PI * Math.max(0, Math.min(1, u)))), 0.6);
    const t = prog(u);
    return t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t);
  };
  const elev = 0.27;
  const span = 2.45;
  const ce = Math.cos(elev), se = Math.sin(elev);
  const ct = Math.cos(angle), st = Math.sin(angle);
  // The 3D highlight normal: view-plane halfway between the viewer and a light sweeping round a tilted axis.
  const glint = (u: number): [number, number, number] => {
    const az = calm ? 0.34 * Math.sin(TAU * u) : pass(u) * span;
    const lx0 = ce * Math.sin(az);
    const lx = lx0 * ct - se * st;
    const ly = lx0 * st + se * ct;
    const lz = ce * Math.cos(az);
    const hyp = Math.hypot(lx, ly, lz + 1);
    return [lx / hyp, ly / hyp, (lz + 1) / hyp];
  };
  const rad = (u: number) => R * open(u);
  const quad = (u: number) => (R / 0.78) * open(u);
  const bead = Math.sqrt(Math.max(0, beads)) * 1.35;
  const film = Math.round(ripples);
  const filmTime = (u: number) => (calm ? u * 0.4 : u * 1.8);

  // ---- 1. Wet pool on the ground around the ball's contact point: spreading rings and the reflected glint smear.
  const poolQuad = (u: number) => R * pool * open(u);
  fx.shape(wetPuddle, {
    name: 'puddle', space: 'ground', dur: fx.duration, size: [poolQuad, poolQuad],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: flat ? 0 : 0.28,
    p: {
      x: (u) => glint(u)[0] / pool,
      beam: (u) => glintPulse(u) * (0.35 + 0.65 * glint(u)[2]) * (calm ? 0.55 : 1),
      spread: 0.16 + 0.55 * width,
      rings: Math.max(2, Math.round(ripples)),
      phase,
      time: (u) => (calm ? u * 0.5 : u * 2.4),
    },
  });

  // ---- 2. The wet ball body, standing on its contact point.
  fx.shape(wetBall, {
    name: 'ball', dur: fx.duration, size: quad, pos: (u) => [0, rad(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { beads: bead, film, phase, time: filmTime, amp: 0.07 },
  });

  // ---- 3. The moving sheen wrapping round the curved face of the ball.
  fx.shape(wetBallSheen, {
    name: 'sheen', dur: fx.duration, size: quad, pos: (u) => [0, rad(u)],
    color: 'core', color2: 'primary', color3: 'accent', glow: flat ? 0 : 0.7,
    p: {
      az: (u) => (calm ? 0.34 * Math.sin(TAU * u) : pass(u) * span),
      tilt: angle, elev,
      width, trail: trailing, echo: 0.34,
      film, phase, time: filmTime, amp: 0.075, beads: bead,
    },
  });

  // ---- 4. The four-point glint flare riding the highlight as it passes over the sphere.
  const flareQuad = (u: number) => {
    const g = glint(u);
    return R * flare * 1.5 * open(u) * glintPulse(u) * (0.45 + 0.55 * g[2]) * (calm ? 0.66 : 1);
  };
  fx.shape(wetBallFlare, {
    name: 'glint', dur: fx.duration, rot: (u) => angle + 0.4 * pass(u),
    size: flareQuad,
    pos: (u) => {
      const g = glint(u);
      const rr = rad(u);
      return [g[0] * rr, rr + g[1] * rr];
    },
    color: 'core', color2: 'accent', color3: 'primary', glow: flat ? 0 : 0.8,
    p: { long: 0.9, short: 0.66, waist: 0.1, hub: 0.18, halo: 0.46 },
  });

  // ---- 5. Dew droplets lifting off the wet ball in 3D and falling under real gravity.
  const count = Math.round(droplets * fx.intensity);
  if (count > 0) {
    fx.field({
      name: 'droplets', sprite: 'mote', count,
      at: fx.duration * 0.05, emit: fx.duration * 0.56,
      life: [0.32, 0.62],
      from3d: { shape: 'sphere', r: R * 0.98, at: [0, R, 0] },
      speed: calm ? [0.05 * R, 0.16 * R] : [0.25 * R, 0.8 * R],
      gravity: 1.8, drag: 0.7,
      size: [0.05, 0.1], sizeOver: keys([0, 0.4], [0.18, 1], [0.72, 0.8], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 1], [0.7, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: flat ? 0.35 : 0.95,
    });
  }

  const mid = (t0 + t1) / 2;
  fx.sound('shimmer', { at: 0.12 * fx.duration, volume: 0.17 });
  fx.sound('sparkle', { at: Math.min(0.88, mid) * fx.duration, volume: 0.16, pitch: 1.1 });
}

export default defineEffect({
  id: 'light.wet-ball-glint',
  title: 'Moving glint across a wet ball',
  category: 'light',
  use: 'Centre this on a glossy wet ball resting on the floor as a passing light sweeps a bright glint around its curved face and reflects in the wet puddle below.',
  find: {
    en: ['moving glint across wet ball', 'glint sweeping over a wet sphere', 'specular highlight moving round a wet ball', 'wet ball shine', 'wet ball light sweep', 'glossy wet ball glint'],
    zh: ['湿球上的移动高光', '湿球面扫光', '水球反光', '球面光泽移动', '湿球闪光'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: 1.7,
  extent: 2.0,
  center: [0, 0.42],
  extentMax: 3.0,
  kind: 'sweep',
  objects: ['ball'],
  params: {
    radius: { default: 1.05, min: 0.72, max: 1.35, about: 'Radius of the wet ball in units.' },
    width: { default: 0.17, min: 0.1, max: 0.3, about: 'Half-width of the moving sheen band as a share of the ball radius.' },
    angle: { default: 0.44, min: -0.9, max: 0.9, about: 'Slant of the glint path around the curved face in radians.' },
    crossing: { default: 0.78, min: 0.5, max: 0.92, about: 'Fraction of the play the glint takes to sweep from limb to limb.' },
    trailing: { default: 0.5, min: 0, max: 1, about: 'Strength of the trailing wet reflection behind the main glint; 0 for none.' },
    flare: { default: 0.55, min: 0.25, max: 0.82, about: 'Reach of the four-point glint star relative to the ball radius.' },
    droplets: { default: 16, min: 0, max: 36, about: 'Dew droplets thrown off the ball in 3D; 0 for none.' },
    pool: { default: 1.45, min: 1, max: 2.0, about: 'Half-width of the wet pool on the ground in ball radii.' },
    beads: { default: 11, min: 0, max: 22, about: 'Water beads resting on the ball face; 0 for none.' },
    ripples: { default: 5, min: 2, max: 8, about: 'Ripple count of the water film and pool rings.' },
  },
  variants: {
    dewy: {
      about: 'A cool pale wet ball crowded with beads under a wide slow sheen and a mist of droplets.',
      colors: ['#7ce8ff', '#143a63', '#d9fdff', '#ffffff'],
      params: { width: 0.24, flare: 0.4, droplets: 28, beads: 19, crossing: 0.88, pool: 1.75, ripples: 7 },
      speed: 0.9,
    },
    sunlit: {
      about: 'An amber ball with a tight bright glint and a strong trailing reflection in a warm pool.',
      colors: ['#ffb347', '#6b2f1c', '#ffd978', '#fff8dd'],
      params: { width: 0.14, flare: 0.74, trailing: 0.9, crossing: 0.62, beads: 8, droplets: 8, pool: 1.35 },
      speed: 1.15,
    },
    bareGlint: {
      about: 'Only the moving sheen, glint star and droplets, for laying over a wet ball the game draws itself.',
      parts: { ball: { off: true }, puddle: { off: true } },
      params: { width: 0.13, flare: 0.64, trailing: 0.35, droplets: 12, crossing: 0.7 },
    },
    slowPool: {
      about: 'A low slow glide of a glint across a broad rippling pool with many beads.',
      params: { angle: 0.06, crossing: 0.9, pool: 1.95, ripples: 8, beads: 16, trailing: 0.75, flare: 0.48, width: 0.2 },
      speed: 0.72,
    },
    soilNose: {
      about: 'A small dark wet nose with a tight bright glint in a patch of damp brown soil, for a snout snuffling near the dirt.',
      colors: ['#2f1f18', '#120c09', '#9c745b', '#fff3e6'],
      parts: {
        puddle: { colors: ['#5b4430', '#2b1d12', '#8a7458'], glow: 0.2 },
      },
      params: { radius: 0.86, width: 0.12, angle: 0.32, crossing: 0.66, trailing: 0.25, flare: 0.78, droplets: 12, pool: 1.55, beads: 6, ripples: 2 },
      speed: 1.05,
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
