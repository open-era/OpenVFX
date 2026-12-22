import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { oilFlash, oilLens } from '../../shapes/liquid-clear-oil-drip-glint.ts';

type Control = 'radius' | 'hang' | 'thread' | 'rim' | 'glint' | 'spread' | 'height';

function drip(fx: Fx<Control>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const radius = p.radius * k;
  const height = p.height * (calm ? 0.68 : 1);
  const release = p.hang;
  const flight = 0.32;
  const land = release + flight;
  const life = land + 0.13;
  const lean = fx.rand.range(-0.13, 0.13) * radius;
  const turn = fx.rand.range(-0.26, 0.26);
  const gravity = fx.look.gravity;
  const drift = 0.5 * fx.look.wind * flight * flight;
  const held = (t: number) => clamp01(t / release);
  const fall = (t: number) => clamp01((t - release) / flight);
  const squash = (t: number) => ease.out(clamp01((t - land) / (life - land)));
  const x = (t: number) => lean * Math.sin(Math.PI * held(t)) + drift * fall(t) ** 2;
  const y = (t: number) => height - gravity * ((height - radius * 0.62) * fall(t) ** 2 + 0.62 * radius * squash(t))
    + radius * 0.82 * (1 - held(t) ** 2);
  const growth = (t: number) => 0.15 + 0.85 * ease.outCubic(held(t));
  const rx = (t: number) => radius * growth(t) * (1 - 0.12 * held(t) + 0.12 * fall(t)) * (1 - squash(t) ** 3);
  const ry = (t: number) => radius * growth(t) * (1 + 0.52 * held(t) - 0.46 * fall(t)) * (1 - squash(t));
  const neck = release + 0.08;
  const anchor = height + 1.72 * radius;
  const pinch = keys([0, 0.24], [0.24, 1], [0.65, 0.64], [0.88, 0.24], [1, 0]);
  // Capillary pull leaves a narrow waist between the wet lip and the pendant.
  fx.ribbon({
    name: 'thread', dur: neck, segments: 21,
    path: (s, u) => {
      const t = u * neck;
      return [x(t) * s, lerp(anchor, y(t) + 0.81 * ry(t), s), 0.1 * radius * Math.sin(s * Math.PI) * (1 - held(t) * 0.35)];
    },
    width: u => radius * p.thread * pinch(u), taper: s => 0.33 + (0.92 - 0.64 * s) * Math.pow(2 * s - 1, 4),
    color: ['secondary', 'accent', 'primary'], glow: 0.06,
  });
  const pullAt = (t: number) => (0.32 + 1.8 * held(t) ** 2) * (1 - ease.outCubic(fall(t)));
  const beadSpec = (zScale: number, alpha: number, c0: 'primary' | 'secondary', c1: 'primary' | 'secondary') => ({
    name: 'bead', dur: life, facing: 'upright' as const, alpha,
    pos: (u: number): [number, number, number] => {
      const t = u * life;
      return [x(t), y(t), zScale * rx(t)];
    },
    size: [(u: number) => rx(u * life), (u: number) => ry(u * life)] as const,
    color: c0, color2: c1, color3: 'accent' as const, glow: 0.08,
    p: { pull: (u: number) => pullAt(u * life), shine: (u: number) => 0.32 * (u - 0.5), rim: p.rim },
  });
  // Pair front and back oil shells with soft 3D refraction hoops so the bead reads round without crossing its clear centre.
  fx.shape(oilLens, beadSpec(0.16, 0.96, 'primary', 'secondary'));
  fx.shape(oilLens, beadSpec(-0.16, fx.look.solid > 0 ? 1 : 0.58, 'secondary', 'primary'));
  const rimDur = life * 0.96;
  const beadAlpha = (base: number) => (u: number) => {
    const t = u * rimDur;
    const s = 1 - squash(t);
    return fx.look.solid > 0 ? (s > 0.1 ? 1 : 0) : base * s * Math.min(1, t * 8);
  };
  fx.ribbon({
    name: 'bead', dur: rimDur, segments: 23, head: 1, tail: 0, taper: () => 1,
    path: (s, u) => {
      const t = u * rimDur;
      const a = s * Math.PI * 2;
      const h = Math.max(0, Math.sin(a));
      const pinchX = 1 + pullAt(t) * h * h * (1 + h);
      const rX = 0.87 * rx(t);
      const rY = 0.87 * ry(t);
      return [x(t) + (0.62 * rX * Math.cos(a) + 0.08 * rX * Math.sin(a)) / pinchX, y(t) + rY * Math.sin(a), rX * 0.68 * Math.cos(a)];
    },
    width: u => Math.max(0.01, 0.052 * rx(u * rimDur)),
    alpha: beadAlpha(0.28),
    color: ['primary', 'accent', 'secondary'], glow: 0.08,
  });
  fx.ribbon({
    name: 'bead', dur: rimDur, segments: 23, head: 1, tail: 0, taper: () => 1,
    path: (s, u) => {
      const t = u * rimDur;
      const a = s * Math.PI * 2;
      const rX = 0.84 * rx(t);
      const rY = 0.84 * ry(t);
      return [x(t) + rX * Math.cos(a), y(t) - 0.24 * rY + 0.12 * rY * Math.sin(a), rX * 0.72 * Math.sin(a)];
    },
    width: u => Math.max(0.01, 0.048 * rx(u * rimDur)),
    alpha: beadAlpha(0.26),
    color: ['accent', 'primary', 'secondary'], glow: 0.08,
  });
  const gleamAt = 0.48 * release;
  const gleamLife = release - gleamAt + 0.22;
  const flare = keys([0, 0], [0.28, 0.5], [0.54, 1], [0.73, 0.42], [1, 0]);
  const ray = (u: number) => radius * p.glint * flare(u) * (calm ? 0.65 : 1);
  fx.shape(oilFlash, {
    name: 'glint', at: gleamAt, dur: gleamLife, facing: 'upright',
    pos: u => {
      const t = gleamAt + gleamLife * u;
      return [x(t) + rx(t) * lerp(-0.74, -0.36, u), y(t) + ry(t) * (0.18 + 0.24 * u), rx(t) * 0.34];
    },
    size: [u => 0.77 * ray(u), ray], rot: u => turn + (calm ? 0 : 0.28 * u),
    color: 'core', color2: 'primary', glow: 0.65,
  });
  // Flatten onto the ground plane at the landing point, with a lifted thin-film meniscus rim.
  const filmLife = 1.4 - land;
  const film = keys([0, 0.16], [0.24, 0.93], [0.48, 1], [0.69, 0.88], [0.94, 0], [1, 0]);
  const filmZ = height * (1 - gravity);
  fx.shape(oilLens, {
    name: 'film', space: 'ground', at: land, dur: filmLife, pos: [drift, 0, filmZ + 0.015],
    size: [u => p.spread * k * film(u), u => radius * (0.64 - 0.36 * u) * film(u)],
    color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.04,
    p: { rim: p.rim, film: 1, shine: u => 1.2 * ease.out(u) },
  });
  fx.ribbon({
    name: 'film', space: 'ground', at: land, dur: filmLife * 0.96, segments: 23, head: 1, tail: 0, taper: () => 1,
    path: (s, u) => {
      const a = s * Math.PI * 2;
      const fu = u * 0.96;
      const f = film(fu);
      const rxF = 0.86 * p.spread * k * f;
      const ryF = 0.86 * radius * (0.64 - 0.36 * fu) * f;
      return [drift + rxF * Math.cos(a), ryF * Math.sin(a), filmZ + 0.035 * f];
    },
    width: u => Math.max(0.012, 0.075 * radius * film(u * 0.96)),
    alpha: u => {
      const f = film(u * 0.96);
      return fx.look.solid > 0 ? (f > 0.08 ? 1 : 0) : 0.62 * f;
    },
    color: ['primary', 'accent', 'secondary'], glow: 0.08,
  });
  fx.sound('sparkle', { at: gleamAt + 0.54 * gleamLife, volume: 0.23, pitch: 1.42 });
  fx.sound('pop', { at: land, volume: 0.34, pitch: 0.84 });
}

export default defineEffect({
  id: 'liquid.clear-oil-drip-glint',
  title: 'Clear Oil Drip Glint',
  category: 'liquid', kind: 'drops', objects: [],
  use: 'Place at the landing point of a lubricant leak or cooking oil drip to show a glint sweeping over a viscous bead before it pools.',
  find: {
    en: ['clear oil drip glint', 'glossy lubricant droplet', 'transparent oil bead', 'viscous oil thread', 'cooking oil glisten'],
    zh: ['透明油滴闪光', '润滑油滴落', '油滴拉丝', '食用油高光'],
  },
  events: ['water.splash'], elemental: true,
  timing: 'once', duration: 1.4, center: [0, 1], extent: 1.63, extentMax: 2.25,
  params: {
    radius: { default: 0.53, min: 0.36, max: 0.68, about: 'Half-width of the swelling oil bead.' },
    hang: { default: 0.48, min: 0.32, max: 0.64, about: 'Seconds the oil hangs before the thread snaps.' },
    thread: { default: 0.68, min: 0.32, max: 1.12, about: 'Thickness of the stretched neck relative to the bead.' },
    rim: { default: 0.32, min: 0.19, max: 0.53, about: 'Depth of the tinted rim around the transparent centre.' },
    glint: { default: 0.87, min: 0.48, max: 1.25, about: 'Length of the travelling reflection relative to the bead.' },
    spread: { default: 1.18, min: 0.78, max: 1.62, about: 'Half-width of the film after landing.' },
    height: { default: 1.51, min: 1.12, max: 1.91, about: 'Height of the hanging bead above the landing point.' },
  },
  variants: {
    sesame: { about: 'A heavy amber bead pulls a thick strand from a slow kitchen pour.', colors: ['#ffc54b', '#b25012', '#fff399'], params: { hang: 0.64, thread: 1.08, radius: 0.64 } },
    machine: { about: 'A cool steel-blue lubricant leaks quickly and spreads into a wide film.', colors: ['#72bcd9', '#52569c', '#95fce7'], params: { spread: 1.56, radius: 0.42, hang: 0.33 }, speed: 1.21 },
    serum: { about: 'A pearly cosmetic oil hangs low with a large flash and a fine edge.', colors: ['#ffbbcb', '#cd70a7', '#ffecbc'], params: { height: 1.15, glint: 1.24, rim: 0.21, spread: 0.84 } },
  },
  build(fx) { drip(fx, false); },
  reduced(fx) { drip(fx, true); },
});
