// A row of pillar candles stands on a floor and catches alight one after another like notes of a melody: each
// wick blooms into a teardrop flame with a flash of light, a warm pool of light spreads under it on the floor
// with a music ripple racing outward, a musical note floats up on the air, a few gold motes rise from the wick,
// and a chime sounds at its own pitch in the scale. All the flames then burn together and fade away.
import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { candleNotes, candlePools } from '../../shapes/candle-song.ts';

type Param = 'count' | 'spacing' | 'height' | 'flameSize' | 'glowSize' | 'stepTime' | 'rise' | 'noteSize' | 'motes' | 'flicker' | 'reverse';

/** Whole play length: candles catch from 0.3 s, the last by 2.8 s, and everything fades before 4.4 s. */
const DURATION = 4.4;
/** Seconds into the play when the first candle catches. */
const START = 0.3;
/** Seconds each musical note lives and rises from its flame. */
const NOTE_LIFE = 1.55;
/** Screen-height factor of a ground mesh in the flat 2D projection (cos 30 degrees). */
const ELEV = 0.8660254;
/** Turned wax pillar with a foot dish, drip ridges and a melted hollow on top, bottom to top. */
const CANDLE_PROFILE: readonly Vec2[] = [
  [0.42, 0], [0.43, 0.04], [0.27, 0.08], [0.255, 0.2], [0.285, 0.27],
  [0.245, 0.42], [0.25, 0.76], [0.215, 0.93], [0.1, 0.955], [0, 0.965],
];
const CANDLE_GEOMETRY = { kind: 'lathe' as const, profile: CANDLE_PROFILE, segments: 8 };
/** A plump teardrop lathe for the solid flame, bottom to tip. */
const FLAME_PROFILE: readonly Vec2[] = [
  [0.28, 0], [0.38, 0.2], [0.27, 0.52], [0.1, 0.82], [0, 1],
];
const FLAME_GEOMETRY = { kind: 'lathe' as const, profile: FLAME_PROFILE, segments: 6 };

const smooth = (v: number): number => ease.smooth(clamp01(v));

function build(fx: Fx<Param>): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced === true;
  const n = Math.max(3, Math.min(6, Math.round(p.count)));
  const mid = (n - 1) / 2;
  const spacing = p.spacing * k;
  const rowHalf = mid * spacing;
  const H = p.height * k;
  const flameScale = p.flameSize * 1.45 * k;
  const wickY = H * 0.955;
  const flameH = flameScale;
  const poolR = p.glowSize * k;
  const stepT = p.stepTime;
  const rev = p.reverse;
  const flick = calm ? p.flicker * 0.3 : p.flicker;
  const seedPhase = fx.rand.next() * TAU;
  const phases: number[] = [];
  for (let i = 0; i < n; i++) phases.push(fx.rand.next() * TAU);
  // Grow-in at the start and shrink-out at the end of a once play, in absolute seconds.
  const openAt = (t: number): number => smooth(t / 0.22) * smooth((DURATION - 0.14 - t) / 0.52);

  for (let i = 0; i < n; i++) {
    const x = (i - mid) * spacing;
    const rank = rev > 0.5 ? n - 1 - i : i;
    const ign = START + rank * stepT;
    const dur = DURATION - ign;
    const ph = phases[i] ?? 0;

    // The wax pillar: a lathe solid standing on the floor, the row the light happens to.
    fx.mesh({
      name: 'candles', geometry: CANDLE_GEOMETRY, dur: DURATION, variation: 0, pos: [x, 0, 0],
      size: (u: number) => H * openAt(u * DURATION),
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.44, emissive: 0.06,
      fallback: 'none',
    });

    // Its flame: a teardrop solid that blooms when the wick catches, wavers with the air, then burns out.
    fx.mesh({
      name: 'flames', geometry: FLAME_GEOMETRY, at: ign, dur, variation: 0,
      pos: (u: number): Vec3 => {
        const t = u * dur;
        const sway = 0.035 * flameScale * smooth(t / 0.25) * Math.sin(11 * t + ph) * (calm ? 0.35 : 1);
        return [x + sway, 0, wickY - 0.02 * k];
      },
      size: (u: number) => {
        const t = u * dur;
        const grow = smooth(t / 0.18);
        const wobble = 0.62 * Math.sin(17 * t + ph) + 0.38 * Math.sin(37 * t + ph * 1.7);
        const breathe = 1 + 0.16 * wobble * (calm ? 0.35 : 1);
        const flutter = 1 + 0.1 * flick * Math.sin(29 * t + ph * 2.3);
        const out = smooth((dur - 0.12 - t) / 0.5);
        return Math.max(0, flameScale * grow * breathe * flutter * out);
      },
      color: 'secondary', color2: 'primary', color3: 'core', rim: 0.7, emissive: 0.55,
      fallback: 'none',
    });

    // The candle's own soft light, for hosts that light the scene.
    fx.light({
      name: 'glow', color: 'primary', at: ign, pos: [x, wickY + flameH * 0.45, 0], radius: poolR * 2.6,
      intensity: (u: number) => {
        const t = u * dur;
        const breathe = 0.88 + 0.12 * Math.sin(17 * t + ph);
        return 2.3 * smooth(t / 0.2) * smooth((dur - 0.12 - t) / 0.5) * breathe;
      },
    });

    // A chime at this candle's place in the rising scale as its wick catches.
    fx.sound('chime', {
      at: ign, pitch: 0.82 + 0.115 * rank, volume: 0.34 + 0.05 * (1 - rank / Math.max(1, n - 1)),
    });
  }

  // Warm pools of light on the floor under the row, blooming in order and ringing with music ripples.
  const poolHalfH = poolR * 1.95 + 0.15;
  const poolHalfW = rowHalf + poolHalfH;
  fx.shape(candlePools, {
    name: 'glow', space: 'ground', pos: [0, 0], size: [poolHalfW, poolHalfH], dur: DURATION,
    color: 'secondary', color2: 'core', color3: 'accent', glow: 0.86, alpha: keys([0, 1], [0.88, 1], [1, 0]),
    p: {
      count: n, spacing, hw: poolHalfW, hh: poolHalfH, start: START, step: stepT, pool: poolR,
      flicker: flick, phase: seedPhase, dur: DURATION, reverse: rev,
    },
  });

  // Musical notes rising above the flames, one per candle in the order they catch.
  const baseY = wickY + flameH * 1.02;
  const rise = p.rise * k;
  const noteSize = p.noteSize * k;
  const drift = 0.14 * k;
  const topY = baseY + rise + noteSize * 1.7 + 0.14;
  const botY = baseY - 0.12;
  const cy = (topY + botY) / 2;
  const halfY = (topY - botY) / 2;
  const halfX = rowHalf + drift + noteSize * 1.25 + 0.16;
  fx.shape(candleNotes, {
    name: 'notes', pos: [0, cy, 0], size: [halfX, halfY], dur: DURATION,
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.75, alpha: keys([0, 1], [0.88, 1], [1, 0]),
    p: {
      count: n, spacing, hw: halfX, hh: halfY, cy, base: baseY, start: START, step: stepT, reverse: rev,
      rise, size: noteSize, life: NOTE_LIFE, drift, phase: seedPhase, dur: DURATION,
    },
  });

  // Gold motes lifting from the row of wicks on the warm air, spread over the ignition sweep in 3D.
  const moteCount = Math.max(1, Math.round(p.motes * n * fx.intensity));
  const emit = Math.max(0.06, (n - 1) * stepT + 0.06);
  const boxW = rowHalf * 2 + 0.28 * k;
  const midY = wickY + flameH * 0.5;
  fx.field({
    name: 'motes', sprite: 'mote', at: START, emit, count: moteCount, life: [0.55, 1.15],
    from: { shape: 'box', at: [0, ELEV * midY], w: boxW, h: 0.24 * k },
    from3d: { shape: 'box', at: [0, midY, 0], w: boxW, h: 0.24 * k, d: 0.42 * k },
    dir: Math.PI / 2, spread: 0.85, tilt: 0.28,
    speed: [0.16 * k, 0.5 * k], gravity: -0.42, drag: 0.85,
    size: [0.03 * k, 0.062 * k], sizeOver: (u: number) => 0.72 + 0.5 * u,
    alphaOver: keys([0, 0], [0.14, 1], [0.62, 0.85], [1, 0]),
    color: ['accent', 'core', 'primary'], glow: 0.95,
    flow: { strength: 0.11, scale: 0.6, scroll: 1.2, z: 0.22 },
  });

  fx.sound('fire', { at: 0.12, pitch: 0.88, volume: 0.16 });
}

export default defineEffect({
  id: 'light.candle-chorus',
  title: 'Candle chorus',
  category: 'light',
  use: 'Place on an altar, shrine or tabletop floor when a row of candles should catch alight one by one and sing its notes upward with a rising chime for each flame.',
  find: {
    en: [
      'candles brighten sequentially with music',
      'row of candles lighting one by one with musical notes',
      'candles ignite in sequence with chimes',
      'singing candles light up down the row',
      'musical candle lighting sequence',
      'candle ritual chimes rising notes',
    ],
    zh: ['蜡烛随音乐依次亮起', '一排蜡烛逐个点燃伴随音符', '烛光依次亮起音乐', '蜡烛点亮音阶', '音乐烛火逐个亮'],
  },
  events: ['scene.change', 'victory'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.3],
  extent: 2.35,
  extentMax: 3.25,
  kind: 'lamprow',
  objects: ['candles'],
  params: {
    count: { default: 5, min: 3, max: 6, about: 'Number of candles standing in the row.' },
    spacing: { default: 0.6, min: 0.44, max: 0.78, about: 'Gap between neighbouring candles along the row.' },
    height: { default: 0.76, min: 0.55, max: 0.95, about: 'Height of each wax pillar from the floor to its wick.' },
    flameSize: { default: 0.3, min: 0.2, max: 0.42, about: 'Height of each teardrop flame above its wick.' },
    glowSize: { default: 0.5, min: 0.34, max: 0.62, about: 'Radius of the pool of light and ripple under each candle.' },
    stepTime: { default: 0.34, min: 0.18, max: 0.5, about: 'Seconds between one candle catching and the next.' },
    rise: { default: 1.45, min: 0.9, max: 2.0, about: 'How high each musical note floats above its flame.' },
    noteSize: { default: 0.26, min: 0.17, max: 0.36, about: 'Half-height of each rising musical note.' },
    motes: { default: 8, min: 4, max: 16, about: 'Gold motes lifted from each wick over the lighting sequence.' },
    flicker: { default: 0.35, min: 0, max: 0.8, about: 'How much each flame and pool wavers; 0 for steady light.' },
    reverse: { default: 0, min: 0, max: 1, about: 'Light from left to right below halfway, from right to left above it.' },
  },
  variants: {
    hymn: {
      about: 'Six tall gold cathedral candles catch slowly in a long row with large warm pools and high floating notes.',
      colors: ['#ffcf6a', '#ff8a1e', '#fff3c8', '#fffbee'],
      params: { count: 6, height: 0.92, spacing: 0.68, stepTime: 0.44, rise: 1.9, glowSize: 0.56, flameSize: 0.36, noteSize: 0.25, flicker: 0.25 },
    },
    whisper: {
      about: 'Three small pale blue candles catch quickly in a hush, each note drifting only a little way up.',
      colors: ['#8fd8ff', '#3d6fe0', '#e8f8ff', '#f8fdff'],
      params: { count: 3, height: 0.62, spacing: 0.7, stepTime: 0.24, glowSize: 0.4, flameSize: 0.24, rise: 1.15, noteSize: 0.18, flicker: 0.5 },
    },
    vigil: {
      about: 'A quiet amber vigil of four steady candles with no floating notes, only flames and long warm pools.',
      colors: ['#ffb85c', '#d96a1e', '#ffe1a8', '#fff6e0'],
      params: { count: 4, spacing: 0.56, stepTime: 0.4, glowSize: 0.52, rise: 1.0, flicker: 0.12, motes: 6 },
      parts: { notes: { off: true } },
    },
  },
  build,
});
