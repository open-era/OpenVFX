import { clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { airBurst, airRing } from '../../shapes/air-cannon.ts';
import { glow } from '../../shapes/basic.ts';

type Params = 'speed' | 'ringSize' | 'range' | 'growth' | 'ripple' | 'streaks' | 'dust' | 'burst';

const DURATION = 0.82;
const BURST_DUR = 0.25;
const MAX_FLIGHT = DURATION - BURST_DUR - 0.02;

/** Shared builder for full and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { speed, ringSize, range, growth, ripple, streaks, dust, burst } = fx.p;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Travel time from range / speed, capped to always leave clean room for the end-of-range air-line burst.
  const flight = Math.min(MAX_FLIGHT, Math.max(0.22, range / speed));
  const startX = fx.target ? 0 : -range * 0.5;
  const goal = (): readonly [number, number] => fx.target ?? [range * 0.5, 0];
  const progress = (age: number): number => {
    const t = clamp01(age / flight);
    return calm ? t : ease.out(t) * 0.26 + t * 0.74;
  };
  const posAt = (age: number): [number, number] => {
    const p = progress(age);
    const g = goal();
    return [lerp(startX, g[0], p), lerp(0, g[1], p)];
  };

  fx.motion(posAt);

  // Expanding vertical radius of the compressed air ring over flight (u in 0..1).
  const ringRad = (u: number): number => ringSize * (0.64 + growth * ease.out(u));
  const quadAt = (u: number): number => (ringRad(u) / 0.72) * (1 + 0.06 * fx.look.edge);
  const endRad = ringRad(1);

  // ---- 1. Muzzle compression pop: stays anchored at the launch origin while the ring shoots away.
  const muzzleDur = 0.17;
  const muzzleOffset = (u: number): [number, number, number] => {
    const cur = posAt(u * muzzleDur);
    return [startX - cur[0], -cur[1], 0];
  };
  fx.shape(airRing, {
    name: 'muzzle', at: 0, dur: muzzleDur,
    pos: muzzleOffset, facing: [0.68, 0.1, 0.72],
    size: (u) => ringSize * (0.48 + 0.62 * ease.outCubic(u)),
    color: 'primary', color2: 'core', color3: 'secondary',
    alpha: flat ? 1 : fall(0.2, ease.out),
    glow: flat ? 0 : 0.85,
    p: {
      radius: 0.74, aspect: 0.4,
      width: flat ? keys([0, 0.24], [0.5, 0.16], [0.92, 0]) : ramp(0.22, 0.04, ease.out),
      ripple: calm ? 0.15 : 0.45, ripples: 5, echo: 0.42, bloom: soft ? 1 : 0,
    },
  });
  fx.sprites({
    name: 'muzzle', sprite: 'spark', at: 0, count: (calm ? 5 : 10) * k, emit: 0.02, life: [0.1, 0.17],
    from: { shape: 'line', from: [0, -ringSize * 0.56], to: [0, ringSize * 0.56] },
    dir: 0, spread: 1.55, speed: [2.8, 6.2], drag: 6,
    size: pix ? [0.05, 0.08] : [0.055, 0.09], aspect: pix ? [1.6, 2.4] : [2.8, 4.8],
    sizeOver: pix ? keys([0, 0.85], [0.7, 0.6], [1, 0]) : fall(0.25),
    alphaOver: pix ? undefined : fall(0.35),
    color: ['core', 'primary', 'accent'], glow: flat ? 0 : 1, world: true,
    depthOffset: (p) => (p.r[3] - 0.5) * ringSize * 1.4 * (0.4 + 0.6 * p.u),
  });

  // ---- 2. Travelling compressed-air ring: stays full-strength right into the impact burst handoff.
  if (soft) {
    fx.shape(glow, {
      name: 'ring', at: 0, dur: flight,
      pos: [0, 0, -0.06 * ringSize], facing: [0.68, 0.1, 0.72],
      size: [
        (u) => ringRad(u) * 0.96,
        (u) => ringRad(u) * 1.38,
      ],
      color: 'secondary', color2: 'primary',
      alpha: keys([0, 0.26], [0.85, 0.24], [1, 0.18]),
      glow: 0.85, p: { radius: 1, power: 2.4 },
    });
  }
  fx.shape(airRing, {
    name: 'ring', at: 0, dur: flight,
    pos: [0, 0, 0], facing: [0.68, 0.1, 0.72],
    size: quadAt,
    color: 'primary', color2: 'core', color3: 'secondary',
    alpha: flat ? 1 : keys([0, 0.9], [0.08, 1], [1, 0.95]),
    glow: flat ? 0 : 0.95,
    p: {
      radius: 0.74,
      aspect: ramp(0.45, 0.39),
      width: keys([0, 0.22], [0.12, 0.19], [1, 0.16]),
      ripple: calm ? ripple * 0.25 : ripple,
      ripples: 7,
      echo: 0.82,
      bloom: soft ? 1 : 0,
    },
  });

  // ---- 3. Air streaks peeling cleanly back off the ring's outer rim.
  if (streaks > 0) {
    const streakRatio = Math.min(1.5, streaks / 28);
    const baseTail = Math.min(2.6, 1.1 + speed * 0.095) * (0.65 + 0.35 * streakRatio);
    const mainW = (0.115 + 0.08 * streakRatio) * Math.sqrt(ringSize);
    // Heads (s = 1) anchor directly on the forward-shifted airRing rim, peeling smoothly backward in 3D.
    const peelRibbons: readonly { sign: 1 | -1; edgeFrac: number; xLead: number; lenMul: number; wMul: number; flareMul: number; zFrac: number; zFlare: number }[] = [
      { sign: 1, edgeFrac: 0.95, xLead: 0.08, lenMul: 1.0, wMul: 1.0, flareMul: 1.0, zFrac: 0.18, zFlare: 0.3 },
      { sign: -1, edgeFrac: 0.95, xLead: 0.08, lenMul: 1.0, wMul: 1.0, flareMul: 1.0, zFrac: -0.18, zFlare: -0.3 },
      { sign: 1, edgeFrac: 0.72, xLead: 0.16, lenMul: 0.78, wMul: 0.62, flareMul: 0.68, zFrac: -0.32, zFlare: -0.26 },
      { sign: -1, edgeFrac: 0.72, xLead: 0.16, lenMul: 0.78, wMul: 0.62, flareMul: 0.68, zFrac: 0.32, zFlare: 0.26 },
    ];
    const peelTail = keys([0, 0], [0.88, 0.04], [1, 1]);
    const peelTaper = (s: number): number => (s ** 0.65) * Math.sin(s * Math.PI * 0.92 + 0.14);
    for (const cfg of peelRibbons) {
      const len = baseTail * cfg.lenMul;
      const w = mainW * cfg.wMul;
      const wCurve = keys([0, 0], [0.07, w], [0.9, w * 0.88], [1, 0]);
      fx.ribbon({
        name: 'streaks', at: 0, dur: flight,
        path: (s, u): [number, number, number] => {
          const r = ringRad(u);
          const activeLen = len * Math.min(1, 0.32 + u * 1.55);
          const back = (1 - s) * activeLen;
          const flare = (1 - s) * (1 - s) * (0.28 + 0.2 * ripple) * cfg.flareMul * cfg.sign;
          const z = r * cfg.zFrac + (1 - s) * (1 - s) * (0.24 + 0.16 * ripple) * cfg.zFlare;
          const wave = calm ? 0 : Math.sin(u * 22 + (1 - s) * 7 + cfg.sign * 1.5) * 0.05 * ripple * (1 - s);
          return [cfg.xLead * r - back, cfg.sign * (r * cfg.edgeFrac) + flare + wave, z + wave * 0.5];
        },
        head: 1, tail: peelTail, width: wCurve, taper: peelTaper,
        color: ['accent', 'accent', 'core'],
        alpha: flat ? 1 : fade(0.05, 0.1),
        glow: flat ? 0 : 0.92,
        segments: 18,
      });
    }

    // Detached wind streaks peeling back off the upper and lower rim into world space.
    const peelRate = streaks * (calm ? 0.42 : 0.55) * n;
    for (const sign of [1, -1] as const) {
      fx.sprites({
        name: 'streaks', sprite: 'spark', at: 0.01, dur: Math.max(0.14, flight - 0.02),
        rate: peelRate, life: pix ? [0.12, 0.2] : [0.14, 0.23],
        from: { shape: 'line', from: [-0.04, sign * ringSize * 0.68], to: [0.12, sign * ringSize * (0.9 + growth * 0.36)] },
        dir: Math.PI - sign * 0.2, spread: 0.26, speed: [2.8, 5.8], drag: 4.2,
        size: pix ? [0.05, 0.078] : [0.058, 0.092],
        aspect: pix ? [1.8, 2.8] : soft ? [3.6, 6.0] : [2.2, 3.8],
        sizeOver: pix ? keys([0, 0.78], [0.65, 0.72], [1, 0]) : fall(0.25),
        alphaOver: pix ? undefined : fade(0.06, 0.38),
        color: ['core', 'accent', 'accent'], glow: flat ? 0 : 0.95, world: true,
        depthOffset: (p) => (p.r[3] - 0.5) * ringSize * 1.35 * (0.5 + 0.5 * p.u),
      });
    }
  }

  // ---- 4. Dust kicked up beneath the travelling air cannon, falling back down under real gravity.
  if (dust > 0) {
    const dustDur = Math.max(0.14, flight - 0.02);
    const dustBaseY = -ringSize * 0.78;
    const dustPuff = (0.21 + 0.1 * ringSize) / Math.sqrt(fx.look.chunk);
    fx.sprites({
      name: 'dust', sprite: 'puff', at: 0.01, dur: dustDur,
      rate: dust * (calm ? 0.52 : 0.74) * n, life: pix ? [0.18, 0.26] : [0.2, 0.29],
      from: { shape: 'box', w: 0.55, h: 0.26, at: [-0.22, dustBaseY] },
      dir: Math.PI * 0.74, spread: 0.44, speed: calm ? [1.3, 2.5] : [2.3, 4.4],
      gravity: 6.8, drag: 1.9,
      size: [dustPuff * 0.8, dustPuff * 1.4],
      sizeOver: pix ? keys([0, 0.6], [0.28, 1.05], [0.76, 0.75], [1, 0]) : keys([0, 0.5], [0.3, 1.15], [1, 0.35]),
      alphaOver: pix ? undefined : fade(0.08, 0.42),
      rot: [0, 6.28], spin: [-2.4, 2.4],
      color: ['secondary', 'secondary', 'primary'],
      glow: flat ? 0 : 0.55, world: true,
      depthOffset: (p) => (p.r[3] - 0.5) * (0.65 + 0.95 * p.u),
    });
    // Finer airborne dust grit kicked higher into the wake and arcing down under gravity.
    fx.sprites({
      name: 'dust', sprite: 'mote', at: 0.01, dur: dustDur,
      rate: dust * (calm ? 0.28 : 0.46) * n, life: pix ? [0.16, 0.24] : [0.18, 0.27],
      from: { shape: 'box', w: 0.48, h: 0.3, at: [-0.14, Math.min(-0.12, dustBaseY * 0.55)] },
      dir: Math.PI * 0.68, spread: 0.52, speed: calm ? [1.6, 2.9] : [2.6, 5.0],
      gravity: 8.0, drag: 1.5,
      size: pix ? [0.05, 0.085] : [0.06, 0.105],
      sizeOver: pix ? keys([0, 0.75], [0.65, 0.7], [1, 0]) : fall(0.3),
      alphaOver: pix ? undefined : fade(0.08, 0.38),
      color: ['accent', 'secondary'],
      glow: flat ? 0 : 0.68, world: true,
      depthOffset: (p) => (p.r[3] - 0.5) * (0.75 + 1.0 * p.u),
    });
  }

  // ---- 5. End-of-range / contact burst: expands directly from the ring's size into a puff of air lines.
  const land = { at: flight };
  const burstScale = Math.min(2.75, endRad * (1.28 + 0.012 * burst));
  fx.shape(airBurst, {
    ...land, name: 'burst', dur: BURST_DUR,
    pos: [0, 0, 0], facing: [0.85, 0.16, 0.5],
    size: (u) => burstScale * (0.8 + 0.42 * ease.outCubic(u)),
    color: 'primary', color2: 'core', color3: 'accent',
    alpha: flat ? 1 : keys([0, 1], [0.55, 0.88], [1, 0]),
    glow: flat ? 0 : 0.95,
    p: {
      radius: ramp(0.58, 0.94, ease.outCubic),
      width: flat
        ? keys([0, 0.2], [0.22, 0.16], [0.72, 0.07], [0.88, 0])
        : ramp(0.2, 0.05, ease.out),
      rays: Math.max(7, Math.min(18, Math.round(burst * 0.6))),
      gaps: ramp(0.18, 0.84, ease.out),
      bloom: soft ? 1 : 0,
    },
  });
  fx.sprites({
    ...land, name: 'burst', sprite: 'spark',
    count: (calm ? burst * 0.55 : burst) * n, emit: 0.02, life: pix ? [0.12, 0.2] : [0.14, BURST_DUR - 0.02],
    from: { shape: 'ring', r: endRad * 0.58 },
    dir: 0, spread: Math.PI * 1.55, speed: calm ? [2.6, 5.2] : [4.6, 9.2],
    drag: 5.8, gravity: 1.8,
    size: pix ? [0.05, 0.082] : [0.06, 0.098],
    aspect: pix ? [1.8, 2.8] : soft ? [3.6, 6.0] : [2.4, 3.8],
    sizeOver: pix ? keys([0, 0.85], [0.6, 0.65], [1, 0]) : fall(0.25),
    alphaOver: pix ? undefined : fall(0.35),
    color: ['core', 'accent', 'primary'], glow: flat ? 0 : 1,
    depthOffset: (p) => (p.r[3] - 0.5) * endRad * 1.9 * (0.25 + 0.75 * p.u),
  });
  const burstPuffScale = (flat ? 0.78 : 1) * Math.sqrt(ringSize) / Math.sqrt(fx.look.chunk);
  fx.sprites({
    ...land, name: 'burst', sprite: 'puff',
    count: Math.max(3, Math.round(burst * (calm ? 0.28 : flat ? 0.34 : 0.45))) * k, emit: 0.02,
    life: pix ? [0.12, 0.19] : [0.15, BURST_DUR - 0.02],
    from: { shape: 'ring', r: endRad * 0.66 },
    dir: 0, spread: Math.PI * 1.8, speed: calm ? [1.2, 2.6] : [2.2, 4.6],
    drag: 4.5, gravity: -0.9,
    size: [0.18 * burstPuffScale, 0.3 * burstPuffScale],
    sizeOver: pix ? keys([0, 0.65], [0.35, 1.0], [0.75, 0.6], [1, 0]) : keys([0, 0.55], [0.35, 1.12], [1, 0.25]),
    alphaOver: pix ? undefined : fade(0.08, 0.45),
    rot: [0, 6.28],
    color: ['secondary', 'primary'], glow: flat ? 0 : 0.48,
    depthOffset: (p) => (p.r[3] - 0.5) * endRad * 1.6 * (0.3 + 0.7 * p.u),
  });

  // ---- 6. Travelling light, sound, camera feel and arrival signal.
  const lit = flight + BURST_DUR;
  fx.light({
    name: 'light', dur: lit, color: 'primary', radius: 3.0 + endRad * 1.5,
    intensity: keys([0, 1.3], [0.15, 0.9], [flight / lit, 0.85], [Math.min(0.94, (flight + 0.04) / lit), 1.65], [1, 0]),
  });
  fx.sound('whoosh', { pitch: 1.15 });
  fx.sound('shoot', { volume: 0.65, pitch: 0.92 });
  fx.sound('pop', { at: flight, volume: 0.72, pitch: 0.85 });
  fx.sound('whoosh', { at: flight, volume: 0.52, pitch: 1.35 });
  if (!calm) {
    fx.feel({ at: 0, shake: 0.08, zoom: 0.02 });
    fx.feel({ at: flight, shake: 0.14 });
  }
  fx.signal('hit', flight);
}

export default defineEffect({
  id: 'wind.air-cannon',
  title: 'Air cannon',
  category: 'wind',
  kind: 'rings',
  objects: [],
  use: 'A compressed blast of air fired forward along +x: a tight rippling ring expands as it travels, peeling streaks and kicking up dust before bursting into air lines at range or on contact.',
  find: {
    en: ['air cannon', 'wind blast', 'air blast', 'pressure ring', 'sonic ring', 'wind projectile', 'air shot', 'compressed air'],
    zh: ['空气炮', '风炮', '气弹', '压缩空气', '风压环', '气浪弹', '风系投射物'],
  },
  events: ['attack.shoot', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 4.5,
  extentMax: 7.4,
  elemental: true,
  params: {
    speed: { default: 10.6, min: 7.5, max: 17, about: 'Forward speed of the compressed air ring in units per second.' },
    ringSize: { default: 1.08, min: 0.55, max: 1.45, about: 'Starting vertical radius of the air ring in units; 1.08 matches a standing character.' },
    range: { default: 5.0, min: 2.4, max: 6.6, about: 'Distance flown along +x in units before bursting when no target is given.' },
    growth: { default: 0.6, min: 0.15, max: 0.95, about: 'How much wider the air ring expands across its flight, as a share of its starting size.' },
    ripple: { default: 0.75, min: 0.1, max: 1.4, about: 'Strength of the air-pressure ripples along the ring: 0.1 is sleek and smooth, 1.4 heavily rippled.' },
    streaks: { default: 30, min: 0, max: 64, about: 'Air streaks peeling back off the ring edge per second; 0 for none.' },
    dust: { default: 26, min: 0, max: 56, about: 'Dust puffs and grit kicked up beneath the travelling ring per second; 0 for none.' },
    burst: { default: 18, min: 6, max: 36, about: 'Air lines and puffs bursting outward at the end of range or on contact.' },
  },
  variants: {
    sonic: {
      about: 'A supersonic air shot: faster, tighter electric-cyan ring with sharp ripples and dense peeling streaks.',
      colors: ['#4ce8ff', '#1b6cff', '#d4faff'],
      params: { speed: 16, ringSize: 0.76, growth: 0.32, ripple: 1.25, streaks: 56, dust: 12 },
    },
    gale: {
      about: 'A sweeping emerald gale cannon: wide expanding green wind ring kicking up heavy dust and a broad burst.',
      colors: ['#52e69a', '#1d8a5c', '#c8ffe0'], speed: 0.85,
      params: { ringSize: 1.32, growth: 0.9, range: 6.0, dust: 52, burst: 30 },
    },
    vacuum: {
      about: 'A compressed void cannon: violet pressure rings with strong ripples, no ground dust and no muzzle flash.',
      colors: ['#a855ff', '#3b1578', '#f0c4ff'],
      params: { ripple: 1.35, streaks: 46, dust: 0, burst: 26 },
      parts: { muzzle: { off: true } },
    },
    pulse: {
      about: 'A short-range amber shock pulse: compact, punchy orange air ring with minimal trailing streaks and a crisp close burst.',
      colors: ['#ff8a1f', '#c73818', '#ffb830'],
      params: { range: 3.2, ringSize: 0.92, growth: 0.4, speed: 9.2, streaks: 10, burst: 22 },
    },
    tempest: {
      about: 'A heavy storm-front blast: oversized turbulent teal-and-amber air ring with strong impact shake.',
      colors: ['#38d9c0', '#20557a', '#ffbe55'], shake: 1.6,
      params: { ringSize: 1.38, growth: 0.88, ripple: 1.3, dust: 48, burst: 32 },
    },
    bowPressure: {
      about: 'Closely spaced blue pressure ripples sweep ahead of a craft and peel back along its sides.',
      colors: ['#78d7fa', '#2866ac', '#75bedc'], glow: 0.8, shake: 0,
      params: { ringSize: 1.45, range: 4.2, speed: 7.8, growth: 0.25, ripple: 0.85, streaks: 8, dust: 0 },
      parts: { muzzle: { off: true }, burst: { off: true }, light: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
