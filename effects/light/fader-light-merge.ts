import { clamp01, defineEffect, ease, keys, lerp, type Role, type Vec2 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

const sweep = (u: number, a: number, b: number) => ease.smooth(clamp01((u - a) / Math.max(1e-4, b - a)));

// Local geometry of the channel strip, in effect units on the desk. Built once and shared.
const PANEL = {
  kind: 'extrude' as const, depth: 0.16, bevel: 0.035,
  outline: [[-0.52, 0], [0.52, 0], [0.52, 1.18], [0.38, 1.45], [-0.38, 1.45], [-0.52, 1.18]] as Vec2[],
};
const SLOT = {
  kind: 'extrude' as const, depth: 0.05, bevel: 0.012,
  outline: [[-0.075, 0.28], [0.075, 0.28], [0.075, 1.14], [-0.075, 1.14]] as Vec2[],
};
const CAP = {
  kind: 'extrude' as const, depth: 0.15, bevel: 0.025,
  outline: [
    [-0.19, -0.12], [0.19, -0.12], [0.25, -0.05], [0.25, 0.05],
    [0.19, 0.12], [-0.19, 0.12], [-0.25, 0.05], [-0.25, -0.05],
  ] as Vec2[],
};
const CAP_LOW = 0.44;
const CAP_HIGH = 1.02;
const MERGE_DEPTH = 0.34;
const FLOOR_AHEAD = -0.46;

type Params = Record<'lanes' | 'spread' | 'rise' | 'stroke' | 'laneSize' | 'swell' | 'join' | 'arc' | 'pool', number>;

export default defineEffect({
  id: 'light.fader-light-merge',
  title: 'Mixer lights merge above a fader',
  category: 'light',
  use: 'Play over a mixing desk channel strip when the player pushes its fader up to confirm a mix and the channel lights join above the handle.',
  find: {
    en: ['mixer lights merging above fader', 'channel lights converge over a fader', 'fader cap rises into merged light', 'mixing console lights join into one glow'],
    zh: ['推子上方灯光汇聚', '调音台推子灯光融合', '通道灯汇成一团光', '推子拉高灯光合并'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 2,
  center: [0, 1.0],
  extent: 2.05,
  extentMax: 2.4,
  kind: 'glow',
  objects: ['console', 'cap'],
  params: {
    lanes: { default: 4, min: 2, max: 6, about: 'Number of separate channel lights that gather above the fader.' },
    spread: { default: 1.05, min: 0.7, max: 1.45, about: 'Half-width of the starting row of channel lights in units.' },
    rise: { default: 1.85, min: 1.58, max: 2.22, about: 'Height of the merged light above the desk.' },
    stroke: { default: 0.72, min: 0.45, max: 0.95, about: 'How far up its slot the fader cap slides.' },
    laneSize: { default: 0.2, min: 0.13, max: 0.24, about: 'Radius of each channel light and base for the merged swell.' },
    swell: { default: 2.1, min: 1.6, max: 2.2, about: 'Size of the merged light relative to one channel light.' },
    join: { default: 0.56, min: 0.46, max: 0.62, about: 'Fraction of the play at which the channel lights meet.' },
    arc: { default: 0.5, min: 0.22, max: 0.8, about: 'Height the incoming lights bow above their straight path.' },
    pool: { default: 0.78, min: 0.55, max: 1.0, about: 'Radius of the light pooled on the desk under the fader.' },
  },
  variants: {
    solo: {
      about: 'Two close lights from one side slip into a small tight glow for a single fader move.',
      params: { lanes: 2, spread: 0.74, rise: 1.72, laneSize: 0.17, swell: 1.9, join: 0.52, arc: 0.34, pool: 0.7, stroke: 0.6 },
      speed: 1.2,
    },
    wideBloom: {
      about: 'Six wide cool lights fan through the air into a large slow bloom over the channel.',
      params: { lanes: 6, spread: 1.42, rise: 2.12, laneSize: 0.23, swell: 2.18, join: 0.61, arc: 0.78, pool: 0.98, stroke: 0.92 },
      speed: 0.86, colors: ['#7be0ff', '#2b6cff', '#d6f4ff', '#ffffff'],
    },
    snap: {
      about: 'Three lights snap together in a fast hot warm burst as the fader slams to the top.',
      params: { lanes: 3, spread: 0.96, rise: 1.72, laneSize: 0.21, swell: 1.72, join: 0.47, arc: 0.3, pool: 0.78, stroke: 0.95 },
      speed: 1.35, colors: ['#ffae32', '#db541d', '#ffe38a', '#fffbe8'],
    },
  },
  build(fx) {
    const { lanes, spread, rise, stroke, laneSize, swell, join, arc, pool } = fx.p as Params;
    const n = Math.round(lanes);
    const k = Math.sqrt(fx.intensity);
    const dur = fx.duration;
    const mergeZ = MERGE_DEPTH * k;
    const mergeY = rise * k;
    const laneR = laneSize * k;
    const closeStart = Math.min(0.82, join + 0.22);
    const closeEnd = Math.min(0.97, join + 0.36);
    const fadeOut = (u: number) => 1 - sweep(u, closeStart, closeEnd);

    // Settle the separate channel lights into space: a row across the desk, fanned front to back.
    const laneSeed = fx.rand.angle();
    const starts: { x: number; y: number; z: number; begin: number; w: number; bow: number }[] = [];
    for (let i = 0; i < n; i++) {
      const f = n === 1 ? 0.5 : i / (n - 1);
      const side = i % 2 === 0 ? -1 : 1;
      const weight = fx.rand.range(0.84, 1.14);
      const order = ((i / n + laneSeed / Math.PI) % 1 + 1) % 1;
      starts.push({
        x: (f * 2 - 1) * spread * k + fx.rand.range(-0.06, 0.06) * k,
        y: (1.16 + fx.rand.range(-0.1, 0.12) + 0.08 * f) * k,
        z: side * spread * k * (0.5 + 0.55 * f) + fx.rand.range(-0.12, 0.12) * k,
        begin: 0.05 + 0.09 * order,
        w: weight,
        bow: side * fx.rand.range(0.7, 1.1),
      });
    }

    // ---- 1. The fader console on the desk: the object the lights gather over.
    const panelFade = keys([0, 0], [0.05, 1], [0.85, 1], [0.965, 0]);
    fx.mesh({
      name: 'console', geometry: PANEL, size: k, pos: [0, 0, 0], variation: 0, alpha: panelFade,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.45, emissive: 0.12, fallback: 'none',
    });
    fx.mesh({
      name: 'console', geometry: SLOT, size: k, pos: [0, -0.085 * k, 0], variation: 0, alpha: panelFade,
      color: 'secondary', color2: 'secondary', color3: 'accent', rim: 0.3, emissive: 0.06, fallback: 'none',
    });
    // The cap climbs the slot as the channels come together, reaching the top at the merge.
    const climb = (u: number) => sweep(u, 0.1, join - 0.02);
    fx.mesh({
      name: 'cap', geometry: CAP, size: k, pos: (u) => [0, -0.155 * k, (CAP_LOW + (CAP_HIGH - CAP_LOW) * stroke * climb(u)) * k],
      variation: 0, alpha: keys([0, 0], [0.06, 1], [0.85, 1], [0.965, 0]),
      color: 'accent', color2: 'core', color3: 'primary', rim: 0.7, emissive: 0.32, fallback: 'none',
    });

    // ---- 2. Pool of light on the desk in front of the fader, with one ripple as the channels join.
    const poolOpen = (u: number) => sweep(u, join - 0.08, join + 0.16);
    const floorPos: [number, number, number] = [0, FLOOR_AHEAD * k, 0.015 * k];
    fx.shape(disc, {
      name: 'pool', space: 'ground', pos: floorPos, size: (u) => pool * k * (0.62 + 0.38 * ease.outCubic(poolOpen(u))),
      alpha: (u) => poolOpen(u) * fadeOut(u), color: 'secondary', color2: 'primary', glow: 0.45,
      p: { radius: 0.78, hole: -0.1, bloom: 0.7 },
    });
    fx.shape(ring, {
      name: 'pool', space: 'ground', pos: floorPos, at: dur * (join + 0.02), dur: dur * 0.26,
      size: (u) => pool * k * lerp(0.42, 1.0, ease.outCubic(u)),
      alpha: (u) => 1 - u * u, color: 'accent', color2: 'primary', glow: 0.7,
      p: { radius: (u) => lerp(0.45, 0.78, ease.outCubic(u)), width: (u) => lerp(0.18, 0.025, ease.out(u)), bloom: 1.1 },
    });

    // ---- 3. The separate channel lights arcing in through space and merging above the fader.
    for (let i = 0; i < n; i++) {
      const s = starts[i]!;
      const travel = (u: number) => ease.smooth(clamp01((u - s.begin) / Math.max(1e-4, join - s.begin)));
      const appear = (u: number) => sweep(u, 0.02 + s.begin * 0.4, 0.12 + s.begin * 0.4);
      const fading = (u: number) => 1 - sweep(u, join - 0.015, join + 0.07);
      const bow = (t: number) => Math.sin(Math.PI * t);
      const size0 = laneR * s.w;
      const laneColor: Role = i % 2 === 0 ? 'primary' : 'accent';
      fx.shape(disc, {
        name: 'lanes', pos: (u): [number, number, number] => {
          const t = travel(u);
          const b = bow(t);
          return [
            lerp(s.x, 0, t),
            lerp(s.y, mergeY, t) + arc * k * b * (0.7 + 0.2 * s.w),
            lerp(s.z, mergeZ, t) + arc * k * 0.55 * b * s.bow,
          ];
        },
        size: (u) => size0 * appear(u) * lerp(1, 0.55, sweep(u, join - 0.04, join + 0.04)),
        alpha: (u) => appear(u) * fading(u),
        color: laneColor, color2: 'core', glow: 0.85, p: { radius: 0.76, hole: -0.1, bloom: 0.8 },
      });
    }

    // ---- 4. The merged light: a broad halo, a hot core and one expanding ring above the fader.
    const bloomOpen = (u: number) => ease.outCubic(clamp01((u - (join - 0.05)) / 0.17));
    const bloomSize = (u: number) => laneR * swell * bloomOpen(u) * fadeOut(u);
    const mergePos: [number, number, number] = [0, mergeY, mergeZ];
    fx.shape(disc, {
      name: 'merge', pos: mergePos, size: bloomSize, alpha: (u) => bloomOpen(u) * fadeOut(u),
      color: 'accent', color2: 'primary', glow: 0.85, p: { radius: 0.78, hole: -0.1, bloom: 0.8 },
    });
    fx.shape(disc, {
      name: 'merge', pos: mergePos, size: (u) => bloomSize(u) * 0.68, alpha: (u) => bloomOpen(u) * fadeOut(u),
      color: 'primary', color2: 'core', glow: 0.95, p: { radius: 0.76, hole: -0.1, bloom: 0.9 },
    });
    fx.shape(ring, {
      name: 'halo', pos: mergePos, at: dur * (join - 0.03), dur: dur * 0.34,
      size: (u) => laneR * swell * lerp(0.95, 1.7, ease.outCubic(u)),
      alpha: (u) => 1 - u * u, color: 'accent', color2: 'primary', glow: 0.75,
      p: { radius: (u) => lerp(0.45, 0.78, ease.outCubic(u)), width: (u) => lerp(0.2, 0.03, ease.out(u)), bloom: 1.15 },
    });
    fx.light({ name: 'merge', color: 'accent', intensity: (u) => 2.2 * bloomOpen(u) * fadeOut(u), radius: 1.8, pos: mergePos });

    // ---- 5. A small shower of glints lifts off the merged light, spread through space.
    fx.field({
      name: 'motes', sprite: 'mote', count: Math.round(40 * fx.intensity), at: dur * (join + 0.02), dur: dur * 0.28,
      life: [0.3, 0.6], from3d: { shape: 'sphere', r: 0.15 * k, at: [0, mergeY, mergeZ] },
      speed: [0.25, 1.05], gravity: -0.5, drag: 1.8, spin: [-4, 4],
      size: [0.03, 0.065], sizeOver: (u) => 1 - 0.4 * u, alphaOver: (u) => (1 - u) * (1 - u),
      color: ['core', 'primary', 'accent'], glow: 0.95,
    });

    fx.signal('merged', dur * join);
    fx.sound('sweep', { at: 0.12, volume: 0.3, pitch: 0.9 });
    fx.sound('chime', { at: dur * join, volume: 0.42, pitch: 1.05 });
  },
  reduced(fx) {
    const { lanes, spread, rise, stroke, laneSize, swell, join, pool } = fx.p as Params;
    const n = Math.round(lanes);
    const k = Math.sqrt(fx.intensity);
    const dur = fx.duration;
    const mergeY = rise * k;
    const mergeZ = MERGE_DEPTH * 0.7 * k;
    const laneR = laneSize * k;
    const open = (u: number) => sweep(u, 0.06, 0.24);
    const close = (u: number) => 1 - sweep(u, 0.78, 0.95);
    const hold = (u: number) => open(u) * close(u);
    const mergePos: [number, number, number] = [0, mergeY, mergeZ];

    // Calm version: the fader sits at its raised mark and the lights hover joined above it.
    const panelFade = keys([0, 0], [0.08, 1], [0.85, 1], [0.95, 0]);
    fx.mesh({
      name: 'console', geometry: PANEL, size: k, pos: [0, 0, 0], variation: 0, alpha: panelFade,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.45, emissive: 0.12, fallback: 'none',
    });
    fx.mesh({
      name: 'console', geometry: SLOT, size: k, pos: [0, -0.085 * k, 0], variation: 0, alpha: panelFade,
      color: 'secondary', color2: 'secondary', color3: 'accent', rim: 0.3, emissive: 0.06, fallback: 'none',
    });
    fx.mesh({
      name: 'cap', geometry: CAP, size: k, pos: [0, -0.155 * k, (CAP_LOW + (CAP_HIGH - CAP_LOW) * stroke * 0.92) * k],
      variation: 0, alpha: panelFade, color: 'accent', color2: 'core', color3: 'primary', rim: 0.7, emissive: 0.32, fallback: 'none',
    });
    const floorPos: [number, number, number] = [0, FLOOR_AHEAD * k, 0.015 * k];
    fx.shape(disc, {
      name: 'pool', space: 'ground', pos: floorPos, size: pool * k * (0.55 + 0.3 * hold(0.5)), alpha: hold,
      color: 'secondary', color2: 'primary', glow: 0.45, p: { radius: 0.78, hole: -0.1, bloom: 0.7 },
    });
    fx.shape(ring, {
      name: 'pool', space: 'ground', pos: floorPos, size: pool * k * 0.82, alpha: (u) => hold(u) * 0.8,
      color: 'accent', color2: 'primary', glow: 0.6,
      p: { radius: 0.72, width: 0.08, bloom: 1.1 },
    });
    for (let i = 0; i < n; i++) {
      const f = n === 1 ? 0.5 : i / (n - 1);
      const angle = Math.PI * (0.15 + 0.7 * f);
      const r = spread * 0.34 * k;
      const laneColor: Role = i % 2 === 0 ? 'primary' : 'accent';
      fx.shape(disc, {
        name: 'lanes', pos: (): [number, number, number] => [
          Math.cos(angle) * r, mergeY + Math.sin(angle) * r * 0.75 - r * 0.45, mergeZ + (i % 2 === 0 ? -0.15 : 0.15) * k,
        ],
        size: (u) => laneR * (0.78 + 0.18 * Math.sin(i * 1.7)) * hold(u), alpha: hold,
        color: laneColor, color2: 'core', glow: 0.8, p: { radius: 0.76, hole: -0.1, bloom: 0.8 },
      });
    }
    fx.shape(disc, {
      name: 'merge', pos: mergePos, size: (u) => laneR * swell * hold(u), alpha: hold,
      color: 'accent', color2: 'primary', glow: 0.8, p: { radius: 0.78, hole: -0.1, bloom: 0.8 },
    });
    fx.shape(disc, {
      name: 'merge', pos: mergePos, size: (u) => laneR * swell * 0.68 * hold(u), alpha: hold,
      color: 'primary', color2: 'core', glow: 0.9, p: { radius: 0.76, hole: -0.1, bloom: 0.9 },
    });
    fx.shape(ring, {
      name: 'halo', pos: mergePos, size: (u) => laneR * swell * 1.12 * hold(u), alpha: (u) => hold(u) * 0.85,
      color: 'accent', color2: 'primary', glow: 0.7,
      p: { radius: 0.68, width: 0.08, bloom: 1.1 },
    });
    fx.light({ name: 'merge', color: 'accent', intensity: (u) => 2 * hold(u), radius: 1.8, pos: mergePos });
    fx.signal('merged', dur * join);
    fx.sound('sweep', { at: 0.12, volume: 0.3, pitch: 0.9 });
    fx.sound('chime', { at: dur * join, volume: 0.42, pitch: 1.05 });
  },
});
