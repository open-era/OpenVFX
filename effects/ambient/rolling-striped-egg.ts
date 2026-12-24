import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { eggShadow, sparkStar, stripedEgg, sunBurst, sunGlint } from '../../shapes/rolling-striped-egg.ts';

/** World angle of the sunlight, upper right, radians. */
const SUN = 0.95;
/** Ground line at radius 1, in units: the egg rests on it and its centre bobs as it turns. */
const GROUND = -0.96;
/** Away compensation so a ground-space mesh keeps the same vertical screen coordinate as shapes in 2D flat hosts. */
const FLAT_DROP = 2 - Math.sqrt(3);

function paint(calm: boolean) {
  return function build(fx: Fx) {
    const { radius, stripes, band, turns, glint, sweep, sparkles, dust } = fx.p as Record<
      'radius' | 'stripes' | 'band' | 'turns' | 'glint' | 'sweep' | 'sparkles' | 'dust', number>;
    const R = radius * Math.sqrt(fx.intensity);
    const rolls = Math.round(turns);
    const bands = Math.round(stripes);
    const stars = Math.max(1, Math.round(sparkles * (calm ? 0.6 : 1) * fx.intensity));
    const spin = fx.rand.angle();
    const stripeShift = fx.rand.next();
    const glintPhase = fx.rand.range(0, TAU);
    const glintDir = fx.rand.sign();
    const rockPhase = fx.rand.range(-0.4, 0.4);
    const groundY = GROUND * R;

    // Roll angle in the egg's own frame: a whole number of turns per loop (clockwise, rolling right).
    const rot = (u: number): number => (calm ? spin * 0.1 + 0.2 * Math.sin(TAU * u + rockPhase) : spin - TAU * rolls * u);
    // Half-height of the turned egg: it rests on the ground and its centre drops as it turns onto its side.
    const reachDown = (u: number): number => {
      const sn = Math.sin(rot(u));
      const cs = Math.cos(rot(u));
      return R * Math.sqrt(0.64 * 0.64 * sn * sn + 0.88 * 0.88 * cs * cs);
    };
    const eggY = (u: number): number => groundY + reachDown(u);
    const lift = (u: number): number => Math.min(1, Math.max(0, (reachDown(u) / R - 0.64) / 0.24));

    const profile = Array.from({ length: 17 }, (_, i): [number, number] => {
      const a = Math.PI * i / 16, y = -Math.cos(a);
      return [i === 0 || i === 16 ? 0 : 0.64 * (1 - 0.28 * y) * Math.sin(a), 0.88 * y];
    });
    const surface = (u: number, a: number, r: number): [number, number, number] => {
      const local = a - rot(u), y = Math.sin(local) * r / 0.88;
      const w = 0.64 * (1 - 0.28 * y);
      const depth = Math.sqrt(Math.max(0, w * w * (1 - y * y) - (Math.cos(local) * r) ** 2));
      return [Math.cos(a) * r * R, eggY(u) + Math.sin(a) * r * R, depth * R];
    };

    // Sun glint riding the upper shell and sliding across it, flashing as it passes.
    const beta = (u: number): number => 1.05 + glintDir * sweep * 0.5 * Math.sin(TAU * u + glintPhase);
    const flash = (u: number): number => {
      const x = 0.5 + 0.5 * Math.sin(TAU * u + glintPhase);
      return x * x;
    };

    // Sun rays behind the egg, upper right where the light comes from.
    fx.shape(sunBurst, {
      name: 'sunbeams',
      pos: u => [0.64 * R, eggY(u) + 0.62 * R, -0.34 * R],
      size: u => R * (0.92 + 0.08 * Math.cos(TAU * u + glintPhase)),
      rot: u => 0.15 * Math.sin(TAU * u + glintPhase),
      color: 'accent', color2: 'core', color3: 'primary', glow: 0.45,
      p: { rays: 8, sharp: 1.5, inner: 0.34, bloom: 0.9 },
      close: { size: u => 1 - u },
    });

    // Ground shadow under the egg; it tightens as the egg rises on its narrow side.
    fx.shape(eggShadow, {
      name: 'egg',
      facing: 'floor', pos: [0, groundY + 0.04 * R, 0],
      size: u => R * 0.86 * (1 - 0.12 * lift(u)),
      color: 'secondary', color2: 'primary', glow: 0,
      p: { width: 0.74, height: 0.32, bloom: 0.75 },
      close: { size: u => 1 - u },
    });

    // A turned shell under the enamel. Mesh tilt is clockwise about the away axis.
    fx.mesh({ name: 'egg', geometry: { kind: 'lathe', profile, segments: 22 },
      pos: u => [0, FLAT_DROP * eggY(u), eggY(u)],
      size: R, tilt: u => -rot(u), color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.32, emissive: 0.08, fallback: 'none', close: { size: u => 1 - u } });
    // The painted bands follow the visible surface, including the far shoulder on oblique views.
    fx.shape(stripedEgg, {
      name: 'egg',
      pos: u => [0, eggY(u), 0],
      size: () => R,
      rot,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { stripes: bands, band, phase: stripeShift, sun: u => SUN - rot(u), turn: rot },
      close: { size: u => 1 - u },
    });

    // The moving sun glint on the shell.
    fx.shape(sunGlint, {
      name: 'glint',
      pos: u => surface(u, beta(u), 0.46),
      size: u => R * glint * 0.72 * (0.8 + 0.5 * flash(u)),
      rot: u => 0.12 * Math.sin(TAU * u + glintPhase),
      color: 'core', color2: 'primary', color3: 'accent', glow: 0.75,
      p: {
        angle: 0.55, sheen: 0.66, width: 0.34, star: 0.78, inner: 0.12, bloom: 1,
        turn: u => 0.5 + glintDir * 0.4 * Math.sin(TAU * u + glintPhase),
      },
      close: { size: u => 1 - u },
    });

    // Sun sparkles twinkling on the shell around the glint.
    for (let i = 0; i < stars; i += 1) {
      const ang = fx.rand.range(0.05, 2.4);
      const ring = fx.rand.range(0.32, 0.63);
      const phase = fx.rand.next();
      const base = fx.rand.range(0.15, 0.26);
      const sway = fx.rand.range(-0.5, 0.5);
      const twinkle = (u: number): number => Math.pow(0.5 + 0.5 * Math.sin(TAU * (u + phase)), 2.5);
      fx.shape(sparkStar, {
        name: 'sparkles',
        pos: u => surface(u, ang, ring),
        size: u => R * base * (0.7 + 0.6 * twinkle(u)),
        rot: u => sway * 0.3 + 0.3 * Math.sin(TAU * (u + phase)),
        color: 'accent', color2: 'core', color3: 'primary', glow: 0.75,
        p: { points: 4, sharp: 4, inner: 0.1, radius: 0.68, bloom: 0.9 },
        close: { size: u => 1 - u },
      });
    }

    // Dust kicked out behind the rolling egg.
    fx.sprites({
      name: 'dust',
      sprite: 'puff',
      rate: dust * fx.intensity,
      life: [0.28, 0.5],
      from: { shape: 'point', at: [-0.18 * R, groundY + 0.05 * R] },
      depthOffset: p => (p.r[3] - 0.5) * R * (0.18 + 0.52 * p.u),
      dir: 2.4,
      spread: 0.8,
      speed: [0.3 * R, 1.0 * R],
      gravity: 0.9,
      drag: 1.6,
      size: [0.075 * R, 0.145 * R],
      sizeOver: keys([0, 0.5], [0.25, 1], [1, 0.75]),
      alphaOver: keys([0, 0], [0.12, 1], [0.55, 0.8], [1, 0]),
      color: ['accent', 'secondary', 'primary'],
      glow: 0.05,
      close: { size: u => 1 - Math.min(1, u / 0.4) },
    });

    // A soft rolling hum while it turns, and one sparkle as the glint catches the top of the shell.
    fx.sound('hum', { loop: true, volume: 0.14, pitch: 0.78 });
    fx.sound('sparkle', { at: 0.55, volume: 0.26, pitch: 1.18 });
  };
}

export default defineEffect({
  id: 'ambient.rolling-striped-egg',
  title: 'Rolling striped egg in sunlight',
  category: 'ambient',
  use: 'Play at ground level as a striped egg rolls along and catches a moving sun glint across its shell.',
  find: {
    en: ['rolling striped egg catching sunlight', 'striped egg rolling in the sun', 'sunlit striped egg', 'sun glint across eggshell', 'rolling egg sparkle'],
    zh: ['滚动条纹蛋', '阳光下的彩蛋', '滚动的彩蛋反光', '蛋壳上的阳光', '条纹蛋滚动'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 2,
  release: 0.4,
  extent: 1.75,
  extentMax: 1.95,
  kind: 'sweep',
  objects: ['egg'],
  params: {
    radius: { default: 0.95, min: 0.6, max: 1.0, about: 'Half-size of the egg in units.' },
    stripes: { default: 5, min: 3, max: 8, about: 'Number of painted bands around the shell.' },
    band: { default: 0.46, min: 0.18, max: 0.78, about: 'Thickness of each painted band as a share of its spacing.' },
    turns: { default: 1, min: 1, max: 3, about: 'Full rolls the egg takes in one loop.' },
    glint: { default: 0.5, min: 0.3, max: 0.85, about: 'Size of the sun glint on the shell.' },
    sweep: { default: 0.95, min: 0.2, max: 1.5, about: 'Arc the glint sweeps across the shell, in radians.' },
    sparkles: { default: 5, min: 2, max: 10, about: 'Number of sun sparkles twinkling on the shell.' },
    dust: { default: 16, min: 4, max: 32, about: 'Dust puffs kicked out per second.' },
  },
  variants: {
    quickRoll: { about: 'A small egg spins through two quick rolls with bold wide bands.', scale: 0.86, speed: 1.3, params: { turns: 2, radius: 0.74, stripes: 4, band: 0.6 } },
    bigSun: { about: 'A large golden egg rolls slowly under wide warm sunlight.', scale: 1.2, speed: 0.78, colors: ['#ffb43d', '#8f2f2f', '#ffe07a', '#fff6d2'], params: { radius: 0.96, glint: 0.68, sweep: 1.2, sparkles: 8 } },
    roseGlaze: { about: 'A rose and cream egg catches a long glossy glint across finer bands.', colors: ['#ff7a9c', '#7b2448', '#ffc96b', '#fff5e6'], params: { glint: 0.64, sweep: 1.25, stripes: 7, band: 0.36 } },
    quietDusk: { about: 'A small indigo dusk egg turns slowly with a faint glint and sparse dust.', speed: 0.7, colors: ['#9d8bf2', '#34276b', '#ffd28a', '#f6f0ff'], params: { radius: 0.8, glint: 0.34, sweep: 0.45, sparkles: 2, dust: 5 } },
  },
  build: paint(false),
  reduced: paint(true),
});
