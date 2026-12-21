import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { arrivalLamp, bellPing, liftCar, panelPlate } from '../../shapes/dumbwaiter-panel-green.ts';

type Params = 'size' | 'floors' | 'climb' | 'carWidth' | 'sweep' | 'ping' | 'motes' | 'rim';

const DUR = 2.05;
const CLIMB_START = 0.12;
const POP_IN = 0.16;
const PING_DUR = 0.55;
const H = 1.05;
const LAMP_Y = 0.57;
const SLOT_BOT = -0.72;
const SLOT_TOP = 0.32;
const CAR_H = 0.102;

/** Shared builder for the standard play and the calm reduced-motion play. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { size, floors: floorCount, climb, carWidth, sweep, ping: pingReach, motes: moteCount, rim } = fx.p;
  const floors = Math.max(2, Math.round(floorCount));
  const motes = Math.max(1, Math.round(moteCount));
  const soft = fx.look.edge > 0.2;
  const K = Math.sqrt(fx.intensity);

  const tArr = CLIMB_START + climb;
  const exitStart = Math.max(1.48, tArr + sweep + 0.12);
  const exitEnd = DUR - 0.06;
  const exitDur = Math.max(0.12, exitEnd - exitStart);

  // Per-play variation: a small placement jitter and a sheen highlight on a different spot of the plate.
  const seed = fx.rand.next();
  const swayX = fx.rand.range(-0.028, 0.028);
  const swayY = fx.rand.range(-0.022, 0.022);

  const unit = H * size * K;
  const enterAt = (t: number): number => {
    const p = clamp01(t / POP_IN);
    return calm ? 0.6 + 0.4 * ease.smooth(p) : 0.42 + 0.58 * ease.outBack(p);
  };
  const leaveAt = (t: number): number => {
    if (t <= exitStart) return 1;
    return 1 - ease.inCubic(clamp01((t - exitStart) / exitDur));
  };
  const envAt = (t: number): number => enterAt(t) * leaveAt(t);
  const sizeCurve = (u: number): number => unit * envAt(u * DUR);

  const progressAt = (t: number): number => {
    const p = clamp01((t - CLIMB_START) / climb);
    return calm ? ease.smooth(p) : ease.outCubic(p);
  };
  const litAt = (t: number): number => (t >= tArr ? 1 : progressAt(t));
  const carPos = (t: number): number => {
    let v = progressAt(t);
    if (!calm && t > tArr) {
      const b = clamp01((t - tArr) / 0.20);
      v += 0.030 * Math.sin(b * Math.PI * 2) * (1 - b);
    }
    return Math.min(1.03, Math.max(0, v));
  };

  const carHalfW = 0.26 * carWidth - 0.012;
  const bottomY = SLOT_BOT + CAR_H + 0.035;
  const topY = SLOT_TOP - CAR_H - 0.04;
  const carYAt = (t: number): number => bottomY + (topY - bottomY) * carPos(t);

  const washAt = (t: number): number => {
    if (t < tArr) return -1.3;
    return -1.3 + 2.6 * ease.inOut(clamp01((t - tArr) / sweep));
  };
  const arriveAt = (t: number): number => ease.outCubic(clamp01((t - tArr) / 0.16));
  const popAt = (t: number): number => (t < tArr ? 0 : Math.exp(-(t - tArr) / 0.10));

  // ---- 1. Wall plate with the shaft slot, floor lamps and the green arrival wash (`panel`, an object) ----
  fx.shape(panelPlate, {
    name: 'panel',
    size: sizeCurve,
    pos: [swayX, swayY],
    color: 'secondary',
    color2: 'accent',
    color3: 'good',
    glow: soft ? 0.18 : 0,
    p: {
      wash: (u) => washAt(u * DUR),
      rim,
      floors,
      progress: (u) => litAt(u * DUR),
      seed,
    },
  });

  // ---- 2. The dumbwaiter tray car climbing the shaft (`lift`) ----
  fx.shape(liftCar, {
    name: 'lift',
    size: sizeCurve,
    pos: [swayX, swayY],
    color: 'primary',
    color2: 'core',
    color3: 'good',
    glow: soft ? 0.14 : 0,
    p: {
      carY: (u) => carYAt(u * DUR),
      carW: carHalfW,
      carH: CAR_H,
      arrive: (u) => arriveAt(u * DUR),
    },
  });

  // ---- 3. Status lamp above the shaft: up arrow while climbing, green check on arrival (`arrival`) ----
  fx.shape(arrivalLamp, {
    name: 'arrival',
    size: sizeCurve,
    pos: [swayX, swayY],
    color: 'primary',
    color2: 'core',
    color3: 'good',
    glow: soft ? 0.32 : 0,
    p: {
      arrive: (u) => arriveAt(u * DUR),
      pop: (u) => popAt(u * DUR),
    },
  });

  // ---- 4. Bell rings chime out from the lamp (`ping`) ----
  const pingUnits = pingReach * K;
  const lampX = swayX;
  const lampY = swayY + LAMP_Y * unit;
  const pingSize = (u: number): number => pingUnits * leaveAt(tArr + u * PING_DUR);
  fx.shape(bellPing, {
    name: 'ping',
    at: tArr,
    dur: PING_DUR,
    pos: [lampX, lampY],
    size: pingSize,
    color: 'good',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.45 : 0,
    p: {
      prog: (u) => u,
      thick: 0.058 / Math.max(pingReach, 0.3),
    },
  });

  // ---- 5. Green motes shed from the bell and floating upward (`motes`) ----
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    at: tArr,
    count: motes * fx.intensity,
    life: [0.42, 0.78],
    from: { shape: 'ring', r: 0.36 * unit, at: [lampX, lampY] },
    dir: Math.PI / 2,
    spread: 1.9,
    speed: [0.15, 0.58],
    gravity: -1.7,
    drag: 1.2,
    size: [0.032, 0.062],
    sizeOver: (u) => 1 - 0.35 * u,
    alphaOver: (u) => 1 - u * u,
    color: ['good', 'core'],
    glow: 0.85,
  });

  fx.signal('arrived', tArr);
  fx.sound('rise', { at: CLIMB_START, volume: 0.32 });
  fx.sound('chime', { at: tArr, pitch: 1.15, volume: 0.45 });
  fx.feel({ at: tArr, shake: 0.06, zoom: 0.012 });
}

export default defineEffect({
  id: 'ui.dumbwaiter-panel-green',
  title: 'Dumbwaiter panel turns green',
  category: 'ui',
  use: 'Play on a wall call panel when a service lift climbs to the top stop and confirms its arrival in green.',
  find: {
    en: ['rising dumbwaiter panel turns green', 'dumbwaiter arrival panel', 'service lift panel turns green', 'rising lift call indicator', 'panel turns green on arrival'],
    zh: ['升降传菜梯面板变绿', '传菜电梯到达面板', '上升面板变绿', '电梯到达面板变绿'],
  },
  events: ['ui.confirm', 'ui.ready'],
  timing: 'once',
  duration: DUR,
  extent: 1.52,
  extentMax: 2.15,
  center: [0, 0.55],
  kind: 'hud',
  objects: ['panel'],
  params: {
    size: { default: 1, min: 0.72, max: 1.3, about: 'Overall scale of the wall panel; 1 fits the usual call plate.' },
    floors: { default: 4, min: 2, max: 7, about: 'Floor stops marked beside the shaft, as a whole number; 2 keeps only the bottom and top stops.' },
    climb: { default: 0.62, min: 0.32, max: 0.95, about: 'Seconds the lift car takes to climb from the bottom stop to the top.' },
    carWidth: { default: 0.72, min: 0.5, max: 0.92, about: 'Width of the lift tray as a share of the shaft slot; 0.5 is a narrow tray, 0.92 nearly fills it.' },
    sweep: { default: 0.30, min: 0.12, max: 0.5, about: 'Seconds the green confirmation washes up the plate once the car arrives.' },
    ping: { default: 1.32, min: 0.85, max: 2.1, about: 'Reach of the arrival bell rings in units; 0.85 a tight chime, 2.1 a wide one.' },
    motes: { default: 12, min: 4, max: 24, about: 'Green motes shed from the arrival bell, as a whole number.' },
    rim: { default: 0.085, min: 0.055, max: 0.115, about: 'Width of the panel bezel in plate fractions; thin metal frame to chunky surround.' },
  },
  variants: {
    express: {
      about: 'A fast express service lift: the car snaps to the top and the green confirmation flashes quickly with a wide bell ring.',
      params: { climb: 0.32, sweep: 0.14, motes: 18, ping: 1.8 },
    },
    heavy: {
      about: 'A big slow goods lift with a larger plate, chunky bezel, fat tray and a long bottom-to-top green wash.',
      params: { size: 1.24, rim: 0.112, carWidth: 0.9, climb: 0.9, sweep: 0.46, motes: 8, ping: 1.2 },
    },
    compact: {
      about: 'A small two-stop pantry dumbwaiter with a narrow tray and a tight little bell ring.',
      params: { size: 0.78, floors: 2, carWidth: 0.56, climb: 0.48, sweep: 0.2, ping: 0.95, motes: 6, rim: 0.062 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
