import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { duskBand, groundCast, statuePiece, sunsetDisc } from '../../shapes/sunset-statue-climb.ts';

type Params =
  | 'bands'
  | 'climb'
  | 'wrap'
  | 'sunset'
  | 'reach'
  | 'sun'
  | 'shade'
  | 'motes'
  | 'slant';

/** Play length in seconds. */
const DURATION = 4.2;
/** Crown tip height of the statue at scale 1. */
const STATUE_H = 2.0;
/** Half-size of the sunset disc quad in effect units. */
const SUN_QUAD = 1.05;
/** Largest number of dusk bands that wrap the statue. */
const MAX_BANDS = 3;

/** Radius of the statue at height `h` (scale 1), following its plinth, shaft, shoulders, head and crown. */
function radiusAt(h: number): number {
  const plinth = 0.46;
  const torso = 0.20;
  const shoulder = 0.29;
  const head = 0.17;
  const crown = 0.075;
  if (h <= 0.40) {
    const t = clamp01(h / 0.46);
    return Math.max(plinth * Math.sqrt(Math.max(0.05, 1 - t * t)), 0.14);
  }
  if (h <= 0.52) return 0.14 + (torso - 0.14) * ease.smooth((h - 0.40) / 0.12);
  if (h <= 1.24) return torso;
  if (h <= 1.36) return torso + (shoulder - torso) * ease.smooth((h - 1.24) / 0.12);
  if (h <= 1.58) {
    const t = clamp01((h - 1.36) / 0.22);
    return Math.max(0.13, shoulder * Math.sqrt(Math.max(0, 1 - t * t * 0.8)));
  }
  if (h <= 1.66) return head;
  if (h <= 1.82) {
    const t = clamp01((h - 1.66) / 0.16);
    return Math.max(0.06, head * Math.sqrt(Math.max(0, 1 - t * t * 0.75)));
  }
  if (h <= 1.98) return 0.06 + (crown - 0.06) * ease.smooth((h - 1.82) / 0.16);
  return crown * (1 - 0.45 * clamp01((h - 1.98) / 0.08));
}

export default defineEffect({
  id: 'shadow.sunset-statue-climb',
  title: 'Sunset shadow climbing a statue',
  category: 'shadow',
  use: 'Center on a standing statue at dusk as the low sun sinks, its shadow stretches across the ground and dusk bands climb the statue from its base to its crown.',
  find: {
    en: [
      'sunset shadow climbing statue',
      'dusk bands climbing a statue',
      'long shadow climbing a monument at sunset',
      'evening shadow rising up a stone statue',
      'low sun shadow creeping up a plinth',
    ],
    zh: ['夕阳阴影爬上雕像', '黄昏阴影沿雕像向上攀升', '日落长影爬上基座', '暮色条带爬上石像'],
  },
  events: ['level.complete'],
  kind: 'shadow',
  objects: ['statue'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  extentMax: 2.55,
  params: {
    bands: { default: 3, min: 1, max: 3, about: 'Number of dusk bands that wrap and climb the statue.' },
    climb: { default: 0.9, min: 0.55, max: 1, about: 'How high up the statue the dusk bands climb, as a fraction of its height.' },
    wrap: { default: 1.08, min: 0.98, max: 1.3, about: 'How far the dusk bands stand off the statue contour: 1 hugs it, 1.3 floats loose.' },
    sunset: { default: 0.62, min: 0.3, max: 0.85, about: 'Share of the play over which the sun sinks and the shadow lengthens.' },
    reach: { default: 1.55, min: 0.9, max: 2.1, about: 'Length of the cast shadow across the ground in effect units.' },
    sun: { default: 0.5, min: 0.32, max: 0.66, about: 'Radius of the low sun disc relative to its backdrop quad.' },
    shade: { default: 0.85, min: 0.45, max: 1, about: 'Darkness of the cast shadow on the ground: 0.45 a faint shade, 1 a solid shadow.' },
    motes: { default: 26, min: 8, max: 48, about: 'How many warm dust motes drift in the sunset air around the statue.' },
    slant: { default: 0.18, min: -0.5, max: 0.5, about: 'Sideways turn of the cast shadow across the floor in radians.' },
  },
  variants: {
    lastLight: {
      about: 'A huge copper sun hangs low beside a tall statue wrapped in wide golden bands with a long shadow.',
      colors: ['#ff9a4a', '#5a2438', '#ffd36b', '#fff3c4'],
      params: { sun: 0.64, sunset: 0.76, wrap: 1.2, climb: 0.98, reach: 1.95, slant: 0.08 },
      speed: 0.85,
    },
    moonrise: {
      about: 'A small pale disc in cool blue twilight, slim rings climbing a slender statue with a short slanted shadow.',
      colors: ['#9fd4ff', '#2a2f57', '#6f8fd6', '#f2fbff'],
      params: { sun: 0.34, shade: 0.6, reach: 1.2, slant: -0.32, climb: 0.8, sunset: 0.44 },
      speed: 0.7,
    },
    dustStorm: {
      about: 'A crimson desert dusk thick with drifting dust, two loose bands racing up a short statue over a stubby shadow.',
      colors: ['#e2553c', '#3b1826', '#ffb36b', '#ffe9c0'],
      params: { bands: 2, wrap: 1.28, motes: 48, climb: 0.66, reach: 1.15, sun: 0.58, slant: 0.42 },
      speed: 1.25,
    },
  },
  build(fx) {
    const { bands, climb, wrap, sunset, reach, sun, shade, motes, slant } = fx.p as Record<Params, number>;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const phase = fx.rand.range(0, 1);
    const appear = (u: number) => ease.out(clamp01(u / 0.08));
    const close = (u: number) => ease.smooth(clamp01((0.985 - u) / 0.15));
    const sc = (u: number) => k * appear(u) * close(u);
    const dusk = (u: number) => ease.smooth(clamp01((u - 0.05) / sunset));
    const count = Math.max(1, Math.min(MAX_BANDS, Math.round(bands)));
    const reShadow = fx.recoloured('shadow');
    const reSun = fx.recoloured('sun');

    // ---- 1. The low sunset behind the statue (a distant sky disc at the left) ----
    fx.shape(sunsetDisc, {
      name: 'sun',
      dur: DURATION,
      pos: u => [-0.72 * k * sc(u), (1.16 - 0.64 * dusk(u)) * k] as const,
      size: u => SUN_QUAD * k * sc(u),
      color: reSun ? 'primary' : 'gold',
      color2: reSun ? 'accent' : 'primary',
      color3: 'core',
      glow: soft ? 0.55 : 0.1,
      p: { sun, level: 0, slits: 3, soft: soft ? 1 : 0 },
    });

    // ---- 2. The cast shadow stretching across the ground as the sun sinks ----
    const dirX = Math.cos(slant);
    const dirY = Math.sin(slant);
    const shadowLen = (u: number) => reach * (0.22 + 0.78 * dusk(u)) * k * sc(u);
    fx.shape(groundCast, {
      name: 'shadow',
      space: 'ground',
      dur: DURATION,
      pos: u => {
        const len = shadowLen(u);
        return [0.28 * k + 0.5 * len * dirX, 0.5 * len * dirY] as const;
      },
      rot: slant,
      size: [u => 0.5 * shadowLen(u) + 0.02 * k * sc(u), u => 0.46 * k * sc(u)] as const,
      color: reShadow ? 'secondary' : 'dark',
      color2: reShadow ? 'accent' : 'dark',
      alpha: shade,
      glow: 0,
      p: { aspect: 2.6 },
    });

    // ---- 3. Contact shade under the plinth on the floor ----
    fx.shape(disc, {
      name: 'shadow',
      space: 'ground',
      dur: DURATION,
      pos: [0, 0],
      size: [u => 0.56 * k * sc(u), u => 0.44 * k * sc(u)] as const,
      color: reShadow ? 'secondary' : 'dark',
      color2: reShadow ? 'accent' : 'dark',
      alpha: soft ? 0.55 : 1,
      glow: 0,
      p: { radius: 0.88, hole: -0.1, bloom: 0 },
    });

    // ---- 4. The standing statue built in space from solid mesh parts, with a 2D fallback per piece ----
    const stone = { color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.14 } as const;
    // The solid statue keeps its full size and materialises / dissolves through its erode sweep, so no piece ever
    // drifts off its anchor while the play opens and closes.
    const erode = (u: number) => 1 - appear(u) * close(u);
    const pieceFallback = (piece: number, cx: number, cy: number, hw: number, hh: number, rot = 0) => ({
      shape: statuePiece,
      spec: {
        dur: DURATION,
        pos: (u: number) => [cx * k * sc(u), cy * k * sc(u)] as const,
        size: [(u: number) => hw * k * sc(u), (u: number) => hh * k * sc(u)] as const,
        rot,
        color: 'primary' as const,
        color2: 'secondary' as const,
        color3: 'accent' as const,
        glow: soft ? 0.2 : 0.05,
        p: { piece, aspect: 1 },
      },
    });
    fx.mesh({
      name: 'statue', geometry: 'dome', dur: DURATION, pos: [0, 0, 0],
      size: 0.46 * k, erode, ...stone, fallback: pieceFallback(0, 0, 0.23, 0.43, 0.24),
    });
    fx.mesh({
      name: 'statue', geometry: 'column', dur: DURATION, pos: [0, 0, 0.42 * k],
      size: 0.90 * k, erode, ...stone, fallback: pieceFallback(1, 0, 0.87, 0.27, 0.46),
    });
    fx.mesh({
      name: 'statue', geometry: 'dome', dur: DURATION, pos: [0, 0, 1.30 * k],
      size: 0.28 * k, erode, ...stone, fallback: pieceFallback(2, 0, 1.44, 0.30, 0.16),
    });
    fx.mesh({
      name: 'statue', geometry: 'dome', dur: DURATION, pos: [0, 0, 1.56 * k],
      size: 0.17 * k, erode, ...stone, fallback: pieceFallback(3, 0, 1.645, 0.15, 0.10),
    });
    fx.mesh({
      name: 'statue', geometry: 'spikes', dur: DURATION, pos: [0, 0, 1.66 * k],
      size: 0.34 * k, erode, ...stone, fallback: pieceFallback(4, 0, 1.83, 0.12, 0.18),
    });
    fx.mesh({
      name: 'statue', geometry: 'spikes', dur: DURATION, pos: [0.16 * k, 0, 1.22 * k], rot: 0, tilt: 0.85,
      size: 0.62 * k, erode, ...stone, fallback: pieceFallback(5, 0.393, 1.425, 0.33, 0.25, 0.72),
    });

    // ---- 5. Dusk bands that wrap the statue's contour and climb from base to crown ----
    for (let i = 0; i < count; i++) {
      const start = 0.03 + i * 0.1 + phase * 0.05;
      const span = 0.58;
      const prog = (u: number) => clamp01((u - start) / span);
      const climbFrac = (u: number) => ease.inOut(clamp01(prog(u) * 1.06));
      const heightAt = (u: number) => 0.04 + (climb * STATUE_H - 0.04) * climbFrac(u);
      const bandAlpha = (u: number) =>
        ease.out(clamp01(prog(u) / 0.12)) * ease.smooth(clamp01((1 - prog(u)) / 0.20)) * appear(u) * close(u);
      const halfW = (u: number) => (radiusAt(heightAt(u)) * wrap + 0.06) * k;
      fx.shape(duskBand, {
        name: 'bands',
        dur: DURATION,
        pos: u => [0, heightAt(u) * k] as const,
        size: [halfW, u => Math.max(0.19 * k, halfW(u) * 0.78)] as const,
        color: fx.recoloured('bands') ? 'secondary' : 'dark',
        color2: fx.recoloured('bands') ? 'primary' : 'accent',
        color3: 'core',
        alpha: bandAlpha,
        glow: soft ? 0.4 : 0.05,
        p: { bow: 0.32, thin: 0.46 },
      });
    }

    // ---- 6. Warm dust motes drifting in the sunset air around the statue (a 3D volume) ----
    fx.field({
      name: 'motes',
      sprite: 'mote',
      count: motes * fx.intensity,
      emit: 1.5,
      life: [1.3, 2.4],
      from3d: { shape: 'box', at: [0, 1.15 * k, 0], w: 2.1 * k, h: 2.0 * k, d: 1.5 * k },
      speed: [0.05, 0.22],
      gravity: -0.22,
      drag: 0.7,
      size: [0.022, 0.05],
      sizeOver: u => 1 - 0.55 * u,
      alphaOver: fade(0.15, 0.4),
      color: ['core', 'accent', 'primary'],
      glow: 0.8,
      flow: { strength: 0.16, scale: 0.6, scroll: 0.5, z: 0.2 },
    });

    fx.sound('whoosh', { at: DURATION * 0.12, volume: 0.18, pitch: 0.55 });
  },
});
