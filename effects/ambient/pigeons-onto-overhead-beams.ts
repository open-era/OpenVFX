import { clamp01, defineEffect, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { beamShadow, pigeonFlock, timberBeams } from '../../shapes/pigeons-overhead-beams.ts';

type Settings = 'count' | 'span' | 'drop' | 'size' | 'flutter' | 'flapRate' | 'feathers' | 'shadow';

const DUR = 3.6;
const OFF_AT = DUR - 0.72; // the flock lifts off and dissolves
const BEAM_OFF = DUR - 0.66; // the beams dissolve away
const NEAR_Y = 1.5;
const FAR_Y = 2.08;
const NEAR_Z = 0.46;
const FAR_Z = -0.58;
const FAR_SPAN = 0.82;
const BEAM_R = 0.22 * (2 / 3); // three column segments per beam: radius per unit span
const BODY = 0.2; // pigeon body size per unit size parameter
const XF = [0.7, 0.62, 0.34, 0.86] as const;
const SREL = [0, 0.18, 0.46, 0.66] as const;
const DROPF = [1.0, 0.86, 0.94, 0.8] as const;
const TWIST = [0.85, -0.72, 0.58, -0.8] as const;
const RISE = 0.18;

const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

function landFlutter(calm: boolean) {
  return function build(fx: Fx<Settings>): void {
    const { count, span, drop, size, flutter, flapRate, feathers, shadow } = fx.p;
    const flat = fx.look.solid > 0;
    const sizeK = size;
    const bs = BODY * sizeK;
    const flut = flutter * (calm ? 1.12 : 1);
    const flap = flapRate * (calm ? 0.7 : 1);
    const n = Math.round(count);
    const farSpan = span * FAR_SPAN;
    const beamTopNear = NEAR_Y + BEAM_R * span;
    const beamTopFar = FAR_Y + BEAM_R * farSpan;

    const beamFade = (t: number): number => (flat ? 1 : 1 - smooth((t - BEAM_OFF) / (DUR - 0.02 - BEAM_OFF)));
    const beamErode = (t: number): number =>
      flat ? clamp01((t - BEAM_OFF) / (DUR - 0.08 - BEAM_OFF)) : clamp01((t - (BEAM_OFF + 0.06)) / (DUR - 0.06 - BEAM_OFF - 0.06));
    const fadeAt = (at: number, t: number): number =>
      smooth((t - at) / 0.1) * (1 - smooth((t - OFF_AT) / (DUR - 0.02 - OFF_AT)));

    // ---- floor contact: soft beam shadows pooled under the timbers ----
    fx.shape(beamShadow, {
      name: 'shadows',
      space: 'ground',
      pos: [0, 0],
      size: [1.6, 0.8],
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: 0,
      alpha: (u) => {
        const t = u * DUR;
        const rise = smooth(t / 0.35);
        const out = 1 - smooth((t - (DUR - 0.58)) / (DUR - 0.06 - (DUR - 0.58)));
        return shadow * (0.45 + 0.55 * rise) * out;
      },
      p: {
        span: (span / 1.6) * 0.88,
        farSpan: (farSpan / 1.6) * 0.8,
        nearV: -NEAR_Z / 0.8,
        farV: -FAR_Z / 0.8,
        depth: 0.24,
      },
    });

    // ---- overhead beams: two horizontal timbers across the top, one near, one farther back ----
    for (const far of [true, false]) {
      const sp = far ? farSpan : span;
      const beamY = far ? FAR_Y : NEAR_Y;
      const beamZ = far ? FAR_Z : NEAR_Z;
      const len = (2 * sp) / 3;
      const beamMat = far
        ? { color: 'accent' as const, color2: 'secondary' as const, color3: 'core' as const, rim: 0.58, emissive: 0.12, variation: 0 }
        : { color: 'primary' as const, color2: 'secondary' as const, color3: 'accent' as const, rim: 0.62, emissive: 0.12, variation: 0 };
      for (let seg = 0; seg < 3; seg += 1) {
        fx.mesh({
          name: 'beams',
          geometry: 'column',
          count: 1,
          pos: [-sp + seg * len, -beamZ, beamY],
          radius: 0,
          rot: 0,
          tilt: Math.PI / 2,
          size: len,
          spin: 0,
          speed: 0,
          lift: 0,
          gravity: 0,
          drag: 0,
          alpha: (u) => beamFade(u * DUR),
          erode: (u) => beamErode(u * DUR),
          ...beamMat,
          fallback:
            !far && seg === 1
              ? {
                  shape: timberBeams,
                  spec: {
                    pos: [0, 1.8],
                    size: [1.6, 0.8],
                    color: 'primary',
                    color2: 'secondary',
                    color3: 'accent',
                    glow: 0,
                    alpha: (u) => beamFade(u * DUR),
                    p: {
                      span: span / 1.6,
                      farSpan: farSpan / 1.6,
                      nearV: (NEAR_Y - 1.8) / 0.8,
                      farV: (FAR_Y - 1.8) / 0.8,
                      nearR: (BEAM_R * span) / 0.8,
                      farR: (BEAM_R * farSpan) / 0.8,
                      grain: fx.rand.range(0, 7),
                    },
                  },
                }
              : 'none',
        });
      }
    }

    // ---- pigeons: clear waves of birds spiral down in pairs and settle on the beams ----
    const waves = Math.ceil(n / 2);
    for (let w = 0; w < waves; w += 1) {
      const isNear = w % 2 === 0;
      const bSpan = isNear ? span : farSpan;
      const bY = isNear ? NEAR_Y : FAR_Y;
      const beamZ = isNear ? NEAR_Z : FAR_Z;
      const away = -beamZ;
      const beamTop = isNear ? beamTopNear : beamTopFar;
      const landY = beamTop + 0.68 * bs;
      const nw = Math.min(2, n - w * 2);
      const single = nw === 1;
      const sep = single ? 0 : bSpan * XF[w]!;
      const posX = single ? bSpan * XF[w]! : 0;
      const at = flut * SREL[w]!;
      const durL = DUR - at;
      const dropS = drop * DROPF[w]!;
      const twist = TWIST[w]! * (calm ? 0.45 : 1);
      const kd = 5 / flut;
      const landAge = flut;
      const tLand = (1 - Math.exp(-kd * landAge)) / kd;
      const aLand = (landAge - tLand) / kd;
      const tEnd = (1 - Math.exp(-kd * durL)) / kd;
      const aEnd = (durL - tEnd) / kd;
      const gUp = RISE / Math.max(aEnd - aLand, 0.04);
      const lift = (-dropS - gUp * aLand) / Math.max(tLand, 1e-4);
      const startY = landY + dropS;

      const tAt = (u: number): number => at + u * durL;
      const eAt = (u: number): number => Math.exp(-kd * u * durL);
      const offAt = (u: number): number => smooth((tAt(u) - OFF_AT) / (DUR - OFF_AT));
      const erodeAt = (u: number): number =>
        flat ? clamp01((tAt(u) - (OFF_AT + 0.02)) / (DUR - 0.08 - OFF_AT - 0.02)) : clamp01((tAt(u) - (OFF_AT + 0.06)) / 0.5);
      const sizeAt = (u: number): number => (flat ? 1 : 1 - 0.85 * smooth((offAt(u) - 0.45) / 0.55));
      const fade = (u: number): number => fadeAt(at, tAt(u));
      const meshAlpha = flat ? 1 : fade;
      const beatAt = (u: number): number => Math.sin(TAU * flap * Math.max(0, tAt(u) - at) + 2.6 * w);
      const spreadAt = (u: number): number => {
        const t = tAt(u);
        const beat = Math.sin(TAU * flap * Math.max(0, t - at) + 2.6 * w);
        const fly = smooth((t - (at + flut - 0.12)) / 0.38);
        const open1 = 1 - fly * (0.84 - 0.1 * beat);
        const openEnd = Math.max(open1, 0.78 * (0.6 + 0.4 * beat) * smooth(offAt(u) / 0.35));
        return openEnd;
      };
      const wingSize = 0.34 * sizeK;

      fx.mesh({
        name: 'pigeons',
        geometry: 'chunks',
        count: nw,
        pos: [posX, away, startY],
        radius: (u) => sep * (1 + 0.5 * eAt(u)),
        rot: (u) => twist * eAt(u),
        size: (u) => bs * sizeAt(u),
        tilt: (u) => 0.35 + 0.85 * eAt(u),
        drag: kd,
        lift,
        gravity: -gUp,
        spin: 0,
        speed: 0,
        variation: 0,
        at,
        color: 'secondary',
        color2: 'primary',
        color3: 'accent',
        rim: 0.58,
        emissive: 0.16,
        alpha: meshAlpha,
        erode: erodeAt,
        fallback:
          w === 0
            ? {
                shape: pigeonFlock,
                spec: {
                  pos: [0, 2.7],
                  size: [1.6, 1.45],
                  color: 'primary',
                  color2: 'secondary',
                  color3: 'accent',
                  glow: 0,
                  alpha: 1,
                  p: {
                    count: n,
                    flutter: flut,
                    flapRate: flap,
                    sizeK,
                    span,
                    farSpan,
                    drop,
                    nearY: NEAR_Y,
                    farY: FAR_Y,
                    mid: 2.7,
                    dur: DUR,
                  },
                },
              }
            : 'none',
      });

      fx.mesh({
        name: 'pigeons',
        geometry: 'shards',
        count: nw,
        pos: [posX, away, startY + 0.07 * sizeK],
        radius: (u) => sep * (1 + 0.5 * eAt(u)),
        rot: (u) => twist * eAt(u),
        size: (u) => wingSize * (1 - 0.62 * (1 - spreadAt(u))) * sizeAt(u),
        tilt: (u) => 2.15 - 0.58 * spreadAt(u) - 0.55 * spreadAt(u) * beatAt(u),
        drag: kd,
        lift,
        gravity: -gUp,
        spin: 0,
        speed: 0,
        variation: 0,
        at,
        color: 'secondary',
        color2: 'accent',
        color3: 'core',
        rim: 0.5,
        emissive: 0.1,
        alpha: meshAlpha,
        erode: erodeAt,
        fallback: 'none',
      });
    }

    // ---- loose feathers drifting down from the beams while the flock lands ----
    const featherCount = Math.max(4, Math.round(feathers * Math.sqrt(fx.intensity)));
    const featherEmit = Math.min(flut * 1.45, 1.8);
    fx.sprites({
      name: 'feathers',
      sprite: 'petal',
      count: featherCount,
      at: 0.12,
      emit: featherEmit,
      life: [0.95, 1.55],
      size: [0.055 * sizeK, 0.1 * sizeK],
      aspect: [1.5, 2.1],
      spin: [-2.0, 2.0],
      color: ['core', 'accent', 'primary'],
      alphaOver: (u) => clamp01(u / 0.1) * clamp01((1 - u) / 0.3) * (0.8 + 0.2 * u),
      sizeOver: (u) => 1 - 0.2 * u,
      glow: 0.35,
      from: { shape: 'box', w: span * 1.7, h: 0.42, at: [0, 1.95] },
      flight: {
        from3d: { shape: 'sphere', at: [0, 1.9, 0.0], r: 0.5 * Math.max(0.8, span / 1.15) },
        tilt: 0.35,
        dragZ: 0.9,
        flowZ: 0.1,
      },
      speed: [0.08, 0.4],
      dir: -Math.PI / 2,
      spread: 1.9,
      gravity: 0.45,
      drag: 0.6,
    });

    fx.sound('whoosh', { at: 0.02, volume: 0.3, pitch: 1.35 });
    fx.sound('whoosh', { at: flut * 0.5, volume: 0.26, pitch: 1.5 });
    fx.sound('tick', { at: flut * 1.02, volume: 0.18, pitch: 1.25 });
    fx.sound('tick', { at: flut * 1.46, volume: 0.18, pitch: 1.4 });
    fx.sound('sweep', { at: OFF_AT, volume: 0.22, pitch: 1.1 });
    fx.signal('perched', flut * 1.55);
  };
}

export default defineEffect({
  id: 'ambient.pigeons-onto-overhead-beams',
  title: 'Pigeons flutter onto overhead beams',
  category: 'ambient',
  use: 'Place overhead in a barn, station or rooftop scene when a flock of pigeons flutters down and settles onto the timber beams.',
  find: {
    en: [
      'pigeons flutter onto overhead beams',
      'pigeons landing on rafters',
      'flock settling on ceiling beams',
      'birds coming to roost on timbers',
      'pigeons perching on roof beams',
    ],
    zh: ['鸽子扑棱棱落到横梁上', '鸽群落在头顶木梁', '鸽子飞到屋梁上', '房梁停满鸽子', '鸟群落梁'],
  },
  events: ['land'],
  timing: 'once',
  duration: DUR,
  extent: 2.45,
  center: [0, 1.4],
  extentMax: 2.85,
  kind: 'flock',
  objects: ['beams'],
  params: {
    count: { default: 6, min: 4, max: 8, about: 'Number of pigeons fluttering down onto the beams.' },
    span: { default: 1.15, min: 0.88, max: 1.45, about: 'Half-length of the overhead beams and how far the flock spreads.' },
    drop: { default: 1, min: 0.6, max: 1.45, about: 'Height the pigeons begin their descent above the beams.' },
    size: { default: 1, min: 0.78, max: 1.25, about: 'Size of each pigeon, from body to wingspan.' },
    flutter: { default: 0.95, min: 0.65, max: 1.4, about: 'Seconds each pigeon spends fluttering down before touching a beam.' },
    flapRate: { default: 2.6, min: 1.5, max: 4, about: 'Wing beats per second while a pigeon is in the air.' },
    feathers: { default: 16, min: 6, max: 30, about: 'Loose feathers shaken free as the flock lands.' },
    shadow: { default: 0.55, min: 0.2, max: 0.9, about: 'Depth of the soft shadow cast on the floor under the beams.' },
  },
  variants: {
    scatter: {
      about: 'A big, hurried flock of pigeons tumbles down across the beams and leaves a flurry of feathers.',
      params: { count: 8, span: 1.4, drop: 1.25, flutter: 0.78, flapRate: 3.4, feathers: 28 },
      speed: 1.05,
    },
    calm: {
      about: 'Two pairs of plump pigeons settle gently in slow, measured wingbeats.',
      params: { count: 4, span: 1, drop: 0.75, size: 1.18, flutter: 1.35, flapRate: 1.7, feathers: 8, shadow: 0.4 },
      speed: 0.85,
    },
    dusk: {
      about: 'A dusky roost: pale slate wings over warm timber with a deep shadow pooling below.',
      colors: ['#6f7fa8', '#d99a5b', '#ffe1a8', '#ffffff'],
      params: { shadow: 0.82, feathers: 22, drop: 1.15 },
    },
  },
  build: landFlutter(false),
  reduced: landFlutter(true),
});
