import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';

type Params = 'radius' | 'petals' | 'bloom' | 'turns' | 'counter' | 'blinks' | 'lit' | 'motes' | 'moteSize';

/** One loop: 3 s is a whole number of drawings at 15 fps (toon) and 12 fps (pixel). */
const PERIOD = 3;
const RELEASE = 0.5;

const wrap = (x: number): number => x - Math.floor(x);

// Close curves on stop: soft themes narrow and fade together; flat themes stay solid, then drop to zero before
// the shrinking band can thin into hairlines or a ghost.
const CLOSE_BAND_SOFT = keys([0, 1], [0.12, 1.04], [0.66, 0]);
const CLOSE_ALPHA_SOFT = keys([0, 1], [0.18, 0.92], [0.64, 0]);
const CLOSE_BAND_FLAT = keys([0, 1], [0.12, 1.04], [0.46, 0.55], [0.56, 0]);
const CLOSE_STILL = keys([0, 1], [0.12, 1.04], [0.6, 0]);

/** A ring's blink over the loop: dark, then a fast rise to a broad lit top, back to dark at its edge. */
function blinkPulse(u: number, phase: number, beats: number, duty: number): number {
  const f = wrap(u * beats + phase);
  if (f >= duty) return 0;
  return Math.pow(Math.sin((Math.PI * f) / duty), 0.4);
}

/** Whole turns per loop, so a spinning ring closes on itself at the seam. */
const whole = (v: number): number => Math.round(v);

/** A small centred octahedron: the faceted heart gem that spins in the middle of the bloom. */
const GEM = {
  kind: 'custom' as const,
  positions: [1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1],
  indices: [0, 2, 4, 2, 1, 4, 1, 3, 4, 3, 0, 4, 0, 5, 2, 2, 5, 1, 1, 5, 3, 3, 5, 0],
};

/** Shared by the normal and reduced-motion builds so parts, colours and sounds never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, petals, bloom, turns, counter, blinks, lit, motes, moteSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const n = Math.max(3, Math.round(petals));
  const beats = Math.max(1, Math.round(blinks));
  const duty = Math.min(0.9, Math.max(0.2, lit));
  const slow = calm ? 0.5 : 1;
  const spinOuter = whole(turns * slow);
  const spinMiddle = -whole(counter * slow);
  const spinInner = whole((turns + counter) * slow);
  const start = fx.rand.angle();
  const flat = fx.look.solid > 0;
  // Ribbons narrow while fading in soft themes and narrow then cut in flat themes; meshes and motes shrink away.
  const closeBand = flat
    ? { close: { size: CLOSE_BAND_FLAT, alpha: (e: number): number => (e < 0.56 ? 1 : 0) } }
    : { close: { size: CLOSE_BAND_SOFT, alpha: CLOSE_ALPHA_SOFT } };
  const closeStill = { close: { size: CLOSE_STILL } };
  const open = 0.44 * bloom;
  const cup = 0.42 * bloom;

  // 1. Three nested 3D flower rings: scrolled petal loops that turn at different rates, at different depths.
  const lobes = [n, Math.max(3, n - 2), Math.max(3, n - 4)];
  const scales = [1, 0.68, 0.4];
  const zBase = [-0.22, 0.02, 0.2];
  const depthScale = [1, 0.88, 0.72];
  const spinners = [spinOuter, spinMiddle, spinInner];
  const phases = [0, 1 / 3, 2 / 3];
  const bands = [0.09, 0.08, 0.07];
  const palettes: readonly (readonly Role[])[] = [
    ['secondary', 'primary', 'accent', 'primary', 'secondary'],
    ['accent', 'primary', 'core', 'primary', 'accent'],
    ['secondary', 'accent', 'primary', 'accent', 'secondary'],
  ];
  for (let i = 0; i < 3; i += 1) {
    const count = lobes[i]!;
    const r = R * scales[i]!;
    const depth = open * depthScale[i]!;
    const z0 = R * zBase[i]!;
    const spin = spinners[i]!;
    const startAngle = start + (TAU * i) / 3 + fx.rand.range(-0.09, 0.09);
    const phase = phases[i]!;
    const band = bands[i]! * R;
    const tint = palettes[i]!;
    fx.ribbon({
      name: 'petals',
      dur: PERIOD,
      segments: count * 6,
      color: tint,
      taper: () => 1,
      alpha: 1,
      glow: 0.72,
      width: (u: number) => band * blinkPulse(u, phase, beats, duty),
      path: (s: number, u: number): [number, number, number] => {
        const a = s * TAU;
        const lobe = Math.pow(Math.abs(Math.cos((count * a) / 2)), 0.72);
        const rad = r * (1 - depth * (1 - lobe));
        const phi = startAngle + TAU * spin * u + a;
        return [Math.cos(phi) * rad, Math.sin(phi) * rad, z0 + cup * r * lobe];
      },
      ...closeBand,
    });
  }

  // 2. Two thin hoops tilted out of the flower plane and precessing around it, blinking on their own beats.
  const hoops = [
    { r: R * 1.12, z: 0.0, tilt: 0.72, amp: 0.28, wob: 0.4, pre: spinOuter, phase: 0.16,
      tint: ['secondary', 'primary', 'core', 'primary', 'secondary'] as readonly Role[] },
    { r: R * 0.74, z: R * 0.12, tilt: 1.0, amp: 0.3, wob: 2.1, pre: -whole(counter * slow), phase: 0.62,
      tint: ['secondary', 'accent', 'core', 'accent', 'secondary'] as readonly Role[] },
  ];
  for (const h of hoops) {
    const tiltAt = (u: number) => h.tilt + h.amp * Math.sin(TAU * u + h.wob);
    const turnAt = (u: number) => start + 1.1 + TAU * h.pre * u;
    fx.ribbon({
      name: 'hoops',
      dur: PERIOD,
      segments: 28,
      color: h.tint,
      taper: () => 1,
      alpha: 1,
      glow: 0.82,
      width: (u: number) => R * 0.068 * blinkPulse(u, h.phase, beats, duty),
      path: (s: number, u: number): [number, number, number] => {
        const a = s * TAU;
        const t = tiltAt(u);
        const psi = turnAt(u);
        const cx = Math.cos(a);
        const cy = Math.sin(a) * Math.cos(t);
        return [
          h.r * (cx * Math.cos(psi) - cy * Math.sin(psi)),
          h.r * (cx * Math.sin(psi) + cy * Math.cos(psi)),
          h.z + h.r * Math.sin(a) * Math.sin(t),
        ];
      },
      ...closeBand,
    });
  }

  // 3. The faceted heart gem standing proud of the rings, breathing with the blink beat.
  const heartZ = R * 0.34;
  const heartSize = R * 0.33;
  fx.mesh({
    name: 'heart',
    geometry: GEM,
    space: 'view',
    count: 1,
    pos: [0, 0, heartZ],
    size: (u: number) => heartSize * (0.82 + 0.18 * Math.abs(Math.sin(Math.PI * beats * u))),
    variation: 0,
    spin: calm ? 1.0 : 2.2,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    rim: 0.85,
    emissive: 0.75,
    alpha: 1,
    fallback: 'none',
    ...closeStill,
  });

  // 4. Glitter motes rising in three dimensions around the bloom.
  fx.field({
    name: 'sparkles',
    sprite: 'mote',
    rate: motes * fx.intensity * (calm ? 0.55 : 1),
    life: [1.2, 2.1],
    from: { shape: 'disc', r: R * 0.6 },
    from3d: { shape: 'sphere', at: [0, 0, 0], r: R * 0.6 },
    speed: [0.04 * R, 0.26 * R],
    drag: 1.1,
    gravity: -0.16,
    size: [moteSize * 0.55 * k, moteSize * k],
    sizeOver: (u: number) => 0.5 + 0.5 * Math.sin(Math.PI * u),
    color: ['core', 'primary', 'accent'],
    alphaOver: (u: number) => Math.pow(Math.sin(Math.PI * u), 0.7) * (0.3 + 0.7 * Math.abs(Math.sin(u * Math.PI * 3))),
    glow: 1,
    ...closeStill,
  });

  // 5. Bright glints orbiting the bloom, weaving in front of and behind the rings through depth.
  fx.sprites({
    name: 'sparkles',
    sprite: 'spark',
    rate: 5.5 * fx.intensity * (calm ? 0.5 : 1),
    life: [1.5, 2.5],
    from: { shape: 'ring', r: R * 0.86 },
    speed: [0.03, 0.16],
    drag: 0.8,
    gravity: -0.08,
    orbit: [1.0, 1.8],
    depthOffset: (p) => Math.sin(p.r[0] * TAU + p.u * TAU) * R * 0.34,
    size: [0.05 * k, 0.105 * k],
    aspect: [1.5, 2.3],
    color: ['core', 'primary', 'accent'],
    alphaOver: (u: number) => Math.pow(Math.sin(Math.PI * u), 0.7) * (0.35 + 0.65 * Math.abs(Math.sin(u * Math.PI * 3))),
    glow: 1,
    ...closeStill,
  });

  // 6. A point light pulsing with the rings for hosts that light the scene.
  fx.light({
    name: 'heart',
    pos: [0, 0, heartZ],
    color: 'primary',
    intensity: (u: number) => 0.35 + 0.45 * blinkPulse(u, 0, beats, duty),
    radius: R * 2.1,
  });

  fx.sound('shimmer', { loop: true, volume: 0.24, pitch: 1.08 });
}

export default defineEffect({
  id: 'nature.blinking-flower-rings',
  title: 'Blinking flower rings',
  category: 'nature',
  use: 'Float over a character or pickup to mark a regenerating ward: nested blue flower rings turn through each other and blink in pulses.',
  find: {
    en: ['rotating blue flower rings blinking', 'blinking flower rings', 'spinning blossom rings', 'blue flower sigil pulsing', 'rotating petals and rings', 'flower made of glowing rings'],
    zh: ['旋转蓝色花环闪烁', '旋转花朵光环', '闪烁花环', '蓝色花朵圆环', '旋转花瓣光环'],
  },
  events: ['buff.regen', 'charge.gather', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.85,
  extentMax: 2.4,
  kind: 'orbit',
  objects: [],
  params: {
    radius: { default: 1.45, min: 1.05, max: 1.85, about: 'Outer radius of the largest flower ring.' },
    petals: { default: 8, min: 5, max: 12, about: 'Petals around the outer flower ring; the inner rings carry fewer.' },
    bloom: { default: 0.62, min: 0.25, max: 1, about: 'Depth of the petal cuts and how far each petal cups out toward the viewer.' },
    turns: { default: 2, min: 0, max: 4, about: 'Whole turns the outer ring makes in each loop; 0 leaves it still.' },
    counter: { default: 1, min: 0, max: 3, about: 'Whole turns the middle ring makes the other way; 0 leaves it still.' },
    blinks: { default: 3, min: 2, max: 6, about: 'Blinks of each ring in one loop.' },
    lit: { default: 0.58, min: 0.38, max: 0.78, about: 'Share of each blink beat a ring stays lit.' },
    motes: { default: 36, min: 12, max: 64, about: 'Glitter motes shed around the bloom each second.' },
    moteSize: { default: 0.075, min: 0.045, max: 0.11, about: 'Size of the largest glitter mote.' },
  },
  variants: {
    sapphire: {
      about: 'A deep sapphire lotus of six broad petals turning slowly and blinking in steady beats.',
      colors: ['#2f7bff', '#1237b8', '#9ad4ff', '#f0f9ff'],
      params: { radius: 1.62, petals: 6, bloom: 0.85, turns: 1, counter: 2, blinks: 3, lit: 0.64, motes: 28 },
    },
    strobe: {
      about: 'A tight bright bloom firing quick sharp blinks on many narrow petals.',
      colors: ['#38c8ff', '#1450d8', '#b8f2ff', '#ffffff'],
      params: { radius: 1.28, petals: 12, bloom: 0.48, turns: 4, counter: 3, blinks: 6, lit: 0.4, motes: 48, moteSize: 0.06 },
    },
    lotus: {
      about: 'A wide golden lotus of five cupped petals on a slow counter turn and a long warm glow.',
      colors: ['#ffc857', '#b8571c', '#ffe9a8', '#fffdf2'],
      params: { radius: 1.7, petals: 5, bloom: 1, turns: 1, counter: 0, blinks: 2, lit: 0.7, motes: 22, moteSize: 0.09 },
      speed: 0.85,
    },
    mini: {
      about: 'A small quick charm of ten tiny petals blinking like a firefly ring.',
      colors: ['#7a5cff', '#3a1f9e', '#c9b8ff', '#f6f1ff'],
      params: { radius: 1.1, petals: 10, bloom: 0.45, turns: 3, counter: 2, blinks: 5, lit: 0.48, motes: 20, moteSize: 0.055 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
