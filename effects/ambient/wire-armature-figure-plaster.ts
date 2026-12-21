import { defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import {
  armaturePlinth,
  plasterWrap,
  wireArmature,
} from '../../shapes/ambient-wire-armature-figure-plaster.ts';

type Params =
  | 'bendAngle'
  | 'wireGauge'
  | 'springBack'
  | 'figureHeight'
  | 'plasterMass'
  | 'shimmerSpread'
  | 'glints'
  | 'flecks';

const DURATION = 1.4;

function spineXJS(y: number, bend: number): number {
  const s = Math.max(0, Math.min(1, (y + 0.68) / 1.32));
  const sCurve = Math.sin(s * Math.PI * 1.45) * 0.145 - Math.sin(s * Math.PI * 0.65) * 0.045;
  return sCurve * bend;
}

/** Spine bend over effect progress u (0..1): starts stiff & straight, flexes decisively with damped spring-back. */
function bendAt(u: number, angle: number, spring: number, calm: boolean): number {
  if (calm) {
    const t = Math.min(1, u / 0.36);
    return angle * (0.14 + 0.86 * ease.outCubic(t));
  }
  if (u < 0.05) return angle * 0.08;
  const t = Math.min(1, (u - 0.05) / 0.45);
  const base = ease.outCubic(t);
  const osc = Math.exp(-t * 4.1) * Math.sin(t * Math.PI * 2.5) * 0.36 * spring;
  return angle * (0.08 + 0.92 * base + osc);
}

/** Smooth scale envelope for solid shapes over a one-shot duration: crisp open, full hold, clean zero exit by 0.91. */
function figureScale(u: number, flat: boolean): number {
  if (u < 0.08) return 0.55 + 0.45 * ease.outCubic(u / 0.08);
  if (u <= 0.72) return 1;
  const t = Math.min(1, (u - 0.72) / 0.19);
  const v = (1 - t) * (1 - t);
  return flat && v < 0.24 ? 0 : v;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { bendAngle, wireGauge: gauge, springBack: spring, figureHeight: H,
    plasterMass: mass, shimmerSpread: shimSpread, glints, flecks } = fx.p as Record<Params, number>;
  const reach = fx.rand.range(0.32, 0.43);
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const hot: Role = fx.look.backdrop === 'light' ? 'accent' : 'core';

  const plinthY = 0.052 * H;
  const centerY = plinthY + 0.74 * H;
  const shapeAlpha = flat ? 1 : fade(0.06, 0.22);
  const plantedPos = (u: number, depth = 0): [number, number, number] => [
    0,
    plinthY + (centerY - plinthY) * figureScale(u, flat),
    depth * H * figureScale(u, flat),
  ];

  // Turn the bevelled plinth around its upright axis; keep the painted projection for flat hosts.
  const baseSize = (u: number) => H * 0.56 * figureScale(u, flat);
  fx.mesh({
    name: 'plinth', dur: DURATION, pos: [0, 0, plinthY], size: baseSize,
    geometry: { kind: 'lathe', segments: 32, profile: [
      [0.72, -0.09], [0.78, -0.06], [0.78, 0.012], [0.74, 0.04], [0.19, 0.04], [0.17, 0.065],
    ] },
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: shapeAlpha, emissive: soft ? 0.4 : 0.04,
    fallback: 'none',
  });
  fx.shape(armaturePlinth, {
    name: 'plinth', dur: DURATION, size: baseSize, facing: 'floor',
    pos: (u: number) => [0, plinthY + 0.068 * baseSize(u), 0],
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.24 : 0.04, alpha: shapeAlpha, p: { radius: 0.78 },
  });

  // Tilt opposite limbs about the animated shoulder and hip lines, not the quad centre.
  for (const limb of [-2, 2, -1, 1, 0]) {
    const arm = Math.abs(limb) === 1;
    const lean = Math.sign(limb) * (arm ? reach : -0.19);
    fx.shape(wireArmature, {
      name: 'armature',
      dur: DURATION,
      facing: limb === 0 ? 'upright' : [0, Math.sin(lean), Math.cos(lean)],
      pos: (u: number) => {
        const b = bendAt(u, bendAngle, spring, calm);
        const slope = (spineXJS(0.39, b) - spineXJS(0.33, b)) / 0.06;
        const pivot = arm ? 0.36 + limb * 0.27 * Math.sin(Math.max(-0.32, Math.min(0.32, -slope * 0.38))) : -0.19;
        return plantedPos(u, pivot * Math.sin(lean));
      },
      size: (u: number) => H * figureScale(u, flat),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.58 : 0.08,
      alpha: shapeAlpha,
      p: {
        bend: (u: number) => bendAt(u, bendAngle, spring, calm),
        limb, gauge,
        // Metallic bend-strain shimmer sweeps from base up through the flexed spine as the wire locks into line.
        shimPos: (u: number) => (calm ? 0.12 : -0.78 + 1.65 * ease.outCubic(Math.min(1, u / 0.62))),
        shimAmp: (u: number) => {
          if (calm) return 0.55;
          const rise = ease.outCubic(Math.min(1, u / 0.16));
          const settle = 1 - ease.in(Math.max(0, Math.min(1, (u - 0.34) / 0.42)));
          return (0.28 + 0.92 * rise * settle) * (0.7 + 0.35 * spring);
        },
        shimSpread,
      },
    });
  }

  // ---- 3. Wet plaster gauze strips wrapping around the bent wire spine & turning matte (name: 'plaster')
  const plasterStart = 0.16;
  const plasterDur = DURATION - plasterStart;
  fx.shape(plasterWrap, {
    name: 'plaster',
    at: plasterStart,
    dur: plasterDur,
    facing: 'upright',
    pos: (u: number) => {
      const globalU = (plasterStart + u * plasterDur) / DURATION;
      return plantedPos(globalU, (0.045 + 0.04 * mass) * ease.outCubic(Math.min(1, u / 0.52)));
    },
    size: (u: number) => {
      const globalU = (plasterStart + u * plasterDur) / DURATION;
      return H * figureScale(globalU, flat);
    },
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.34 : 0.04,
    alpha: flat ? 1 : fade(0.08, 0.24),
    p: {
      bend: (u: number) => {
        const globalU = (plasterStart + u * plasterDur) / DURATION;
        return bendAt(globalU, bendAngle, spring, calm);
      },
      // Strips build smoothly up the pelvis and torso from u = 0 to u = 0.55, then hold sculpted volume.
      wrap: (u: number) => ease.outCubic(Math.min(1, u / 0.52)),
      mass,
      // Wet sheen starts glossy as strips are pressed on, then dries down to matte plaster.
      sheen: (u: number) => 0.22 + 0.85 * (1 - ease.outCubic(Math.min(1, u / 0.72))),
    },
  });

  // ---- 4. Twin metallic shimmer arcs tracing the spine's bend & spring-back (name: 'shimmerArcs')
  const arcStart = 0.06;
  const arcDur = 0.72;
  const arcWidth = (0.036 + 0.024 * shimSpread) * (0.76 + 0.24 * gauge);
  const makeArcPath = (side: 1 | -1) => (s: number, u: number): [number, number, number] => {
    const globalU = (arcStart + u * arcDur) / DURATION;
    const b = bendAt(globalU, bendAngle, spring, calm);
    const yNorm = -0.58 + 1.18 * s;
    const spX = spineXJS(yNorm, b);
    const env = Math.sin(Math.PI * s);
    const swing = calm ? 0.04 : Math.sin(u * Math.PI * 2.2) * 0.055 * spring;
    const lateral = side * (0.14 + 0.14 * shimSpread + swing) * env;
    return [(spX + lateral) * H, centerY + yNorm * H, lateral * H * 0.72 * Math.cos(Math.PI * s)];
  };
  const arcWidthCurve = (scale: number) => (u: number): number => {
    const w = arcWidth * scale * fade(0.12, 0.36)(u);
    return w < 0.008 ? 0 : w;
  };

  fx.ribbon({
    name: 'shimmerArcs',
    at: arcStart,
    dur: arcDur,
    width: arcWidthCurve(1),
    taper: (s: number) => Math.pow(Math.sin(Math.PI * s), 0.75),
    segments: 34,
    color: ['accent', hot, 'primary'],
    glow: soft ? 0.92 : 0.15,
    alpha: flat ? 0.94 : fade(0.12, 0.36),
    path: makeArcPath(1),
  });
  if (!calm) {
    fx.ribbon({
      name: 'shimmerArcs',
      at: arcStart + 0.05,
      dur: arcDur - 0.08,
      width: arcWidthCurve(0.8),
      taper: (s: number) => Math.pow(Math.sin(Math.PI * s), 0.75),
      segments: 34,
      color: ['primary', 'accent', hot],
      glow: soft ? 0.85 : 0.12,
      alpha: flat ? 0.9 : fade(0.12, 0.36),
      path: makeArcPath(-1),
    });
  }

  // ---- 5. Metallic bend-catch glints flashing along the wire spine & twists (name: 'glints')
  const glintCount = Math.round(glints * k);
  const partSizeOver = pix ? keys([0, 1], [0.72, 1], [1, 0]) : fall(0.28);
  const partAlphaOver = flat ? 1 : fall(0.32);

  if (glintCount > 0) {
    fx.sprites({
      name: 'glints',
      at: 0.08,
      emit: 0.44,
      sprite: 'star',
      depthOffset: p => (p.r[3] - 0.5) * H * (0.08 + 0.48 * p.u),
      count: calm ? Math.max(2, Math.round(glintCount * 0.5)) : glintCount,
      from: {
        shape: 'line',
        from: [0, centerY - 0.52 * H],
        to: [0.12 * bendAngle * H, centerY + 0.56 * H],
      },
      dir: Math.PI / 2,
      spread: Math.PI * 1.4,
      speed: calm ? [0.25, 0.55] : [0.55 * (0.7 + 0.3 * spring), 1.35 * (0.7 + 0.3 * spring)],
      gravity: 3.2,
      drag: 2.0,
      life: [0.22, 0.44],
      size: [0.075 * (0.75 + 0.25 * shimSpread), 0.145 * (0.75 + 0.25 * shimSpread)],
      spin: calm ? [-1, 1] : [-5, 5],
      sizeOver: partSizeOver,
      alphaOver: partAlphaOver,
      color: [hot, 'accent', 'primary'],
      glow: soft ? 1 : 0.2,
    });
  }

  // ---- 6. Wet plaster flecks & galvanized wire dust dropping onto the bench (name: 'flecks')
  const fleckCount = Math.round(flecks * k);
  if (fleckCount > 0) {
    fx.sprites({
      name: 'flecks',
      at: 0.2,
      emit: 0.42,
      sprite: 'shard',
      depthOffset: p => (p.r[3] - 0.5) * H * (0.22 * mass + 0.62 * p.u),
      count: calm ? Math.max(3, Math.round(fleckCount * 0.5)) : fleckCount,
      from: {
        shape: 'box',
        w: 0.4 * H * (0.7 + 0.3 * mass),
        h: 0.62 * H,
        at: [0.04 * bendAngle * H, centerY + 0.04 * H],
      },
      dir: Math.PI * 0.5,
      spread: Math.PI * 1.15,
      speed: calm ? [0.45, 0.95] : [0.9, 2.05],
      gravity: 12.2,
      drag: 0.8,
      life: [0.24, 0.44],
      size: [0.075, 0.135],
      spin: calm ? [-2, 2] : [-8, 8],
      sizeOver: partSizeOver,
      alphaOver: partAlphaOver,
      color: ['secondary', 'primary', 'accent'],
      glow: 0.05,
    });
  }

  // ---- 7. Fine studio plaster chalk dust drifting upward off the wrap (name: 'chalkDust')
  fx.sprites({
    name: 'chalkDust',
    at: 0.22,
    emit: 0.4,
    sprite: 'mote',
    depthOffset: p => (p.r[3] - 0.5) * H * (0.3 + 0.28 * p.u),
    count: Math.max(4, Math.round((calm ? 6 : 12) * k)),
    from: {
      shape: 'box',
      w: 0.46 * H,
      h: 0.56 * H,
      at: [0, centerY + 0.02 * H],
    },
    dir: Math.PI / 2,
    spread: Math.PI * 0.5,
    speed: calm ? [0.25, 0.55] : [0.4, 0.9],
    gravity: -1.15,
    drag: 1.4,
    life: [0.28, 0.46],
    size: [0.055, 0.11],
    sizeOver: pix ? keys([0, 1], [0.7, 1], [1, 0]) : fade(0.18, 0.42),
    alphaOver: flat ? 1 : fade(0.18, 0.4),
    color: ['accent', 'primary', 'secondary'],
    glow: soft ? 0.65 : 0.08,
  });

  // ---- 8. Studio catch-light brightening on spine bend and settling softly (name: 'light')
  fx.light({
    name: 'light',
    at: 0,
    dur: DURATION * 0.88,
    pos: [0, centerY + 0.15 * H],
    color: 'accent',
    intensity: (u: number) => (0.95 * Math.sin(Math.PI * u) * (0.75 + 0.35 * shimSpread)) * k,
    radius: H * 2.1,
  });

  // ---- Sound & tactile feel (identical sound names in normal and reduced paths)
  fx.sound('whoosh', { at: 0.04, volume: 0.42, pitch: 1.12 });
  fx.sound('sparkle', { at: 0.24, volume: 0.48, pitch: 1.0 + 0.12 * spring });
  fx.sound('pop', { at: 0.48, volume: 0.44, pitch: 0.82 });
  if (!calm) {
    fx.feel({ at: 0.22, shake: 0.08 * Math.min(spring, 1.6) });
  }
}

export default defineEffect({
  id: 'ambient.wire-armature-figure-plaster',
  title: 'Wire Armature Figure Plaster',
  category: 'ambient',
  kind: 'figure',
  source: 'wire-armature-figure-plaster/wire-armature-spine-bend',
  use:
    'A stiff galvanized wire figure armature bends with metallic shimmer and spring-back into a standing spine while ' +
    'wet plaster gauze wraps around its torso and sets.',
  find: {
    en: [
      'wire armature',
      'plaster figure',
      'sculptor armature',
      'wire spine bend',
      'plaster gauze',
      'sculpture workshop',
      'maquette',
      'wire frame figure',
      'statue build',
      'galvanized wire',
    ],
    zh: ['铁丝骨架', '石膏人像', '雕塑骨架', '铁丝弯折', '石膏绷带', '雕像塑形', '雕塑工作室'],
  },
  events: ['spawn', 'respawn'],
  timing: 'once',
  duration: DURATION,
  attack: 0.14,
  elemental: true,
  extent: 2.2,
  center: [0, 1.18],
  extentMax: 3.4,
  params: {
    bendAngle: {
      default: 1,
      min: 0.25,
      max: 1.85,
      about: 'How deeply the wire armature spine curves into its standing S-posture.',
    },
    wireGauge: {
      default: 1,
      min: 0.5,
      max: 1.8,
      about: 'Thickness of the galvanized wire spine, head loop, shoulder yoke, and limb rods.',
    },
    springBack: {
      default: 1,
      min: 0.2,
      max: 2,
      about: 'How strongly the bent wire overshoots and springs back before settling into a fixed line.',
    },
    figureHeight: {
      default: 1.55,
      min: 0.95,
      max: 2.25,
      about: 'Standing height of the wire figure armature and plinth assembly, in units.',
    },
    plasterMass: {
      default: 1,
      min: 0.3,
      max: 1.75,
      about: 'Thickness and sculptural volume of the wet plaster gauze strips wrapping the bent spine.',
    },
    shimmerSpread: {
      default: 1,
      min: 0.35,
      max: 1.8,
      about: 'Width and sweep strength of the metallic bend-shimmer wave and flanking arcs.',
    },
    glints: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Bright metallic studio catches flashing along the bent wire spine; 0 for none.',
    },
    flecks: {
      default: 16,
      min: 0,
      max: 38,
      about: 'Loose plaster droplets and chalk flecks dropping toward the workbench; 0 for none.',
    },
  },
  variants: {
    galvanizedStudio: {
      about: 'Classic sculptor studio armature: cool steel-silver wire with pale wet plaster wraps and crisp studio glints.',
      colors: ['#9bb2c7', '#e5ded4', '#74e0ff'],
      params: { wireGauge: 1.05, plasterMass: 1.1, springBack: 1.15 },
    },
    copperMaquette: {
      about: 'Tall copper-wire maquette: deep dramatic S-curve bend, heavy braided wire gauge, lively spring-back and amber sheen.',
      colors: ['#e07a3c', '#5b473e', '#ffd166'],
      params: { bendAngle: 1.65, wireGauge: 1.45, springBack: 1.7, figureHeight: 1.95, glints: 20 },
    },
    bareWireStudy: {
      about: 'Minimalist thin-wire gesture sketch: slender spine with subtle curve, light plaster hints and no falling flecks.',
      colors: ['#7c92a8', '#465468', '#b8e8ff'],
      params: { bendAngle: 0.65, wireGauge: 0.6, plasterMass: 0.4, flecks: 0, glints: 6 },
      parts: { plinth: { size: 0.78 } },
    },
    chalkSculpt: {
      about: 'Heavy plaster statue build: broad wet gauze mass enveloping a stout bent frame with generous flecks and wide shimmer arcs.',
      params: { plasterMass: 1.65, figureHeight: 1.85, wireGauge: 1.25, flecks: 34 },
      parts: { shimmerArcs: { size: 1.25 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
