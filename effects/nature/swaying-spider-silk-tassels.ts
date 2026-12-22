import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';

type Knob = 'count' | 'span' | 'length' | 'sway' | 'curl' | 'bunch' | 'thickness' | 'frays' | 'lint';

const DURATION = 4;
const TOP = 1.15;

/** Role gradients along a hanging strand, root to tip. */
function bodyTone(j: number): readonly Role[] {
  if (j % 3 === 0) return ['secondary', 'primary', 'accent'];
  if (j % 3 === 1) return ['primary', 'accent', 'core'];
  return ['secondary', 'accent', 'primary'];
}

/** Shared builder. `calm` is reduced motion: a gentle sway, the same cluster, thread, knots and drifting lint. */
function silk(calm: boolean) {
  return function build(fx: Fx) {
    const { count, span, length, sway, curl, bunch, thickness, frays, lint } = fx.p as Record<Knob, number>;
    const weight = Math.sqrt(fx.intensity);
    const motion = calm ? 0.22 : 1;
    const soft = fx.look.edge > 0.2;

    const phase = TAU * fx.rand.next();
    const n = Math.max(2, Math.min(12, Math.round(count * Math.min(1.2, 0.78 + 0.22 * weight))));
    const bunchN = Math.max(2, Math.round(bunch));
    const frayN = Math.max(0, Math.round(frays));
    const thick = thickness * (0.86 + 0.14 * weight);
    const depth = span * 0.62;

    const close = {
      size: keys([0, 1], [0.24, 0.86], [0.6, 0]),
      alpha: keys([0, 1], [0.34, 0.86], [0.62, 0]),
    };

    // 1. The broken silk thread across the top. It wanders in depth and every tassel hangs from a point on it.
    const threadPoint = (s: number, u: number): Vec3 => {
      const a = TAU * u + phase;
      const wave = motion * sway;
      const x = (s - 0.5) * span * 1.14 + 0.07 * wave * Math.sin(a - 2.3 * s);
      const y = TOP - 0.13 * Math.sin(Math.PI * s) + 0.035 * wave * Math.sin(a - 3.1 * s + 0.8);
      const z = depth * 0.46 * Math.sin(s * Math.PI * 2.0 + 0.6) + 0.16 * wave * Math.cos(a - 1.9 * s);
      return [x, y, z];
    };

    fx.ribbon({
      name: 'thread', segments: 12, width: 0.056 * (0.85 + 0.15 * weight),
      taper: s => 0.55 + 0.45 * Math.sin(Math.PI * s),
      path: (s, u) => threadPoint(s, u),
      color: ['secondary', 'primary', 'accent'], glow: soft ? 0.22 : 0.06, close,
    });

    // Tassel anchors spread along the thread, alternating back and front so the cluster has real depth.
    interface Tuft {
      sPos: number;
      zNudge: number;
      ph: number;
      reach: number;
      bend: number;
      fanAng: number;
      leanX: number;
      leanZ: number;
    }
    const tufts: Tuft[] = [];
    for (let i = 0; i < n; i += 1) {
      const sPos = Math.min(0.97, Math.max(0.03, (i + 0.5) / n + fx.rand.range(-0.035, 0.035)));
      const zNudge = (i % 2 === 0 ? -1 : 1) * depth * (0.12 + 0.13 * fx.rand.next()) + fx.rand.range(-0.08, 0.08);
      tufts.push({
        sPos,
        zNudge,
        ph: phase + fx.rand.range(-0.5, 0.5),
        reach: length * (0.78 + 0.26 * fx.rand.next()),
        bend: fx.rand.angle(),
        fanAng: fx.rand.angle(),
        leanX: fx.rand.range(-0.12, 0.12),
        leanZ: fx.rand.range(-0.2, 0.2),
      });
    }

    const breeze = motion * sway;

    for (const t of tufts) {
      // 2. Body strands gathered at the knot and fanning downward.
      for (let j = 0; j < bunchN; j += 1) {
        const rf = fx.rand.next();
        const r2 = fx.rand.next();
        const r3 = fx.rand.next();
        const fanR = (0.07 + 0.19 * rf) * (0.82 + 0.18 * weight);
        const fanAng = t.fanAng + (j / bunchN) * TAU + fx.rand.range(-0.5, 0.5);
        const fanX = Math.cos(fanAng) * fanR;
        const fanZ = Math.sin(fanAng) * fanR * 0.85;
        const myReach = t.reach * (0.68 + 0.36 * r2);
        const bend = t.bend + fx.rand.range(-1.4, 1.4);
        const ph = t.ph + fx.rand.range(-0.28, 0.28) - fanR * 0.6;
        const strandW = 0.72 + 0.5 * r3;
        const path = (s: number, u: number): Vec3 => {
          const [ax, ay, az] = threadPoint(t.sPos, u);
          const a = TAU * u + ph - 2.15 * s;
          const sweepX = breeze * s * (Math.sin(a) + 0.24 * Math.sin(2 * a - 1.2 * s));
          const sweepZ = breeze * 0.82 * s * (Math.cos(a * 0.94 + 0.4) + 0.22 * Math.sin(2 * a - 0.8 * s));
          const waveX = curl * s * (Math.sin(bend + 5.6 * s - 1.1 * TAU * u) - 0.3 * Math.sin(bend - 1.1 * TAU * u));
          const waveZ = curl * 0.8 * s * Math.cos(bend * 1.3 + 4.6 * s - 1.0 * TAU * u);
          const bob = 0.02 * myReach * s * Math.sin(2 * a);
          return [
            ax + fanX * 0.14 + (fanX + t.leanX) * s + sweepX + waveX,
            ay - 0.02 - myReach * s * (0.96 + 0.04 * Math.cos(a)) + bob,
            az + t.zNudge + fanZ * 0.14 + (fanZ + t.leanZ) * s + sweepZ + waveZ,
          ];
        };
        fx.ribbon({
          name: 'tufts', segments: 6, width: thick * strandW * 1.25,
          taper: s => (1.05 - 0.55 * s) * (1 - 0.15 * s * s),
          path, color: bodyTone(j), glow: soft ? 0.14 : 0.05, close,
        });
      }

      // 3. Loose curling filaments straying off the tassel, fluttering in the same breeze.
      for (let j = 0; j < frayN; j += 1) {
        const r1 = fx.rand.next();
        const r2 = fx.rand.next();
        const r3 = fx.rand.next();
        const fanR = (0.26 + 0.38 * r1) * (0.8 + 0.2 * weight);
        const fanAng = fx.rand.angle();
        const fanX = Math.cos(fanAng) * fanR;
        const fanZ = Math.sin(fanAng) * fanR * 0.9;
        const myReach = t.reach * (0.42 + 0.4 * r2);
        const bend = fx.rand.angle();
        const ph = t.ph + fx.rand.range(-1.0, 1.0);
        const path = (s: number, u: number): Vec3 => {
          const [ax, ay, az] = threadPoint(t.sPos, u);
          const a = TAU * u + ph - 2.9 * s;
          const sweepX = breeze * 1.15 * s * (Math.sin(a) + 0.32 * Math.sin(2 * a + 0.6));
          const sweepZ = breeze * 0.95 * s * (Math.cos(a * 0.9 + 0.7) + 0.28 * Math.sin(2 * a));
          const curlX = curl * 1.9 * s * Math.sin(bend + 8.5 * s - 1.35 * TAU * u);
          const curlZ = curl * 1.5 * s * Math.cos(bend * 1.2 + 7.2 * s - 1.2 * TAU * u);
          const lift = 0.28 * myReach * s * s * Math.sin(bend + 5.0 * s - TAU * u);
          return [
            ax + fanX * 0.1 + (fanX + t.leanX * 0.6) * s + sweepX + curlX,
            ay - 0.02 - myReach * s * (0.9 - 0.12 * Math.sin(bend + 4 * s - TAU * u)) + lift,
            az + t.zNudge + fanZ * 0.1 + (fanZ + t.leanZ * 0.6) * s + sweepZ + curlZ,
          ];
        };
        fx.ribbon({
          name: 'frays', segments: 6, width: thick * (0.48 + 0.3 * r3),
          taper: s => Math.max(0.04, ((1 - s) ** 0.55) * (0.3 + 0.7 * Math.min(1, s * 4))),
          path, color: j % 2 === 0 ? ['primary', 'accent', 'core'] : ['secondary', 'accent', 'core'],
          glow: soft ? 0.34 : 0.08, close,
        });
      }

      // 4. A bright gathered knot of silk where the tassel ties onto the thread.
      const knotR = (0.042 + 0.022 * fx.rand.next()) * (0.85 + 0.15 * weight);
      const kPhase = fx.rand.angle();
      const knotPath = (s: number, u: number): Vec3 => {
        const [ax, ay, az] = threadPoint(t.sPos, u);
        const ang = TAU * s + kPhase;
        return [
          ax + Math.cos(ang) * knotR * 1.25,
          ay - 0.03 + Math.sin(ang * 2) * knotR * 0.35,
          az + t.zNudge + Math.sin(ang) * knotR,
        ];
      };
      fx.ribbon({
        name: 'knots', segments: 4, width: thick * 1.02,
        taper: s => 0.55 + 0.45 * Math.abs(Math.sin(Math.PI * s)),
        path: knotPath, color: ['accent', 'core', 'accent'], glow: soft ? 0.38 : 0.1, close,
      });
    }

    // 5. Loose lint of web silk drifting through the cluster on the breeze.
    const lintRate = Math.max(0, lint) * fx.intensity;
    if (lintRate > 0) {
      fx.field({
        name: 'lint', sprite: 'mote', rate: lintRate, life: 2,
        from3d: { shape: 'box', w: span * 0.86, h: length * 0.78, d: depth * 0.9, at: [0, TOP - length * 0.46, 0] },
        dir: 0, spread: 1.5, speed: [0.02, 0.18], gravity: 0.22, drag: 0.35, dragZ: 0.35,
        flow: { strength: 0.2, scale: 0.85, scroll: 0.85, z: 0.16 },
        size: [0.03 * weight, 0.06 * weight], sizeOver: u => 0.8 + 0.2 * Math.sin(Math.PI * u),
        aspect: [1.3, 2.2], rot: [0, TAU], spin: [-1.2, 1.2],
        color: ['core', 'primary', 'accent'], alphaOver: fade(0.16, 0.36),
        glow: soft ? 0.34 : 0.08,
      });
    }

    fx.sound('wind', { loop: true, volume: 0.12, pitch: 0.92 });
  };
}

export default defineEffect({
  id: 'nature.swaying-spider-silk-tassels',
  title: 'Swaying spider silk tassels',
  category: 'nature',
  use: 'Place under a rafter, along a bush edge or in a cave mouth to hang loose tufts of spider silk that sway together in a slow breeze.',
  find: {
    en: ['swaying spider silk tassels', 'loose silk tufts in the breeze', 'hanging cobweb tassels', 'drifting web fluff', 'silk tufts swaying'],
    zh: ['摇曳的蛛丝穗', '风中晃动的蛛丝团', '悬挂的蛛丝流苏', '飘动的蛛丝'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: DURATION, release: 0.65,
  extent: 2.85, extentMax: 4.25, center: [0, -0.12],
  kind: 'strips', objects: [],
  params: {
    count: { default: 6, min: 2, max: 8, about: 'Number of silk tassels hanging in the cluster; rounded to a whole number.' },
    span: { default: 3.1, min: 2.0, max: 4.3, about: 'Width of the overhead silk thread across the outermost tassels, in units.' },
    length: { default: 2.3, min: 1.4, max: 3.2, about: 'Drop of the longest strands from the thread to their tips.' },
    sway: { default: 0.42, min: 0.15, max: 0.75, about: 'Sideways sweep of the tassel tips in the breeze.' },
    curl: { default: 0.16, min: 0.05, max: 0.3, about: 'Depth of the wave and curl along each silk strand.' },
    bunch: { default: 7, min: 3, max: 10, about: 'Number of silk strands gathered in each tassel.' },
    thickness: { default: 0.062, min: 0.04, max: 0.095, about: 'Width of a silk strand at its root before it tapers.' },
    frays: { default: 2, min: 0, max: 5, about: 'Loose curling filaments straying off each tassel; 0 for none.' },
    lint: { default: 24, min: 0, max: 48, about: 'Loose flecks of silk drifting on the breeze; 0 for none.' },
  },
  variants: {
    gossamer: {
      about: 'A wide veil of long pale tassels swaying together in a strong breeze.',
      colors: ['#efeaff', '#9a8fd6', '#ffffff'],
      params: { count: 8, span: 4.0, length: 2.9, sway: 0.66, curl: 0.24, bunch: 10, frays: 5, lint: 42 },
    },
    damp: {
      about: 'A few short rain-wet cobweb tufts that barely stir in still air.',
      colors: ['#9fd6e8', '#3d6f8f', '#e6fbff'],
      speed: 0.62,
      params: { count: 4, span: 2.4, length: 1.65, sway: 0.24, curl: 0.1, bunch: 6, frays: 1, lint: 8 },
      parts: { lint: { off: true } },
    },
    storm: {
      about: 'A dense storm-torn cluster of long whipping tassels shedding thick lint.',
      colors: ['#c7c3d9', '#5d5a7a', '#f4f2ff'],
      speed: 1.4,
      params: { count: 8, span: 3.6, length: 2.75, sway: 0.72, curl: 0.28, bunch: 10, frays: 5, lint: 46 },
    },
    ash: {
      about: 'Charred grey silk strands hanging in warm ash-filled air with large floating flecks.',
      colors: ['#ffb066', '#7a3a1c', '#fff0c9'],
      params: { count: 5, span: 2.6, length: 2.0, sway: 0.34, curl: 0.2, bunch: 8, frays: 4, lint: 38 },
      parts: { frays: { off: true } },
    },
  },
  build: silk(false),
  reduced: silk(true),
});
