import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';

type Params = 'count' | 'length' | 'width' | 'curl' | 'flutter' | 'waves' | 'pace' | 'unroll';
const duration = 2.4;

function smooth(t: number): number {
  const a = Math.min(1, Math.max(0, t));
  return a * a * (3 - 2 * a);
}

function paper(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const count = Math.round(p.count);
  const size = Math.sqrt(fx.intensity);
  const phase = fx.rand.next() * TAU;
  const bias = (fx.rand.next() - 0.5) * 0.36;
  const biasZ = (fx.rand.next() - 0.5) * 0.2;
  const open = (u: number) => smooth(u / p.unroll);
  const leave = (u: number) => smooth((u - 0.72) / 0.26);
  const appear = (u: number) => smooth(u / 0.095);

  for (let i = 0; i < count; ++i) {
    const lane = i - (count - 1) / 2;
    const delay = i * 0.055;
    const dur = duration * 0.92 - delay;
    const width = p.width * size / Math.sqrt(count);
    const reach = p.length * size * (1 - 0.07 * Math.abs(lane));
    const amp = size * p.flutter * (calm ? 0.45 : 1) / Math.sqrt(count);
    const pitch = phase + 1.7 * i;
    const turns = p.waves * TAU;
    const time = (u: number) => pitch - u * TAU * p.pace * (calm ? 0.2 : 1);
    const run = (u: number) => (calm ? 0.62 : 0.095) + (calm ? 0.38 : 0.905) * open(u);
    const slope = lane * 0.26 + bias;
    const slopeZ = lane * 0.05 + biasZ;
    const swingZ = size * p.flutter * (calm ? 0.45 : 1) * 0.9 / Math.sqrt(count);
    const point = (t: number, u: number): Vec3 => {
      // Ease the wave flat at the square-cut ends so they don't flick sideways.
      const edge = Math.min(t, 1 - t);
      const eased = edge < 0.18 ? edge * (1 - edge / 0.18) ** 2 : 0;
      const along = t < 0.5 ? t - eased : t + eased;
      const wave = along * turns + time(u);
      const flutter = Math.sin(wave) + 0.18 * Math.sin(2 * wave + pitch);
      // The paper travels in a gentle helix through the air: y and z are in
      // quadrature, so its 2D projection is unchanged while it turns in depth.
      const drift = Math.cos(wave) + 0.18 * Math.sin(2 * wave + pitch + 1.1);
      const z = size * lane * 0.3 + t * (slopeZ * reach + swingZ * (1.24 - 0.48 * u) * drift);
      return [reach * t, size * lane * 0.28 + t * (slope * reach + amp * (1.24 - 0.48 * u) * flutter), z];
    };
    const breadth = (u: number) => width * appear(u) * (1 - leave(u) ** 3);
    // Keep a visible edge even in the most foreshortened part of a twist.
    const fold = (s: number) => 0.38 + 0.62 * Math.abs(Math.cos(2 * Math.PI * s));
    const loosen = (u: number) => smooth((u / p.unroll - 0.39) / 0.73);
    fx.ribbon({
      name: 'selvedge', at: delay, dur, segments: 40, path: point,
      width: u => breadth(u) * 1.16, taper: fold, tail: leave, head: run,
      color: 'secondary', glow: 0,
    });
    fx.ribbon({
      name: 'paper', at: delay, dur, segments: 40, path: point,
      width: breadth, taper: fold, tail: leave, head: run,
      color: ['primary', 'primary', 'secondary', 'accent', 'accent', 'accent', 'secondary', 'primary', 'primary'], glow: 0,
    });
    // Measure the tangent where the paper feeds into the roll. Its outer turn
    // begins exactly on that tangent, even when the free end flicks upward.
    const coil = (s: number, u: number): Vec3 => {
      const tip = run(u);
      const [x, y, z0] = point(tip, u);
      const [px, py] = point(tip - 0.01, u);
      const angle = Math.atan2(y - py, x - px);
      const release = loosen(u);
      const radius = size * p.curl * (calm ? 0.68 : 1) * appear(u) * (1 - release) / Math.sqrt(count);
      const a = angle + s * TAU * (2.25 - 1.87 * release);
      const inner = radius * (1 - 0.84 * s);
      // The roll turns in space: its turns tilt and advance in depth like a coiled spring.
      const z = z0 - inner * 0.9 * Math.cos(a) + radius * 0.35 * s;
      return [x + inner * Math.sin(a) - radius * Math.sin(angle),
        y - inner * Math.cos(a) + radius * Math.cos(angle), z];
    };
    fx.ribbon({
      name: 'coil', at: delay, dur, segments: 64, path: coil,
      width: u => breadth(u) * (0.6 + 0.4 * fold(run(u))) * (1 - loosen(u)),
      taper: s => 1 - 0.62 * Math.sqrt(s), head: 1, tail: 0,
      color: ['primary', 'accent', 'primary', 'secondary', 'accent', 'core'], glow: 0,
    });
  }
  fx.sound('whoosh', { volume: 0.26, pitch: 1.4 });
  fx.sound('whoosh', { at: duration * p.unroll * 0.78, volume: 0.15, pitch: 1.75 });
}

export default defineEffect({
  id: 'wind.unwinding-paper-ribbon',
  title: 'Unwinding paper ribbon',
  category: 'wind',
  use: 'Place the held end at a party blower or gift and aim along the breeze to unroll a curled paper streamer.',
  find: {
    en: ['unwinding paper ribbon flutter', 'unfurling streamer', 'curled paper unrolling', 'party blower', 'paper strip in wind'],
    zh: ['纸带展开飘动', '卷曲的彩带', '吹龙', '纸条随风飘扬'],
  },
  events: ['dash'],
  timing: 'once', duration,
  center: [1.8, 0.2], extent: 2.2, extentMax: 3.4,
  kind: 'strips', objects: [],
  params: {
    count: { default: 1, min: 1, max: 3, about: 'Number of paper strips fanning out together.' },
    length: { default: 3.6, min: 2.7, max: 4.8, about: 'Reach of the untwisted strip in units.' },
    width: { default: 0.38, min: 0.21, max: 0.52, about: 'Breadth of the paper facing the viewer.' },
    curl: { default: 0.52, min: 0.29, max: 0.68, about: 'Outer radius of the roll before it opens.' },
    flutter: { default: 0.52, min: 0.18, max: 0.82, about: 'Sideways excursion at the loose end.' },
    waves: { default: 1.42, min: 0.7, max: 2, about: 'Number of ripples along the extended strip.' },
    pace: { default: 3.3, min: 1.4, max: 4.8, about: 'Ripples passing the tip during one play.' },
    unroll: { default: 0.56, min: 0.32, max: 0.68, about: 'Fraction of the play spent paying out paper.' },
  },
  variants: {
    softBreath: {
      about: 'Three fine ribbons lift and ripple together in a soft breath.',
      params: { count: 3, width: 0.29, curl: 0.29, flutter: 0.34, waves: 1.18, pace: 2, unroll: 0.36 },
      speed: 0.82, colors: ['#f08ba5', '#9b567b', '#ffcf96'],
    },
    partyBlower: {
      about: 'A tightly rolled party tongue snaps straight with a brisk puff.',
      params: { width: 0.5, length: 3, unroll: 0.32, flutter: 0.2, waves: 0.8 },
      speed: 1.6, colors: ['#ffb722', '#c43937', '#ff7152'],
    },
    twinTails: {
      about: 'A pair of long gift streamers unwind slowly into deep rolling waves.',
      params: { count: 2, length: 4.5, unroll: 0.66, flutter: 0.77, curl: 0.66, pace: 2.6 },
      colors: ['#66d6b2', '#334981', '#99b4ff'],
    },
    pinkMintCurls: {
      about: 'Two open pink and mint curls unfurl side by side with soft rippling tails.',
      params: { count: 2, length: 3.8, width: 0.34, curl: 0.62, flutter: 0.58, waves: 1.32, pace: 2.9, unroll: 0.62 },
      speed: 0.95, colors: ['#ff66c4', '#7cead0', '#b8f7e4'],
    },
    pleatedHorn: {
      about: 'A wide gold, red and blue paper horn unfolds slowly from its roll into a long pleated strip.',
      params: { count: 1, length: 4.2, width: 0.52, curl: 0.64, flutter: 0.22, waves: 1.9, pace: 2.4, unroll: 0.64 },
      speed: 1.05, colors: ['#ffc300', '#e5383b', '#4ea8de'],
    },
    solderCoil: {
      about: 'A single thin silvery solder wire pays out taut and winds into loose bright coils.',
      params: { count: 1, length: 4.7, width: 0.21, curl: 0.68, flutter: 0.18, waves: 0.72, pace: 2.2, unroll: 0.64 },
      speed: 1.1, colors: ['#e9eff7', '#5f6d80', '#ffffff'],
    },
  },
  build(fx) { paper(fx, false); },
  reduced(fx) { paper(fx, true); },
});
