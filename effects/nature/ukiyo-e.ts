import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';

type Param = 'length' | 'angle' | 'wave' | 'cutWidth' | 'depth' | 'curls' | 'curlSize' | 'spring' | 'flecks' | 'grain';

/** Seconds the knife takes to run the whole line. */
const RUN = 0.8;
/** Seconds a curl takes to unroll, spring away and thin out. */
const CURL = 0.66;
/** The whole play: the last curl is born by about 0.78 s and ends before it. */
const TOTAL = 1.5;
/** Groups of wood flecks along the line. */
const SITES = 6;

/** How far along the line the knife is, 0..1, at a share of its run: slow into the cut, steady, slow out. */
const sweep = (x: number): number => ease.smooth(clamp01(x));

/** The share of the run at which the knife has reached place `s` of the line (the inverse of `sweep`). */
function reached(s: number): number {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 18; i += 1) {
    const mid = (lo + hi) / 2;
    if (sweep(mid) < s) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export default defineEffect({
  id: 'nature.ukiyo-e',
  title: 'Ukiyo-e woodblock cut',
  category: 'nature',
  kind: 'trace',
  objects: ['knife', 'grain', 'lip'],
  use: 'A carver\'s knife cuts a clean contour into a pale block and throws off springy curls of wood. Play it where the line should begin: a woodblock-print reveal, a drawing-in of an outline, a crafting or engraving moment.',
  find: {
    en: ['ukiyo-e', 'woodblock', 'woodcut', 'knife cut', 'carving', 'wood shavings', 'engraving', 'outline draw', 'chisel', 'japanese print'],
    zh: ['浮世绘', '木刻', '版画', '雕刻', '刻刀', '木屑', '刀痕'],
  },
  events: ['break.wood', 'ui.confirm', 'checkpoint'],
  timing: 'once',
  duration: TOTAL,
  extent: 2.3,
  // The longest line (4 units, tilted and waved) with the largest, farthest-springing curls above it: every parameter at its top together measured about 3.4.
  extentMax: 4.1,
  source: 'ukiyo-e/knife-path',
  params: {
    length: { default: 2.6, min: 1.2, max: 4, about: 'Length of the carved line in units; longer lines throw more curls.' },
    angle: { default: 0.15, min: -0.8, max: 0.8, about: 'Angle of the grain the knife runs along, in radians: 0 is level, positive tilts up to the right.' },
    wave: { default: 0.5, min: 0, max: 1, about: 'How far the line bends from straight: 0 is a ruled line, 1 a flowing S-curve.' },
    cutWidth: { default: 0.12, min: 0.05, max: 0.3, about: 'Width of the dark contour, as a chisel of that width leaves it, in units.' },
    depth: { default: 1, min: 0.3, max: 2, about: 'How deep the cut is: the pale lip of fresh wood beside the line and the thickness of the curls.' },
    curls: { default: 7, min: 2, max: 14, about: 'How many curls of wood the knife lifts along the line. Rounded to a whole number.' },
    curlSize: { default: 1, min: 0.5, max: 1.8, about: 'Radius of each curl of wood.' },
    spring: { default: 1, min: 0.4, max: 1.8, about: 'How far, and how snappily, the curls spring away from the blade.' },
    flecks: { default: 12, min: 0, max: 36, about: 'Tiny chips of wood flicked off the knife, shared over six places along the line; 0 for none.' },
    grain: { default: 5, min: 2, max: 10, about: 'How many pale growth lines of the wood show along the cut. Rounded to a whole number.' },
  },
  variants: {
    chisel: {
      about: 'A broad chisel: a thick line and a few big, heavy curls with a spray of chips.',
      params: { cutWidth: 0.28, depth: 1.8, curls: 4, curlSize: 1.7, flecks: 30 },
    },
    engraver: {
      about: 'A fine engraving point: a hair-thin line shedding many tiny curls, with no chips.',
      speed: 1.2, params: { cutWidth: 0.05, depth: 0.4, curls: 14, curlSize: 0.55, flecks: 0, wave: 0.8 },
    },
    vermilion: {
      about: 'A vermilion keyblock cut: red lines and warm cinnabar curls on pale wood.',
      colors: ['#c8321f', '#7a1710', '#ffcf9a', '#fff0d6'], params: { grain: 8 },
    },
    indigo: {
      about: 'An indigo-dyed cut: a deep blue contour with pale blue-white shavings and fewer growth lines.',
      colors: ['#233f8f', '#0e1c4d', '#9bbcff', '#e6eeff'], params: { grain: 3, curls: 9 },
    },
    slow: {
      about: 'A patient, careful stroke: a slow knife on a ruled line, with the curls unrolling lazily.',
      speed: 0.55, params: { wave: 0, spring: 0.6, flecks: 4 },
    },
    leap: {
      about: 'A hard strike: the curls fly far from the block and the line tilts steeply upward.',
      params: { spring: 1.8, angle: 0.6, curls: 10, flecks: 24 }, parts: { grain: { off: true } },
    },
    paperPeel: {
      about: 'Ivory strips peel off a wooden edge and curl into loose rolls as they drop.',
      colors: ['#794125', '#bc8046', '#ddbc8a', '#fffdf4'],
      speed: 0.68, glow: 0, scale: 0.83,
      params: { length: 3.8, angle: 0, wave: 0.08, cutWidth: 0.2, depth: 1.8, curls: 3, curlSize: 1.52, spring: 1.22, flecks: 0, grain: 4 },
      parts: {
        knife: { off: true }, grain: { offset: [0, 0.7], size: 1.7 },
        curls: { rotation: Math.PI }, contour: { rotation: Math.PI }, lip: { rotation: Math.PI },
      },
    },
  },
  build(fx) {
    const L = fx.p.length;
    const w = fx.p.cutWidth;
    const depth = fx.p.depth;
    const n = Math.max(1, Math.round(fx.p.curls * Math.sqrt(fx.intensity)));
    const cs = Math.cos(fx.p.angle);
    const sn = Math.sin(fx.p.angle);
    const soft = fx.look.edge > 0.2;

    // Depth profile of the curved wood surface along the grain: gives the cut and block relief in 3D without altering the 2D projection.
    const blockZ = (s: number): number =>
      (0.24 + 0.14 * fx.p.wave) * Math.sin(s * Math.PI * 1.35 - 0.35) - 0.06 * Math.cos(s * Math.PI);

    // The line the knife follows: a gentle S across the curved block, tilted to the grain. Place s runs 0..1.
    const base = (s: number): Vec3 => {
      const x = (s - 0.5) * L;
      const y = fx.p.wave * L * 0.16 * Math.sin(s * TAU * 0.9 + 0.5);
      return [x * cs - y * sn, x * sn + y * cs, blockZ(s)];
    };
    /** The line's direction at s in the block plane, as a unit vector. */
    const tangent = (s: number): Vec2 => {
      const a = base(Math.max(0, s - 0.01));
      const b = base(Math.min(1, s + 0.01));
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const m = Math.hypot(dx, dy) || 1;
      return [dx / m, dy / m];
    };
    /** The side the wood is shaved off to: the upper side of the line. */
    const side = (s: number): Vec2 => {
      const t = tangent(s);
      return t[0] >= 0 ? [-t[1], t[0]] : [t[1], -t[0]];
    };
    /** The line pushed to its shaved side by `out` units, and raised off the block by `liftZ`. */
    const offset = (out: number, liftZ = 0) => (s: number): Vec3 => {
      const p = base(s);
      const q = side(s);
      return [p[0] + q[0] * out, p[1] + q[1] * out, p[2] + liftZ];
    };

    // How far along the line the knife is, over a layer of `dur` seconds that starts with the knife.
    const knifeAt = (dur: number) => (u: number): number => sweep((u * dur) / RUN);
    // The line is rubbed away from its first end to its last over its final 0.45 s, thinning as it goes.
    const rubOut = (dur: number) => keys([0, 0], [1 - 0.5 / dur, 0], [1, 1]);

    // The grain of the block: pale growth lines running along the cut, drawn first, under everything.
    const lines = Math.round(fx.p.grain);
    const gw = soft ? 0.07 : 0.1;
    for (let k = 0; k < lines; k += 1) {
      const o = (k - (lines - 1) / 2) * (0.26 + 0.02 * L);
      const phase = fx.rand.range(0, TAU);
      const bend = fx.rand.range(0.04, 0.1);
      fx.ribbon({
        name: 'grain', at: 0.03 * k, dur: TOTAL - 0.03 * k,
        path: (s) => {
          const x = (s - 0.5) * (L * 1.15 + 0.6);
          const y = o + bend * Math.sin(s * 6 + phase);
          const z = blockZ(x / L + 0.5) - 0.08 - 0.04 * o * o + bend * 0.35 * Math.cos(s * 5 + phase);
          return [x * cs - y * sn, x * sn + y * cs, z];
        },
        head: (u) => ease.outCubic(clamp01((u * (TOTAL - 0.03 * k)) / 0.35)),
        tail: rubOut(TOTAL - 0.03 * k), width: keys([0, gw], [0.8, gw], [1, gw * 0.6]),
        taper: (s) => Math.min(1, 0.3 + s * 3) * Math.min(1, 0.3 + (1 - s) * 3),
        color: soft ? ['secondary', 'secondary', 'accent'] : 'secondary', alpha: 0.55, glow: 0.2, segments: 10,
      });
    }

    // The pale lip of fresh wood along the shaved side of the cut.
    const lipW = 0.05 + 0.07 * depth;
    fx.ribbon({
      name: 'lip', dur: TOTAL, path: offset(w * 0.5 + lipW * 0.5, 0.07 * depth), head: (u) => Math.max(0, knifeAt(TOTAL)(u) - 0.015),
      tail: rubOut(TOTAL), width: keys([0, lipW], [0.8, lipW], [1, lipW * 0.5]),
      color: ['core', 'accent'], alpha: 0.9, glow: 0.6, segments: 20,
    });

    // The contour itself: the dark line the knife leaves behind it.
    fx.ribbon({
      name: 'contour', dur: TOTAL, path: base, head: knifeAt(TOTAL), tail: rubOut(TOTAL),
      width: keys([0, w], [0.8, w], [1, w * 0.6]), taper: (s) => Math.min(1, 0.2 + s * 4),
      color: soft ? ['secondary', 'primary', 'primary'] : 'primary', alpha: 1, glow: 0.8, segments: 24,
    });

    // The knife: a short bright blade riding the head of the line, angled up out of the cut toward the viewer.
    const KNIFE = RUN + 0.12;
    const kHead = knifeAt(KNIFE);
    const kLen = 0.07;
    fx.ribbon({
      name: 'knife', dur: KNIFE,
      path: (s, u) => {
        const p = base(s);
        const back = clamp01((kHead(u) - s) / kLen);
        return [p[0], p[1], p[2] + 0.03 + back * (0.28 + 0.08 * depth)];
      },
      head: kHead,
      tail: (u) => {
        const done = clamp01((u * KNIFE - RUN) / (KNIFE - RUN));
        return Math.max(0, kHead(u) - kLen) + done * Math.min(kLen, 1 - Math.max(0, kHead(u) - kLen));
      },
      width: 0.14 + w * 0.9, taper: (s) => (1 - s ** 3) * (0.45 + 0.55 * Math.min(1, s * 5)),
      color: ['accent', 'core'], alpha: 1, glow: 1, segments: 10,
    });

    // The curls of wood: each lifts off at the place the blade has just passed, unrolls into a 3D coil, springs away
    // and thins out.
    for (let i = 0; i < n; i += 1) {
      const s = lerp(0.1, 0.94, (i + fx.rand.range(0.1, 0.9)) / n);
      const born = RUN * reached(s);
      const R = 0.3 * fx.p.curlSize * fx.rand.range(0.8, 1.2);
      const turns = fx.rand.range(1.15, 1.7);
      const dir = fx.rand.sign();
      const zDir = fx.rand.sign();
      const yaw = fx.rand.range(0.35, 0.75);
      const zTilt = zDir * fx.rand.range(0.3, 0.65);
      const pitch = zDir * R * fx.rand.range(0.35, 0.68);
      const lean = fx.rand.range(-0.5, 0.9);
      const P = base(s);
      const T = tangent(s);
      const N = side(s);
      const phiN = Math.atan2(N[1], N[0]);
      const fling = fx.p.spring * (0.3 + R * 1.1);
      const dur = Math.min(CURL, TOTAL - born);
      const cw = (0.08 + 0.05 * depth) * (0.8 + 0.4 * fx.p.curlSize);
      fx.ribbon({
        name: 'curls', at: born, dur,
        path: (q, u) => {
          const e = clamp01(u * (dur / CURL));
          const phi = phiN - Math.PI + dir * (q * turns * TAU + e * 1.6);
          const rho = R * (1 - 0.72 * q);
          // The coil's centre sits one radius off the cut, so the coil's first end is on it; it then springs away.
          const lift = ease.outBack(e) * fling;
          const attach = clamp01(q * 3);
          const cx = P[0] + N[0] * (R + lift) + T[0] * lean * lift;
          const cy = P[1] + N[1] * (R + lift) + T[1] * lean * lift;
          const cz = P[2] + attach * (zDir * yaw * (0.12 + lift * 0.7) + zTilt * rho * Math.cos(phi - phiN))
            + pitch * q * (0.5 + 0.7 * e);
          return [cx + rho * Math.cos(phi), cy + rho * Math.sin(phi), cz];
        },
        head: (u) => ease.outCubic(clamp01((u * dur) / 0.26)),
        tail: keys([0, 0], [0.55, 0], [1, 1]),
        width: keys([0, cw], [0.7, cw], [1, cw * 0.4]), taper: (q) => Math.min(1, 0.25 + q * 3.5) * (0.55 + 0.45 * (1 - q)),
        color: ['accent', 'core'], alpha: 1, glow: 0.5, segments: 18,
      });
    }

    // Chips of wood flicked off the blade, in groups along the line.
    const per = (fx.p.flecks * fx.intensity) / SITES;
    if (per > 0) {
      for (let k = 0; k < SITES; k += 1) {
        const s = lerp(0.12, 0.9, k / (SITES - 1));
        const P = base(s);
        const N = side(s);
        fx.sprites({
          name: 'flecks', sprite: 'shard', at: RUN * reached(s), count: per, emit: 0.06, life: [0.3, 0.55],
          from: { shape: 'point', at: [P[0], P[1]] }, dir: Math.atan2(N[1], N[0]), spread: 1.3, speed: [1.6, 4.2],
          gravity: 7, drag: 1.6, size: [0.055, 0.1], sizeOver: keys([0, 1], [0.7, 0.8], [1, 0]),
          rot: [0, TAU], spin: [-9, 9], color: ['accent', 'core', 'secondary'], glow: 0.4,
          depthOffset: (p) => P[2] + (p.r[3] - 0.5) * 1.4 * p.u + 0.25 * p.u,
        });
      }
    }

    fx.sound('sweep', { volume: 0.6 });
    fx.sound('pop', { at: 0.3, volume: 0.35 });
  },
});
