import { bump, defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { mirrorPlate, sunBeam, sunStar } from '../../shapes/mirror-sun.ts';

type Params = 'flashSize' | 'spikeCount' | 'sharpness' | 'streak' | 'spacing' | 'turn' | 'mirrorSize' | 'lean' | 'motes' | 'moteSpread';

const DURATION = 2.0;
/** Seconds before the first sun flash fires. */
const FIRST = 0.08;
/** Length of one sun flash. */
const FLASH_DUR = 0.34;
const DEG = Math.PI / 180;

interface Spot {
  /** Place on the mirror glass in the plate's own uv (-1..1). */
  x: number;
  y: number;
  /** Angle of the reflected beam thrown from this spot, radians. */
  beam: number;
  /** Size of this flash relative to the parameter. */
  size: number;
  /** Direction the flash star turns. */
  turnDir: number;
}

/** Three distinct spots across the mirror face, each throwing its own reflected sun flash. */
const SPOTS: readonly Spot[] = [
  { x: -0.32, y: 0.42, beam: 2.35, size: 0.86, turnDir: 1 },
  { x: 0.38, y: 0.10, beam: 0.14, size: 1.0, turnDir: -1 },
  { x: -0.06, y: -0.42, beam: -0.62, size: 1.14, turnDir: 1 },
];

const STAR_ROLES = [
  ['primary', 'core', 'accent'],
  ['secondary', 'core', 'primary'],
  ['accent', 'core', 'secondary'],
] as const;
const HALO_ROLES = [
  ['accent', 'core', 'secondary'],
  ['primary', 'accent', 'core'],
  ['secondary', 'primary', 'core'],
] as const;
const BEAM_ROLES = [
  ['secondary', 'core', 'primary'],
  ['primary', 'core', 'secondary'],
  ['accent', 'core', 'primary'],
] as const;
const LIGHT_ROLES = ['primary', 'accent', 'core'] as const;

function rotPt(x: number, y: number, a: number): Vec2 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x * c - y * s, x * s + y * c];
}

/** Star reach over one flash: burst out, hold a moment, then close to nothing. */
function strike(u: number): number {
  if (u < 0.22) return 0.14 + 0.86 * ease.out(u / 0.22);
  if (u < 0.42) return 1;
  if (u < 0.94) return 1 - ease.inCubic((u - 0.42) / 0.52);
  return 0;
}

/** Reflected beam growth over one flash: shoot out from the mirror, then fade back to the base. */
function beamEnv(u: number): number {
  if (u < 0.18) return ease.out(u / 0.18);
  if (u < 0.4) return 1;
  if (u < 0.94) return 1 - ease.inCubic((u - 0.4) / 0.54);
  return 0;
}

export default defineEffect({
  id: 'light.mirror-sun-triple-flash',
  title: 'Mirror sun triple flash',
  category: 'light',
  use: 'Play on a tilted mirror catching sunlight when it must flash three separate times, as a puzzle clue, a signal or a staged reveal.',
  find: {
    en: ['mirror flashes sunlight three times', 'three sun flashes', 'mirror sun glint', 'triple reflected flash', 'mirror signal flash', 'sunlight reflection triple'],
    zh: ['镜子反光三次', '镜面阳光闪光', '三次反光', '镜子三次闪光', '反射阳光', '三连闪光'],
  },
  events: ['ui.ready', 'ui.confirm', 'ui.select', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.25,
  extentMax: 3.7,
  center: [0, 0.85],
  kind: 'glints',
  objects: ['mirror'],
  params: {
    flashSize: { default: 0.95, min: 0.55, max: 1.25, about: 'Reach of each sun flash and its reflected beam in units.' },
    spikeCount: { default: 8, min: 4, max: 12, about: 'Number of rays in each sun star; rounded to a whole number.' },
    sharpness: { default: 0.62, min: 0.2, max: 1, about: 'How thin and needle-like the star rays taper: 0.2 is bold, 1 is razor-fine.' },
    streak: { default: 0.9, min: 0.45, max: 1.1, about: 'Length of the reflected sunlight beam thrown off the mirror.' },
    spacing: { default: 0.6, min: 0.4, max: 0.68, about: 'Seconds between the three flashes.' },
    turn: { default: 26, min: -45, max: 45, about: 'Degrees each sun star turns as it fires; negative turns the other way.' },
    mirrorSize: { default: 0.72, min: 0.52, max: 0.86, about: 'Half-height of the oval mirror plate in units.' },
    lean: { default: 12, min: -18, max: 18, about: 'Degrees the mirror plate leans to one side.' },
    motes: { default: 14, min: 0, max: 24, about: 'Sunlit dust motes thrown in depth by each flash; 0 for none.' },
    moteSpread: { default: 1, min: 0.5, max: 1.6, about: 'How far the sunlit dust motes scatter in space.' },
  },
  variants: {
    rapidTriple: {
      about: 'Three quick flashes in fast succession, like a spinning mirror catching the sun in rapid beats.',
      params: { spacing: 0.4 },
      speed: 1.1,
    },
    slowBeacon: {
      about: 'A slow, wide mirror signal with long reflected beams thrown far and big sun stars.',
      params: { spacing: 0.68, flashSize: 1.25, streak: 1.05, turn: 38 },
      speed: 0.8,
    },
    fullSun: {
      about: 'Broad warm golden sunbursts with many short spikes and a thick shower of motes.',
      colors: ['#ffd166', '#ff8c42', '#fff3b0'],
      params: { spikeCount: 12, sharpness: 0.24, flashSize: 1.18, motes: 22, moteSpread: 1.3 },
    },
    bareGlint: {
      about: 'Only the three reflected sun flashes and their beams, for use over a game\'s own mirror prop.',
      parts: { mirror: { off: true } },
      params: { motes: 8, flashSize: 0.95 },
    },
    needleFlash: {
      about: 'Four razor-thin icy needle flashes that twist sharply, with short tight beams and few motes.',
      colors: ['#dff4ff', '#8fc7ff', '#ffffff'],
      params: { spikeCount: 4, sharpness: 1, streak: 0.5, turn: 45, motes: 5 },
      speed: 1.15,
    },
  },
  build(fx) {
    const { flashSize, spikeCount, sharpness, streak, spacing, turn, mirrorSize, lean, motes, moteSpread } =
      fx.p as Record<Params, number>;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const leanRad = lean * DEG;
    const mh = mirrorSize;
    const mw = mirrorSize * 0.82;
    const pinch = 1.6 + sharpness * 4.4;
    const times = [FIRST, FIRST + spacing, FIRST + 2 * spacing];
    const t3 = times[2] as number;

    // Mirror stands with its foot on the floor at the effect origin.
    const centerY = mh * 0.94;
    const spots: Vec2[] = SPOTS.map((sp) => {
      const [lx, ly] = rotPt(sp.x * mw, sp.y * mh, leanRad);
      return [lx, centerY + ly];
    });

    // Seeded tilts so each play turns its stars and beams a little differently.
    const seedAngle = fx.rand.range(-0.2, 0.2);
    const seedSweep = fx.rand.range(-0.12, 0.12);
    const baseAngles = [0, 1, 2].map((i) => seedAngle + i * 0.52 + fx.rand.range(-0.12, 0.12));
    const beamJitter = [0, 1, 2].map(() => fx.rand.range(-0.1, 0.1));

    // ---- 1. The mirror itself: an oval framed plate with a sun spot sliding to each flash point.
    const mirrorDur = Math.min(1.94, Math.max(1.76, t3 + 0.54));
    const lead = Math.min(0.09, spacing * 0.5);
    const spotAt = (which: 'x' | 'y') => (u: number): number => {
      const t = u * mirrorDur;
      let v: number = SPOTS[0]![which];
      for (let i = 1; i < 3; i += 1) {
        const start = (times[i] as number) - lead;
        if (t > start) {
          const f = ease.inOut(Math.min(1, (t - start) / lead));
          v = SPOTS[i - 1]![which] + (SPOTS[i]![which] - SPOTS[i - 1]![which]) * f;
        }
      }
      return v;
    };
    const blaze = (u: number): number => {
      const t = u * mirrorDur;
      let b = 0.22;
      for (const ti of times) {
        const rise = Math.min(1, Math.max(0, (t - (ti - 0.05)) / 0.05));
        const decay = Math.max(0, 1 - Math.max(0, t - ti) / 0.2);
        const env = Math.min(rise, decay);
        if (env > 0) b = Math.max(b, 0.22 + 0.78 * env);
      }
      return b;
    };
    fx.shape(mirrorPlate, {
      name: 'mirror', at: 0, dur: mirrorDur, pos: [0, centerY], size: [mw, mh], rot: leanRad,
      color: 'primary', color2: 'core', color3: 'accent', glow: flat ? 0 : 0.28,
      alpha: keys([0, 0.2], [0.03, 1], [0.932, 1], [1, 0]),
      p: { spotX: spotAt('x'), spotY: spotAt('y'), spotR: 0.22, blaze, frame: 0.14, sheen: 0.55 },
    });

    // ---- 2..5. Three distinct sun flashes, each with a star, halo ring, reflected beam, light and depth motes.
    for (let i = 0; i < 3; i += 1) {
      const sp = SPOTS[i] as Spot;
      const spot = spots[i] as Vec2;
      const at = times[i] as number;
      const sizeMul = flashSize * sp.size * k;
      const starQuad = sizeMul * 1.42;
      const g = (u: number): number => Math.sqrt(strike(u));

      // Sun star: shoots out, holds, closes to nothing before its layer ends.
      fx.shape(sunStar, {
        name: 'flashes', at, dur: FLASH_DUR, pos: spot,
        size: (u) => starQuad * g(u),
        rot: (u) => (baseAngles[i] as number) + turn * DEG * sp.turnDir * ease.inOut(u),
        color: STAR_ROLES[i]![0], color2: STAR_ROLES[i]![1], color3: STAR_ROLES[i]![2],
        glow: flat ? 0 : 0.78,
        p: {
          rays: spikeCount, reach: (u) => 0.88 * g(u), pinch,
          hub: (u) => 0.15 * g(u), bloom: flat ? 0 : 0.85,
        },
      });

      // Halo ring expanding around the star point.
      const haloQuad = starQuad * 0.72;
      const haloEnv = (u: number): number => {
        if (u < 0.16) return 0.1 + 0.9 * ease.out(u / 0.16);
        if (u < 0.42) return 1;
        if (u < 0.9) return 1 - ease.inCubic((u - 0.42) / 0.48);
        return 0;
      };
      fx.shape(ring, {
        name: 'flashes', at: at + 0.015, dur: FLASH_DUR * 0.72, pos: spot,
        size: (u) => haloQuad * (0.35 + 0.65 * Math.sqrt(haloEnv(u))),
        color: HALO_ROLES[i]![0], color2: HALO_ROLES[i]![1], color3: HALO_ROLES[i]![2],
        glow: flat ? 0 : 0.55,
        p: {
          radius: (u) => 0.2 + 0.62 * ease.outCubic(u),
          width: (u) => 0.1 * haloEnv(u),
          bloom: flat ? 0 : 0.9,
        },
      });

      // Reflected sunlight beam shooting out from the spot on the mirror.
      const beamHalf = sizeMul * streak * 1.2;
      const beamAng = sp.beam + seedSweep + (beamJitter[i] as number);
      const dirX = Math.cos(beamAng);
      const dirY = Math.sin(beamAng);
      const beamPos: Vec2 = [spot[0] + dirX * beamHalf * 0.92, spot[1] + dirY * beamHalf * 0.92];
      fx.shape(sunBeam, {
        name: 'beams', at: at + 0.01, dur: FLASH_DUR * 0.92, pos: beamPos, rot: beamAng,
        size: beamHalf,
        color: BEAM_ROLES[i]![0], color2: BEAM_ROLES[i]![1], color3: BEAM_ROLES[i]![2],
        glow: flat ? 0 : 0.75,
        p: {
          length: (u) => -0.92 + 1.8 * beamEnv(u),
          width: 0.145, taper: 1.6, flare: 0.65, bloom: flat ? 0 : 0.8,
        },
      });

      // A brief point light at the flash spot.
      fx.light({
        name: 'flashes', at, dur: 0.26, color: LIGHT_ROLES[i]!, intensity: bump(0.3),
        radius: sizeMul * 2.4, pos: spot,
      });

      // Reflected light pool spreading on the floor under the mirror (ground plane in 3D).
      if (soft) {
        fx.shape(ring, {
          name: 'groundLight', at, dur: 0.54, space: 'ground', pos: [0, 0],
          size: flashSize * (0.82 + 0.08 * i) * k,
          color: 'secondary', color2: 'primary', color3: 'core', glow: 0.4,
          p: {
            radius: (u) => 0.12 + 0.78 * ease.outCubic(Math.min(1, u)),
            width: (u) => 0.115 * (1 - u) * (1 - u),
            bloom: 0.9,
          },
        });
        fx.shape(glow, {
          name: 'groundLight', at, dur: 0.54, space: 'ground', pos: [0, 0],
          size: (u) => flashSize * (0.95 + 0.08 * i) * k * Math.sin(Math.PI * Math.min(1, u)),
          color: 'primary', color2: 'core', glow: 0.4,
        });
      } else {
        fx.shape(disc, {
          name: 'groundLight', at, dur: 0.3, space: 'ground', pos: [0, 0],
          size: (u) => flashSize * (0.46 + 0.05 * i) * k * Math.sin(Math.PI * Math.min(1, u)),
          color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
          p: { radius: 0.86, hole: -0.1, bloom: 0 },
        });
      }

      // Sunlit dust motes scattered in depth (a real 3D burst off the mirror face).
      const moteCount = Math.round(motes * k);
      if (moteCount > 0) {
        const origin: Vec3 = [spot[0], spot[1], 0.12];
        fx.field({
          name: 'motes', at: at + 0.015, emit: 0.05, sprite: 'mote', count: moteCount,
          life: [0.2, 0.38], size: [0.042, 0.088], sizeOver: fall(0.3), alphaOver: fade(0.1, 0.45),
          from3d: { shape: 'sphere', at: origin, r: 0.07 },
          speed: [0.5 * moteSpread, 1.7 * moteSpread],
          gravity: 1.05, gravityZ: -0.22, drag: 2.3, dragZ: 1.5,
          flow: { strength: 0.1, z: 0.08, scale: 0.4 },
          color: ['core', 'primary', 'accent'], glow: flat ? 0 : 0.85,
        });
      }
    }

    // A small kick of camera feel on the third and strongest flash.
    fx.feel({ at: t3, zoom: 0.018, shake: 0.04 });
    fx.sound('sparkle', { at: times[0] as number, volume: 0.6, pitch: 1.12 });
    fx.sound('sparkle', { at: times[1] as number, volume: 0.68, pitch: 1.28 });
    fx.sound('chime', { at: t3, volume: 0.72, pitch: 0.98 });
  },
});
