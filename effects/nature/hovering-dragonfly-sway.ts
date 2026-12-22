import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, ShapeSpec, Vec2, Vec3 } from '../../core/index.ts';
import { dragonflyBody, dragonflyEyes, dragonflyReflection, dragonflyWings, pondRipple } from '../../shapes/hovering-dragonfly.ts';

type Controls = 'span' | 'breadth' | 'beat' | 'sway' | 'bank' | 'height' | 'rings' | 'ripple' | 'glints' | 'reflection';

const TAU = Math.PI * 2;
const DEPTH = 0.5;

function hover(fx: Fx<Controls>, calm: boolean) {
  const p = fx.p;
  const k = Math.pow(fx.intensity, 0.35);
  const sway = p.sway * k * (calm ? 0.55 : 1);
  const bank = p.bank * (calm ? 0.5 : 1);
  const span = p.span * k;
  const ripple = p.ripple * k;
  const phase = fx.rand.angle();
  const wingPhase = fx.rand.angle();
  const ripplePhase = fx.rand.next();
  const size = span * fx.rand.range(0.97, 1.03);
  const cycles = Math.max(1, Math.round(p.beat * fx.duration * (calm ? 0.5 : 1)));
  const amp = calm ? 0.20 : 0.42;
  const wingZ = size * 0.30;
  const eyeZ = size * 0.075;

  // One full sway each period: the body swings left and right in x while arcing through depth z,
  // and bobs once each beat of the swing. Everything uses whole turns so the hold loops cleanly.
  const xOf = (u: number) => sway * Math.sin(TAU * u + phase);
  const zOf = (u: number) => 0.46 * sway * Math.sin(TAU * u + phase - 1.15);
  const yOf = (u: number) => p.height + 0.05 * Math.sin(2 * TAU * u + phase * 0.7 + 0.5) + 0.02 * size;
  const rotOf = (u: number) => -(bank * Math.cos(TAU * u + phase) + 0.12 * bank * Math.sin(2 * TAU * u + 0.4));
  const tailAmp = Math.min(0.85, 0.55 * (0.45 + 0.55 * (p.sway / 0.22))) * (calm ? 0.6 : 1);
  const bendOf = (u: number) => tailAmp * Math.sin(TAU * u + phase - 1.05);
  const beatAt = (offset: number) => (u: number) => TAU * cycles * u + wingPhase + offset;
  const sweepFore = (u: number) => 0.07 + amp * Math.sin(beatAt(0)(u));
  const sweepHind = (u: number) => -0.04 + amp * 0.95 * Math.sin(beatAt(2.3)(u));
  const chordFore = (u: number) => p.breadth * (0.86 + 0.14 * Math.cos(beatAt(0)(u)));
  const chordHind = (u: number) => p.breadth * (0.86 + 0.14 * Math.cos(beatAt(2.3)(u)));

  const vanish = { size: keys([0, 1], [0.5, 0.86], [1, 0]), alpha: keys([0, 1], [0.45, 0.92], [1, 0]) };

  // Water first: ripples spreading across the patch, then the broken reflection under the insect.
  fx.shape(pondRipple, {
    name: 'ripples', space: 'ground', dur: fx.duration, size: [ripple, ripple * DEPTH],
    pos: [0, 0], color: 'secondary', color2: 'primary', color3: 'core', glow: 0.32,
    close: { size: keys([0, 1], [0.45, 0.94], [1, 0]) },
    p: { bands: p.rings, period: calm ? 2 : 1, width: 0.058, wobble: calm ? 0.25 : 1, calm: calm ? 1 : 0, phase: ripplePhase },
  });
  const reflection = ripple * 0.6 * p.reflection;
  fx.shape(dragonflyReflection, {
    name: 'reflection', space: 'ground', dur: fx.duration, size: [reflection, reflection * DEPTH],
    pos: (u: number): Vec2 => [xOf(u) * 0.95, 0],
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.38,
    close: { size: keys([0, 1], [0.45, 0.85], [1, 0]), alpha: keys([0, 1], [0.4, 0.85], [1, 0]) },
    p: { phase: ripplePhase + 0.35, wobble: calm ? 0.3 : 1, calm: calm ? 1 : 0, strength: 0.85 },
  });

  // Water glints lifting off the surface, spread through depth by each particle's own z offset.
  fx.sprites({
    name: 'glints', sprite: 'spark', rate: Math.max(1, Math.round(p.glints * fx.intensity * (calm ? 0.6 : 1))),
    life: [0.5, 1], from: { shape: 'box', w: ripple * 1.25, h: ripple * 0.5, at: [0, 0.05] },
    dir: Math.PI / 2, spread: 0.7, speed: [0.1, 0.38], gravity: -0.26, drag: 0.6,
    size: [0.045 * k, 0.095 * k], alphaOver: (u: number) => Math.min(1, u / 0.12, (1 - u) / 0.72),
    color: ['core', 'accent', 'primary'], glow: 0.85, depthOffset: pt => (pt.r[3] - 0.5) * ripple * 0.95,
    close: { size: keys([0, 1], [0.45, 0.8], [1, 0]) },
  });

  // The dragonfly in space: hind wings behind the thorax, the body on the centre plane and the eyes and
  // fore wings in front of it. In the flat view the z offsets drop away and the same pose is its projection.
  const wingCommon: ShapeSpec = {
    name: 'wings', dur: fx.duration, size, rot: rotOf, facing: 'upright',
    color: 'accent', color2: 'core', color3: 'secondary', glow: 0.12,
    close: { ...vanish, p: { spread: keys([0, 1], [0.5, 0.78], [1, 0.12]) } },
  };
  fx.shape(dragonflyWings, {
    ...wingCommon,
    pos: (u: number): Vec3 => [xOf(u), yOf(u), zOf(u) - wingZ],
    p: { sweep: sweepHind, chord: chordHind, hind: 1, spread: 1 },
  });
  fx.shape(dragonflyBody, {
    name: 'body', dur: fx.duration, size, rot: rotOf, facing: 'upright',
    pos: (u: number): Vec3 => [xOf(u), yOf(u), zOf(u)],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.1,
    close: vanish, p: { bend: bendOf },
  });
  fx.shape(dragonflyEyes, {
    name: 'eyes', dur: fx.duration, size, rot: rotOf, facing: 'upright',
    pos: (u: number): Vec3 => [xOf(u), yOf(u), zOf(u) + eyeZ],
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0.16,
    close: vanish, p: {},
  });
  fx.shape(dragonflyWings, {
    ...wingCommon,
    pos: (u: number): Vec3 => [xOf(u), yOf(u), zOf(u) + wingZ],
    p: { sweep: sweepFore, chord: chordFore, hind: 0, spread: 1 },
  });

  fx.sound('hum', { loop: true, volume: 0.13, pitch: 1.72 });
  fx.sound('water', { loop: true, volume: 0.1, pitch: 1.24 });
  fx.sound('whoosh', { when: 'stop', volume: 0.18, pitch: 1.5 });
}

export default defineEffect({
  id: 'nature.hovering-dragonfly-sway',
  title: 'Hovering dragonfly over water',
  category: 'nature',
  use: 'Place on a pond surface when a single dragonfly hangs in a swaying hover above the water and its wingbeat ripples the surface.',
  find: {
    en: ['hovering dragonfly sways over water', 'dragonfly hovering over a pond', 'dragonfly swaying in midair', 'dragonfly above water ripples', 'insect hovering over lake'],
    zh: ['蜻蜓在水面上方悬停摇摆', '蜻蜓悬停', '水面上空的蜻蜓', '蜻蜓与水面涟漪', '池塘边悬停的昆虫'],
  },
  events: ['ambient.fireflies'],
  timing: 'sustained',
  duration: 2,
  release: 0.9,
  attack: 0.22,
  center: [0, 0.34],
  extent: 1.34,
  extentMax: 1.75,
  kind: 'figure',
  objects: ['body', 'eyes', 'wings'],
  elemental: true,
  params: {
    span: { default: 0.64, min: 0.42, max: 0.78, about: 'Half the reach of the wings from the body to the tips.' },
    breadth: { default: 1, min: 0.65, max: 1.4, about: 'Breadth of the wing membranes relative to their length.' },
    beat: { default: 5.2, min: 2.4, max: 8, about: 'Wing beats per second, rounded to whole strokes each cycle.' },
    sway: { default: 0.22, min: 0.07, max: 0.42, about: 'Sideways travel of the hover each way.' },
    bank: { default: 0.26, min: 0.05, max: 0.48, about: 'How far the body banks into the sway, in radians.' },
    height: { default: 0.86, min: 0.58, max: 1.2, about: 'Height of the hover above the water.' },
    rings: { default: 3, min: 2, max: 5, about: 'Rings spreading over the water in each ripple cycle, rounded to a whole number.' },
    ripple: { default: 1.25, min: 0.85, max: 1.65, about: 'Half-width of the rippled water patch.' },
    glints: { default: 10, min: 4, max: 20, about: 'Water glints lifting off the pond per second.' },
    reflection: { default: 1, min: 0.5, max: 1.45, about: 'Size and strength of the reflected shimmer beneath the insect.' },
  },
  variants: {
    damselfly: {
      about: 'A smaller, slender blue damselfly sways slowly with narrow wings and only two rings spreading on the water.',
      colors: ['#3ad0ff', '#123f6e', '#d8fbff'],
      params: { span: 0.45, breadth: 0.68, beat: 3, sway: 0.12, bank: 0.15, height: 0.74, rings: 2, ripple: 0.95, glints: 5, reflection: 0.8 },
      speed: 0.8,
    },
    hawker: {
      about: 'A large fast-flying green dragonfly beats hard, sweeps wider above a broad rippled patch and throws many glints.',
      colors: ['#9de23f', '#1e4a14', '#f7ffa0'],
      params: { span: 0.76, breadth: 1.3, beat: 7.6, sway: 0.38, bank: 0.44, height: 1.08, rings: 5, ripple: 1.55, glints: 18, reflection: 1.35 },
      speed: 1.1,
    },
    moonlit: {
      about: 'A pale silver dragonfly hangs almost still over dark water as the reflection and many glints shimmer beneath it.',
      colors: ['#cfe6ff', '#253a66', '#ffffff'],
      params: { span: 0.62, breadth: 1.1, beat: 2.8, sway: 0.13, bank: 0.12, height: 0.95, rings: 4, ripple: 1.45, glints: 17, reflection: 1.4 },
      speed: 0.75,
    },
    waterOnly: {
      about: 'The shimmering water, ripples and glints alone, for a pond that your own dragonfly art hovers over.',
      objects: false,
      params: { rings: 4, ripple: 1.4, glints: 14, reflection: 1.25 },
    },
  },
  build(fx) { hover(fx, false); },
  reduced(fx) { hover(fx, true); },
});
