import { defineEffect, fade, fall, keys, type Fx } from '../../core/index.ts';
import { mirrorDrum, mirrorRippleWarp } from '../../shapes/mirror-drum-ripples.ts';

type Params = 'size' | 'rings' | 'travel' | 'bend' | 'width' | 'beads' | 'lift' | 'reflect' | 'glints';

const DURATION = 1.5;
const GRAVITY = 6.2;
// Strength of the ripples over s = seconds / travel: quick hit, a held train of rings, then a clean settle.
const RIPPLE_STRENGTH = keys([0, 0.72], [0.024, 1], [0.22, 0.92], [0.38, 0.66], [0.52, 0.30], [0.64, 0], [1, 0]);

/** Both the normal and the reduced-motion play share one builder so they cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const D = DURATION;
  const R = p.size * k;
  const travel = p.travel;
  const rings = Math.max(2, Math.round(p.rings * (calm ? 0.5 : 1)));
  const bend = p.bend * (calm ? 0.5 : 1);
  const width = p.width;
  const clarity = p.reflect;
  const beads = Math.max(4, Math.round(p.beads * (calm ? 0.5 : 1)));
  const glints = Math.max(4, Math.round(p.glints * (calm ? 0.5 : 1)));
  const lift = p.lift;
  const phase = fx.rand.range(0, Math.PI * 2);
  const turn = fx.rand.range(-0.35, 0.35);

  // Ripple front radius as a share of the mirror plate: fast out, slow settle, past the plate edge at s = 1.
  const frontAt = (s: number): number => {
    const t = Math.min(1, Math.max(0, s));
    return 0.06 + 1.45 * (1 - Math.pow(1 - t, 2.2));
  };
  const strengthAt = (s: number): number => RIPPLE_STRENGTH(Math.min(1, Math.max(0, s / 2.5)));
  const front = (u: number): number => frontAt((u * D) / travel);
  const strength = (u: number): number => strengthAt((u * D) / travel);

  // ---- The round mirror plate lying flat on the floor, its frame and glass catching the gleam.
  fx.shape(mirrorDrum, {
    name: 'mirror', space: 'ground', size: [R, R],
    color: 'secondary', color2: 'core', color3: 'primary', glow: 0.08,
    alpha: keys([0, 1], [0.72, 1], [1, 0]),
    p: { pass: 0, rings, bend, front, strength, width, clarity, phase, turn },
  });

  // ---- The drum reflected in the glass, its image bent and torn by the passing ripple crests.
  fx.shape(mirrorDrum, {
    name: 'drum', space: 'ground', size: [R, R],
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.1,
    alpha: keys([0, 1], [0.72, 1], [1, 0]),
    p: { pass: 1, rings, bend, front, strength, width, clarity, phase, turn },
  });

  // ---- The ripple crests and trough rings racing outward across the mirror from under the drum.
  fx.shape(mirrorDrum, {
    name: 'ripple', space: 'ground', size: [R, R],
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.5,
    alpha: keys([0, 1], [0.72, 1], [1, 0]),
    p: { pass: 2, rings, bend, front, strength, width, clarity, phase, turn },
  });

  // ---- Scene reflection warp: the same ripples bend the picture the mirror holds where the host hands it over.
  const warpDur = Math.min(D * 0.92, travel * 1.3);
  fx.post(mirrorRippleWarp, {
    name: 'ripple', anchored: true, dur: warpDur,
    color: 'core', color2: 'primary', color3: 'accent',
    p: {
      reach: R * 1.1, bend: bend * 0.22 * R, rings,
      front: (u: number) => frontAt((u * warpDur) / travel),
      strength: (u: number) => strengthAt((u * warpDur) / travel),
      phase,
    },
    fallback: 'none',
  });

  // ---- Bright glints skating outward along the glass at the instant of the hit.
  fx.sprites({
    name: 'glint', space: 'ground', sprite: 'spark', count: glints * fx.intensity, emit: 0.05,
    from: { shape: 'ring', r: R * 0.16 },
    speed: [R * 1.4, R * 3.6], drag: 5.6, life: [0.16, 0.34],
    size: [0.045 * k, 0.085 * k], aspect: [1.7, 3.0],
    sizeOver: fall(0.25), alphaOver: fade(0.05, 0.35),
    color: ['core', 'accent', 'primary'], glow: 0.85,
  });

  // ---- Beads of light thrown up off the rippling glass and falling back under real gravity.
  const vm = Math.sqrt(2 * GRAVITY * lift * k);
  fx.sprites({
    name: 'droplets', sprite: 'mote', count: beads * fx.intensity, emit: 0.2,
    from: { shape: 'box', w: 1.36 * R, h: 0.10 * R, at: [0, 0.12 * R] },
    dir: Math.PI / 2, spread: 0.95,
    speed: [vm * 0.55, vm * 1.05], gravity: GRAVITY * k, drag: 0.45,
    life: [0.32, 0.62],
    size: [0.048 * k, 0.088 * k], aspect: [1, 1.45],
    sizeOver: keys([0, 0.55], [0.18, 1], [0.85, 0.8], [1, 0.15]),
    alphaOver: fade(0.06, 0.4),
    color: ['core', 'accent', 'primary'], glow: 0.85,
  });

  // ---- The drum hit and the water answering it.
  fx.sound('boom', { pitch: 0.72, volume: 0.85 });
  fx.sound('splash', { at: 0.04, pitch: 1.25, volume: 0.45 });
  fx.sound('shimmer', { at: 0.08, pitch: 1.1, volume: 0.3 });
  fx.feel({ shake: 0.1, hitstop: 12 });
}

export default defineEffect({
  id: 'water.mirror-drum-ripples',
  title: 'Mirror ripples on a drum hit',
  category: 'water',
  use: 'Place on a round floor mirror struck by a drum hit so ripples race out at once and bend the drum reflected in the glass.',
  find: {
    en: ['mirror ripples on drum hit', 'drum beat mirror ripples', 'ripples on a mirror surface', 'distorted reflection drum hit', 'mirror reflection bending on beat'],
    zh: ['鼓点镜面涟漪', '击鼓镜面波纹', '鼓声镜面反射扭曲', '镜面水波纹', '鼓击镜面反射'],
  },
  events: ['hit.light', 'water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 1.7,
  extentMax: 2.3,
  kind: 'reflect',
  objects: ['drum'],
  needs: ['scene-image'],
  params: {
    size: { default: 1.62, min: 1.28, max: 2.05, about: 'Radius of the round mirror plate in world units.' },
    rings: { default: 5, min: 2, max: 9, about: 'Number of concentric ripple rings across the mirror.' },
    travel: { default: 0.85, min: 0.45, max: 1.1, about: 'Seconds the leading ripple takes to reach the mirror edge.' },
    bend: { default: 0.62, min: 0.25, max: 1, about: 'How far the ripples bend and tear the reflection in the glass.' },
    width: { default: 0.42, min: 0.16, max: 0.72, about: 'Breadth of each bright ripple crest relative to the ring spacing.' },
    beads: { default: 32, min: 6, max: 56, about: 'Beads of light thrown up off the rippling mirror.' },
    lift: { default: 0.55, min: 0.25, max: 1, about: 'How high the beads leap above the glass in world units.' },
    reflect: { default: 0.85, min: 0.45, max: 1, about: 'Clarity of the reflected drum; lower values break it up more.' },
    glints: { default: 12, min: 4, max: 26, about: 'Bright glints skating out along the glass on the hit.' },
  },
  variants: {
    heavyBeat: {
      about: 'A big warm drum strike with more rings, a deeper bend and beads leaping high.',
      colors: ['#ffb347', '#7a2e1a', '#ffe6a3'],
      params: { rings: 8, bend: 0.95, width: 0.56, beads: 46, lift: 0.95, travel: 0.95, glints: 22 },
    },
    glassMirror: {
      about: 'A small crisp silver mirror, barely bowed, with a few thin rings and few beads.',
      colors: ['#9fd8ff', '#254468', '#eefaff'],
      params: { size: 1.42, rings: 3, bend: 0.3, width: 0.22, beads: 12, lift: 0.4, reflect: 1, travel: 0.6, glints: 8 },
      speed: 1.12,
    },
    deepBoom: {
      about: 'A slow heavy boom rolling wide low ripples across a larger mirror with fewer beads.',
      params: { size: 1.9, rings: 4, travel: 1.08, bend: 0.84, width: 0.68, beads: 16, lift: 0.85, reflect: 0.7, glints: 6 },
      speed: 0.88,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
