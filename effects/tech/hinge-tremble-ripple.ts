import { clamp01, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Vec2 } from '../../core/index.ts';
import { burst, disc } from '../../shapes/basic.ts';
import { hingeRipple } from '../../shapes/hinge-ripple.ts';

type Params = 'hingeSize' | 'reach' | 'rippleCount' | 'rippleWidth' | 'tremor' | 'shiverRate' | 'glints' | 'wobble';

/** The whole play, in seconds. */
const DURATION = 1.45;
const RING_AT = 0.055;
const RING_GAP = 0.115;
const RING_LIFE = 0.78;
/** Base opening of the two leaves around the vertical hinge pin, in radians. */
const OPEN = 0.5;

// Hinge model in model units (hingeSize 1). Local x is right, local y is depth away from the viewer and local z is
// height, matching SolidSpec. The left leaf mirrors the right one across the pin.
const LEAF: readonly Vec2[] = [
  [0.095, 0.11], [0.68, 0.11], [0.73, 0.165], [0.73, 0.675], [0.68, 0.73], [0.095, 0.73],
];

// A raised strap band across the middle of each leaf.
const STRAP: readonly Vec2[] = [
  [0.105, 0.335], [0.66, 0.335], [0.69, 0.365], [0.69, 0.475], [0.66, 0.505], [0.105, 0.505],
];

// A turned pin with three knuckle collars, standing on the floor at z = 0.
const PIN: readonly Vec2[] = [
  [0.066, 0], [0.096, 0.03], [0.096, 0.15], [0.072, 0.175],
  [0.072, 0.245], [0.096, 0.27], [0.096, 0.45], [0.072, 0.475],
  [0.072, 0.545], [0.096, 0.57], [0.096, 0.70], [0.066, 0.74], [0.066, 0.79],
];

function plate(outline: readonly Vec2[], depth: number, bevel: number, side: 1 | -1): MeshSpec['geometry'] {
  return {
    kind: 'extrude',
    outline: outline.map(([x, z]): Vec2 => [x * side, z]),
    depth,
    bevel,
  };
}

const LEAF_RIGHT = plate(LEAF, 0.05, 0.014, 1);
const LEAF_LEFT = plate(LEAF, 0.05, 0.014, -1);
const STRAP_RIGHT = plate(STRAP, 0.078, 0.012, 1);
const STRAP_LEFT = plate(STRAP, 0.078, 0.012, -1);
const PIN_GEOMETRY: MeshSpec['geometry'] = { kind: 'lathe', profile: PIN, segments: 12 };

function hinge(fx: Fx<Params>, calm: boolean): void {
  const { hingeSize, reach, rippleCount, rippleWidth, tremor, shiverRate, glints, wobble } = fx.p;
  const soft = fx.look.solid === 0;
  const S = hingeSize;
  const rate = shiverRate * (calm ? 0.55 : 1) * (1 + 0.06 * fx.rand.range(-1, 1));
  const swingK = tremor * (calm ? 0.42 : 1);
  const open = OPEN * (1 + 0.07 * fx.rand.range(-1, 1));
  const seedPhase = fx.rand.next() * TAU;
  // The hinge prop draws shut over the last fifth of the play so the stepped themes end cleanly.
  const shrink = (u: number): number => (1 - clamp01((u - 0.72) / 0.24)) ** 1.7;
  // Decaying shiver of the leaves around the pin.
  const swing = (u: number): number => {
    const t = u * DURATION;
    return swingK * Math.exp(-1.7 * t) * Math.sin(t * rate);
  };

  // A small contact pool under the hinge foot.
  fx.shape(disc, {
    name: 'contact', dur: DURATION, space: 'ground', pos: [0, 0], size: [S * 0.72, S * 0.3],
    color: 'secondary', color2: 'primary',
    alpha: keys([0, 0], [0.04, 1], [0.34, 0.9], [0.62, 0]),
    glow: soft ? 0.35 : 0.1,
    p: { hole: -0.15, bloom: 0.4 },
  });

  // Small trembling ripples spreading across the floor around the hinge foot.
  const n = Math.max(2, Math.round(rippleCount));
  const ringRate = rate * 0.85;
  for (let i = 0; i < n; i++) {
    const at = RING_AT + i * RING_GAP;
    const span = reach * (1 - 0.11 * i);
    const phase = seedPhase + i * 1.7 + fx.rand.next() * TAU;
    const localRate = ringRate * (i % 2 === 0 ? 1.05 : 0.93);
    const warm = i % 2 === 1;
    fx.shape(hingeRipple, {
      name: 'ripples', at, dur: RING_LIFE, space: 'ground', pos: [0, 0], size: span, rot: phase * 0.12,
      color: warm ? 'accent' : 'primary', color2: warm ? 'primary' : 'core',
      alpha: keys([0, 0], [0.08, 1], [0.66, 0.94], [0.95, 0], [1, 0]),
      glow: soft ? 0.5 : 0.15,
      p: {
        radius: ramp(0.16, 0.86, ease.outCubic),
        width: (u) => rippleWidth * (1 - 0.13 * i) * (0.95 - 0.58 * u)
          * (0.82 + 0.18 * Math.cos(u * RING_LIFE * localRate + phase)),
        wobble: (u) => wobble * (0.35 + 0.65 * u) * (0.65 + 0.35 * Math.cos(u * RING_LIFE * localRate + phase)),
        shake: (u) => u * RING_LIFE * localRate * 0.7 + phase,
        lobes: 5 + (i % 3),
        bloom: 0.8,
      },
    });
  }

  // The hinge: a turned knuckle pin, two flat plates and their raised straps, all shivering around the pin.
  fx.mesh({
    name: 'hinge', geometry: PIN_GEOMETRY, dur: DURATION, size: (u) => S * shrink(u),
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.75, emissive: 0.14, fallback: 'none',
  });
  fx.mesh({
    name: 'hinge', geometry: LEAF_RIGHT, dur: DURATION, size: (u) => S * shrink(u),
    rot: (u) => -open - swing(u), tilt: (u) => swing(u) * 0.5,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.06, fallback: 'none',
  });
  fx.mesh({
    name: 'hinge', geometry: LEAF_LEFT, dur: DURATION, size: (u) => S * shrink(u),
    rot: (u) => open + swing(u), tilt: (u) => swing(u) * 0.5,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.06, fallback: 'none',
  });
  fx.mesh({
    name: 'hinge', geometry: STRAP_RIGHT, dur: DURATION, size: (u) => S * shrink(u),
    rot: (u) => -open - swing(u), tilt: (u) => swing(u) * 0.5,
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.65, emissive: 0.1, fallback: 'none',
  });
  fx.mesh({
    name: 'hinge', geometry: STRAP_LEFT, dur: DURATION, size: (u) => S * shrink(u),
    rot: (u) => open + swing(u), tilt: (u) => swing(u) * 0.5,
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.65, emissive: 0.1, fallback: 'none',
  });

  // A small knock star where the pin was tapped, and tiny metal flecks shaken off around it.
  fx.shape(burst, {
    name: 'spark', at: 0, dur: 0.24, facing: 'upright', pos: [0, 0.44 * S, 0],
    size: [0.3 * S, 0.3 * S], rot: seedPhase,
    color: 'core', color2: 'accent', alpha: keys([0, 1], [0.35, 0.8], [1, 0]), glow: soft ? 0.7 : 0.2,
    p: { radius: ramp(0.85, 0.45, ease.out), spikes: 8, sharp: 1.7, inner: 0.22, jitter: 0.55 },
  });
  fx.field({
    name: 'spark', sprite: 'mote',
    count: Math.max(1, Math.round(glints * fx.intensity)),
    life: [0.3, 0.62], emit: 0.14,
    size: [0.021 * S, 0.052 * S], sizeOver: fall(0.45),
    color: ['core', 'accent', 'primary'],
    from3d: { shape: 'sphere', r: 0.17 * S, at: [0, 0.44 * S, 0] },
    speed: [0.35, 1.8], gravity: 3.4, drag: 1.5,
    alphaOver: fall(0.55), glow: 0.9,
  });

  fx.sound('click', { pitch: 1.25, volume: 0.48 });
  fx.sound('tick', { at: 0.03, pitch: 1.7, volume: 0.34 });
}

export default defineEffect({
  id: 'tech.hinge-tremble-ripple',
  title: 'Hinge tremble ripple',
  category: 'tech',
  use: 'Place the origin at a small door or lid hinge when it is nudged and shivers, sending small trembling ripples out along the floor.',
  find: {
    en: ['small hinge tremble ripple', 'door hinge shiver', 'hinge rattle ripple', 'shaking metal hinge', 'loose hinge vibration'],
    zh: ['合页微微颤动波纹', '门铰链抖动', '合页震动波纹', '金属合页颤抖'],
  },
  events: ['hit.light', 'hit.blocked', 'ui.error'],
  timing: 'once',
  duration: DURATION,
  extent: 1.45,
  extentMax: 2.15,
  kind: 'rings',
  objects: ['hinge'],
  params: {
    hingeSize: { default: 1, min: 0.7, max: 1.35, about: 'Size of the hinge prop.' },
    reach: { default: 1.35, min: 0.85, max: 2, about: 'Half-size of the floor area the ripples spread across.' },
    rippleCount: { default: 3, min: 2, max: 5, about: 'Number of trembling ripple rings.' },
    rippleWidth: { default: 0.085, min: 0.04, max: 0.125, about: 'Thickness of each ripple band relative to its ring.' },
    tremor: { default: 0.15, min: 0.04, max: 0.28, about: 'Opening swing of the hinge leaves at the first shiver, in radians.' },
    shiverRate: { default: 20, min: 10, max: 32, about: 'Speed of the shiver, in radians per second.' },
    glints: { default: 14, min: 6, max: 26, about: 'How many flecks shake off the hinge.' },
    wobble: { default: 0.048, min: 0.016, max: 0.1, about: 'How far each ripple ring edge wobbles out of round.' },
  },
  variants: {
    rustyCreak: {
      about: 'A slow, loose hinge shudders hard and sends wide copper rings across the floor.',
      colors: ['#e0702e', '#6b2d12', '#ffb347', '#ffe7b0'],
      params: { tremor: 0.23, shiverRate: 11, reach: 1.75, rippleWidth: 0.095, rippleCount: 4, glints: 8, wobble: 0.085 },
    },
    quickSnap: {
      about: 'A sharp tap makes the hinge whip through a fast shiver and snap out two thin steel rings.',
      colors: ['#8fb7c9', '#33495c', '#d6f4ff', '#ffffff'],
      speed: 1.35,
      params: { tremor: 0.27, shiverRate: 30, reach: 1.2, rippleWidth: 0.042, rippleCount: 2, glints: 20, wobble: 0.03 },
    },
    faintShiver: {
      about: 'A tiny quiet tremble sends two faint rings barely past the hinge.',
      glow: 0.8,
      params: { tremor: 0.055, shiverRate: 13, reach: 0.9, rippleWidth: 0.04, rippleCount: 2, glints: 6, wobble: 0.03 },
    },
    bareRings: {
      about: 'Only the trembling rings and flecks remain over a game-drawn hinge.',
      objects: false,
      colors: ['#69e3ff', '#1c4a7a', '#c9f6ff', '#ffffff'],
      params: { reach: 1.65, rippleCount: 5, rippleWidth: 0.085, glints: 16 },
    },
  },
  build(fx) { hinge(fx, false); },
  reduced(fx) { hinge(fx, true); },
});
