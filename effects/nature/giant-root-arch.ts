import { clamp01, defineEffect, ease, fall } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';

type Control = 'span' | 'height' | 'girth' | 'growth' | 'twist' | 'rootlets' | 'reach' | 'shoots';
const duration = 3.2;
const pi = Math.PI;
const smooth = (t: number) => ease.inOut(clamp01(t));

const makeGrowth = (calm: boolean) => function build(fx: Fx<Control>) {
  const { span, height, girth, growth, twist, rootlets, reach, shoots } = fx.p;
  const radius = span / 2;
  const phase = fx.rand.next() * 2 * pi;
  const mass = girth * (0.78 + 0.22 * Math.sqrt(fx.intensity));
  const time = (u: number) => u * duration;
  // Thin slowly at first, then clear the last strands without holding a hairline.
  const alive = (u: number) => 1 - clamp01((time(u) - 2.31) / 0.66) ** 1.45;
  const advance = (u: number) => {
    const t = clamp01(time(u) / growth);
    return calm ? 1 : 0.64 * t + 0.36 * smooth(t);
  };
  const swell = (u: number) => alive(u) * smooth(time(u) / (calm ? 0.8 : 0.24));
  const visible = (size: (u: number) => number) => (u: number) => size(u) > 0 ? 1 : 0;
  const emerge = (u: number, at: number, length: number) =>
    calm ? swell(u) : smooth((advance(u) - at) / length + Math.max(0, time(u) - growth) / 0.34) * alive(u);

  // A crooked elliptical 3D spine arching diagonally across depth. Displacing grain along outward
  // normals and Z lanes keeps ridges running continuously around the trunk from foot to crown to foot.
  const zArch = fx.rand.sign() * (0.55 + 0.35 * twist);
  const zSpan = fx.rand.sign() * 0.42;
  function spine(t: number, offset = 0, zOffset = 0): Vec3 {
    const a = pi * t;
    const x = -Math.cos(a), y = Math.sin(a);
    const bend = twist * y * (0.16 * Math.sin(7 * a + phase) + 0.065 * Math.sin(15 * a + phase));
    return [x * (radius + bend + offset) + y * (0.25 + twist * 0.14 * Math.sin(4 * a)),
      y * (height + bend + offset) - 0.05,
      x * zSpan + y * zArch * (0.72 + 0.36 * Math.sin(3 * a + phase)) + zOffset];
  }
  const girthAt = (t: number) => 0.98 - 0.34 * t + 0.42 * Math.abs(Math.cos(t * pi)) ** 8
    + 0.085 * twist * Math.sin(32 * t + phase);

  // Buttresses fan out radially in X and Z into toes where the root erupts and where it lands.
  for (const side of [-1, 1]) {
    const left = side < 0;
    const foot = (u: number) => left ? swell(u) : emerge(u, 0.94, 0.14);
    for (let i = 0; i < 4; i++) {
      const dx = side * [-0.95, 0.97, -0.52, 0.56][i]! * reach;
      const dz = [0.72, -0.68, -0.92, 0.86][i]! * reach;
      const join = i < 2 ? 0.108 : 0.064;
      const jitter = fx.rand.next() * 0.12;
      const toe = (s: number, u: number): Vec3 => {
        const k = foot(u);
        const base = Math.min(join, advance(u) * 0.6) * (1 - s) ** 2;
        const [x, y, z] = spine(left ? base : 1 - base);
        return [x + k * (dx * s ** 1.8 + jitter * Math.sin(s * 2 * pi)),
          y + k * (0.15 * Math.sin(s * pi) + 0.065 * Math.sin(s * 3 * pi)),
          z + k * (dz * s ** 1.6 + jitter * Math.cos(s * 2 * pi))];
      };
      fx.ribbon({ name: 'buttresses', path: toe, width: u => mass * 0.7 * foot(u),
        taper: s => (1 - s) ** 0.68 * (0.65 + 0.6 * Math.sin(pi * s)), color: i < 2 ? 'secondary' : ['primary', 'secondary'], segments: 6, alpha: visible(foot) });
    }
    fx.sprites({ name: 'soil', sprite: 'shard', from: { shape: 'point', at: [side * radius, 0] },
      at: left ? 0 : growth - 0.04, emit: 0.12, count: 13 * fx.intensity, life: [0.28, 0.56],
      dir: pi / 2, spread: 1.35, speed: calm ? [0.3, 0.7] : [1.5, 3.5], gravity: 9, drag: 1.5,
      size: [0.045, 0.105], aspect: [1, 1.7], sizeOver: fall(1), color: ['accent', 'primary', 'secondary'],
      depthOffset: (p) => side * zSpan + (p.r[3] - 0.5) * (0.85 * reach + 1.2 * ease.out(p.u)) });
  }

  // Trailing feeder roots lengthen after the growing tip has passed their knots.
  const count = Math.round(rootlets);
  for (let i = 0; i < count; i++) {
    const t = 0.17 + 0.64 * (i + 0.18 + 0.58 * fx.rand.next()) / count;
    const [x, y, z] = spine(t);
    const len = Math.min(y * 0.8, reach * (0.86 + 0.87 * fx.rand.next()));
    const lean = (t < 0.5 ? 1 : -1) * (0.23 + fx.rand.next() * 0.4);
    const zLean = (fx.rand.next() - 0.5) * 0.72;
    const curl = fx.rand.next() * pi;
    const open = (u: number) => emerge(u, t, 0.23);
    for (const fork of [0, 1]) {
      fx.ribbon({ name: 'rootlets', segments: fork ? 3 : 7, alpha: visible(open), width: u => mass * (fork ? 0.16 : 0.32) * open(u),
        path: (s, u) => {
          const v = (fork ? 0.42 + 0.49 * s : s) * open(u);
          return [x + len * (lean * v + 0.125 * Math.sin(8 * v + curl) * Math.sin(v * pi) - fork * lean * s * open(u)),
            y - len * v,
            z + len * (zLean * v + 0.1 * Math.cos(7 * v + curl) * Math.sin(v * pi) + fork * (i % 2 ? 0.22 : -0.22) * s * open(u))];
        }, taper: s => (1 - s) ** 0.87, color: fork ? 'accent' : ['secondary', 'primary', 'secondary'] });
    }
  }

  // Once the tip bites into the soil, the new wood fills out above the toes.
  const planted = (u: number) => emerge(u, 0.955, 0.12);
  for (const outer of [true, false]) {
    fx.ribbon({ name: outer ? 'root' : 'bark', segments: 8, alpha: visible(planted),
      path: (s, u) => spine(0.814 + 0.186 * s, outer ? 0 : 0.11 * mass * planted(u), outer ? 0 : 0.14 * mass * planted(u)),
      width: u => mass * (outer ? 0.95 : 0.59) * planted(u), taper: s => smooth(s * 1.45),
      color: outer ? 'secondary' : ['primary', 'primary', 'accent'] });
  }

  // The moving end stays pointed until it buries itself. Grain wraps around the trunk cross-section
  // and stays tied to the exposed length rather than sliding along as the tip advances.
  const tip = (s: number) => 1 - smooth((s - 0.82) / 0.18);
  for (const [lane, zLane, width, color] of [[0, 0, 1, 'secondary'], [0.11, 0.18, 0.63, 'primary'],
    [0.27, 0.3, 0.25, 'accent'], [-0.17, -0.2, 0.12, 'secondary']] as const) {
    fx.ribbon({ name: lane === 0 ? 'root' : 'bark', segments: 36, color, alpha: visible(swell),
      width: u => mass * width * swell(u), taper: s => girthAt(s) * tip(s),
      path: (s, u) => {
        const t = s * advance(u);
        const ridge = lane === 0 ? 0 : twist * (0.09 * Math.sin(23 * t + phase + lane * 6) + 0.04 * Math.sin(45 * t));
        const scale = mass * girthAt(s) * swell(u) * tip(s);
        return spine(t, scale * (lane + ridge), scale * (zLane + (lane === 0 ? 0 : 0.12 * twist * Math.cos(19 * t + phase + lane * 5))));
      } });
  }

  // Paired blades unfurl radially in 3D from the top ridges.
  for (let i = 0; i < Math.round(shoots); i++) {
    const t = 0.21 + (i + 0.2 + fx.rand.next() * 0.6) * 0.56 / Math.round(shoots);
    const length = (0.57 + 0.32 * fx.rand.next()) * Math.sqrt(girth);
    const angle = pi * (0.92 - t) + 0.38 * (fx.rand.next() - 0.5);
    const [x, y, z] = spine(t);
    const clusterZ = i % 2 ? 0.32 : -0.32;
    for (const blade of [-1, 0, 1]) {
      const a = angle + blade * 0.64;
      const zDir = clusterZ + blade * 0.54;
      const open = (u: number) => emerge(u, t + Math.abs(blade) * 0.04, 0.16);
      fx.ribbon({ name: 'shoots', segments: 4, alpha: visible(open), color: blade ? ['primary', 'accent'] : ['accent', 'core'],
        width: u => 0.33 * length * open(u), taper: s => Math.sin(pi * s) ** 0.8,
        path: (s, u) => {
          const d = length * open(u) * (blade ? 0.83 : 1.15);
          return [x + d * s * Math.cos(a), y + d * (s * Math.sin(a) + 0.12 * Math.sin(s * pi)),
            z + d * (s * zDir + 0.08 * Math.sin(s * pi))];
        } });
    }
  }
  fx.sound('rise', { pitch: 0.65, volume: 0.5 });
  fx.sound('heavy', { at: growth, pitch: 0.72, volume: 0.6 });
  fx.feel({ at: growth, shake: 0.13 });
};

export default defineEffect({
  id: 'nature.giant-root-arch', title: 'Giant root growing arch', category: 'nature',
  use: 'Place at ground level in the middle of a passage to grow a giant tree root up and over it, rooting on the far side.',
  find: {
    en: ['giant root growing arch', 'tree root archway', 'living forest gate', 'growing root bridge', 'arched root sprouting leaves', 'massive root erupts from ground'],
    zh: ['巨型树根生长成拱门', '树根拱桥', '森林之门', '巨根破土而出', '树根发芽'],
  },
  events: ['spell.cast'], timing: 'once', duration, center: [0, 1.8], extent: 4.05, extentMax: 5.1,
  kind: 'growth', objects: [], elemental: true,
  params: {
    span: { default: 5.4, min: 3.8, max: 6.8, about: 'Distance in units between the two rooted feet.' },
    height: { default: 3.9, min: 2.6, max: 5.1, about: 'Height of the arch crown above the soil.' },
    girth: { default: 0.86, min: 0.5, max: 1.15, about: 'Width of the trunk and its branching roots.' },
    growth: { default: 1.47, min: 0.85, max: 1.94, about: 'Seconds from breaking ground to planting the far foot.' },
    twist: { default: 0.85, min: 0.15, max: 1.35, about: 'How crooked the wood grows and how strongly the bark twists.' },
    rootlets: { default: 7, min: 3, max: 12, about: 'Number of forked roots dangling inside the arch.' },
    reach: { default: 1.04, min: 0.65, max: 1.44, about: 'Spread of the feet and length of the feeder roots.' },
    shoots: { default: 5, min: 2, max: 8, about: 'Number of leafy shoots along the outer ridge.' },
  },
  variants: {
    oak: { about: 'A slow, heavy oak gate with deep bark and leafy green shoots.',
      colors: ['#ac673a', '#512d26', '#f0ad57'], parts: { shoots: { colors: ['#509d2c', '#d4f870'] } },
      params: { girth: 1.12, growth: 1.9, shoots: 8, twist: 1.08 } },
    bridge: { about: 'A low sweeping bridge of roots that quickly spans a wide gap.',
      params: { height: 2.65, span: 6.75, growth: 0.96, reach: 0.72, rootlets: 4, shoots: 2 } },
    haunted: { about: 'A narrow skeletal arch with long trailing roots for a haunted woodland.',
      colors: ['#808ac7', '#43265e', '#6af6ce'], parts: { shoots: { off: true } },
      params: { girth: 0.55, height: 4.85, span: 4.5, rootlets: 12, reach: 1.43, twist: 1.3 } },
    interwoven: { about: 'A low wide span of heavily twisted roots with mats of dangling strands and lush green shoots, for roots weaving across the gap between floating islands.',
      colors: ['#7d4a28', '#38251a', '#8fbf46'], parts: { shoots: { colors: ['#4f9e2f', '#d6f070'] } },
      params: { height: 2.7, span: 6.8, girth: 0.68, growth: 1.5, twist: 1.35, rootlets: 12, reach: 1.44, shoots: 8 } },
  },
  build: makeGrowth(false), reduced: makeGrowth(true),
});
