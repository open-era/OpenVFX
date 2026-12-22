import { TAU, clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { forkNode } from '../../shapes/tech-biotech-fork.ts';

type Param = 'unwind' | 'spacing' | 'turns' | 'length' | 'width' | 'thick' | 'split' | 'halo' | 'spin' | 'sparks';

const DURATION = 2.8;
/** When the fork starts down the helix, as a share of the play. */
const START = 0.1;
/** Where the helix's ends lie in the shape's own coordinates, as a share of its half-size. */
const TOP = 0.86;
/** Pieces the fork's path is cut into, for the sparks that fly off where the rungs part. */
const PIECES = 8;

function biotech(fx: Fx<Param>, calm: boolean): void {
  const { unwind, spacing, turns, length: Q, width, thick, split, halo, spin, sparks } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const span = 0.5 / unwind;
  const phase0 = fx.rand.angle();
  const K = (TAU * turns) / (2 * TOP);
  const smoothstep = (e0: number, e1: number, x: number): number => {
    const t = clamp01((x - e0) / (e1 - e0));
    return t * t * (3 - 2 * t);
  };
  /** How far down the fork has come, 0 at the top end to 1 at the bottom, at play time u. */
  const prog = (u: number): number => ease.smooth(clamp01((u - START) / span));
  /** How far the free strands have drifted apart, still going after the fork has finished. */
  const apart = (u: number): number => ease.out(clamp01((u - START) / (span + 0.3)));
  const turn = (u: number): number => phase0 + (calm ? 0 : TAU * spin * u);
  /** The play time at which the fork has come `f` of the way down. */
  const when = (f: number): number => {
    let lo = START;
    let hi = START + span;
    for (let i = 0; i < 24; i += 1) {
      const mid = (lo + hi) / 2;
      if (prog(mid) < f) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  // Everything grows in at the start and shrinks shut at the end, so flat themes leave nothing half-faded behind.
  const size = keys([0, 0], [0.06, 1], [0.86, 1], [0.97, 0]);
  const quad = (u: number): number => Q * size(u);
  const alive = (u: number): number => (size(u) > 0.01 ? 1 : 0);
  const yfAt = (u: number): number => TOP - prog(u) * 2 * TOP;
  const strandPoint = (yv: number, u: number, sgn: number): [number, number, number] => {
    const yf = yfAt(u);
    const ang = K * yv + turn(u);
    const loose = smoothstep(0, 0.55, yv - yf);
    const ampLocal = (width / Q) * (1 - 0.65 * loose);
    const off = split * 0.5 * smoothstep(0, 1, yv - yf) ** 0.85 * (0.4 + 0.6 * apart(u))
      + split * 0.12 * loose * apart(u);
    const sc = quad(u);
    return [sgn * (ampLocal * Math.sin(ang) + off) * sc, yv * sc, sgn * ampLocal * Math.cos(ang) * sc];
  };
  const strandPath = (sgn: number) => (s: number, u: number): [number, number, number] => strandPoint(-TOP + s * 2 * TOP, u, sgn);

  // The soft light on the strands once they are free, in soft themes.
  if (soft && halo > 0) {
    for (const [sgn, role] of [[1, 'primary'], [-1, 'secondary']] as const) {
      fx.ribbon({
        name: 'glow',
        path: strandPath(sgn),
        tail: (u) => clamp01(1 - prog(u)),
        head: 1,
        width: (u) => thick * 2.4 * size(u),
        taper: (s) => Math.sin(Math.PI * clamp01(s)) ** 0.45,
        color: [role, 'accent'],
        alpha: (u) => (size(u) > 0.01 && prog(u) > 0.01 ? clamp01(0.55 * halo) : 0),
        glow: 1,
        segments: 32,
      });
    }
  }

  // The rungs: one 3D ribbon spanning both stubs of every base pair, zeroing its taper on jumps between stubs.
  const sp = Math.max(spacing / Q, 0.04);
  const rungCount = Math.floor((2 * TOP + 1e-4) / sp) + 1;
  const rungSegs = rungCount * 8 - 1;
  const rungPath = (s: number, u: number): [number, number, number] => {
    const idx = Math.round(s * rungSegs);
    const stub = Math.floor(idx / 4);
    const kPart = idx % 4;
    const rIdx = Math.floor(stub / 2);
    const sgn = stub % 2 === 0 ? 1 : -1;
    const yv = -TOP + rIdx * sp;
    const yf = yfAt(u);
    const gap = Math.max(yv - yf, 0);
    const len = 1 - smoothstep(0, 0.42, gap);
    const outer = strandPoint(yv, u, sgn);
    const tInner = 1 - len * 0.94;
    const useOuter = kPart === 2 || kPart === 3;
    return useOuter ? outer : [outer[0] * tInner, outer[1], outer[2] * tInner];
  };
  fx.ribbon({
    name: 'rungs',
    path: rungPath,
    width: (u) => thick * 1.65 * size(u),
    taper: (s) => {
      const kPart = Math.round(s * rungSegs) % 4;
      return kPart === 1 || kPart === 2 ? 1 : 0;
    },
    color: ['accent', 'core', 'primary'],
    alpha: alive,
    glow: soft ? 0.5 : 0,
    segments: rungSegs,
  });

  // The two twisted strands in real 3D space.
  fx.ribbon({
    name: 'strands',
    path: strandPath(1),
    width: (u) => thick * 1.8 * size(u),
    taper: () => 1,
    color: ['primary', 'primary', 'core'],
    alpha: alive,
    glow: soft ? 0.65 : 0,
    segments: 40,
  });
  fx.ribbon({
    name: 'strands',
    path: strandPath(-1),
    width: (u) => thick * 1.8 * size(u),
    taper: () => 1,
    color: ['secondary', 'secondary', 'core'],
    alpha: alive,
    glow: soft ? 0.65 : 0,
    segments: 40,
  });

  // The fork: a bright point riding down the helix where the rungs are parting.
  const forkY = (u: number): [number, number, number] => [0, (TOP - prog(u) * 2 * TOP) * Q, 0];
  const live = keys([0, 0], [START, 0], [START + 0.03, 1], [START + span, 1], [START + span + 0.06, 0]);
  if (soft) {
    fx.shape(forkNode, {
      name: 'fork', facing: 'camera', pos: forkY, size: 0.36 * Q, color: 'core', color2: 'primary', color3: 'accent',
      alpha: live, glow: 1, p: { ring: 0.34, core: 0.16, power: 1.65 },
    });
  } else {
    fx.shape(forkNode, {
      name: 'fork', facing: 'camera', pos: forkY, size: (u) => 0.16 * Q * live(u), color: 'core', color2: 'primary', color3: 'accent',
      glow: 0.6, p: { ring: 0.72, core: 0.42, power: 1.6 },
    });
  }

  // Sparks thrown off where the rungs part: each piece of the helix sheds its share as the fork crosses it.
  if (sparks >= 1 && !calm) {
    for (let i = 0; i < PIECES; i += 1) {
      const f0 = i / PIECES;
      const f1 = (i + 1) / PIECES;
      const t0 = when(f0);
      const t1 = when(f1);
      const n = Math.round((sparks * (i + 1)) / PIECES) - Math.round((sparks * i) / PIECES);
      const y0 = (TOP - f0 * 2 * TOP) * Q;
      const y1 = (TOP - f1 * 2 * TOP) * Q;
      const a = Math.min(0.2, width) * 0.9;
      if (n > 0) fx.sprites({
        name: 'sparks', sprite: 'mote', count: n * k * fx.intensity, at: t0 * DURATION, emit: Math.max(0.04, (t1 - t0) * DURATION),
        life: [0.3, 0.6], from: { shape: 'line', from: [-a, y0], to: [a, y1] }, speed: [0.3, 1.1], drag: 2,
        depthOffset: (p) => (p.r[3] - 0.5) * 2.2 * Math.max(0.2, width) * p.u,
        size: soft ? [0.04, 0.085] : [0.04, 0.07], sizeOver: keys([0, 0.4], [0.2, 1], [1, 0]), alphaOver: keys([0, 0], [0.15, 1], [1, 0]),
        color: ['core', 'accent', 'primary', 'secondary'], glow: 1,
      });
    }
  }

  fx.light({ name: 'glow', color: 'primary', radius: 3 * Q, intensity: keys([0, 0], [0.08, 0.6], [0.5, 0.9], [0.9, 0.3], [1, 0]) });
  fx.sound('sweep', { at: START * DURATION, volume: 0.5, pitch: 1.6 });
  fx.sound('sparkle', { at: (START + span) * DURATION, volume: 0.4, pitch: 1.2 });
  fx.signal('apart', (START + span) * DURATION);
}

export default defineEffect({
  id: 'tech.biotech',
  title: 'Gene unzipping',
  kind: 'cord',
  category: 'tech',
  objects: [],
  use: 'A strand of DNA is opened: a double helix unzips from its top end, its rungs parting one pair at a time while the two free strands glow and drift apart. Play it on the molecule, centred.',
  find: {
    en: ['dna', 'double helix', 'gene editing', 'unzip', 'biotech', 'genome', 'crispr', 'replication', 'base pairs', 'strand'],
    zh: ['DNA', '双螺旋', '基因编辑', '解旋', '生物技术', '基因'],
  },
  events: ['pickup.powerup', 'debuff.clear'],
  timing: 'once',
  duration: DURATION,
  extent: 1.7,
  extentMax: 2.7,
  params: {
    unwind: { default: 1, min: 0.65, max: 2.5, about: 'How fast the fork runs down the helix: 2 opens it in half the time and leaves the free strands longer to drift.' },
    spacing: { default: 0.28, min: 0.14, max: 0.7, about: 'Gap between rungs in units: wide gives a few bold rungs, narrow a fine ladder.' },
    turns: { default: 2.5, min: 1, max: 5, about: 'How many times the strands twist round each other along the helix.' },
    length: { default: 1.5, min: 0.9, max: 2.4, about: 'Half the height of the helix in units; the whole effect scales with it.' },
    width: { default: 0.3, min: 0.15, max: 0.45, about: 'How wide the helix is, from the middle to the furthest strand, in units.' },
    thick: { default: 0.05, min: 0.025, max: 0.1, about: 'Thickness of the strands and rungs in units.' },
    split: { default: 0.55, min: 0.25, max: 0.9, about: 'How far apart the two free strands drift once they are open.' },
    halo: { default: 1, min: 0, max: 1.6, about: 'How brightly the free strands glow in soft-light styles; 0 for no glow.' },
    spin: { default: 0.8, min: 0, max: 2, about: 'Turns the helix makes about its own length over the whole play; 0 holds it still.' },
    sparks: { default: 18, min: 0, max: 40, about: 'Specks thrown off where the rungs part; 0 for none.' },
  },
  variants: {
    crimson: {
      about: 'A red, angry strand opening fast, as a mutation or an infection takes hold.',
      colors: { primary: '#ff4a5a', secondary: '#8a1030', accent: '#ffb347', core: '#fff0e0' }, speed: 1.3, params: { sparks: 30, split: 0.8 },
    },
    slow: {
      about: 'A slow, careful opening in a cool light, every pair of rungs seen parting.',
      speed: 0.7, params: { unwind: 0.7, spacing: 0.4, turns: 2, spin: 0.3, sparks: 8 },
    },
    dense: {
      about: 'A fine, tightly wound ladder of many rungs, for a whole chromosome rather than one gene.',
      params: { spacing: 0.15, turns: 4.5, thick: 0.03, width: 0.22, sparks: 30 },
    },
    toxic: {
      about: 'A glowing green strand with bold rungs, for a lab accident or a radioactive gene.',
      colors: { primary: '#7dff3a', secondary: '#1f6a2a', accent: '#e6ff5a', core: '#f6ffd8' }, params: { halo: 1.6, spacing: 0.4 },
    },
    still: {
      about: 'The helix holds still while it opens, with no sparks, for a clean diagram.',
      params: { spin: 0, sparks: 0, halo: 0.5 },
    },
    uncoil: {
      about: 'Bright glowing threads uncoiling apart from the helix, for chromosomes unwinding into light.',
      colors: { primary: '#63f5ff', secondary: '#b56bff', accent: '#fff7d6', core: '#ffffff' },
      speed: 0.85,
      params: { unwind: 0.8, turns: 3.5, thick: 0.04, split: 0.9, halo: 1.6, sparks: 12 },
    },
  },
  source: 'biotech/zipper-unwinding',
  build(fx) {
    biotech(fx, false);
  },
  reduced(fx) {
    biotech(fx, true);
  },
});
