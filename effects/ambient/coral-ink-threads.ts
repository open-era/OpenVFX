import { clamp01, defineEffect, ease, fall, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Curve, Fx, Vec3 } from '../../core/index.ts';
import { coralHeads, inkPools } from '../../shapes/ambient-coral-ink-threads.ts';

type Params =
  | 'coralCount'
  | 'coralSize'
  | 'ringRadius'
  | 'threads'
  | 'threadWidth'
  | 'bow'
  | 'curl'
  | 'linger'
  | 'drops'
  | 'motes';

// Three seconds is a whole number of drawings in both stepped themes (45 in toon, 36 in pixel), so held layers loop
// without a stutter; particle lives (0.5 s and 0.75 s) divide it exactly.
const PERIOD = 3;
// The coral heads grow in over this many seconds; the held layers take over at the same moment.
const OPEN = 0.9;
const RELEASE = 0.5;
// Framed on the default reach; the shape quads cover the largest reach the parameters allow.
const EXTENT = 2.5;
const EXTENT_MAX = 3.2;
const MAX_CORAL = 6;

/** Coral head and ink pool anchors arranged on a tilted 3D reef ring, seeded in turn, spacing and depth. */
function reefLayout(fx: Fx<Params>): { spots: Vec3[]; angles: number[] } {
  const { coralCount, ringRadius } = fx.p as Record<Params, number>;
  const n = Math.max(3, Math.min(MAX_CORAL, Math.round(coralCount)));
  const turn = fx.rand.range(0, TAU);
  const spots: Vec3[] = [];
  const angles: number[] = [];
  for (let i = 0; i < MAX_CORAL; i += 1) {
    if (i < n) {
      const a = turn + (i / n) * TAU + fx.rand.range(-0.2, 0.2);
      const r = ringRadius * (0.84 + 0.22 * fx.rand.next());
      spots.push([Math.cos(a) * r, Math.sin(a) * r * 0.82, Math.sin(a - 1.05) * r * 0.68]);
      angles.push(a);
    } else {
      spots.push([0, 0, 0]);
      angles.push(0);
    }
  }
  return { spots, angles };
}

/** Pair of coral heads the k-th thread stitches between: the ring in order, then inner chords. */
function pairOf(k: number, n: number): [number, number] {
  const a = k % n;
  const step = 1 + (Math.floor(k / n) % Math.max(1, n - 1));
  return [a, (a + step) % n];
}

/** Shared builder for the full-motion and calm reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { coralCount, coralSize, ringRadius, threads, threadWidth, bow, curl, linger, drops, motes } = fx.p as Record<Params, number>;
  const n = Math.max(3, Math.min(MAX_CORAL, Math.round(coralCount)));
  const m = Math.max(3, Math.min(9, Math.round(threads)));
  const { spots, angles } = reefLayout(fx);
  const nodeSize = 0.24 + 0.2 * coralSize;
  const coralQuad = coralSize * 1.35;
  const poolQuad = nodeSize * 3.0;

  // 1. Coral heads stand in 3D space around the reef ring, gently turned toward the centre so 0° and 45° reveal real parallax and orientation.
  for (let i = 0; i < n; i += 1) {
    const spot = spots[i]!;
    const yaw = Math.max(-0.35, Math.min(0.35, Math.cos(angles[i]!) * 0.35));
    const facing: Vec3 = [Math.sin(yaw), 0, Math.cos(yaw)];
    const poolPos: Vec3 = [spot[0] + facing[0] * 0.06, spot[1], spot[2] + facing[2] * 0.06];
    if (!calm) {
      fx.shape(coralHeads, {
        name: 'coral', loop: false, dur: OPEN - 0.002, pos: spot, facing, size: coralQuad,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.22,
        p: { x0: 0, y0: 0, x1: i, count: 1, grow: ramp(0, 1, ease.outCubic), sway: 1, csize: coralSize },
        close: { size: keys([0, 1], [0.4, 0], [1, 0]), p: { grow: keys([0, 1], [0.4, 0], [1, 0]) } },
      });
    }
    fx.shape(coralHeads, {
      name: 'coral', at: calm ? 0 : OPEN, dur: PERIOD, loop: true, pos: spot, facing, size: coralQuad,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.22,
      p: { x0: 0, y0: 0, x1: i, count: 1, grow: 1, sway: calm ? 0.25 : 1, csize: coralSize },
      close: { size: keys([0, 1], [0.4, 0], [1, 0]), p: { grow: keys([0, 1], [0.4, 0], [1, 0]) } },
    });

    // 2. Ink pools sit flush in front of each coral head at its own 3D depth and facing.
    if (!calm) {
      fx.shape(inkPools, {
        name: 'inkNodes', loop: false, dur: OPEN - 0.002, pos: poolPos, facing, size: poolQuad,
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.45,
        p: { x0: 0, y0: 0, x1: i, count: 1, grow: ramp(0, 1, ease.outCubic), pulse: 1, nsize: nodeSize },
        close: { size: keys([0, 1], [0.35, 0], [1, 0]), p: { grow: keys([0, 1], [0.35, 0], [1, 0]) } },
      });
    }
    fx.shape(inkPools, {
      name: 'inkNodes', at: calm ? 0 : OPEN, dur: PERIOD, loop: true, pos: poolPos, facing, size: poolQuad,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.45,
      p: { x0: 0, y0: 0, x1: i, count: 1, grow: 1, pulse: calm ? 0.15 : 1, nsize: nodeSize },
      close: { size: keys([0, 1], [0.35, 0], [1, 0]), p: { grow: keys([0, 1], [0.35, 0], [1, 0]) } },
    });
  }

  // 3. Ink threads stitch between the 3D coral heads along bowed, rippling [x, y, z] curves through space.
  const growA = 0.05;
  const growB = 0.46;
  const retA = growB + linger * 0.42;
  const retB = 0.97;
  const spacing = PERIOD / m;
  const threadClose = {
    size: keys([0, 1], [0.45, 0], [1, 0]) as Curve,
    alpha: keys([0, 1], [0.3, 1], [0.5, 0], [1, 0]) as Curve,
  };
  for (let k = 0; k < m; k += 1) {
    const [ia, ib] = pairOf(k, n);
    const A = spots[ia]!;
    const B = spots[ib]!;
    const dx = B[0] - A[0];
    const dy = B[1] - A[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const mx = (A[0] + B[0]) / 2;
    const my = (A[1] + B[1]) / 2;
    const mz = (A[2] + B[2]) / 2;
    const side = fx.rand.sign() * fx.rand.range(0.6, 1.1);
    const sideZ = fx.rand.sign() * fx.rand.range(0.5, 1.0);
    const wob = fx.rand.range(0, TAU);
    const ctrlX = mx + nx * (bow * 2 * side);
    const ctrlY = my + ny * (bow * 2 * side);
    const ctrlZ = mz + bow * 1.6 * sideZ;
    const path = (s: number, u: number): Vec3 => {
      const iq = 1 - s;
      const x = iq * iq * A[0] + 2 * iq * s * ctrlX + s * s * B[0];
      const y = iq * iq * A[1] + 2 * iq * s * ctrlY + s * s * B[1];
      const z = iq * iq * A[2] + 2 * iq * s * ctrlZ + s * s * B[2];
      if (calm) return [x, y, z];
      const w = curl * Math.sin(Math.PI * s) * Math.sin(TAU * (2 * u + s) + wob);
      const wz = curl * 0.75 * Math.sin(Math.PI * s) * Math.sin(TAU * (2 * u + s) + wob + 1.1);
      return [x + nx * w, y + ny * w, z + wz];
    };
    const head: Curve = calm ? 1 : (u: number) => ease.inOut(clamp01((u - growA) / (growB - growA)));
    const tail: Curve = calm ? 0 : (u: number) => ease.inOut(clamp01((u - retA) / Math.max(0.08, retB - retA)));
    const width: Curve = calm ? threadWidth : (u: number) => threadWidth * (0.72 + 0.28 * Math.sin(Math.PI * u));
    fx.ribbon({
      name: 'inkThreads',
      at: calm ? 0 : OPEN * 0.62 + k * spacing,
      dur: PERIOD,
      loop: true,
      segments: 26,
      path,
      head,
      tail,
      width,
      taper: (s: number) => 0.55 + 0.45 * Math.cos(Math.PI * s) ** 2,
      color: ['secondary', 'primary', 'accent', 'core'],
      glow: 0.35,
      close: threadClose,
    });
  }

  // 4. Ink droplets bead on the ring and fall with real gravity, fanning in depth across the reef.
  fx.sprites({
    name: 'inkDrops',
    sprite: 'mote',
    at: calm ? 0 : OPEN * 0.7,
    dur: PERIOD,
    loop: true,
    rate: drops * fx.intensity,
    life: [0.5, 0.75],
    from: { shape: 'ring', r: ringRadius * 0.94 },
    depthOffset: p => (p.r[3] - 0.5) * ringRadius * 1.6,
    dir: -Math.PI / 2,
    spread: 0.6,
    speed: [0.12, 0.45],
    gravity: 2.2,
    drag: 0.25,
    size: [0.045, 0.085],
    sizeOver: fall(0.3),
    aspect: [1.0, 1.4],
    rot: 'velocity',
    color: ['accent', 'primary', 'secondary'],
    alphaOver: fade(0.12, 0.45),
    glow: 0.45,
    close: { size: fall(0), alpha: keys([0, 1], [0.22, 1], [0.45, 0], [1, 0]) },
  });

  // 5. Tiny buoyant motes drifting through the 3D volume around the reef.
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    at: 0,
    dur: PERIOD,
    loop: true,
    rate: motes * fx.intensity,
    life: [0.75, 1.0],
    from: { shape: 'disc', r: ringRadius * 0.8 },
    depthOffset: p => (p.r[3] - 0.5) * ringRadius * 1.9,
    speed: [0.05, 0.22],
    gravity: -0.16,
    drag: 0.5,
    size: [0.03, 0.06],
    color: ['core', 'accent', 'primary'],
    alphaOver: fade(0.2, 0.35),
    glow: 0.8,
    close: { size: fall(0), alpha: keys([0, 1], [0.2, 1], [0.45, 0], [1, 0]) },
  });

  fx.sound('hum', { loop: true, volume: 0.22, pitch: 0.9 });
  fx.sound('bubble', { at: OPEN * 0.75, pitch: 1.35, volume: 0.22 });
  fx.sound('drip', { at: OPEN + 0.45, pitch: 1.1, volume: 0.2 });
}

export default defineEffect({
  id: 'ambient.coral-ink-threads',
  title: 'Ink threads connecting coral',
  category: 'ambient',
  kind: 'trace',
  objects: ['coral'],
  elemental: true,
  use: 'Play around a living reef prop or as underwater scene ambience: coral heads grow in while glossy ink threads stitch between them.',
  find: {
    en: ['ink threads connecting coral', 'coral reef ink', 'ink threads coral', 'coral ink web', 'reef ink threads', 'coral colony'],
    zh: ['墨线连接珊瑚', '珊瑚墨丝', '水墨珊瑚', '珊瑚礁墨线'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  attack: 0.25,
  release: RELEASE,
  extent: EXTENT,
  extentMax: EXTENT_MAX,
  params: {
    coralCount: { default: 5, min: 3, max: 6, about: 'How many coral heads stand around the ring.' },
    coralSize: { default: 0.72, min: 0.5, max: 0.85, about: 'Size of each coral head in units.' },
    ringRadius: { default: 1.5, min: 1.0, max: 1.75, about: 'Radius of the ring of coral heads in units.' },
    threads: { default: 6, min: 3, max: 9, about: 'How many ink threads stitch between the coral heads.' },
    threadWidth: { default: 0.14, min: 0.06, max: 0.2, about: 'Width of each ink thread in units.' },
    bow: { default: 0.45, min: 0.12, max: 0.65, about: 'How far each ink thread bows away from a straight line, in units.' },
    curl: { default: 0.35, min: 0.08, max: 0.6, about: 'How much each ink thread ripples along its length, in units.' },
    linger: { default: 0.45, min: 0.2, max: 0.8, about: 'How long a connected ink thread lingers before it starts to retract.' },
    drops: { default: 14, min: 0, max: 24, about: 'Ink droplets that bead and fall each second; 0 for none.' },
    motes: { default: 8, min: 0, max: 18, about: 'Drifting motes about the reef each second; 0 for none.' },
  },
  variants: {
    crimson: {
      about: 'Dark crimson ink threads stitch pale ivory coral heads, for a wounded or forbidden reef.',
      colors: ['#e03a55', '#5c0d1f', '#ffe2c2'],
      params: { threads: 7, bow: 0.55, curl: 0.5, drops: 16 },
    },
    abyssal: {
      about: 'A deep-sea cluster: cold cyan ink over dark violet coral with slow heavy drops.',
      colors: ['#33c9e8', '#22165e', '#dffaff'],
      params: { coralSize: 0.62, ringRadius: 1.65, threads: 5, threadWidth: 0.12, drops: 18, motes: 12 },
    },
    thicket: {
      about: 'A dense web of many thin ink threads that linger connected between six coral heads.',
      params: { threads: 9, threadWidth: 0.07, bow: 0.62, curl: 0.55, linger: 0.75, coralCount: 6, coralSize: 0.66 },
    },
    miniReef: {
      about: 'A small tight cluster of three coral heads joined by a few short threads, for a small prop.',
      scale: 0.6,
      params: { ringRadius: 1.0, coralSize: 0.52, coralCount: 3, threads: 4, bow: 0.25, curl: 0.2, drops: 6 },
    },
    goldenReef: {
      about: 'Sunlit gold coral with warm amber ink threads and long lingering connections.',
      colors: ['#ffb03a', '#a34a0e', '#fff3c0'],
      params: { threadWidth: 0.13, bow: 0.4, curl: 0.22, linger: 0.65, drops: 16 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
