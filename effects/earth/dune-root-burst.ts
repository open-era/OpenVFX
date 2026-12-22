import { clamp01, defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { duneMound } from '../../shapes/dune-root-burst.ts';

const duration = 2.3;
const up = Math.PI / 2;
type Control = 'span' | 'height' | 'reach' | 'fan' | 'count' | 'girth' | 'branchlets' | 'branching'
  | 'sand' | 'grainSize' | 'clods' | 'dust' | 'burst' | 'grow';
const smooth = (t: number) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};

export default defineEffect({
  id: 'earth.dune-root-burst',
  title: 'Roots bursting from a sandy dune',
  category: 'earth',
  use: 'Place at the foot of a sand dune when buried roots crack the crest and burst upward, heaving a fan of sand into the air.',
  find: {
    en: ['root bursts from sandy dune', 'dune roots erupting', 'sand roots bursting out', 'tree roots breaking through sand',
      'buried roots heave up sand', 'dune root eruption', 'roots splitting a sand dune'],
    zh: ['沙丘中树根爆出', '树根破沙而出', '沙丘根须喷发', '沙地树根隆起', '根系破沙飞沙', '沙丘裂开长出树根'],
  },
  events: ['spawn', 'spell.cast'],
  timing: 'once',
  duration,
  center: [0, 0.85],
  extent: 2.05,
  extentMax: 2.95,
  kind: 'growth',
  objects: ['dune'],
  elemental: true,
  params: {
    span: { default: 1.45, min: 1.05, max: 1.9, about: 'Half-width of the sandy dune mound in effect units.' },
    height: { default: 0.76, min: 0.52, max: 1.02, about: 'Height of the dune crest in effect units.' },
    reach: { default: 1.82, min: 1.1, max: 2.2, about: 'Height the main roots burst to from the dune.' },
    fan: { default: 0.92, min: 0.45, max: 1.25, about: 'How far the main roots splay outward from vertical, in radians.' },
    count: { default: 5, min: 3, max: 7, about: 'Number of main roots bursting from the breach.' },
    girth: { default: 0.25, min: 0.16, max: 0.34, about: 'Thickness of a main root at its base in effect units.' },
    branchlets: { default: 3, min: 1, max: 5, about: 'Number of side rootlets forking off each main root.' },
    branching: { default: 0.52, min: 0.28, max: 0.68, about: 'Length of each side rootlet relative to the main root.' },
    sand: { default: 120, min: 50, max: 190, about: 'Number of fine sand grains flung out of the breach and sliding back down.' },
    grainSize: { default: 0.06, min: 0.038, max: 0.085, about: 'Half-width of a typical sand grain or clod in effect units.' },
    clods: { default: 20, min: 8, max: 34, about: 'Number of coarse sand clods thrown out of the breach.' },
    dust: { default: 7, min: 3, max: 14, about: 'Number of billowing sand dust puffs at the breach.' },
    burst: { default: 5, min: 3.2, max: 6, about: 'Launch speed of sand and clods in units per second.' },
    grow: { default: 0.44, min: 0.28, max: 0.68, about: 'Seconds the roots take to burst out to their full height.' },
  },
  variants: {
    desert: {
      about: 'A wide sunlit honey dune throws a towering fan of roots and a heavy shower of bright sand.',
      colors: ['#f2c36b', '#a05a2a', '#fff0b4', '#fffbe8'],
      params: { span: 1.72, height: 0.9, reach: 2.1, fan: 1.08, sand: 160, clods: 28, burst: 5.7, dust: 11 },
    },
    ancient: {
      about: 'A few thick gnarled roots slowly heave out of a low dark dune with only a little falling sand.',
      colors: ['#c2925e', '#4c3324', '#f0cf98', '#fbf0d8'],
      params: { count: 4, girth: 0.33, branchlets: 5, branching: 0.66, grow: 0.66, reach: 1.55, fan: 0.62, height: 0.64, clods: 10, sand: 55, burst: 3.8, dust: 9 },
      speed: 0.82,
    },
    mini: {
      about: 'A small quick root burst from a little dune for a minor spot on the field.',
      colors: ['#e5a85c', '#8c4a26', '#ffe29a', '#fff4cf'],
      scale: 0.72,
      params: { span: 1.08, height: 0.56, reach: 1.2, count: 3, girth: 0.18, branchlets: 2, sand: 52, clods: 9, dust: 4, burst: 3.7, grow: 0.28 },
    },
    storm: {
      about: 'Pale cold sand blasts sideways in a wide fast fan as thin wiry roots whip out of the dune.',
      colors: ['#e9e4d8', '#8e8a86', '#fffdf7', '#ffffff'],
      params: { fan: 1.22, burst: 5.9, sand: 188, clods: 33, grainSize: 0.078, span: 1.86, height: 0.98, girth: 0.18, reach: 1.95, dust: 14 },
      speed: 1.12,
    },
  },
  build(fx) {
    const a = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const t = (u: number) => u * duration;
    const grow = a.grow;
    const retractStart = 1.28;
    const retractDur = 0.56;
    const rootGrow = (u: number) => ease.outCubic(clamp01((t(u) - 0.03) / grow));
    const retract = (u: number) => smooth((t(u) - retractStart) / retractDur);
    const rootHead = (u: number) => rootGrow(u) * (1 - retract(u));

    const facet = fx.rand.next() * TAU;
    const span = a.span * k;
    const height = a.height * k;
    const notchX = 0.06 * Math.sin(facet * 1.7) * span;
    const crestY = height * 0.76;
    const g = a.grainSize * k * (fx.look.solid > 0 ? 0.95 : 1.55);
    const tilt = fx.rand.range(-0.12, 0.12);

    // ---- Roots: main woody strands erupt behind the dune, so the crest hides their bases.
    const bCount = Math.round(a.branchlets);
    for (let i = 0; i < Math.round(a.count); i++) {
      const n = Math.round(a.count);
      const lane = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
      const phase = fx.rand.next() * TAU;
      const bx = notchX + lane * 0.17 * k + 0.03 * Math.sin(phase);
      const by = 0.05 * k;
      const L = a.reach * k * (1 - 0.22 * lane * lane) * fx.rand.range(0.9, 1.06);
      const ang = lane * a.fan * 0.82 + fx.rand.range(-0.1, 0.1);
      const zFan = (i % 2 ? -1 : 1) * (0.2 + 0.42 * (1 - Math.abs(lane)));
      const rootPath = (s: number, u: number): Vec3 => {
        const tt = t(u);
        const sway = (calm ? 0.35 : 1) * 0.05 * k * Math.sin(tt * 3.1 + phase + lane * 2.0) * smooth(tt / 0.45);
        const bendS = 0.3 * s + 0.7 * s * s;
        const gn = (0.13 * Math.sin(s * 6.8 + phase) + 0.06 * Math.sin(s * 13.0 + phase * 1.7)) * Math.sin(Math.PI * s);
        const gnZ = 0.1 * Math.sin(s * 5.8 + phase + 1.1) * Math.sin(Math.PI * s);
        return [
          bx + L * Math.sin(ang) * bendS + L * gn * 0.5 + sway * s,
          by + L * Math.cos(ang) * s,
          L * zFan * 0.38 * bendS + L * gnZ * 0.32 + sway * 0.32 * s,
        ];
      };
      const taper = (s: number) => (1 - s) ** 0.62 * (1 + 0.13 * Math.sin(19 * s + phase) + 0.28 * Math.exp(-s * 8));
      const width = (u: number) => a.girth * k * (0.62 + 0.38 * rootGrow(u)) * (1 - 0.22 * retract(u));
      fx.ribbon({
        name: 'roots', path: rootPath, head: rootHead, segments: 18, taper, width,
        color: ['secondary', 'primary', 'primary', 'primary', 'accent'], glow: 0.05,
      });
      // A lit bark ridge following the right-hand side of the strand.
      fx.ribbon({
        name: 'roots', head: rootHead, segments: 16, glow: 0.1,
        color: ['primary', 'core', 'accent'],
        width: u => width(u) * 0.32,
        taper: s => (1 - s) ** 0.8 * (0.45 + 0.55 * Math.sin(Math.PI * s)),
        path: (s, u): Vec3 => {
          const [x, y, z] = rootPath(s, u);
          const off = width(u) * taper(s) * 0.28;
          return [x + off * 0.86, y + off * 0.5, z + off * 0.38];
        },
      });
      // Side rootlets fork from the upper visible stretch and curl outward in 3D.
      for (let j = 0; j < bCount; j++) {
        const joint = 0.4 + 0.5 * (j + 0.3 + 0.4 * fx.rand.next()) / bCount;
        const sign = lane === 0 ? (j % 2 ? 1 : -1) : (lane < 0 ? -1 : 1);
        const out = sign * (j % 2 ? 0.55 : 1);
        const outZ = (j % 2 ? 1 : -1) * (0.32 + 0.25 * fx.rand.next());
        const len = a.reach * k * a.branching * (0.42 + 0.26 * fx.rand.next());
        const curl = fx.rand.range(-1.6, 1.6);
        const lift = fx.rand.range(0.45, 0.95);
        fx.ribbon({
          name: 'rootlets', segments: 6, glow: 0.06,
          head: u => clamp01((rootHead(u) - joint) / (1 - joint)),
          width: u => a.girth * k * 0.44 * (0.6 + 0.4 * rootGrow(u)) * (1 - 0.2 * retract(u)),
          taper: s => (1 - s) ** 0.62 * (1 + 0.16 * Math.sin(s * 15 + curl)),
          color: ['primary', 'primary', 'accent'],
          path: (s, u): Vec3 => {
            const [px, py, pz] = rootPath(joint, u);
            const rr = len * s;
            return [px + rr * out * (0.72 + 0.14 * s) + 0.1 * len * Math.sin(s * 4.5 + curl),
              py + rr * lift * (0.6 + 0.65 * s),
              pz + rr * outZ * (0.68 + 0.18 * s) + 0.08 * len * Math.cos(s * 4.2 + curl)];
          },
        });
      }
    }

    // ---- The dune mound: heaves up on the burst, opens its breach, then settles away at the end.
    const flat = (u: number) => smooth((t(u) - 1.52) / 0.5);
    const leave = (u: number) => smooth((duration - 0.02 - t(u)) / 0.58);
    const heave = (u: number) => ease.outCubic(clamp01(t(u) / 0.16)) * (1 + 0.1 * Math.sin(Math.PI * clamp01(t(u) / 0.3)));
    const breach = (u: number) => (calm ? 0.6 : 1) * smooth((t(u) - 0.01) / 0.12) * (1 - smooth((t(u) - 1.2) / 0.5));
    const duneSY = (u: number) => (height / 1.66) * heave(u) * leave(u) * (1 - 0.3 * flat(u));
    const duneHX = (u: number) => span * Math.sqrt(leave(u)) * (1 + 0.2 * flat(u));
    const duneP = { breach, grit: Math.min(0.06, Math.max(0.022, a.grainSize * 0.72)), facet };
    // Stack tapered upright mound slices behind the breached crest so the dune shows volume from oblique angles while 2D stays unchanged.
    for (const [dz, sc, c1, c2, c3] of [
      [-0.22, 0.92, 'secondary', 'secondary', 'secondary'],
      [-0.1, 0.97, 'secondary', 'secondary', 'primary'],
    ] as const) {
      fx.shape(duneMound, {
        name: 'dune', facing: 'upright', dur: duration, glow: 0,
        pos: (u): Vec3 => [0, duneSY(u) * 0.88 * sc, dz * k * heave(u) * leave(u)],
        size: [u => duneHX(u) * sc, u => duneSY(u) * sc],
        color: c1, color2: c2, color3: c3, p: duneP,
      });
    }
    fx.shape(duneMound, {
      name: 'dune', facing: 'upright', dur: duration, glow: 0,
      pos: (u): Vec3 => [0, duneSY(u) * 0.88, 0.04 * k * heave(u) * leave(u)], size: [duneHX, duneSY],
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: duneP,
    });

    const vent = { shape: 'box' as const, w: 0.36 * k * (a.span / 1.45), h: 0.14 * k, at: [notchX, crestY] as [number, number] };
    const arc = 0.55 + 0.5 * a.fan;

    // ---- Dust puffs billowing out around the base of the burst.
    fx.sprites({
      name: 'dust', sprite: 'puff', count: a.dust * fx.intensity, at: 0.03, emit: 0.16,
      from: vent, dir: up + tilt, spread: 1.8, speed: [(calm ? 0.25 : 0.4) * k, (calm ? 0.75 : 1.5) * k],
      drag: 2.1, gravity: 0.8 * k, life: [0.72, 1.12],
      size: [0.11 * k, 0.27 * k], aspect: [1.1, 1.6], rot: [0, TAU], spin: [-0.7, 0.7],
      sizeOver: keys([0, 0.35], [0.3, 1], [0.7, 0.95], [1, 0]),
      alphaOver: keys([0, 0.42], [0.14, 0.9], [0.62, 0.58], [1, 0]),
      color: ['primary', 'accent', 'secondary'], glow: 0.15,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.95 * k * p.u,
    });

    // ---- Sand sheets sliding back down both flanks of the dune after the burst.
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'sand', sprite: 'mote', count: a.sand * 0.24 * fx.intensity, at: 0.24, emit: 0.36,
        from: { shape: 'box', w: 0.34 * span, h: 0.1 * k, at: [notchX + side * 0.14 * span, height * 0.68] },
        dir: -up + side * 0.88, spread: 0.5, speed: [0.7 * k, 2.3 * k], drag: 2.4, gravity: 5.5 * k,
        life: [0.35, 0.6], size: [g * 0.68, g * 1.25], aspect: [1, 1.3], rot: [0, TAU],
        sizeOver: keys([0, 0.74], [0.1, 1], [0.84, 0.9], [1, 0]),
        color: ['core', 'core', 'accent', 'primary'], glow: 0.2,
        depthOffset: (p) => (p.r[3] - 0.5) * 0.72 * k * p.u + 0.12 * k,
      });
    }

    // ---- Coarse clods thrown out of the breach.
    fx.sprites({
      name: 'clods', sprite: 'shard', count: a.clods * fx.intensity, at: 0.045, emit: 0.11,
      from: vent, dir: up + tilt, spread: arc * 0.92, speed: [0.4 * a.burst * k, 0.95 * a.burst * k],
      drag: 1.6, gravity: 11 * k, life: [0.5, 0.85],
      size: [g * 1.55, g * 2.85], aspect: [0.85, 1.3], rot: [0, TAU], spin: [-7, 7],
      sizeOver: fall(0.7), color: ['core', 'primary', 'secondary'], glow: 0.12,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.15 * k * p.u,
    });

    // ---- Fine sand flung in a wide rising fan.
    fx.sprites({
      name: 'sand', sprite: 'mote', count: a.sand * 0.7 * fx.intensity, at: 0.025, emit: 0.075,
      from: vent, dir: up + tilt, spread: arc, speed: [0.45 * a.burst * k, 1.1 * a.burst * k],
      drag: 2.6, gravity: 9.5 * k, life: [0.5, 0.95],
      size: [g * 0.62, g * 1.25], aspect: [1, 1.35], rot: [0, TAU], spin: [-3, 3],
      sizeOver: fall(0.62), alphaOver: fall(0.72),
      color: ['core', 'accent', 'primary', 'secondary'], glow: 0.22,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.25 * k * p.u,
    });

    fx.sound('hit', { at: 0.03, pitch: 0.58, volume: 0.3 });
    fx.sound('sweep', { at: 0.28, pitch: 0.78, volume: 0.18 });
    fx.feel({ at: 0.04, shake: 0.14 });
  },
});
