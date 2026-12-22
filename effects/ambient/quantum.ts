import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Role, Vec3 } from '../../core/index.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';

/** Seconds the dot takes to cross the dark field and meet the target. */
const APPROACH = 0.16;
/** Length of the whole play, in seconds. */
const LENGTH = 1.3;
/** The widest the incoming track can be drawn from, in units. */
const FAR = 4.4;

/**
 * A track that leaves the point of contact heading `angle` and turns through `turn` radians over its `len` units, as a
 * charged particle bends in a field. Depth turns the same way out of the collision plane: `z0` is its starting tilt
 * toward the viewer, `zTurn` how far it bends in depth and `zLen` its run through depth. Returns the point a share
 * `s` of the way along it.
 */
function bend(angle: number, turn: number, len: number, z0: number, zTurn: number, zLen: number): (s: number) => Vec3 {
  return (s) => {
    let x: number, y: number;
    if (Math.abs(turn) < 1e-3) {
      x = Math.cos(angle) * len * s; y = Math.sin(angle) * len * s;
    } else {
      const h = angle + turn * s;
      x = (len * (Math.sin(h) - Math.sin(angle))) / turn;
      y = (-len * (Math.cos(h) - Math.cos(angle))) / turn;
    }
    const z = Math.abs(zTurn) < 1e-3
      ? Math.cos(z0) * zLen * s
      : (zLen * (Math.sin(z0 + zTurn * s) - Math.sin(z0))) / zTurn;
    return [x, y, z];
  };
}

export default defineEffect({
  id: 'ambient.quantum',
  title: 'Glancing pion strike',
  category: 'ambient',
  kind: 'trail',
  objects: [],
  use: 'A particle meets a fixed target and scatters, as in a bubble-chamber photograph: science scenes, particle-physics puzzles, a collision in a lab or a cosmic ray hitting armour. Place it on the target; the particle arrives from the left.',
  find: {
    en: ['particle collision', 'pion strike', 'particle tracks', 'bubble chamber', 'scattering', 'subatomic', 'cosmic ray', 'particle impact', 'collision debris'],
    zh: ['粒子碰撞', '粒子轨迹', '气泡室', '散射', '亚原子', '宇宙射线'],
  },
  events: ['bullet.impact', 'hit.light'],
  timing: 'once',
  duration: LENGTH,
  extent: 3.4,
  // At the longest approach the incoming track starts 4.4 units out; the longest tracks reach 4 units.
  extentMax: 4.8,
  elemental: true,
  source: 'quantum/glancing-pion-strike',
  params: {
    impactAngle: { default: 0.9, min: 0.15, max: 2.4, about: 'How sharply the dot\'s path bends on contact, in radians: 0.15 a gentle graze, 2.4 almost a turn back.' },
    approach: { default: 3, min: 1.4, max: FAR, about: 'How far from the target the dot starts, in units: the length of the incoming track.' },
    trackLength: { default: 2.4, min: 1.2, max: 4, about: 'How far the bent path and the spray tracks run before they fade, in units.' },
    spray: { default: 7, min: 2, max: 14, about: 'How many thin tracks are thrown out of the contact point.' },
    fan: { default: 2.2, min: 0.8, max: 3.6, about: 'Width of the fan the spray tracks leave in, in radians, centred on the bent path.' },
    curl: { default: 1, min: 0, max: 2.4, about: 'How far the tracks curve in the field, in radians over their length: 0 draws them straight, 2.4 bends them into hooks.' },
    thickness: { default: 1, min: 0.5, max: 2, about: 'Width of every track as a share of the usual: 0.5 hairlines, 2 bold lines.' },
    targetSize: { default: 0.34, min: 0.15, max: 0.8, about: 'Radius of the fixed target the dot strikes, in units.' },
    bits: { default: 10, min: 0, max: 30, about: 'How many tiny fragments are knocked loose at the contact; 0 for none.' },
  },
  variants: {
    graze: {
      about: 'A gentle graze: a shallow bend and a narrow, long spray of straighter tracks.',
      params: { impactAngle: 0.3, fan: 1, curl: 0.4, trackLength: 3.4, spray: 5 },
    },
    shower: {
      about: 'A violent shower: a dense, wide spray of tightly hooked tracks and a cloud of fragments.',
      params: { spray: 14, fan: 3.4, curl: 1.8, bits: 28, thickness: 0.7 }, shake: 1.5,
    },
    cold: {
      about: 'A cold-chamber photograph: pale blue tracks on a thin, bold target, with no fragments.',
      colors: ['#7fd4ff', '#2d6bff', '#e6f7ff', '#b9a8ff'], params: { thickness: 1.5, bits: 0 }, parts: { bits: { off: true } },
    },
    ember: {
      about: 'A hot, close strike: an orange spray from a large target, with a short approach.',
      colors: ['#ff9f3a', '#e04a1f', '#fff0b0', '#ffd23f'], params: { approach: 1.8, targetSize: 0.6, spray: 10, trackLength: 2 },
    },
    spaceImpact: {
      about: 'A space impact without a target ring, bursting into bright starlight fragments and straight debris streaks.',
      colors: ['#fff2a6', '#7b61ff', '#7ce8ff', '#ffffff'],
      intensity: 1.4,
      density: 1.4,
      glow: 1.25,
      shake: 1.4,
      params: { impactAngle: 0.5, approach: 1.6, trackLength: 4, spray: 10, fan: 3.6, curl: 0, thickness: 0.55, targetSize: 0.8, bits: 30 },
      parts: {
        target: { off: true },
        bits: { size: 1.45, speed: 0.68 },
        flash: { size: 0.85 },
        tracks: { brightness: 0.75 },
      },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const { approach, trackLength: L, curl } = fx.p;
    const spray = Math.max(1, Math.round(fx.p.spray));
    const wid = 0.11 * fx.p.thickness;
    // The dot bends upward by `impactAngle`; the target stands at the origin.
    const a = fx.p.impactAngle;
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    // Flat styles draw tracks no thinner than their chunk, so they get a little less width to keep the fan crisp.
    const wk = flat ? 0.9 : 1;

    // Moments, as a share of the layer that holds them. The contact is the moment the dot meets the target.
    const T0 = APPROACH;

    // The target: a small ring that stands at the collision plane before the strike, takes the hit with a pulse
    // and goes out. Only its centre is fixed in depth; the ring lies upright in the plane of the strike.
    const R = fx.p.targetSize;
    const centre: Vec3 = [0, 0, 0];
    fx.shape(ring, {
      name: 'target', dur: 0.8, pos: centre, facing: 'upright', size: R * 1.4, color: 'secondary', color2: 'accent',
      alpha: keys([0, 0], [0.08, 1], [0.7, 1], [1, 0]), glow: 0.7,
      p: { radius: keys([0, 0.2], [0.1, 0.7], [0.3, 0.7], [0.32, 0.84], [0.7, 0.76], [1, 0.3]), width: ramp(0.2, 0.1) },
    });
    fx.shape(disc, {
      name: 'target', dur: 0.8, pos: centre, facing: 'upright', size: keys([0, 0], [0.08, R * 0.9], [0.7, R * 0.8], [1, 0]),
      color: 'accent', color2: 'core', alpha: 1, glow: 0.6, p: { radius: 0.5, bloom: 0.5 },
    });

    // The incoming track: drawn by the dot as it runs in from the left and behind the collision plane, then erased
    // from its far end.
    const inZ = Math.min(1.2, 0.3 * approach);
    const inPath = (s: number): Vec3 => [-approach * (1 - s), 0, -inZ * (1 - s)];
    const u0 = T0 / 0.85;
    fx.ribbon({
      name: 'tracks', dur: 0.85, path: (s) => inPath(s), head: keys([0, 0], [u0, 1]), tail: keys([0, 0], [0.4, 0], [0.92, 1]),
      width: keys([0, wid * wk], [0.85, wid * wk], [1, 0]), taper: () => 1, color: ['secondary', 'primary', 'core'], alpha: 1, glow: 0.9, segments: 16,
    });

    // The bright dot: a hot point with a soft halo, riding the incoming track and then the bent path, so a game's
    // wind cannot push it off its line (it is a shape, not a particle).
    // The bent path sweeps toward the viewer, so the main strike track stands out of the collision plane.
    const bent = bend(a, curl * 0.5, L, 0.4, 0.4 * curl, L * 0.55);
    const dotSize = 0.15 + 0.04 * fx.p.thickness;
    fx.shape(glow, {
      name: 'dot', dur: T0, pos: (u) => inPath(u), size: dotSize * 3, color: 'primary', color2: 'core', alpha: 0.85, glow: 1, p: { power: 2.2 },
    });
    fx.shape(disc, {
      name: 'dot', dur: T0, pos: (u) => inPath(u), size: dotSize * 1.6, color: 'core', color2: 'core', alpha: 1, glow: 1, p: { radius: 0.5, bloom: 0.5 },
    });
    const outDur = 0.42;
    const outU = (u: number): number => ease.outCubic(u);
    fx.shape(glow, {
      name: 'dot', at: T0, dur: outDur, pos: (u) => bent(outU(u)), size: keys([0, dotSize * 3], [1, 0.1]), color: 'primary', color2: 'core',
      alpha: 0.85, glow: 1, p: { power: 2.2 },
    });
    fx.shape(disc, {
      name: 'dot', at: T0, dur: outDur, pos: (u) => bent(outU(u)), size: keys([0, dotSize * 1.6], [0.85, dotSize * 1.1], [1, 0]), color: 'core', color2: 'core', alpha: 1,
      glow: 1, p: { radius: 0.5, bloom: 0.5 },
    });

    // The bent path itself: the dot's own track after the strike, the longest and brightest line of the fan.
    const outTail = keys([0, 0], [0.5, 0], [0.95, 1]);
    fx.ribbon({
      name: 'tracks', at: T0, dur: 0.95, path: (s) => bent(s), head: keys([0, 0], [0.34, 1]), tail: outTail,
      width: keys([0, wid * 1.5 * wk], [0.85, wid * 1.5 * wk], [1, 0]), taper: () => 1, color: ['secondary', 'primary', 'core'], alpha: 1, glow: 1, segments: 28,
    });

    // The spray: thin tracks thrown out of the contact in a fan around the bent path. Each has its own length, turn and
    // start, with the outer ones shorter and the colours handed round so every colour reaches a share of them.
    const roles: readonly (readonly Role[])[] = [['secondary', 'primary', 'primary'], ['accent', 'primary', 'core'], ['secondary', 'accent', 'primary']];
    for (let i = 0; i < spray; i += 1) {
      const t = (i + 0.5) / spray - 0.5;
      const ang = a + fx.p.fan * t + fx.rand.range(-0.12, 0.12) * (fx.p.fan / 2.2);
      const len = L * (1 - 0.55 * Math.abs(t) * 2 * fx.rand.range(0.4, 1)) * fx.rand.range(0.75, 1);
      const turn = fx.rand.sign() * curl * fx.rand.range(0.5, 1.3);
      // Each track also bends through depth, scattered both in front of and behind the collision plane.
      const zAng = 0.35 + 2 * Math.sin(i * 2.399 + 0.4);
      const path = bend(ang, turn, len, zAng, -turn * 0.5, len * 0.62);
      const start = T0 + fx.rand.range(0, 0.025);
      const fly = fx.rand.range(0.16, 0.3);
      const w = wid * fx.rand.range(0.7, 1) * wk;
      fx.ribbon({
        name: 'tracks', at: start, dur: 0.85, path: (s) => path(s), head: keys([0, 0], [fly / 0.85, 1]), tail: keys([0, 0], [0.35 + 0.1 * (i % 3), 0], [0.92, 1]),
        width: keys([0, w], [0.8, w], [1, 0]), taper: () => 1, color: roles[i % 3] ?? 'primary', alpha: 1, glow: 0.9, segments: 20,
      });
    }

    // Contact: a quick starburst and flash at the target as the dot strikes it.
    fx.shape(burst, {
      name: 'flash', at: T0, dur: 0.14, pos: centre, facing: 'upright', size: ramp(R * 1.2, R * (flat ? 2.2 : 3.2), ease.outExpo),
      rot: fx.rand.angle(), color: 'primary', color2: 'core', alpha: fall(0.4), glow: 0.9,
      p: { spikes: 8, sharp: 2, inner: ramp(0.35, 0.12), jitter: 0.5 },
    });
    if (soft) fx.shape(glow, {
      name: 'flash', at: T0, dur: 0.1, size: ramp(R * 2, R * 4, ease.outExpo), color: 'core', color2: 'primary', alpha: fall(0.3), glow: 1, p: { power: 2 },
    });

    // Fragments knocked loose, flying on the bent path's side and fading to nothing. These may be blown about.
    if (fx.p.bits >= 1) {
      fx.sprites({
        name: 'bits', sprite: 'spark', at: T0, count: fx.p.bits * n, emit: 0.04, life: [0.25, 0.6], from: { shape: 'disc', r: R * 0.4 },
        dir: a, spread: Math.min(6.28, fx.p.fan + 1.2), speed: [1.2 * (L / 2.4), 4 * (L / 2.4)], drag: 4.5,
        size: [0.05, 0.09], aspect: [1.5, 3], sizeOver: fall(0.2), color: ['core', 'accent', 'primary', 'secondary'], glow: 1,
        // Fragments scatter through depth as well, each drifting out of the collision plane a little as it flies.
        depthOffset: (p) => (p.r[3] - 0.5) * 1.8 * (0.4 + 0.6 * p.u),
      });
    }

    fx.light({ name: 'flash', at: T0, dur: 0.3, color: 'primary', radius: 3 + 0.5 * L, intensity: keys([0, 1.8], [0.2, 0.8], [1, 0]) });
    fx.feel({ at: T0, shake: 0.08 });
    fx.sound('zap', { at: T0 - 0.04 });
    fx.sound('hit', { at: T0, volume: 0.6 });
  },
});
