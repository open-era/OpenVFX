import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { crossStitchCloth, crossStitchPicture, embroiderNeedle } from '../../shapes/cross-stitch-picture.ts';

const DURATION = 2.8;
const SEW_START = 0.1;
const COLS = 9;
const ROWS = 8;
/** Stitch cell size as a fraction of the hoop's outer radius: the 9 by 8 picture fits inside the hoop. */
const CELL_R = 0.145;

export default defineEffect({
  id: 'ambient.cross-stitch-picture',
  title: 'Cross-stitch picture appears',
  category: 'ambient',
  use: 'Play centred on a tabletop or display floor when a needlework picture should come together stitch by stitch in a hoop, or hide the hoop and cloth to stitch over a surface of your own.',
  find: {
    en: ['cross stitch picture appears gradually', 'cross stitch landscape sampler', 'embroidery picture fills in stitch by stitch', 'needlework scene being sewn', 'cross stitch picture reveal'],
    zh: ['十字绣图案逐渐出现', '十字绣风景画绣成', '一针一线绣出图案', '刺绣画逐渐浮现', '十字绣逐步完成'],
  },
  events: ['ui.confirm', 'achievement'],
  timing: 'once',
  duration: DURATION,
  extent: 1.5,
  extentMax: 1.85,
  kind: 'trace',
  objects: ['hoop', 'cloth', 'needle'],
  params: {
    hoop: { default: 1.4, min: 1.12, max: 1.68, about: 'Outer radius of the wooden hoop in effect units.' },
    thread: { default: 0.34, min: 0.24, max: 0.44, about: 'Thickness of each floss strand relative to a stitch cell.' },
    sewTime: { default: 1.45, min: 0.9, max: 1.8, about: 'Seconds the needle takes to sew every stitch of the picture.' },
    wave: { default: 0.9, min: 0, max: 1.8, about: 'Diagonal skew of the sewing front; 0 fills one row at a time.' },
    glints: { default: 16, min: 4, max: 30, about: 'Number of sparkle glints that pop off the stitches as they are sewn.' },
    gleam: { default: 0.85, min: 0, max: 1.4, about: 'Strength of the final sheen sweep over the finished picture; 0 for none.' },
    curl: { default: 0.5, min: 0.15, max: 0.95, about: 'How far the working thread bows off the cloth as the needle moves.' },
  },
  variants: {
    mini: {
      about: 'A small tight hoop stitched quickly with chunky floss for a compact icon-sized reveal.',
      scale: 0.82, speed: 1.12,
      params: { hoop: 1.18, thread: 0.42, sewTime: 1.05, wave: 0.45, glints: 8, gleam: 0.7 },
    },
    rowByRow: {
      about: 'A calm sampler filled one row at a time in warm sunset colours with a strong closing sheen.',
      colors: ['#ff9a3c', '#c23b2e', '#ffe07a'], speed: 0.96,
      params: { wave: 0, sewTime: 1.7, gleam: 1.3, glints: 20, curl: 0.7 },
    },
    moonlit: {
      about: 'A cool moonlit landscape in deep blues on a slow diagonal sweep with extra sparkle.',
      colors: ['#a8ecff', '#27408f', '#6a5cff'], speed: 0.92,
      params: { wave: 1.6, sewTime: 1.72, glints: 26, thread: 0.38, curl: 0.35 },
    },
    bare: {
      about: 'Stitches and sparkle alone on the bare floor for a game that draws its own cloth or hoop.',
      parts: { hoop: { off: true }, cloth: { off: true }, needle: { off: true } },
      params: { hoop: 1.45, glints: 22, gleam: 1.2 },
    },
  },
  build(fx) {
    const { hoop, thread, sewTime, wave, glints, gleam, curl } = fx.p;
    const D = fx.duration;
    const k = Math.sqrt(fx.intensity);
    const R = hoop * k;
    const cell = CELL_R * R;
    const halfW = COLS * cell * 0.5;
    const halfH = ROWS * cell * 0.5;
    const sewEnd = SEW_START + sewTime;
    const sheenDur = 0.36;
    const exitStart = D - 0.5;
    const exitSpan = 0.4;
    const at = (u: number) => u * D;
    const exitCurve = (u: number) => 1 - ease.inCubic(clamp01((at(u) - exitStart) / exitSpan));
    const hoopScale = (u: number) => exitCurve(u);
    const claspScale = (u: number) => 1 - ease.inCubic(clamp01((at(u) - exitStart) / (exitSpan * 0.6)));

    // The stretched linen disc lies flat on the floor, slightly tucked under the rim of the hoop that sits above it.
    fx.shape(crossStitchCloth, {
      name: 'cloth', dur: D, space: 'ground', pos: [0, 0, 0.002],
      size: (u) => 0.94 * R * hoopScale(u),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.02,
      p: { weave: 1 },
    });

    // The wooden hoop: a real torus lying on the floor around the linen, with a small clasp on its far rim.
    const tube = 0.08;
    fx.mesh({
      name: 'hoop', geometry: 'ring3', dur: D, count: 1, variation: 0,
      pos: [0, 0, tube * R],
      size: (u) => R * hoopScale(u),
      color: 'secondary', color2: 'primary', color3: 'accent',
      emissive: 0.07, rim: 0.7,
      fallback: {
        shape: ring, spec: {
          name: 'hoop', dur: D, space: 'ground', size: (u) => R * hoopScale(u),
          color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.05,
          p: { radius: 0.92, width: 0.16, bloom: 0.2 },
        },
      },
    });
    fx.mesh({
      name: 'hoop', geometry: 'chunks', dur: D, count: 1, variation: 0,
      pos: [0, 0.955 * R, 0.085 * R],
      speed: 0, lift: 0, gravity: 0, spin: 0,
      size: (u) => 0.115 * R * claspScale(u),
      color: 'accent', color2: 'secondary', color3: 'primary',
      emissive: 0.1, rim: 0.65,
      fallback: {
        shape: disc, spec: {
          name: 'hoop', dur: D, space: 'ground', pos: [0, 0.955 * R],
          size: (u) => 0.1 * R * claspScale(u),
          color: 'accent', color2: 'primary', glow: 0.05,
          p: { radius: 0.85, hole: 0, bloom: 0.2 },
        },
      },
    });

    // The stitched landscape: nine by eight crosses appear bottom-up in a diagonal wave, then a sheen crosses it.
    fx.shape(crossStitchPicture, {
      name: 'stitches', dur: D, space: 'ground', pos: [0, 0, 0.006],
      size: [(u) => halfW * hoopScale(u), (u) => halfH * hoopScale(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.1,
      p: {
        cols: COLS, rows: ROWS, thread, wave, gleam,
        progress: (u) => clamp01((at(u) - SEW_START) / sewTime),
        sheen: (u) => {
          const s = (at(u) - sewEnd) / sheenDur;
          return s <= 0 ? -1 : Math.min(1, s);
        },
      },
    });

    // Stitch centres in sewing order, matching the shader's reveal wave, so the needle rides the working front.
    const cells: { x: number; y: number; o: number }[] = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const rb = ROWS - 1 - r;
        const o = (rb + wave * (c / (COLS - 1))) / (ROWS - 1 + wave);
        cells.push({ x: (c - (COLS - 1) / 2) * cell, y: ((ROWS - 1) / 2 - r) * cell, o });
      }
    }
    cells.sort((a, b) => a.o - b.o);
    const n = cells.length;
    const needleDur = sewTime + 0.16;
    const hop = 0.2 * R;
    const baseH = 0.05 * R;
    const needleTail = (t: number) => clamp01((t - sewTime) / 0.16);
    const needleSize = (u: number) => 1 - ease.inCubic(needleTail(u * needleDur));
    const needleRot = (u: number) => {
      const q = clamp01(u * needleDur / sewTime) * n;
      return 0.3 + 0.16 * Math.sin(q * 0.9 + 0.4);
    };
    const needlePos = (u: number): [number, number, number] => {
      const t = u * needleDur;
      const q = clamp01(t / sewTime) * n;
      const i0 = Math.min(n - 1, Math.floor(q));
      const f = q - i0;
      const a = cells[i0]!;
      const b = cells[Math.min(n - 1, i0 + 1)]!;
      const x = a.x + (b.x - a.x) * f;
      const y = a.y + (b.y - a.y) * f + 0.12 * R;
      const z = baseH + hop * Math.sin(Math.PI * f) + 0.25 * R * needleTail(t);
      return [x, y, z];
    };

    fx.shape(embroiderNeedle, {
      name: 'needle', at: SEW_START, dur: needleDur,
      pos: (u) => needlePos(u),
      size: [(u) => 0.06 * R * needleSize(u), (u) => 0.22 * R * needleSize(u)],
      rot: needleRot,
      color: 'core', color2: 'secondary', color3: 'primary', glow: 0.3,
      p: { glint: 0.6 },
    });

    // The working thread arcs from the stitch on the cloth up to the needle's eye.
    fx.ribbon({
      name: 'needle', at: SEW_START, dur: needleDur, segments: 12,
      path: (s, u) => {
        const t = u * needleDur;
        const q = clamp01(t / sewTime) * n;
        const i0 = Math.min(n - 1, Math.floor(q));
        const a = cells[i0]!;
        const [nx, ny, nz] = needlePos(u);
        const rot = needleRot(u);
        const tail = needleTail(t);
        const eyeOff = 0.1012 * R;
        const ex = nx - Math.sin(rot) * eyeOff;
        const ey = ny + Math.cos(rot) * eyeOff;
        const ez = nz + 0.03 * R + 0.25 * R * tail;
        const t0x = a.x;
        const t0y = a.y;
        const t0z = 0.035 * R;
        const dx = ex - t0x;
        const dy = ey - t0y;
        const len = Math.hypot(dx, dy) || 1;
        const bow = curl * Math.min(0.4 * R, len * 1.1);
        const cx = (t0x + ex) * 0.5 - (dy / len) * bow;
        const cy = (t0y + ey) * 0.5 + (dx / len) * bow;
        const cz = (t0z + ez) * 0.5 + (0.12 + 0.2 * curl) * R;
        const w0 = (1 - s) * (1 - s);
        const w1 = 2 * s * (1 - s);
        const w2 = s * s;
        return [
          w0 * t0x + w1 * cx + w2 * ex,
          w0 * t0y + w1 * cy + w2 * ey,
          w0 * t0z + w1 * cz + w2 * ez,
        ];
      },
      width: (u) => 0.026 * R * (1 - ease.inCubic(clamp01((u * needleDur - sewTime) / 0.16))),
      taper: (s) => 0.7 + 0.3 * Math.sin(Math.PI * s),
      color: ['primary', 'accent'],
      glow: 0.35,
    });

    // Sparkle glints pop off the stitches across the cloth as they are sewn, hovering in the air above the fabric.
    const glintCount = Math.max(3, Math.round(glints * fx.intensity));
    fx.field({
      name: 'glints', sprite: 'flare', at: SEW_START, count: glintCount, emit: sewTime,
      life: [0.34, 0.6],
      from3d: { shape: 'box', at: [0, 0.06 * R, 0], w: halfW * 1.5, h: 0.05 * R, d: halfH * 1.5 },
      from: { shape: 'box', w: halfW * 1.5, h: halfH * 1.5 },
      dir: Math.PI / 2, spread: 0.7, tilt: 0.12,
      speed: [0.14 * k, 0.38 * k],
      gravity: 1.1, gravityZ: 0.1, drag: 1.4, dragZ: 1.4,
      size: [0.04 * k, 0.075 * k],
      aspect: [1, 1.5],
      spin: [-2.5, 2.5],
      sizeOver: keys([0, 0], [0.25, 1], [0.7, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.15, 1], [0.65, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent'],
      glow: 0.85,
    });

    // A soft light swells over the floor as the picture fills in, brightest when the last stitch lands.
    fx.light({
      name: 'stitches', at: SEW_START, dur: sewTime + 0.25, color: 'primary',
      intensity: keys([0, 0], [0.2, 0.7], [0.8, 1.05], [1, 0.35]),
      radius: 2.4 * R,
    });

    fx.sound('sweep', { at: 0.02, volume: 0.32, pitch: 1.12 });
    for (let i = 0; i < 7; i++) {
      fx.sound('tick', { at: SEW_START + sewTime * (i + 0.6) / 7, volume: 0.2, pitch: 0.94 + i * 0.045 });
    }
    fx.sound('sparkle', { at: sewEnd, volume: 0.62, pitch: 1.05 });
    fx.sound('chime', { at: Math.min(D - 0.25, sewEnd + 0.06), volume: 0.4, pitch: 1.1 });
  },
});
