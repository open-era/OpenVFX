import { defineEffect, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { paperTurn } from '../../shapes/tight-paper-wrap.ts';

function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function winding(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return function build(fx) {
    const { count, radius, height, overlap, slack, windingTime, depth } = fx.p as Record<
      'count' | 'radius' | 'height' | 'overlap' | 'slack' | 'windingTime' | 'depth', number>;
    const turns = Math.round(count);
    const step = height / (turns + overlap);
    const half = step * (1 + overlap) / 2;
    const size = 1.48 * Math.sqrt(fx.intensity);
    const lean = fx.rand.range(-0.08, 0.08);
    const course = windingTime / (turns + 0.45);
    const squeeze = (u: number) => smooth((u - windingTime + 0.09) / 0.12);
    const scale = (u: number) => size * (1 - (calm ? 0.02 : 0.085) * squeeze(u)) * (1 - smooth((u - 0.81) / 0.17));
    const zOff = (u: number) => radius * 0.28 * scale(u) * (calm ? smooth(u / 0.17) : 1);
    const cosLean = Math.cos(lean);
    const sinLean = Math.sin(lean);
    const flat = fx.look.solid > 0;
    // Separate far lining and near paper along z so the parcel turns in depth, and wrap two
    // subtle helical edge ribbons along the exact strip seams to tie both sides together.
    for (const back of [1, 0]) {
      for (let i = 0; i < turns; i++) {
        const last = i === turns - 1;
        const start = i * course;
        const progress = (u: number) => calm
          ? 0.96 + 0.04 * smooth((u - start) / course)
          : Math.max(0, Math.min(1, (u - start) / (1.45 * course)));
        fx.shape(paperTurn, {
          name: back ? 'lining' : last ? 'tuck' : 'paper',
          facing: 'upright',
          pos: (u): Vec3 => [0, 0, (back ? -1 : 1) * zOff(u)],
          size: u => scale(u) * (calm ? smooth(u / 0.17) : 1),
          rot: lean,
          color: back ? 'secondary' : i % 2 ? 'accent' : 'primary',
          color2: back ? 'accent' : 'secondary', color3: 'core', glow: 0,
          p: {
            radius: radius + i * 0.003, level: (i - (turns - 1) / 2) * step,
            pitch: step * 0.29, half, bow: depth, slack: calm ? 0 : slack,
            progress, back, last: last ? 1 : 0,
          },
        });
      }
    }
    const pitch = step * 0.29;
    const head = (u: number) => (calm ? 1 : Math.max(0, Math.min(1, u / (turns * course))));
    for (const edge of [-1, 1]) {
      fx.ribbon({
        name: 'paper',
        segments: Math.max(36, turns * 12),
        path: (s, u): Vec3 => {
          const sc = scale(u) * (calm ? smooth(u / 0.17) : 1);
          const turnSpan = s * (turns - 1);
          const localProgress = Math.max(0, Math.min(1, (u - Math.floor(s * turns) * course) / (1.45 * course)));
          const loose = calm ? 0 : 1 - smooth((localProgress - 0.44) / 0.56);
          const r = (radius + slack * loose * 0.35) * sc;
          const theta = Math.PI * 0.5 + s * turns * TAU;
          const sx = Math.sin(theta);
          const cz = Math.cos(theta);
          const level = (turnSpan - (turns - 1) * 0.5) * step;
          const lx = r * sx;
          const ly = (level + pitch * sx - depth * cz + edge * half * 0.96) * sc;
          const lz = r * cz * 0.28;
          return [lx * cosLean - ly * sinLean, lx * sinLean + ly * cosLean, lz];
        },
        head,
        tail: 0,
        width: (u) => {
          const sc = scale(u) * (calm ? smooth(u / 0.17) : 1);
          return Math.max(0, (flat ? 0.032 : 0.026) * sc);
        },
        taper: (s) => 0.72 + 0.28 * Math.sin(s * Math.PI),
        color: ['secondary', 'primary', 'accent'],
        alpha: (u) => (scale(u) < 0.04 ? 0 : flat ? 1 : 0.62),
        glow: 0,
      });
    }
    fx.sound('hit', { at: 2 * windingTime, volume: 0.21, pitch: 1.55 });
  };
}

export default defineEffect({
  id: 'ambient.tight-paper-wrap',
  title: 'Tight paper wrap',
  category: 'ambient',
  use: 'Center on a package or captive as overlapping turns of paper wind upward and pull tight.',
  find: {
    en: ['paper wrapping tight in layers', 'paper strips winding around a parcel', 'overlapping paper bands', 'wrap a bundle', 'paper binding spell'],
    zh: ['纸张层层裹紧', '纸带缠绕', '包装纸包裹', '纸条束缚', '一圈圈收紧'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2, extent: 1.55, extentMax: 1.8,
  kind: 'cord', objects: [],
  params: {
    count: { default: 4, min: 3, max: 6, about: 'Number of overlapping turns around the bundle.' },
    radius: { default: 0.55, min: 0.38, max: 0.64, about: 'Radius of the paper once it grips the bundle.' },
    height: { default: 1.12, min: 0.72, max: 1.23, about: 'Height covered by the stack of turns.' },
    overlap: { default: 0.38, min: 0.13, max: 0.78, about: 'Extra strip width pressed over the previous seam.' },
    slack: { default: 0.19, min: 0.07, max: 0.29, about: 'Loose paper standing out before each pull.' },
    windingTime: { default: 0.65, min: 0.46, max: 0.75, about: 'Fraction of the play spent winding before the final squeeze.' },
    depth: { default: 0.14, min: 0.07, max: 0.2, about: 'Curvature of the front and back edges around the bundle.' },
  },
  variants: {
    kraft: { about: 'Broad brown packing paper wraps a squat parcel in three turns.', colors: ['#d7a263', '#70432c', '#f5cc91'], params: { count: 3, height: 0.8, radius: 0.62, depth: 0.11 } },
    talisman: { about: 'Narrow red and ivory wards close quickly around a slender target.', colors: ['#f8e8c6', '#9c2540', '#e64b35'], params: { count: 6, radius: 0.4, height: 1.21, windingTime: 0.58 }, speed: 1.18 },
    tissue: { about: 'Loose pastel tissue curls slowly into a deeply overlapping wrap.', colors: ['#c5dcfc', '#866db8', '#f3bbd7'], params: { slack: 0.28, overlap: 0.74, depth: 0.19, windingTime: 0.74 }, speed: 0.78 },
    reedBinding: {
      about: 'Slender green and straw-colored reeds coil tightly around the belly of a pot.',
      colors: ['#81a747', '#454421', '#c7ab5b'],
      params: { count: 6, radius: 0.64, height: 0.72, overlap: 0.23, slack: 0.14, depth: 0.18, windingTime: 0.61 },
    },
    wristRibbon: {
      about: 'Blush and soft mint ribbon curl in loose turns around the wrist.',
      colors: ['#ffafca', '#ddc5fa', '#8ce6ce'], speed: 0.82, scale: 0.8,
      params: { count: 4, radius: 0.57, height: 0.74, overlap: 0.13, slack: 0.29, depth: 0.2, windingTime: 0.75 },
    },
    tuckedSeam: {
      about: 'Snug ivory paper strips press far over one another so each loose edge tucks out of sight beneath the next.',
      colors: ['#f3ecdc', '#5d6f86', '#d9cab0'], speed: 0.92,
      params: { count: 5, radius: 0.52, height: 0.98, overlap: 0.78, slack: 0.07, depth: 0.2, windingTime: 0.72 },
    },
  },
  build: winding(false),
  reduced: winding(true),
});
