import { defineEffect, ease, type Fx } from '../../core/index.ts';
import { mirrorEcho, mirrorGlass, mirrorRipple } from '../../shapes/mirror-echo.ts';

type Param =
  | 'mirrorHeight'
  | 'echoes'
  | 'echoReach'
  | 'echoSize'
  | 'stagger'
  | 'linger'
  | 'ripples'
  | 'sheen'
  | 'motes';

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);

/** Shared builder for the full and the calm version. */
function play(fx: Fx<Param>, calm: boolean): void {
  const { mirrorHeight, echoes, echoReach, echoSize, stagger, linger, ripples, sheen, motes } = fx.p;
  const H = mirrorHeight;
  const W = H * 0.68;
  const D = fx.duration;
  const salt = fx.rand.next();
  const echoCount = Math.max(1, Math.round(echoes));
  const rippleCount = Math.max(1, Math.round(ripples));

  // 1. The mirror itself: an upright oval glass with a bevelled frame and a slow sheen sweep.
  fx.shape(mirrorGlass, {
    name: 'mirror',
    dur: D,
    size: [W, H],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: u => ease.smooth(clamp01(u / 0.1)) * ease.smooth(clamp01((1 - u) / 0.24)),
    glow: 0.16,
    p: {
      sheen,
      sweep: u => calm
        ? -0.25 + 0.3 * (salt - 0.5)
        : -1.45 + 2.9 * ease.smooth(u) + 0.25 * (salt - 0.5),
    },
  });

  // 2. The reflection standing in the glass: a banded ghost that braids slowly and then thins away.
  fx.shape(mirrorEcho, {
    name: 'reflection',
    at: 0.02,
    dur: D * 0.96,
    pos: [0, H * 0.051],
    size: [
      u => H * 0.44 * 0.64 * (1 + 0.04 * Math.sin(salt * 6.283 + u * 7.5)),
      u => H * 0.44 * (1 + 0.04 * Math.sin(salt * 6.283 + u * 7.5)),
    ],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    alpha: u => Math.min(1, u * 8) * ease.smooth(clamp01((1 - u) / 0.42)),
    glow: 0.4,
    p: {
      rings: 2.2 + 0.3 * rippleCount,
      phase: u => salt * 4 + (calm ? 0.35 : 1.5) * u,
    },
  });

  // 3. Ripples pressed across the glass, rolling outward one after another.
  for (let i = 0; i < rippleCount; i++) {
    const start = 0.14 + i * (calm ? 0.42 : 0.34) + (salt - 0.5) * 0.06;
    fx.shape(mirrorRipple, {
      name: 'ripples',
      at: start,
      dur: D * 0.52,
      size: [W, H],
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      alpha: u => Math.min(1, u * 12) * ease.smooth(clamp01((1 - u) / 0.22)),
      glow: 0.3,
      p: {
        radius: u => 0.08 + 0.6 * ease.outCubic(clamp01(u)),
        width: u => 0.12 * (1 - 0.6 * u),
      },
    });
  }

  // 4. Echoes: mirrored pairs of the reflection peel out of the glass, spaced wider and fading slowly.
  for (let i = echoCount; i >= 1; i--) {
    const depth = i / echoCount;
    const at = i * stagger;
    const dur = Math.max(0.6, D - at);
    for (const side of [-1, 1]) {
      fx.shape(mirrorEcho, {
        name: 'echoes',
        at,
        dur,
        pos: u => {
          const travel = calm ? 0.3 + 0.7 * depth : ease.outCubic(Math.min(1, u / 0.5));
          const x = side * (0.1 + i * echoReach * travel);
          const y = 0.05 + (calm ? 0.03 : 0.16) * depth * u;
          return [x, y];
        },
        rot: u => side * (0.03 + 0.022 * i) * (calm ? 0.4 : 0.5 + 0.5 * ease.outCubic(Math.min(1, u / 0.6)))
          + (salt - 0.5) * 0.04,
        size: [
          u => echoSize * (1.06 - 0.2 * depth) * 0.68 * (0.86 + 0.2 * ease.outCubic(Math.min(1, u * 1.5))),
          u => echoSize * (1.06 - 0.2 * depth) * (0.86 + 0.2 * ease.outCubic(Math.min(1, u * 1.5))),
        ],
        color: 'accent',
        color2: 'primary',
        color3: 'secondary',
        alpha: u => Math.min(1, u * 6) * Math.pow(1 - u, 2.5 - 1.8 * linger),
        glow: 0.32,
        p: {
          rings: 2 + (i % 2) + 0.4 * depth,
          phase: u => salt * 3 + 0.25 * i + (calm ? 0.2 : 0.85) * u * (1 + 0.25 * i),
        },
      });
    }
  }

  // 5. Slow glints lifting off the rim of the mirror and hanging in the air as it fades.
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    at: 0.12,
    count: Math.max(1, Math.round(motes * fx.intensity)),
    emit: 1.7,
    life: [1.1, 2],
    from: { shape: 'ring', r: H * 0.62, at: [0, 0.03] },
    speed: calm ? [0.06, 0.2] : [0.18, 0.62],
    gravity: -0.34,
    drag: 2.6,
    wobble: { amp: 0.04, freq: 1.7 },
    size: [0.05, 0.095],
    aspect: [1.5, 2.3],
    rot: [0, Math.PI],
    spin: [-0.7, 0.7],
    sizeOver: u => 0.7 + 0.45 * Math.sin(u * Math.PI),
    alphaOver: u => Math.min(1, u * 6) * Math.pow(1 - u, 1.5),
    color: ['core', 'accent', 'primary'],
    glow: 0.85,
  });

  fx.sound('chime', { pitch: 0.7, volume: 0.4 });
  fx.sound('shimmer', { at: Math.min(D * 0.6, stagger * 2 + 0.25), pitch: 0.82, volume: 0.24 });
}

export default defineEffect({
  id: 'ambient.mirror-echo-fade',
  title: 'Mirror echo fading slowly',
  category: 'ambient',
  kind: 'echo',
  objects: ['mirror'],
  elemental: true,
  use: 'Play beside a mirror when a reflection lingers and fades away, echoing outward in slow mirrored pairs.',
  find: {
    en: ['mirror echo fading slowly', 'slow mirror echo', 'fading mirror reflection', 'ghost reflection in a mirror', 'vanishing mirror duplicates'],
    zh: ['镜中回声缓慢消散', '缓慢褪去的镜像', '镜面残影'],
  },
  events: ['checkpoint', 'spell.cast'],
  timing: 'once',
  duration: 5,
  extent: 2,
  extentMax: 3.8,
  params: {
    mirrorHeight: { min: 0.9, default: 1.2, max: 1.5, about: 'Half-height of the upright mirror in effect units.' },
    echoes: { min: 1, default: 3, max: 5, about: 'Number of mirrored echo pairs leaving the glass.' },
    echoReach: { min: 0.26, default: 0.46, max: 0.62, about: 'Spacing between each echo pair in effect units.' },
    echoSize: { min: 0.5, default: 0.72, max: 0.95, about: 'Size of each ghost reflection.' },
    stagger: { min: 0.14, default: 0.34, max: 0.56, about: 'Seconds between one echo pair and the next.' },
    linger: { min: 0.3, default: 0.72, max: 1, about: 'How slowly each echo fades from 0.3 (quick) to 1 (very slow).' },
    ripples: { min: 2, default: 3, max: 5, about: 'Number of ripples rolling across the glass.' },
    sheen: { min: 0.15, default: 0.55, max: 1, about: 'Strength of the sheen band sweeping over the glass.' },
    motes: { min: 6, default: 20, max: 36, about: 'Number of glints lifting off the mirror rim.' },
  },
  variants: {
    slowBloom: {
      about: 'Two broad echoes drift out over a long warm golden sheen.',
      colors: ['#ffd27a', '#9a5a2a', '#fff3d1'],
      speed: 0.72,
      params: { echoReach: 0.34, echoSize: 0.8, echoes: 2, stagger: 0.5, linger: 0.95, sheen: 0.85, motes: 14, ripples: 2 },
    },
    quickShiver: {
      about: 'A quick, tight cluster of cool silver echoes chases out beside the glass.',
      colors: ['#b9c7dc', '#3c4a63', '#eaf6ff'],
      speed: 1.5,
      params: { echoes: 5, echoReach: 0.32, echoSize: 0.62, stagger: 0.2, linger: 0.3, sheen: 0.35, motes: 30, ripples: 5 },
    },
    shatteredFade: {
      about: 'Five wide-spaced amber echoes scatter far from a dimmer, smaller mirror.',
      colors: ['#ff9a5c', '#5a2233', '#ffe9b0'],
      scale: 1.05,
      params: { echoes: 5, echoReach: 0.58, echoSize: 0.9, mirrorHeight: 1.05, linger: 0.6, sheen: 0.25, ripples: 4, motes: 28 },
    },
  },
  build(fx) { play(fx, false); },
  reduced(fx) { play(fx, true); },
});
