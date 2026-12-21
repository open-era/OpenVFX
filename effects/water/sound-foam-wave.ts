import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { waterRings } from '../../shapes/ripples.ts';
import { foamCrest } from '../../shapes/sound-foam.ts';

type Params = 'pulses' | 'reach' | 'ringWidth' | 'crest' | 'echoes' | 'spray' | 'dropletSpeed' | 'foam';

// Two seconds: a whole number of drawings in every stepped theme (30 at 15 fps toon, 24 at 12 fps pixel).
const PERIOD = 2;
const RELEASE = 0.6;
// Release fraction at which the wave train stops launching new rings; the quad closes right after so stepped
// themes never hold a non-empty last frame.
const SHUT = 0.58;
const closeOpen = keys([0, 1], [SHUT, 0]);
const closeQuad = keys([0, 1], [0.66, 1], [0.78, 0]);

/** Shared builder for the normal and calm (reduced-motion) versions. */
function paint(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const flat = fx.look.solid > 0;
  // Flat themes have coarse pixel grids: keep crest bands a little firmer so they never break into stray dots.
  const weight = 1 + 0.35 * (fx.look.chunk - 1);
  const pulses = calm ? Math.min(2, p.pulses) : p.pulses;
  // A small seeded wobble on the reach keeps two plays from drawing the identical picture.
  const wobble = fx.rand.range(0.96, 1.05);
  const reach = p.reach * wobble;
  // The quad is larger than the drawn reach so soft halos stay inside the shape's border.
  const quad = reach * 1.75;
  const uRing = reach / quad;
  const baseW = (p.ringWidth * weight) / quad;
  const lifeFrac = 0.62;
  const echoOn = p.echoes > 0;
  const echoWidth = baseW * (0.72 + 0.14 * p.echoes);
  const shared = { count: pulses, area: 0, ring: uRing, life: lifeFrac, open: 1, solid: flat ? 1 : 0 };
  const close = { p: { open: closeOpen }, size: closeQuad };

  // Leading sound-wave crests rippling outward across the water surface, in the floor plane.
  fx.shape(waterRings, {
    name: 'waves',
    space: 'ground',
    size: quad,
    color: 'secondary',
    color2: 'primary',
    glow: 0.36,
    p: { ...shared, batch: 0, width: baseW, echo: 0, bloom: 0.75 },
    close,
  });

  // Trailing concentric echo rings, a beat behind each leading crest.
  if (echoOn) {
    fx.shape(waterRings, {
      name: 'echoes',
      space: 'ground',
      size: quad,
      color: 'primary',
      color2: 'accent',
      glow: 0.28,
      p: { ...shared, batch: 0, width: echoWidth, echo: p.echoes, bloom: 0.62 },
      close,
    });
  }

  // Scalloped whitecap froth breaking with each pulse, riding just inside the leading wave crest.
  fx.shape(foamCrest, {
    name: 'crest',
    space: 'ground',
    size: quad,
    color: 'secondary',
    color2: 'core',
    color3: 'accent',
    glow: 0.42,
    p: {
      count: pulses,
      ring: uRing * 0.97,
      width: (p.crest * weight * 0.75) / quad,
      life: lifeFrac,
      open: 1,
    },
    close,
  });

  // 3D spray: foam droplets lofted upward out of a patch of the sea surface around the pulse and arcing back
  // under gravity. Lives of 0.3-0.5 s divide the 2 s period, so the spray stream loops cleanly.
  const box = reach * 1.25;
  const disc = reach * 0.7;
  fx.field({
    name: 'droplets',
    sprite: 'mote',
    rate: p.spray * fx.intensity,
    life: [0.3, 0.5],
    from: { shape: 'disc', r: disc },
    from3d: { shape: 'box', w: box, h: 0.02, d: box, at: [0, 0.05, 0] },
    dir: Math.PI / 2,
    spread: 2.2,
    tilt: 0.45,
    speed: [0.35 * p.dropletSpeed, p.dropletSpeed],
    gravity: 3.8,
    drag: 1.25,
    gravityZ: 0,
    dragZ: 1.1,
    size: [0.1, 0.2],
    sizeOver: keys([0, 0.16], [0.5, 1], [1, 0]),
    alphaOver: keys([0, 0.12], [1, 1]),
    color: ['primary', 'accent', 'core'],
    glow: 0.55,
    close: { size: keys([0, 1], [0.38, 0]) },
  });

  // Froth patches sliding outward flat on the surface (ground plane in 3D, squashed in the 2D view).
  fx.sprites({
    name: 'foam',
    space: 'ground',
    flat: true,
    sprite: 'puff',
    rate: p.foam * fx.intensity,
    life: [0.25, 0.5],
    from: { shape: 'disc', r: 0.14 },
    speed: [0.55 * reach, 1.9 * reach],
    drag: 0.7,
    size: [0.12, 0.26],
    sizeOver: keys([0, 0.15], [0.35, 1], [1, 0]),
    alphaOver: keys([0, 0.1], [0.55, 1], [1, 0]),
    color: ['secondary', 'accent', 'core'],
    glow: 0.45,
    close: { size: keys([0, 1], [0.4, 0]) },
  });

  fx.sound('water', { loop: true, volume: 0.42 });
  fx.sound('whoosh', { loop: true, volume: 0.18, pitch: 1.35 });
}

export default defineEffect({
  id: 'water.sound-foam-wave',
  title: 'Sonic foam breaker',
  category: 'water',
  use: 'Place on a sea or water surface where sound pulses ripple out into froth: each pulse spreads rings, breaks a whitecap crest and throws sea spray.',
  find: {
    en: ['sound waves foaming sea surface', 'sonic surf', 'sound wave foam', 'foaming sea', 'ringing tide', 'acoustic swell'],
    zh: ['声波泡沫海面', '声波海浪', '泡沫海面', '声波水纹'],
  },
  events: ['weather.storm'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 3.4,
  extentMax: 5,
  kind: 'rings',
  objects: [],
  params: {
    pulses: { default: 3, min: 2, max: 4, about: 'Sound pulses per loop and the whitecap crest each one breaks.' },
    reach: { default: 2.4, min: 1.4, max: 3.2, about: 'Furthest radius the wave rings travel in effect units.' },
    ringWidth: { default: 0.085, min: 0.04, max: 0.2, about: 'Thickness of each leading wave ring in effect units.' },
    crest: { default: 0.46, min: 0.24, max: 0.82, about: 'Width of the froth band along each breaking crest in effect units.' },
    echoes: { default: 1, min: 0, max: 2, about: 'Trailing echo rings behind each pulse; 0 for none.' },
    spray: { default: 64, min: 18, max: 120, about: 'Foam droplets lofted per second.' },
    dropletSpeed: { default: 2.1, min: 1.2, max: 3.2, about: 'Launch speed of the lofted foam droplets in units per second.' },
    foam: { default: 52, min: 14, max: 90, about: 'Froth patches sliding out across the surface per second.' },
  },
  variants: {
    swell: {
      about: 'A deep, slow swell with wide heavy rings and a thick froth band.',
      colors: ['#3fd0ff', '#0d5e9e', '#e9fbff'],
      params: { pulses: 2, reach: 3.1, ringWidth: 0.16, crest: 0.7, dropletSpeed: 1.5, spray: 40, foam: 34 },
    },
    chatter: {
      about: 'Quick small ripples with a dense splash of droplets, like rapid sonar pings.',
      colors: ['#7dffb0', '#1f8f6a', '#f0fff4'],
      params: { pulses: 4, reach: 1.7, ringWidth: 0.055, crest: 0.3, spray: 112, foam: 76, dropletSpeed: 3 },
    },
    stormwake: {
      about: 'A churning storm wake with heavy spray and no trailing echo rings.',
      colors: ['#c7d8ff', '#5b6bb5', '#ffffff'],
      params: { pulses: 2, reach: 2.5, ringWidth: 0.15, crest: 0.78, spray: 112, foam: 90, echoes: 0, dropletSpeed: 2.5 },
      parts: { echoes: { off: true } },
    },
  },
  build(fx) {
    paint(fx, false);
  },
  reduced(fx) {
    paint(fx, true);
  },
});
