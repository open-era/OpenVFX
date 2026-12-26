import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { hexRipple } from '../../shapes/hex-ripple.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'rippleSize' | 'cellSize' | 'ringGap' | 'curve' | 'flareSize' | 'sparks' | 'sparkSpeed' | 'bandWidth';

/** Shared builder for normal and reduced-motion (`calm`) playback so both stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.rippleSize;
  const k = Math.sqrt(fx.intensity);
  const curve = fx.p.curve;
  const flareS = fx.p.flareSize;
  const spSpd = fx.p.sparkSpeed * (calm ? 0.65 : 1);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0 ? 1.3 : 1;
  // Slightly foreshorten the shield patch horizontally as curvature increases, facing the +x blow.
  const squashX = Math.max(0.68, 1 - 0.18 * Math.min(curve, 1.4));

  // 1. Hexagonal cell-by-cell surface ripple: two expanding rings light up hex tiles across the curved shield,
  // dimming (soft) or snapping cleanly off tile-by-tile (flat/pixel) by 0.45 s.
  const quadR = R * 1.16 * k;
  const density = (4.3 / fx.p.cellSize) * (fx.look.theme.pixel > 0 ? 0.8 : 1);
  const band = 0.14 * fx.p.bandWidth;
  const gapDelay = 0.14 + fx.p.ringGap * 0.34;
  fx.shape(hexRipple, {
    name: 'hexGrid', dur: 0.45, size: [quadR * squashX, quadR], facing: 'upright', pos: [0, 0, 0],
    color: 'primary', color2: 'core', color3: 'accent', glow: flat ? 0.2 : 0.92,
    alpha: flat ? 1 : keys([0, 0.95], [0.72, 0.88], [1, 0]),
    p: {
      wave1: calm ? ramp(0.08, 0.68, ease.outCubic) : ramp(0.02, 0.76, ease.outCubic),
      w1: keys([0, 1], [0.48, 0.9], [0.88, 0.22], [0.98, 0]),
      wave2: (u) => {
        if (u <= gapDelay) return 0;
        const t = (u - gapDelay) / Math.max(1 - gapDelay, 0.1);
        return ease.outCubic(t) * 0.72;
      },
      w2: keys([0, 0], [gapDelay, 0], [Math.min(0.84, gapDelay + 0.14), 1], [0.94, 0]),
      band,
      density,
      curve,
      solid: flat ? 1 : 0,
    },
  });

  // 2. Twin energy shock rings riding the crests of the two cell ripples, stepped forward along the curved surface in 3D.
  const ringQuad = R * 1.04 * k;
  const ring2At = 0.06 + fx.p.ringGap * 0.16;
  const ringSpecs = [
    { at: 0.01, dur: 0.27, color: 'primary' as const, wStart: 0.09, alphaPeak: 0.84, z: 0.06 * R },
    { at: ring2At, dur: Math.max(0.18, 0.41 - ring2At), color: 'accent' as const, wStart: 0.072, alphaPeak: 0.7, z: 0.12 * R },
  ];
  for (const rs of ringSpecs) {
    if (flat) {
      fx.shape(solidRing, {
        name: 'rings', at: rs.at, dur: rs.dur, size: [ringQuad * squashX, ringQuad],
        facing: 'upright', pos: [0, 0, rs.z],
        color: rs.color, color2: 'core', glow: 0,
        p: {
          radius: ramp(0.12, 0.78, ease.outCubic),
          width: keys([0, rs.wStart * pix], [0.62, rs.wStart * 0.55 * pix], [0.76, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'rings', at: rs.at, dur: rs.dur, size: [ringQuad * squashX, ringQuad],
        facing: 'upright', pos: [0, 0, rs.z],
        color: rs.color, color2: 'core', glow: 0.9,
        alpha: keys([0, 0.25], [0.16, rs.alphaPeak], [1, 0]),
        p: {
          radius: ramp(0.12, 0.78, ease.outCubic),
          width: ramp(rs.wStart, 0.015, ease.out),
          bloom: 1.05,
        },
      });
    }
  }

  // 3. Contact flare: bright pop right where the blow meets the shield surface.
  if (soft) {
    fx.shape(glow, {
      name: 'flare', dur: 0.15, pos: [0, 0, 0.1 * R], size: ramp(0.35 * flareS * k, 0.82 * flareS * k, ease.outCubic),
      color: 'primary', color2: 'core', glow: 1,
      alpha: ramp(calm ? 0.55 : 0.92, 0, ease.out),
      p: { power: 1.75 },
    });
  }
  fx.sprites({
    name: 'flare', sprite: 'flare', count: 1, life: 0.14,
    depthOffset: 0.12 * R,
    size: 0.36 * flareS * k * (flat ? 1.15 : 1), rot: fx.rand.angle(),
    sizeOver: keys([0, 0.55], [0.22, 1], [0.82, 0.25], [1, 0]),
    alphaOver: flat ? 1 : fall(0.25, ease.out),
    color: ['core', 'primary', 'accent'], glow: 1,
  });

  // 4. Glancing sparks: ricochet sideways and back off the curved shield face in a 3D cone, falling under real gravity.
  if (fx.p.sparks >= 1) {
    fx.sprites({
      name: 'sparks', at: 0.01, sprite: 'spark', count: fx.p.sparks * fx.intensity, emit: 0.025,
      life: [0.18, 0.36], from: { shape: 'point', at: [-0.14, 0] },
      depthOffset: (p) => (p.r[3] - 0.5) * 2.2 * R * (0.18 + 0.82 * p.u),
      dir: Math.PI, spread: 2.15, speed: [spSpd * 0.55, spSpd], drag: 4.3, gravity: 6.5,
      size: [0.062, 0.098], aspect: [2.8, 5.5],
      sizeOver: fall(0.35), alphaOver: fall(0.45),
      color: ['core', 'primary', 'accent'], glow: 1,
    });
  }

  // 5. Impact light, subtle deflection feel and dull energy thud.
  fx.light({ name: 'light', dur: 0.28, color: 'primary', intensity: ramp(1.6, 0, ease.outCubic), radius: 2.8 * R });
  fx.feel(calm ? { hitstop: 25 } : { shake: 0.14, hitstop: 30, zoom: 0.02 });
  fx.sound('shield', { volume: 0.72, pitch: 0.78 });
  fx.sound('heavy', { volume: 0.42, pitch: 1.25 });
}

export default defineEffect({
  id: 'shield.hit-ripple',
  title: 'Shield hit',
  category: 'shield',
  kind: 'rings',
  objects: [],
  use: 'An attack hits an energy shield or bubble barrier and is absorbed. Place it at the contact point on the shield surface, pointing along the direction of the blow (+x).',
  find: {
    en: ['shield hit', 'shield ripple', 'shield bubble hit', 'shield bubble hit ripple', 'energy shield bubble hit', 'hex ripple', 'energy shield impact', 'barrier hit', 'deflect', 'forcefield hit', 'absorb hit'],
    zh: ['护盾受击', '护盾波纹', '六边形波纹', '能量盾命中', '屏障吸收', '护盾涟漪'],
  },
  events: ['shield.hit'],
  timing: 'once',
  duration: 0.5,
  extent: 1.85,
  // At rippleSize 2.3 the hexGrid quad half-size is 2.67 units; with sparkSpeed 15 glancing sparks reach ~2.9 units.
  extentMax: 3.1,
  source: 'energy-weapons/ripple-from-the-strike',
  params: {
    rippleSize: { default: 1.5, min: 0.7, max: 2.3, about: 'Radius of the hexagonal ripple patch across the shield surface, in units.' },
    cellSize: { default: 1, min: 0.55, max: 1.8, about: 'Size of each hexagon cell: 0.55 is a fine honeycomb, 1.8 large armoured tiles.' },
    ringGap: { default: 0.38, min: 0.18, max: 0.65, about: 'Spacing between the first and second ripple rings across the cells.' },
    curve: { default: 0.7, min: 0, max: 1.4, about: 'Curvature of the shield surface receiving the blow: 0 is a flat barrier, 1.4 a tight curved dome.' },
    flareSize: { default: 1, min: 0.45, max: 1.8, about: 'Size of the bright impact flare that pops at the contact point.' },
    sparks: { default: 8, min: 0, max: 22, about: 'How many glancing sparks ricochet off the shield surface; 0 for none.' },
    sparkSpeed: { default: 10.5, min: 4.5, max: 15, about: 'Speed of the glancing sparks in units per second; faster sparks fly further.' },
    bandWidth: { default: 1, min: 0.55, max: 1.8, about: 'Width of the lit ripple bands: 0.55 lights a thin ring of cells, 1.8 a broad glowing wave.' },
  },
  variants: {
    heavy: {
      about: 'A heavy kinetic deflection: a wide ripple across large armoured tiles, fast glancing sparks and a harder jolt.',
      params: { rippleSize: 2.05, cellSize: 1.45, sparks: 18, sparkSpeed: 13.5, bandWidth: 1.35 },
      shake: 1.8,
      hitstop: 1.6,
    },
    aegis: {
      about: 'A golden divine barrier: a flat radiant gold-and-amber ward with fine honeycomb cells and a broad bright wave.',
      colors: ['#ffd95c', '#ff9922', '#fff7d4'],
      params: { curve: 0.1, cellSize: 0.65, bandWidth: 1.5, flareSize: 1.4 },
    },
    cyber: {
      about: 'A neon magenta-and-cyan firewall hit: tight crisp rings racing over fine cells with no glancing sparks.',
      colors: ['#ff3b9a', '#6b2cff', '#5cf2ff'],
      parts: { sparks: { off: true } },
      params: { cellSize: 0.6, bandWidth: 0.6, ringGap: 0.55 },
    },
    graze: {
      about: 'A light glancing tap: a quick compact ripple with only a few slow sparks and no extra shock rings.',
      speed: 1.25,
      parts: { rings: { off: true } },
      params: { rippleSize: 0.9, flareSize: 0.6, sparks: 4, sparkSpeed: 5.5 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
