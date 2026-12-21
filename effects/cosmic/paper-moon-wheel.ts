import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { paperPhase, paperRosette } from '../../shapes/paper-moon-wheel.ts';

// The wheel is a cut-paper mobile standing in space, tipped back from the viewer. Its world plane leans so
// that the flat 2D projection keeps the drawing's x and y, while the moons, hub and stars spread in depth.
const LEAN = 0.34;
const TIP = 1 / Math.hypot(LEAN, 1);
const WHEEL_NORMAL: Vec3 = [0, LEAN * TIP, TIP];
// The thin wheel plane is also the paper's own plane: a small hand-folded cant tips each moon about its radius.
const RIM = 1 / Math.hypot(1, LEAN);
const moonFacing = (phase: number, offset: number): Vec3 => {
  const cant = offset * 1.2 + 0.05 * Math.sin(2 * phase);
  const rx = -Math.sin(phase), ry = Math.cos(phase);
  const nx = WHEEL_NORMAL[0] + cant * rx;
  const ny = WHEEL_NORMAL[1] + cant * ry * RIM;
  const nz = WHEEL_NORMAL[2] - cant * ry * RIM * LEAN;
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
};

export default defineEffect({
  id: 'cosmic.paper-moon-wheel', category: 'cosmic', title: 'Rotating paper moon phases',
  use: 'Centre this spinning cut-paper calendar on a lunar puzzle or a spell that advances the night.',
  find: {
    en: ['rotating paper moon phases', 'spinning lunar cutouts', 'folded paper moon wheel', 'waxing and waning paper crescents', 'papercraft lunar calendar'],
    zh: ['旋转的纸月相', '剪纸月相轮', '纸艺月亮转盘', '阴晴圆缺', '旋转的月牙和满月'],
  },
  events: ['charge.gather'], kind: 'orbit', objects: ['rosette'],
  timing: 'loop', duration: 8, release: 0.68, extent: 2.47, extentMax: 3.31,
  params: {
    count: { default: 7, min: 5, max: 9, about: 'Number of paper moons, including the full moon.' },
    radius: { default: 1.65, min: 1.25, max: 2.1, about: 'Distance from the pin to the centres of the cutouts.' },
    moonSize: { default: 0.91, min: 0.63, max: 1.02, about: 'Moon size relative to the space between phases.' },
    turns: { default: 1, min: 1, max: 3, about: 'Whole revolutions per eight seconds.' },
    crescent: { default: 0.59, min: 0.45, max: 0.85, about: 'Thickness of the narrowest paper crescent relative to its radius.' },
    flutter: { default: 0.15, min: 0, max: 0.36, about: 'How far the paper tips out of plane; 0 keeps each piece flat.' },
    backing: { default: 0.085, min: 0.03, max: 0.15, about: 'Offset of the second sheet behind each moon.' },
    pin: { default: 0.47, min: 0.26, max: 0.54, about: 'Radius of the pleated centre relative to the orbit.' },
    starSize: { default: 0.139, min: 0.09, max: 0.18, about: 'Size of the small paper stars between phases.' },
  },
  variants: {
    lantern: {
      about: 'Five heavy apricot moons turn slowly around a broad pleated pin.',
      params: { count: 5, moonSize: 1.02, pin: 0.54, backing: 0.15, flutter: 0.25 },
      colors: ['#ffbd69', '#a7443a', '#ffeaac', '#fff6d3'], speed: 0.7,
    },
    winter: {
      about: 'Nine silver and blue phases circle an open centre for a winter puzzle.',
      objects: false, params: { count: 9, radius: 2, crescent: 0.46, starSize: 0.15 },
      colors: ['#89bfef', '#48559a', '#cbfbf8', '#f1fcff'],
    },
    pinwheel: {
      about: 'A small fast wheel with fluttering pink moons and a tight four-point star pattern.',
      scale: 0.76, params: { turns: 2, pin: 0.31, flutter: 0.34, starSize: 0.14, moonSize: 0.8 },
      colors: ['#f881aa', '#722975', '#ffd474', '#fff3c5'],
    },
  },
  build(fx) {
    const { count, radius, moonSize, turns, crescent, flutter, backing, pin, starSize } = fx.p as Record<
      'count' | 'radius' | 'moonSize' | 'turns' | 'crescent' | 'flutter' | 'backing' | 'pin' | 'starSize', number>;
    const n = Math.round(count);
    const R = radius * Math.sqrt(fx.intensity);
    const size = R * Math.sin(Math.PI / n) * moonSize;
    const tilt = fx.rand.range(-0.19, 0.19);
    const tip = fx.reduced ? 0 : flutter;
    const turn = (u: number) => tilt - (fx.reduced ? 0 : u * TAU * Math.round(turns));
    const wheel = (a: number, r: number): Vec2 => [-Math.sin(a) * r, Math.cos(a) * r];
    const close = { size: keys([0, 1], [0.13, 1.04], [0.54, 0.32], [0.79, 0]) };
    fx.shape(paperRosette, {
      name: 'rosette', size: R * pin, rot: turn, color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0, close, pos: [0, 0, 0.09 * R], facing: WHEEL_NORMAL,
      p: { points: n, inset: 0.39 },
    });
    for (let i = 0; i < n; i++) {
      const phase = TAU * i / n;
      const offset = fx.rand.range(-0.08, 0.08);
      const angle = (u: number) => turn(u) + phase;
      const sway = (u: number) => Math.sin(2 * TAU * u + phase + offset);
      // Walk away from the full moon on both sides, reversing the cut at new moon.
      const step = Math.min(i, n - i) / Math.floor(n / 2);
      const cut = -1 + (2 - crescent) * (1 - Math.cos(step * Math.PI * 0.78)) / (1 - Math.cos(Math.PI * 0.78));
      const at = (u: number): Vec3 => {
        const [x, y] = wheel(angle(u), R);
        // The sheet sits on the leaning wheel plane, and each moon tips out of it as it turns: the flutter
        // lifts the paper toward and away from the viewer in depth.
        const wave = tip * R * (0.55 * sway(u) + 0.6 * Math.sin(2 * angle(u) + phase * 2 + offset * 4));
        return [x, y, -LEAN * y + wave];
      };
      fx.shape(paperPhase, {
        name: i <= n / 2 ? 'waxing' : 'waning', pos: at, size,
        rot: u => turn(u) + offset + tip * sway(u), facing: moonFacing(phase, offset), glow: 0, close,
        color: i === 0 ? 'core' : i <= n / 2 ? 'primary' : 'accent', color2: 'secondary',
        color3: i <= n / 2 ? 'accent' : 'core',
        p: { side: i <= n / 2 ? 1 : -1, cut, lip: backing, pitch: u => 1 - tip * sway(u) ** 2,
          fold: u => 0.52 + (fx.reduced ? 0.04 : 0.33) * sway(u) },
      });
    }
    fx.shape(paperRosette, {
      name: 'stars', size: R, rot: turn, color: 'accent', color2: 'primary', color3: 'core', glow: 0,
      pos: [0, 0, -0.12 * R], facing: WHEEL_NORMAL,
      p: { points: 4, inset: 0.41, copies: n, scale: starSize, pulse: u => fx.reduced ? 0 : 2 * TAU * u },
      close: { p: { scale: keys([0, 1], [0.43, 0]) }, size: keys([0, 1], [0.43, 1], [0.48, 0]) },
    });
    fx.sound('sparkle', { pitch: 0.82, volume: 0.13 });
  },
});
