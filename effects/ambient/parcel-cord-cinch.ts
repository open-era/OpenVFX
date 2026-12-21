import { clamp01, defineEffect, ease, fall } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { parcelBow, parcelBox, parcelCord } from '../../shapes/parcel-cinch.ts';

const DURATION = 1.6;
// Parcel geometry in the shapes' uv space; the same numbers size the layers, place the bow and pin the cords.
const S = 1.55;
const W = 0.68;
const BOTTOM = 0.80;
const TOP = 0.30;
const BACK = 0.78;
const TOPW = 0.50;
const CY = -0.25;
const PINCH_W = 0.19;
const PINCH_V = 0.11;
const YC = 0.5 * (TOP - BOTTOM);
const HF = 0.5 * (TOP + BOTTOM);

type Param = 'slack' | 'squeeze' | 'cordWidth' | 'twist' | 'pullTime' | 'bowSize' | 'tailDrop' | 'glints' | 'flecks';

// Points along the cords and the knot where sparkles catch once the cord is tight, in parcel uv.
const GLINT_POINTS: readonly (readonly [number, number])[] = [
  [-0.52, CY], [-0.34, CY], [0.34, CY], [0.52, CY],
  [0.0, -0.68], [0.0, -0.48], [0.0, -0.06], [0.0, 0.14],
  [0.0, 0.42], [0.0, 0.60], [-0.20, CY + 0.02], [0.20, CY + 0.02], [0.0, CY + 0.03],
];

function makeBuild(calm: boolean) {
  return function build(fx: Fx<Param>): void {
    const { slack, squeeze, cordWidth, twist, pullTime, bowSize, tailDrop, glints, flecks } =
      fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const lean = fx.rand.range(-0.10, 0.10);

    // Appear quickly, pull the slack out, flash and fleck when the cords lock, hold, then shrink clean away.
    const intro = 0.10;
    const lockU = intro + pullTime;
    const exitA = 0.83;
    const exitB = 0.955;
    const lock = lockU * DURATION;
    const enter = (u: number) => (calm ? 1 : ease.outCubic(clamp01((u - 0.012) / (intro - 0.012))));
    const exit = (u: number) => 1 - ease.inCubic(clamp01((u - exitA) / (exitB - exitA)));
    const scaleU = (u: number) => enter(u) * exit(u);
    const pull = (u: number) => (calm
      ? 0.90 + 0.10 * ease.smooth(clamp01(u / 0.30))
      : ease.inOut(clamp01((u - intro) / pullTime)));
    const loose = (u: number) => (calm ? 0 : 1 - pull(u));
    const sagUv = (u: number) => slack * loose(u);
    const sq = (u: number) => squeeze * pull(u);
    const pinchedW = (u: number) => W / (1 + PINCH_W * sq(u));
    const frontSpan = (u: number) => HF / (1 + PINCH_V * sq(u));
    const yEndU = (u: number) => YC - frontSpan(u);
    const yTopU = (u: number) => YC + frontSpan(u);
    const yBackU = (u: number) => BACK - 0.05 * sq(u) + 0.12 * sagUv(u);
    // Where the two cords cross on the front face: the bow rides this point from loose sag to tight centre.
    const crossUv = (u: number): readonly [number, number] => {
      const l = sagUv(u);
      const yC = CY - l;
      const ye = yEndU(u);
      const yb = yBackU(u);
      const t = clamp01((yC - ye) / Math.max(0.05, yb - ye));
      return [l * 1.4 * Math.sin(Math.PI * t), yC];
    };

    // The wrapped parcel.
    fx.shape(parcelBox, {
      name: 'parcel', size: (u) => S * k * scaleU(u),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { squeeze: sq, w: W, bottom: BOTTOM, top: TOP, back: BACK, topW: TOPW, cy: CY },
    });

    // The two loops of braided cord: across the front, then down the front and over the lid.
    fx.shape(parcelCord, {
      name: 'cord', size: (u) => S * k * scaleU(u),
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { orient: 0, thick: cordWidth, lay: twist, sag: sagUv, cy: CY, halfSpan: pinchedW,
        yEnd: -BOTTOM, yTop: TOP, yBack: BACK },
    });
    fx.shape(parcelCord, {
      name: 'cord', size: (u) => S * k * scaleU(u),
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { orient: 1, thick: cordWidth, lay: twist, sag: sagUv, cy: CY, halfSpan: W,
        yEnd: yEndU, yTop: yTopU, yBack: yBackU },
    });

    // The bow tied over the crossing, drooping loose then pulled tight and small.
    fx.shape(parcelBow, {
      name: 'knot', dur: DURATION,
      pos: (u) => { const c = crossUv(u); return [c[0] * S * k * scaleU(u), c[1] * S * k * scaleU(u)] as Vec2; },
      size: (u) => bowSize * k * scaleU(u),
      rot: lean,
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: {
        band: cordWidth * 1.4,
        earLen: (u) => 0.34 + 0.14 * loose(u),
        earWid: (u) => 0.22 + 0.09 * loose(u),
        earOut: (u) => 0.36 + 0.06 * loose(u),
        tilt: (u) => 0.20 - 0.58 * loose(u),
        tailLen: (u) => (0.33 + 0.23 * loose(u)) * tailDrop,
        tailOut: (u) => (0.44 + 0.22 * loose(u)) * (0.85 + 0.15 * tailDrop),
        knotW: (u) => 0.16 + 0.025 * loose(u),
        knotH: (u) => 0.14 + 0.02 * loose(u),
      },
    });

    // Sparkles catching along the tightened cord and the knot.
    const tight = crossUv(1);
    const gn = Math.max(2, Math.round(glints * (calm ? 0.65 : 1)));
    const order = Math.floor(fx.rand.range(0, GLINT_POINTS.length));
    for (let i = 0; i < gn; i += 1) {
      const spot = GLINT_POINTS[(order + Math.floor((i * GLINT_POINTS.length) / gn)) % GLINT_POINTS.length] as readonly [number, number];
      const gx = spot[0] + fx.rand.range(-0.025, 0.025);
      const gy = spot[1] + fx.rand.range(-0.025, 0.025);
      const dist = Math.min(1.4, Math.hypot(gx - tight[0], gy - tight[1]) / 0.95);
      const peak = calm
        ? 0.16 + 0.42 * dist + fx.rand.range(0, 0.018)
        : lockU + 0.012 + 0.075 * dist + fx.rand.range(0, 0.018);
      const half = calm ? 0.12 : 0.07;
      const gs = (0.30 + 0.16 * (1 - 0.5 * dist)) * k * fx.rand.range(0.8, 1.2) * (calm ? 0.85 : 1);
      const rot = fx.rand.range(-0.6, 0.6);
      const win = (u: number): number => {
        const d = Math.abs(u - peak) / half;
        if (d >= 1) return 0;
        const s = 1 - d;
        return s * s * (3 - 2 * s);
      };
      fx.shape(burst, {
        name: 'glints', dur: DURATION,
        pos: (u) => [gx * S * k * scaleU(u), gy * S * k * scaleU(u)] as Vec2,
        size: (u) => gs * win(u),
        rot,
        color: 'core', color2: 'accent', glow: 0.5,
        p: { spikes: 4, inner: 0.16, jitter: 0, sharp: 2.2, radius: 0.92 },
      });
    }

    // Paper flecks and dust motes squeezed out from the parcel as it cinches.
    const fl = Math.max(1, Math.round(flecks * (calm ? 0.35 : 1) * fx.intensity));
    const dust = Math.max(1, Math.round(flecks * (calm ? 0.30 : 0.8) * fx.intensity));
    const burstAt = calm ? 0.05 : Math.max(0.02, lock - 0.03);
    fx.sprites({
      name: 'flecks', sprite: 'shard', count: fl, at: burstAt, emit: calm ? 0.10 : 0.055,
      life: calm ? [0.36, 0.56] : [0.26, 0.42], from: { shape: 'ring', r: 1.02 * k }, spread: 0.55,
      speed: calm ? [0.3, 0.8] : [1.3, 3.0], gravity: calm ? 2.4 : 5.5, drag: 2.2,
      size: [0.06, 0.11], sizeOver: fall(0.2), aspect: [1.1, 2.0], rot: 'velocity', spin: [-7, 7],
      color: ['accent', 'primary', 'secondary'], glow: 0,
    });
    fx.sprites({
      name: 'flecks', sprite: 'mote', count: dust, at: burstAt, emit: calm ? 0.12 : 0.06,
      life: calm ? [0.4, 0.6] : [0.30, 0.44], from: { shape: 'ring', r: 1.06 * k }, spread: 0.7,
      speed: calm ? [0.25, 0.65] : [0.9, 2.0], gravity: calm ? 1.6 : 3.2, drag: 2.6,
      size: [0.05, 0.09], sizeOver: fall(0.15),
      color: ['primary', 'accent', 'secondary'], glow: 0,
    });

    fx.feel({ at: lock, shake: calm ? 0.03 : 0.06, zoom: calm ? 0 : 0.012 });
    fx.sound('sweep', { at: calm ? 0.02 : intro * DURATION, pitch: 1.25, volume: 0.35 });
    fx.sound('pop', { at: lock, pitch: 1.1, volume: 0.5 });
    fx.sound('chime', { at: lock + 0.05, pitch: 1.6, volume: 0.22 });
  };
}

export default defineEffect({
  id: 'ambient.parcel-cord-cinch',
  title: 'Cord cinching around a parcel',
  category: 'ambient',
  use: 'Centre on a wrapped parcel when its cross-tied cord pulls snug, squeezing the box and flashing tight for a delivery, pickup or gift reveal.',
  find: {
    en: ['cord cinching tight around parcel', 'string tightening around a package', 'parcel tied with crossed cord',
      'cords pulled snug around a box', 'gift parcel cinch'],
    zh: ['绳子勒紧包裹', '细绳绑紧包裹', '包裹被绳子捆紧', '绳索收紧礼盒'],
  },
  events: ['item.drop', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  extentMax: 2.6,
  kind: 'cord',
  objects: ['parcel'],
  params: {
    slack: { default: 0.17, min: 0.06, max: 0.30, about: 'How far the cords hang loose before they pull tight, in parcel half-widths.' },
    squeeze: { default: 0.62, min: 0.25, max: 1.00, about: 'How deeply the cinched cords dent the parcel and crease its paper.' },
    cordWidth: { default: 0.045, min: 0.028, max: 0.066, about: 'Half-thickness of the binding cord in parcel half-widths.' },
    twist: { default: 0.16, min: 0.10, max: 0.26, about: 'Spacing of the braided twists along the cord.' },
    pullTime: { default: 0.36, min: 0.26, max: 0.48, about: 'Share of the play spent pulling the slack out of the cords.' },
    bowSize: { default: 0.92, min: 0.52, max: 1.16, about: 'Half-size of the bow tied over the crossing, in effect units.' },
    tailDrop: { default: 1.00, min: 0.55, max: 1.35, about: 'Length of the hanging ends of the bow, relative to the usual.' },
    glints: { default: 7, min: 2, max: 10, about: 'Number of sparkles that catch along the tightened cord.' },
    flecks: { default: 10, min: 3, max: 20, about: 'Number of paper flecks and dust motes squeezed out at the cinch.' },
  },
  variants: {
    twine: {
      about: 'Thin rough twine ties a small kraft parcel with a compact bow and only a few glints.',
      colors: ['#d9b382', '#7a5230', '#8fbf6a'],
      params: { cordWidth: 0.03, twist: 0.11, bowSize: 0.54, slack: 0.22, squeeze: 0.46, tailDrop: 0.66, glints: 4, flecks: 6 },
    },
    satinRibbon: {
      about: 'A wide satin ribbon wraps a pale gift box with a large floppy bow and long hanging ends.',
      colors: ['#f3e6d8', '#b98a6a', '#e9598e'],
      params: { cordWidth: 0.058, twist: 0.24, bowSize: 0.94, slack: 0.20, squeeze: 0.42, tailDrop: 1.28, glints: 9, flecks: 8 },
    },
    quickSnap: {
      about: 'A fast, fierce cinch bites deep into a rough parcel with a burst of flecks and glints.',
      speed: 1.35,
      colors: ['#cdb998', '#5c4835', '#e0b23a'],
      params: { pullTime: 0.28, slack: 0.26, squeeze: 0.95, flecks: 18, glints: 10 },
    },
    giftRed: {
      about: 'A festive crimson parcel bound with gold cord and a broad proud bow.',
      colors: ['#b3262e', '#5e141f', '#f2c14e'],
      params: { bowSize: 0.90, tailDrop: 1.18, cordWidth: 0.055, twist: 0.20 },
    },
  },
  build: makeBuild(false),
  reduced: makeBuild(true),
});
