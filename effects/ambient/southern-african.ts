import { defineEffect, keys, ramp, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { gridLines, plasterWall } from '../../shapes/ambient-wall.ts';

type Params =
  | 'weight' | 'pitch' | 'width' | 'shape' | 'growTime' | 'wobble' | 'chalk' | 'frame' | 'dust' | 'brush' | 'plaster';

/** Both versions share one builder; `calm` is the reduced-motion one: the dust holds still and the lines are steady. */
function make(fx: Fx<Params>, calm: boolean): void {
  const W = fx.p.width;
  const H = W * fx.p.shape;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const G = fx.p.growTime;
  const big = Math.max(W, H) / 2.4;
  const chunk = fx.look.chunk;
  const wobble = calm ? 0 : fx.p.wobble;
  // Hard-edged themes need a thicker line to read at all.
  const weight = fx.p.weight * (flat ? Math.max(1, chunk * 0.8) : 1);
  const margin = 0.12 * big + 0.5 * weight;
  const size: [number, number] = [W / 2, H / 2];
  const leave = flat ? { size: keys([0, 1], [0.55, 1], [0.8, 0]) } : { alpha: keys([0, 1], [0.7, 1], [1, 0]) };
  const base = { margin, pitch: fx.p.pitch * big };
  const lines = { ...base, wobble, dim: 0.45 };

  const wallPos = [0, 0, -0.06] as const;
  const chalkPos = [0, 0, 0] as const;
  const linePos = [0, 0, 0.045] as const;
  const framePos = [0, 0, 0.095] as const;

  // ---- The wall: plaster, mottled in its own colours, standing upright in space.
  if (fx.p.plaster > 0) {
    fx.shape(plasterWall, {
      name: 'wall', pos: wallPos, facing: 'upright', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      alpha: flat ? 1 : 0.55 * fx.p.plaster, close: leave, p: { grit: 1, round: 0.12 * big },
    });
  }

  // ---- The chalk grid spreads over the wall first, thin and dusty, then holds until the hand brushes it away.
  const chalkP = { ...base, weight: Math.max(0.025 * big, 0.02), mode: 2, wobble, keep: 1, dim: 0 };
  if (fx.p.chalk > 0) {
    fx.shape(gridLines, {
      name: 'chalk', pos: chalkPos, facing: 'upright', loop: false, dur: G, size, color: 'core', color2: 'core', glow: 0, alpha: Math.min(1, fx.p.chalk),
      p: { ...chalkP, reveal: (u) => Math.min(1, u * 2.4) },
    });
    fx.shape(gridLines, {
      name: 'chalk', pos: chalkPos, facing: 'upright', at: G, size, color: 'core', color2: 'core', glow: 0, alpha: Math.min(1, fx.p.chalk),
      close: { ...leave, p: { keep: keys([0, 1], [0.55, 0]) } }, p: { ...chalkP, reveal: 1 },
    });
  }

  // ---- The thick lines follow it stroke by stroke, then the four border lines close the frame.
  fx.shape(gridLines, {
    name: 'lines', pos: linePos, facing: 'upright', loop: false, dur: G, size, color: 'secondary', color2: 'core', glow: 0,
    p: { ...lines, weight, mode: 0, reveal: (u) => ease.inOut(Math.min(1, Math.max(0, (u - 0.12) / 0.62))) },
  });
  fx.shape(gridLines, {
    name: 'lines', pos: linePos, facing: 'upright', at: G, size, color: 'secondary', color2: 'core', glow: 0,
    close: { ...leave, p: { reveal: keys([0, 1], [0.6, 0]) } }, p: { ...lines, weight, mode: 0, reveal: 1 },
  });
  fx.shape(gridLines, {
    name: 'frame', pos: framePos, facing: 'upright', loop: false, dur: G, size, color: 'accent', color2: 'core', glow: 0,
    p: { ...lines, weight: weight * fx.p.frame, mode: 1, reveal: (u) => Math.min(1, Math.max(0, (u - 0.7) / 0.28)) },
  });
  fx.shape(gridLines, {
    name: 'frame', pos: framePos, facing: 'upright', at: G, size, color: 'accent', color2: 'core', glow: 0,
    close: { ...leave, p: { reveal: keys([0, 1], [0.6, 0]) } }, p: { ...lines, weight: weight * fx.p.frame, mode: 1, reveal: 1 },
  });
  const bx = W / 2 - margin;
  const by = H / 2 - margin;
  const rimSeed = fx.rand.next() * 6.283;
  const borderPath = (s: number): [number, number, number] => {
    const p = Math.min(3.9999, Math.max(0, s * 4));
    const side = Math.floor(p);
    const t = p - side;
    const x = side === 0 ? -bx + 2 * bx * t : side === 1 ? bx : side === 2 ? bx - 2 * bx * t : -bx;
    const y = side === 0 ? by : side === 1 ? by - 2 * by * t : side === 2 ? -by : -by + 2 * by * t;
    const jitter = wobble * 0.012 * Math.sin(s * 25.13 + rimSeed);
    return [x + (side % 2 ? jitter : 0), y + (side % 2 ? 0 : jitter), 0.105];
  };
  fx.ribbon({
    name: 'frame', loop: false, at: G * 0.7, dur: G * 0.28, segments: 32,
    path: borderPath, head: u => u, tail: () => 0,
    width: () => weight * fx.p.frame * 0.24, taper: () => 1,
    color: ['accent', 'core'], alpha: flat ? 0.85 : 0.32, glow: 0.3,
    close: flat ? { size: keys([0, 1], [0.22, 0]), alpha: keys([0, 1], [0.22, 0]) } : { alpha: keys([0, 1], [0.22, 0]) },
  });
  fx.ribbon({
    name: 'frame', at: G, segments: 32,
    path: borderPath, head: () => 1, tail: () => 0,
    width: () => weight * fx.p.frame * 0.24, taper: () => 1,
    color: ['accent', 'core'], alpha: flat ? 0.85 : 0.32, glow: 0.25,
    close: flat ? { size: keys([0, 1], [0.22, 0]), alpha: keys([0, 1], [0.22, 0]) } : { alpha: keys([0, 1], [0.22, 0]) },
  });

  // ---- Chalk dust hangs over the wall while it is drawn, and a hand brushes it off to the right at the end.
  if (!calm) {
    fx.sprites({
      name: 'dust', at: G * 0.1, sprite: 'mote', rate: fx.p.dust * k, life: [0.8, 1.5], from: { shape: 'box', w: W * 0.9, h: H * 0.9 },
      depthOffset: p => 0.08 + p.r[3] * 0.45 * (0.3 + 0.7 * p.u),
      speed: [0.03, 0.12], dir: 1.2, spread: 3, size: [0.02 * big, 0.05 * big], sizeOver: keys([0, 0.4], [0.3, 1], [1, 0]),
      alphaOver: keys([0, 0], [0.25, 1], [1, 0]), wobble: { amp: 0.04, freq: 1.5 }, gravity: -0.03,
      color: ['core', 'accent'], glow: 0.5, close: { size: keys([0, 1], [0.35, 0]) },
    });
  }
  fx.sprites({
    name: 'brush', when: 'stop', at: 0.05, emit: 0.45, sprite: 'puff', count: fx.p.brush * k, life: [0.3, 0.6],
    from: { shape: 'box', w: W * 0.85, h: H * 0.85 },
    depthOffset: p => 0.1 + p.r[3] * 0.75 * p.u,
    dir: 0.15, spread: 0.5, speed: [W * 0.8, W * 1.6], drag: 3.5,
    size: [0.04 * big, 0.09 * big], sizeOver: keys([0, 0.6], [0.3, 1], [1, 0]), alphaOver: keys([0, 0.8], [1, 0]),
    gravity: 0.2, color: ['core', 'accent'], glow: 0.3,
  });
  if (!pixel && !calm) fx.feel({ when: 'stop', shake: 0.015 });

  fx.sound('sweep', { volume: 0.35, pitch: 0.9 });
  fx.sound('whoosh', { when: 'stop', volume: 0.3, pitch: 0.8 });
}

export default defineEffect({
  id: 'ambient.southern-african',
  title: 'Painted wall grid',
  category: 'ambient',
  kind: 'trace',
  objects: ['wall'],
  use: 'A faint chalk grid spreads over a plastered wall, thick dark lines follow it stroke by stroke into a firm frame, and on stop the chalk is brushed away. Place it at the centre of the wall or panel.',
  find: {
    en: ['painted wall', 'wall painting', 'grid', 'chalk grid', 'geometric pattern', 'hand drawn lines', 'mural', 'plaster wall', 'outline', 'drawing lines'],
    zh: ['壁画', '墙面彩绘', '粉笔网格', '几何图案', '手绘线条', '抹灰墙', '轮廓线'],
  },
  events: ['objective', 'ambient.dust'],
  timing: 'sustained',
  duration: 3,
  release: 1,
  attack: 0.1,
  extent: 1.6,
  // A panel 3.8 wide and 1.2 times as tall as wide has a half-height of 2.28; the dust brushes out a little past it.
  extentMax: 2.7,
  source: 'southern-african/black-outline-grid',
  params: {
    weight: { default: 0.06, min: 0.02, max: 0.16, about: 'Thickness of the dark lines in units; 0.16 is bold, 0.02 a fine pen line.' },
    pitch: { default: 0.45, min: 0.25, max: 0.9, about: 'Spacing of the grid in units (the lattice rounds to a whole number of cells).' },
    width: { default: 2.4, min: 1.2, max: 3.8, about: 'Width of the wall panel in units.' },
    shape: { default: 0.75, min: 0.5, max: 1.2, about: 'Height of the panel as a share of its width: 1.2 is taller than wide, 0.5 a low strip.' },
    growTime: { default: 2.2, min: 1.2, max: 2.7, about: 'Seconds the lines take to be drawn before the grid holds.' },
    wobble: { default: 0.5, min: 0, max: 1.5, about: 'How hand-drawn the lines are: 0 is ruler-straight, 1.5 clearly wavering.' },
    chalk: { default: 1, min: 0, max: 1, about: 'How strong the faint chalk grid under the lines is; 0 for none.' },
    frame: { default: 1.8, min: 1, max: 3, about: 'How much thicker the closing border is than the inner lines.' },
    dust: { default: 8, min: 0, max: 24, about: 'Chalk specks per second hanging over the wall; 0 for none.' },
    brush: { default: 26, min: 0, max: 60, about: 'Chalk puffs the brush sweeps off the wall when it ends; 0 for none.' },
    plaster: { default: 1, min: 0, max: 1, about: 'How solid the plaster behind the grid is; 0 draws the lines on the bare scene.' },
  },
  variants: {
    bold: {
      about: 'Heavy, widely spaced lines and a thick frame, for a poster-bold painted wall.',
      params: { weight: 0.14, pitch: 0.75, frame: 2.6, wobble: 0.3 },
    },
    fine: {
      about: 'A fine, dense lattice of thin ruler-straight lines, like a technical drawing on plaster.',
      params: { weight: 0.025, pitch: 0.28, wobble: 0, frame: 1.4 }, colors: ['#e8dcc2', '#2a3550', '#f0b43c'],
    },
    ochre: {
      about: 'Warm clay plaster with a rust-red frame, drawn slowly, for an earthen house wall.',
      colors: ['#d9a066', '#6b3a1e', '#c8442b'], params: { growTime: 2.7, dust: 14 }, speed: 0.85,
    },
    loose: {
      about: 'A shaky, freehand grid on a low strip, quick to draw and dusty.',
      params: { wobble: 1.4, shape: 0.5, growTime: 1.4, dust: 20 },
    },
    bare: {
      about: 'Just the dark lines drawn on the scene with no plaster, chalk or dust, for laying the grid over a wall that is already there.',
      params: { chalk: 0, dust: 0, plaster: 0 }, volume: 0.6,
    },
    faintChalk: {
      about: 'Faint, dusty pale chalk guidelines sketched lightly with no wall or heavy border, fading away cleanly when done.',
      colors: ['#e6e4dc', '#d8d6ce', '#f2f0e8'],
      params: { chalk: 0.85, weight: 0.02, plaster: 0, dust: 0, brush: 0, wobble: 0.7, pitch: 0.55, growTime: 1.5 },
      parts: { frame: { off: true } },
      opacity: 0.48, speed: 1.1, volume: 0.25,
    },
    chalkOnDirt: {
      about: 'Pale chalk grid lines laid out across gritty brown dirt, shedding light dust when brushed away.',
      colors: ['#966b43', '#f4efe2', '#eae3d4'],
      params: { weight: 0.036, pitch: 0.44, width: 2.6, wobble: 0.22, chalk: 0.9, frame: 1, plaster: 1, dust: 5, brush: 16, growTime: 1.8 },
      parts: {
        wall: { colors: ['#966b43', '#69472a', '#b88b5e'] },
        frame: { off: true },
      },
      volume: 0.5,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
