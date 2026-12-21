import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import { dustBacklight } from '../../shapes/dust-backlight.ts';

/** Seconds the whole play lasts; the backlight goes out before this, leaving the thinning dust to settle. */
const DURATION = 3.1;

export default defineEffect({
  id: 'smoke.backlit-dust-burst',
  title: 'Backlit dust burst',
  category: 'smoke',
  use: 'Play at a heavy hit, landing or small blast where a pocket of dust bursts into a warm backlight that keeps glowing after the cloud spreads.',
  find: {
    en: ['backlit dust burst', 'dust burst with afterglow', 'warm dust burst light', 'glowing dust burst', 'backlit dust cloud afterglow'],
    zh: ['逆光扬尘', '尘土迸发余晖', '逆光尘埃爆发', '暖光扬尘', '尘土爆发余辉'],
  },
  events: ['hit.heavy', 'explode.small', 'land.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  extentMax: 2.7,
  kind: 'vapour',
  objects: [],
  params: {
    count: { default: 24, min: 10, max: 42, about: 'Number of dust puffs thrown out in the burst.' },
    radius: { default: 1.05, min: 0.65, max: 1.6, about: 'How far the burst throws dust before air slows it, in units.' },
    puffSize: { default: 0.44, min: 0.3, max: 0.62, about: 'Half-width of the dust puffs.' },
    rise: { default: 0.45, min: 0.08, max: 0.9, about: 'Buoyant upward lift of the dust, in units per second squared.' },
    linger: { default: 2.55, min: 1.2, max: 2.9, about: 'Seconds the backlight and its rays keep glowing before fading out.' },
    halo: { default: 1.3, min: 0.85, max: 1.85, about: 'Reach of the warm backlight halo, in units.' },
    shafts: { default: 5, min: 3, max: 7, about: 'Number of light shafts streaming out through the dust.' },
    grains: { default: 38, min: 16, max: 64, about: 'Number of fine dust grains glinting in the backlight.' },
  },
  variants: {
    emberSunset: {
      about: 'A low copper sun behind heavy dust: a dense warm cloud and long rays that keep glowing on after the burst.',
      colors: ['#ff9a4d', '#8a3426', '#ffd38a', '#fff3d6'], speed: 0.85,
      params: { count: 34, radius: 1.2, puffSize: 0.5, rise: 0.32, linger: 2.85, halo: 1.6, shafts: 7, grains: 56 },
    },
    moonlit: {
      about: 'A cold pale moon behind sparse dust: thin silver rays and a few gleaming grains hang in the air.',
      colors: ['#a9d4ff', '#3d5a92', '#d9f1ff', '#ffffff'], speed: 1.1, glow: 0.85,
      params: { count: 14, radius: 0.95, puffSize: 0.4, rise: 0.22, linger: 2, halo: 1.08, shafts: 3, grains: 54 },
      parts: { groundDust: { opacity: 0.5 } },
    },
    chalkPuff: {
      about: 'A small dry chalk puff low to the ground with a brief halo and few rays, for a quick scuff.',
      colors: ['#f1e7d2', '#b39c7d', '#fff8ea', '#ffffff'], scale: 0.75, speed: 1.2,
      params: { count: 30, radius: 0.72, puffSize: 0.58, rise: 0.18, linger: 1.45, halo: 1, shafts: 3, grains: 24 },
      parts: { motes: { opacity: 0.5 } },
    },
    solarBurst: {
      about: 'A huge hot burst with a blinding halo and many long rays that keep shining after the dust spreads.',
      colors: ['#ffe066', '#c76a12', '#fff0a8', '#ffffff'], glow: 1.35,
      params: { count: 42, radius: 1.55, puffSize: 0.52, rise: 0.7, linger: 2.85, halo: 1.8, shafts: 7, grains: 64 },
    },
  },
  build(fx) {
    const { count, radius, puffSize, rise, linger, halo, shafts, grains } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const lightDur = Math.min(DURATION - 0.06, linger);

    // Fast flare, a long hold while the dust spreads, then a slow afterglow decay to zero.
    const lightAt = (t: number): number => {
      const flare = ease.outCubic(clamp01(t / 0.11));
      const hold = 0.42 * lightDur;
      const x = clamp01((t - hold) / Math.max(0.25, lightDur - hold));
      return flare * (1 - x ** 1.5);
    };
    const env = (u: number): number => lightAt(u * lightDur);

    // ---- 1. The warm backlight that stays behind the dust after the burst.
    fx.shape(dustBacklight, {
      name: 'backlight', at: 0, dur: lightDur, pos: [0, 0.12 * k],
      size: (u) => halo * k * (0.78 + 0.36 * ease.outCubic(u)),
      color: 'core', color2: 'primary', color3: 'accent',
      alpha: (u) => env(u),
      glow: 0.9,
      p: { radius: 0.9, power: 1.6, rays: 0.6 },
    });
    fx.light({
      name: 'backlight', at: 0, dur: lightDur, color: 'primary',
      intensity: (u) => 2.1 * env(u),
      radius: halo * 1.7 * k, pos: [0, 0.1 * k],
    });

    // ---- 2. Light shafts streaming out through the dust, thinning as the afterglow fades.
    const shaftCount = Math.max(1, Math.round(shafts));
    const turn = fx.rand.range(0, TAU);
    for (let i = 0; i < shaftCount; i += 1) {
      const a = turn + (i / shaftCount) * TAU + fx.rand.range(-0.26, 0.26);
      const len = (0.24 + radius * 0.92) * k * fx.rand.range(0.82, 1.08);
      const w = 0.27 * k * fx.rand.range(0.72, 1.12);
      const bend = fx.rand.range(-0.45, 0.45);
      fx.ribbon({
        name: 'shafts', at: 0, dur: lightDur,
        path(s, u) {
          const reach = len * (0.42 + 0.58 * ease.outCubic(clamp01((u * lightDur) / 0.34)));
          const r = 0.05 * k + (reach - 0.05 * k) * s;
          const ang = a + 0.16 * bend * s * s;
          return [Math.cos(ang) * r, Math.sin(ang) * r + 0.1 * k];
        },
        width: (u) => w * Math.min(1, u * 24) * env(u) * (soft ? 1 : 0.9),
        taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.6) * (1 - 0.3 * s),
        color: ['core', 'primary', 'secondary'],
        alpha: soft ? 0.72 : 1,
        glow: 0.7,
      });
    }

    // ---- 3. The main burst of billowing dust puffs thrown outward and lifted by warm air.
    const drag = 2.35;
    const kick = radius * drag * k;
    const puffs = count * fx.intensity;
    const pScale = puffSize * k * (flat ? 0.62 / Math.sqrt(fx.look.chunk) : 1);
    fx.sprites({
      name: 'dustCloud', sprite: 'puff', count: puffs, at: 0, emit: 0.075,
      from: { shape: 'disc', r: 0.14 * k },
      speed: [kick * 0.42, kick * 0.98], drag, gravity: -rise,
      life: [1.55, 2.35], size: [pScale * 0.72, pScale * 1.12],
      sizeOver: keys([0, 0.58], [0.1, 1], [0.5, 1.2], [0.84, 0.66], [1, 0]),
      rot: [0, TAU], spin: [-1.6, 1.6],
      wobble: { amp: 0.05 * k, freq: 0.85 },
      color: ['secondary', 'primary', 'core'],
      alpha: flat ? 1 : 0.82, alphaOver: fade(0.05, 0.52), glow: 0.16,
    });

    // ---- 4. Low dust skimming out along the ground around the burst point.
    fx.sprites({
      name: 'groundDust', space: 'ground', sprite: 'puff', count: Math.max(4, puffs * 0.55), at: 0.01, emit: 0.06,
      from: { shape: 'ring', r: 0.2 * k },
      speed: [kick * 0.5, kick * 1.05], drag: drag * 1.15, gravity: -rise * 0.22,
      life: [0.95, 1.55], size: [pScale * 0.5, pScale * 0.84],
      sizeOver: keys([0, 0.5], [0.14, 1], [0.55, 1.1], [0.86, 0.5], [1, 0]),
      rot: [0, TAU], spin: [-1.1, 1.1],
      color: ['secondary', 'primary'], alpha: flat ? 1 : 0.7,
      alphaOver: fade(0.05, 0.5), glow: 0.08,
    });

    // ---- 5. Fine backlit grains glinting as they scatter and drift up.
    const grainSize = 0.068 * (flat ? 1.1 : 1) * k;
    fx.sprites({
      name: 'motes', sprite: 'mote', count: grains * fx.intensity, at: 0.015, emit: 0.16,
      from: { shape: 'disc', r: 0.1 * k },
      speed: [kick * 0.32, kick * 1], drag: drag * 0.66, gravity: -rise * 0.65,
      wobble: { amp: 0.045 * k, freq: 1.3 },
      life: [1.25, 2.25], size: [grainSize * 0.72, grainSize * 1.35],
      aspect: [1.05, 1.5], rot: [0, TAU], spin: [-2.4, 2.4],
      sizeOver: keys([0, 0.72], [0.14, 1], [0.78, 0.72], [1, 0]),
      color: ['core', 'accent', 'primary'],
      alphaOver: fade(0.06, 0.55), glow: 0.82,
      each(p) { p.alpha *= 0.58 + 0.42 * Math.pow(0.5 + 0.5 * Math.sin(p.age * 16 + 6.283 * p.r[0]), 2); },
    });

    fx.feel({ shake: 0.24, zoom: 0.015 });
    fx.sound('boom', { volume: 0.4, pitch: 0.85 });
    fx.sound('whoosh', { at: 0.03, volume: 0.34, pitch: 0.72 });
  },
});
