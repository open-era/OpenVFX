import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { hermitCrab, hermitCrabLegs, hermitHeap, hermitShell, hermitTracks } from '../../shapes/hermit-crab.ts';

const DURATION = 3.2;
const ERASE_START = 2.34;
const ERASE_END = 2.96;

type Param =
  | 'length' | 'wave' | 'bends' | 'dragTime' | 'groove' | 'bank'
  | 'steps' | 'legReach' | 'grains' | 'puffs' | 'clods' | 'crabSize';

function drawTracks(fx: Fx<Param>, calm: boolean): void {
  const { length, wave, bends, dragTime, groove, bank, steps, legReach, grains, puffs, clods, crabSize } =
    fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const L = length * k;
  const A = wave * k;
  const G = groove * k;
  const B = bank * k;
  const R = legReach * k;
  const cs = crabSize * k;
  const T = dragTime;
  const phase = fx.rand.range(0, TAU);
  const lump = fx.rand.range(0, TAU);
  const turns = Math.max(0.4, bends);
  const freq = TAU * turns;

  const yAt = (s: number): number => A * (Math.sin(freq * s + phase) + 0.15 * Math.sin(freq * 2.3 * s + phase * 1.9));
  const dyAt = (s: number): number =>
    A * freq * (Math.cos(freq * s + phase) + 0.345 * Math.cos(freq * 2.3 * s + phase * 1.9));
  const cx = (s: number): number => -L + 2 * L * s;
  const headingAt = (s: number): number => Math.atan2(dyAt(s), 2 * L);
  const tangentAt = (s: number): [number, number] => {
    const dx = 2 * L;
    const dy = dyAt(s);
    const len = Math.hypot(dx, dy) || 1;
    return [dx / len, dy / len];
  };
  const normalAt = (s: number): [number, number] => {
    const [tx, ty] = tangentAt(s);
    return [-ty, tx];
  };
  const bankPoint = (s: number, side: number): [number, number] => {
    const [nx, ny] = normalAt(s);
    const off = side * (G * 0.5 + B * 0.52);
    return [cx(s) + nx * off, yAt(s) + ny * off];
  };
  const yRange = (s0: number, s1: number): [number, number] => {
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i <= 8; i += 1) {
      const v = yAt(s0 + ((s1 - s0) * i) / 8);
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    return [lo, hi];
  };

  // Timing: the scuttle carries the crab and its drag across the sand, then the trail settles and erases.
  const tOf = (u: number): number => u * DURATION;
  const dragHead = (t: number): number => ease.smooth(clamp01(t / Math.max(0.1, T)));
  const dragTimeAt = (s: number): number => {
    let lo = 0;
    let hi = Math.max(0.1, T);
    for (let i = 0; i < 18; i += 1) {
      const mid = (lo + hi) / 2;
      if (dragHead(mid) < s) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  };
  const tailAt = (t: number): number => ease.smooth(clamp01((t - ERASE_START) / (ERASE_END - ERASE_START)));
  const crabOutStart = ERASE_START + 0.04;
  const crabOutDur = 0.36;
  const exitS = (0.42 * cs) / Math.max(2 * L, 0.1);
  const exitProgress = (t: number): number => ease.smooth(clamp01((t - crabOutStart) / crabOutDur));
  const sCrab = (t: number): number => dragHead(t) + exitProgress(t) * exitS;
  const crabLife = (t: number): number =>
    ease.smooth(clamp01(t / 0.10)) * (1 - ease.smooth(clamp01((t - (crabOutStart + 0.12)) / 0.24)));
  const gaitAt = (t: number): number => TAU * steps * (dragHead(t) + 1.6 * exitProgress(t));
  const bobAt = (t: number): number => 0.018 * cs * Math.abs(Math.sin(gaitAt(t))) * (calm ? 0.4 : 1);
  const crabTilt = (t: number): number => 0.35 * headingAt(sCrab(t)) + 0.05 * Math.sin(gaitAt(t));
  const crabLift = (t: number): number => (0.88 * 0.30 + 0.06) * cs * crabLife(t) + bobAt(t) * crabLife(t);

  // ---- The sand tracks on the floor: shell-drag furrow, scrape ridges and paired leg prints in one ground sheet.
  const latent = Math.max(R + 0.15 * k, G * 0.5 + B);
  const halfH = A * 1.16 + latent + 0.08 * k;
  const halfW = L + latent + 0.10 * k;
  fx.shape(hermitTracks, {
    name: 'tracks', space: 'ground', dur: DURATION, pos: [0, 0], size: [halfW, halfH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.06 : 0,
    alpha: (u: number) => 1 - ease.smooth(clamp01((u * DURATION - (DURATION - 0.16)) / 0.12)),
    p: {
      len: L / halfH, amp: A / halfH, freq, phase, groove: G / halfH, reach: R / halfH,
      steps, printR: (0.105 * k) / halfH, lump,
      head: (u: number) => dragHead(tOf(u)),
      tail: (u: number) => tailAt(tOf(u)),
    },
  });

  // ---- Pushed-up sand banks on both sides of the cut furrow, riding slightly off the floor in 3D.
  const bankHead = (u: number): number => ease.smooth(clamp01((u * DURATION - 0.04) / Math.max(0.12, T - 0.04)));
  const bankTail = (u: number): number =>
    ease.smooth(clamp01((u * DURATION - (ERASE_START + 0.04)) / (ERASE_END - ERASE_START - 0.08)));
  for (const side of [-1, 1] as const) {
    const lit = side < 0;
    fx.ribbon({
      name: 'banks', space: 'ground', segments: 32, dur: DURATION,
      head: bankHead, tail: bankTail,
      path: (s: number) => {
        const [px, py] = bankPoint(s, side);
        const lift = 0.040 * k * (0.55 + 0.45 * Math.sin(s * 12 + lump + side * 1.1));
        return [px, py, lift];
      },
      width: B * 1.0,
      taper: (q: number) => ease.smooth(clamp01(q / 0.07)) *
        (0.30 + 0.70 * (0.5 + 0.5 * Math.sin(q * 23 + lump + side * 1.3)) *
          (0.62 + 0.38 * Math.sin(q * 9.1 + lump * 0.7))),
      color: lit ? ['primary', 'primary', 'primary'] : ['secondary', 'secondary', 'secondary'],
      alpha: 1, glow: soft ? 0.14 : 0,
    });
  }

  // ---- The sand heap shoved ahead of the dragging shell, riding the head of the furrow.
  const heapW = G * 0.95 + 0.20 * k;
  const heapH = G * 0.78 + 0.14 * k;
  const heapLife = (u: number): number => {
    const t = tOf(u);
    const rise = ease.smooth(clamp01(t / 0.12));
    const fall = 1 - ease.smooth(clamp01((t - (ERASE_START + 0.24)) / (ERASE_END - ERASE_START - 0.24)));
    return rise * fall;
  };
  fx.shape(hermitHeap, {
    name: 'heap', space: 'ground', dur: DURATION,
    pos: (u: number) => {
      const s = dragHead(tOf(u));
      const [tx, ty] = tangentAt(s);
      return [cx(s) + tx * 0.14 * k, yAt(s) + ty * 0.14 * k, 0.012 * k];
    },
    rot: (u: number) => headingAt(dragHead(tOf(u))),
    size: [
      (u: number) => heapW * heapLife(u),
      (u: number) => heapH * heapLife(u),
    ],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.18 : 0,
    p: { lump },
  });

  // ---- Sand grains kicked loose along the trail, emitted in place as the crab passes each half.
  const grainFrame = (s0: number, s1: number) => {
    const t0 = dragTimeAt(s0);
    const t1 = dragTimeAt(s1);
    const [lo, hi] = yRange(s0, s1);
    const midS = (s0 + s1) / 2;
    const w = Math.max(0.2 * k, 2 * L * (s1 - s0) * 0.95);
    const h = Math.max(0.16 * k, hi - lo + G * 0.7 + B * 1.2 + 0.08 * k);
    return {
      at: Math.max(0.02, t0),
      emit: Math.max(0.08, t1 - t0 + 0.04),
      box: { shape: 'box' as const, w, h, d: 0.06 * k, at: [cx(midS), (lo + hi) / 2, 0.03 * k] as [number, number, number] },
    };
  };
  const grainPer = Math.max(1, Math.round((grains * fx.intensity) / 2));
  for (const [s0, s1] of [[0, 0.5], [0.5, 1]] as const) {
    const f = grainFrame(s0, s1);
    fx.field({
      name: 'sand', space: 'ground', sprite: 'mote', at: f.at, emit: f.emit, count: grainPer,
      life: [0.26, 0.54], from3d: f.box,
      dir: Math.PI, spread: 2.6, tilt: 0.85, speed: [0.45 * k, 1.55 * k],
      drag: 3.2, dragZ: 3.2, gravityZ: -4.8,
      size: [0.026 * k, 0.058 * k],
      sizeOver: keys([0, 0], [0.12, 1], [0.66, 0.85], [1, 0]),
      alpha: 0.95, alphaOver: keys([0, 0], [0.10, 1], [0.60, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent', 'secondary'], glow: 0.28,
    });
  }

  // ---- Slow dust puffs lifted by the shell drag along the whole trail.
  const [dlo, dhi] = yRange(0, 1);
  fx.field({
    name: 'dust', space: 'ground', sprite: 'puff', at: 0.03, emit: Math.max(0.2, T * 0.94),
    count: Math.max(1, Math.round(puffs * fx.intensity)), life: [0.5, 0.92],
    from3d: {
      shape: 'box', w: Math.max(0.3 * k, 2 * L * 0.94), h: Math.max(0.2 * k, dhi - dlo + G + B * 1.5 + 0.1 * k),
      d: 0.08 * k, at: [0, (dlo + dhi) / 2, 0.04 * k],
    },
    dir: Math.PI, spread: 3.2, tilt: 1.0, speed: [0.16 * k, 0.50 * k],
    drag: 2.3, dragZ: 2.3, gravityZ: -0.85,
    size: [0.085 * k, 0.19 * k],
    sizeOver: keys([0, 0.5], [0.22, 1], [0.68, 0.82], [1, 0]),
    alpha: 0.85, alphaOver: keys([0, 0], [0.14, 1], [0.60, 0.8], [1, 0]),
    color: ['primary', 'accent', 'core', 'secondary'], glow: 0.1,
  });

  // ---- Sand clods flung out by the shell and legs, tumbling as solid 3D chunks.
  const clodR = 0.055 * k + G * 0.08;
  const clodPer = Math.max(1, Math.round((clods * fx.intensity * (calm ? 0.5 : 1)) / 2));
  for (const sSt of [0.3, 0.74]) {
    const at = Math.max(0.04, dragTimeAt(sSt));
    const px = cx(sSt);
    const py = yAt(sSt);
    fx.mesh({
      name: 'clods', geometry: 'chunks', at, dur: 0.85, count: clodPer,
      pos: [px, py, 0.05 * k], radius: G * 0.35,
      size: (u: number) => clodR * (0.6 + 0.4 * (1 - u)),
      speed: 0.9 * k, lift: 2.3 * k, gravity: 7.5, drag: 1.2, spin: 8, variation: 0.35,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.18,
      erode: keys([0, 0], [0.55, 0], [0.95, 1], [1, 1]), alpha: 1,
      fallback: {
        shape: disc,
        spec: {
          at, dur: 0.85, pos: [px, py],
          size: (u: number) => clodR * 1.7 * (0.7 + 0.3 * (1 - u)),
          color: 'primary', color2: 'secondary', color3: 'accent',
          alpha: keys([0, 0], [0.08, 1], [0.62, 0.85], [0.95, 0], [1, 0]),
          p: { radius: 0.75, hole: -0.1, bloom: 0 },
        },
      },
    });
  }

  // ---- The hermit crab itself: soft ground shadow, jointed legs, body with snapping claws and eyes, spiral shell.
  const legW = 0.52 * cs;
  const legH = 0.44 * cs;
  fx.shape(disc, {
    name: 'crab', space: 'ground', dur: DURATION,
    pos: (u: number) => {
      const t = tOf(u);
      const s = sCrab(t);
      return [cx(s) - 0.02 * cs, yAt(s) - 0.01 * cs, 0.006 * k];
    },
    rot: (u: number) => headingAt(sCrab(tOf(u))),
    size: [
      (u: number) => 0.46 * cs * crabLife(tOf(u)),
      (u: number) => 0.22 * cs * crabLife(tOf(u)),
    ],
    color: 'secondary', color2: 'secondary', color3: 'secondary', alpha: 0.58, glow: 0,
    p: { radius: 0.82, hole: -0.1, bloom: 0 },
  });
  fx.shape(hermitShell, {
    name: 'crab', dur: DURATION,
    pos: (u: number) => {
      const t = tOf(u);
      const s = sCrab(t);
      const life = crabLife(t);
      return [cx(s) - 0.20 * cs, (0.68 * cs) * life + bobAt(t) * life, -yAt(s) + 0.02 * cs];
    },
    rot: (u: number) => crabTilt(tOf(u)),
    size: [
      (u: number) => 0.50 * cs * crabLife(tOf(u)),
      (u: number) => 0.45 * cs * crabLife(tOf(u)),
    ],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.16 : 0,
    p: { lump },
  });
  fx.shape(hermitCrabLegs, {
    name: 'crab', dur: DURATION,
    pos: (u: number) => {
      const t = tOf(u);
      const s = sCrab(t);
      const life = crabLife(t);
      return [cx(s) + 0.03 * cs, (0.88 * legH + 0.04 * cs) * life + bobAt(t) * life, -yAt(s) + 0.22 * cs];
    },
    rot: (u: number) => crabTilt(tOf(u)),
    size: [
      (u: number) => legW * crabLife(tOf(u)),
      (u: number) => legH * crabLife(tOf(u)),
    ],
    color: 'accent', color2: 'secondary', color3: 'core', glow: soft ? 0.18 : 0,
    p: { gait: (u: number) => gaitAt(tOf(u)), swing: calm ? 0.45 : 1 },
  });
  fx.shape(hermitCrab, {
    name: 'crab', dur: DURATION,
    pos: (u: number) => {
      const t = tOf(u);
      const s = sCrab(t);
      const life = crabLife(t);
      return [cx(s) + 0.04 * cs, (0.52 * cs) * life + bobAt(t) * life, -yAt(s) + 0.28 * cs];
    },
    rot: (u: number) => crabTilt(tOf(u)),
    size: [
      (u: number) => 0.47 * cs * crabLife(tOf(u)),
      (u: number) => 0.39 * cs * crabLife(tOf(u)),
    ],
    color: 'accent', color2: 'secondary', color3: 'core', glow: soft ? 0.16 : 0,
    p: {
      open: (u: number) => 0.28 + 0.30 * Math.abs(Math.sin(gaitAt(tOf(u)) * 0.5 + 0.6)),
      gaze: (u: number) => 0.35 * Math.sin(gaitAt(tOf(u)) * 0.25 + phase),
      twitch: (u: number) => 0.8 * Math.sin(gaitAt(tOf(u)) * 0.9 + phase * 1.3),
    },
  });
  fx.sound('whoosh', { at: 0.04, volume: 0.3, pitch: 0.78 });
  fx.sound('hiss', { at: 0.12, volume: 0.22, pitch: 0.9 });
  const taps = Math.max(2, Math.round(steps));
  for (let i = 0; i < taps; i += 1) {
    const s = (i + 0.5) / taps;
    fx.sound('step', {
      at: Math.max(0.05, dragTimeAt(s)), volume: 0.12,
      pitch: 1.02 + 0.16 * Math.sin(phase + i * 1.7),
    });
  }
}

export default defineEffect({
  id: 'earth.hermit-crab-sand-tracks',
  title: 'Hermit crab leaving sand tracks',
  category: 'earth',
  use: 'Play on bare sand as a hermit crab scuttles across, dragging its spiral shell to cut a furrow with leg prints, kicked grains and dust behind it.',
  find: {
    en: ['hermit crab leaving sand tracks', 'hermit crab trail in sand', 'shell drag furrow on a beach', 'crab tracks with dragged shell groove', 'scuttling hermit crab sand trail'],
    zh: ['寄居蟹沙地足迹', '寄居蟹拖壳沙痕', '寄居蟹爬过沙滩', '沙滩寄居蟹拖痕', '寄居蟹沙地爬行轨迹'],
  },
  events: ['footstep', 'dash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.45,
  extentMax: 3.05,
  kind: 'trace',
  objects: ['crab'],
  elemental: true,
  params: {
    length: { default: 1.45, min: 0.95, max: 2.0, about: 'Half-length of the trail the crab crosses in game units.' },
    wave: { default: 0.18, min: 0.06, max: 0.30, about: 'Sideways wander of the trail in game units.' },
    bends: { default: 1.15, min: 0.6, max: 2.0, about: 'Number of sideways bends along the trail.' },
    dragTime: { default: 1.55, min: 0.95, max: 1.9, about: 'Seconds the crab takes to scuttle across the trail.' },
    groove: { default: 0.30, min: 0.18, max: 0.42, about: 'Width of the furrow dragged by the shell.' },
    bank: { default: 0.15, min: 0.08, max: 0.24, about: 'Width of the pushed-up sand banks beside the furrow.' },
    steps: { default: 6, min: 3, max: 8, about: 'Number of paired leg prints along the trail.' },
    legReach: { default: 0.44, min: 0.30, max: 0.56, about: 'Distance of each leg print from the trail centre.' },
    grains: { default: 42, min: 16, max: 90, about: 'Sand grains kicked up along the trail.' },
    puffs: { default: 16, min: 5, max: 28, about: 'Dust puffs raised by the dragging shell.' },
    clods: { default: 6, min: 2, max: 12, about: 'Sand clods flung out by the shell and legs.' },
    crabSize: { default: 1, min: 0.72, max: 1.3, about: 'Size of the hermit crab and its spiral shell.' },
  },
  variants: {
    wetTide: {
      about: 'Dark wet tidal sand with a deep slow furrow and heavy damp puffs behind the shell.',
      colors: ['#8fb6c9', '#33495e', '#e9fbff', '#ffffff'],
      params: { groove: 0.36, bank: 0.2, puffs: 22, grains: 72, dragTime: 1.8, wave: 0.24, bends: 1.3 },
    },
    sunsetBeach: {
      about: 'Warm golden sand crossed on a long winding trail with larger leg prints.',
      colors: ['#ffbe6e', '#8a3c2a', '#ffe9b8', '#fff7e4'],
      speed: 0.9,
      params: { wave: 0.28, bends: 1.7, length: 1.8, steps: 7, legReach: 0.48, crabSize: 1.15 },
    },
    tinyScuttle: {
      about: 'A small young crab skitters quickly across a short narrow trail.',
      speed: 1.18,
      params: { crabSize: 0.74, dragTime: 1.0, length: 1.3, steps: 8, legReach: 0.34, groove: 0.22, bank: 0.1, grains: 36, puffs: 10, clods: 4 },
    },
    heavyShell: {
      about: 'A big slow crab drags a wide deep furrow with high banks and flung clods.',
      colors: ['#d9c7a8', '#5c4632', '#fff4d6', '#ffffff'],
      speed: 0.88,
      params: { crabSize: 1.3, groove: 0.42, bank: 0.24, dragTime: 1.88, length: 1.95, wave: 0.3, steps: 5, legReach: 0.54, clods: 12, puffs: 22, grains: 74, bends: 1.0 },
    },
  },
  build(fx) {
    drawTracks(fx, false);
  },
  reduced(fx) {
    drawTracks(fx, true);
  },
});
