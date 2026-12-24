import { clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Vec2 } from '../../core/types.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'impact.glowing-roots-recoil',
  title: 'Glowing roots recoil from impact',
  category: 'impact',
  use: 'Play on a patch of already-glowing roots when a hit lands among them: the roots flinch back, curl and settle, throwing sap beads and soil clods.',
  find: {
    en: ['glowing roots recoil', 'roots flinch from impact', 'hit on glowing roots', 'magic roots recoil', 'luminous roots pulled back by a hit'],
    zh: ['发光树根受击回缩', '树根被击中回退', '魔法根须受冲击', '发光根须颤缩'],
  },
  events: ['hit.heavy', 'hit.light', 'spell.cast'],
  timing: 'once',
  duration: 1.55,
  extent: 2.05,
  extentMax: 3,
  kind: 'jolt',
  objects: [],
  elemental: true,
  params: {
    count: { default: 8, min: 5, max: 10, about: 'Number of main glowing roots around the impact.' },
    reach: { default: 1.62, min: 1.15, max: 2.1, about: 'Length of the longest root from the impact.' },
    girth: { default: 0.27, min: 0.16, max: 0.38, about: 'Width of the main roots.' },
    bend: { default: 0.1, min: 0.055, max: 0.155, about: 'How far the roots curve away from a straight path, as a share of their length.' },
    recoil: { default: 0.46, min: 0.22, max: 0.7, about: 'How far the roots pull back and curl away from the hit, as a share of their length.' },
    curl: { default: 0.42, min: 0.15, max: 0.7, about: 'How sharply the roots whip sideways as they recoil, in radians.' },
    fork: { default: 0.36, min: 0.16, max: 0.5, about: 'Length of the side roots as a share of the main root.' },
    whip: { default: 0.2, min: 0.09, max: 0.34, about: 'Seconds for the roots to flinch back at the hit.' },
    settle: { default: 0.72, min: 0.35, max: 1.05, about: 'Seconds for the flinched roots to relax outward again.' },
    clods: { default: 12, min: 4, max: 20, about: 'Soil clods thrown up by the hit.' },
    beads: { default: 22, min: 8, max: 40, about: 'Glowing sap droplets flung from the roots.' },
  },
  variants: {
    mossy: {
      about: 'Damp green roots flinch gently and settle back slowly into the moss with fewer clods.',
      colors: ['#5eda85', '#167055', '#c9fc68', '#eaffc2'], speed: 0.86,
      params: { count: 10, reach: 1.35, girth: 0.3, fork: 0.48, recoil: 0.3, settle: 1.0, clods: 5, beads: 14 },
    },
    ember: {
      about: 'Hot amber roots snap back hard and fling many glowing beads and clods.',
      colors: ['#ff8a3d', '#8a2a14', '#ffd36b', '#fff3c4'], speed: 1.1,
      params: { recoil: 0.68, whip: 0.12, curl: 0.65, girth: 0.23, bend: 0.14, beads: 38, clods: 18 },
    },
    quake: {
      about: 'A heavy, larger root network wrenching back with a broad soil burst.',
      scale: 1.35,
      params: { reach: 2.0, girth: 0.35, count: 10, fork: 0.45, recoil: 0.56, settle: 0.9, clods: 20 },
    },
    fireflies: {
      about: 'Glowing specks linger among calm luminous roots while the shockwave and soil stay hidden.',
      colors: ['#8e7dff', '#40299e', '#ffe96b', '#ffffff'], speed: 0.8, glow: 1.35, density: 1.4,
      params: { count: 10, reach: 1.75, girth: 0.2, bend: 0.12, recoil: 0.22, curl: 0.16, fork: 0.48, whip: 0.34, settle: 1.05, clods: 4, beads: 40 },
      parts: {
        shock: { off: true },
        knuckles: { off: true },
        soil: { off: true },
        beads: { size: 3.0, glow: 1.8, brightness: 1.15, speed: 0.55, delay: 0.08 },
      },
    },
  },
  build(fx) {
    const { count, reach, girth, bend, recoil, curl, fork, whip, settle, clods, beads } = fx.p as Record<
      'count' | 'reach' | 'girth' | 'bend' | 'recoil' | 'curl' | 'fork' | 'whip' | 'settle' | 'clods' | 'beads', number>;
    const dur = 1.55;
    const k = Math.sqrt(fx.intensity);
    const red = fx.reduced;
    const n = Math.round(count);
    const whipS = red ? Math.max(whip, 0.55) : whip;
    const recoilS = recoil * (red ? 0.55 : 1);
    const curlS = curl * (red ? 0.5 : 1);
    const tremorS = red ? 0 : 1;
    const fadeStart = dur - 0.46;
    const endAt = dur - 0.07;

    const hit = (t: number) => ease.outCubic(clamp01(t / whipS));
    const relax = (t: number) => ease.inOut(clamp01((t - whipS * 1.05) / Math.max(0.05, settle * (red ? 1.2 : 1))));
    const recoilAt = (t: number) => hit(t) * (1 - 0.74 * relax(t));
    const outAt = (t: number) => ease.inOut(clamp01((t - fadeStart) / (endAt - fadeStart)));

    const shockR = (1.02 + 0.72 * recoil) * k;

    // Lay the impact pool and shock on the floor first, then all the ribbons together.
    fx.shape(glow, {
      name: 'shock', space: 'ground', dur: 0.5, size: 0.64 * shockR,
      color: 'primary', color2: 'accent', alpha: u => 0.58 * (1 - u) * (1 - u), glow: 0.9,
    });
    fx.shape(ring, {
      name: 'shock', space: 'ground', dur: 0.62, size: 1.1 * shockR,
      color: 'primary', color2: 'core', glow: 0.85,
      p: { radius: ramp(0.13, 0.82, ease.outCubic), width: u => 0.15 * (1 - u) * (1 - 0.4 * u) },
    });
    fx.shape(burst, {
      name: 'shock', dur: 0.3, size: 0.42 * shockR, color: 'core', color2: 'accent',
      alpha: fall(0.14, ease.out), glow: 1,
      p: { radius: ramp(0.24, 1, ease.out), spikes: 9, sharp: 1.7, inner: 0.12, jitter: 0.6 },
    });
    fx.light({ name: 'shock', color: 'core', intensity: fall(0.95, ease.out), radius: 2.4 * k });

    const roots: { theta: number; side: number; len: number; w: number; r0: number; bendAmp: number; bendFreq: number; phase: number; roll: number; path: (s: number, t: number) => Vec2 }[] = [];
    for (let i = 0; i < n; i++) {
      const theta = (i + fx.rand.range(0.15, 0.85)) / n * Math.PI * 2;
      const side = i % 2 ? -1 : 1;
      const len = reach * k * fx.rand.range(0.78, 1);
      const w = girth * k * fx.rand.range(0.85, 1.15);
      const r0 = 0.13 * k * fx.rand.range(0.85, 1.15);
      const bendAmp = len * bend * fx.rand.range(0.85, 1.15);
      const bendFreq = fx.rand.range(4.5, 7.5);
      const phase = fx.rand.range(0, 6.28);
      const roll = curlS * fx.rand.range(0.8, 1.15);
      const px = -Math.sin(theta), py = Math.cos(theta);
      const path = (s: number, t: number): Vec2 => {
        const q = recoilAt(t);
        const out = outAt(t);
        const rIn = r0 + len * 0.42 * recoilS * q;
        const rOut = len * (1 - 0.05 * recoilS * q) - len * 0.9 * out;
        const r = rIn + (rOut - rIn) * s;
        const a = theta + side * roll * q * (s ** 0.85);
        const lat = bendAmp * (1 + 0.9 * q) * Math.sin(Math.PI * s) * Math.sin(bendFreq * s + phase)
          + side * len * 0.12 * q * Math.sin(Math.PI * s)
          + side * len * 0.032 * tremorS * hit(t) * Math.sin(Math.PI * s) * Math.sin(t * 27 + phase * 1.7) * Math.exp(-4.2 * t);
        return [r * Math.cos(a) + lat * px, r * Math.sin(a) + lat * py];
      };
      roots.push({ theta, side, len, w, r0, bendAmp, bendFreq, phase, roll, path });

      const widthAt = (t: number) => w * (1 + 0.26 * recoilAt(t)) * (1 - outAt(t));
      const alphaAt = (t: number) => clamp01((1 - outAt(t)) * 3);
      const rootTaper = (s: number) => (1 - 0.74 * s) * clamp01(8 * (1 - s)) * (1 + 0.07 * Math.sin(11 * s + phase));
      const sapTaper = (s: number) => (1 - 0.8 * s) * clamp01(9 * (1 - s));
      const rootSpec = { space: 'ground' as const, dur, segments: 11, head: 1, tail: 0, alpha: (u: number) => alphaAt(u * dur) };
      fx.ribbon({ ...rootSpec, name: 'roots', path: (s, u) => path(s, u * dur), width: u => widthAt(u * dur),
        taper: rootTaper, color: ['primary', 'secondary', 'secondary'], glow: 0.32 });
      fx.ribbon({ ...rootSpec, name: 'sap', path: (s, u) => path(s, u * dur), segments: 10, tail: 0.02,
        width: u => widthAt(u * dur) * 0.52 * (1 + 0.45 * recoilAt(u * dur)),
        taper: sapTaper, color: ['core', 'accent', 'primary'], glow: 0.82 });
    }

    // Side roots fork from the mains and follow them as they flinch.
    for (let i = 0; i < n; i++) {
      const r = roots[i]!;
      for (let j = 0; j < 2; j++) {
        const joint = (j ? 0.68 : 0.38) + fx.rand.range(-0.04, 0.04);
        const turn = (j ? -r.side : r.side) * fx.rand.range(0.58, 0.98);
        const lenS = r.len * fork * (j ? 0.72 : 1);
        const phaseS = fx.rand.range(0, 6.28);
        const bendS = lenS * 0.24 * fx.rand.range(0.7, 1.2);
        const pathS = (s: number, t: number): Vec2 => {
          const [bx, by] = r.path(joint, t);
          const q = recoilAt(t), out = outAt(t);
          const a0 = r.theta + r.side * r.roll * q * (joint ** 0.85) + turn;
          const reachS = lenS * s * (1 - 0.26 * q) * (1 - 0.92 * out);
          const a = a0 + turn * 0.42 * q * (s ** 0.9) + bendS / Math.max(0.05, lenS) * (1 + 1.2 * q) * Math.sin(Math.PI * s) * Math.sin(5.2 * s + phaseS);
          return [bx + reachS * Math.cos(a), by + reachS * Math.sin(a)];
        };
        const wS = r.w * (j ? 0.42 : 0.54);
        fx.ribbon({
          space: 'ground', dur, name: 'shoots', segments: 6, head: 1, tail: 0,
          alpha: (u: number) => clamp01((1 - outAt(u * dur)) * 3),
          path: (s, u) => pathS(s, u * dur),
          width: (u: number) => wS * (1 + 0.2 * recoilAt(u * dur)) * (1 - outAt(u * dur)),
          taper: (s: number) => (1 - 0.78 * s) * clamp01(8 * (1 - s)),
          color: ['secondary', 'primary', 'accent'], glow: 0.55,
        });
      }
    }

    // Root buttresses jerk up out of the ground around the hit and lean back.
    fx.mesh({
      name: 'knuckles', geometry: 'spikes', count: Math.max(3, Math.round(n * 0.7)) * fx.intensity,
      size: u => (0.34 + 0.32 * recoil) * k * keys([0, 0.06], [0.15, 1], [0.42, 0.6], [0.7, 0.16], [0.88, 0])(u),
      radius: u => 0.27 * k * (1 + 0.7 * recoilAt(u * dur)),
      pos: [0, 0, 0], rot: u => 0.4 * u, tilt: u => 0.18 + 0.35 * ease.out(clamp01(u * 2)), variation: 0.4,
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.62, emissive: 0.55,
      fallback: {
        shape: ring,
        spec: {
          space: 'ground', dur: 0.86, size: (0.42 + 0.28 * recoil) * k,
          color: 'primary', color2: 'accent', alpha: fall(0.2, ease.out),
          p: { radius: ramp(0.3, 0.95, ease.out), width: ramp(0.2, 0.01, ease.out) },
        },
      },
    });

    // Soil clods torn from the impact in three dimensions.
    fx.mesh({
      name: 'soil', geometry: 'chunks', count: clods * fx.intensity,
      dur: 0.98, size: u => 0.085 * k * (1 - clamp01((u - 0.58) / 0.36)),
      radius: 0.17 * k, speed: 2.6, lift: 3.4, gravity: 8.5, drag: 0.9, spin: 9, variation: 0.5,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.35,
      fallback: {
        shape: burst,
        spec: {
          dur: 0.98, size: u => (0.5 + 0.3 * recoil) * k * (0.6 + 0.4 * u),
          color: 'secondary', color2: 'primary', alpha: u => (1 - u) * (1 - u),
          p: { radius: ramp(0.25, 0.95, ease.out), spikes: 8, sharp: 1.5, inner: 0.15, jitter: 0.6 },
        },
      },
    });

    // Glowing sap droplets flung out in a spatial spray.
    fx.field({
      name: 'beads', sprite: 'mote', count: Math.round(beads * fx.intensity), life: [0.32, 0.72], emit: 0.06,
      from3d: { shape: 'sphere', r: 0.24 * k }, speed: [1.5, 3.2], gravity: 4.2, drag: 1.4,
      size: [0.035, 0.075], sizeOver: u => 1 - 0.55 * u, alphaOver: u => (1 - u) * (1 - u),
      color: ['core', 'accent', 'primary'], glow: 0.9, dur: 0.84,
    });

    fx.feel({ shake: 0.16 });
    fx.sound('heavy', { volume: 0.55 });
    fx.sound('sparkle', { at: 0.06, pitch: 0.92, volume: 0.28 });
  },
});
