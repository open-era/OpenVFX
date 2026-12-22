import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { shockLens } from '../../shapes/lens.ts';
import { meniscusDish, rippleCrest } from '../../shapes/spoon-ripple.ts';

const DURATION = 1.8;
/** Seconds until the bowl touches the liquid surface. */
const TOUCH = 0.22;
/** Seconds between each trailing ripple ring. */
const ECHO_GAP = 0.13;
/** Lifetime of the dipping spoon layer. */
const SPOON_DUR = 1.25;
/** Heading of the spoon around the vertical, so its handle has depth in the scene. */
const SPOON_HEADING = 0.32;

/** The rounded bowl of the spoon, a lathe turned solid standing on the liquid surface. */
const BOWL_PROFILE: [number, number][] = [
  [0, 0], [0.15, 0.008], [0.29, 0.042], [0.39, 0.1], [0.43, 0.165], [0.41, 0.215], [0.33, 0.25], [0.19, 0.272], [0, 0.278],
];
const BOWL_SOLID = { kind: 'lathe' as const, profile: BOWL_PROFILE, segments: 22 };

/** The handle cut from a flat tapered outline and extruded to a rounded bar, in the spoon's right-up plane. */
function handleSolid(): { kind: 'extrude'; outline: [number, number][]; depth: number; bevel: number } {
  const baseX = 0.36;
  const baseZ = 0.16;
  const dir = 1.08;
  const ux = Math.cos(dir);
  const uz = Math.sin(dir);
  const nx = -uz;
  const nz = ux;
  const len = 1.86;
  const stations: readonly (readonly [number, number])[] = [
    [0, 0.118], [0.16, 0.084], [0.36, 0.072], [0.58, 0.092], [0.78, 0.126], [0.92, 0.15], [1.0, 0.106],
  ];
  const at = (s: number, side: number, w: number): [number, number] => {
    const bow = 0.07 * Math.sin(Math.PI * Math.min(1, s));
    const cx = baseX + ux * len * s + nx * bow;
    const cz = baseZ + uz * len * s + nz * bow;
    return [cx + nx * w * side, cz + nz * w * side];
  };
  const outline: [number, number][] = [];
  for (const [s, w] of stations) outline.push(at(s, 1, w));
  const tipW = 0.106;
  outline.push(at(1.012, 1, tipW * 0.62), at(1.02, 0, 0), at(1.012, -1, tipW * 0.62));
  for (let i = stations.length - 1; i >= 0; i -= 1) {
    const [s, w] = stations[i]!;
    outline.push(at(s, -1, w));
  }
  return { kind: 'extrude', outline, depth: 0.075, bevel: 0.014 };
}
const HANDLE_SOLID = handleSolid();

export default defineEffect({
  id: 'water.spoon-ripple',
  title: 'Spoon ripple',
  category: 'water',
  use: 'Place at a liquid surface when a spoon or dipper touches the water and sends out one expanding refractive ripple.',
  find: {
    en: ['spoon creates expanding refractive ripple', 'spoon touching water ripple', 'dipping a spoon in soup ripples', 'refractive water ring from a spoon', 'spoon tap on liquid surface'],
    zh: ['勺子碰水面泛起涟漪', '勺子搅水折射波纹', '汤勺点水波纹', '金属勺入水涟漪'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  extentMax: 2.72,
  center: [0, 0.25],
  kind: 'rings',
  objects: ['spoon'],
  elemental: true,
  needs: ['scene-image'],
  params: {
    radius: { default: 1.75, min: 1.25, max: 2.45, about: 'Half-width of the outer ripple ring at full spread.' },
    crest: { default: 0.11, min: 0.065, max: 0.17, about: 'Thickness of each ripple crest in units.' },
    rings: { default: 3, min: 1, max: 4, about: 'Number of concentric ripple rings, 1 for a single crest.' },
    refraction: { default: 0.24, min: 0.1, max: 0.36, about: 'Strength of the bend the ring puts on the scene behind it.' },
    droplets: { default: 10, min: 4, max: 22, about: 'Number of splash beads thrown up where the spoon touches.' },
    spoonSize: { default: 0.95, min: 0.62, max: 1.18, about: 'Size of the spoon that dips into the surface.' },
    lean: { default: 0.32, min: 0.06, max: 0.9, about: 'How far the spoon tips from upright, in radians.' },
    dip: { default: 0.14, min: 0.05, max: 0.26, about: 'How far the bowl presses below the surface at the touch.' },
    waveTime: { default: 1.32, min: 1.05, max: 1.42, about: 'Seconds each ripple ring takes to spread out.' },
  },
  variants: {
    deepDip: {
      about: 'A heavy spoon plunges deep and throws a broad, strongly bent ripple with a tall splash.',
      speed: 0.92,
      params: { dip: 0.25, radius: 2.1, crest: 0.15, refraction: 0.31, droplets: 18, lean: 0.22 },
    },
    sip: {
      about: 'A small quick sip makes a tight ring with just a few beads.',
      speed: 1.15,
      params: { radius: 1.3, crest: 0.07, rings: 2, droplets: 5, waveTime: 1.1, spoonSize: 0.9 },
    },
    stillPool: {
      about: 'Long slow echoes spread wide across still water with little splash.',
      speed: 0.85,
      params: { radius: 2.4, rings: 4, waveTime: 1.42, crest: 0.085, droplets: 4, refraction: 0.26 },
    },
    glass: {
      about: 'A glassy surface with a hard brilliant refraction and few beads.',
      colors: ['#7fdcff', '#2a6fb8', '#ffe6a8'],
      params: { refraction: 0.36, crest: 0.08, droplets: 6, rings: 3, dip: 0.1 },
    },
  },
  build(fx) {
    const { radius, crest, rings, refraction, droplets, spoonSize, lean, dip, waveTime } = fx.p as Record<
      'radius' | 'crest' | 'rings' | 'refraction' | 'droplets' | 'spoonSize' | 'lean' | 'dip' | 'waveTime', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced === true;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const reach = radius * k * (calm ? 0.82 : 1);
    const wave = waveTime / (calm ? 1.25 : 1);
    const spoonK = spoonSize * k;
    const heading = SPOON_HEADING + fx.rand.range(-0.12, 0.12);

    // The spoon: a lathe-turned bowl and an extruded handle standing together as one solid prop.
    // It drops onto the surface at TOUCH, presses in by dip, then lifts away and fades.
    const uTouch = TOUCH / SPOON_DUR;
    const uDip = (TOUCH + 0.16) / SPOON_DUR;
    const uLift = 0.93;
    const dropH = (0.58 + 0.2 * dip) * spoonK;
    const sink = dip * k * 1.15;
    const riseH = (0.5 + 0.5 * dip) * k;
    const heightCurve = keys(
      [0, dropH], [uTouch, 0.016 * spoonK], [uDip, -sink], [uLift, riseH], [1, riseH * 1.35],
    );
    const tiltCurve = keys(
      [0, lean * 0.5], [uTouch, lean], [uDip, lean * 1.12], [uLift, lean * 0.85], [1, lean * 0.8],
    );
    const spoonAlpha = keys([0, 1], [0.8, 1], [0.985, 0]);
    const spoonPos = (u: number): [number, number, number] => [0, 0, heightCurve(u)];
    fx.mesh({
      name: 'spoon', at: 0, dur: SPOON_DUR, geometry: BOWL_SOLID, size: spoonK, pos: spoonPos,
      tilt: tiltCurve, rot: heading, spin: 0, variation: 0, alpha: spoonAlpha,
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.58, emissive: flat ? 0.08 : 0.2,
      fallback: 'none',
    });
    fx.mesh({
      name: 'spoon', at: 0, dur: SPOON_DUR, geometry: HANDLE_SOLID, size: spoonK, pos: spoonPos,
      tilt: tiltCurve, rot: heading, spin: 0, variation: 0, alpha: spoonAlpha,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: flat ? 0.08 : 0.2,
      fallback: 'none',
    });

    // Expanding ripple crests on the liquid surface, each trailing the one ahead of it.
    const shells = Math.max(1, Math.min(4, Math.round(rings)));
    for (let i = 0; i < shells; i += 1) {
      const scale = (1 - 0.2 * i) * (0.97 + 0.06 * fx.rand.next());
      const size = (reach * scale) / 0.86;
      const dur = wave * (1 - 0.08 * i);
      const at = TOUCH + i * ECHO_GAP;
      const widthFrac = (crest * k * (i === 0 ? 1 : 0.78)) / size;
      const colors: readonly [Role, Role, Role] = i === 0 ? ['accent', 'primary', 'secondary']
        : i === 1 ? ['core', 'accent', 'primary']
          : i === 2 ? ['primary', 'secondary', 'accent']
            : ['core', 'primary', 'secondary'];
      fx.shape(rippleCrest, {
        name: 'ripples', space: 'ground', at, dur, pos: [0, 0, 0.002 + i * 0.001], size,
        color: colors[0], color2: colors[1], color3: colors[2], glow: soft ? 0.36 : 0,
        alpha: i === 0 ? keys([0, 1], [0.68, 1], [1, 0]) : keys([0, 1], [0.55, 1], [1, 0]),
        p: {
          radius: u => (calm ? 0.34 + 0.38 * ease.out(u) : 0.08 + 0.74 * ease.outCubic(u)),
          width: u => widthFrac * (1.18 - 0.58 * u),
          wake: i === 0 ? 1.25 : 1.05,
          bloom: 1,
        },
      });
    }

    // The meniscus dish pressed into the surface where the bowl touches it.
    const dishSize = (0.395 + 1.1 * dip) * k * (calm ? 0.85 : 1);
    fx.shape(meniscusDish, {
      name: 'dimple', space: 'ground', at: TOUCH - 0.03, dur: Math.min(0.78, wave * 0.62),
      pos: [0, 0, 0.001], size: dishSize,
      color: 'core', color2: 'accent', color3: 'secondary', glow: soft ? 0.35 : 0,
      alpha: keys([0, 1], [0.5, 1], [1, 0]),
      p: { radius: u => 0.34 + 0.42 * ease.outCubic(u), rim: 0.24, bloom: 1 },
    });

    // The ripple bends the picture behind it: an anchored travelling lens with a visible crest fallback
    // that runs on the same clock and curve as the leading ripple crest.
    const fallbackSize = (reach * 0.985) / 0.86;
    const fallbackWidth = (crest * k) / fallbackSize;
    fx.post(shockLens, {
      name: 'refraction', anchored: true, at: TOUCH, dur: wave,
      p: {
        start: 0.1 * reach, end: 0.88 * reach, width: crest * k * 3.8 + 0.1,
        strength: ramp(refraction * k * 1.15, 0, ease.out),
      },
      fallback: {
        shape: rippleCrest,
        spec: {
          space: 'ground', at: TOUCH, dur: wave, pos: [0, 0, 0.004], size: fallbackSize,
          color: 'core', color2: 'accent', color3: 'secondary', glow: soft ? 0.5 : 0,
          alpha: keys([0, 1], [0.68, 1], [1, 0]),
          p: {
            radius: u => (calm ? 0.34 + 0.38 * ease.out(u) : 0.08 + 0.74 * ease.outCubic(u)),
            width: u => fallbackWidth * (1.18 - 0.58 * u) * (0.62 + 1.8 * refraction),
            wake: 1.15, bloom: 1.2,
          },
        },
      },
    });

    // Loose splash beads flung up around the touch, with real gravity and spatial depth.
    const splashTilt = 0.58 + fx.rand.range(-0.16, 0.16);
    fx.sprites({
      name: 'droplets', at: TOUCH - 0.015, sprite: 'mote', count: Math.round(droplets * fx.intensity), emit: 0.05,
      from: { shape: 'ring', r: 0.13 * k },
      flight: { from3d: { shape: 'sphere', at: [0, 0.02, 0], r: 0.15 * k }, tilt: splashTilt, dragZ: 0.9 },
      life: [0.3, 0.56],
      speed: [0.75 * k, 1.9 * k], gravity: 7.5, drag: 1.6,
      size: [0.032 * k, 0.062 * k], aspect: [1, 1.35],
      sizeOver: keys([0, 0.35], [0.18, 1], [0.75, 0.9], [1, 0.06]),
      alphaOver: keys([0, 0], [0.08, 1], [0.65, 1], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: soft ? 0.55 : 0.15,
    });

    fx.sound('splash', { at: TOUCH, volume: 0.3, pitch: 1.05 + fx.rand.range(-0.06, 0.06) });
  },
});
