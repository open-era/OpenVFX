import { clamp01, defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/types.ts';
import { ticketSeal } from '../../shapes/ink-stamp-ticket.ts';

type Point = readonly [number, number];

/** A long ticket: chamfered corners and a V-cut at both short ends. */
function longTicket(): Point[] {
  return [
    [-0.93, -0.42], [0.93, -0.42], [1, -0.35], [1, -0.14], [0.84, 0], [1, 0.14],
    [1, 0.35], [0.93, 0.42], [-0.93, 0.42], [-1, 0.35], [-1, 0.14], [-0.84, 0],
    [-1, -0.14], [-1, -0.35],
  ];
}

/** A ticket stub with a torn zigzag right edge. */
function tornTicket(): Point[] {
  return [
    [-0.94, -0.46], [0.74, -0.46], [1, -0.34], [0.72, -0.27], [1, -0.12],
    [0.72, 0.02], [1, 0.16], [0.74, 0.46], [-0.94, 0.46], [-1, 0.39], [-1, -0.39],
  ];
}

/** A short slip with clipped corners. */
function slipTicket(): Point[] {
  return [
    [-0.54, -0.44], [0.54, -0.44], [0.64, -0.35], [0.64, 0.35], [0.54, 0.44],
    [-0.54, 0.44], [-0.64, 0.35], [-0.64, -0.35],
  ];
}

// Solid paper tickets cut from flat outlines: local right (x), away (y), thickness (height).
const LONG_TICKET = { kind: 'extrude' as const, outline: longTicket(), depth: 0.04 };
const TORN_TICKET = { kind: 'extrude' as const, outline: tornTicket(), depth: 0.038 };
const SLIP_TICKET = { kind: 'extrude' as const, outline: slipTicket(), depth: 0.042 };

// A turned rubber stamp: a low round base pad and a waisted turned handle above it.
const STAMP_BASE = {
  kind: 'lathe' as const,
  profile: [[0.5, 0], [0.5, 0.05], [0.44, 0.11], [0.44, 0.16]] as Point[],
  segments: 16,
};
const STAMP_HANDLE = {
  kind: 'lathe' as const,
  profile: [
    [0.34, 0.15], [0.28, 0.19], [0.13, 0.25], [0.1, 0.36], [0.1, 0.52],
    [0.16, 0.57], [0.25, 0.63], [0.28, 0.74], [0.25, 0.84], [0.15, 0.9], [0, 0.93],
  ] as Point[],
  segments: 16,
};

/** Seconds a ticket launched at `lift` with downward `gravity` and `drag` takes to touch the floor. */
function airtime(lift: number, gravity: number, drag: number): number {
  let lo = 0.05;
  let hi = 5;
  for (let i = 0; i < 28; i++) {
    const t = (lo + hi) * 0.5;
    const tau = (1 - Math.exp(-drag * t)) / drag;
    if (lift * tau - (gravity * (t - tau)) / drag > 0) lo = t;
    else hi = t;
  }
  return hi;
}

function stamping(calm: boolean) {
  return (fx: Fx) => {
    const { tickets, ticketSize, lift, flutter, spread, stampSize, splatter, inkWeight } = fx.p as Record<
      'tickets' | 'ticketSize' | 'lift' | 'flutter' | 'spread' | 'stampSize' | 'splatter' | 'inkWeight', number>;
    const k = Math.sqrt(fx.intensity);
    const press = 0.15;
    const holdEnd = 0.44;
    const gone = 0.88;
    const dur = fx.duration;
    const S = 1.08 * stampSize * k;
    const dropH = 0.92 * S;
    const liftH = 1.08 * S;
    const heightAt = (sec: number): number => {
      if (sec <= press) {
        const v = 1 - sec / press;
        return dropH * v * v;
      }
      if (sec <= holdEnd) return 0;
      const v = clamp01((sec - holdEnd) / (gone - holdEnd));
      return liftH * v * v;
    };
    const scaleAt = (sec: number): number => {
      const begin = holdEnd + 0.08;
      if (sec <= begin) return S;
      const v = clamp01((sec - begin) / (gone - begin));
      return S * (1 - ease.smooth(v));
    };
    const stampMove = (u: number): Vec3 => [0, 0, heightAt(u * gone)];
    const stampSizeAt = (u: number): number => scaleAt(u * gone);
    const grain = fx.rand.range(0.1, 6);
    const sealTurn = fx.rand.angle();
    const startTurn = fx.rand.angle();
    const sealR = 0.6 * S;

    // 1. The ink seal pressed into the floor: hidden under the resting stamp, revealed as it lifts.
    const printSize = keys([0, 0.93], [0.035, 1.03], [0.09, 1], [1, 1]);
    fx.shape(ticketSeal, {
      name: 'inkPrint', space: 'ground', at: press, dur: dur - press, pos: [0, 0, 0.007], rot: sealTurn, glow: 0,
      size: u => sealR * printSize(u), alpha: keys([0, 1], [0.7, 1], [1, 0]),
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: { tooth: 0.034, grain, weight: inkWeight },
    });

    // 2. The stamp prop: drops from above onto the floor, holds pressed, then lifts away and shrinks out.
    fx.mesh({
      name: 'stamp', geometry: STAMP_BASE, at: 0, dur: gone, size: stampSizeAt, pos: stampMove, variation: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: 0.04, fallback: 'none',
    });
    fx.mesh({
      name: 'stamp', geometry: STAMP_HANDLE, at: 0, dur: gone, size: stampSizeAt, pos: stampMove, variation: 0,
      color: 'primary', color2: 'accent', color3: 'secondary', rim: 0.6, emissive: 0.06, fallback: 'none',
    });

    // 3. Ink squeezed from under the pad rim hops out over the floor and fades.
    fx.field({
      name: 'inkDrips', sprite: 'drop', space: 'ground',
      at: press, emit: 0.055, count: Math.max(1, Math.round(splatter * fx.intensity * (calm ? 0.5 : 1))),
      life: [0.34, 0.56], from: { shape: 'ring', r: sealR * 0.86 },
      tilt: 0.58, speed: [0.8, 2.0], gravityZ: -5.2, drag: 1.9, dragZ: 1.1,
      size: [0.03, 0.058], sizeOver: fall(0.25), alphaOver: fade(0.06, 0.34),
      color: ['secondary', 'primary', 'accent'], glow: 0.16,
    });

    // 4. Paper tickets burst up from around the pad and flutter down, tumbling in the air.
    const n = Math.max(3, Math.round(tickets * fx.intensity * (calm ? 0.55 : 1)));
    const nLong = Math.max(1, Math.round(n * 0.4));
    const nTorn = Math.max(1, Math.round(n * 0.32));
    const nSlip = Math.max(1, n - nLong - nTorn);
    const T = ticketSize * k;
    const drag = 1.45;
    const tail = (u: number): number => 1 - ease.smooth(clamp01((u - 0.78) / 0.22));
    const spinK = flutter * (calm ? 2.2 : 4.3);
    const speedK = spread * (calm ? 0.6 : 1) * 1.05;
    const liftK = calm ? 0.62 : 1;

    const liftA = lift * liftK;
    const airA = airtime(liftA, 3.35, drag);
    const beginA = press + 0.02;
    const durA = Math.max(0.45, Math.min(dur - beginA - 0.05, airA + 0.03));
    const phaseA = fx.rand.range(0, 6.2831853);
    fx.mesh({
      name: 'tickets', geometry: LONG_TICKET, count: nLong, at: beginA, dur: durA,
      size: u => T * tail(u), pos: [0, 0, 0.015], radius: 0.5 * S, speed: speedK, lift: liftA, gravity: 3.35, drag,
      spin: spinK, tilt: u => 0.55 + 0.35 * Math.sin(u * 11 + phaseA), rot: startTurn, variation: 0.36,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.05, fallback: 'none',
    });

    const liftB = lift * 0.93 * liftK;
    const airB = airtime(liftB, 3.55, drag);
    const beginB = press + 0.07;
    const durB = Math.max(0.45, Math.min(dur - beginB - 0.05, airB + 0.03));
    const phaseB = fx.rand.range(0, 6.2831853);
    fx.mesh({
      name: 'tickets', geometry: TORN_TICKET, count: nTorn, at: beginB, dur: durB,
      size: u => T * 0.94 * tail(u), pos: [0, 0, 0.015], radius: 0.48 * S, speed: speedK * 0.94, lift: liftB, gravity: 3.55, drag,
      spin: -spinK * 0.85, tilt: u => 0.62 + 0.32 * Math.sin(u * 12.5 + phaseB), rot: startTurn + 0.9, variation: 0.36,
      color: 'secondary', color2: 'accent', color3: 'primary', rim: 0.5, emissive: 0.05, fallback: 'none',
    });

    const liftC = lift * 0.86 * liftK;
    const airC = airtime(liftC, 3.8, drag);
    const beginC = press + 0.115;
    const durC = Math.max(0.45, Math.min(dur - beginC - 0.05, airC + 0.03));
    const phaseC = fx.rand.range(0, 6.2831853);
    fx.mesh({
      name: 'stubs', geometry: SLIP_TICKET, count: nSlip, at: beginC, dur: durC,
      size: u => T * 1.05 * tail(u), pos: [0, 0, 0.015], radius: 0.46 * S, speed: speedK * 0.87, lift: liftC, gravity: 3.8, drag,
      spin: spinK * 1.15, tilt: u => 0.5 + 0.4 * Math.sin(u * 13 + phaseC), rot: startTurn + 1.8, variation: 0.36,
      color: 'accent', color2: 'primary', color3: 'secondary', rim: 0.5, emissive: 0.05, fallback: 'none',
    });

    fx.sound('whoosh', { at: 0.01, volume: 0.2, pitch: 1.35 });
    fx.sound('heavy', { at: press, volume: 0.62, pitch: 0.9 });
    fx.sound('whoosh', { at: press + 0.06, volume: 0.18, pitch: 1.75 });
    fx.feel({ at: press, shake: 0.12 });
  };
}

export default defineEffect({
  id: 'impact.ink-stamp-ticket-flutter',
  title: 'Tickets flutter under ink stamp',
  category: 'impact',
  use: 'Play where a rubber stamp slams onto a counter of paper tickets, printing its ink seal as the tickets flutter up around it.',
  find: {
    en: ['tickets flutter under ink stamp', 'ink stamp with fluttering tickets', 'stamped ticket stubs scatter', 'rubber stamp ticket flurry'],
    zh: ['印章落下票根纷飞', '盖章时纸票飘起', '墨印下的纸票飞舞', '印章与纷飞的票根'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 2,
  extent: 2.0,
  extentMax: 3.15,
  kind: 'debris',
  objects: ['stamp'],
  params: {
    tickets: { default: 12, min: 5, max: 20, about: 'Number of paper tickets flung up by the stamp.' },
    ticketSize: { default: 0.31, min: 0.22, max: 0.44, about: 'Half-length of the longest ticket.' },
    lift: { default: 3.2, min: 2.6, max: 4.0, about: 'Upward launch speed of the tickets in units per second.' },
    flutter: { default: 1, min: 0.55, max: 1.55, about: 'How fast the tickets tumble and rock as they drift down.' },
    spread: { default: 1.7, min: 0.95, max: 2.25, about: 'How far outward the tickets drift from the stamp.' },
    stampSize: { default: 1, min: 0.78, max: 1.22, about: 'Size of the ink stamp prop and its seal.' },
    splatter: { default: 16, min: 6, max: 28, about: 'Number of ink droplets squeezed out around the pad.' },
    inkWeight: { default: 1, min: 0.72, max: 1.3, about: 'Thickness and wear of the printed ink seal.' },
  },
  variants: {
    burst: {
      about: 'A big push throws a wide, dense cloud of fast-spinning tickets.',
      params: { tickets: 19, lift: 3.9, spread: 2.2, flutter: 1.45, splatter: 26 }, speed: 1.1,
    },
    drift: {
      about: 'A gentle press lets a few large tickets float down slowly.',
      colors: ['#e9b44c', '#7c3f22', '#fff0c2'],
      params: { tickets: 6, lift: 2.7, spread: 1, flutter: 0.6, ticketSize: 0.44 }, speed: 0.85,
    },
    heavy: {
      about: 'A large heavy stamp leaves a thick crimson seal and splashes ink around.',
      colors: ['#9d1b2b', '#4a0f1c', '#e8867a'],
      params: { stampSize: 1.2, inkWeight: 1.28, splatter: 27, spread: 1.85 },
    },
    paperRain: {
      about: 'Only the tickets flutter over the ink mark, with the stamp prop hidden.',
      parts: { stamp: { off: true } },
      params: { tickets: 16, lift: 3.5, flutter: 1.2 }, speed: 0.95,
    },
  },
  build: stamping(false),
  reduced: stamping(true),
});
