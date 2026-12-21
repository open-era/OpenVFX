import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { coirMatStrip, coirRollDrum } from '../../shapes/earth-slope-drain-coir-matting.ts';

type Params =
  | 'unspoolSpeed'
  | 'matWidth'
  | 'slopeAngle'
  | 'bankLength'
  | 'drumSize'
  | 'breezeLift'
  | 'fibreSpray'
  | 'dustPuffs';

const DUR = 1.8;
const END = 1.56;

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const speed = fx.p.unspoolSpeed;
  const matW = fx.p.matWidth * (0.92 + 0.08 * k);
  const slope = fx.p.slopeAngle;
  const bankLen = fx.p.bankLength;
  const drumR = fx.p.drumSize * (0.92 + 0.08 * k);
  const lift = fx.p.breezeLift;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light';
  const hot: Role = lightBg ? 'accent' : 'core';

  // Downhill unit vector (along -slope) and upward slope normal.
  const cs = Math.cos(slope);
  const sn = Math.sin(slope);
  const halfLen = bankLen * 0.5;
  const halfMatH = matW * 0.5;

  // How quickly the wooden drum rolls steadily down to the foot of the slope.
  const rollEnd = Math.min(0.72, Math.max(0.32, 0.62 / speed));
  const fadeStart = Math.max(0.68, rollEnd + 0.12);
  const fadeEnd = 0.90;

  // Weighty steady downhill roll (smooth start and gentle settle at the foot of the bank).
  const unrollCurve = (u: number): number => {
    const t = Math.min(1, u / rollEnd);
    return 0.35 * t + 0.65 * ease.inOut(t);
  };

  // Crisp exit envelope for the laid matting strip (starts full scale so xStart stays pinned right under the drum at u=0!).
  const stripScale = (u: number): number => {
    if (u >= fadeEnd) return 0;
    let s = 1;
    if (u > fadeStart) s = Math.max(0, 1 - ease.in((u - fadeStart) / Math.max(fadeEnd - fadeStart, 0.12)));
    if (flat && s < 0.28) return 0;
    return s;
  };

  // Gentle breeze flutter at the far settled end once the mat reaches the foot of the bank.
  const flutterCurve = (u: number): number => {
    if (calm || u < rollEnd * 0.78) return 0;
    const settled = Math.min(1, (u - rollEnd * 0.78) / 0.20);
    return settled * lift * (0.55 + 0.45 * Math.sin((u - rollEnd) * 14.0));
  };

  // ---- 1. Woven coir matting strip unrolling flat down the sloped clay bank ----
  // The woven mat and its clay bed lie on the ground plane in space: the 2D bank layout (x, y) maps onto the
  // floor as (right, away) and the strip's diagonal slope angle turns it in the ground plane. Flat hosts keep
  // the original 2D picture.
  fx.shape(coirMatStrip, {
    name: 'coirStrip', dur: END, space: 'ground', pos: [0, 0], rot: -slope,
    size: [
      (u) => halfLen * stripScale(u),
      (u) => halfMatH * stripScale(u),
    ],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.34,
    alpha: flat ? (u) => (stripScale(u) > 0 ? 1 : 0) : keys([0, 0.2], [0.07, 1], [0.72, 0.96], [0.90, 0]),
    p: {
      unroll: unrollCurve,
      flutter: flutterCurve,
      weave: 1.0,
    },
  });

  // ---- 2. Loose fluttering coir edge fringe locked to the actual leading lip of the settled mat ----
  const edgeW = Math.max(0.062 * fx.look.chunk, 0.058);
  const edgeEnv = (u: number): number => {
    if (u < rollEnd * 0.85 || u >= fadeEnd - 0.02) return 0;
    let env = Math.min(1, (u - rollEnd * 0.85) / 0.12);
    if (u > fadeStart) env *= Math.max(0, 1 - ease.in((u - fadeStart) / Math.max(fadeEnd - 0.02 - fadeStart, 0.10)));
    if (flat && env < 0.24) return 0;
    return env;
  };
  fx.ribbon({
    name: 'breezeEdge', dur: END, space: 'ground', segments: 14,
    path: (s, u) => {
      const xLip = -0.74 + 1.60 * unrollCurve(u);
      const localX = halfLen * xLip * stripScale(u);
      const wave = (calm ? 0.3 : 0.65 + 0.35 * Math.sin(u * 16.0 + s * 3.2)) * lift * 0.65;
      const localY = (s - 0.5) * matW * 0.92 * stripScale(u) + wave * Math.sin(s * Math.PI);
      // The loose fringe rests on the mat's leading lip on the ground plane; the breeze lifts its crest off the floor.
      const height = (0.012 + (0.03 + 1.25 * wave) * Math.sin(s * Math.PI) ** 0.55) * stripScale(u);
      return [localX * cs + localY * sn, -localX * sn + localY * cs, height];
    },
    width: (u) => edgeW * edgeEnv(u),
    taper: (s) => Math.sin(s * Math.PI) ** 0.55,
    color: ['accent', 'primary', hot],
    alpha: flat ? keys([0, 1], [0.86, 1], [0.89, 0]) : keys([0, 0], [0.42, 0.92], [0.72, 0.86], [0.89, 0]),
    glow: 0.72,
  });

  // ---- 3. Rotating wooden spool & coir bale rolling down the slope ahead of the laid matting ----
  const drumEnd = Math.min(0.84, rollEnd + 0.16);
  const drumScale = (u: number): number => {
    if (u >= drumEnd) return 0;
    let s = 1;
    if (u < 0.08) s = 0.3 + 0.7 * ease.outBack(u / 0.08);
    else if (u > rollEnd) s = Math.max(0, 1 - ease.in((u - rollEnd) / Math.max(drumEnd - rollEnd, 0.12)));
    if (flat && s < 0.26) return 0;
    return s;
  };

  // The wooden spool and wound coir bale stands upright on the mat in space: its disc is lifted to the bale's
  // radius above the ground plane, turned a little on the ground and pitched back toward the lit floor camera so
  // the main prop shows real height and turns with the camera. Flat hosts ignore the height, facing and ground
  // plane and keep the original 2D picture unchanged.
  const drumYaw = -0.40;
  const drumPitch = 0.12;
  const drumCos = Math.cos(drumPitch);
  const drumFacing: Vec3 = [Math.sin(drumYaw) * drumCos, -Math.cos(drumYaw) * drumCos, Math.sin(drumPitch)];
  const drumLift = (u: number): number => 0.95 * drumR * drumScale(u) * drumCos;
  fx.shape(coirRollDrum, {
    name: 'woodenDrum', dur: END, space: 'ground', facing: drumFacing,
    pos: (u) => {
      const prog = unrollCurve(u);
      const localX = halfLen * (-0.76 + 1.62 * prog);
      // Drum rests on top of the coir strip, riding slightly lower as its wound bale shrinks.
      const remain = 1 - 0.85 * prog;
      const localY = halfMatH * 0.54 + drumR * (0.34 + 0.44 * remain) * drumScale(u);
      return [localX * cs + localY * sn, -localX * sn + localY * cs, drumLift(u)];
    },
    size: (u) => drumR * drumScale(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.38,
    alpha: flat
      ? (u) => (drumScale(u) > 0 ? 1 : 0)
      : (u) => {
        if (u >= drumEnd) return 0;
        if (u < 0.08) return 0.2 + 0.8 * (u / 0.08);
        if (u > rollEnd) return Math.max(0, 1 - ease.in((u - rollEnd) / Math.max(drumEnd - rollEnd, 0.12)));
        return 1;
      },
    p: {
      spin: (u) => (calm ? 0 : -unrollCurve(u) * 11.5),
      remain: (u) => Math.max(0, 1 - 0.88 * unrollCurve(u)),
    },
  });

  // ---- 4. Loose coir fibres shed off the rolling bale (real downward gravity) ----
  const fibreTotal = Math.round(fx.p.fibreSpray * (calm ? 0.4 : 1) * fx.intensity);
  if (fibreTotal > 0) {
    fx.sprites({
      name: 'looseFibres', sprite: 'spark', at: 0.04, emit: Math.min(0.82, rollEnd * END), count: fibreTotal,
      space: 'ground', depthOffset: (p) => (0.06 + 0.38 * p.r[3]) * (1 - 0.5 * p.u),
      life: [0.30, 0.52],
      from: { shape: 'box', w: bankLen * 0.78 * cs + 0.3, h: bankLen * 0.55 * sn + matW * 0.5, at: [0, 0.06] },
      dir: -slope + 0.45, spread: 1.15, speed: [0.35, 0.95], gravity: 1.85, drag: 1.2,
      rot: 'velocity', size: [0.044, 0.082], aspect: [2.4, 4.2],
      sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.75, 0.8], [1, 0]) : ramp(1, 0),
      alphaOver: flat ? undefined : fade(0.10, 0.38),
      color: ['accent', 'primary', 'secondary', hot], glow: 0.65,
    });
  }

  // ---- 5. Raw clay dust puffs kicked up along the bank as the mat settles flat ----
  const dustTotal = Math.round(fx.p.dustPuffs * (calm ? 0.45 : 1) * fx.intensity);
  if (dustTotal > 0) {
    fx.sprites({
      name: 'clayDust', sprite: 'puff', at: 0.06, emit: Math.min(0.86, (rollEnd + 0.06) * END), count: dustTotal,
      space: 'ground', depthOffset: (p) => (0.04 + 0.30 * p.u) * (0.6 + 0.4 * p.r[3]),
      life: [0.36, 0.58],
      from: { shape: 'box', w: bankLen * 0.82 * cs + 0.25, h: bankLen * 0.55 * sn + matW * 0.45, at: [0, -0.06] },
      dir: Math.PI / 2 - slope * 0.5, spread: 0.95, speed: [0.20, 0.52], gravity: 1.35, drag: 0.85,
      wobble: calm ? undefined : { amp: 0.12, freq: 1.8 },
      size: [0.10, 0.20],
      sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.74, 0.85], [1, 0]) : keys([0, 0.35], [0.3, 1], [0.78, 1.1], [1, 0.1]),
      alphaOver: flat ? undefined : fade(0.14, 0.40),
      color: ['secondary', 'primary', 'accent'], glow: 0.22,
    });
  }

  // Warm grazing sunlight along the freshly laid bank.
  fx.light({
    name: 'light', dur: END, pos: [0, 0.15],
    color: 'primary', radius: bankLen * 1.45,
    intensity: (u) => 0.78 * stripScale(u),
  });

  // Wooden drum rumble/whoosh and crisp settle tamp.
  fx.feel({ shake: 0.04 * k, at: 0.04 });
  fx.sound('whoosh', { at: 0.03, volume: 0.36, pitch: 0.76 + 0.14 * speed });
  fx.sound('pop', { at: Math.min(1.15, rollEnd * END), volume: 0.30, pitch: 0.82 });
}

export default defineEffect({
  id: 'earth.slope-drain-coir-matting',
  title: 'Slope Drain Coir Matting',
  category: 'earth',
  source: 'slope-drain-coir-matting/coir-mat-unspooling-down-bank',
  use: 'A woven coir drainage mat uncoils off a rolling wooden drum down a sloped clay bank, shedding loose fibres and clay dust before its far edge flutters in the breeze; play for earthwork, path laying, or slope repairs.',
  find: {
    en: ['coir matting', 'slope drain', 'erosion mat', 'earth bank', 'unroll mat', 'clay slope', 'woven fibre', 'wooden drum', 'ground cover'],
    zh: ['椰纤护坡垫', '护坡草垫', '边坡排水', '滚卷草垫', '泥坡铺垫', '纤维垫'],
  },
  events: ['land', 'footstep', 'spawn'],
  timing: 'once',
  duration: DUR,
  attack: 0.16,
  extent: 2.0,
  extentMax: 3.1,
  elemental: true,
  params: {
    unspoolSpeed: {
      default: 1, min: 0.55, max: 1.75,
      about: 'How quickly the wooden drum rolls down the clay bank and unspools the coir mat.',
    },
    matWidth: {
      default: 0.84, min: 0.42, max: 1.18,
      about: 'Width of the woven coir matting strip laid across the bank, in world units.',
    },
    slopeAngle: {
      default: 0.36, min: 0.05, max: 0.68,
      about: 'Downhill angle of the raw clay bank and unspooling coir path, in radians.',
    },
    bankLength: {
      default: 2.65, min: 1.45, max: 3.3,
      about: 'Total length of the coir strip unrolled down the slope, in world units.',
    },
    drumSize: {
      default: 0.52, min: 0.28, max: 0.72,
      about: 'Starting radius of the rolled coir bale and wooden drum at the top of the bank, in world units.',
    },
    breezeLift: {
      default: 0.16, min: 0.02, max: 0.34,
      about: 'How much the settled far edge of the coir mat lifts and flutters in the breeze.',
    },
    fibreSpray: {
      default: 18, min: 0, max: 44,
      about: 'Loose coir fibre strands shed off the rolling drum down the bank; 0 for none.',
    },
    dustPuffs: {
      default: 14, min: 0, max: 36,
      about: 'Soft clay dust puffs kicked up along the slope as the mat settles flat; 0 for none.',
    },
  },
  variants: {
    rawClayBank: {
      about: 'Sun-warmed brown coir unrolling smoothly down a terracotta-clay embankment with loose golden fibres and dust.',
      colors: ['#c98642', '#6e3b26', '#f2d085'],
      params: { slopeAngle: 0.38, matWidth: 0.72, dustPuffs: 20 },
    },
    steepChute: {
      about: 'Rapid narrow drainage strip rolling steeply down a damp mossy hillside with flying fibres and no dust.',
      colors: ['#8cb85c', '#2d4f48', '#e6f598'],
      speed: 1.25,
      params: { unspoolSpeed: 1.55, slopeAngle: 0.62, matWidth: 0.44, bankLength: 2.95, dustPuffs: 0, fibreSpray: 34 },
    },
    wideTerrace: {
      about: 'Broad slow woven matting blanket unrolling across a gentle golden-sand terrace with strong breeze flutter.',
      colors: ['#e0a85c', '#7a5230', '#fff0b8'],
      speed: 0.8,
      params: { unspoolSpeed: 0.65, slopeAngle: 0.14, matWidth: 0.98, breezeLift: 0.3, drumSize: 0.56 },
    },
    duskCheckDam: {
      about: 'Compact twilight coir strip laid with cool slate-clay shadows and crisp silver staple glints.',
      colors: ['#7aa0c4', '#2c385e', '#d8f0ff'],
      params: { bankLength: 1.65, matWidth: 0.58, fibreSpray: 8, dustPuffs: 10 },
      parts: { breezeEdge: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
