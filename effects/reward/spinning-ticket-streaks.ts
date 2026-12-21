import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { spinningTicket } from '../../shapes/spinning-ticket.ts';

const DURATION = 1.7;
const DEPTH_PERSPECTIVE = 0.085;

type Params = 'count' | 'size' | 'reach' | 'spin' | 'streak' | 'width' | 'droop' | 'glitter' | 'depth';

interface Flight {
  azimuth: number;
  curl: number;
  travel: number;
  lift: number;
  droop: number;
  sway: number;
  phase: number;
  dir: number;
}

const TICKET_INKS: readonly (readonly [Role, Role, Role])[] = [
  ['primary', 'secondary', 'accent'],
  ['accent', 'primary', 'core'],
  ['secondary', 'accent', 'primary'],
  ['core', 'secondary', 'accent'],
  ['primary', 'accent', 'secondary'],
  ['accent', 'secondary', 'core'],
];

const STREAK_INKS: readonly (readonly Role[])[] = [
  ['primary', 'accent', 'core', 'secondary'],
  ['accent', 'core', 'primary', 'secondary'],
  ['secondary', 'primary', 'accent', 'core'],
  ['core', 'accent', 'secondary', 'primary'],
  ['primary', 'core', 'accent', 'secondary'],
  ['accent', 'secondary', 'core', 'primary'],
];

function ticketStreaks(fx: Fx, calm: boolean): void {
  const { count, size, reach, spin, streak, width, droop, glitter, depth } = fx.p as Record<Params, number>;
  const n = Math.max(3, Math.round(count * (calm ? 0.6 : 1)));
  const reachNow = reach * (calm ? 0.82 : 1);
  const spins = spin * (calm ? 0.28 : 1);
  const streakSpan = clamp01(streak * (calm ? 1.15 : 1));
  const droopNow = droop * (calm ? 0.7 : 1);
  const baseAngle = fx.rand.range(0, TAU);
  const kSize = Math.sqrt(fx.intensity);

  const flights: Flight[] = [];
  for (let i = 0; i < n; i += 1) {
    const az = baseAngle + ((i + fx.rand.range(-0.22, 0.22)) / n) * TAU;
    const elev = fx.rand.range(-1, 1) * 0.62 * depth;
    flights.push({
      azimuth: az,
      curl: fx.rand.range(-0.5, 0.5),
      travel: reachNow * Math.cos(elev),
      lift: reachNow * Math.sin(elev),
      droop: droopNow * fx.rand.range(0.84, 1.16),
      sway: reachNow * fx.rand.range(0.02, 0.055),
      phase: fx.rand.range(0, TAU),
      dir: fx.rand.sign(),
    });
  }

  // A ticket's flight is designed in space: it leaves the origin along a tilted 3D direction, curls sideways,
  // droops under its own weight and is projected with a mild perspective from its depth.
  const posAt = (f: Flight, s: number): readonly [number, number, number] => {
    const sC = clamp01(s);
    const q = 1 - Math.pow(1 - sC, 2.2);
    const ang = f.azimuth + f.curl * q;
    const along = f.travel * q;
    const sw = f.sway * q * (1 - q) * 4 * Math.sin(f.phase + sC * TAU * 1.35);
    const x = along * Math.cos(ang) - Math.sin(ang) * sw;
    const y = along * Math.sin(ang) - f.droop * sC * sC + Math.cos(ang) * sw;
    const z = f.lift * q;
    const persp = 1 / (1 + z * DEPTH_PERSPECTIVE);
    return [x * persp, y * persp, persp];
  };

  // Launch pop behind the burst.
  fx.shape(burst, {
    name: 'pop', dur: calm ? 0.34 : 0.28, pos: [0, 0],
    size: (0.52 + 0.24 * reachNow) * kSize,
    color: 'core', color2: 'accent', glow: 0.7, alpha: u => Math.pow(clamp01(1 - u), 1.6),
    p: { radius: u => 0.12 + 0.86 * ease.outCubic(u), spikes: 9, sharp: 1.6, inner: 0.2, jitter: 0.55 },
  });

  // Colorful streaks trailing each ticket. Consecutive ribbons batch into one draw item.
  const closeUp = (u: number): number => clamp01((0.95 - u) / 0.12);
  for (let i = 0; i < n; i += 1) {
    const f = flights[i]!;
    const depthScale = posAt(f, 0.55)[2];
    fx.ribbon({
      name: 'streaks', dur: DURATION, segments: 16,
      path: (s) => {
        const p = posAt(f, s);
        return [p[0], p[1]];
      },
      head: (u) => clamp01(u),
      tail: (u) => clamp01(u - streakSpan * closeUp(u)),
      width: (u) => width * keys([0, 0], [0.06, 1], [0.74, 1], [1, 0])(u),
      taper: (q) => depthScale * (0.12 + 0.88 * Math.pow(clamp01(q), 0.72)),
      color: STREAK_INKS[i % STREAK_INKS.length]!,
      alpha: 1, glow: 0.62,
    });
  }

  // Colorful sparkling spray emitted in 3D from a small sphere around the burst.
  const g = Math.max(4, Math.round(glitter));
  fx.field({
    name: 'sparks', sprite: 'spark', count: Math.round(g * 0.8), emit: calm ? 0.42 : 0.2,
    life: [0.5, 0.95], from3d: { shape: 'sphere', r: 0.12 * reachNow }, from: { shape: 'disc', r: 0.12 * reachNow },
    speed: [0.7 * reachNow, 1.8 * reachNow], gravity: 1.35, gravityZ: 0.22, drag: 1.6, dragZ: 1.6,
    size: [0.065, 0.125], sizeOver: u => 1 - 0.6 * u, aspect: [1.7, 2.5], rot: 'velocity',
    color: ['core', 'accent', 'primary', 'secondary'], alphaOver: u => Math.pow(clamp01(1 - u), 1.1), glow: 0.9,
  });
  fx.field({
    name: 'sparks', sprite: 'mote', count: Math.round(g * 0.55), emit: calm ? 0.5 : 0.28,
    life: [0.68, 1.2], from3d: { shape: 'sphere', r: 0.22 * reachNow }, from: { shape: 'disc', r: 0.22 * reachNow },
    speed: [0.45 * reachNow, 1.35 * reachNow], gravity: 0.7, gravityZ: -0.18, drag: 1.35, dragZ: 1.35,
    size: [0.07, 0.135], sizeOver: u => 1 - 0.5 * u, spin: [-3, 3],
    color: ['secondary', 'accent', 'core'], alphaOver: fade(0.1, 0.45), glow: 0.9,
  });

  // Spinning tickets on top.
  for (let i = 0; i < n; i += 1) {
    const f = flights[i]!;
    const inks = TICKET_INKS[i % TICKET_INKS.length]!;
    const spinPhase = fx.rand.range(0, TAU);
    const flipPhase = fx.rand.range(0, TAU);
    const turn = spins * TAU * f.dir;
    const flipRate = turn * 0.56;
    const enter = (u: number): number => 0.18 + 0.82 * clamp01(u / 0.1);
    const exit = (u: number): number => Math.pow(clamp01((1 - u) / 0.3), 0.9);
    fx.shape(spinningTicket, {
      name: 'tickets', dur: DURATION,
      pos: (u) => {
        const p = posAt(f, u);
        return [p[0], p[1]];
      },
      size: (u) => size * kSize * posAt(f, u)[2] * enter(u) * exit(u),
      rot: (u) => spinPhase + turn * u,
      color: inks[0], color2: inks[1], color3: inks[2], glow: 0.08,
      p: {
        face: (u) => 0.36 + 0.64 * Math.abs(Math.cos(flipPhase + flipRate * u)),
        gleam: (u) => 0.95 * Math.cos(flipPhase + flipRate * u + 0.6),
        bend: (u) => 0.05 * Math.sin(flipPhase + flipRate * u * 0.5),
      },
    });
  }

  fx.sound('pop', { volume: 0.5, pitch: 1.25 });
  fx.sound('sparkle', { at: 0.06, volume: 0.34, pitch: 1.15 });
  fx.sound('whoosh', { at: 0.03, volume: 0.24, pitch: 1.4 });
  if (!calm) fx.feel({ shake: 0.08 });
}

export default defineEffect({
  id: 'reward.spinning-ticket-streaks',
  title: 'Spinning ticket streaks',
  category: 'reward',
  use: 'Play at a prize payout, lucky draw or arcade ticket burst to fling spinning tickets out with colorful streaks.',
  find: {
    en: ['spinning tickets leaving colorful streaks', 'spinning prize tickets', 'ticket burst with streaks', 'lucky draw tickets flying', 'arcade ticket payout'],
    zh: ['旋转彩票拖出彩色轨迹', '旋转票券彩色拖尾', '幸运抽奖飞票', '彩色拖尾门票飞舞'],
  },
  events: ['reward.big', 'pickup.item', 'score.gain'],
  timing: 'once', duration: DURATION, extent: 2.9, extentMax: 4.6,
  kind: 'spray', objects: [],
  params: {
    count: { default: 6, min: 3, max: 10, about: 'Number of spinning tickets in the burst.' },
    size: { default: 0.5, min: 0.3, max: 0.62, about: 'Half-size of one spinning ticket.' },
    reach: { default: 1.8, min: 1.1, max: 2.3, about: 'How far from the centre the tickets fly, in effect units.' },
    spin: { default: 2.4, min: 0.8, max: 4.6, about: 'Whole turns each ticket makes over its flight.' },
    streak: { default: 0.62, min: 0.2, max: 0.9, about: 'Share of the flight each colorful streak trails behind its ticket.' },
    width: { default: 0.26, min: 0.12, max: 0.38, about: 'Width of each colorful streak in effect units.' },
    droop: { default: 0.7, min: 0.15, max: 1.5, about: 'How far the ticket paths curve downward at the end of the flight.' },
    depth: { default: 0.7, min: 0.1, max: 1.3, about: 'How far launch directions fan toward and away from the viewer.' },
    glitter: { default: 36, min: 10, max: 64, about: 'Number of colorful sparkles and glitter motes in the burst.' },
  },
  variants: {
    jackpot: { about: 'A big gold payout of larger tickets with long streaks and a fast spin.',
      colors: ['#ffd447', '#ff8a1f', '#fff6cc'], params: { count: 9, size: 0.58, reach: 2.1, spin: 3.2, streak: 0.78, width: 0.3, glitter: 60 } },
    trickle: { about: 'A quiet small drop of a few slow tickets with short streaks for a minor win.',
      colors: ['#ff5f9e', '#7a4dff', '#a8f5ff'], speed: 0.85, params: { count: 4, size: 0.38, reach: 1.3, spin: 1.1, streak: 0.36, width: 0.16, droop: 0.45, glitter: 16 } },
    shower: { about: 'A dense rainy burst of many small tickets with thin bright streaks.',
      colors: ['#4de2ff', '#3a6bff', '#ffe66b'], speed: 1.15, params: { count: 10, size: 0.34, reach: 2.2, spin: 3.8, streak: 0.42, width: 0.14, droop: 1.15, glitter: 64 } },
    ribbonsOnly: { about: 'Pure colorful streaks and sparkles with the tickets and launch pop hidden.',
      parts: { tickets: { off: true }, pop: { off: true } }, params: { count: 5, streak: 0.88, width: 0.36, spin: 1.6, size: 0.42, glitter: 28 } },
  },
  build: (fx) => ticketStreaks(fx, false),
  reduced: (fx) => ticketStreaks(fx, true),
});
