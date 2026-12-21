import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';

type Param =
  | 'radius' | 'width' | 'twist' | 'split' | 'open' | 'flutter'
  | 'scraps' | 'scrapSize' | 'fibers' | 'dust' | 'splitAt';

const DURATION = 1.9;

const smooth = (t: number): number => {
  const a = clamp01(t);
  return a * a * (3 - 2 * a);
};

/** Everything the 3D loop, its split and its torn paper share. */
interface Settings {
  R: number;
  W: number;
  twist: number;
  phase: number;
  tiltX: number;
  split: number;
  open: number;
  flutter: number;
  calm: boolean;
  yaw0: number;
  driftPhase: number;
  asym: number;
  splitT: number;
  remain: number;
  duration: number;
}

interface Pose {
  t: number;
  sp: number;
  spr: number;
  pre: number;
  gap: number;
  pinch: number;
  roll: number;
  yaw: number;
  cx: number;
  cy: number;
  cz: number;
  env: number;
}

/** One half (h = -1 left, +1 right) of the twisted loop at layer time u. */
function poseAt(c: Settings, h: number, u: number): Pose {
  const t = clamp01(u) * c.duration;
  const sp = clamp01((t - c.splitT) / (c.remain * 0.52));
  const spr = ease.outCubic(sp);
  const pre = smooth(clamp01(t / c.splitT));
  const after = 1 - sp;
  const gap = c.open * 0.6 * spr;
  const pinch = 1 - 0.055 * pre * after;
  const strain = c.calm ? 0 : 0.045 * Math.sin(t * 9 + c.phase) * pre * after;
  const roll = -h * (0.14 + 0.34 * c.open) * spr + strain;
  const yaw = c.yaw0 + h * 0.18 * spr + 0.16 * (t / c.duration);
  const sep = c.split;
  const cx = h * sep * (0.62 + 0.38 * c.open) * spr + c.asym * 0.1 * sep * spr;
  const cy = -0.16 * sep * spr * (0.45 + 0.55 * sp) + 0.035 * c.R * Math.sin(t * 5.2 + c.phase) * after
    + 0.05 * c.R * Math.sin(c.driftPhase + t * 3.6) * spr;
  const cz = h * 0.14 * sep * spr;
  const env = (c.calm ? 0.18 : 1) * c.flutter * c.R * 0.24 * spr;
  return { t, sp, spr, pre, gap, pinch, roll, yaw, cx, cy, cz, env };
}

/** The 3D paper band of one half at s (0..1 along the half), projected into the effect plane. */
function halfPoint(c: Settings, h: number, s: number, u: number): Vec3 {
  const p = poseAt(c, h, u);
  const a0 = h > 0 ? -Math.PI / 2 + p.gap : Math.PI / 2 + p.gap;
  const a1 = h > 0 ? Math.PI / 2 - p.gap : 3 * Math.PI / 2 - p.gap;
  const a = a0 + (a1 - a0) * s;
  const ct = Math.cos(c.tiltX), st = Math.sin(c.tiltX);
  const ca = Math.cos(a), sa = Math.sin(a);
  const r2 = c.R * p.pinch * (1 + 0.48 * c.open * p.spr);
  // Radial normal n and plane binormal b of the tilted loop.
  const nx = ca, ny = sa * ct, nz = sa * st;
  const by = -st, bz = ct;
  const endW = 0.32 + 0.68 * (2 * s - 1) * (2 * s - 1);
  const shiver = c.calm ? 0 : 0.035 * c.R * Math.sin(a * 2.2 + c.phase + p.t * 9.5) * p.pre * (1 - p.sp);
  const fl = p.env * endW * (Math.sin(a * 3.6 + c.phase + p.t * 9.5)
    + 0.42 * Math.sin(a * 7.1 + c.driftPhase + p.t * 13.5));
  const disp = shiver + fl;
  const swayX = p.env * 0.35 * Math.sin(p.t * 5.3 + c.driftPhase) * h;
  const swayY = p.env * 0.55 * Math.sin(p.t * 4.6 + c.phase * 1.3 + h * 1.1);
  const x = r2 * ca + nx * disp;
  const y = r2 * sa * ct + ny * disp + by * 0.34 * fl;
  const z = r2 * sa * st + nz * disp + bz * 0.34 * fl;
  // Roll about z, then turn about y for real depth in the loop and the parting halves.
  const cr = Math.cos(p.roll), sr = Math.sin(p.roll);
  const x1 = x * cr - y * sr;
  const y1 = x * sr + y * cr;
  const cyaw = Math.cos(p.yaw), syaw = Math.sin(p.yaw);
  const x2 = x1 * cyaw + z * syaw;
  const z2 = -x1 * syaw + z * cyaw;
  return [x2 + p.cx + swayX, y1 + p.cy + swayY, z2 + p.cz];
}

function draw(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { radius, width, twist, split, open, flutter, scraps, scrapSize, fibers, dust, splitAt } =
      fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const D = DURATION;
    const splitT = D * splitAt;
    const remain = D - splitT;
    // Twist folds sit near the outer sides (a = 0 and pi) so the broad faces lie at the taped joins.
    const phase = Math.PI / 2 + fx.rand.range(-0.3, 0.3);
    const tiltX = 0.34 + fx.rand.next() * 0.2;
    const yaw0 = (fx.rand.next() - 0.5) * 0.5;
    const driftPhase = fx.rand.next() * TAU;
    const asym = fx.rand.next() * 2 - 1;
    const c: Settings = {
      R: radius * k, W: width * k, twist, phase, tiltX, split: split * k,
      open, flutter, calm, yaw0, driftPhase, asym, splitT, remain, duration: D,
    };

    const appear = (t: number): number => smooth(clamp01(0.55 + t / 0.12));
    const leave = (t: number): number => smooth(clamp01((t - (D - 0.46)) / 0.22));
    const bandW = (u: number): number => {
      const t = clamp01(u) * D;
      return c.W * appear(t) * (1 - leave(t));
    };
    const SELV  = 1.18;
    const fade = (u: number): number => 1 - smooth(clamp01((clamp01(u) * D - (D - 0.3)) / 0.2));

    // The twisted loop: two halves, each a folded ribbon with a bright paper edge and torn end caps.
    for (const h of [-1, 1] as const) {
      const half = (s: number, u: number): Vec2 => {
        const p = halfPoint(c, h, s, u);
        return [p[0], p[1]];
      };
      const restAngle = (s: number): number => (h > 0 ? -Math.PI / 2 : Math.PI / 2) + Math.PI * s;
      const phiAt = (s: number): number => twist * 0.5 * restAngle(s) + phase;
      const taper = (s: number): number => 0.16 + 0.84 * Math.abs(Math.cos(phiAt(s)));
      const stops: Role[] = [];
      const nStops = 25;
      for (let i = 0; i < nStops; i += 1) {
        const v = Math.cos(phiAt(i / (nStops - 1)));
        stops.push(Math.abs(v) < 0.3 ? 'accent' : v > 0 ? 'primary' : 'secondary');
      }
      fx.ribbon({
        name: 'loop', dur: D, segments: 44, path: half, width: u => bandW(u) * SELV, taper,
        color: 'core', alpha: fade, glow: 0.08,
      });
      fx.ribbon({
        name: 'loop', dur: D, segments: 44, path: half, width: bandW, taper, color: stops, alpha: fade, glow: 0.04,
      });
      for (const end of [0, 1] as const) {
        const capPath = (s: number, u: number): Vec2 => {
          const a = half(end, u);
          const b = half(end === 0 ? 0.02 : 0.98, u);
          const dx = b[0] - a[0], dy = b[1] - a[1];
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len, ny = dx / len;
          const hl = 0.5 * bandW(u) * SELV * taper(end);
          const o = (2 * s - 1) * hl;
          return [a[0] + nx * o, a[1] + ny * o];
        };
        fx.ribbon({
          name: 'seam', dur: D, segments: 2, path: capPath,
          width: u => c.W * 0.2 * appear(clamp01(u) * D) * (1 - leave(clamp01(u) * D)),
          taper: () => 1, color: ['accent', 'core', 'accent'], alpha: fade, glow: 0.1,
        });
      }
    }

    // Where the two torn joins sit at the split, in the loop's own space.
    const splitU = splitT / D;
    const top = halfPoint(c, 1, 1, splitU);
    const bottom = halfPoint(c, 1, 0, splitU);
    const flashDur = Math.min(0.28, remain * 0.5);

    // A crisp white paper snap at each torn join, riding the end it parted.
    for (const end of [0, 1] as const) {
      fx.shape(burst, {
        name: 'seam', at: splitT, dur: flashDur,
        pos: u => {
          const p = halfPoint(c, 1, end, (splitT + u * flashDur) / D);
          return [p[0], p[1]];
        },
        size: u => c.R * (0.42 + 0.2 * open) * Math.sin(Math.PI * u) ** 0.75,
        rot: u => (end === 0 ? -1 : 1) * (0.25 + 0.7 * u),
        color: 'core', color2: 'accent',
        alpha: u => 0.92 * Math.sin(Math.PI * u) ** 0.4,
        p: { radius: 0.82, spikes: 7, sharp: 1.5, inner: 0.14, jitter: 0.55 },
        glow: 0.5,
      });
    }

    const emitSide = (at: Vec3, dir: number, weight: number): void => {
      const nScrap = Math.max(1, Math.round(scraps * fx.intensity * weight));
      fx.sprites({
        name: 'scraps', at: splitT, sprite: 'shard', count: nScrap,
        life: [Math.min(remain * 0.5, 0.58), Math.min(remain * 0.8, 0.76)],
        from: { shape: 'point', at: [at[0], at[1]] },
        dir, spread: 2.7, speed: [1 * k, 2.4 * k], gravity: 2.2, drag: 1.6,
        flight: { from3d: { shape: 'sphere', at, r: c.R * 0.14 + c.W * 0.32 }, tilt: 0.5, dragZ: 1.6, flowZ: 0.3 },
        size: [scrapSize * k * 0.55, scrapSize * k * 1.35], aspect: [1, 1.85],
        rot: [-Math.PI, Math.PI], spin: [-9, 9], sizeOver: u => 1 - u * u * u,
        alphaOver: u => 1 - ease.smooth(clamp01((u - 0.6) / 0.4)),
        color: ['core', 'primary', 'accent', 'secondary'], glow: 0.05,
      });
      const nFiber = Math.max(1, Math.round(fibers * fx.intensity * weight));
      fx.sprites({
        name: 'fibers', at: splitT, sprite: 'spark', count: nFiber,
        life: [Math.min(remain * 0.3, 0.36), Math.min(remain * 0.5, 0.6)],
        from: { shape: 'point', at: [at[0], at[1]] },
        dir, spread: 2.9, speed: [1.8 * k, 4.2 * k], gravity: 2.2, drag: 2.4,
        flight: { from3d: { shape: 'sphere', at, r: c.R * 0.16 + c.W * 0.2 }, tilt: 0.55, dragZ: 2.1, flowZ: 0.25 },
        size: [0.03 * k, 0.07 * k], aspect: [2.6, 5.4], velocityStretch: { amount: 0.55, max: 4 },
        rot: [-Math.PI, Math.PI], spin: [-5, 5], sizeOver: u => 1 - u * u,
        alphaOver: u => 1 - ease.smooth(clamp01((u - 0.5) / 0.5)),
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.16,
      });
      const nDust = Math.max(1, Math.round(dust * fx.intensity * weight));
      fx.field({
        name: 'dust', at: splitT, sprite: 'mote', count: nDust,
        life: [Math.min(remain * 0.42, 0.5), Math.min(remain * 0.68, 0.78)],
        from: { shape: 'point', at: [at[0], at[1]] },
        from3d: { shape: 'box', at, w: c.W * 1.4, h: c.W * 1.4, d: c.W * 2.2 },
        dir, spread: 2.9, tilt: 0.6, dragZ: 1.6,
        speed: [0.4 * k, 1.6 * k], gravity: 1.8, drag: 1.6, flow: { strength: 0.14, scale: 0.5, scroll: 0.8 },
        size: [0.022 * k, 0.052 * k], aspect: [1.3, 3], spin: [-8, 8],
        sizeOver: u => 1 - u, alphaOver: u => 1 - ease.smooth(clamp01((u - 0.45) / 0.55)),
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.2,
      });
    };
    emitSide(top, Math.PI / 2, 0.5 + 0.07 * asym);
    emitSide(bottom, -Math.PI / 2, 0.5 - 0.07 * asym);

    fx.feel({ at: splitT, shake: 0.07 });
    fx.sound('whoosh', { at: splitT * 0.94, volume: 0.28, pitch: 1.5 });
    fx.sound('slash', { at: splitT, volume: 0.24, pitch: 1.72 });
    fx.sound('pop', { at: splitT + 0.02, volume: 0.16, pitch: 1.3 });
  };
}

export default defineEffect({
  id: 'destruction.twisted-paper-loop-split',
  title: 'Twisted paper loop splitting',
  category: 'destruction',
  use: 'Place at the centre of a twisted paper loop when its taped join tears and the loop springs apart into two curling strips.',
  find: {
    en: ['twisted paper loop splitting', 'paper loop tearing apart', 'twisted paper ring snaps', 'paper band uncurls into halves', 'torn paper loop'],
    zh: ['扭纸环裂开', '纸环撕裂', '扭曲纸带断开', '纸圈分成两半'],
  },
  events: ['hit.light', 'hit.heavy'],
  timing: 'once', duration: DURATION,
  extent: 2.6, extentMax: 3.2,
  kind: 'peel', objects: [],
  params: {
    radius: { default: 1.05, min: 0.82, max: 1.42, about: 'Radius of the twisted loop in units.' },
    width: { default: 0.42, min: 0.26, max: 0.6, about: 'Breadth of the paper band facing the viewer.' },
    twist: { default: 2, min: 1, max: 4, about: 'Half-turns of twist around the loop.' },
    split: { default: 0.9, min: 0.4, max: 1.15, about: 'Distance the two halves pull apart in units.' },
    open: { default: 0.5, min: 0.2, max: 0.9, about: 'How wide the torn ends gape as the loop opens.' },
    flutter: { default: 0.55, min: 0.2, max: 1.05, about: 'Wave amplitude of the loose strips after the split.' },
    scraps: { default: 16, min: 6, max: 28, about: 'Number of torn paper scraps flung from the joins.' },
    scrapSize: { default: 0.11, min: 0.06, max: 0.18, about: 'Size of each torn scrap in units.' },
    fibers: { default: 12, min: 4, max: 22, about: 'Number of loose paper fibers whipping from the tear.' },
    dust: { default: 24, min: 8, max: 44, about: 'Number of fine paper dust motes in the burst.' },
    splitAt: { default: 0.3, min: 0.16, max: 0.48, about: 'Fraction of the play before the loop tears.' },
  },
  variants: {
    confetti: {
      about: 'The loop bursts open early into a wide shower of many small paper scraps.',
      params: { split: 0.92, open: 0.78, scraps: 28, scrapSize: 0.085, fibers: 20, dust: 40, splitAt: 0.22, flutter: 0.85 },
      speed: 1.08,
    },
    slowTear: {
      about: 'A large slow loop parts late and drifts apart gently with only a few scraps.',
      params: { radius: 1.36, width: 0.58, twist: 1.2, split: 0.42, open: 0.28, flutter: 0.24, scraps: 7, fibers: 5, dust: 10, splitAt: 0.42 },
      speed: 0.86, colors: ['#f3e2c2', '#b07a4e', '#fff8e6'],
    },
    ribbonCurl: {
      about: 'A tight double-twisted band curls inward with long trailing fibers in soft violet paper.',
      params: { radius: 0.92, width: 0.34, twist: 3.6, open: 0.7, flutter: 0.95, split: 0.55, scraps: 12, scrapSize: 0.14, fibers: 22 },
      colors: ['#c9a8ff', '#5b3aa8', '#ffe27a', '#fff3c9'],
    },
    stretchFray: {
      about: 'The broad paper handles pull taut and stretch wide, shedding long fibres as they fray under the load.',
      params: { radius: 1.26, width: 0.58, twist: 1.2, split: 0.92, open: 0.9, flutter: 1.05, scraps: 6, scrapSize: 0.06, fibers: 22, dust: 42, splitAt: 0.46 },
      stretch: [1.24, 0.86],
      speed: 0.82,
      density: 1.4,
      particleSize: 1.15,
      colors: ['#e2b171', '#8e5628', '#fff0cf'],
    },
  },
  build: draw(false),
  reduced: draw(true),
});
