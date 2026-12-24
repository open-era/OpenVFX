import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { bayLightWedge, coachHatch, hatchShadow } from '../../shapes/vehicle-coach-luggage-bay.ts';

type Param =
  | 'hatchAngle'
  | 'liftSpeed'
  | 'shadowDepth'
  | 'baySize'
  | 'lightReach'
  | 'latchRing'
  | 'dust'
  | 'grit';

const DURATION = 0.96;
const ROOM = 1.38;

/** Shared builder for normal and reduced-motion (`calm` softens the lift into a gentle steady reveal). */
function make(fx: Fx<Param>, calm: boolean): void {
  const { hatchAngle, liftSpeed, shadowDepth, baySize, lightReach, latchRing, dust, grit } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // When a single part is recoloured on its own, paint its bright highlights in primary rather than near-white core.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Smooth hydraulic lift timeline: latch clicks at 0.02s, gas stay lifts hatch smoothly over liftDur,
  // holds open so the warm light wedge and sliding shadow read clearly, then retracts cleanly before DURATION ends.
  const activeDur = DURATION - 0.07;
  const liftFrac = clamp01(0.44 / liftSpeed);
  const closeStart = Math.min(0.8, Math.max(liftFrac + 0.24, 0.7));

  /** Normalized hatch lift 0..1 along its smooth gas-stay arc. */
  const liftCurve = (u: number): number => {
    if (u <= 0.03) return 0;
    const t = clamp01((u - 0.03) / Math.max(0.08, liftFrac));
    return ease.outCubic(t);
  };

  /** Clean close ramp 0..1 near the end of the effect so flat themes shrink shut with zero ghosts. */
  const closeCurve = (u: number): number => {
    if (u <= closeStart) return 0;
    return ease.inCubic(clamp01((u - closeStart) / Math.max(0.06, 0.94 - closeStart)));
  };

  const openEnvelope = (u: number): number => {
    if (u < 0.08) return ease.outBack(u / 0.08);
    if (u <= closeStart) return 1;
    const c = closeCurve(u);
    return flat && c > 0.78 ? 0 : 1 - c;
  };

  // ---- 1. Sliding hatch shadow & warm tarmac light pool beneath the bumper (space: 'ground') ----
  const shadowQuadW = (lightReach * 0.58 + shadowDepth * 0.55) * k;
  const shadowQuadH = (baySize * 0.52 + shadowDepth * 0.35) * k;
  fx.shape(hatchShadow, {
    name: 'shadow',
    space: 'ground',
    at: 0,
    dur: activeDur,
    pos: [lightReach * 0.42, -0.05],
    size: [shadowQuadW, shadowQuadH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.35 : 0.05,
    alpha: 1,
    p: {
      lift: calm ? (u) => 0.25 + 0.75 * liftCurve(u) : liftCurve,
      depth: clamp01(shadowDepth / 1.7),
      open: openEnvelope,
    },
  });

  // ---- 2. Wedge of warm interior bay light spilling downward beneath the rising hatch onto the tarmac ----
  const wedgeW = lightReach * 0.68 * k;
  const wedgeH = baySize * 0.88 * k;
  fx.shape(bayLightWedge, {
    name: 'lightWedge',
    at: 0.02,
    dur: activeDur - 0.02,
    pos: [lightReach * 0.44, baySize * 0.5],
    size: [wedgeW, wedgeH],
    color: 'primary',
    color2: hot('lightWedge'),
    color3: 'accent',
    glow: soft ? 0.85 : 0.12,
    alpha: 1,
    p: {
      open: (u) => liftCurve(u) * (1 - closeCurve(u)),
      angle: hatchAngle,
      close: closeCurve,
    },
  });

  // ---- 3. Pivoting rear coach hatch rising on its extending telescopic gas stay ----
  const hatchQuad = baySize * 1.18 * k;
  fx.shape(coachHatch, {
    name: 'hatch',
    at: 0,
    dur: activeDur,
    pos: [baySize * 0.48, baySize * 0.62],
    size: hatchQuad,
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.42 : 0.06,
    alpha: 1,
    p: {
      angle: calm
        ? (u) => hatchAngle * (0.4 + 0.6 * liftCurve(u)) * (1 - 0.5 * closeCurve(u))
        : (u) => hatchAngle * liftCurve(u) * (1 - 0.85 * closeCurve(u)),
      open: openEnvelope,
    },
  });

  // ---- 4. Steel latch release click ring at the bumper sill ----
  if (latchRing > 0) {
    const rSize = (0.42 + 0.28 * latchRing) * k;
    if (flat) {
      fx.shape(solidRing, {
        name: 'latch',
        at: 0.02,
        dur: 0.28,
        pos: [0.02, 0.14],
        size: rSize,
        color: 'accent',
        color2: hot('latch'),
        glow: 0.1,
        p: { radius: ramp(0.18, 0.88, ease.outCubic), width: ramp(0.15 * chunk, 0) },
      });
    } else {
      fx.shape(ring, {
        name: 'latch',
        at: 0.02,
        dur: 0.28,
        pos: [0.02, 0.14],
        size: rSize * ROOM,
        color: 'accent',
        color2: hot('latch'),
        glow: 0.9,
        alpha: keys([0, 0.9], [0.25, 0.8], [1, 0]),
        p: { radius: ramp(0.16 / ROOM, 0.84 / ROOM, ease.outCubic), width: ramp(0.14 / ROOM, 0.02 / ROOM), bloom: 0.85 },
      });
    }
  }

  // ---- 5. Warm illuminated dust motes lifting inside the bay light wedge (buoyant negative gravity) ----
  const gone = DURATION - 0.11;
  const liftSec = activeDur * liftFrac;

  if (dust > 0) {
    const dustCount = Math.max(1, Math.round(dust));
    const emitWin = Math.max(0.1, liftSec * 0.8);
    const maxLife = Math.max(0.22, Math.min(0.46, gone - 0.06 - emitWin));
    fx.sprites({
      name: 'dust',
      sprite: 'mote',
      at: 0.06,
      emit: emitWin,
      count: dustCount * n,
      life: [maxLife * 0.58, maxLife],
      from: { shape: 'box', w: lightReach * 0.65, h: baySize * 0.72, at: [lightReach * 0.44, baySize * 0.45] },
      dir: Math.PI * 0.5,
      spread: 1.4,
      speed: calm ? [0.2, 0.55] : [0.35, 0.95],
      gravity: -1.35,
      drag: 1.2,
      wobble: calm ? undefined : { amp: 0.07, freq: 1.5 },
      size: pix ? [0.065, 0.105] : [0.075, 0.125],
      sizeOver: keys([0, 0.35], [0.2, 1], [0.76, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.3),
      color: own('dust') ? ['primary', 'secondary'] : [hot('dust'), 'primary', 'accent'],
      glow: soft ? 0.9 : 0.18,
    });
  }

  // ---- 6. Rubber-seal grit & tarmac specks shaken loose on unlatch (real downward gravity) ----
  if (grit > 0) {
    const gritCount = Math.max(1, Math.round(grit));
    const emitWin = 0.12;
    const maxLife = Math.max(0.2, Math.min(0.42, gone - 0.04 - emitWin));
    fx.sprites({
      name: 'grit',
      sprite: 'shard',
      at: 0.04,
      emit: emitWin,
      count: gritCount * n,
      life: [maxLife * 0.55, maxLife],
      from: { shape: 'line', from: [0, 0.08], to: [baySize * 0.45, baySize * 0.25] },
      dir: 0.45,
      spread: 1.6,
      speed: calm ? [0.8, 1.5] : [1.4, 2.9],
      gravity: 7.4,
      drag: 1.5,
      size: pix ? [0.06, 0.095] : [0.07, 0.115],
      aspect: pix ? [1, 1.25] : [1.15, 1.75],
      sizeOver: keys([0, 0.45], [0.16, 1], [0.76, 0.82], [1, 0]),
      alphaOver: pix ? undefined : fade(0.06, 0.25),
      spin: [-4.5, 4.5],
      color: own('grit') ? ['primary', 'secondary'] : ['accent', 'secondary', 'primary'],
      glow: soft ? 0.5 : 0.1,
    });
  }

  // ---- 7. Bay interior light, tactile latch feel, and pneumatic stay audio ----
  fx.light({
    name: 'light',
    at: 0,
    dur: activeDur,
    pos: [lightReach * 0.3, baySize * 0.45],
    color: 'primary',
    intensity: (u) => 1.65 * k * liftCurve(u) * (1 - closeCurve(u)),
    radius: (lightReach + baySize) * 1.35,
  });

  if (!calm) {
    fx.feel({ at: 0.03, shake: 0.08, zoom: 0.02 });
  }

  fx.sound('pop', { at: 0.02, volume: 0.52 });
  fx.sound('whoosh', { at: 0.08, volume: 0.65, pitch: 0.9 });
  fx.sound('sparkle', { at: Math.min(liftSec, DURATION - 0.18), volume: 0.35 });
}

export default defineEffect({
  id: 'vehicle.coach-luggage-bay',
  title: 'Coach Luggage Bay',
  category: 'vehicle',
  kind: 'lightcast',
  objects: ['hatch'],
  use: 'A parked touring coach rear hatch rises smoothly on its telescopic gas stay, spilling a wedge of warm bay light across the tarmac while its shadow slides off the bumper. Place at the rear bay sill facing +x.',
  find: {
    en: ['coach luggage bay', 'hatch lift', 'bus hatch', 'trunk open', 'gas stay', 'light spill', 'bay door', 'vehicle hatch', 'cargo bay'],
    zh: ['大巴行李舱', '舱门升起', '行李箱门', '液压撑杆', '车厢灯光', '车辆舱门'],
  },
  events: ['chest.open', 'ui.confirm', 'spawn'],
  timing: 'once',
  duration: DURATION,
  attack: 0.12,
  extent: 2.35,
  center: [1.05, 0.68],
  extentMax: 4.1,
  elemental: true,
  source: 'coach-luggage-bay/coach-bay-hatch-lift',
  params: {
    hatchAngle: {
      default: 1.25,
      min: 0.55,
      max: 1.65,
      about: 'Peak opening arc of the rear luggage hatch in radians: 0.55 is a narrow peek, 1.65 swings wide open.',
    },
    liftSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.7,
      about: 'How briskly the gas stay lifts the hatch along its arc: 0.55 is a slow heavy rise, 1.7 a swift pop.',
    },
    shadowDepth: {
      default: 1.0,
      min: 0.4,
      max: 1.7,
      about: 'Reach and weight of the cast hatch shadow sliding off the bumper across the tarmac.',
    },
    baySize: {
      default: 1.35,
      min: 0.85,
      max: 2.0,
      about: 'Height of the coach luggage hatch door and recessed bay pillar, in units.',
    },
    lightReach: {
      default: 2.8,
      min: 1.7,
      max: 4.1,
      about: 'How far the warm bay-lamp light wedge spills outward across the tarmac, in units.',
    },
    latchRing: {
      default: 1.0,
      min: 0,
      max: 1.8,
      about: 'Size of the steel latch click ring popping at the sill on release; 0 for none.',
    },
    dust: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Illuminated dust motes drifting upward inside the spilled wedge of bay light; 0 for none.',
    },
    grit: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Fine seal grit and tarmac specks shaken loose when the hatch pops open; 0 for none.',
    },
  },
  variants: {
    nightDepot: {
      about: 'A night coach depot: warm amber bay light spilling over cool slate tarmac as the hatch glides open.',
      colors: ['#ffb347', '#4e5b6e', '#ffe099', '#fff8e6'],
      params: { lightReach: 3.2, shadowDepth: 1.25, dust: 22 },
    },
    dawnFrost: {
      about: 'A frosty coach-park dawn: cool ice-blue hatch gleam, crisp long shadow and glittering cold dust.',
      colors: ['#7ae2ff', '#42607a', '#d4f6ff', '#ffffff'],
      speed: 1.15,
      params: { hatchAngle: 1.45, shadowDepth: 1.5, grit: 20 },
    },
    cargoPop: {
      about: 'A brisk cargo-bay pop: wide fast hatch swing with safety-orange bay lighting and a big latch burst.',
      colors: ['#ff683b', '#6b2c24', '#ffd066', '#fff2d6'],
      speed: 1.35,
      params: { liftSpeed: 1.6, hatchAngle: 1.6, latchRing: 1.65, grit: 28 },
    },
    peekCrack: {
      about: 'A cautious partial lift: narrow hatch crack spilling a quiet sliver of light with no latch pop or grit.',
      scale: 0.8,
      speed: 0.8,
      params: { hatchAngle: 0.65, lightReach: 1.9, latchRing: 0, grit: 0, dust: 10 },
    },
    emeraldShuttle: {
      about: 'A modern shuttle bay: bright emerald LED light spilling cleanly from a tall hatch with rising dust.',
      colors: ['#3ee8a8', '#245952', '#b8ffe6', '#f2fffb'],
      params: { baySize: 1.75, lightReach: 3.4, dust: 28, grit: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
