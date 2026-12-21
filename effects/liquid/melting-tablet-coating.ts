import { bump, defineEffect, ease } from '../../core/index.ts';
import { tabletCoating, tabletCore, tabletDrips, tabletPool } from '../../shapes/melting-tablet-coating.ts';

type Parameter = 'radius' | 'thickness' | 'melt' | 'reach' | 'drips' | 'glints' | 'gloss' | 'grain';

const duration = 2.8;
const wallUnit = 0.3;
const topHalf = 0.44;
const tabletHalf = 1.08;
const poolHalf = 1.1;
const poolForeshorten = 0.64;
const poolWobble = 1.14;
const poolShift = -0.05;

export default defineEffect({
  id: 'liquid.melting-tablet-coating',
  title: 'Melting tablet coating',
  category: 'liquid',
  use: 'Centre on a glossy film-coated tablet as its shiny shell melts, runs down the sides and pools around its base.',
  find: {
    en: ['glossy tablet coating melting', 'shiny pill shell melting off', 'candy coated tablet dissolving', 'tablet glaze dripping away', 'melting tablet film coat'],
    zh: ['药片糖衣融化', '片剂包衣融化', '光亮药片包衣滴落', '药片糖衣剥落', '糖衣融化流淌'],
  },
  events: ['pickup.item'],
  timing: 'once', duration,
  extent: 1.3, extentMax: 2.15,
  kind: 'liquid', objects: ['tablet'],
  params: {
    radius: { default: 1, min: 0.78, max: 1.25, about: 'Half-width of the tablet body.' },
    thickness: { default: 1, min: 0.65, max: 1.35, about: 'Side-wall height of the tablet.' },
    melt: { default: 1, min: 0.6, max: 1.35, about: 'How fast the glossy coating melts and runs off.' },
    reach: { default: 1, min: 0.8, max: 1.35, about: 'How far the melted pool spreads from the tablet.' },
    drips: { default: 5, min: 3, max: 8, about: 'Number of glossy runs down the tablet side.' },
    glints: { default: 9, min: 4, max: 12, about: 'Number of sparkles on the wet coating and pool.' },
    gloss: { default: 1, min: 0.4, max: 1.35, about: 'Strength of the wet reflections.' },
    grain: { default: 1, min: 0.3, max: 1.4, about: 'Coarseness of the exposed matte tablet core.' },
  },
  variants: {
    candyShell: {
      about: 'A thick red candy shell melts slowly into a wide glossy pool.',
      colors: ['#ff5b73', '#9d163d', '#ffd9e2'],
      params: { thickness: 1.28, gloss: 1.25, melt: 0.72, reach: 1.22 },
    },
    quickFizz: {
      about: 'A small thin blue tablet melts fast with many drip runs and a tight puddle.',
      colors: ['#35d8ff', '#1b4bc0', '#e8fbff'],
      params: { radius: 0.88, thickness: 0.78, melt: 1.32, reach: 0.9, drips: 8, glints: 10 },
      speed: 1.12,
    },
    chalkCore: {
      about: 'A large coarse yellow tablet leaves a matte chalky core as a slow gloss drips away.',
      colors: ['#ffc24a', '#a8431e', '#fff2cf'],
      params: { radius: 1.18, grain: 1.35, thickness: 1.15, melt: 0.68, drips: 4, glints: 6, gloss: 0.72 },
    },
  },
  build(fx) {
    const { radius, thickness, melt, reach, drips, glints, gloss, grain } = fx.p as Record<Parameter, number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, Math.PI * 2);
    const salt = fx.rand.next();
    const turn = fx.rand.range(-0.045, 0.045);

    // World layout: origin at the tablet's base centre; S is the shared quad half-size so every layer shrinks together.
    const top = wallUnit * thickness + topHalf * radius;
    const poolY = poolShift * reach;
    const bottom = poolY - poolForeshorten * reach * poolWobble;
    const side = Math.max(tabletHalf * radius, poolHalf * reach * poolWobble);
    const S = Math.max(side, top, -bottom) * 1.12;

    const rx = (tabletHalf * radius) / S;
    const ry = (topHalf * radius) / S;
    const wall = (wallUnit * thickness) / S;
    const cy = (wallUnit * thickness) / S;
    const prx = (poolHalf * reach) / S;
    const pry = (poolForeshorten * reach) / S;

    const meltWindow = Math.min(0.88, 0.82 / melt);
    const flowOf = (u: number) => ease.smooth(Math.min(1, Math.max(0, (u - 0.05) / meltWindow)));
    const spreadOf = (u: number) => 0.72 + 0.28 * ease.outCubic(Math.min(1, Math.max(0, (u - 0.03) / 0.74)));
    const vanish = (u: number) => 1 - ease.smooth(Math.min(1, Math.max(0, (u - 0.88) / 0.10)));
    const size = (u: number) => S * k * vanish(u);

    // 1. Pool spreads around the tablet foot; its ripples keep moving with the flow.
    fx.shape(tabletPool, {
      name: 'pool', space: 'ground', pos: [0, poolY], rot: turn, size, glow: 0,
      color: 'primary', color2: 'core', color3: 'secondary',
      p: { prx, pry, spread: spreadOf, flow: (u: number) => u * 2.4, gloss, phase, salt, crx: rx, cry: ry, bcy: -poolY / S },
    });
    // 2. The tablet body itself: the object the coating melts off.
    fx.shape(tabletCore, {
      name: 'tablet', rot: turn, size, glow: 0,
      color: 'core', color2: 'primary', color3: 'secondary',
      p: { rx, ry, cy, wall, grain, damp: flowOf, gloss, melt: flowOf, salt, phase },
    });
    // 3. Glossy film receding across the top face.
    fx.shape(tabletCoating, {
      name: 'coating', rot: turn, size, glow: 0,
      color: 'primary', color2: 'core', color3: 'secondary',
      p: { rx, ry, cy, melt: flowOf, flow: flowOf, gloss, salt, phase },
    });
    // 4. Thick glossy runs sliding down the front wall into beaded tips.
    fx.shape(tabletDrips, {
      name: 'drips', rot: turn, size, glow: 0,
      color: 'primary', color2: 'core', color3: 'secondary',
      p: { rx, ry, cy, wall, count: Math.round(drips), flow: flowOf, gloss, salt, phase },
    });

    // 5. Beads shed from the front wall into the pool; real gravity keeps the game's gravity option in charge.
    const rimMidY = (0.5 * wallUnit * thickness - topHalf * radius) * k;
    const beadCount = Math.max(1, Math.round(drips * 1.4 * fx.intensity));
    const lineFrom: [number, number] = [-0.62 * tabletHalf * radius * k, rimMidY];
    const lineTo: [number, number] = [0.62 * tabletHalf * radius * k, rimMidY];
    fx.sprites({
      name: 'drips', sprite: 'mote', at: 0.55, count: beadCount, emit: 1.35, life: [0.24, 0.4],
      from: { shape: 'line', from: lineFrom, to: lineTo },
      dir: -Math.PI / 2, spread: 1.4, speed: [0.08, 0.3], gravity: 5, drag: 0.35,
      size: [0.045 * radius * k, 0.085 * radius * k],
      sizeOver: (u) => ease.out(Math.min(1, u / 0.16)) * (1 - ease.smooth(Math.max(0, (u - 0.65) / 0.35))),
      alphaOver: 1, color: ['primary', 'secondary', 'primary'], glow: 0.25,
    });

    // 6. Sparkles on the wet coat first, then across the spreading pool.
    const topBase = Math.round(glints * 0.42);
    const topGlints = Math.max(1, Math.round(topBase * fx.intensity));
    const poolGlints = Math.max(1, Math.round((glints - topBase) * fx.intensity));
    fx.sprites({
      name: 'glints', sprite: 'flare', at: 0.08, count: topGlints, emit: 0.85, life: [0.25, 0.48],
      from: { shape: 'disc', r: 0.44 * rx * S * k, at: [0, wallUnit * thickness * k] },
      speed: [0, 0.12], gravity: 0, size: [0.04 * radius * k, 0.075 * radius * k],
      sizeOver: bump(0.35), alphaOver: 1, color: ['primary', 'core', 'primary'], glow: 0.55,
    });
    fx.sprites({
      name: 'glints', sprite: 'flare', at: 0.45, count: poolGlints, emit: 1.5, life: [0.3, 0.55],
      from: { shape: 'disc', r: 0.55 * prx * S * k, at: [0, poolY] },
      speed: [0, 0.16], gravity: 0, size: [0.035 * radius * k, 0.07 * radius * k],
      sizeOver: bump(0.35), alphaOver: 1, color: ['primary', 'core', 'primary'], glow: 0.55,
    });

    fx.sound('drip', { at: 0.2 * duration, volume: 0.3, pitch: 1.08 });
    fx.sound('drip', { at: 0.5 * duration, volume: 0.24, pitch: 0.9 });
    fx.sound('splash', { at: 0.76 * duration, volume: 0.22, pitch: 0.86 });
  },
});
