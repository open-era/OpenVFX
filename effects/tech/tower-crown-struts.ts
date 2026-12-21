import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { crownStruts } from '../../shapes/tower-crown-struts.ts';

type Params = 'span' | 'spread' | 'rise' | 'strutWidth' | 'pulseSpeed' | 'beads' | 'pulseWidth' | 'sparkRate';

/** One seamless cycle: 2 s is a whole number of drawings in toon (30) and pixel (24). */
const PERIOD = 2;
/** How long the crown powers down after stop(). */
const RELEASE = 0.6;
// Tower neck bottom is at local uv.y = -0.74; lift default crown so it stands flush on z = 0 in 3D.
const BASE_LIFT = 0.74 * 1.8;

const CROWN_PROFILE: readonly [number, number][] = [
  [0, -0.74],
  [0.40, -0.74],
  [0.50, -0.52],
  [0.44, -0.52],
  [0.68, -0.38],
  [0.70, -0.38],
  [0.70, -0.268],
  [0, -0.268],
];

const LIP_PROFILE: readonly [number, number][] = [
  [0.718, -0.305],
  [0.718, -0.278],
];

/** Eight battlement merlon blocks arrayed radially around the tower crown deck rim. */
function merlonRing(
  count: number,
  rIn: number,
  rOut: number,
  z0: number,
  z1: number,
  halfW: number,
): { kind: 'custom'; positions: number[]; indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * TAU + TAU / (count * 2);
    const nx = Math.cos(a);
    const ny = Math.sin(a);
    const tx = -ny;
    const ty = nx;
    const base = i * 8;
    for (const sz of [z0, z1]) {
      positions.push(
        rIn * nx - halfW * tx, rIn * ny - halfW * ty, sz,
        rOut * nx - halfW * tx, rOut * ny - halfW * ty, sz,
        rOut * nx + halfW * tx, rOut * ny + halfW * ty, sz,
        rIn * nx + halfW * tx, rIn * ny + halfW * ty, sz,
      );
    }
    indices.push(
      base, base + 3, base + 2, base, base + 2, base + 1,
      base + 4, base + 5, base + 6, base + 4, base + 6, base + 7,
      base + 1, base + 2, base + 6, base + 1, base + 6, base + 5,
      base, base + 4, base + 7, base, base + 7, base + 3,
      base + 3, base + 7, base + 6, base + 3, base + 6, base + 2,
      base, base + 1, base + 5, base, base + 5, base + 4,
    );
  }
  return { kind: 'custom', positions, indices };
}

const MERLONS = merlonRing(8, 0.56, 0.69, -0.30, -0.15, 0.095);

/** Shared builder for the active and reduced-motion (calm) versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const span = fx.p.span;
  const spread = fx.p.spread;
  const rise = fx.p.rise;
  const strutWidth = fx.p.strutWidth;
  const speed = Math.round(fx.p.pulseSpeed);
  const beads = Math.round(fx.p.beads);
  const pulseWidth = fx.p.pulseWidth;
  const sparkRate = fx.p.sparkRate;

  const flat = fx.look.solid > 0;
  const phase0 = fx.rand.next();
  const phase = (u: number): number => phase0 + u * (calm ? 0 : speed);
  const layout = { spread, rise, strutWidth, phase, beads, pulseWidth };
  const closeShape = { size: keys([0, 1], [0.26, 0.96], [0.78, 0], [1, 0]) };
  const lift = 0.74 * span;
  const gemY = lift + (-0.28 + 0.91 * rise) * span;

  // Solid 3D round tower crown, deck lip trim and 8 battlement merlons standing flush on z = 0.
  fx.mesh({
    name: 'crown', pos: [0, 0, lift], size: span,
    geometry: { kind: 'lathe', profile: CROWN_PROFILE, segments: 16 },
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.36, emissive: 0.24,
    close: closeShape,
    fallback: 'none',
  });
  fx.mesh({
    name: 'crown', pos: [0, 0, lift], size: span,
    geometry: { kind: 'lathe', profile: LIP_PROFILE, segments: 16 },
    color: 'accent', color2: 'core', color3: 'primary',
    rim: 0.45, emissive: 0.48,
    close: closeShape,
    fallback: 'none',
  });
  fx.mesh({
    name: 'crown', pos: [0, 0, lift], size: span,
    geometry: MERLONS,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.34, emissive: 0.28,
    close: closeShape,
    fallback: 'none',
  });

  // Crossed perpendicular truss planes form a 4-sided 3D space-frame rising from the deck.
  fx.shape(crownStruts, {
    name: 'struts', facing: 'upright', pos: [0, lift, 0], size: [span, span],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: flat ? 0 : 0.16,
    p: { ...layout, pass: 1 },
    close: closeShape,
  });
  fx.shape(crownStruts, {
    name: 'struts', facing: [1, 0, 0], pos: [0, lift, 0], size: [span, span],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: flat ? 0 : 0.14,
    p: { ...layout, pass: 1 },
    close: closeShape,
  });
  fx.shape(crownStruts, {
    name: 'pulses', facing: 'upright', pos: [0, lift, 0], size: [span, span],
    color: 'core', color2: 'accent', color3: 'primary',
    glow: flat ? 0.2 : 0.75,
    p: { ...layout, pass: 2 },
    close: closeShape,
  });
  fx.shape(crownStruts, {
    name: 'pulses', facing: [1, 0, 0], pos: [0, lift, 0], size: [span, span],
    color: 'core', color2: 'accent', color3: 'primary',
    glow: flat ? 0.15 : 0.52,
    p: { ...layout, pass: 2 },
    close: closeShape,
  });
  fx.shape(crownStruts, {
    name: 'beacon', facing: 'upright', pos: [0, lift, 0], size: [span, span],
    color: 'core', color2: 'accent', color3: 'primary',
    glow: flat ? 0.2 : 0.8,
    p: { ...layout, pass: 3 },
    close: closeShape,
  });
  fx.shape(crownStruts, {
    name: 'beacon', facing: [1, 0, 0], pos: [0, lift, 0], size: [span, span],
    color: 'core', color2: 'accent', color3: 'primary',
    glow: flat ? 0.15 : 0.52,
    p: { ...layout, pass: 3 },
    close: closeShape,
  });

  // Pulse of real light at the beacon gem for hosts that light the scene.
  fx.light({
    name: 'beacon', pos: [0, gemY], color: 'core', radius: 1.3 * span,
    intensity: (u) => {
      const w = Math.pow(Math.max(0, Math.cos(TAU * (phase(u) - beads))), 6);
      return calm ? 0.55 : 0.28 + 0.85 * w;
    },
    close: { alpha: keys([0, 1], [0.5, 1], [0.85, 0], [1, 0]) },
  });

  if (sparkRate > 0 && !calm) {
    const n = fx.intensity;
    const k = span / 1.8;
    const sizeClose = { size: keys([0, 1], [0.3, 0]) };
    // Buoyant energy motes shaken off the joints.
    fx.sprites({
      name: 'sparks', sprite: 'mote', rate: sparkRate * n * 0.7,
      life: [0.5, 1],
      from: { shape: 'box', w: 0.92 * span, h: 0.78 * span, at: [0, lift + 0.18 * span] },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.92 * span,
      dir: Math.PI / 2, spread: 0.7,
      speed: [0.18 * k, 0.48 * k], drag: 1.4, gravity: -0.5,
      size: [0.05 * k, 0.085 * k],
      sizeOver: keys([0, 0.2], [0.3, 1], [0.75, 0.7], [1, 0]),
      alphaOver: fade(0.15, 0.45),
      color: ['core', 'accent', 'primary'], glow: flat ? 0.2 : 0.85,
      close: sizeClose,
    });
    // Heavier spark glints knocked loose by the surging braces.
    fx.sprites({
      name: 'sparks', sprite: 'spark', rate: sparkRate * n * 0.35,
      life: [0.25, 0.5],
      from: { shape: 'box', w: 0.9 * span, h: 0.5 * span, at: [0, lift + 0.12 * span] },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.9 * span,
      dir: Math.PI / 2, spread: 1.2,
      speed: [0.45 * k, 0.95 * k], drag: 1.2, gravity: 2.4,
      size: [0.045 * k, 0.08 * k],
      aspect: flat ? [1, 1.2] : [1.8, 3.0],
      sizeOver: keys([0, 0.25], [0.3, 1], [0.75, 0.65], [1, 0]),
      alphaOver: fade(0.1, 0.4),
      color: ['core', 'accent', 'primary'], glow: flat ? 0.2 : 0.88,
      close: sizeClose,
    });
  }

  fx.sound('hum', { loop: true, volume: 0.32 });
  fx.sound('charge', { loop: true, volume: 0.14, pitch: 1.1 });
  if (!calm) fx.feel({ shake: 0.015 });
}

export default defineEffect({
  id: 'tech.tower-crown-struts',
  title: 'Tower crown struts',
  category: 'tech',
  use: 'Place on the crown of a tower or relay mast to show its structural braces and beacon pulsing with live power.',
  find: {
    en: ['pulsing tower top struts', 'tower crown struts', 'pulsing structural braces', 'tower top braces', 'pulsing crown truss', 'tower crown pulse'],
    zh: ['塔顶脉动支撑架', '塔冠发光支撑', '脉动钢结构支撑', '塔顶桁架脉冲'],
  },
  events: ['charge.gather'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.55,
  center: [0, 0.08 + BASE_LIFT],
  extentMax: 2.12,
  kind: 'pathpulse',
  objects: ['crown', 'struts'],
  params: {
    span: { default: 1.8, min: 1.4, max: 2.2, about: 'Overall width of the tower crown in effect units.' },
    spread: { default: 1, min: 0.85, max: 1.12, about: 'How far the outer braces flare away from the mast.' },
    rise: { default: 1, min: 0.8, max: 1.12, about: 'How tall the struts and beacon rise above the parapet.' },
    strutWidth: { default: 1, min: 0.7, max: 1.35, about: 'Thickness of the braces, collars and joint plates.' },
    pulseSpeed: { default: 2, min: 1, max: 4, about: 'Pulses climbing the struts in each two second cycle, rounded to a whole number.' },
    beads: { default: 1, min: 1, max: 3, about: 'Bright pulse beads travelling along each brace at once, rounded to a whole number.' },
    pulseWidth: { default: 1, min: 0.6, max: 1.6, about: 'Length of each pulse bead along the braces.' },
    sparkRate: { default: 14, min: 0, max: 32, about: 'Energy glints rising and falling off the crown per second; 0 for none.' },
  },
  variants: {
    beaconFlare: {
      about: 'A bright cyan crown surging with three fast pulses at once and a dense shower of sparks.',
      colors: ['#61f6ff', '#1a6ea8', '#fff2a6', '#ffffff'],
      params: { pulseSpeed: 3, beads: 3, pulseWidth: 1.35, strutWidth: 1.12, sparkRate: 28 },
    },
    siegeAmber: {
      about: 'A heavy warm amber crown with slow wide pulses and a stout, low braced silhouette.',
      colors: ['#ffb347', '#7a3a12', '#ffe49a', '#fff3d0'],
      params: { pulseSpeed: 1, beads: 1, pulseWidth: 1.5, strutWidth: 1.3, rise: 0.9, spread: 1.08, sparkRate: 8 },
    },
    slenderSpire: {
      about: 'A narrow, tall teal crown with thin braces and one slender pulse at a time, without sparks.',
      colors: ['#7dffb0', '#1f6b4a', '#e8ffcf', '#ffffff'],
      params: { span: 1.5, spread: 0.88, rise: 1.1, strutWidth: 0.74, pulseSpeed: 1, beads: 1, pulseWidth: 0.7, sparkRate: 0 },
      parts: { sparks: { off: true } },
    },
    overcharge: {
      about: 'A crimson alert crown hammered by rapid double pulses, thick bars and a storm of sparks.',
      colors: ['#ff4a7a', '#6b1240', '#ffd166', '#ffffff'],
      params: { pulseSpeed: 4, beads: 2, pulseWidth: 1.2, strutWidth: 1.3, spread: 1.1, rise: 1.05, sparkRate: 30 },
      intensity: 1.15,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
