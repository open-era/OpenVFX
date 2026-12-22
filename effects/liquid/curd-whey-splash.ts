import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { wheyPool } from '../../shapes/curd-whey-splash.ts';
import { splash as splashCrown } from '../../shapes/matter.ts';

type Key = 'count' | 'curdSize' | 'height' | 'spread' | 'pool' | 'ripples' | 'crown' | 'droplets' | 'foam';

/** Seconds the whole play runs. */
const LIFE = 2.45;
/** Downward acceleration of a falling curd at gravity 1, in units per second squared. */
const FALL_GRAVITY = 11;
/** Height of the whey surface above the floor, in units. */
const SURFACE = 0.03;

/** A curd: a squat rounded nugget revolved from a soft outline, small enough for many copies. */
const curdGeometry = {
  kind: 'lathe',
  profile: [[0, 0], [0.52, 0.06], [0.8, 0.28], [0.72, 0.54], [0.38, 0.7], [0, 0.74]],
  segments: 8,
} as const;

export default defineEffect({
  id: 'liquid.curd-whey-splash',
  title: 'Curds splashing into whey',
  category: 'liquid',
  use: 'Play on a whey vat or basin when a scoop of fresh cheese curds drops in and splashes into the pool.',
  find: {
    en: ['cheese curds splashing into whey', 'curds dropped into whey vat', 'cheesemaking vat splash', 'curds falling into milk', 'whey pool splash'],
    zh: ['奶酪凝乳溅入乳清', '凝乳落入乳清锅', '奶酪制作水花', '凝乳落水', '乳清池溅起'],
  },
  events: ['water.splash'],
  timing: 'once', duration: LIFE, center: [0, 0.3], extent: 1.9, extentMax: 2.35,
  kind: 'spray', objects: ['whey'],
  params: {
    count: { default: 5, min: 3, max: 9, about: 'Curds dropped in each of the two scoops.' },
    curdSize: { default: 0.24, min: 0.17, max: 0.32, about: 'Half size of one curd lump in units.' },
    height: { default: 1.75, min: 1.25, max: 2.3, about: 'Height the curds fall from above the whey.' },
    spread: { default: 0.46, min: 0.2, max: 0.72, about: 'How far each scoop scatters around its drop point.' },
    pool: { default: 1.5, min: 1.15, max: 1.9, about: 'Half size of the whey pool on the floor.' },
    ripples: { default: 0.9, min: 0.6, max: 0.97, about: 'Reach of the ripple rings as a share of the pool.' },
    crown: { default: 1.1, min: 0.6, max: 1.5, about: 'Height and width of the splash crowns.' },
    droplets: { default: 16, min: 6, max: 28, about: 'Glistening whey droplets thrown up by each drop.' },
    foam: { default: 12, min: 5, max: 24, about: 'Bubbles of foam left on the whey.' },
  },
  variants: {
    goldenWhey: {
      about: 'Sunny golden whey with pale cream curds and a warm crown of spray.',
      colors: ['#e8a42e', '#9c5516', '#ffdf85', '#fffbe8'],
      params: { curdSize: 0.25, height: 1.95, foam: 16 },
    },
    bigVat: {
      about: 'A wide, full vat takes a heavy double scoop with a tall splash and heavy rings.',
      params: { count: 9, curdSize: 0.3, height: 2.2, spread: 0.64, pool: 1.8, ripples: 0.95, crown: 1.35, droplets: 26, foam: 20 },
    },
    gentlePlop: {
      about: 'Three small curds drop from just above a shallow pool with quiet rings.',
      speed: 0.84,
      params: { count: 3, curdSize: 0.18, height: 1.25, spread: 0.24, pool: 1.2, ripples: 0.68, crown: 0.65, droplets: 7, foam: 5 },
    },
    steelVat: {
      about: 'A cool steel-blue vat with bright white curds and a brisk, busy splash.',
      colors: ['#8fb7c9', '#3f6a80', '#e8f4f8', '#ffffff'],
      params: { droplets: 18, crown: 1.15, foam: 18 },
    },
  },
  build(fx) {
    const { count, curdSize, height, spread, pool, ripples, crown, droplets, foam } = fx.p as Record<Key, number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced === true;
    const flat = fx.look.solid > 0;
    const phase = fx.rand.angle();
    const poolR = pool * 0.88 * k;
    const spots: readonly (readonly [number, number])[] = [
      [0.24 * k, 0.12 * k],
      [-0.28 * k, -0.1 * k],
    ];
    // Curds fall under the game's gravity; the two scoops leave the hand a beat apart.
    const gGrav = FALL_GRAVITY * (fx.look.gravity > 0.001 ? fx.look.gravity : 1);
    const fall = Math.sqrt((2 * height) / gGrav);
    const waveAt: readonly number[] = [0.05, 0.24 + 0.025 * Math.cos(phase)];
    const hit = waveAt.map(at => at + fall);

    // 1. The whey pool on the floor: it swells a little on each landing and closes up cleanly at the end.
    const swell = (t: number): number => Math.exp(-(((t - hit[0]! - 0.07) / 0.15) ** 2)) + Math.exp(-(((t - hit[1]! - 0.07) / 0.15) ** 2));
    const poolScale = (u: number): number => (0.92 + 0.08 * ease.outCubic(clamp01(u / 0.1)))
      * (1 - ease.inCubic(clamp01((u - 0.82) / 0.17))) * (1 + 0.014 * swell(u * LIFE));
    fx.shape(wheyPool, {
      name: 'whey', space: 'ground', dur: LIFE, pos: [0, 0, SURFACE],
      size: u => pool * k * poolScale(u),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: flat ? 0 : 0.1,
      p: { radius: 0.88, wobble: 0.05, swirl: u => 0.25 + u * 1.75, rim: 0.09 },
    });

    // 2. Ripple rings spreading from each landing: a leading crest and a quieter echo behind it.
    const ripple = (x: number, y: number, at: number, reach: number, width: number, colors: readonly Role[], echo: boolean): void => {
      const dur = Math.max(0.4, LIFE - at - 0.08);
      const start = fx.rand.angle();
      const r0 = 0.16 * k;
      fx.ribbon({
        name: 'ripples', space: 'ground', at, dur, segments: echo ? 20 : 28,
        path: (s, u) => {
          const a = start + TAU * s;
          const rr = r0 + (reach - r0) * ease.outCubic(u);
          return [x + Math.cos(a) * rr, y + Math.sin(a) * rr, SURFACE + 0.012];
        },
        width: u => width * k * ease.outCubic(clamp01(u * 7)) * (1 - u * u) * (echo ? 0.72 : 1),
        taper: s => Math.pow(Math.sin(Math.PI * s), 0.45),
        color: colors, glow: flat ? 0 : echo ? 0.2 : 0.3,
      });
    };
    const roomA = Math.max(0.45 * k, poolR - Math.hypot(spots[0]![0], spots[0]![1]) - 0.12 * k);
    const roomB = Math.max(0.4 * k, poolR - Math.hypot(spots[1]![0], spots[1]![1]) - 0.12 * k);
    ripple(spots[0]![0], spots[0]![1], hit[0]!, roomA * ripples, 0.14, ['accent', 'core', 'accent', 'secondary', 'accent'], false);
    ripple(spots[0]![0], spots[0]![1], hit[0]! + 0.13, roomA * ripples * 0.64, 0.095, ['secondary', 'primary', 'secondary'], true);
    ripple(spots[1]![0], spots[1]![1], hit[1]!, roomB * ripples, 0.12, ['accent', 'core', 'primary', 'accent'], false);
    ripple(spots[1]![0], spots[1]![1], hit[1]! + 0.12, roomB * ripples * 0.48, 0.08, ['primary', 'accent', 'primary'], true);

    // 3. Foam bubbles on the whey, stirred up around the two landings.
    fx.sprites({
      name: 'foam', space: 'ground', sprite: 'mote', at: hit[0], emit: Math.max(0.14, hit[1]! - hit[0]! + 0.14),
      count: Math.max(4, Math.round(foam * fx.intensity)), life: [0.48, 1.02],
      from: { shape: 'disc', r: 0.78 * k, at: [0, 0] },
      speed: [0.04, 0.26], drag: 2.6, gravity: 0, depthOffset: 0.07,
      size: [0.055 * k, 0.12 * k],
      sizeOver: keys([0, 0.55], [0.1, 1], [0.66, 0.94], [1, 0]),
      alphaOver: keys([0, 0.12], [0.12, 1], [0.62, 0.82], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: flat ? 0 : 0.42,
    });

    // 4. Splash crowns standing up from the whey at each landing.
    const crownAt = (x: number, y: number, at: number, power: number): void => {
      const hw = 1.1 * crown * k * power;
      const hh = 1.0 * crown * k * power * (calm ? 0.68 : 1);
      fx.shape(splashCrown, {
        name: 'splash', at, dur: 0.46 + 0.11 * power, pos: [x, SURFACE + 0.72 * hh, -y],
        size: [hw, hh], color: 'core', color2: 'primary', color3: 'accent',
        p: { age: u => u, lift: calm ? 0.66 : 1, spread: 1 },
        glow: flat ? 0 : 0.32,
      });
    };
    crownAt(spots[0]![0], spots[0]![1], hit[0]!, 1);
    crownAt(spots[1]![0], spots[1]![1], hit[1]!, 0.78);

    // 5. Big glistening whey droplets thrown clear, launched in space from each landing.
    const sprayAt = (x: number, y: number, at: number, n: number, power: number): void => {
      const reachK = calm ? 0.68 : 1;
      fx.sprites({
        name: 'droplets', sprite: 'drop', at, count: Math.max(4, Math.round(n * fx.intensity)), emit: 0.05,
        from: { shape: 'ring', r: 0.2 * power * k, at: [x, SURFACE + 0.04] },
        flight: { from3d: { shape: 'sphere', at: [x, SURFACE + 0.05, -y], r: 0.2 * power * k }, tilt: 0.04, dragZ: 0.5 },
        dir: Math.PI / 2, spread: 2.5,
        speed: [1.8 * power * k * reachK, 3.5 * power * k * reachK],
        gravity: 9.5, drag: 0.5, life: [0.34, 0.66],
        size: [0.06 * k, 0.12 * k], aspect: [1.2, 1.8], rot: 'velocity',
        sizeOver: keys([0, 0.5], [0.14, 1], [0.72, 0.78], [1, 0]),
        alphaOver: flat ? undefined : keys([0, 0.12], [0.14, 1], [0.74, 0.85], [1, 0]),
        color: ['core', 'primary', 'accent'], glow: flat ? 0 : 0.55,
      });
    };
    sprayAt(spots[0]![0], spots[0]![1], hit[0]!, droplets, 1);
    sprayAt(spots[1]![0], spots[1]![1], hit[1]!, droplets * 0.66, 0.8);

    // 6. Fine whey mist across the pool while the curds drop in, launched as a spatial cloud.
    const mistReach = calm ? 0.68 : 1;
    fx.field({
      name: 'droplets', sprite: 'mote', at: hit[0], count: Math.max(24, Math.round(150 * fx.intensity)),
      emit: Math.max(0.12, hit[1]! - hit[0]! + 0.06), life: [0.4, 0.78],
      from: { shape: 'box', w: 0.9 * k, h: 0.16 * k, at: [0, SURFACE + 0.06] },
      from3d: { shape: 'box', w: 0.9 * k, h: 0.14, d: 0.9 * k, at: [0, SURFACE + 0.06, 0] },
      dir: Math.PI / 2, spread: 2.35, tilt: 0.07,
      speed: [1.5 * k * mistReach, 3.4 * k * mistReach], gravity: 8.5, drag: 0.5,
      size: [0.032 * k, 0.07 * k], aspect: [1.1, 1.7], rot: 'velocity', spin: [-4, 4],
      sizeOver: keys([0, 0.5], [0.16, 1], [0.72, 0.8], [1, 0]),
      alphaOver: keys([0, 0.12], [0.14, 1], [0.72, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: flat ? 0 : 0.55,
    });

    // 7. The curds: two tumbling scoops fall into the whey, then a few float bobbing on the surface.
    const shrink = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.83) / 0.17));
    const drop = (x: number, y: number, at: number, n: number, power: number, spin: number): void => {
      fx.mesh({
        name: 'curds', geometry: curdGeometry, at, dur: fall,
        count: Math.max(2, Math.round(n * fx.intensity)),
        pos: [x, y, height], radius: spread * k * power,
        variation: 0.42, speed: 0.22, lift: 0, gravity: FALL_GRAVITY, spin, tilt: 0.32,
        size: u => curdSize * k * power * shrink(u),
        color: 'core', color2: 'secondary', color3: 'accent', rim: 0.68, emissive: 0.05, fallback: 'none',
      });
    };
    drop(spots[0]![0], spots[0]![1], waveAt[0]!, count, 1, calm ? 2.2 : 6.6);
    drop(spots[1]![0], spots[1]![1], waveAt[1]!, count * 0.68, 0.86, calm ? -2 : -6.2);

    const floatStart = hit[0]! + 0.04;
    const floatDur = LIFE - floatStart;
    const floatWin = (u: number): number => ease.outCubic(clamp01(u / 0.1)) * (1 - ease.inCubic(clamp01((u - 0.83) / 0.15)));
    fx.mesh({
      name: 'curds', geometry: curdGeometry, at: floatStart, dur: floatDur,
      count: Math.max(2, Math.round(count * 0.8 * fx.intensity)),
      pos: u => [0, 0, SURFACE + 0.015 + 0.035 * Math.sin(TAU * (u * 2.2 + phase))],
      radius: 0.7 * k, variation: 0.42, speed: 0, lift: 0, gravity: 0, spin: 0, tilt: 0.18,
      size: u => curdSize * k * floatWin(u),
      color: 'core', color2: 'secondary', color3: 'accent', rim: 0.68, emissive: 0.05, fallback: 'none',
    });

    fx.sound('splash', { at: hit[0], volume: 0.5 });
    fx.sound('splash', { at: hit[1], volume: 0.34, pitch: 1.12 });
  },
});
