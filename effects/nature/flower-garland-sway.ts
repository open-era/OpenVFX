import { clamp01, defineEffect, keys, TAU, type Fx, type Pen, type Role } from '../../core/index.ts';

type Params =
  | 'count' | 'span' | 'sag' | 'bow' | 'sway' | 'breeze' | 'bloom'
  | 'petals' | 'drop' | 'leaves' | 'leafSize' | 'vine' | 'drift';

type V3 = [number, number, number];

/** Four seconds: a whole number of drawings at 15 fps (toon) and 12 fps (pixel), so the loop never stutters. */
const PERIOD = 4;
/** A slight downward tilt of the view so the forward bow and breeze in depth still read in the flat projection. */
const TILT = 0.17;

interface Blossom {
  s: number;
  drop: number;
  r: number;
  n: number;
  yaw: number;
  pitch: number;
  spin: number;
  phase: number;
  swing: number;
  petalPhase: number;
}

interface Leaf {
  s: number;
  side: number;
  angle: number;
  length: number;
  zdir: number;
  phase: number;
  role: Role;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function garland(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.solid === 0;
  // Flat themes multiply custom marks by `chunk`; ease that back so petals and leaves keep their spacing.
  const grow = 1 / Math.pow(fx.look.chunk, 0.85);
  const sized = (radius: number) => radius * grow;
  const motion = calm ? 0.2 : 1;

  const span = p.span;
  const sag = p.sag;
  const bow = p.bow * fx.rand.range(0.88, 1.12);
  const phi0 = fx.rand.angle();
  const phi1 = fx.rand.angle();
  const phiZ = fx.rand.angle();
  const twist = fx.rand.angle();
  const swayA = p.sway * motion;
  const breezeA = p.breeze * motion;
  // The game's gravity weighs the garland down and its wind pushes the belly along x.
  const weight = 0.55 + 0.45 * fx.look.gravity;
  const lean = 0.02 * fx.look.wind;

  const arch = (s: number) => 4 * s * (1 - s);
  // Rest pose in space: two anchors at the ends and a belly that bows out toward the viewer.
  const rest = (s: number): V3 => {
    const a = arch(s);
    return [
      (s - 0.5) * span + lean * a * (1 + 0.2 * sag),
      sag * 0.5 - sag * a * weight - 0.11 * bow * a,
      bow * a + 0.13 * a * Math.sin(TAU * 1.5 * s + phiZ),
    ];
  };

  // The traveling sway in space: an x swing, a forward-and-back breeze in z and a small bob.
  const cordRaw = (s: number, theta: number): V3 => {
    const f = arch(s);
    const [x0, y0, z0] = rest(s);
    const x = x0 + f * (swayA * Math.sin(theta + phi0 + 1.5 * s) + 0.34 * swayA * Math.sin(2 * theta + 2.2 * s + phi1));
    const z = z0 + f * (breezeA * Math.sin(theta + phi0 + 1.15 + 1.1 * s) + 0.3 * breezeA * Math.sin(2 * theta - 1.8 * s + phi1));
    const y = y0 + f * (0.05 * sag * Math.sin(2 * theta + phi1 + 0.7 * s) + 0.03 * swayA * Math.cos(theta + phi0 + 0.6 * s));
    return [x, y, z];
  };
  const view = (q: V3): V3 => [q[0], q[1] + TILT * q[2], q[2]];

  // Arc-length table of the rest pose, so blossoms sit at even distances along the slack garland.
  const STEPS = 48;
  const arc: number[] = [0];
  let total = 0;
  let last = rest(0);
  for (let i = 1; i <= STEPS; i++) {
    const next = rest(i / STEPS);
    total += Math.hypot(next[0] - last[0], next[1] - last[1], next[2] - last[2]);
    arc.push(total);
    last = next;
  }
  const sAt = (frac: number): number => {
    const d = clamp01(frac) * total;
    let j = 1;
    while (j < STEPS && arc[j]! < d) j++;
    const a = arc[j - 1]!;
    const b = arc[j]!;
    const lo = (j - 1) / STEPS;
    return lo + (b > a ? (d - a) / (b - a) : 0) / STEPS;
  };

  const count = Math.max(3, Math.round(p.count * Math.min(1.55, Math.max(0.65, 0.55 + 0.45 * fx.intensity))));
  const petalN = Math.max(4, Math.round(p.petals));
  const blossoms: Blossom[] = [];
  for (let i = 0; i < count; i++) {
    const frac = 0.06 + (i / (count - 1)) * 0.88;
    blossoms.push({
      s: sAt(frac),
      drop: p.drop * fx.rand.range(0.8, 1.25),
      r: p.bloom * k * fx.rand.range(0.88, 1.1),
      n: petalN,
      yaw: fx.rand.range(-0.68, 0.68),
      pitch: fx.rand.range(-0.52, 0.52),
      spin: fx.rand.angle(),
      phase: fx.rand.angle(),
      swing: fx.rand.range(0.8, 1.18),
      petalPhase: fx.rand.angle(),
    });
  }

  const leafCount = Math.max(4, Math.round(p.leaves * Math.min(1.4, 0.7 + 0.3 * fx.intensity)));
  const leaves: Leaf[] = [];
  for (let j = 0; j < leafCount; j++) {
    const frac = clamp01(0.035 + ((j + 0.5) / leafCount) * 0.93 + fx.rand.range(-0.012, 0.012));
    leaves.push({
      s: sAt(frac),
      side: j % 2 === 0 ? 1 : -1,
      angle: fx.rand.range(-0.35, 0.85),
      length: p.leafSize * k * fx.rand.range(0.8, 1.22) * (0.82 + 0.24 * arch(frac)),
      zdir: fx.rand.range(-0.55, 0.55),
      phase: fx.rand.angle(),
      role: j % 2 === 0 ? 'primary' : 'secondary',
    });
  }

  // The leafy vine: two twisted strands in space, the third point off the ground plane is real depth.
  const vineW = p.vine * k;
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'vine',
      segments: 64,
      head: 1,
      tail: 0,
      taper: () => 1,
      width: () => vineW * 0.82,
      color: side < 0 ? ['primary', 'secondary'] : ['secondary', 'primary'],
      glow: 0.06,
      close: { size: u => 1 - u, alpha: u => Math.max(0, 1 - u / 0.85) },
      path: (s, u) => {
        const q = cordRaw(s, TAU * u);
        const w = Math.pow(arch(s), 0.32);
        const off = vineW * 0.42 * w;
        const tw = s * 15 * Math.PI + twist + (side < 0 ? 0 : Math.PI);
        return view([q[0], q[1] + off * Math.cos(tw), q[2] + off * Math.sin(tw)]);
      },
    });
  }

  // Leaves: paired pointed leaves along the vine, fluttering in depth around it.
  fx.sim({
    name: 'leaves',
    init: () => 0,
    step() {},
    draw(_state, pen, t, io) {
      const theta = TAU * t / PERIOD;
      const floorY = io.floor ? io.floor.y : -Infinity;
      const put = (m: Parameters<Pen['mark']>[0]) => {
        if (m.y >= floorY) pen.mark(m);
      };
      for (const leaf of leaves) {
        const q = cordRaw(leaf.s, theta);
        const lx = leaf.side * Math.cos(leaf.angle);
        const ly = -Math.sin(leaf.angle) + 0.16 * motion * Math.sin(theta + leaf.phase + 0.7);
        const lz = leaf.zdir + 0.45 * motion * Math.sin(theta + leaf.phase + 1.6);
        const len = Math.hypot(lx, ly, lz) || 1;
        const dx = lx / len;
        const dy = ly / len;
        const dz = lz / len;
        const L = leaf.length;
        const raw: V3 = [q[0] + dx * L * 0.52, q[1] + dy * L * 0.52, q[2] + dz * L * 0.52];
        const v = view(raw);
        const rot = Math.atan2(dy + TILT * dz, dx) + 0.22 * motion * Math.sin(theta + leaf.phase + 0.3) * leaf.side;
        put({
          sprite: 'mote', color: leaf.role, x: v[0], y: v[1], z: v[2],
          size: sized(L * 0.25), aspect: 2.6, rot, glow: 0.05,
        });
      }
    },
  });

  // Blossoms: layered petals and a bright heart on a stem, swinging from the garland in three dimensions.
  fx.sim({
    name: 'blossoms',
    init: () => 0,
    step() {},
    draw(_state, pen, t, io) {
      const theta = TAU * t / PERIOD;
      const stemSize = sized(Math.max(0.012, p.vine * 0.34 * k));
      const floorY = io.floor ? io.floor.y : -Infinity;
      const put = (m: Parameters<Pen['mark']>[0]) => {
        if (m.y >= floorY) pen.mark(m);
      };
      for (const b of blossoms) {
        const c = cordRaw(b.s, theta);
        const ax = motion * (0.30 + 0.65 * p.sway) * b.swing * (0.75 + 0.35 * Math.sin(Math.PI * b.s));
        const az = motion * (0.26 + 0.65 * p.breeze) * b.swing;
        const angX = ax * Math.sin(theta + phi0 - 2 * b.s + b.phase) + 0.07 * motion * Math.sin(2 * theta + phi1 + b.phase);
        const angZ = az * Math.sin(theta + phi0 + 1.15 - 2.1 * b.s + b.phase + 0.8) + 0.07 * motion * Math.sin(2 * theta - 1.6 * b.s + phi1);
        const tx = clamp(angX, -0.75, 0.75);
        const tz = clamp(angZ, -0.75, 0.75);
        const dx = b.drop * Math.sin(tx);
        const dz = b.drop * Math.sin(tz);
        const dy = -Math.sqrt(Math.max(0.0004, b.drop * b.drop - dx * dx - dz * dz));
        const raw: V3 = [c[0] + dx, c[1] + dy, c[2] + dz];
        const c0 = view(c);
        const m = view(raw);
        const sx = m[0] - c0[0];
        const sy = m[1] - c0[1];
        const sl = Math.hypot(sx, sy);
        if (sl > 0.012) {
          put({
            sprite: 'disc', color: 'secondary',
            x: (c0[0] + m[0]) * 0.5, y: (c0[1] + m[1]) * 0.5, z: (c0[2] + m[2]) * 0.5,
            size: stemSize, aspect: Math.max(1.2, (sl * 0.68) / stemSize), rot: Math.atan2(sy, sx), glow: 0.03,
          });
        }
        const yaw = b.yaw + motion * 0.18 * Math.sin(theta + phi0 + b.phase + 0.4);
        const pitch = b.pitch + motion * 0.16 * Math.sin(theta + phi1 + b.phase + 1.1);
        const cy = Math.cos(yaw);
        const syaw = Math.sin(yaw);
        const cp = Math.cos(pitch);
        const sp = Math.sin(pitch);
        const X: V3 = [cy, 0, -syaw];
        const Y: V3 = [syaw * sp, cp, cy * sp];
        const Z: V3 = [syaw * cp, -sp, cy * cp];
        const r = b.r;
        if (soft) {
          put({
            sprite: 'glow', color: 'accent', x: m[0], y: m[1], z: m[2] - 0.012 * r,
            size: sized(r * 1.25), alpha: 0.09 + 0.04 * Math.sin(theta + b.phase), glow: 0.8,
          });
        }
        const n = b.n;
        const outerSize = sized(r * 0.33);
        const innerSize = sized(r * 0.22);
        // Two small sepals cup the blossom where it meets its stem.
        for (const side of [-1, 1]) {
          const sp2 = [X[0] * side * 0.62 + Y[0] * 0.42, X[1] * side * 0.62 + Y[1] * 0.42, X[2] * side * 0.62 + Y[2] * 0.42] as V3;
          const rawS: V3 = [raw[0] + sp2[0] * r * 0.55, raw[1] + sp2[1] * r * 0.55, raw[2] + sp2[2] * r * 0.55];
          const v = view(rawS);
          put({
            sprite: 'mote', color: side < 0 ? 'secondary' : 'primary', x: v[0], y: v[1], z: v[2],
            size: sized(r * 0.24), aspect: 2.1, rot: Math.atan2(sp2[1] + TILT * sp2[2], sp2[0]), glow: 0.05,
          });
        }
        for (let j = 0; j < n; j++) {
          const a = TAU * j / n + b.spin + motion * 0.14 * Math.sin(theta + b.petalPhase + 0.7 * j);
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          const px = X[0] * ca + Y[0] * sa;
          const py = X[1] * ca + Y[1] * sa;
          const pz = X[2] * ca + Y[2] * sa;
          const off = r * 0.52;
          const cup = r * 0.1;
          const rawP: V3 = [raw[0] + px * off + Z[0] * cup, raw[1] + py * off + Z[1] * cup, raw[2] + pz * off + Z[2] * cup];
          const v = view(rawP);
          put({
            sprite: 'mote', color: 'accent', x: v[0], y: v[1], z: v[2],
            size: outerSize, aspect: 1.85, rot: Math.atan2(py + TILT * pz, px), glow: 0.14,
          });
        }
        const innerN = Math.max(3, n - 1);
        for (let j = 0; j < innerN; j++) {
          const a = TAU * j / innerN + b.spin + Math.PI / n - motion * 0.1 * Math.sin(theta + b.petalPhase + 0.6 * j);
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          const px = X[0] * ca + Y[0] * sa;
          const py = X[1] * ca + Y[1] * sa;
          const pz = X[2] * ca + Y[2] * sa;
          const off = r * 0.27;
          const cup = r * 0.05;
          const rawP: V3 = [raw[0] + px * off + Z[0] * cup, raw[1] + py * off + Z[1] * cup, raw[2] + pz * off + Z[2] * cup];
          const v = view(rawP);
          put({
            sprite: 'mote', color: 'core', x: v[0], y: v[1], z: v[2],
            size: innerSize, aspect: 1.65, rot: Math.atan2(py + TILT * pz, px), glow: 0.28,
          });
        }
        const hp: V3 = [raw[0] + Z[0] * r * 0.08, raw[1] + Z[1] * r * 0.08, raw[2] + Z[2] * r * 0.08];
        const hv = view(hp);
        put({
          sprite: 'disc', color: 'primary', x: hv[0], y: hv[1], z: hv[2],
          size: sized(r * 0.17), glow: 0.3,
        });
      }
    },
  });

  // Loose petals shaken free of the blossoms drift through the volume around the garland on the breeze.
  const rate = p.drift * (calm ? 0.35 : 1) * Math.min(1.9, Math.max(0.5, fx.intensity));
  fx.field({
    name: 'petals',
    sprite: 'mote',
    rate,
    life: [1.4, 2.0],
    from3d: {
      shape: 'box',
      w: span * 0.75,
      h: Math.max(0.8, sag + 0.6),
      d: bow + 0.6,
      at: [0, -0.15 - sag * 0.25, bow * 0.4],
    },
    dir: 0,
    spread: 2.5,
    speed: [0.12, 0.46],
    gravity: 0.24,
    drag: 0.85,
    gravityZ: 0.04,
    dragZ: 1.1,
    flow: { strength: 0.2, scale: 0.6, scroll: 0.9, z: 0.15 },
    size: [0.055, 0.1],
    aspect: [1.6, 2.4],
    spin: [-2.4, 2.4],
    sizeOver: keys([0, 0.55], [0.18, 1], [0.78, 0.95], [1, 0.45]),
    alphaOver: keys([0, 0], [0.14, 1], [0.82, 1], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.45,
  });

  fx.sound('wind', { loop: true, volume: calm ? 0.06 : 0.12, pitch: 0.85 });
}

export default defineEffect({
  id: 'nature.flower-garland-sway',
  title: 'Flower garlands swaying in a breeze',
  category: 'nature',
  use: 'Hang this looped garland across a garden gate, wedding arch or market stall so clusters of blossoms and leaves sway gently on a leafy string in the breeze.',
  find: {
    en: [
      'flower garlands swaying in breeze',
      'hanging flower garland swaying',
      'blossom garland in the wind',
      'swaying garland of flowers',
      'flower swag on a leafy vine',
      'blossoms swaying in a breeze',
    ],
    zh: ['微风中摇曳的花环', '随风摆动的花串', '悬挂的花环', '花环摇曳', '花藤上的花串摆动'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.5,
  extent: 3,
  extentMax: 4,
  center: [0, -0.3],
  kind: 'cord',
  objects: [],
  params: {
    count: { default: 8, min: 4, max: 15, about: 'Number of blossoms hanging along the garland.' },
    span: { default: 5, min: 3.4, max: 6.6, about: 'Distance between the two anchor points of the garland.' },
    sag: { default: 1.1, min: 0.35, max: 1.8, about: 'Drop from the anchors to the belly of the garland.' },
    bow: { default: 0.85, min: 0.15, max: 1.5, about: 'How far the middle of the garland bows toward the viewer.' },
    sway: { default: 0.38, min: 0, max: 0.8, about: 'Sideways swing of the garland and blossoms; 0 for a still garland.' },
    breeze: { default: 0.7, min: 0.15, max: 1.35, about: 'How far the belly and blossoms swing toward and away from the viewer.' },
    bloom: { default: 0.36, min: 0.22, max: 0.5, about: 'Radius of each open blossom.' },
    petals: { default: 6, min: 4, max: 8, about: 'Petals around each blossom.' },
    drop: { default: 0.26, min: 0.08, max: 0.55, about: 'Length of the stem each blossom hangs below the vine.' },
    leaves: { default: 18, min: 5, max: 26, about: 'Leaf nodes along the garland.' },
    leafSize: { default: 0.44, min: 0.2, max: 0.5, about: 'Length of each leaf.' },
    vine: { default: 0.075, min: 0.045, max: 0.11, about: 'Thickness of the twisted vine.' },
    drift: { default: 18, min: 2, max: 40, about: 'Loose petals drifting on the breeze per second.' },
  },
  variants: {
    bridal: {
      about: 'A deep ivory swag of large pale blossoms and fewer loose petals for a wedding arch.',
      colors: ['#6fbf73', '#2e7d63', '#ffd6e0', '#fffaf0'],
      params: { span: 5.6, sag: 1.55, bloom: 0.46, count: 7, drop: 0.34, petals: 7, drift: 8 },
      speed: 0.8,
    },
    wildGarden: {
      about: 'A dense, brisk garland of many small orange and yellow blossoms tossing in a strong gust.',
      colors: ['#5cbf4a', '#28694f', '#ff8a3c', '#ffe37a'],
      params: { count: 15, bloom: 0.27, petals: 5, leaves: 26, sway: 0.7, breeze: 1.2, drift: 36 },
      speed: 1.25,
    },
    stillMist: {
      about: 'A sparse, slow garland drifting in barely a whisper of air with no loose petals.',
      parts: { petals: { off: true } },
      params: { sway: 0, breeze: 0.2, count: 6, bloom: 0.4, drift: 4 },
      speed: 0.65,
    },
    festoon: {
      about: 'A long festive swag with large scarlet blossoms and a thick twisted vine for a street stall.',
      colors: ['#4fb36b', '#1f6a4f', '#ff4f5e', '#fff0c8'],
      params: { span: 6.2, sag: 1.1, bow: 1.2, bloom: 0.4, vine: 0.095, count: 11, petals: 7 },
      speed: 0.9,
    },
  },
  build: fx => garland(fx, false),
  reduced: fx => garland(fx, true),
});
