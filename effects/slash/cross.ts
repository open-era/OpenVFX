import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { crossFlash } from '../../shapes/cross-flash.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'size' | 'gap' | 'width' | 'angle' | 'curve' | 'flashSize' | 'ringSize' | 'sparks';

const DURATION = 0.42;
// Each diagonal blade sweeps across its full length in 0.08 s.
const SWEEP = 0.08;
const ROOM = 1.24;
// Depth of the crossing marks in space: the flash, ring and spark burst sit just in front of the attacker (+z toward the viewer).
const Z_FLASH = 0.12;
const Z_RING = 0.08;
const Z_SPARKS = 0.14;
const FACING: Vec3 = [0, 0, 1];

/** Both full and reduced-motion versions share one builder; `calm` softens sparks and removes camera shake/hitstop. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size;
  const gap = fx.p.gap;
  const w = fx.p.width;
  const ang = fx.p.angle;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const solid = flat ? 1 : 0;
  const chunk = fx.look.chunk;

  // Exact moment the second cut crosses the centre (0, 0) and ignites the crossing flash, ring & sparks.
  const crossAt = gap + SWEEP * 0.45;
  // Both cuts begin retracting from their tips toward the centre right after the crossing flash peaks, finishing by ~0.39 s.
  const endAt = 0.39;
  const retractAt = Math.min(endAt - 0.14, crossAt + 0.06);

  // Half-length of each diagonal cut along its axis and the crescent bow perpendicular to it, in effect units.
  const cutHW = S * 1.12 * k;
  const bowUnits = fx.p.curve * S * 0.45 * k;

  // Helper building one diagonal cut as a curved blade in space: sweeps from -0.88 to +0.88 over SWEEP, holds through
  // the crossing flash, then retracts smoothly from both tips toward 0 while thinning cleanly away. Its path bows in
  // the plane like the original cut and arcs toward the viewer at the middle of the swing, receding at the tips, so
  // the two cuts cross at different depths.
  const addCut = (name: 'firstCut' | 'secondCut', startAt: number, rot: number, bowSign: number, zArc: (g: number) => number): void => {
    const dur = Math.max(0.14, endAt - startAt);
    const cosR = Math.cos(rot), sinR = Math.sin(rot);
    const flareAt = (t: number): number => {
      const x = (t - crossAt) / 0.12;
      if (x <= 0 || x >= 1) return 0;
      return bump(0.22)(x);
    };
    const back = (t: number): number => clamp01((t - retractAt) / (endAt - retractAt));
    const loAt = (t: number): number => (t <= retractAt ? -0.88 : -0.88 * (1 - ease.in(back(t))));
    const hiAt = (t: number): number => {
      if (t < startAt + SWEEP) return -0.84 + 1.72 * ease.outCubic(clamp01((t - startAt) / SWEEP));
      if (t <= retractAt) return 0.88;
      return 0.88 * (1 - ease.in(back(t)));
    };
    const thickAt = (t: number): number => (t <= retractAt ? 1 : 1 - 0.85 * ease.in(back(t)));
    // Point on the blade for global cut coordinate g in [-0.88, 0.88]: same crescent bow in the xy plane, plus the
    // depth arc that bows toward the viewer at the middle and recedes at both tips.
    const point = (g: number, t: number): [number, number, number] => {
      const bowScale = clamp01((hiAt(t) - loAt(t)) / 1.76);
      const lx = g * cutHW;
      const ly = bowSign * bowUnits * bowScale * (1 - g * g);
      return [lx * cosR - ly * sinR, lx * sinR + ly * cosR, zArc(g)];
    };
    fx.ribbon({
      name, at: startAt, dur, segments: 18,
      path: (q, u) => {
        const t = startAt + u * dur;
        const lo = loAt(t), hi = hiAt(t);
        return point(lo + q * (hi - lo), t);
      },
      tail: 0, head: 1,
      width: (u) => {
        const t = startAt + u * dur;
        return w * k * thickAt(t) * (1 + 0.2 * flareAt(t));
      },
      taper: (q) => Math.pow(Math.max(Math.sin(Math.PI * q), 0), 0.72),
      color: ['secondary', 'secondary', 'primary', 'core'],
      alpha: flat ? 1 : (u) => {
        const t = startAt + u * dur;
        if (t <= retractAt) return 1;
        return 1 - ease.in(back(t));
      },
      glow: flat ? 0 : 0.85,
    });
  };

  // ---- Cut 1: top-left to bottom-right (-angle), starting at 0 s, arcing nearest the viewer.
  addCut('firstCut', 0, -ang, 1, (g) => 0.32 * (1 - g * g) - 0.08);
  // ---- Cut 2: bottom-left to top-right (+angle), `gap` seconds later, crossing slightly behind the first.
  addCut('secondCut', gap, ang, -1, (g) => 0.22 * (1 - g * g) - 0.22);

  // ---- Crossing flash: razor X-aligned star popping right where the two cuts intersect, standing in the scene at the
  // crossing depth as a vertical glint so it turns with the camera.
  const flashDur = Math.min(0.18, endAt - crossAt);
  const flashQuad = S * 0.78 * fx.p.flashSize * (calm ? 0.68 : 1) * k;
  fx.shape(crossFlash, {
    name: 'flash', at: crossAt, dur: flashDur, size: flashQuad, pos: [0, 0, Z_FLASH], facing: FACING,
    color: 'primary', color2: 'core', color3: 'accent', glow: flat ? 0 : calm ? 0.72 : 1,
    alpha: flat ? 1 : keys([0, 0.9], [0.22, 1], [1, 0]),
    p: {
      reach: keys([0, 0.25], [0.22, 1], [0.55, 0.72], [0.94, 0], [1, 0]),
      angle: ang,
      solid,
    },
  });

  // ---- Small shock ring expanding cleanly from the crossing point in the plane of the cuts at their crossing depth.
  const ringDur = Math.min(0.24, endAt - crossAt);
  const ringQuad = fx.p.ringSize * (0.55 + 0.45 * (S / 1.35)) * k * ROOM;
  if (flat) {
    const w0 = (0.17 * Math.sqrt(chunk)) / ROOM;
    const minW = fx.look.theme.pixel > 0 ? 0.09 / ROOM : 0.045 / ROOM;
    fx.shape(solidRing, {
      name: 'ring', at: crossAt, dur: ringDur, size: ringQuad, pos: [0, 0, Z_RING], facing: FACING,
      color: 'accent', color2: 'core', glow: 0,
      p: {
        radius: ramp(0.14 / ROOM, 0.86 / ROOM, ease.outCubic),
        width: keys([0, w0], [0.45, Math.max(minW, w0 * 0.5)], [0.8, minW], [0.95, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'ring', at: crossAt, dur: ringDur, size: ringQuad, pos: [0, 0, Z_RING], facing: FACING,
      color: 'accent', color2: 'core', glow: 0.85,
      alpha: keys([0, 0.85], [0.2, 0.9], [0.8, 0.2], [1, 0]),
      p: {
        radius: ramp(0.14 / ROOM, 0.88 / ROOM, ease.outCubic),
        width: ramp(0.15 / ROOM, 0.02 / ROOM, ease.out),
        bloom: 0.75,
      },
    });
  }

  // ---- Short radial burst of sparks popping cleanly outward past the ring from the crossing point (real gravity),
  // fanned through depth around the crossing so the burst has volume in space.
  if (fx.p.sparks >= 1) {
    const throwK = 0.5 + 0.5 * (S / 1.35);
    const sparkDur = Math.max(0.12, endAt - crossAt);
    const sScale = 1 / Math.pow(chunk, 0.25);
    fx.sprites({
      name: 'sparks', at: crossAt, sprite: 'spark', count: Math.round(fx.p.sparks * fx.intensity),
      emit: 0.015, life: [sparkDur * 0.52, sparkDur * 0.92],
      from: { shape: 'ring', r: 0.1 * S }, spread: 0.45,
      speed: calm ? [2.0 * throwK, 4.0 * throwK] : [4.4 * throwK, 8.8 * throwK],
      drag: 5.0, gravity: 7.5,
      size: [0.048 * sScale, 0.08 * sScale], aspect: [2.4, 4.4],
      sizeOver: fall(0.32), alphaOver: fade(0.04, 0.28),
      color: ['core', 'accent', 'secondary'], glow: 1,
      depthOffset: (p) => Z_SPARKS + (p.r[3] - 0.5) * 0.6 * (0.2 + 0.8 * p.u),
    });
    fx.sprites({
      name: 'sparks', at: crossAt + 0.01, sprite: 'mote', count: Math.max(2, Math.round(fx.p.sparks * 0.4 * fx.intensity)),
      emit: 0.02, life: [sparkDur * 0.45, sparkDur * 0.86],
      from: { shape: 'ring', r: 0.12 * S }, spread: 0.55,
      speed: [1.5 * throwK, 3.4 * throwK], drag: 4, gravity: 5.5,
      size: [0.042 * sScale, 0.068 * sScale], sizeOver: bump(0.25),
      alphaOver: fade(0.05, 0.32), color: ['accent', 'secondary'], glow: 0.9,
      depthOffset: (p) => Z_SPARKS + (p.r[3] - 0.5) * 0.6 * (0.2 + 0.8 * p.u),
    });
  }

  // ---- Impact light spiking right at the crossing.
  fx.light({
    name: 'light', dur: endAt, pos: [0, 0], color: 'primary',
    intensity: (u) => {
      const t = u * endAt;
      if (t < crossAt) return 0.55;
      const e = clamp01((t - crossAt) / Math.max(0.05, endAt - crossAt));
      return 1.65 * (1 - ease.out(e));
    },
    radius: S * 2.4 + 1,
  });

  // ---- Twin slash whooshes plus a crisp impact snap where the two cuts cross.
  fx.sound('slash', { at: 0, volume: 0.72, pitch: 1.05 });
  fx.sound('slash', { at: gap, volume: 0.78, pitch: 1.2 });
  fx.sound('hit', { at: crossAt, volume: 0.68, pitch: 1.35 });
  if (!calm) {
    fx.feel({ at: crossAt, shake: 0.14, hitstop: 35, zoom: 0.022 });
  }
}

export default defineEffect({
  id: 'slash.cross',
  title: 'Cross slash',
  category: 'slash',
  kind: 'trace',
  objects: [],
  use: 'Two quick diagonal cuts form an X in front of the attacker, flashing with sparks and a small ring where they cross before fading inward from the tips.',
  find: {
    en: ['cross slash', 'x slash', 'double slash', 'twin cut', 'cross cut', 'critical slash', 'dual blade', 'x strike'],
    zh: ['十字斩', '交叉斩击', 'X斩', '双斩', '二连斩', '暴击斩击'],
  },
  events: ['attack.slash', 'hit.crit'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  // At size 2.4, width 0.48, flashSize 1.8, ringSize 1.45, sparks 32: cuts & sparks reach ~2.95.
  extentMax: 3.15,
  elemental: true,
  params: {
    size: { default: 1.35, min: 0.6, max: 2.4, about: 'Half-length of each diagonal cut in units; also scales the crossing flash and spark throw.' },
    gap: { default: 0.06, min: 0, max: 0.12, about: 'Seconds between the first cut and the second cut; 0 lands both together, 0.12 is a clear one-two.' },
    width: { default: 0.24, min: 0.1, max: 0.48, about: 'Peak thickness of the two diagonal slash cuts, in units.' },
    angle: { default: 0.72, min: 0.35, max: 1.15, about: 'Half-angle of the X in radians from horizontal: 0.72 is balanced, 0.35 wide and flat, 1.15 tall and steep.' },
    curve: { default: 0.12, min: 0, max: 0.38, about: 'Subtle bow along each slash line: 0 is razor-straight, 0.38 curves like twin crescents.' },
    flashSize: { default: 1, min: 0.4, max: 1.8, about: 'Size of the bright X-star flash popping at the crossing point.' },
    ringSize: { default: 0.78, min: 0.35, max: 1.45, about: 'Radius of the small shock ring expanding from the crossing, in units.' },
    sparks: { default: 12, min: 0, max: 32, about: 'Number of sparks bursting out from the crossing point; 0 for none.' },
  },
  variants: {
    twinBlade: {
      about: 'A dual-wield fire-and-ice cross: scorching orange first cut, frosty cyan second cut and a bright gold crossing flash.',
      parts: {
        firstCut: { colors: ['#ff6a1a', '#b81a00', '#fff0a6'] },
        secondCut: { colors: ['#3fd8ff', '#1a5cff', '#e8fbff'] },
      },
      params: { gap: 0.08, sparks: 20, flashSize: 1.35 },
    },
    heavy: {
      about: 'A devastating execution cross: broad curved crimson-gold cuts, huge crossing flash, wide ring and strong hit-stop.',
      colors: ['#ff4733', '#9e0b22', '#ffe066'],
      speed: 0.8, shake: 1.8, hitstop: 1.5, pitch: 0.8,
      params: { size: 1.9, width: 0.4, curve: 0.24, flashSize: 1.55, ringSize: 1.2, sparks: 26 },
    },
    quick: {
      about: 'A lightning-fast dagger cross: slim straight cuts landing almost together with no shock ring.',
      speed: 1.3, pitch: 1.3,
      params: { size: 0.9, gap: 0.02, width: 0.14, curve: 0, flashSize: 0.75, sparks: 8 },
      parts: { ring: { off: true } },
    },
    holy: {
      about: 'A sacred judgement cross: steep, tall golden-white cuts forming a high upright cross with a radiant flash.',
      colors: ['#ffd54a', '#ff9a2b', '#fff9d9'],
      params: { angle: 1.12, curve: 0, width: 0.28, flashSize: 1.6, ringSize: 1.05, sparks: 18 },
    },
    shadow: {
      about: 'A cursed violet ambush cut: wide shallow scissor slashes with curved blades and a restrained flash.',
      colors: ['#b35cff', '#43148a', '#f0d6ff'],
      params: { angle: 0.4, curve: 0.28, gap: 0.09, flashSize: 0.65, sparks: 14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
