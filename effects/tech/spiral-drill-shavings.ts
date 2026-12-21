import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { drillBit } from '../../shapes/drill-bit.ts';

type Controls = 'bit' | 'spin' | 'curls' | 'curl' | 'fling' | 'chips' | 'sparks' | 'dust';

/** Seconds in one turning period of the bit. Multiple of 1/3 s so stepped themes repeat cleanly. */
const PERIOD = 2;
/** Shrinks anything still standing or in flight to nothing well inside the release. */
const shut = (u: number): number => Math.max(0, 1 - u * 1.8);
const curlFade = keys([0, 0], [0.07, 1], [0.74, 1], [1, 0]);
const chipFade = keys([0, 0], [0.06, 1], [0.68, 1], [1, 0]);
const sparkFade = keys([0, 0], [0.05, 1], [0.5, 1], [1, 0]);
const dustFade = keys([0, 0], [0.12, 1], [0.6, 1], [1, 0]);

/**
 * Shared builder for the running and the calm reduced-motion build. The bit stands on the floor at the
 * effect origin, tip down; the flutes through its cone throw curled shavings, chips, sparks and dust
 * out and around it in 3D, and the cut leaves a rim, a pit and a turning swarf spiral on the floor.
 */
function assemble(fx: Fx<Controls>, calm: boolean): void {
  const { bit, spin, curls, curl, fling, chips, sparks, dust } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const R = bit * k;
  const Lt = R / 0.22;
  const H = 2 * Lt;
  const yCut = (0.1 + 0.26 * Lt) * k;
  const phase = fx.rand.angle();
  const pulse = fx.rand.next() * TAU;
  // Whole turns each period keep the spinning bit and floor spiral seamless at the loop boundary.
  const turns = Math.max(1, Math.round(spin));
  const spinTurns = calm ? Math.max(1, Math.round(turns * 0.5)) : turns;
  const spinRot = (u: number): number => phase + TAU * spinTurns * u;
  const vFling = fling * k * (calm ? 0.6 : 1);
  const curlSize = curl * k;
  const soft = fx.look.edge > 0.2;
  const cutR = R * 1.7;
  const calmRate = calm ? 0.6 : 1;
  const halfH = H / 1.72;
  const halfW = halfH * 0.34;

  // Curled shavings: loose flakes curling off the cutting flutes, launched outward around the bit in 3D.
  fx.field({
    name: 'curls', sprite: 'drop', rate: curls * fx.intensity * calmRate, life: [0.6, 1.0],
    from3d: { shape: 'cone', at: [0, yCut, 0], r: 0.16 * k, h: 0.11 * k },
    speed: [vFling * 0.6, vFling * 1.35],
    gravity: 3.1, drag: 0.85,
    flow: { strength: 0.45 * k, scale: 0.6 * k, scroll: 1.3, z: 0.2 * k },
    size: [curlSize * 0.9, curlSize * 1.2], aspect: [1.7, 2.3],
    rot: [0, TAU], spin: [-7, 7],
    sizeOver: (u) => 1 - 0.15 * u, alphaOver: curlFade,
    color: ['core', 'accent', 'primary', 'secondary'], glow: 0.4,
    close: { size: shut },
  });

  // Broken chips and flecks torn loose by the flutes, tumbling outward in 3D.
  fx.field({
    name: 'chips', sprite: 'shard', rate: chips * fx.intensity * (calm ? 0.5 : 1), life: [0.3, 0.5],
    from3d: { shape: 'cone', at: [0, yCut, 0], r: 0.13 * k, h: 0.1 * k },
    speed: [vFling * 0.8, vFling * 1.8], gravity: 5.0, drag: 1.0,
    size: [0.05 * k, 0.105 * k], aspect: [1.3, 2.0],
    rot: [0, TAU], spin: [-14, 14],
    sizeOver: (u) => 1 - 0.2 * u, alphaOver: chipFade,
    color: ['accent', 'primary', 'secondary'], glow: 0.22,
    close: { size: shut },
  });

  // Hot sparks streaking out fastest of all.
  fx.field({
    name: 'sparks', sprite: 'spark', rate: sparks * fx.intensity * (calm ? 0.4 : 1), life: [0.2, 0.4],
    from3d: { shape: 'cone', at: [0, yCut, 0], r: 0.11 * k, h: 0.07 * k },
    speed: [vFling * 1.0, vFling * 2.4], gravity: 2.2, drag: 1.9,
    size: [0.04 * k, 0.075 * k], aspect: [2.4, 4.0],
    sizeOver: (u) => 1 - 0.5 * u, alphaOver: sparkFade,
    color: ['core', 'accent', 'primary'], glow: 0.75,
    close: { size: shut },
  });

  // Fine metal dust drifting off the cut in a slow curling cloud.
  fx.field({
    name: 'dust', sprite: 'mote', rate: dust * fx.intensity * (calm ? 0.5 : 1), life: [0.8, 1.0],
    from3d: { shape: 'sphere', at: [0, yCut, 0], r: 0.15 * k },
    speed: [0.25 * k, 1.05 * k], gravity: 0.85, drag: 1.6,
    flow: { strength: 0.36 * k, scale: 0.5 * k, scroll: 1.4, z: 0.12 * k },
    size: [0.055 * k, 0.11 * k], sizeOver: keys([0, 0.55], [0.35, 1], [1, 0.65]),
    alphaOver: dustFade, color: ['primary', 'accent', 'secondary'], glow: 0.35,
    close: { size: shut },
  });

  // The upright drill bit: shank cylinder, cone point below it, and three turning cutting flutes.
  fx.mesh({
    name: 'drill', geometry: 'column', pos: [0, 0, Lt], size: Lt, rot: spinRot, spin: 0, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.55, emissive: 0.06, alpha: 1,
    close: { size: shut },
    fallback: {
      shape: drillBit,
      spec: {
        pos: [0, Lt], size: [halfW, halfH], color: 'primary', color2: 'secondary', color3: 'core',
        glow: soft ? 0.16 : 0.05,
        p: { aspect: 0.34, spin: spinRot, flutes: 2, cone: 0.5 },
        close: { size: shut },
      },
    },
  });
  fx.mesh({
    name: 'drill', geometry: 'spikes', pos: [0, 0, Lt], tilt: Math.PI, size: Lt, rot: spinRot, spin: 0, variation: 0,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.65, emissive: 0.08, alpha: 1,
    close: { size: shut }, fallback: 'none',
  });
  fx.mesh({
    name: 'drill', geometry: 'column', count: 3, radius: R * 0.62, pos: [0, 0, Lt * 0.78], size: Lt * 0.78,
    rot: spinRot, tilt: 0.34, spin: 0, variation: 0, speed: 0, lift: 0, gravity: 0, drag: 0,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.6, emissive: 0.05, alpha: 1,
    close: { size: shut }, fallback: 'none',
  });

  // Contact marks on the floor: the cut pit, its bright rim and a spiral of swarf circling the bit.
  fx.shape(disc, {
    name: 'cut', space: 'ground', size: cutR / 0.8, color: 'secondary', color2: 'secondary',
    alpha: 1, glow: 0.03, p: { radius: 0.8, hole: -0.1, bloom: 0.15 },
    close: { size: shut },
  });
  fx.shape(ring, {
    name: 'cut', space: 'ground', size: (cutR * 1.35) / 0.86, color: 'accent', color2: 'primary',
    alpha: 1, glow: soft ? 0.28 : 0.06,
    p: { radius: 0.8, width: (u) => 0.14 + 0.06 * Math.sin(TAU * 2 * u + pulse), bloom: 0.3 },
    close: { size: shut },
  });
  fx.ribbon({
    name: 'cut', space: 'ground', loop: true, segments: 44,
    width: (u) => 0.16 * k * (0.8 + 0.3 * Math.sin(TAU * 2 * u + pulse * 0.7)),
    taper: (s) => Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, s))), 0.7),
    color: ['secondary', 'primary', 'accent', 'core', 'primary'],
    path: (s, u) => {
      const a = phase + TAU * (spinTurns * u + 1.4 * s);
      const rr = cutR * (0.75 + 1.9 * Math.pow(s, 0.9));
      return [Math.cos(a) * rr, Math.sin(a) * rr] as const;
    },
    glow: 0.25,
    close: { size: shut, alpha: shut },
  });

  fx.sound('hum', { loop: true, volume: calm ? 0.24 : 0.3, pitch: 0.92 });
  fx.sound('hiss', { loop: true, volume: calm ? 0.13 : 0.17, pitch: 1.12 });
}

export default defineEffect({
  id: 'tech.spiral-drill-shavings',
  title: 'Spiral shavings flying off drill',
  category: 'tech',
  use: 'Place the tip of a running drill bit on a floor or work surface so curled shavings, chips, sparks and dust fly out around the spinning flutes.',
  find: {
    en: ['spiral shavings flying off drill', 'drill bit shavings', 'curled swarf spray', 'drill curls flying', 'spinning drill shavings'],
    zh: ['钻头飞溅螺旋切屑', '钻孔卷屑飞散', '旋转钻头刨花', '钻屑螺旋飞出'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  attack: 0,
  release: 0.5,
  extent: 1.95,
  extentMax: 2.6,
  center: [0, 0.78],
  kind: 'spray',
  objects: ['drill'],
  params: {
    bit: { default: 0.2, min: 0.13, max: 0.28, about: 'Radius of the drill bit in world units.' },
    spin: { default: 2, min: 1, max: 3, about: 'Whole turns the drill bit and floor spiral make each 2 second period.' },
    curls: { default: 20, min: 6, max: 30, about: 'Curled shavings thrown off per second.' },
    curl: { default: 0.15, min: 0.1, max: 0.2, about: 'Half-width of each curled shaving.' },
    fling: { default: 2.6, min: 1.5, max: 3.6, about: 'Outward speed the shavings are flung, in units per second.' },
    chips: { default: 24, min: 8, max: 44, about: 'Loose chips and flecks flung off per second.' },
    sparks: { default: 14, min: 4, max: 24, about: 'Bright metal sparks given off per second.' },
    dust: { default: 56, min: 16, max: 90, about: 'Fine metal dust motes drifting off per second.' },
  },
  variants: {
    wood: {
      about: 'Warm timber curls peel away in thick golden rolls from a slower bit.',
      colors: ['#e3b077', '#8a5a32', '#f6d9a8', '#fff4de'],
      speed: 0.94,
      params: { bit: 0.23, spin: 2, curl: 0.16, curls: 26, chips: 34, fling: 1.9, dust: 30, sparks: 5 },
    },
    steel: {
      about: 'A fast steel bit shears thin bright curls with hot sparks and little dust.',
      colors: ['#9cc2e6', '#3f5879', '#d9efff', '#ffffff'],
      speed: 1.15,
      params: { bit: 0.16, spin: 3, curl: 0.11, curls: 22, chips: 8, fling: 3.4, sparks: 20, dust: 24 },
    },
    heavyBore: {
      about: 'A broad slow bit bites deep and throws a heavy storm of swarf and dust.',
      colors: ['#c9a06a', '#5b4a46', '#f2c98c', '#fff1d0'],
      speed: 0.8,
      params: { bit: 0.27, spin: 1, curl: 0.18, curls: 10, chips: 20, fling: 1.7, sparks: 7, dust: 68 },
    },
    pilot: {
      about: 'A small quick pilot bit makes a neat light spray of fine curls.',
      scale: 0.72,
      speed: 1.1,
      params: { bit: 0.14, spin: 1, curl: 0.12, curls: 8, chips: 10, fling: 1.5, sparks: 4, dust: 22 },
    },
  },
  build(fx) {
    assemble(fx, false);
  },
  reduced(fx) {
    assemble(fx, true);
  },
});
