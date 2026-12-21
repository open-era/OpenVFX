import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { sinkingEye, sinkingPool, sinkingRipples } from '../../shapes/glowing-eyes-sink.ts';

type Control =
  | 'reach' | 'rings' | 'spacing' | 'width' | 'sink' | 'eyeSize' | 'eyeGap'
  | 'shine' | 'chop' | 'bubbles' | 'splash' | 'slant';

const DURATION = 2.5;
const SINK_START = 0.06;
const HOVER = 0.42;
const DEEP = -0.95;
const RING_LIFE = 1.25;
const SPAN = 0.76;

/**
 * One builder for the full-motion play and the calm reduced-motion version. In reduced motion (`calm`) the eyes
 * settle under the surface gently instead of plunging, the ripples are a little smaller and smoother and the
 * droplets barely leave the water; the eyes, pool, ripples, bubbles and sounds all stay.
 */
function make(fx: Fx<Control>, calm: boolean): void {
  const { reach, rings, spacing, width, sink, eyeSize, eyeGap, shine, chop, bubbles, splash, slant } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const D = DURATION;
  const glance = fx.rand.range(-0.36, 0.36);
  const phase = fx.rand.range(0, Math.PI * 2);
  const n = Math.max(1, Math.round(rings));
  const sinkT = calm ? sink * 1.3 : sink;
  const eyeR = eyeSize * k;
  const gapX = eyeR * eyeGap;
  const y0 = eyeR * 0.9 + HOVER;
  const yCross = eyeR * 0.42;
  const yEnd = calm ? -eyeR * 0.85 : DEEP;
  const drop = (p: number): number => (calm ? ease.inOut(p) : p * p);
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i += 1) {
    const mid = (lo + hi) / 2;
    if (y0 + (yEnd - y0) * drop(mid) > yCross) lo = mid; else hi = mid;
  }
  const crossT = SINK_START + sinkT * ((lo + hi) / 2);
  const sinkEnd = SINK_START + sinkT;
  const remain = Math.max(0.14, sinkEnd - crossT);
  const eyeY = (u: number): number => {
    const p = clamp01((u * D - SINK_START) / sinkT);
    return y0 + (yEnd - y0) * drop(p);
  };
  const sinkProgress = (t: number): number => clamp01((t - SINK_START) / sinkT);
  const spreadAt = (t: number): number => clamp01((t - crossT) / remain);
  const dimAt = (u: number): number => 1 - 0.82 * ease.smooth(spreadAt(u * D));
  const eyeFade = (u: number): number => 1 - ease.smooth(clamp01((u * D - crossT - remain * 0.12) / (remain * 1.1)));
  const openAt = (t: number): number => {
    const squint = 1 - 0.55 * ease.smooth(spreadAt(t));
    const rest = 0.9 + 0.1 * ease.smooth(clamp01(t / 0.18));
    return Math.max(0.1, rest * squint);
  };
  const gazeAt = (t: number): number => glance * Math.sin(Math.PI * clamp01(t / Math.max(0.35, crossT + 0.42)));

  // 1. Pool of light on the water surface under the eyes, spreading as they go down.
  const poolIn = (t: number): number => ease.out(clamp01(t / 0.14));
  const poolHold = crossT + 0.02;
  const poolEnd = Math.min(D - 0.2, crossT + remain + 0.35);
  const poolOut = (t: number): number => 1 - ease.inOut(clamp01((t - poolHold) / Math.max(0.16, poolEnd - poolHold)));
  fx.shape(sinkingPool, {
    name: 'glow', space: 'ground', dur: D,
    size: (u: number) => reach * k * (0.18 + 0.4 * ease.smooth(sinkProgress(u * D))) * poolIn(u * D) * poolOut(u * D),
    color: 'secondary', color2: 'primary', alpha: 1, glow: 0.35,
    p: { power: 2, dim: (u: number) => 0.85 * shine * (0.25 + 0.75 * dimAt(u)) },
  });

  // 2. Soft aura behind the pair, in soft themes only: a flat theme draws the eyes crisp without a haze.
  if (soft) {
    fx.shape(sinkingPool, {
      name: 'eyes', dur: D, pos: (u: number) => [0, eyeY(u)], size: [eyeR * (2.2 + 0.45 * eyeGap), eyeR * 1.5],
      color: 'secondary', color2: 'primary', alpha: 1, glow: 0.7,
      p: { power: 2, dim: (u: number) => 0.8 * shine * dimAt(u) * eyeFade(u) },
    });
  }

  // 3. The pair of glowing eyes hovering just above the water, then sinking through the surface.
  for (const side of [-1, 1] as const) {
    fx.shape(sinkingEye, {
      name: 'eyes', dur: D, pos: (u: number) => [side * gapX, eyeY(u)], size: eyeR,
      color: 'primary', color2: 'accent', color3: 'core', alpha: eyeFade, glow: soft ? 0.65 : 0,
      p: {
        side, slant, slit: 0.55, glow: shine, dim: dimAt,
        open: (u: number) => openAt(u * D),
        gaze: (u: number) => gazeAt(u * D),
      },
    });
  }

  // 4. Ripple crests spreading on the water plane, released as the eyes break the surface.
  const glints = 3 + Math.round(chop * 7);
  for (let i = 0; i < n; i += 1) {
    const at = crossT + i * spacing;
    if (at <= D - 0.45) {
      const dur = Math.max(0.3, Math.min(RING_LIFE, D - 0.12 - at));
      const size = reach * k * (1 - 0.055 * i) * (calm ? 0.86 : 1);
      fx.shape(sinkingRipples, {
        name: 'ripples', space: 'ground', at, dur, size,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.4 : 0,
        p: {
          width: (width * 0.5 * k) / size, chop: calm ? chop * 0.5 : chop,
          glints, phase: phase + i * 1.7, span: SPAN,
        },
      });
    }
  }

  // 5. Bubbles rising from below the sinking eyes, filling a volume under the surface (from3d).
  const lifeMax = Math.min(1.05, Math.max(0.42, D - 0.16 - crossT));
  const emitT = Math.max(0.05, Math.min(calm ? 0.9 : 0.75, D - 0.16 - crossT - lifeMax));
  fx.field({
    name: 'bubbles', sprite: 'mote', at: crossT + 0.02, emit: emitT,
    count: Math.max(1, Math.round(bubbles * fx.intensity)),
    life: [lifeMax * 0.55, lifeMax],
    from3d: { shape: 'sphere', at: [0, -0.26 * k, 0], r: 0.34 * k },
    dir: Math.PI / 2, spread: calm ? 0.5 : 0.85, tilt: 0.2,
    speed: [0.18 * k, 0.62 * k], gravity: calm ? -1.1 : -1.55, drag: 1.15,
    size: [0.055 * k, 0.1 * k], sizeOver: (u: number) => 0.72 + 0.38 * ease.out(clamp01(u / 0.45)),
    alphaOver: fade(0.12, 0.3), color: ['core', 'accent', 'primary'], glow: 0.65,
    flow: { strength: 0.22 * k, scale: 0.55, scroll: 1.4 },
  });

  // 6. A few droplets flung up where the eyes break the surface.
  fx.sprites({
    name: 'droplets', sprite: 'mote', at: crossT - 0.01, emit: 0.09,
    count: Math.max(1, Math.round(splash * fx.intensity)),
    life: [0.42, 0.8],
    from: { shape: 'box', at: [0, 0.05 * k], w: Math.min(reach * 0.7, gapX * 1.6 + 0.24 * k), h: 0.07 * k },
    flight: { from3d: { shape: 'sphere', at: [0, 0.05 * k, 0], r: 0.26 * k }, tilt: 0.2 },
    dir: Math.PI / 2, spread: calm ? 1.15 : 1.7,
    speed: [1.1 * k * (calm ? 0.5 : 1), 2.9 * k * (calm ? 0.5 : 1)],
    gravity: 7.5, drag: 0.85,
    size: [0.055 * k, 0.095 * k], sizeOver: (u: number) => 1 - 0.35 * u * u,
    alphaOver: fade(0.04, 0.32), color: ['core', 'primary', 'accent'], glow: 0.6,
  });

  // 7. The eyes' light on the scene, dimming as they sink out of sight.
  fx.light({
    name: 'glow', color: 'primary', radius: reach * k * 0.85,
    intensity: (u: number) => (0.5 + 0.6 * shine) * dimAt(u) * eyeFade(u) * (calm ? 0.75 : 1),
  });

  fx.sound('sparkle', { at: 0.02, pitch: 0.68, volume: 0.2 });
  fx.sound('splash', { at: crossT, pitch: 0.94, volume: 0.4 });
  fx.sound('bubble', { at: crossT + 0.2, pitch: 0.82, volume: 0.24 });
  fx.feel({ at: crossT, shake: calm ? 0.03 : 0.12, zoom: calm ? 0 : 0.025 });
}

export default defineEffect({
  id: 'water.glowing-eyes-sink',
  title: 'Glowing eyes sinking with ripples',
  category: 'water',
  use: 'Place on a dark pool or flooded spot when a pair of glowing eyes slips beneath the surface and sends ripples across the water.',
  find: {
    en: ['glowing eyes sinking with ripples', 'eyes sink beneath water', 'glowing eyes in a pond', 'monster eyes submerge', 'luminous eyes ripples on dark water'],
    zh: ['发光的眼睛沉入水中泛起涟漪', '水下发光的双眼', '池塘里发光的眼睛', '怪物眼睛沉入水面', '黑暗水面的发光眼睛与波纹'],
  },
  events: ['water.splash', 'enemy.lost'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  extentMax: 2.8,
  kind: 'rings',
  objects: ['eyes'],
  elemental: true,
  params: {
    reach: { default: 2.15, min: 1.5, max: 2.75, about: 'Half-size of the patch of water the ripples spread across, in units.' },
    rings: { default: 3, min: 2, max: 4, about: 'Number of ripple crests released as the eyes go under.' },
    spacing: { default: 0.19, min: 0.1, max: 0.32, about: 'Seconds between one crest and the next.' },
    width: { default: 0.2, min: 0.12, max: 0.3, about: 'Thickness of each ripple crest in units.' },
    sink: { default: 0.82, min: 0.55, max: 1.4, about: 'Seconds the eyes take to sink beneath the surface.' },
    eyeSize: { default: 0.52, min: 0.4, max: 0.68, about: 'Half-size of each glowing eye in units.' },
    eyeGap: { default: 1.35, min: 1.06, max: 1.7, about: 'Distance between the two eye centres in eye half-sizes.' },
    shine: { default: 0.75, min: 0.25, max: 1, about: 'Strength of the glow the eyes cast over the water.' },
    chop: { default: 0.35, min: 0.05, max: 0.8, about: 'How uneven and broken each ripple crest is.' },
    bubbles: { default: 12, min: 4, max: 24, about: 'Bubbles rising from where the eyes sink under.' },
    splash: { default: 9, min: 3, max: 18, about: 'Droplets thrown up as the eyes break the surface.' },
    slant: { default: 0.16, min: 0, max: 0.38, about: 'Tilt of the outer eye corners from calm to fierce.' },
  },
  variants: {
    murky: {
      about: 'Slow swamp-green eyes sink into a wide pool under thick ripples and a cloud of bubbles.',
      colors: ['#7dff7a', '#1f4a3a', '#d8ff9a', '#f4ffe0'],
      speed: 0.82,
      params: { reach: 2.5, width: 0.27, chop: 0.62, bubbles: 22, splash: 6 },
    },
    abyssal: {
      about: 'Huge cold blue eyes plunge fast and throw four broad rings across a deep pool.',
      colors: ['#3f8bff', '#0d1a54', '#8fdcff', '#f2fbff'],
      speed: 1.12,
      params: { eyeSize: 0.66, eyeGap: 1.55, reach: 2.72, sink: 0.6, rings: 4, spacing: 0.28, shine: 0.9 },
    },
    ember: {
      about: 'Small fierce amber eyes snap under with narrow quick ripples and a high splash.',
      colors: ['#ff9a2e', '#7a2410', '#ffe066', '#fff6d8'],
      speed: 1.25,
      params: { eyeSize: 0.44, slant: 0.34, reach: 1.8, width: 0.14, spacing: 0.12, splash: 14, bubbles: 6, shine: 1 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
