import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';

type Params = 'radius' | 'count' | 'pinHeight' | 'pulses' | 'turns' | 'motes' | 'glow' | 'pulseSize';

/** One chase cycle: a whole number of drawings at 15 fps (toon) and 12 fps (pixel). */
const PERIOD = 2;
const RELEASE = 0.5;

/** Local profile of one solid pin (radius, height), bottom to top. Size scales its tip to pinHeight units. */
const PIN_PROFILE: readonly (readonly [number, number])[] = [
  [0.24, 0], [0.24, 0.07], [0.08, 0.12], [0.07, 0.6], [0.15, 0.68], [0.15, 0.82], [0, 0.96],
];
const PIN_TOP = 0.96;
const PIN_KNOB = 0.75;
/** The torus geometry 'ring3' has its centre line at this radius in its own units. */
const RING3_MID = 0.92;

/** A small octahedron: the light pulse that rides the link hoop between pins. */
const PULSE_GEM = {
  kind: 'custom' as const,
  positions: [1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1],
  indices: [0, 2, 4, 2, 1, 4, 1, 3, 4, 3, 0, 4, 0, 5, 2, 2, 5, 1, 1, 5, 3, 3, 5, 0],
};

const sparkAlpha = keys([0, 0], [0.1, 1], [0.64, 0.88], [0.9, 0], [1, 0]);
/** Flat themes shrink the sparks away instead of fading them, so no ghost or checker shows. */
const sparkShrink = keys([0, 0], [0.08, 1], [0.72, 0.86], [0.97, 0], [1, 0]);

/** Shared by the normal and reduced-motion builds so parts, colours and sounds never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, count, pinHeight, pulses, turns, motes, glow: pool, pulseSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(1, Math.round(count));
  const beads = Math.max(1, Math.round(pulses));
  const laps = Math.max(1, Math.round(turns));
  const sparks = Math.max(1, Math.round(motes * (calm ? 0.5 : 1)));
  const R = radius * k;
  const H = pinHeight * k;
  const start = fx.rand.angle();
  const knobZ = H * PIN_KNOB / PIN_TOP;
  const poolSize = R * (0.86 + 0.28 * pool);
  const breathe = (u: number): number => Math.cos(TAU * laps * u);
  const flat = fx.look.solid > 0;
  // Flat themes have no see-through paint: standing parts close by shrinking, not by fading.
  const close = flat ? { close: { size: (u: number) => Math.max(0, 1 - ease.in(u)) } } : {};

  // 1. The pool of light on the floor under the ring, drawn first so the pins and links stand over it.
  if (flat) {
    // Flat themes have no see-through paint: a solid disc keeps the pool crisp instead of a checkerboard.
    fx.shape(disc, {
      name: 'glow',
      space: 'ground',
      size: poolSize * 0.62,
      color: 'accent',
      color2: 'primary',
      alpha: 1,
      glow: 0.08,
      p: { radius: 0.9, hole: -0.1, bloom: 0.14 },
    });
  } else {
    fx.shape(glow, {
      name: 'glow',
      space: 'ground',
      size: poolSize,
      color: 'accent',
      color2: 'primary',
      alpha: (u: number) => Math.min(1, 0.34 + 0.44 * pool) * (0.84 + 0.16 * breathe(u)),
      glow: 0.5,
      p: { radius: 1, power: 2 },
    });
  }

  // 2. Solid pins standing on the floor around the circle.
  fx.mesh({
    name: 'pins',
    geometry: { kind: 'lathe', profile: PIN_PROFILE, segments: 8 },
    count: n,
    radius: R,
    rot: start,
    size: H / PIN_TOP,
    variation: 0,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.72,
    emissive: 0.14,
    alpha: 1,
    fallback: 'none',
    ...close,
  });

  // 3. The link hoop: one glowing ring threaded through every pin head.
  fx.mesh({
    name: 'links',
    geometry: 'ring3',
    count: 1,
    size: R / RING3_MID,
    pos: [0, 0, knobZ],
    rot: start,
    variation: 0,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    rim: 1,
    emissive: 1,
    alpha: flat ? 1 : (u: number) => (calm ? 0.86 : 0.7) + (calm ? 0.12 : 0.28) * breathe(u),
    fallback: {
      shape: ring,
      spec: {
        pos: [0, 0.866 * knobZ] as const,
        size: [R / 0.7, (0.5 * R) / 0.7] as const,
        color: 'primary',
        color2: 'core',
        glow: 0.9,
        alpha: 0.92,
        p: { radius: 0.7, width: 0.17, bloom: 1 },
      },
    },
    ...close,
  });

  // 4. Light pulses chasing around the hoop from pin to pin.
  fx.mesh({
    name: 'pulses',
    geometry: PULSE_GEM,
    count: beads,
    radius: R,
    pos: [0, 0, knobZ],
    rot: calm ? start : (u: number) => start + TAU * laps * u,
    size: (u: number) => pulseSize * k * (0.86 + 0.24 * breathe(u)),
    variation: 0,
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    rim: 1,
    emissive: 1,
    alpha: 1,
    fallback: 'none',
    ...close,
  });

  // 5. Sparks of light lifting off the pin heads around the ring.
  fx.mesh({
    name: 'sparks',
    geometry: 'shards',
    count: sparks,
    radius: R,
    pos: [0, 0, knobZ + 0.05 * H],
    size: flat ? (u: number) => 0.085 * k * sparkShrink(u) : 0.085 * k,
    variation: 0.42,
    speed: 0.2,
    lift: calm ? 0.32 : 0.8,
    gravity: 0.46,
    drag: 0.85,
    spin: calm ? 0.7 : 3.2,
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    rim: 0.85,
    emissive: 0.9,
    alpha: flat ? 1 : sparkAlpha,
    fallback: 'none',
    ...close,
  });

  // 6. The point light for hosts that light the scene.
  fx.light({
    name: 'glow',
    pos: [0, 0.2],
    color: 'primary',
    intensity: (u: number) => 0.36 + 0.18 * breathe(u),
    radius: R * 2.1,
  });

  fx.sound('hum', { loop: true, volume: 0.26, pitch: 1.05 });
}

export default defineEffect({
  id: 'light.linked-pin-ring',
  title: 'Ring of light-linked pins',
  category: 'light',
  use: 'Centre this on the floor where a ring of relay pins must show a live link, with light chasing around the circle between them.',
  find: {
    en: ['light linking pins around a circle', 'ring of linked pins', 'linked relay pins circle', 'glowing pins joined in a ring', 'chasing light links around pins', 'pin ring light link'],
    zh: ['环形灯针连线', '一圈光针相互连接', '环形继电器发光连接', '光针环', '圆环光针连线'],
  },
  events: ['ui.target', 'objective', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.3,
  extentMax: 3.1,
  kind: 'lamprow',
  objects: ['pins'],
  params: {
    radius: { default: 1.5, min: 1.1, max: 1.95, about: 'Distance from the centre to the ring of pins in units.' },
    count: { default: 10, min: 6, max: 12, about: 'Number of upright pins around the circle.' },
    pinHeight: { default: 0.85, min: 0.55, max: 1.15, about: 'Height of the pins and of the light hoop threaded through them.' },
    pulses: { default: 3, min: 1, max: 6, about: 'Number of bright light pulses circling along the links.' },
    turns: { default: 2, min: 1, max: 4, about: 'Times the pulses circle the whole ring in each loop period.' },
    motes: { default: 14, min: 4, max: 24, about: 'Sparks of light lifting off the pins each cycle.' },
    glow: { default: 1, min: 0.35, max: 1.8, about: 'Size and brightness of the soft pool of light on the floor.' },
    pulseSize: { default: 0.13, min: 0.07, max: 0.19, about: 'Size of each light pulse riding the link hoop.' },
  },
  variants: {
    quickChase: {
      about: 'Golden pulses whip around the ring four times in each cycle on more pins.',
      colors: ['#ffd35c', '#ff8a2a', '#fff3c4', '#fffdf0'],
      params: { turns: 4, pulses: 4, count: 12, motes: 18, glow: 1.25 },
    },
    wideSlow: {
      about: 'A wide sparse hoop of tall blue pins breathes with two slow pulses.',
      colors: ['#7ad7ff', '#3b6cff', '#d8f6ff', '#ffffff'],
      speed: 0.8,
      params: { radius: 1.9, count: 6, pinHeight: 1.1, turns: 1, pulses: 2, motes: 8, glow: 1.5 },
    },
    sparkStorm: {
      about: 'A dense violet ring throws a storm of rising light shards on a fast pink chase.',
      colors: ['#ff5bd0', '#7a2bff', '#ffe0fb', '#ffffff'],
      params: { count: 12, motes: 24, pulses: 6, turns: 3, pinHeight: 0.65, pulseSize: 0.13, glow: 1.1 },
    },
    quietBeacon: {
      about: 'A low green ring of seven pins holds one slow pulse and a soft pool of light.',
      colors: ['#7dff9a', '#1f8a55', '#d9ffe3', '#ffffff'],
      params: { radius: 1.2, count: 7, pinHeight: 0.58, pulses: 1, turns: 1, motes: 4, glow: 0.7 },
    },
  },
  build: fx => make(fx, false),
  reduced: fx => make(fx, true),
});
