import { defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { tileCastShadow, tileSlab } from '../../shapes/bouncing-tile-flicker.ts';

type Params =
  | 'tileSize'
  | 'bounceHeight'
  | 'bounces'
  | 'flicker'
  | 'flickerRate'
  | 'lightAngle'
  | 'softness'
  | 'rock'
  | 'dust';

// 2.0 s: a whole number of drawings in the stepped themes (30 at 15 fps toon, 24 at 12 fps pixel) and each
// bounce lasts 2 s, 1 s or 2/3 s, all whole multiples of 1/3 s. Particle lives stay under the shortest bounce.
const DURATION = 2;
const RELEASE = 0.45;

/** Shared builder for the normal play and the calm reduced-motion one. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  const S = p.tileSize * (0.9 + 0.1 * k);
  const hopH = p.bounceHeight * (calm ? 0.18 : 1) * (0.9 + 0.1 * k);
  const cycles = Math.max(1, Math.min(3, Math.round(p.bounces)));
  const sub = DURATION / cycles;
  const flickAmt = calm ? p.flicker * 0.25 : p.flicker;
  const beats = Math.max(1, Math.round(p.flickerRate)) * cycles;
  const lightA = p.lightAngle;
  const castX = Math.sin(lightA);
  const rock = calm ? p.rock * 0.15 : p.rock;
  const softness = Math.max(0, Math.min(1, p.softness));
  const dustN = Math.max(0, Math.round(p.dust));
  // Flat themes use the theme's real shadow role; soft themes darken the secondary light so it reads on dark.
  // Once recoloured, the shadow body follows the game's colours like every other painted part.
  const shade: Role = fx.recoloured() || fx.recoloured('shadow', true) ? 'secondary' : flat ? 'dark' : 'secondary';

  // Per-play seeded phases: every play flickers differently while the loop stays seamless.
  const ph1 = fx.rand.range(0, TAU);
  const ph2 = fx.rand.range(0, TAU);
  const ph3 = fx.rand.range(0, TAU);
  const ph4 = fx.rand.range(0, TAU);
  const ph5 = fx.rand.range(0, TAU);

  // Flicker wave over loop time u: whole harmonics of `beats` keep u=0 and u=1 identical.
  const wobble = (u: number): number => {
    const t = TAU * beats * u;
    const v = 0.52 * Math.sin(t + ph1) + 0.3 * Math.sin(2 * t + ph2) + 0.18 * Math.sin(3 * t + ph3);
    return 0.5 + 0.5 * v;
  };
  const sway = (u: number): number => {
    const t = TAU * beats * u;
    return 0.62 * Math.sin(2 * t + ph4) + 0.38 * Math.sin(3 * t + ph5);
  };
  // Lamp strength 0.18..1. It stays under 1 while the lamp flickers, so the flicker always reads.
  const lamp = (u: number): number => {
    if (flickAmt <= 0) return 1;
    const w = calm ? 0.5 + 0.5 * Math.sin(TAU * u + ph1) : wobble(u);
    return 1 - flickAmt * (0.26 + 0.56 * (1 - w));
  };

  // One bounce: parabolic height over the bounce phase, a short squash at each touchdown, and a rock in the air.
  const phase = (u: number): number => {
    const t = u * cycles;
    return t - Math.floor(t);
  };
  const height = (u: number): number => {
    if (calm) return 0.34 + 0.05 * Math.sin(TAU * u + ph1);
    const f = phase(u);
    return 4 * f * (1 - f);
  };
  const squash = (u: number): number => {
    if (calm) return 0;
    const f = phase(u);
    const d = Math.min(f, 1 - f);
    return Math.pow(Math.max(0, 1 - d / 0.14), 2);
  };
  const tilt = (u: number): number => {
    if (calm) return 0.02 * Math.sin(TAU * u + ph1);
    return rock * Math.sin(TAU * phase(u));
  };

  // Release curves: standing parts shrink and fade to nothing so no flat-theme ghost is left behind.
  const standClose = {
    size: keys([0, 1], [0.28, 0]),
    alpha: flat ? keys([0, 1], [0.24, 1]) : keys([0, 1], [0.26, 0]),
  };
  const ringClose = {
    size: keys([0, 1], [0.3, 0]),
    alpha: flat ? keys([0, 1], [0.24, 1]) : keys([0, 1], [0.28, 0]),
  };

  // Floor layers first, then the upright tile in front of its own shadow, then dust and the lamp.
  // ---- 1. The cast shadow on the floor: sheared by the lamp, sliding out and shrinking as the tile rises,
  // and flickering in weight, width and skew with the lamp.
  const shadowX = (u: number): number => {
    const h = height(u);
    const jitter = flickAmt * sway(u) * 0.12;
    return castX * S * (0.12 + 0.88 * h) * 1.0 + jitter * S;
  };
  const shadowScale = (u: number): number => {
    const h = height(u);
    return 1 - 0.2 * h + flickAmt * 0.025 * sway(u);
  };
  fx.shape(tileCastShadow, {
    name: 'shadow',
    space: 'ground',
    pos: (u): [number, number] => [shadowX(u), -0.08 * S * height(u)],
    size: [(u) => shadowScale(u) * S * 1.2, (u) => shadowScale(u) * S * 0.86],
    color: shade,
    color2: 'accent',
    color3: 'primary',
    alpha: flat ? 1 : 0.96,
    glow: soft ? 0.12 : 0,
    close: standClose,
    p: {
      solid: flat ? 1 : 0,
      height,
      flick: lamp,
      soft: softness,
      skew: (u) => castX * 0.9 + flickAmt * sway(u) * 0.4,
    },
  });

  // ---- 2. Touchdown ripple on the floor: a bright expanding ring with a thinner echo inside it.
  fx.shape(ring, {
    name: 'touchRing',
    space: 'ground',
    dur: sub,
    size: [S * 0.98, S * 0.64],
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.45 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.14, 0.9], [0.7, 0]),
    p: {
      radius: (u) => (calm ? 0.58 + 0.06 * Math.sin(TAU * u + ph2) : 0.32 + 0.62 * ease.outCubic(u)),
      width: (u) => (calm ? 0.06 : 0.15 * Math.sin(Math.PI * Math.min(1, u / 0.9))),
    },
    close: ringClose,
  });
  fx.shape(ring, {
    name: 'touchRing',
    space: 'ground',
    dur: sub,
    size: [S * 0.84, S * 0.56],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.3 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.12, 0.75], [0.6, 0]),
    p: {
      radius: (u) => (calm ? 0.5 : 0.22 + 0.68 * ease.outCubic(u)),
      width: (u) => (calm ? 0.045 : 0.09 * Math.sin(Math.PI * Math.min(1, u / 0.82))),
    },
    close: ringClose,
  });

  // ---- 3. The tile slab: upright plate above the floor, squashing on touchdown and rocking while airborne.
  const halfW = (u: number): number => S * (1 + 0.12 * squash(u));
  const halfH = (u: number): number => S * (1 - 0.17 * squash(u));
  const glint = (u: number): number => {
    if (calm) return 0.2 * Math.sin(TAU * u + ph2);
    return -1.6 + 3.2 * phase(u);
  };
  fx.shape(tileSlab, {
    name: 'tile',
    pos: (u): [number, number] => [0, 0.76 * halfH(u) + hopH * height(u)],
    size: [halfW, halfH],
    rot: tilt,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.3 : 0,
      close: standClose,
      p: {
        thick: 0.85,
        round: 0.28,
        panel: 0.6,
        glint,
        flick: lamp,
        solid: flat ? 1 : 0,
      },
    });

  // ---- 4. Dust puffs kicked up in 3D from the floor line at each touchdown.
  if (dustN > 0) {
    fx.field({
      name: 'dust',
      sprite: 'puff',
      dur: sub,
      count: Math.max(1, Math.round(dustN * fx.intensity)),
      life: [0.2, 0.38],
      size: [0.05, 0.1],
      sizeOver: fall(0.3),
      from3d: { shape: 'box', w: S * 1.5, h: 0.04, d: S * 0.7, at: [0, 0.05, 0] },
      dir: Math.PI / 2,
      spread: calm ? 1.4 : 2.1,
      tilt: calm ? 0.1 : 0.28,
      speed: calm ? [0.2, 0.6] : [0.45, 1.5],
      gravity: 1.2,
      drag: 2.6,
      color: ['core', 'accent', 'secondary'],
      alphaOver: keys([0, 0], [0.16, 1], [0.55, 1], [1, 0]),
      glow: soft ? 0.2 : 0,
      close: { size: keys([0, 1], [0.2, 0]) },
    });
  }

  // ---- 5. The flickering lamp: lights the scene in hosts that model lighting, silent elsewhere.
  fx.light({
    name: 'tile',
    color: 'primary',
    intensity: (u) => 0.55 * lamp(u),
    radius: 3.2 * S,
    pos: [-castX * 1.9 * S, 1.3 * S + 0.35 * hopH],
  });

  fx.sound('tick', { volume: 0.32, pitch: 1.18 });
}

export default defineEffect({
  id: 'shadow.bouncing-tile-flicker',
  title: 'Bouncing tile with flickering shadow',
  category: 'shadow',
  use: 'Play on a selected menu tile or tile button that hops in place while its floor shadow stretches and flickers under an unsteady lamp.',
  find: {
    en: ['bouncing tile with flickering shadow', 'tile bounce shadow flicker', 'ui tile bouncing shadow', 'bouncing menu tile with cast shadow', 'flickering tile shadow'],
    zh: ['弹跳方块与闪烁影子', '方块弹跳闪烁阴影', '跳动砖块闪烁投影'],
  },
  events: ['ui.target'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  attack: 0.15,
  extent: 1.75,
  extentMax: 2.55,
  center: [0, 0.9],
  kind: 'shadow',
  objects: ['tile'],
  params: {
    tileSize: { default: 0.9, min: 0.6, max: 1.25, about: 'Half-size of the square tile in effect units.' },
    bounceHeight: { default: 0.95, min: 0.3, max: 1.25, about: 'Height of each bounce at its highest point.' },
    bounces: { default: 2, min: 1, max: 3, about: 'Bounces in one two-second loop.' },
    flicker: { default: 0.62, min: 0, max: 1, about: 'Strength of the lamp flicker on the shadow and tile highlights; 0 leaves a steady shadow.' },
    flickerRate: { default: 2, min: 1, max: 5, about: 'Flicker beats through each bounce.' },
    lightAngle: { default: 0.62, min: -1.2, max: 1.2, about: 'Angle of the flickering lamp to the left of the tile in radians; the shadow falls to the right.' },
    softness: { default: 0.55, min: 0.15, max: 1, about: 'Softness of the cast shadow edge from crisp to wide and feathered.' },
    rock: { default: 0.14, min: 0, max: 0.32, about: 'Tilt in radians the tile rocks through while airborne; 0 keeps it upright.' },
    dust: { default: 9, min: 0, max: 20, about: 'Dust puffs kicked up at each touchdown; 0 for none.' },
  },
  variants: {
    heavy: {
      about: 'A big slow tile lands once with a broad soft shadow that flickers like a failing lamp.',
      params: { bounces: 1, bounceHeight: 0.62, tileSize: 1.05, softness: 0.85, flicker: 0.82, flickerRate: 1, rock: 0.06, dust: 16 },
      speed: 0.85,
    },
    candle: {
      about: 'A quick small tile hops under a wild warm candle flame that makes the shadow dance.',
      colors: ['#ffb347', '#7a3b1f', '#ffe3a8'],
      params: { bounces: 3, bounceHeight: 0.6, tileSize: 0.78, flicker: 1, flickerRate: 4, lightAngle: -0.95, softness: 0.3, rock: 0.24, dust: 5 },
      speed: 1.1,
    },
    mini: {
      about: 'A tiny tile hops lightly with a neat little shadow and no dust.',
      params: { tileSize: 0.6, bounceHeight: 0.38, bounces: 3, flicker: 0.35, softness: 0.4, rock: 0.08, dust: 0 },
      scale: 0.9,
    },
    tall: {
      about: 'A tall tile springs high once, its shadow stretching out and thinning at the top.',
      params: { bounces: 1, bounceHeight: 1.2, tileSize: 1.1, flicker: 0.45, flickerRate: 2, lightAngle: 0.95, softness: 0.7, rock: 0.18, dust: 14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
