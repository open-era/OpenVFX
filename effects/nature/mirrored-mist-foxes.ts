import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { mistFox } from '../../shapes/mirrored-mist-foxes.ts';

type Params = 'size' | 'spread' | 'tail' | 'wisps' | 'mergeAt' | 'bloom' | 'swirl' | 'drift';

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

/** One builder for the full and the calm reduced-motion version, so both tell the same story. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { size, spread, tail, wisps, mergeAt, bloom, swirl, drift } = fx.p;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const S = size * (0.9 + 0.1 * k);
  const merge = mergeAt;
  const seed = fx.rand.range(0, 8);
  const bob = fx.rand.range(-0.03, 0.03);
  const floatY = 0.16 + bob;
  const meetX = 0.84 * S;
  const travel = calm ? 0.35 : 1;
  const startX = meetX + (spread * S - meetX) * travel;
  const glide = (u: number): number => {
    const t = clamp01(u / merge);
    return t * t * (3 - 2 * t);
  };
  const foxX = (u: number): number => startX + (meetX - startX) * glide(u);
  const foxY = (u: number): number => floatY + 0.045 * S * Math.sin(Math.PI * glide(u));
  const foxPos = (side: number) => (u: number): [number, number] => [side * foxX(u), foxY(u)];
  const melt = keys([0, 0], [0.68 * merge, 0], [merge + 0.14, 1], [1, 1]);

  // Mist streams that peel off each fox and sweep inward.
  const streamStart = 0.10 * merge;
  const streamEnd = Math.min(0.93, merge + 0.26);
  const streamAt = streamStart * D;
  const streamDur = Math.max(0.3, (streamEnd - streamStart) * D);
  const headCurve = ramp(0.08, 0.985, ease.outCubic);
  const tailCurve = (v: number): number => 0.02 + 0.965 * ease.inCubic(v);
  const streamPath = (side: number) => (s: number, v: number): [number, number] => {
    const x = side * S * spread * 0.92 * (1 - s) + side * 0.06 * S * Math.sin(Math.PI * s);
    const arc = swirl * S * Math.sin(Math.PI * s) * (0.55 + 0.22 * Math.sin(3.5 * s + 4.0 * Math.PI * v));
    const y = floatY + S * (0.52 - 0.34 * s) + arc + 0.07 * S * Math.sin(5.0 * s - 5.0 * Math.PI * v);
    return [x, y];
  };

  // The bright flare where the pair fuses.
  const bloomStart = Math.max(0, merge - 0.08);
  const bloomPeak = merge + 0.03;
  const bloomEnd = Math.min(0.94, merge + 0.32);
  const bloomAmp = keys([0, 0], [bloomStart, 0], [bloomPeak, 1], [merge + 0.14, 0.5], [bloomEnd, 0]);
  const soft = fx.look.edge > 0.2;
  const bloomScale = soft ? 1.18 : 0.82;
  const bloomSpec = { name: 'bloom', dur: bloomEnd * D, pos: [0, floatY + 0.06] as [number, number],
    size: (u: number) => S * bloom * bloomScale * bloomAmp(u), color: 'core' as const, color2: 'accent' as const, glow: 0.85 };
  if (soft) {
    fx.shape(glow, { ...bloomSpec, p: { radius: 0.95, power: keys([0, 2.4], [bloomPeak, 1.5], [bloomEnd, 2.2]) } });
  } else {
    fx.shape(disc, { ...bloomSpec, p: { radius: 0.88, hole: -0.2, bloom: 0.9 } });
  }

  // Expanding ripple of mist around the merge.
  const pulseAt = Math.max(0, merge - 0.01) * D;
  const pulseDur = Math.min(0.62, (0.96 - (merge - 0.01)) * D);
  const pulseSize = (v: number): number => {
    const grow = 1 - (1 - clamp01(v / 0.72)) ** 3;
    const shut = clamp01((v - 0.70) / 0.30);
    return S * bloom * 1.15 * (0.35 + 0.85 * grow) * (1 - shut * shut * shut);
  };
  fx.shape(ring, {
    name: 'pulse', at: pulseAt, dur: pulseDur, pos: [0, floatY + 0.06],
    size: pulseSize, color: 'accent', color2: 'core',
    glow: 0.55,
    p: { radius: ramp(0.18, 0.90, ease.outCubic), width: ramp(0.26, 0.05, ease.outCubic), bloom: 0.8 },
  });

  // Two mirrored mist foxes: a right-facing profile on the left, its mirror on the right.
  const foxDur = (merge + 0.145) * D;
  for (const side of [-1, 1] as const) {
    const pos = foxPos(side);
    const mode = -side;
    fx.shape(mistFox, {
      name: 'foxes', dur: foxDur, pos, size: S,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.12,
      p: { mode, melt, curl: tail, mark: 0, seed },
    });
    fx.shape(mistFox, {
      name: 'foxes', dur: foxDur, pos, size: S,
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.7,
      p: { mode, melt, curl: tail, mark: 1, seed },
    });
  }

  // Mist streams peeled off each fox and swept into the meeting point.
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'streams', at: streamAt, dur: streamDur, path: streamPath(side),
      head: headCurve, tail: tailCurve,
      width: (v) => S * (0.13 + 0.11 * swirl) * Math.sin(Math.PI * v),
      taper: (s) => Math.sqrt(0.22 + 0.78 * Math.sin(Math.PI * clamp01(s))),
      color: ['secondary', 'accent', 'core'],
      glow: 0.65,
    });
  }

  // The fused front-facing fox spirit that blooms out of the meeting point.
  const rise = calm ? 0.12 : 0.30;
  const spiritStart = Math.max(0.02, merge - 0.13);
  const spiritGrow = (u: number): number => ease.outCubic(clamp01((u - spiritStart) / Math.max(0.05, merge + 0.05 - spiritStart)));
  const spiritMelt = keys([0, 0], [merge + 0.14, 0], [0.95, 1], [1, 1]);
  const spiritAlpha = keys([0, 1], [0.89, 1], [0.99, 0], [1, 0]);
  const riseStart = merge + 0.05;
  const riseSpan = Math.max(0.08, 1 - riseStart);
  const spiritPos = (u: number): [number, number] => [0, floatY + 0.02 + rise * S * clamp01((u - riseStart) / riseSpan) ** 1.5];
  const spiritSize = (u: number): number => {
    const grow = spiritGrow(u);
    const swell = 1 + 0.12 * clamp01((u - merge) / 0.35);
    const shut = 1 - clamp01((u - 0.90) / 0.10) ** 3;
    return S * 1.06 * grow * swell * shut;
  };
  fx.shape(mistFox, {
    name: 'spirit', dur: D, pos: spiritPos, size: spiritSize,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.35, alpha: spiritAlpha,
    p: { mode: 0, melt: spiritMelt, curl: tail, mark: 0, seed },
  });
  fx.shape(mistFox, {
    name: 'spirit', dur: D, pos: spiritPos, size: spiritSize,
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.8, alpha: spiritAlpha,
    p: { mode: 0, melt: spiritMelt, curl: tail, mark: 1, seed },
  });

  // Mist wisps shed by each fox, drawn into the centre as the pair meets.
  const wispEmit = 0.72 * merge * D;
  for (const side of [-1, 1] as const) {
    const count = Math.max(2, Math.round(wisps * fx.intensity / 2));
    fx.sprites({
      name: 'wisps', sprite: 'puff', count, emit: wispEmit,
      from: { shape: 'disc', r: 0.46 * S, at: [side * spread * S * 0.95, floatY + 0.05 * S] },
      dir: side < 0 ? 0 : Math.PI, spread: 1.0,
      speed: [0.35 * S, 1.20 * S], drag: 1.3,
      gravity: -(0.6 + 1.2 * drift) * S,
      life: [0.42, 0.82],
      size: [0.125 * S, 0.27 * S],
      sizeOver: keys([0, 0.5], [0.3, 1], [1, 0.45]),
      alphaOver: keys([0, 0], [0.16, 1], [0.68, 0.75], [1, 0]),
      color: ['secondary', 'primary', 'accent'], glow: 0.5,
      pull: { to: [0, floatY + 0.10 * S], over: (u) => u * u },
    });
  }

  // Bright motes that scatter as the merged spirit bursts open.
  const burstAt = Math.max(0, merge - 0.02) * D;
  fx.sprites({
    name: 'motes', sprite: 'mote', count: Math.max(3, Math.round(24 * fx.intensity)), at: burstAt, emit: 0.18,
    from: { shape: 'disc', r: 0.22 * S, at: [0, floatY + 0.12 * S] },
    speed: [0.5 * S, 1.5 * S], drag: 2.0,
    gravity: -(0.9 + 1.2 * drift) * S,
    life: [0.28, 0.50],
    size: [0.06 * S, 0.135 * S],
    sizeOver: fall(0.35),
    alphaOver: keys([0, 0], [0.12, 1], [0.58, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.8,
  });

  fx.light({
    name: 'bloom', color: 'core', pos: [0, floatY + 0.10],
    at: Math.max(0, merge - 0.05) * D, dur: Math.min(0.55, (0.96 - (merge - 0.05)) * D),
    radius: S * bloom * 1.9,
    intensity: keys([0, 0], [0.22, 1], [1, 0]),
  });
  fx.feel({ at: merge * D, shake: 0.1, zoom: 0.012 });
  fx.sound('whoosh', { at: Math.max(0, merge - 0.20) * D, volume: 0.16, pitch: 0.8 });
  fx.sound('chime', { at: merge * D, volume: 0.18, pitch: 0.62 });
}

export default defineEffect({
  id: 'nature.mirrored-mist-foxes',
  title: 'Mirrored mist foxes merging',
  category: 'nature',
  use: 'Play at the spot where two ghostly mist foxes drift together and fuse into a single spirit, for a summon, spell or merge pad.',
  find: {
    en: ['mirrored mist foxes merging', 'two mist foxes merge', 'fox spirits fuse', 'mirrored fox pair', 'vapour fox merge', 'twin spirit foxes unite'],
    zh: ['镜像雾狐融合', '双狐合体', '雾中狐狸合并', '两只灵狐融合', '镜像狐狸'],
  },
  events: ['spell.cast', 'spawn'],
  timing: 'once',
  duration: 2.4,
  extent: 2.2,
  extentMax: 3.35,
  kind: 'vapour',
  objects: [],
  params: {
    size: { default: 0.95, min: 0.65, max: 1.25, about: 'Half-size of each mist fox in scene units.' },
    spread: { default: 1.25, min: 0.95, max: 1.65, about: 'How far from the centre each fox starts, in fox half-sizes.' },
    tail: { default: 0.55, min: 0.18, max: 0.9, about: 'Curl of each bushy mist tail.' },
    wisps: { default: 34, min: 10, max: 64, about: 'How many mist wisps drift off the pair.' },
    mergeAt: { default: 0.56, min: 0.4, max: 0.72, about: 'Fraction of the play when the two foxes meet and fuse.' },
    bloom: { default: 1, min: 0.6, max: 1.5, about: 'Size of the bright flare and ripple at the merge, in fox half-sizes.' },
    swirl: { default: 0.55, min: 0.2, max: 0.95, about: 'Height and curl of the mist streams sweeping inward.' },
    drift: { default: 0.3, min: 0.08, max: 0.6, about: 'Upward drift speed of the rising mist.' },
  },
  variants: {
    foxfire: {
      about: 'Cold blue ghostfire foxes with long curls and a fast, wide merge.',
      colors: ['#7be8ff', '#2f56d6', '#c9fbff', '#ffffff'],
      speed: 1.15, params: { tail: 0.82, swirl: 0.8, wisps: 40, mergeAt: 0.48 },
    },
    ember: {
      about: 'Warm ember-red foxes with a broad slow bloom and swirling heat.',
      colors: ['#ff9a3c', '#b52b4a', '#ffe27a', '#fff6e0'],
      speed: 0.82, params: { bloom: 1.4, swirl: 0.4, tail: 0.38, mergeAt: 0.64, drift: 0.52 },
    },
    mini: {
      about: 'A tiny quick pair that meets close and blooms small.',
      scale: 0.7, speed: 1.35, params: { size: 0.7, spread: 1, wisps: 10, bloom: 0.7, mergeAt: 0.46 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
