import { clamp01, defineEffect, ease, keys, lerp, ramp } from '../../core/index.ts';
import type { Curve, Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { fishermanFigure, harborBackdrop, harborSea, jettyPier } from '../../shapes/fisherman-scale-reveal.ts';

type Param =
  | 'figureSize'
  | 'giantScale'
  | 'separation'
  | 'rodReach'
  | 'swell'
  | 'sunSize'
  | 'planks'
  | 'postHeight'
  | 'glints'
  | 'spray';

const DURATION = 2.6;
/** World height of the horizon line, where the giant fisherman's feet rest before the reveal. */
const HORIZON = 0.1;
/** World height of the jetty deck top once it has risen into place. */
const DECK_Y = -0.95;
/** Quad half-width over half-height of the fisherman layer (extra room for rod and line). */
const FIG_WIDE = 1.5;
/** Jetty layer quad half-size and the local x where its deck ends. */
const JET_W = 2.4;
const JET_H = 1.0;
const DECK_TOP_LOCAL = 0.1;
/** Seconds when the line has run out to the water. */
const T_LAND = 1.64;

/** Bobber position inside the fisherman quad once the cast is complete: it matches fishermanFigure's own formula. */
function bobberLocal(rodReach: number): [number, number] {
  return [0.92 + 0.38 * rodReach, -0.5];
}

/**
 * Build the reveal scene. `calm` is the reduced-motion version: the same layers settle onto the same jetty and
 * the line still lands, with gentler parallax travel and no fast slide.
 */
function buildScene(fx: Fx<Param>, calm: boolean): void {
  const { figureSize, giantScale, separation, rodReach, swell, sunSize, planks, postHeight, glints, spray } = fx.p;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const k = fx.intensity;

  // Per-play variation carried by the seed: the sun's place, the wave phase.
  const seedSun = fx.rand.range(-0.30, 0.30);
  const phase0 = fx.rand.range(0, 6.283);

  // The calm version shows the revealed harbour already settled, with gentle water drift only.
  const sepOf = (u: number): number => (calm ? 1 : ease.inOut(clamp01((u - 0.10) / 0.50)));
  /** Cohesive closing pull-back over the last tenth of the play. */
  const exitZ = (u: number): number => (calm ? 1 : 1 - ease.in(clamp01((u - 0.895) / 0.087)));
  /** Sun and lighthouse flare once the alignment breaks. */
  const revealOf = (u: number): number => (calm ? 1 : ease.out(clamp01((u - 0.58) / 0.28)));
  /** Rod swing: 0 with the line dangling, 1 once the bobber floats out on the water. */
  const castOf = (u: number): number => (calm ? 1 : ease.inOut(clamp01((u - 0.34) / 0.28)));

  const slide = separation;
  const shiftBack = (u: number): number => slide * (-0.15 + 0.53 * sepOf(u));
  const shiftSea = (u: number): number => slide * (-0.04 + 0.22 * sepOf(u));
  const sunX = (u: number): number => -0.85 + seedSun + shiftBack(u);

  // Fisher quad: giant with his feet on the horizon, small and standing on the jetty at the end.
  const figScale = (u: number): number => figureSize * (1 + (giantScale - 1) * (1 - sepOf(u)));
  const figPos = (u: number): [number, number] => {
    const s = sepOf(u);
    const sf = figScale(u);
    const feetY = lerp(HORIZON, DECK_Y, s);
    const x = -0.55 + 0.89 * (1 - s) * slide;
    const z = exitZ(u);
    return [x * z, (feetY + 0.92 * sf) * z];
  };
  const figSize: [Curve, Curve] = [(u) => FIG_WIDE * figScale(u) * exitZ(u), (u) => figScale(u) * exitZ(u)];

  // Jetty rises into the frame under the landing figure and slides with the near layer.
  const jettyPos = (u: number): [number, number] => {
    const s = sepOf(u);
    const z = exitZ(u);
    const x = -0.45 + 0.6 * (1 - s);
    const deckTop = lerp(-2.15, DECK_Y, s);
    return [x * z, (deckTop - DECK_TOP_LOCAL * JET_H) * z];
  };
  const jettySize: [Curve, Curve] = [(u) => JET_W * exitZ(u), (u) => JET_H * exitZ(u)];

  // Where the bobber floats once it lands (the layers are settled by then).
  const bob = bobberLocal(rodReach);
  const bobX = -0.55 + bob[0] * figureSize;
  const bobY = DECK_Y + 0.92 * figureSize + bob[1] * figureSize;

  const postAlpha = calm ? 1 : keys([0, 1], [0.895, 1], [0.975, 0], [1, 0]);

  // 1. Far backdrop: sky, low sun, headland, striped lighthouse, clouds and gulls.
  fx.post(harborBackdrop, {
    name: 'backdrop',
    anchored: true,
    color: 'primary', color2: 'accent', color3: 'secondary',
    alpha: postAlpha,
    p: {
      sunSize,
      sunX: (u) => sunX(u),
      shift: (u) => shiftBack(u),
      reveal: (u) => revealOf(u),
      zoom: (u) => exitZ(u),
    },
  });

  // 2. Midground sea: wave crests, sun reflection, sailboat and buoy.
  fx.post(harborSea, {
    name: 'sea',
    anchored: true,
    color: 'primary', color2: 'accent', color3: 'secondary',
    alpha: postAlpha,
    p: {
      shift: (u) => shiftSea(u),
      phase: (u) => phase0 + (calm ? 0.4 * u : 1.8 * sepOf(u)),
      swell,
      sunX: (u) => sunX(u),
      zoom: (u) => exitZ(u),
    },
  });

  // 3. Sun sparkles twinkling across the water (behind the jetty and the figure).
  const glintCount = Math.round(glints * k);
  if (glintCount > 0) {
    fx.sprites({
      name: 'glints', sprite: 'mote', at: 0.12, count: glintCount, emit: 1.38,
      life: [0.32, 0.68],
      from: { shape: 'box', w: 4.1, h: 1.25, at: [0.15, -0.88] },
      dir: 0, spread: 6.2831853, speed: 0, gravity: 0, drag: 0,
      size: [0.045, 0.095],
      sizeOver: keys([0, 0.05], [0.3, 1], [0.72, 0.8], [1, 0]),
      alphaOver: flat ? undefined : keys([0, 0], [0.2, 1], [0.65, 0.85], [1, 0]),
      wobble: calm ? { amp: 0.02, freq: 1.2 } : { amp: 0.045, freq: 2.4 },
      color: ['core', 'accent', 'secondary'],
      glow: soft ? 0.9 : 0,
    });
  }

  // 4. Near jetty: deck, posts, rope and lantern.
  fx.shape(jettyPier, {
    name: 'jetty',
    dur: DURATION,
    pos: jettyPos,
    size: jettySize,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.32 : 0,
    p: {
      planks,
      postHeight,
      reveal: (u) => revealOf(u),
    },
  });

  // 5. Ripple rings spreading from the landed bobber.
  const sizeBase = 0.42 + 0.09 * k;
  for (let i = 0; i < 3; i += 1) {
    const at = T_LAND + i * 0.08;
    const s0 = sizeBase * (1 + 0.18 * i);
    const size: [Curve, Curve] = [(u) => s0 * (1 + 0.35 * u), (u) => s0 * 0.34 * (1 + 0.35 * u)];
    if (flat) {
      fx.shape(solidRing, {
        name: 'ripples', at, dur: 0.46, pos: [bobX, bobY + 0.02], size,
        color: 'accent', color2: 'core', glow: 0,
        p: {
          radius: ramp(0.28, 0.84, ease.outCubic),
          width: keys([0, 0.48 * Math.sqrt(chunk)], [0.55, 0.30], [0.86, 0.12], [1, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'ripples', at, dur: 0.46, pos: [bobX, bobY + 0.02], size,
        color: 'accent', color2: 'core', glow: 0.75,
        alpha: keys([0, 0], [0.1, 0.85], [0.6, 0.55], [1, 0]),
        p: { radius: ramp(0.24, 0.84, ease.outCubic), width: ramp(0.16, 0.03, ease.out), bloom: 0.7 },
      });
    }
  }

  // 6. The fisherman: giant on the horizon, then a small figure on the jetty with his line out.
  fx.shape(fishermanFigure, {
    name: 'fisherman',
    dur: DURATION,
    pos: figPos,
    size: figSize,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.22 : 0,
    p: {
      cast: (u) => castOf(u),
      rodReach,
    },
  });

  // 7. Droplets thrown up where the bobber touches the water.
  const sprayCount = Math.round(spray * k);
  if (sprayCount > 0) {
    fx.sprites({
      name: 'spray', sprite: 'drop', at: T_LAND, count: sprayCount, emit: 0.05,
      life: [0.32, 0.55], from: { shape: 'point', at: [bobX, bobY] },
      dir: Math.PI / 2, spread: calm ? 0.8 : 1.15, speed: calm ? [0.7, 1.5] : [1.3, 2.7],
      gravity: 8.5, drag: 0.35,
      size: [0.045, 0.085], aspect: [1.2, 1.8], rot: 'velocity',
      sizeOver: keys([0, 1], [0.7, 0.85], [1, 0]),
      alphaOver: flat ? undefined : keys([0, 0.7], [0.15, 1], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.7 : 0,
    });
  }

  // Sound: the layered slide, the rod swing, the bobber landing and the lamp shimmer.
  fx.sound('sweep', { at: 0.24, pitch: calm ? 0.66 : 0.75, volume: 0.5 });
  fx.sound('whoosh', { at: 0.88, pitch: calm ? 0.95 : 1.08, volume: 0.45 });
  fx.sound('splash', { at: T_LAND, pitch: calm ? 1.05 : 1.2, volume: 0.6 });
  fx.sound('shimmer', { at: 1.86, pitch: 0.92, volume: 0.4 });
}

export default defineEffect({
  id: 'ambient.fisherman-scale-reveal',
  title: 'Fisherman scale reveal',
  category: 'ambient',
  use: 'Play it in a seaside scene for a forced-perspective reveal: a fisherman who looks giant on the horizon is shown to be small on a near jetty as the depth layers slide apart in parallax.',
  find: {
    en: ['fisherman', 'scale illusion', 'forced perspective', 'parallax reveal', 'depth layers', 'harbour pier', 'angler silhouette', 'lighthouse', 'giant trick'],
    zh: ['渔夫', '视差错觉', '透视把戏', '视差揭示', '分层景深', '码头', '灯塔'],
  },
  events: ['level.start', 'scene.change'],
  timing: 'once',
  duration: DURATION,
  extent: 2.65,
  kind: 'jolt',
  objects: ['fisherman', 'jetty'],
  params: {
    figureSize: {
      default: 0.66, min: 0.54, max: 0.72,
      about: 'Quad half-height of the fisherman once he stands on the near jetty at the end of the reveal.',
    },
    giantScale: {
      default: 1.85, min: 1.1, max: 1.95,
      about: 'How many times larger the fisherman appears at the start, with his feet lined up on the horizon.',
    },
    separation: {
      default: 1, min: 0.35, max: 1.45,
      about: 'How far the depth layers slide apart in parallax as the illusion breaks.',
    },
    rodReach: {
      default: 0.95, min: 0.65, max: 1.2,
      about: 'Length of the fishing rod and how far the line reaches out to the floating bobber.',
    },
    swell: {
      default: 0.5, min: 0.1, max: 1,
      about: 'Height of the moving wave crests on the midground sea.',
    },
    sunSize: {
      default: 0.36, min: 0.2, max: 0.52,
      about: 'Radius of the low sun disc in the far backdrop.',
    },
    planks: {
      default: 6, min: 4, max: 9,
      about: 'Number of plank seams across the foreground jetty deck; rounded to a whole number.',
    },
    postHeight: {
      default: 0.55, min: 0.42, max: 0.78,
      about: 'Height of the two mooring posts and hanging lantern above the jetty deck.',
    },
    glints: {
      default: 16, min: 0, max: 36,
      about: 'Sparkles twinkling across the water; 0 for none.',
    },
    spray: {
      default: 10, min: 0, max: 22,
      about: 'Droplets thrown up where the bobber lands; 0 for none.',
    },
  },
  variants: {
    duskHarbour: {
      about: 'Warm amber sunset over a violet sea, with a bigger low sun and more glints on the water.',
      colors: ['#ff9d4d', '#5b2a6b', '#ffe08a'],
      params: { sunSize: 0.48, swell: 0.72, glints: 26 },
      speed: 0.92,
    },
    closeFigure: {
      about: 'The fisherman looms even taller before settling closer on the jetty with fewer, wider planks.',
      params: { giantScale: 1.9, figureSize: 0.72, separation: 0.7, planks: 5 },
    },
    wideReveal: {
      about: 'A long parallax pull across the harbour: the layers separate far as a small angler lands on the pier.',
      params: { separation: 1.4, figureSize: 0.54, giantScale: 1.45, swell: 0.85, glints: 26 },
    },
    paleDawn: {
      about: 'Pale blue morning light on calm water with a small sun and many plank seams on the jetty.',
      colors: ['#8ad6ff', '#23456e', '#ffe4c4'],
      params: { sunSize: 0.26, swell: 0.28, planks: 9, glints: 32 },
      speed: 1.12,
    },
  },
  build(fx) {
    buildScene(fx, false);
  },
  reduced(fx) {
    buildScene(fx, true);
  },
});
