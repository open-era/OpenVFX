import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { busCabin, busLamp, busPools, busSeats, busWindows } from '../../shapes/bus-cabin-lights-out.ts';

type Params = 'count' | 'length' | 'lampSize' | 'glowSize' | 'stepTime' | 'flicker' | 'spread' | 'reverse' | 'dust';

const DURATION = 2.7;
/** Seconds into the play when the first ceiling light cuts out. */
const START = 0.45;
/** Cabin centre height in effect units (2D framing centre and 3D camera target). */
const CY = 1.08;
const HALF_H = 1.10;
const FLOOR = 0.06;
const CEIL = 2.04;
const ROOF = 2.16;
const LAMP_Y = 1.95;
/** Ceiling light glow billboards stand just in front of their housings. */
const LAMP_Z = 0.13;
/** Lit window glass stands just proud of the far wall, behind the seat backs. */
const WINDOW_Z = -0.445;
/** Ground-layer pool row sits on the cabin floor in the aisle and near its floor line in 2D. */
const POOL_AWAY = -0.02;
const POOL_HEIGHT = 0.09;
/** The whole picture is gone a little before the end, leaving the stepped themes room to settle. */
const FADE_END = 0.94;

type Solid = { kind: 'custom'; positions: number[]; indices: number[] };

/** Clean black-box solid of the bus cabin: floor, window wall, end walls, roof beam, seats and lamp housings. */
function makeCabin(halfL: number, lampXs: readonly number[], lampHX: number): Solid {
  const positions: number[] = [];
  const indices: number[] = [];
  // Local axes: x right, a away (world -z), u up (world y).
  const box = (x0: number, x1: number, a0: number, a1: number, u0: number, u1: number): void => {
    const base = positions.length / 3;
    for (const u of [u0, u1]) for (const a of [a0, a1]) for (const x of [x0, x1]) positions.push(x, a, u);
    const P = (xi: number, ai: number, ui: number): number => base + ui * 4 + ai * 2 + xi;
    const quad = (a: number, b: number, c: number, d: number): void => { indices.push(a, b, c, a, c, d); };
    quad(P(0, 0, 0), P(0, 1, 0), P(1, 1, 0), P(1, 0, 0)); // bottom
    quad(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)); // top
    quad(P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0)); // -x
    quad(P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), P(1, 0, 1)); // +x
    quad(P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1)); // near (-a)
    quad(P(0, 1, 0), P(0, 1, 1), P(1, 1, 1), P(1, 1, 0)); // far (+a)
  };
  const WX0 = -halfL + 0.10;
  const WX1 = halfL - 0.10;
  const WY0 = 0.90;
  const WY1 = 1.64;
  const FAR0 = 0.50;
  const FAR1 = 0.58;

  // Floor slab and far (window) wall sill and header.
  box(-halfL, halfL, -0.56, FAR1, 0, FLOOR);
  box(-halfL, halfL, FAR0, FAR1, FLOOR, WY0);
  box(-halfL, halfL, FAR0, FAR1, WY1, CEIL);
  // End walls.
  box(-halfL, -halfL + 0.10, -0.56, FAR1, FLOOR, CEIL);
  box(halfL - 0.10, halfL, -0.56, FAR1, FLOOR, CEIL);
  // Mullions between four window panes.
  const paneW = (WX1 - WX0) * 0.25;
  for (let k = 1; k < 4; k++) {
    const mx = WX0 + k * paneW;
    box(mx - 0.04, mx + 0.04, FAR0, FAR1, WY0, WY1);
  }
  // Roof beam over the far half of the cabin, leaving the near side open.
  box(-halfL, halfL, -0.10, FAR1, CEIL, ROOF);
  // Ceiling grab rail above the benches.
  box(-halfL + 0.22, halfL - 0.22, 0.30, 0.36, 1.78, 1.84);
  // Ceiling lamp housings hanging under the roof beam.
  for (const lx of lampXs) box(lx - lampHX, lx + lampHX, -0.10, 0.10, 1.86, CEIL);
  return { kind: 'custom', positions, indices };
}

/** The row of benches along the window wall, as up to four solid benches. */
function makeSeats(halfL: number): Solid {
  const positions: number[] = [];
  const indices: number[] = [];
  const box = (x0: number, x1: number, a0: number, a1: number, u0: number, u1: number): void => {
    const base = positions.length / 3;
    for (const u of [u0, u1]) for (const a of [a0, a1]) for (const x of [x0, x1]) positions.push(x, a, u);
    const P = (xi: number, ai: number, ui: number): number => base + ui * 4 + ai * 2 + xi;
    const quad = (a: number, b: number, c: number, d: number): void => { indices.push(a, b, c, a, c, d); };
    quad(P(0, 0, 0), P(0, 1, 0), P(1, 1, 0), P(1, 0, 0));
    quad(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1));
    quad(P(0, 0, 0), P(0, 0, 1), P(0, 1, 1), P(0, 1, 0));
    quad(P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), P(1, 0, 1));
    quad(P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1));
    quad(P(0, 1, 0), P(0, 1, 1), P(1, 1, 1), P(1, 1, 0));
  };
  const interior = halfL - 0.10;
  const stepSeat = 2 * interior * 0.25;
  const bh = Math.min(0.34, stepSeat * 0.44);
  for (let j = 0; j < 4; j++) {
    const cx = -interior + (j + 0.5) * stepSeat;
    box(cx - bh, cx + bh, 0.08, 0.40, 0.44, 0.64); // cushion
    box(cx - bh, cx - bh + 0.10, 0.08, 0.40, 0.64, 1.30); // backrest at the rear side
  }
  return { kind: 'custom', positions, indices };
}

/** Mirrors the shader's busLampPw so each lamp, pool, window and cabin light agrees on every cut. */
function lampPower(t: number, rank: number, stepTime: number, flicker: number, play: number): number {
  const cut = START + rank * stepTime;
  if (t >= cut) return 0;
  const shimmer = 1 - 0.1 * flicker * (0.5 + 0.5 * Math.sin(t * 9 + rank * 2.1 + play * 6.2831853));
  const w = 0.16 * (0.35 + 0.65 * flicker);
  if (flicker > 0 && t > cut - w) {
    const k = Math.min(1, Math.max(0, (t - (cut - w)) / w));
    const osc = 0.5 + 0.3 * Math.sin(t * 43 + rank * 2.3 + play * 6.2831853) + 0.2 * Math.sin(t * 67 - rank * 1.9 + play * 3.1);
    const amp = flicker * (0.35 + 0.65 * k);
    return Math.max(0, shimmer * (1 - amp * (0.55 + 0.45 * osc)));
  }
  return shimmer;
}

function compose(fx: Fx<Params>): void {
  const { count, length, lampSize, glowSize, stepTime, flicker, spread, reverse, dust } = fx.p;
  const n = Math.max(3, Math.round(count));
  const halfL = length * 0.5;
  const span = Math.max(1.4, length - 1.2);
  const play = fx.rand.range(0, 1);
  const seedX = fx.rand.range(-0.055, 0.055);
  const lampHX = lampSize + 0.08;
  const rev = reverse > 0.5 ? 1 : 0;
  const lastCut = START + (n - 1) * stepTime;
  const fadeEnd = DURATION * FADE_END;
  const fadeStart = Math.min(fadeEnd - 0.36, lastCut + 0.3);
  const f0 = fadeStart / DURATION;
  const f1 = fadeEnd / DURATION;
  const fade = (u: number): number => (u <= f0 ? 1 : Math.pow(Math.max(0, 1 - (u - f0) / (f1 - f0)), 1.5));

  const lampX = (i: number): number => -span * 0.5 + (span * i) / (n - 1) + seedX;
  const lampXs: number[] = [];
  for (let i = 0; i < n; i++) lampXs.push(lampX(i));

  // Four interior fill lights that dim with the nearest lamps, so the solid cabin darkens left to right in 3D.
  for (let q = 0; q < 4; q++) {
    const qx = (-0.75 + 1.5 * q / 3) * (halfL - 0.35);
    const weights: number[] = [];
    let wsum = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.max(0.05, 1 - Math.abs(lampXs[i]! - qx) / (halfL * 0.95));
      weights.push(w);
      wsum += w;
    }
    fx.light({
      name: 'cabin', at: 0, dur: DURATION, pos: [qx, 1.8, 0.05],
      color: 'core', radius: halfL * 0.85,
      intensity: (u: number): number => {
        const t = u * DURATION;
        let lit = 0;
        for (let i = 0; i < n; i++) {
          const rank = rev ? n - 1 - i : i;
          lit += (weights[i] ?? 1) * lampPower(t, rank, stepTime, flicker, play);
        }
        return 0.55 * (lit / wsum) * fade(u);
      },
    });
  }

  // Bus body: a real solid diorama in 3D, and its painted cutaway silhouette in flat views.
  fx.mesh({
    name: 'cabin', geometry: makeCabin(halfL, lampXs, lampHX), size: 1, count: 1, variation: 0,
    pos: [0, 0, 0], rot: 0, tilt: 0, spin: 0, speed: 0, lift: 0, gravity: 0, drag: 0,
    dur: DURATION, color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.4, emissive: 0.05, alpha: fade,
    fallback: {
      shape: busCabin,
      spec: {
        name: 'cabin', at: 0, dur: DURATION, pos: [0, CY, 0], size: [halfL + 0.06, HALF_H],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, alpha: fade,
        p: {
          qw: halfL + 0.06, qh: HALF_H, cy: CY, halfL, count: n, span, start: START, stepT: stepTime,
          rev, flick: flicker, play, seedX, lampSize, lampHX,
        },
      },
    },
  });

  // The benches along the window wall: their own solid batch painted in the accent colour.
  fx.mesh({
    name: 'seats', geometry: makeSeats(halfL), size: 1, count: 1, variation: 0,
    pos: [0, 0, 0], rot: 0, tilt: 0, spin: 0, speed: 0, lift: 0, gravity: 0, drag: 0,
    dur: DURATION, color: 'accent', color2: 'secondary', color3: 'primary',
    rim: 0.45, emissive: 0.06, alpha: fade,
    fallback: {
      shape: busSeats,
      spec: {
        name: 'seats', at: 0, dur: DURATION, pos: [0, CY, 0], size: [halfL + 0.06, HALF_H],
        color: 'accent', color2: 'primary', color3: 'core', glow: 0, alpha: fade,
        p: {
          qw: halfL + 0.06, qh: HALF_H, cy: CY, halfL, count: n, span, start: START, stepT: stepTime,
          rev, flick: flicker, play, seedX,
        },
      },
    },
  });

  // Lit glass of the cabin side windows, dimming with the nearest lamps.
  fx.shape(busWindows, {
    name: 'windows', at: 0, dur: DURATION, pos: [0, CY, WINDOW_Z], facing: 'upright',
    size: [halfL + 0.06, HALF_H],
    color: 'primary', color2: 'core', color3: 'accent', glow: 0.4, alpha: fade,
    p: {
      qw: halfL + 0.06, qh: HALF_H, cy: CY, halfL, count: n, span, start: START, stepT: stepTime,
      rev, flick: flicker, play, seedX,
    },
  });

  // Pools of light on the cabin floor under each lamp.
  const poolSy = spread * 0.55;
  const poolQh = poolSy * 1.2 + 0.04;
  const poolQw = halfL + 0.30;
  fx.shape(busPools, {
    name: 'pools', at: 0, dur: DURATION, space: 'ground',
    pos: [0, POOL_AWAY, POOL_HEIGHT], size: [poolQw, poolQh],
    color: 'primary', color2: 'core', color3: 'accent', glow: 0.35, alpha: fade,
    p: {
      qw: poolQw, qh: poolQh, count: n, span, start: START, stepT: stepTime, rev, flick: flicker, play, seedX,
      sx: spread, sy: poolSy,
    },
  });

  // Each ceiling lamp: one glowing strip panel and halo at its own place in space.
  const quadHalf = Math.max(glowSize, lampSize + 0.16);
  for (let i = 0; i < n; i++) {
    const lx = lampXs[i]!;
    const rank = rev ? n - 1 - i : i;
    fx.shape(busLamp, {
      name: 'lamps', at: 0, dur: DURATION, pos: [lx, LAMP_Y, LAMP_Z],
      size: [quadHalf, quadHalf],
      color: 'primary', color2: 'core', color3: 'accent', glow: 0.9, alpha: fade,
      p: {
        qw: quadHalf, qh: quadHalf, pw: lampSize, ph: 0.085, gr: glowSize,
        power: (u: number): number => lampPower(u * DURATION, rank, stepTime, flicker, play),
      },
    });
  }

  // Dust motes drifting through the lit air of the cabin, filling its depth in 3D.
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.04, emit: 0.95,
    count: Math.round(dust * fx.intensity), life: [0.85, 1.55],
    from3d: { shape: 'box', w: Math.max(1.2, halfL * 1.65), h: 1.65, d: 0.72, at: [0, 1.06, 0] },
    speed: [0.02, 0.16], drag: 0.7, gravity: -0.28,
    size: [0.02, 0.048],
    sizeOver: keys([0, 0.65], [0.35, 1], [1, 0.8]),
    alphaOver: keys([0, 0], [0.14, 0.9], [0.72, 0.7], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.85,
  });

  // A relay click as each ceiling light cuts out, brighter near the front of the bus.
  for (let i = 0; i < n; i++) {
    const rank = rev ? n - 1 - i : i;
    const f = rank / Math.max(1, n - 1);
    fx.sound('click', { at: START + rank * stepTime - 0.01, volume: 0.44 + 0.26 * (1 - f), pitch: 1.3 - 0.42 * f });
  }
}

export default defineEffect({
  id: 'vehicle.bus-cabin-lights-out',
  title: 'Bus cabin lights out',
  category: 'vehicle',
  use: 'Play on a bus or coach interior at night when its ceiling lights cut out one by one down the aisle.',
  find: {
    en: [
      'bus lights shut off sequentially',
      'bus interior lights going out one by one',
      'coach ceiling lights shutting off in sequence',
      'bus cabin blackout',
      'night bus lights cut out in order',
    ],
    zh: ['公交车灯依次熄灭', '巴士车厢灯逐个关闭', '客车顶灯依次灭掉', '夜班公交熄灯'],
  },
  events: ['scene.change', 'game.over'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  extentMax: 3.05,
  center: [0, CY],
  kind: 'lamprow',
  objects: ['cabin', 'seats', 'windows'],
  params: {
    count: { default: 5, min: 3, max: 6, about: 'Number of ceiling lights along the bus cabin.' },
    length: { default: 4.4, min: 3.4, max: 5.4, about: 'Length of the bus cabin in effect units.' },
    lampSize: { default: 0.34, min: 0.22, max: 0.46, about: 'Half length of each glowing ceiling light.' },
    glowSize: { default: 0.46, min: 0.3, max: 0.66, about: 'Radius of the soft halo around each ceiling light.' },
    stepTime: { default: 0.3, min: 0.16, max: 0.34, about: 'Seconds between one ceiling light cutting out and the next.' },
    flicker: { default: 0.7, min: 0, max: 1, about: 'How much each light stutters before it cuts out; 0 for a clean switch.' },
    spread: { default: 0.5, min: 0.32, max: 0.68, about: 'Half width of the pool of light on the cabin floor under each lamp.' },
    reverse: { default: 0, min: 0, max: 1, about: '0 starts the blackout at the rear end; above halfway it starts at the front end.' },
    dust: { default: 14, min: 4, max: 26, about: 'Motes of dust drifting in the lit cabin air.' },
  },
  variants: {
    cityNight: {
      about: 'Cool white lights cut out quickly down a long city bus in the dark.',
      colors: ['#a8dcff', '#25396e', '#63c9ff', '#f3fbff'],
      params: { count: 6, length: 5.0, stepTime: 0.22, glowSize: 0.42, flicker: 0.45, spread: 0.45 },
    },
    emergency: {
      about: 'Three broad amber warning lights stutter and die from the front toward the rear.',
      colors: ['#ff9a3c', '#7c2338', '#ff5a3a', '#fff3c4'],
      params: { count: 3, lampSize: 0.44, glowSize: 0.64, stepTime: 0.34, flicker: 1, reverse: 1, spread: 0.62 },
    },
    coach: {
      about: 'A long quiet intercity coach whose six narrow lamps go out slowly one after another.',
      colors: ['#ffe2a8', '#5a3f66', '#ff9d5c', '#fffaf0'],
      params: { count: 6, length: 5.3, lampSize: 0.26, glowSize: 0.38, stepTime: 0.32, flicker: 0.3, spread: 0.6 },
      speed: 0.92,
    },
    shortHop: {
      about: 'A short shuttle bus with four wide lights that snap out quickly among extra dust.',
      colors: ['#9bffd6', '#1f5c66', '#54e6ff', '#f4fff9'],
      params: { count: 4, length: 3.5, lampSize: 0.42, glowSize: 0.54, stepTime: 0.18, flicker: 0.85, spread: 0.66, dust: 24 },
      speed: 1.1,
    },
  },
  build(fx) {
    compose(fx);
  },
});
