import { clamp01, defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { spinBelt, spinRock } from '../../shapes/asteroid-spin-bulge.ts';

type SpinParams = 'radius' | 'spin' | 'accel' | 'bulge' | 'craters' | 'chips' | 'motes' | 'throw';

// 3 s is a whole number of drawings in both stepped themes (45 at 15 a second, 36 at 12).
const DURATION = 3;
// The round rock's horizontal radius in the shape's uv; the quad half-size is R / ROCK.
const ROCK = 0.62;

/** Shared builder; `calm` is the reduced-motion version: the rock turns slowly, the bulge swells gently, dust drifts. */
function make(fx: Fx<SpinParams>, calm: boolean): void {
  const { radius, spin, accel, bulge, craters, chips, motes, throw: throwSpeed } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const quad = R / ROCK;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.angle();
  const seed = fx.rand.next();
  const roll = 0.24 + 0.14 * fx.rand.next();

  // Rotation speeds up over the play (angle grows as u^power), so the last third turns fastest.
  const turns = calm ? Math.min(0.55, spin * 0.2) : spin;
  const power = calm ? 1 : accel;
  const turn = (u: number) => phase + TAU * turns * Math.pow(clamp01(u), power);
  // Instantaneous spin speed, 0 at the start and 1 at the end (calm keeps a steady gentle pace).
  const speed = (u: number) => (calm ? 0.35 + 0.35 * clamp01(u) : Math.min(1, Math.pow(clamp01(u), power - 1)));
  // The equatorial bulge swells with the spin, growing fastest late in the play.
  const swell = (u: number) => {
    const t = clamp01(Math.pow(clamp01(u / (calm ? 0.86 : 0.96)), 0.9 + 0.16 * power));
    return bulge * ease.smooth(t);
  };
  // Everything shrinks away just before the end so no theme is left with a ghost.
  const alive = (u: number) => (u <= 0.84 ? 1 : 1 - ease.in(clamp01((u - 0.84) / 0.15)));
  // The rock's equatorial semi-axis in uv, tracking the shader's own bulge curve.
  const axisX = (u: number) => 0.62 + 0.16 * swell(u);

  // ---- halo: a soft glow in soft themes, a thin solid ring in flat ones, behind the body
  if (flat) {
    fx.shape(solidRing, {
      name: 'halo', size: (u) => R * 1.55 * alive(u), color: 'accent', color2: 'primary', glow: 0,
      p: {
        radius: (u) => (1.03 + 0.27 * swell(u)) / 1.55,
        width: (u) => (0.045 + 0.05 * speed(u)) / 1.55,
      },
    });
  } else {
    fx.shape(glow, {
      name: 'halo', size: (u) => R * (1.46 + 0.36 * swell(u)) * alive(u),
      color: 'accent', color2: 'primary', glow: 0.55,
      alpha: (u) => (0.26 + 0.44 * speed(u)) * (0.2 + 0.8 * alive(u)),
      p: { radius: 0.95, power: 2.1 },
    });
  }
  fx.light({ name: 'halo', color: 'accent', radius: R * 2.3, intensity: (u) => (0.22 + 0.68 * speed(u)) * alive(u) });

  // ---- asteroid: the spinning rock itself, bulging outward as it speeds up
  fx.shape(spinRock, {
    name: 'asteroid', size: (u) => quad * alive(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: flat ? 0 : 0.14,
    p: {
      bulge: swell,
      turn,
      roll,
      seed,
      craters: Math.round(craters),
      heat: (u) => speed(u) * (0.25 + 0.75 * alive(u)),
    },
  });

  // ---- equator: a glowing dust belt wrapped around the swelling waist; its far arc hides behind the rock
  fx.shape(spinBelt, {
    name: 'equator', size: (u) => quad * alive(u),
    color: 'core', color2: 'accent', color3: 'primary', glow: flat ? 0 : 0.6,
    p: {
      rx: (u) => axisX(u) * 1.02 + 0.035 + 0.035 * speed(u),
      ry: (u) => (axisX(u) * 1.02 + 0.035 + 0.035 * speed(u)) * 0.32,
      width: (u) => 0.05 + 0.09 * speed(u) + 0.02 * swell(u),
      turn,
      seed,
      flare: flat ? 0 : 0.9,
      ax: (u) => axisX(u),
      ay: (u) => 0.64 - 0.26 * swell(u),
    },
  });

  // ---- chips: rock fragments torn off the spinning equator, cooling as they fly outward
  const chipCount = Math.max(1, Math.round(chips * fx.intensity));
  fx.sprites({
    name: 'chips', sprite: 'shard', at: DURATION * 0.24, emit: DURATION * 0.42,
    count: chipCount,
    from: { shape: 'ring', r: R * 1.1 },
    speed: [throwSpeed * 0.55, throwSpeed * 1.35], drag: 2.2,
    orbit: calm ? [-1.7, -0.7] : [-5.0, -2.0],
    life: [0.55, 0.98],
    size: [R * 0.04, R * 0.085], aspect: [1.1, 1.9],
    rot: 'radial', spin: [-4.5, 4.5],
    color: ['core', 'accent', 'primary'],
    alphaOver: fade(0.06, 0.5), glow: 0.55,
  });

  // ---- dust: fine bright motes streaking around the equator, leaning with the spin
  const moteCount = Math.max(1, Math.round(motes * fx.intensity));
  fx.sprites({
    name: 'dust', sprite: 'mote', at: DURATION * 0.1, emit: DURATION * 0.65,
    count: moteCount,
    from: { shape: 'ring', r: R * 1.06 },
    speed: [0.15, 0.85], drag: 1.4,
    orbit: calm ? [-1.6, -0.7] : [-5.2, -2.4],
    life: [0.32, 0.62],
    size: [R * 0.032, R * 0.06], aspect: [2.0, 3.4],
    rot: 'velocity',
    color: ['accent', 'core', 'primary'],
    alphaOver: fade(0.1, 0.5), glow: 0.75,
  });

  fx.sound('charge', { pitch: 0.55, volume: 0.3 });
  fx.sound('sweep', { at: DURATION * 0.58, pitch: 1.1, volume: 0.26 });
  fx.sound('pop', { at: DURATION * 0.9, pitch: 0.72, volume: 0.3 });
}

export default defineEffect({
  id: 'cosmic.asteroid-spin-bulge',
  title: 'Spinning asteroid bulge',
  category: 'cosmic',
  use: 'Play on a space rock when it is spun up: it turns faster and faster while its equator swells outward and sheds chips of stone.',
  find: {
    en: ['asteroid bulging as rotation accelerates', 'spinning asteroid swelling at the equator', 'oblate asteroid spin up', 'space rock flattening as it spins faster', 'centrifugal bulge asteroid'],
    zh: ['小行星旋转加速隆起', '小行星赤道鼓胀', '高速自转扁椭圆形天体', '旋转加快变扁的岩石', '离心力小行星变形'],
  },
  events: ['spell.cast', 'spawn'],
  timing: 'once', duration: DURATION,
  extent: 3.5, extentMax: 5.8,
  kind: 'deform', objects: ['asteroid'], elemental: true,
  params: {
    radius: { default: 1.5, min: 1, max: 2.2, about: 'Half-width of the round asteroid before it spins up.' },
    spin: { default: 2.4, min: 1, max: 4.2, about: 'Whole turns the asteroid makes over the play.' },
    accel: { default: 2, min: 1.2, max: 3.6, about: 'How sharply the spin speeds up toward the end.' },
    bulge: { default: 0.65, min: 0.2, max: 1, about: 'How far the equator swells and the poles flatten at full spin.' },
    craters: { default: 24, min: 10, max: 40, about: 'Impact craters across the rock surface.' },
    chips: { default: 18, min: 6, max: 40, about: 'Rock chips shed from the spinning equator.' },
    motes: { default: 22, min: 6, max: 48, about: 'Dust motes streaking around the equator.' },
    throw: { default: 2.8, min: 1.4, max: 5.2, about: 'Outward speed of the shed chips in units per second.' },
  },
  variants: {
    giant: {
      about: 'A huge, slow-turning world swells into a broad oblate disc with only a few drifting chips.',
      colors: ['#ffcf8a', '#6b3418', '#fff1c4', '#fffdf2'],
      params: { radius: 2.2, spin: 1.2, accel: 1.3, bulge: 1, craters: 30, chips: 14, motes: 16, throw: 3.6 },
    },
    spinOut: {
      about: 'A violent fast spin flattens the rock and shreds its equator into a wide ring of flying chips.',
      colors: ['#7cf4ff', '#1d3a6e', '#fff3a6', '#f4feff'],
      params: { spin: 4.2, accel: 3.6, bulge: 0.95, craters: 38, chips: 40, motes: 48, throw: 5.2 },
    },
    gentle: {
      about: 'A small green-grey asteroid turns once, swells only a little and sheds a few pebbles.',
      colors: ['#9be7a0', '#245233', '#fff0a8', '#f4fff0'],
      params: { radius: 1.3, spin: 1.1, accel: 1.3, bulge: 0.3, craters: 12, chips: 8, motes: 10, throw: 1.7 },
    },
    iron: {
      about: 'A dense bronze iron body spins quickly and flattens into a warm glowing disc.',
      colors: ['#ff9640', '#5c2b18', '#ffe9b5', '#fff8ea'],
      params: { radius: 1.7, spin: 3, accel: 2.6, bulge: 0.8, craters: 36, chips: 28, motes: 30, throw: 4.6 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
