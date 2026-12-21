import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { curledBugHead, curledBugLegs, curledBugShell } from '../../shapes/curled-bug-rocking.ts';

type Controls = 'size' | 'plates' | 'curlTime' | 'rocks' | 'rockAngle' | 'damping' | 'settle' | 'sway' | 'dust';
const DURATION = 4;
/** Radius of the curled ball in the shape's own uv units (the floor line is at uv.y = -RB). */
const RB = 0.78;

function bugSettle(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { size, plates, curlTime, rocks, rockAngle, damping, settle, sway, dust } = fx.p as Record<Controls, number>;
    const s = size * Math.sqrt(fx.intensity);
    const R = 0.60 * s;
    const quad = R / RB;
    const side = fx.rand.sign();
    const pace = fx.rand.range(0.94, 1.06);
    const kick = fx.rand.range(0.92, 1.08);
    const T = DURATION;
    const S = settle * T;
    const tc = Math.min(curlTime, S * 0.82);
    const A0 = rockAngle * (calm ? 0.34 : 1) * kick;
    const finish = (u: number) => 1 - ease.inOut(clamp01((u - 0.88) / 0.11));
    // Crawling first, then a quick tuck and roll into the ball over the last part of curlTime.
    const curlAt = (t: number) => clamp01(t / tc) ** 1.7;
    // Tilt of the rocking ball, in radians; 0 until the bug has curled and 0 at rest.
    const angleAt = (t: number) => {
      if (t <= tc || t >= S) return 0;
      const x = (t - tc) / (S - tc);
      return side * A0 * (1 - x) ** damping * Math.sin(TAU * rocks * pace * x);
    };
    // A round ball rolling true on the floor: its centre slides as it turns, so the rock rolls in and out of place.
    const rollAt = (t: number) => -R * angleAt(t);
    const blinkAt = (t: number) => ease.smooth(clamp01((t - S * 0.6) / Math.max(0.2, S * 0.32)));
    const legsZ = 0.22 * R;
    const headZ = 0.36 * R;
    const swayZ = -0.55 * R;
    const pose = (z: number) => (u: number): [number, number, number] => {
      const t = u * T;
      const f = finish(u);
      return [rollAt(t) * f, R * f, z * f];
    };
    const turn = (u: number) => angleAt(u * T);
    const scale = (u: number) => quad * finish(u);

    // Contact shadow on the ground, sliding with the rolling ball.
    const shade = fx.recoloured('shadow', true) ? 'primary' : 'dark';
    fx.shape(disc, {
      name: 'shadow', space: 'ground', dur: T,
      pos: (u: number): [number, number] => [rollAt(u * T) * finish(u), 0],
      size: [(u: number) => R * 1.16 * finish(u), (u: number) => R * 0.54 * finish(u)],
      color: shade, color2: shade, alpha: 0.52, glow: 0,
      p: { radius: 0.86, hole: -0.12, bloom: 0 },
    });

    // A final ripple on the floor as the last rock dies away.
    fx.shape(ring, {
      name: 'ripple', space: 'ground', at: Math.max(0, S - 0.02), dur: 0.34,
      pos: [0, 0], size: [R * 2.02, R * 2.02 * 0.54],
      color: 'primary', color2: 'accent', glow: 0.25,
      p: { radius: (u: number) => 0.56 + 0.32 * ease.outCubic(u), width: (u: number) => 0.10 * (1 - u ** 1.4), bloom: 0.2 },
      alpha: (u: number) => 1 - u * u,
    });

    // Motion arcs behind the bug showing the swing; they shorten with every smaller rock until still.
    const arcR = R * (1.4 + 0.7 * sway);
    const rockSpan = Math.max(0.3, S - tc);
    fx.ribbon({
      name: 'sway', at: tc, dur: rockSpan, segments: 24, glow: 0.4,
      color: ['accent', 'core', 'primary'],
      taper: (s0: number) => Math.pow(Math.sin(Math.PI * s0), 0.5),
      width: (u: number) => {
        const rise = clamp01((u * rockSpan) / 0.14);
        return 0.15 * R * rise * Math.pow(1 - u, damping * 0.45) * (calm ? 0.9 : 1);
      },
      path: (s0: number, u: number): [number, number, number] => {
        const ang = (2 * s0 - 1) * A0 * (1 - u) ** damping * 1.2;
        return [arcR * Math.sin(ang), arcR * Math.cos(ang), swayZ];
      },
    });

    // The bug, in three layers at different depths: shell, legs under it, head in front.
    const platesN = Math.max(3, Math.round(plates));
    const crawl = calm ? 0.35 : 1;
    fx.shape(curledBugShell, {
      name: 'shell', dur: T, pos: pose(0), rot: turn, size: scale, facing: 'upright',
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { curl: (u: number) => curlAt(u * T), plates: platesN },
    });
    fx.shape(curledBugLegs, {
      name: 'legs', dur: T, pos: pose(legsZ), rot: turn, size: scale, facing: 'upright',
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { curl: (u: number) => curlAt(u * T), crawl },
    });
    fx.shape(curledBugHead, {
      name: 'head', dur: T, pos: pose(headZ), rot: turn, size: scale, facing: 'upright',
      color: 'accent', color2: 'core', color3: 'secondary', glow: 0,
      p: { curl: (u: number) => curlAt(u * T), blink: (u: number) => blinkAt(u * T), crawl },
    });

    // Turning points of the rock: each one taps the floor, clicks and puffs a little dust off the ground.
    const contacts: { t: number; x: number; dir: number; f: number }[] = [];
    const cycles = rocks * pace;
    for (let k = 0; k < 48; k++) {
      const x = (0.25 + 0.5 * k) / cycles;
      const t = tc + x * (S - tc);
      const f = (1 - x) ** damping;
      const a = side * A0 * f * (k % 2 === 0 ? 1 : -1);
      const cx = -R * a;
      if (x < 0.985 && f >= 0.14 && t + 0.80 <= T * 0.95) {
        contacts.push({ t, x: cx, dir: cx >= 0 ? 0.45 : Math.PI - 0.45, f });
      }
    }
    for (const c of contacts) {
      const n = Math.round(dust * fx.intensity * (0.4 + 0.6 * c.f));
      if (n > 0) {
        fx.field({
          name: 'dust', sprite: 'mote', at: c.t, count: n, emit: 0.06,
          life: [0.40, 0.76],
          from3d: { shape: 'box', at: [c.x, 0.05 * R, 0], w: 0.42 * R, h: 0.12 * R, d: 0.5 * R },
          dir: c.dir, spread: 1.15, tilt: 0.25, speed: [0.5 * s, 1.35 * s], gravity: 1.7 * s, drag: 1.9,
          size: [0.04 * s, 0.095 * s], sizeOver: (u: number) => 0.7 + 0.55 * u,
          alphaOver: (u: number) => Math.min(1, u / 0.12) * (1 - u) ** 0.8,
          color: ['core', 'primary', 'secondary'], glow: 0.55,
        });
      }
    }
    for (const c of contacts) {
      fx.sound('tick', { at: c.t, volume: 0.04 + 0.10 * c.f, pitch: 0.72 + 0.42 * c.f });
    }
    fx.sound('tick', { at: S, volume: 0.08, pitch: 0.58 });
    fx.signal('settled', S);
  };
}

export default defineEffect({
  id: 'ambient.curled-bug-rocking',
  title: 'Curled bug rocking to rest',
  category: 'ambient',
  use: 'Play on the ground where a pillbug is startled: it tucks into a round ball and rocks in shrinking arcs until it lies still.',
  find: {
    en: ['curled bug rocking to rest', 'pillbug curls into a ball', 'roly-poly curls up and rocks', 'bug rolls up and settles', 'isopod ball rocks to rest'],
    zh: ['蜷缩的小虫摇晃至静止', '鼠妇蜷成球摇晃停下', '小虫卷成球慢慢静止', '西瓜虫抱团晃动'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: DURATION,
  extent: 1.45,
  extentMax: 2.05,
  center: [0, 0.68],
  kind: 'jolt',
  objects: ['shell', 'head', 'legs'],
  params: {
    size: { default: 1, min: 0.72, max: 1.32, about: 'Size of the bug and its curled ball in effect units.' },
    plates: { default: 8, min: 5, max: 11, about: 'Number of shell plates around the bug.' },
    curlTime: { default: 0.85, min: 0.45, max: 1.15, about: 'Seconds it takes to tuck in and curl into a ball.' },
    rocks: { default: 4, min: 2.2, max: 5.4, about: 'Back-and-forth rocks before the ball comes to rest.' },
    rockAngle: { default: 0.55, min: 0.28, max: 0.84, about: 'Tilt of the first rocking arc in radians.' },
    damping: { default: 1.15, min: 0.7, max: 2.2, about: 'How quickly each successive arc shrinks.' },
    settle: { default: 0.78, min: 0.62, max: 0.86, about: 'Fraction of the play by which the rocking has died away.' },
    sway: { default: 1, min: 0.45, max: 1.45, about: 'Reach of the fading motion arcs behind the bug.' },
    dust: { default: 16, min: 0, max: 30, about: 'Dust motes kicked up at each rock turning point; 0 for none.' },
  },
  variants: {
    quick: {
      about: 'A small spring-green nymph curls in a blink and taps out a few shallow rocks.',
      colors: ['#8fe35a', '#2f7d3a', '#f3ffb5'],
      params: { size: 0.8, plates: 7, curlTime: 0.46, rocks: 2.6, rockAngle: 0.4, damping: 1.7, settle: 0.64, sway: 0.7, dust: 8 },
      speed: 1.12,
    },
    heavy: {
      about: 'A big slate-blue woodlouse curls slowly and rocks in long deep arcs before stopping.',
      colors: ['#9cc4ff', '#3c4d9c', '#eef6ff'],
      params: { size: 1.28, plates: 10, curlTime: 1.02, rocks: 3.2, rockAngle: 0.8, damping: 1.0, settle: 0.85, sway: 1.35, dust: 20 },
      speed: 0.86,
    },
    dusty: {
      about: 'A sandy pillbug in dry dust kicks up thick clouds at every rock and settles late.',
      colors: ['#f2b25c', '#9c5222', '#fff2cf'],
      params: { size: 1.02, plates: 8, curlTime: 0.82, rocks: 4.6, rockAngle: 0.62, damping: 1.35, settle: 0.82, sway: 1.28, dust: 30 },
    },
    twitchy: {
      about: 'A violet bug curls fast and shivers through many tiny quick rocks that die away.',
      colors: ['#c58bff', '#5b2d9c', '#ffe5ff'],
      params: { size: 0.86, plates: 6, curlTime: 0.45, rocks: 5.2, rockAngle: 0.34, damping: 2.1, settle: 0.72, sway: 0.55, dust: 16 },
      speed: 1.15,
    },
  },
  build: bugSettle(false),
  reduced: bugSettle(true),
});
