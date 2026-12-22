import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { lampBeam, trackBase, trackBend } from '../../shapes/ambient-models.ts';

type Params = 'lamps' | 'spacing' | 'radius' | 'bend' | 'beam' | 'sheen' | 'gauge' | 'ties' | 'lampSize';

/** Seconds one lamp takes to run the bend, and the loop. 2 s is a whole number of drawings at 12 and 15 a second. */
const PERIOD = 2;
// Seconds the track takes to lay itself out. The standing loop starts where the opening ends.
const GROW = 0.3;
// Fraction of the bend over which a lamp fades in at the start and out at the end.
const EDGE_IN = 0.12;

/** A lamp's strength round the bend: it grows in over the first of the run and dies away over the last. */
function lampEnv(p: number): number {
  const rise = Math.min(1, p / EDGE_IN);
  const set = Math.min(1, (1 - p) / EDGE_IN);
  return ease.out(Math.max(0, Math.min(rise, set)));
}

/** Both versions share one builder; `calm` is the reduced-motion one: one lamp holds still half way round the bend. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const b = fx.p.bend;
  const g = fx.p.gauge * (fx.look.theme.pixel > 0 ? 1.4 : 1);
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const lamps = calm ? 1 : Math.max(1, Math.min(3, Math.round(fx.p.lamps)));
  const spacing = fx.p.spacing;
  const reach = fx.p.beam;
  // The bend's apex is at the effect's origin; its centre of curvature is R below it. The quad is centred half way up the
  // bend's height, big enough to hold the whole track.
  const rise = (R * (1 - Math.cos(b / 2))) / 2;
  const quad = Math.max(R * Math.sin(b / 2) + g + 0.6, rise + g + 0.6);
  const aStart = Math.PI / 2 + b / 2;
  const railW = 0.045 * (flat ? chunk : 1);
  const track = {
    radius: R, gauge: g, cy: -(R - rise), bend: b, ties: Math.round(fx.p.ties), rail: railW, reach: 0.5 * reach, sheen: fx.p.sheen, solid: flat ? 1 : 0,
  };
  // Lamp k's progress round the bend, 0 at the start and 1 at the end. A lamp starts every `spacing` of the run after the
  // one before, so the loop joins up. Reduced motion holds one lamp at the middle.
  const progress = (k: number, u: number): number => (calm ? 0.5 : (((u - k * spacing) % 1) + 1) % 1);
  const angle = (k: number, u: number): number => aStart - progress(k, u) * b;
  const point = (k: number, u: number): [number, number] => {
    const a = angle(k, u);
    return [R * Math.cos(a), R * Math.sin(a) - R];
  };
  const lampP: Record<string, (u: number) => number> = {};
  for (let k = 0; k < 3; k++) {
    lampP[`a${k}`] = (u) => angle(k, u);
    lampP[`e${k}`] = (u) => (k < lamps ? (calm ? 1 : lampEnv(progress(k, u))) : 0);
  }
  const shut = { size: keys([0, 1], [0.4, 0.7], [0.85, 0], [1, 0]) };

  // ---- the track lays itself out: its rails draw open round the bend
  // Lay the railway bend flat on the ground in 3D with sleepers beneath raised rails and hovering lamps; 2D ignores space/z.
  fx.shape(trackBend, {
    name: 'track', loop: false, dur: GROW, space: 'ground', pos: [0, -rise, 0.06], size: (u) => quad * (0.4 + 0.6 * ease.outBack(u)), color: 'primary', color2: 'core', color3: 'secondary',
    glow: 0, alpha: (u) => (u < 1 ? 1 : 0), p: { ...track, sheen: 0, zoom: (u) => 0.4 + 0.6 * ease.outBack(u) },
  });
  // ---- the standing bend, with the glossy sheen on its rails ahead of each lamp
  const baseSpec = {
    radius: R, gauge: g, cy: -(R - rise), bend: b, ties: Math.round(fx.p.ties), rail: railW, solid: flat ? 1 : 0,
  };
  const baseLayers: readonly [number, number, number][] = [
    [0, 1, 0.55],
    [0.04, 1, 0.72],
    [0.085, 2, 0.72],
  ];
  for (const [z, part, shade] of baseLayers) {
    fx.shape(trackBase, {
      name: 'track', at: GROW, space: 'ground', pos: [0, -rise, z], size: quad, color: 'primary', color2: 'core', color3: 'secondary', glow: 0,
      p: { ...baseSpec, part, shade }, close: { size: shut.size, p: { zoom: shut.size } },
    });
  }
  fx.shape(trackBend, {
    name: 'track', at: GROW, space: 'ground', pos: [0, -rise, 0.135], size: quad, color: 'primary', color2: 'core', color3: 'secondary', glow: 0.4,
    p: { ...track, ...lampP }, close: { size: shut.size, p: { zoom: shut.size } },
  });

  // ---- each lamp: a beam pointing along the track, and the lamp itself
  for (let k = 0; k < lamps; k++) {
    const env = (u: number): number => (calm ? 1 : lampEnv(progress(k, u)));
    const beamQuad = 0.5 * reach + 0.8;
    const lampPos = (up: number) => (u: number): [number, number, number] => {
      const [px, py] = point(k, u);
      return [px, py, up];
    };
    fx.shape(lampBeam, {
      name: 'beam', at: GROW, space: 'ground', pos: lampPos(0.18), rot: (u) => angle(k, u) - Math.PI / 2, size: (u) => beamQuad * env(u),
      color: 'accent', color2: 'core', glow: 1, alpha: 0.9, p: { spread: 0.33, start: 0.03, solid: flat ? 1 : 0, line: 0.05 * chunk },
      close: shut,
    });
    const head = fx.p.lampSize * 0.15 * (flat ? Math.sqrt(chunk) : 1);
    if (!flat) {
      fx.shape(glow, {
        name: 'lamp', at: GROW, space: 'ground', facing: 'camera', pos: lampPos(0.24), size: (u) => 3.2 * head * env(u), color: 'accent', color2: 'core', glow: 1, alpha: 0.8,
        p: { power: 1.6 }, close: shut,
      });
    }
    fx.shape(disc, {
      name: 'lamp', at: GROW, space: 'ground', facing: 'camera', pos: lampPos(0.24), size: (u) => 1.4 * head * env(u), color: 'accent', color2: 'core', glow: 0.8,
      p: { radius: 0.57, bloom: 0.5 }, close: shut,
    });
  }
  // A faint wash of light over the bend, swelling as a lamp goes by.
  fx.light({
    name: 'light', at: GROW, pos: [0, -rise], color: 'primary', intensity: (u) => 0.35 + 0.15 * Math.sin(calm ? 0 : u * TAU), radius: R * 1.4 + 1,
  });
  fx.sound('sweep', { volume: 0.35, pitch: 0.7 });
}

export default defineEffect({
  id: 'ambient.models',
  title: 'Headlamp round the bend',
  category: 'ambient',
  kind: 'sweep',
  objects: ['track'],
  use: 'A model train or a lamp-lit track bend is running: play it at the top of the bend while the train circles, and stop it when it halts.',
  find: {
    en: ['model railway', 'miniature train', 'headlamp', 'train lamp', 'railway curve', 'model train', 'track bend', 'rail sheen', 'locomotive light', 'diorama'],
    zh: ['模型火车', '铁轨', '车灯', '弯道', '微缩模型', '火车头灯', '轨道'],
  },
  events: ['objective', 'ui.target'],
  timing: 'sustained',
  duration: PERIOD,
  release: 0.5,
  attack: GROW,
  source: 'models/headlamp-around-the-curve',
  extent: 2.6,
  center: [0, -0.1],
  extentMax: 6.3,
  params: {
    lamps: { default: 1, min: 1, max: 3, about: 'Headlamps running the bend at once, one behind another. Rounded to a whole number.' },
    spacing: { default: 0.33, min: 0.15, max: 0.45, about: 'How far apart the lamps run, as a share of the bend: 0.15 a close convoy, 0.45 spread right round.' },
    radius: { default: 1.6, min: 0.8, max: 3, about: 'Radius of the bend, in units: 0.8 a tight hairpin, 3 a long sweep.' },
    bend: { default: 1.7, min: 0.9, max: 2.6, about: 'How much of a circle the bend turns, in radians: 0.9 a gentle kink, 2.6 nearly a half turn.' },
    beam: { default: 1, min: 0.5, max: 2, about: 'Length of each lamp\'s beam and of the sheen it throws on the rails ahead, as a share of the usual.' },
    sheen: { default: 1, min: 0, max: 2, about: 'How brightly the rails shine as a beam crosses them; 0 for dull rails.' },
    gauge: { default: 0.5, min: 0.3, max: 1, about: 'Width between the two rails, in units.' },
    ties: { default: 14, min: 6, max: 30, about: 'Sleepers laid round the bend. Rounded to a whole number.' },
    lampSize: { default: 1, min: 0.5, max: 2, about: 'Size of the lamp itself.' },
  },
  variants: {
    night: {
      about: 'A cold night run: a single long, blue-white beam over dark rails.',
      colors: ['#bfe4ff', '#3b5f8f', '#7aa7d6', '#ffffff'], params: { lamps: 1, beam: 1.7, sheen: 1.6 },
    },
    convoy: {
      about: 'Three lamps tight on each other\'s tail, a freight train taking the bend together.',
      params: { lamps: 3, spacing: 0.17, beam: 0.8 }, colors: ['#ffc65a', '#7a5a3a', '#b3834a', '#fff2cf'],
    },
    hairpin: {
      about: 'A tight hairpin with a wide, closely laid bend, for a mountain railway or a toy loop.',
      params: { radius: 0.9, bend: 2.5, ties: 22, gauge: 0.35, lampSize: 1.3 },
    },
    brass: {
      about: 'Polished brass rails that flare with sheen as the beam crosses them, with two lamps.',
      colors: ['#ffd36b', '#b9852e', '#8a5a1c', '#fff4cf'], params: { sheen: 2, lamps: 2, spacing: 0.45, gauge: 0.7 },
    },
    icyRails: {
      about: 'White glints travel along a pair of icy blue train rails over dark sleepers.',
      colors: ['#9aeaff', '#405d7a', '#b2f5ff', '#f6ffff'],
      speed: 0.75, glow: 1.25, intensity: 1.2,
      params: { radius: 2.9, bend: 1.24, gauge: 0.6, ties: 17, lamps: 3, spacing: 0.24, beam: 0.5, sheen: 2 },
      parts: { lamp: { off: true }, beam: { size: 0.3 }, light: { off: true } },
    },
    moonlitIron: {
      about: 'A pool of silver moonlight fades along two iron rails above dark sleepers.',
      colors: ['#5c6d8a', '#373546', '#465676', '#c9ddff'],
      speed: 0.575, scale: 1.25, glow: 1.1,
      params: { radius: 2.25, bend: 1.1, gauge: 0.48, ties: 13, lamps: 1, beam: 2, sheen: 1.2 },
      parts: { lamp: { off: true }, beam: { size: 0.35 }, light: { off: true } },
    },
    ghostSweep: {
      about: 'A ghostly curved sweep of pale spectral light arcing through the dark with no rails.',
      colors: ['#5cf5e6', '#217882', '#82fff0', '#ebfffd'],
      speed: 0.65,
      glow: 1.6,
      opacity: 0.85,
      params: { lamps: 3, spacing: 0.15, radius: 1.7, bend: 2.2, beam: 2 },
      parts: { track: { off: true }, lamp: { off: true }, beam: { size: 1.35 } },
    },
    moonGlint: {
      about: 'Silver moonlight glints slip along two steel rails over dark sleepers on a wide night bend.',
      colors: ['#7390b8', '#1c2333', '#94b0d8', '#dbe9ff'],
      speed: 0.8,
      glow: 1.15,
      intensity: 1.05,
      params: { radius: 2.8, bend: 1.35, gauge: 0.8, ties: 16, lamps: 3, spacing: 0.22, beam: 0.5, sheen: 2, lampSize: 0.5 },
      parts: { lamp: { off: true }, beam: { size: 0.2 }, light: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
