import { clamp01, defineEffect, ease, fade, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { shadowPool, shadowRim } from '../../shapes/teleport-shadow-step.ts';

type Params = 'poolSize' | 'wisps' | 'distance' | 'lashHeight' | 'tendrils' | 'rimWidth' | 'curl' | 'flecks';

const DURATION = 0.8;
const UP = Math.PI / 2;
/** Mean radius of shadowPool inside its quad; leaves generous room for organic edge ripples and the rim. */
const POOL_RADIUS = 0.68;

/** Scale curve for a floor shadow pool: snaps open, holds briefly, then shrinks completely shut (zero alpha ghost). */
function poolScale(openEnd: number, closeStart: number): (u: number) => number {
  return (u) => {
    if (u <= 0 || u >= 1) return 0;
    if (u < openEnd) return ease.outCubic(u / openEnd);
    if (u < closeStart) return 1 + 0.04 * Math.sin(((u - openEnd) / Math.max(1e-4, closeStart - openEnd)) * Math.PI);
    return Math.max(0, 1 - ease.in((u - closeStart) / Math.max(1e-4, 1 - closeStart)));
  };
}

/** Both normal and reduced-motion versions share one builder so they never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const poolSize = fx.p.poolSize;
  const dist = fx.p.distance;
  const lashH = fx.p.lashHeight;
  const tendrils = calm ? Math.max(2, Math.round(fx.p.tendrils * 0.6)) : Math.round(fx.p.tendrils);
  const rimW = 0.08 * fx.p.rimWidth;
  const curl = fx.p.curl * (calm ? 0.22 : 1);
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const phaseA = fx.rand.angle();
  const phaseB = fx.rand.angle();

  // Default shadow uses obsidian `dark` cores with dark-tinted edges so toon/pixel pools never look muddy;
  // whenever the game recolours the play (or a part), every part switches fully to painted roles so recolours reach 100%.
  const poolRecol = fx.recoloured('pools');
  const poolCore: Role = poolRecol ? 'secondary' : 'dark';
  const poolTint = poolRecol ? 1 : 0;
  const lashRecol = fx.recoloured('lashWisps');
  const riseRecol = fx.recoloured('riseWisps');
  const slipRecol = fx.recoloured('shadowSlip');
  const shredRecol = fx.recoloured('shreds');
  const fleckRecol = fx.recoloured('flecks');

  // With a target: departure at [0, 0] under the character, arrival at fx.target. Without one: balanced preview pair.
  const outPos = (): Vec2 => (fx.target ? [0, 0] : [-dist / 2, 0]);
  const inPos = (): Vec2 => fx.target ?? [dist / 2, 0];

  const poolQuad = poolSize / POOL_RADIUS;
  const rimAlpha = flat ? 1 : keys([0, 0.35], [0.18, 0.86], [0.72, 0.74], [1, 0]);
  const rimGlow = flat ? 0 : 0.22;
  const rippleAmp = calm ? 0.018 : 0.065;
  const swirlAmt = calm ? 0.9 : 2.6;

  // ---- 1. Departure shadow pool & faint rim on the floor (opens 0.00s, closes cleanly by 0.54s).
  const outDur = 0.54;
  const outOpen = poolScale(0.2, 0.5);
  fx.shape(shadowPool, {
    name: 'pools', space: 'ground', at: 0, dur: outDur, pos: outPos,
    size: (u) => poolQuad * outOpen(u), color: poolCore, color2: 'secondary', color3: 'accent', glow: 0,
    p: { radius: POOL_RADIUS, ripple: rippleAmp, swirl: swirlAmt, phase: phaseA, turn: 1, tint: poolTint },
  });
  fx.shape(shadowRim, {
    name: 'rim', space: 'ground', at: 0, dur: outDur, pos: outPos,
    size: (u) => poolQuad * outOpen(u), color: 'primary', color2: 'accent', alpha: rimAlpha, glow: rimGlow,
    p: {
      radius: POOL_RADIUS, ripple: rippleAmp,
      width: (u) => rimW * (u > 0.72 ? Math.max(0, 1 - ease.in((u - 0.72) / 0.28)) : 1),
      phase: phaseA, turn: 1, bloom: soft ? 0.35 : 0,
    },
  });

  // ---- 2. Arrival shadow pool & faint rim on the floor (opens 0.20s, closes cleanly by 0.71s so stepped themes end empty).
  const inAt = 0.2;
  const inDur = 0.51;
  const inOpen = poolScale(0.22, 0.54);
  fx.shape(shadowPool, {
    name: 'pools', space: 'ground', at: inAt, dur: inDur, pos: inPos,
    size: (u) => poolQuad * inOpen(u), color: poolCore, color2: 'secondary', color3: 'accent', glow: 0,
    p: { radius: POOL_RADIUS, ripple: rippleAmp, swirl: swirlAmt, phase: phaseB, turn: -1, tint: poolTint },
  });
  fx.shape(shadowRim, {
    name: 'rim', space: 'ground', at: inAt, dur: inDur, pos: inPos,
    size: (u) => poolQuad * inOpen(u), color: 'primary', color2: 'accent', alpha: rimAlpha, glow: rimGlow,
    p: {
      radius: POOL_RADIUS, ripple: rippleAmp,
      width: (u) => rimW * (u > 0.72 ? Math.max(0, 1 - ease.in((u - 0.72) / 0.28)) : 1),
      phase: phaseB, turn: -1, bloom: soft ? 0.35 : 0,
    },
  });

  // ---- 3. Low stealthy shadow slip darting along the floor from departure pool to arrival pool.
  const slipAt = 0.14;
  const slipDur = 0.23;
  const slipW = poolSize * 0.25;
  const slipWaveSign = fx.rand.sign();
  fx.ribbon({
    name: 'shadowSlip', at: slipAt, dur: slipDur,
    head: ramp(0, 1, ease.outCubic), tail: keys([0, 0], [0.28, 0], [1, 1]),
    path: (s, u) => {
      const a = outPos();
      const b = inPos();
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const arch = Math.sin(s * Math.PI);
      const snake = Math.sin(s * TAU * 1.4 - u * 4 * (calm ? 0.25 : 1) + phaseA) * 0.14 * curl * poolSize * arch * slipWaveSign;
      const lift = arch * 0.16 * poolSize;
      return [lerp(a[0], b[0], s) + nx * snake, lerp(a[1], b[1], s) + ny * snake + lift];
    },
    width: keys([0, slipW * 0.4], [0.3, slipW], [0.88, 0]),
    taper: (s) => Math.sin(Math.PI * s) ** 0.55,
    color: slipRecol ? ['secondary', 'primary', 'secondary'] : ['dark', 'secondary', 'primary'],
    alpha: flat ? 1 : keys([0, 0.88], [0.7, 0.85], [1, 0]), glow: 0, segments: 24,
  });

  // ---- 4. Departure lashing wisps: dark ribbons whipping upward as the character sinks into the floor (0.02s..0.34s).
  const lashW = poolSize * 0.22;
  for (let i = 0; i < tendrils; i += 1) {
    const slot = (i + 0.5) / tendrils;
    const ang = phaseA + slot * TAU + (fx.rand.next() - 0.5) * 0.42;
    const radFrac = 0.34 + 0.42 * fx.rand.next();
    const hScale = 0.78 + 0.32 * fx.rand.next();
    const wPhase = fx.rand.angle();
    const delay = 0.02 + 0.05 * fx.rand.next();
    const dur = 0.27 + 0.05 * fx.rand.next();
    const sideSign = Math.cos(ang) >= 0 ? 1 : -1;
    const lashColor: readonly Role[] = lashRecol
      ? (i % 2 === 0 ? ['secondary', 'primary', 'accent'] : ['secondary', 'accent', 'primary'])
      : (i % 2 === 0 ? ['dark', 'dark', 'secondary', 'primary'] : ['dark', 'dark', 'secondary', 'accent']);
    fx.ribbon({
      name: 'lashWisps', at: delay, dur,
      head: ramp(0.06, 1, ease.outCubic), tail: keys([0, 0], [0.38, 0], [1, 1]),
      path: (s, u) => {
        const o = outPos();
        const bx = o[0] + Math.cos(ang) * poolSize * radFrac;
        const by = o[1] + Math.sin(ang) * poolSize * 0.16;
        const reachY = lashH * hScale * (0.28 + 0.72 * ease.out(u));
        const sway = Math.sin(s * 4.2 - u * 5.2 * (calm ? 0.25 : 1) + wPhase) * 0.26 * curl * poolSize * (0.25 + 0.75 * s);
        const hookIn = -sideSign * poolSize * 0.2 * (s * s);
        return [bx + sway + hookIn, by + s * reachY];
      },
      width: keys([0, lashW * 0.35], [0.24, lashW], [0.72, lashW * 0.65], [1, 0]),
      taper: (s) => Math.sin(Math.PI * s) ** 0.5 * (1.2 - 0.55 * s),
      color: lashColor, alpha: flat ? 1 : keys([0, 0.92], [0.72, 0.88], [1, 0]), glow: 0, segments: 20,
    });
  }

  // ---- 5. Arrival rising wisps: dark ribbons surging up out of the target pool, then curling outward and dropping away.
  for (let i = 0; i < tendrils; i += 1) {
    const slot = (i + 0.5) / tendrils;
    const ang = phaseB + slot * TAU + (fx.rand.next() - 0.5) * 0.42;
    const radFrac = 0.32 + 0.42 * fx.rand.next();
    const hScale = 0.74 + 0.34 * fx.rand.next();
    const wPhase = fx.rand.angle();
    const delay = inAt + 0.03 + 0.05 * fx.rand.next();
    const dur = 0.37 + 0.05 * fx.rand.next();
    const outDir = Math.cos(ang) >= 0 ? 1 : -1;
    const riseColor: readonly Role[] = riseRecol
      ? (i % 2 === 0 ? ['secondary', 'accent', 'accent'] : ['secondary', 'primary', 'accent'])
      : (i % 2 === 0 ? ['dark', 'dark', 'secondary', 'accent'] : ['dark', 'dark', 'secondary', 'primary']);
    fx.ribbon({
      name: 'riseWisps', at: delay, dur,
      head: ramp(0.08, 1, ease.outCubic), tail: keys([0, 0], [0.34, 0], [1, 1]),
      path: (s, u) => {
        const dst = inPos();
        const bx = dst[0] + Math.cos(ang) * poolSize * radFrac;
        const by = dst[1] + Math.sin(ang) * poolSize * 0.16;
        const rise = ease.out(clamp01(u / 0.45));
        const fallAway = u > 0.38 ? ease.in(clamp01((u - 0.38) / 0.62)) : 0;
        const peakY = lashH * hScale * (0.32 + 0.68 * rise) * (1 - 0.48 * fallAway * s);
        const peel = outDir * poolSize * (0.24 + 0.54 * fallAway) * (s ** 1.3);
        const sway = Math.sin(s * 3.8 + u * 4.6 * (calm ? 0.25 : 1) + wPhase) * 0.22 * curl * poolSize * s;
        return [bx + peel + sway, Math.max(by, by + s * peakY - 0.28 * lashH * fallAway * (s * s))];
      },
      width: keys([0, lashW * 0.3], [0.22, lashW], [0.7, lashW * 0.62], [1, 0]),
      taper: (s) => Math.sin(Math.PI * s) ** 0.5 * (1.2 - 0.55 * s),
      color: riseColor, alpha: flat ? 1 : keys([0, 0.92], [0.7, 0.88], [1, 0]), glow: 0, segments: 20,
    });
  }

  // ---- 6. Dark wispy shreds: lashing upward at departure (buoyant negative gravity) & falling away at arrival (real gravity).
  const shredCount = fx.p.wisps * fx.intensity;
  const shredSizeOver = pix ? keys([0, 0.5], [0.2, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.35], [0.18, 1], [0.72, 0.8], [1, 0]);
  const shredAlphaOver = pix ? undefined : fade(0.08, 0.35);
  const oPos = outPos();
  const dPos = inPos();
  const hMul = lashH / 1.85;
  fx.sprites({
    name: 'shreds', sprite: 'spark', at: 0.03, count: shredCount, emit: 0.14, life: [0.18, 0.28],
    from: { shape: 'box', w: poolSize * 1.45, h: poolSize * 0.25, at: [oPos[0], oPos[1] + 0.08] },
    dir: UP, spread: 0.52, speed: [1.5 * hMul, 3.2 * hMul],
    gravity: -6.2 * hMul, drag: 1.7,
    size: [0.065, 0.11], aspect: [2.4, 4.4], sizeOver: shredSizeOver, alphaOver: shredAlphaOver,
    color: shredRecol ? ['secondary', 'primary', 'accent'] : ['dark', 'secondary', 'primary'], glow: 0,
  });
  fx.sprites({
    name: 'shreds', sprite: 'spark', at: inAt + 0.04, count: shredCount, emit: 0.14, life: [0.22, 0.34],
    from: { shape: 'box', w: poolSize * 1.4, h: poolSize * 0.35, at: [dPos[0], dPos[1] + 0.22] },
    dir: UP, spread: 1.2, speed: [2.2 * hMul, 3.9 * hMul],
    gravity: 7.2, drag: 1.5,
    size: [0.065, 0.11], aspect: [2.2, 4], sizeOver: shredSizeOver, alphaOver: shredAlphaOver,
    color: shredRecol ? ['accent', 'secondary', 'primary'] : ['dark', 'secondary', 'accent'], glow: 0,
  });

  // ---- 7. Fine shadow flecks peeling off the pools (buoyant rise on departure, gravity drop on arrival).
  const fleckCount = fx.p.flecks * k;
  fx.sprites({
    name: 'flecks', sprite: 'shard', at: 0.05, count: fleckCount, emit: 0.14, life: [0.18, 0.28],
    from: { shape: 'ring', r: poolSize * 0.72, at: [oPos[0], oPos[1] + 0.1] },
    dir: UP, spread: 0.9, speed: [0.9, 2.1], gravity: -3.2, drag: 2,
    size: [0.06, 0.105], aspect: [1.3, 2], spin: [-5, 5], sizeOver: shredSizeOver, alphaOver: shredAlphaOver,
    color: fleckRecol ? ['accent', 'secondary', 'primary'] : ['dark', 'accent', 'secondary'], glow: 0,
  });
  fx.sprites({
    name: 'flecks', sprite: 'shard', at: inAt + 0.06, count: fleckCount, emit: 0.14, life: [0.2, 0.32],
    from: { shape: 'ring', r: poolSize * 0.75, at: [dPos[0], dPos[1] + 0.25] },
    dir: UP, spread: 1.4, speed: [1.3, 2.7], gravity: 5, drag: 1.8,
    size: [0.06, 0.105], aspect: [1.3, 2], spin: [-5, 5], sizeOver: shredSizeOver, alphaOver: shredAlphaOver,
    color: fleckRecol ? ['primary', 'secondary', 'accent'] : ['dark', 'primary', 'secondary'], glow: 0,
  });

  // ---- Stealthy audio, subtle emergence thump and timing signals (no light at all).
  fx.sound('whoosh', { at: 0.02, pitch: 0.62, volume: 0.72 });
  fx.sound('sweep', { at: inAt + 0.04, pitch: 0.78, volume: 0.65 });
  fx.feel({ at: inAt + 0.04, shake: 0.05 });
  fx.signal('vanish', 0.22);
  fx.signal('arrive', 0.26);
}

export default defineEffect({
  id: 'teleport.shadow-step',
  title: 'Shadow step',
  category: 'teleport',
  objects: [],
  use: 'A character sinks into a floor pool of darkness with lashing shadow wisps and rises from a matching pool at the target; listen for "vanish" and "arrive" to move them.',
  find: {
    en: ['shadow step', 'shadow teleport', 'stealth blink', 'dark pool', 'shadow doorway', 'assassin blink', 'night step', 'phase shadow'],
    zh: ['暗影步', '影袭', '暗影传送', '潜行瞬移', '影子池', '暗影潜行'],
  },
  events: ['teleport.out', 'teleport.in', 'dash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.95,
  center: [0, 0.55],
  // At distance 4.4, poolSize 1.6 and lashHeight 2.8 together, pools reach 2.2 + 2.35 = 4.55 horizontally.
  extentMax: 5,
  elemental: true,
  source: 'teleportation/shadow-doorway',
  params: {
    poolSize: { default: 0.95, min: 0.5, max: 1.6, about: 'Radius of the departure and arrival shadow pools on the floor, in units.' },
    wisps: { default: 16, min: 0, max: 36, about: 'Dark wispy shreds lashing upward on sink and falling away on emergence; 0 for none.' },
    distance: { default: 2.6, min: 1.2, max: 4.4, about: 'Distance between departure and arrival pools when no target is given, in units.' },
    lashHeight: { default: 1.85, min: 0.95, max: 2.8, about: 'How high the dark shadow wisps lash upward from the pools, in units.' },
    tendrils: { default: 4, min: 2, max: 6, about: 'Number of curling shadow ribbons lashing up from each pool; rounded to a whole number.' },
    rimWidth: { default: 1, min: 0.45, max: 2, about: 'Thickness of the faint rim around both shadow pools, as a share of the usual width.' },
    curl: { default: 1, min: 0.25, max: 2, about: 'How sharply the shadow ribbons twist and wave as they lash up and peel away.' },
    flecks: { default: 10, min: 0, max: 26, about: 'Fine dark shadow flecks lifting off and settling around the pools; 0 for none.' },
  },
  variants: {
    assassin: {
      about: 'A razor-fast crimson shadow ambush: wide reach, brisk timing, sharp thin tendrils and a blood-red rim.',
      colors: ['#d91e48', '#2a0614', '#ff5c7c'], speed: 1.25,
      params: { distance: 3.6, poolSize: 0.85, lashHeight: 2.15, rimWidth: 0.65, wisps: 22 },
    },
    abyss: {
      about: 'A deep void-rift step: huge dark indigo pools with six towering, curling tendrils and no small flecks.',
      colors: ['#6b3dff', '#180938', '#c07bff'],
      params: { poolSize: 1.45, tendrils: 6, lashHeight: 2.55, curl: 1.75, flecks: 0 },
    },
    phantom: {
      about: 'A ghostly spectral slip: slow, wide-rimmed pale cyan pools with no floor slip streak between them.',
      colors: ['#4be8ff', '#0b364a', '#b5f7ff'], speed: 0.78,
      params: { rimWidth: 1.85, curl: 0.6, wisps: 12 },
      parts: { shadowSlip: { off: true } },
    },
    shortHop: {
      about: 'A tight close-quarters sidestep: compact pools close together with restrained, crisp wisps.',
      colors: ['#9466ff', '#241842', '#e0aaff'], speed: 1.2,
      params: { distance: 1.45, poolSize: 0.62, lashHeight: 1.2, tendrils: 3, wisps: 8 },
    },
    floorStretch: {
      about: 'A low shadow stretches across the floor from one step to the next, then draws in behind it.',
      colors: ['#625c7b', '#100f19', '#908aa9'], speed: 0.65, glow: 0,
      params: { distance: 2.7, poolSize: 0.9, curl: 0.25, rimWidth: 0.9, wisps: 0, flecks: 0 },
      parts: { lashWisps: { off: true }, riseWisps: { off: true }, shadowSlip: { size: 3.8 } },
    },
    mire: {
      about: 'A venomous bog-shadow step: toxic emerald pools venting dense, low-curling shreds and flecks.',
      colors: ['#32d95c', '#0d3b1e', '#b8ff47'],
      params: { poolSize: 1.2, lashHeight: 1.4, curl: 1.65, wisps: 32, flecks: 22 },
    },
    inkSink: {
      about: 'A ghost sinking into a spreading ink stain: deep blue-black pools with slow, curling ink wisps and a pale ghost-blue rim.',
      colors: ['#32547f', '#04070e', '#9dc8ee'], speed: 0.8,
      params: { poolSize: 1.3, lashHeight: 1.85, tendrils: 5, curl: 1.45, rimWidth: 1.25, wisps: 20, flecks: 14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
