import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { cabinetFlash, cabinetPanel, cabinetRipples, cabinetSeam } from '../../shapes/cabinet-panel.ts';

type Param =
  | 'span' | 'tall' | 'depth' | 'thickness' | 'flyIn' | 'tumble' | 'swing'
  | 'seat' | 'stagger' | 'flashSize' | 'sparks' | 'dust';

/** Total play length in seconds. */
const DURATION = 1.74;
/** Camera distance in front of the cabinet front plane, in effect units. */
const CAM = 3.4;
/** Share of a panel quad its board fills (the shader leaves a small margin for taper and ink). */
const FILL = 0.86;
/** Gap between the two closed doors, where the centre seam flashes. */
const GAP = 0.05;
/** Quiet time kept between the final collapse and the end of the play. */
const END_PAD = 0.06;
/** Room left around the cabinet joins inside the seam quad, so its glow never touches the quad edge. */
const SEAM_PAD = 0.34;
const HALF_PI = Math.PI / 2;

interface PanelPlan {
  hx: number; hy: number; hw: number; hh: number; z: number;
  off: readonly [number, number, number];
  yaw: number; pitch: number; rot: number;
  at: number;
  knobX: number; knobR: number;
}

interface Ripple {
  at: number; dur: number; r0: number; r1: number; w: number; hold: number;
}

/** Shared builder for the normal and the reduced-motion plays. */
function assemble(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const span = p.span;
  const tall = p.tall;
  const depth = p.depth;
  const T = p.thickness;
  const k = Math.sqrt(fx.intensity);
  const motion = calm ? 0.4 : 1;
  const fly = p.flyIn * motion;
  const tumble = p.tumble * (calm ? 0.22 : 1);
  const swing = p.swing * (calm ? 0.32 : 1);
  const seat = p.seat;
  const stagger = p.stagger * (calm ? 0.7 : 1);
  const flashSize = p.flashSize * (calm ? 0.8 : 1);
  const sparksN = Math.round(p.sparks * fx.intensity);
  const dustN = Math.round(p.dust * fx.intensity);
  const cy = tall;
  const H2 = 2 * tall;
  const kickAmt = calm ? 0.008 : 0.035;

  // Lock times, back to front; the doors close last.
  const tBack = Math.max(0.18, seat - 4.4 * stagger);
  const tBottom = Math.max(0.24, seat - 3.6 * stagger);
  const tSides = Math.max(0.3, seat - 2.8 * stagger);
  const tShelf = Math.max(0.36, seat - 2.0 * stagger);
  const tTop = Math.max(0.42, seat - 1.2 * stagger);
  const tDoors = seat;

  // The finished box holds a beat, then sinks shut into the ground instead of fading to a ghost.
  const exitEnd = DURATION - END_PAD;
  const exitStart = Math.min(exitEnd - 0.24, Math.max(seat + 0.34, exitEnd - 0.3));
  const tail = Math.max(0.2, exitStart - seat);
  const endScale = (t: number): number => {
    if (t <= exitStart) return 1;
    return 1 - ease.inCubic(clamp01((t - exitStart) / (exitEnd - exitStart)));
  };
  // 1 at the start, 0 once home, with a damped kick past home so the panel slams and rings.
  const gapOf = (t: number, at: number): number => {
    const q = clamp01(t / Math.max(0.02, at));
    const back = 1 - ease.inCubic(q);
    const after = t - at;
    const kick = after > 0 ? -kickAmt * Math.exp(-after * 20) * Math.sin(after * 58) : 0;
    return back + kick;
  };
  const glossAt = (t: number, at: number): number => -1.7 + 3.4 * ease.out(clamp01((t - at) / 0.3));
  const edgeAt = (t: number, at: number): number => 0.55 + 0.45 * Math.exp(-((Math.max(0, t - at) / 0.16) ** 2));

  // Perspective: camera on the cabinet's centre line, CAM in front of the front plane.
  const project = (x: number, y: number, z: number): readonly [number, number, number] => {
    const s = CAM / Math.max(0.7, CAM - z);
    return [x * s, cy + (y - cy) * s, s];
  };

  // A short flash on one join: 0 before its lock, then rises fast and decays to 0. `span` is its layer's length.
  const pulse = (span: number, at: number, dur: number, amp: number) => (u: number): number => {
    const x = (u * span - at) / dur;
    if (x <= 0 || x >= 1) return 0;
    return amp * Math.min(1, x / 0.12) * ((1 - x) ** 1.35);
  };
  const peak = (...cs: readonly ((u: number) => number)[]) => (u: number): number => {
    let m = 0;
    for (const c of cs) {
      const v = c(u);
      if (v > m) m = v;
    }
    return m;
  };

  // ---- 1. Floor ripples on the ground where the cabinet stands (space: 'ground', one quad, three rings).
  const rippleA: Ripple = { at: tBottom, dur: 0.42, r0: 0.22 * k, r1: 0.76 * k, w: 0.048 * k, hold: 0.58 };
  const rippleB: Ripple = {
    at: seat, dur: Math.min(0.62, tail + 0.16), r0: 0.16 * flashSize * k, r1: 0.9 * flashSize * k,
    w: 0.065 * flashSize * k, hold: 0.55,
  };
  const rippleC: Ripple = {
    at: seat + 0.07, dur: Math.min(0.58, tail + 0.12), r0: 0.12 * flashSize * k, r1: 0.74 * flashSize * k,
    w: 0.042 * flashSize * k, hold: 0.6,
  };
  const rippleEnd = Math.min(DURATION - 0.1, Math.max(tBottom + rippleA.dur, Math.max(seat + rippleB.dur, seat + 0.07 + rippleC.dur)));
  const rippleR = (rp: Ripple) => (u: number): number => {
    const x = (u * rippleEnd - rp.at) / rp.dur;
    if (x <= 0 || x >= 1) return 0;
    return rp.r0 + (rp.r1 - rp.r0) * ease.outCubic(x);
  };
  const rippleW = (rp: Ripple) => (u: number): number => {
    const x = (u * rippleEnd - rp.at) / rp.dur;
    if (x <= 0 || x >= 1) return 0;
    return rp.w * keys([0, 0.35], [0.16, 1], [rp.hold, 0.62], [1, 0])(x);
  };
  fx.shape(cabinetRipples, {
    name: 'ring', space: 'ground', dur: rippleEnd, pos: [0, 0], size: 1.06 * flashSize * k + 0.14,
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.72,
    p: {
      r1: rippleR(rippleA), w1: rippleW(rippleA),
      r2: rippleR(rippleB), w2: rippleW(rippleB),
      r3: rippleR(rippleC), w3: rippleW(rippleC),
      bloom: 0.95,
    },
  });

  // ---- 2. The cabinet panels in 3D: back, bottom, sides, shelf, top, then the doors swinging shut.
  const drawPanel = (plan: PanelPlan): void => {
    const state = (t: number): { x: number; y: number; w: number; h: number; rot: number } => {
      const f = gapOf(t, plan.at);
      const [sx, sy, s] = project(plan.hx + plan.off[0] * f, plan.hy + plan.off[1] * f, plan.z + plan.off[2] * f);
      const e = endScale(t);
      const fyaw = Math.max(0.14, Math.abs(Math.cos(plan.yaw * f)));
      const fpitch = Math.max(0.18, Math.abs(Math.cos(plan.pitch * f)));
      return {
        x: sx * e, y: sy * e,
        w: (plan.hw * s * fyaw * e) / FILL,
        h: (plan.hh * s * fpitch * e) / FILL,
        rot: plan.rot * f,
      };
    };
    fx.shape(cabinetPanel, {
      name: 'cabinet', dur: DURATION,
      pos: (u): Vec2 => {
        const st = state(u * DURATION);
        return [st.x, st.y];
      },
      size: [(u): number => state(u * DURATION).w, (u): number => state(u * DURATION).h],
      rot: (u): number => state(u * DURATION).rot,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: {
        inset: 0.17, bevel: 0.075, grain: 0.55,
        gloss: (u): number => glossAt(u * DURATION, plan.at),
        edge: (u): number => edgeAt(u * DURATION, plan.at),
        taper: 0, knobX: plan.knobX, knobR: plan.knobR,
      },
    });
  };

  const wobble = (): number => fx.rand.range(-1, 1);
  const jit = (amount: number): number => fx.rand.range(1 - amount, 1 + amount);

  // Back panel: deep behind the cabinet, coming forward into the frame.
  drawPanel({
    hx: 0, hy: tall, hw: span, hh: tall, z: -depth, at: tBack,
    off: [wobble() * 0.34 * fly, wobble() * 0.26 * fly, -1.25 * fly * jit(0.1)],
    yaw: tumble * 0.85, pitch: tumble * 0.5, rot: tumble * 0.55 * wobble(),
    knobX: 0, knobR: 0,
  });
  // Bottom rail.
  drawPanel({
    hx: 0, hy: T / 2, hw: span, hh: T / 2, z: 0, at: tBottom,
    off: [wobble() * 0.22 * fly, -0.42 * fly * jit(0.15), 0.78 * fly],
    yaw: tumble * 0.85, pitch: tumble * 0.72, rot: tumble * 0.8 * (wobble() < 0 ? -1 : 1),
    knobX: 0, knobR: 0,
  });
  // Side stiles.
  drawPanel({
    hx: -span + T / 2, hy: tall, hw: T / 2, hh: tall - T, z: 0, at: tSides,
    off: [-0.94 * fly * jit(0.08), wobble() * 0.2 * fly, 0.36 * fly],
    yaw: tumble * 0.9, pitch: 0, rot: tumble * 0.9 * (wobble() < 0 ? -1 : 1),
    knobX: 0, knobR: 0,
  });
  drawPanel({
    hx: span - T / 2, hy: tall, hw: T / 2, hh: tall - T, z: 0, at: tSides + 0.015,
    off: [0.94 * fly * jit(0.08), wobble() * 0.2 * fly, 0.36 * fly],
    yaw: -tumble * 0.9, pitch: 0, rot: -tumble * 0.9 * (wobble() < 0 ? -1 : 1),
    knobX: 0, knobR: 0,
  });
  // Interior shelf, recessed behind the doors.
  const shelfY = T + (H2 - 2 * T) * 0.56;
  const shelfT = Math.max(0.04, T * 0.55);
  drawPanel({
    hx: 0, hy: shelfY, hw: span - T, hh: shelfT / 2, z: -depth * 0.35, at: tShelf,
    off: [wobble() * 0.2 * fly, 0.46 * fly, 0.55 * fly],
    yaw: tumble * 0.6, pitch: tumble * 0.72, rot: tumble * 0.55 * wobble(),
    knobX: 0, knobR: 0,
  });
  // Top rail.
  drawPanel({
    hx: 0, hy: H2 - T / 2, hw: span, hh: T / 2, z: 0, at: tTop,
    off: [wobble() * 0.2 * fly, 0.74 * fly * jit(0.1), 0.42 * fly],
    yaw: tumble * 0.8, pitch: -tumble * 0.78, rot: tumble * 0.8 * (wobble() < 0 ? -1 : 1),
    knobX: 0, knobR: 0,
  });

  // Doors: hinged at the outer stiles, starting swung open toward the viewer and snapping shut.
  const wd = span - T - GAP / 2;
  const hd = H2 - 2 * T;
  const doorZ = 0.02;
  const drawDoor = (side: number): void => {
    const hingeX = side * (span - T);
    const freeDir = -side;
    const state = (t: number): { x: number; y: number; w: number; h: number; taper: number } => {
      const f = gapOf(t, tDoors);
      const theta = swing * f;
      const c = Math.cos(theta);
      const sn = Math.sin(theta);
      const xc = hingeX + freeDir * wd * 0.5 * c + freeDir * fly * 0.18 * f;
      const zc = doorZ + wd * 0.5 * sn + fly * 0.45 * f;
      const s = CAM / Math.max(0.7, CAM - zc);
      const e = endScale(t);
      return {
        x: xc * s * e, y: tall * e,
        w: (wd * 0.5 * s * Math.max(0.12, Math.abs(c)) * e) / FILL,
        h: (hd * 0.5 * s * e) / FILL,
        taper: freeDir * 0.16 * sn,
      };
    };
    fx.shape(cabinetPanel, {
      name: 'cabinet', dur: DURATION,
      pos: (u): Vec2 => {
        const st = state(u * DURATION);
        return [st.x, st.y];
      },
      size: [(u): number => state(u * DURATION).w, (u): number => state(u * DURATION).h],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: {
        inset: 0.17, bevel: 0.075, grain: 0.55,
        gloss: (u): number => glossAt(u * DURATION, tDoors),
        edge: (u): number => edgeAt(u * DURATION, tDoors),
        taper: (u): number => {
          const tp = state(u * DURATION).taper;
          return tp < -0.2 ? -0.2 : tp > 0.2 ? 0.2 : tp;
        },
        knobX: freeDir * 0.56, knobR: 0.22,
      },
    });
  };
  drawDoor(-1);
  drawDoor(1);

  // ---- 3. Every join of the cabinet front flashing in one quad: a small flash on each lock, then the full snap.
  const snapDur = Math.min(0.46, tail * 0.9);
  const snapSmall = Math.min(0.3, tail * 0.62);
  const seamPulse = (at: number, dur: number, amp: number): ((u: number) => number) => pulse(exitStart, at, dur, amp);
  fx.shape(cabinetSeam, {
    name: 'seams', dur: exitStart, pos: [0, tall], size: [span + SEAM_PAD, tall + SEAM_PAD],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.85,
    p: {
      halfW: span, halfH: tall, thick: T, shelfY: shelfY - tall,
      width: 0.05 * flashSize * k,
      iBottom: peak(seamPulse(tBottom, snapSmall, 0.85), seamPulse(tDoors, snapDur, 1.15)),
      iTop: peak(seamPulse(tTop, snapSmall, 0.85), seamPulse(tDoors, snapDur, 1.15)),
      iLeft: peak(seamPulse(tSides, snapSmall, 0.85), seamPulse(tDoors, snapDur, 1.15)),
      iRight: peak(seamPulse(tSides + 0.015, snapSmall, 0.85), seamPulse(tDoors, snapDur, 1.15)),
      iShelf: seamPulse(tShelf, Math.min(0.3, Math.max(0.12, tDoors - tShelf - 0.03)), 0.8),
      iCentre: seamPulse(tDoors, Math.min(0.5, tail * 0.95), 1.3),
      iOuter: seamPulse(tDoors, Math.min(0.44, tail * 0.86), 1.05),
      bead: (u): number => {
        const t = u * exitStart;
        return -1.25 + 2.5 * ease.out(clamp01((t - tDoors) / Math.max(0.1, tail * 0.72)));
      },
      flare: 0.9,
    },
  });

  // ---- 4. The flash at the join: star burst and ring in one quad, plus the light.
  const flashDur = Math.min(0.32, tail * 0.78);
  fx.shape(cabinetFlash, {
    name: 'flash', at: tDoors, dur: flashDur, pos: [0, tall], rot: fx.rand.angle(),
    size: 1.05 * flashSize * k + 0.1,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.9,
    p: {
      radius: (u): number => 0.62 * flashSize * k * (0.55 + 0.75 * ease.outCubic(Math.min(1, u / 0.55)))
        * (1 - ease.inCubic(clamp01((u - 0.5) / 0.5))),
      ringR: (u): number => (0.18 + 0.72 * ease.outCubic(clamp01(u / 0.9))) * flashSize * k,
      ringW: (u): number => keys([0, 0.02], [0.18, 0.05], [0.62, 0.024], [1, 0])(u) * flashSize * k,
      spikes: 8, sharp: 2.0, inner: 0.22, jitter: 0.5, bloom: 0.9,
    },
  });
  fx.light({
    name: 'flash', at: tDoors, dur: Math.min(0.24, flashDur), color: 'primary', pos: [0, tall],
    intensity: keys([0, 0.8], [0.12, 1.5], [0.45, 0.8], [1, 0]),
    radius: Math.max(2.2, 2.6 * flashSize),
  });

  // ---- 5. Dust puffs lifted off the floor along the base joins (3D puffs in a box volume).
  if (dustN > 0) {
    fx.field({
      name: 'dust', sprite: 'puff', at: tBottom, emit: Math.max(0.04, tDoors - tBottom), count: Math.max(1, dustN),
      life: [0.36, 0.6],
      from3d: { shape: 'box', w: 2 * span * 0.9, h: 0.05, d: 0.22, at: [0, 0.08, 0.06] },
      dir: HALF_PI, spread: 2.5, speed: [0.14, 0.85], gravity: -0.28, drag: 2.5,
      size: [0.07, 0.16], aspect: [1.1, 1.7], rot: [0, Math.PI * 2],
      sizeOver: keys([0, 0.45], [0.25, 1], [0.7, 1.12], [1, 0.08]),
      alphaOver: keys([0, 0], [0.12, 0.95], [0.6, 0.62], [1, 0]),
      color: ['secondary', 'primary', 'secondary'], glow: 0.12,
    });
  }

  // ---- 6. Sparks thrown from the joins (3D emission boxes along the seams).
  fx.field({
    name: 'sparks', sprite: 'spark', at: tBottom, emit: 0.05, count: Math.max(1, Math.round(sparksN * 0.36)),
    life: [0.2, 0.44],
    from3d: { shape: 'box', w: 2 * span * 0.78, h: 0.03, d: 0.06, at: [0, T, 0.05] },
    dir: HALF_PI, spread: 2.6, speed: [1.0 * k, 2.9 * k], gravity: 5.2, drag: 2.8,
    size: [0.048, 0.09], aspect: [1.8, 3.4], sizeOver: fall(0.3),
    color: ['core', 'accent', 'primary'], glow: 0.85,
  });
  fx.field({
    name: 'sparks', sprite: 'spark', at: tDoors, emit: 0.06, count: Math.max(1, Math.round(sparksN * 0.64)),
    life: [0.22, 0.5],
    from3d: { shape: 'box', w: 0.06, h: H2 * 0.62, d: 0.08, at: [0, tall, 0.08] },
    speed: [1.3 * k, 3.2 * k], gravity: 4.8, drag: 3.0,
    size: [0.05, 0.095], aspect: [1.9, 3.6], sizeOver: fall(0.28),
    color: ['core', 'accent', 'primary'], glow: 0.9,
  });

  // ---- 7. Little board chips tumbling across the floor (ground mesh, real gravity and floor).
  fx.mesh({
    name: 'chips', geometry: 'shards', at: tDoors, dur: Math.min(0.56, tail + 0.1),
    count: Math.max(2, Math.round(7 * fx.intensity)),
    pos: [0, 0.06, 0.06], radius: 0.12 * k,
    size: (u): number => 0.075 * k * (1 - u * u * u),
    variation: 0.5, speed: 1.15 * k, lift: 2.3 * k, gravity: 7.4, drag: 0.9, spin: 8,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.12, fallback: 'none',
  });

  // ---- 8. Sound, feel and the moment the box is closed.
  fx.sound('whoosh', { at: 0.02, pitch: 0.66, volume: 0.3 });
  fx.sound('pop', { at: tBottom, pitch: 0.8, volume: 0.4 });
  fx.sound('pop', { at: tSides, pitch: 0.9, volume: 0.4 });
  fx.sound('tick', { at: tShelf, pitch: 1.0, volume: 0.35 });
  fx.sound('pop', { at: tTop, pitch: 1.05, volume: 0.45 });
  fx.sound('click', { at: tDoors, pitch: 0.86, volume: 0.7 });
  fx.sound('hit', { at: tDoors, pitch: 0.62, volume: 0.85 });
  if (!calm) {
    fx.feel({ at: tTop, shake: 0.04 });
    fx.feel({ at: tDoors, shake: 0.13, hitstop: 22 });
  }
  fx.signal('locked', tDoors);
}

export default defineEffect({
  id: 'tech.cabinet-panel-snap',
  title: 'Cabinet panels snap together',
  category: 'tech',
  use: 'Play where a cabinet or cupboard prop assembles itself: boards fly in from space, lock into a box, and the seams flash as the doors snap shut.',
  find: {
    en: [
      'cabinet panels snap together', 'cabinet snap together seam flash', 'flat-pack cabinet assembly',
      'cupboard panels lock with seam flash', 'furniture panels join and flash', 'wardrobe doors snap shut seam',
    ],
    zh: ['柜子面板拼接闪光', '橱柜拼合接缝闪光', '柜门合拢接缝闪光', '家具拼装锁合'],
  },
  events: ['spawn', 'level.start', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2,
  extentMax: 3.55,
  center: [0, 0.82],
  kind: 'debris',
  objects: ['cabinet'],
  params: {
    span: { default: 0.62, min: 0.45, max: 0.85, about: 'Half-width of the cabinet in world units.' },
    tall: { default: 0.85, min: 0.62, max: 1.12, about: 'Half-height of the cabinet in world units.' },
    depth: { default: 0.5, min: 0.25, max: 0.8, about: 'How deep the back panel sits behind the front frame.' },
    thickness: { default: 0.13, min: 0.08, max: 0.2, about: 'Width of the frame rails, stiles and shelf boards.' },
    flyIn: { default: 1, min: 0.45, max: 1.6, about: 'How far the boards fly in from in world units.' },
    tumble: { default: 0.75, min: 0.25, max: 1.4, about: 'How much each board yaws and turns on its way in, in radians.' },
    swing: { default: 1.15, min: 0.3, max: 1.5, about: 'How far the doors swing open as they arrive, in radians.' },
    seat: { default: 0.86, min: 0.55, max: 1.05, about: 'Seconds until the doors snap shut and the seams flash.' },
    stagger: { default: 0.085, min: 0.04, max: 0.13, about: 'Seconds between each board locking into place.' },
    flashSize: { default: 1, min: 0.45, max: 1.7, about: 'Size of the join flash, seam lines and floor rings.' },
    sparks: { default: 18, min: 4, max: 40, about: 'Sparks thrown from the joins.' },
    dust: { default: 9, min: 0, max: 24, about: 'Dust puffs lifted at the base joins; 0 for none.' },
  },
  variants: {
    flatPack: {
      about: 'Boards whip in from close by and lock quickly with a crisp seam flash, like a quick flat-pack kit.',
      scale: 0.88, speed: 1.18,
      params: { flyIn: 0.55, tumble: 0.3, swing: 0.5, stagger: 0.05, sparks: 10, dust: 5, flashSize: 0.85 },
    },
    wardrobe: {
      about: 'A tall narrow wardrobe swings its doors wide and snaps shut with a long bright seam.',
      colors: ['#eac37e', '#7a4a24', '#fff0c2'],
      params: { span: 0.5, tall: 1.1, depth: 0.42, thickness: 0.085, swing: 1.45, seat: 0.98, flashSize: 1.15 },
      scale: 0.95,
    },
    heavyOak: {
      about: 'Heavy thick boards slam in slowly in a shower of sparks and sawdust.',
      colors: ['#c88f52', '#553019', '#ffe4ae'],
      speed: 0.92,
      params: { thickness: 0.15, flyIn: 1.35, tumble: 0.8, swing: 1.3, seat: 1, sparks: 34, dust: 22, flashSize: 1.35 },
    },
    whiteHot: {
      about: 'A cold bright snap with a huge white seam flash and a wide ring of light.',
      colors: ['#8ecbff', '#3253b8', '#ffffff'],
      params: { flashSize: 1.65, sparks: 28, swing: 0.7, flyIn: 0.75, dust: 8 },
    },
  },
  build(fx) { assemble(fx, false); },
  reduced(fx) { assemble(fx, true); },
});
