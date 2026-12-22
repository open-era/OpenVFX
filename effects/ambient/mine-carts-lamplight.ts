import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { cartBody, cartWheels, lampPost, mineLamplight, mineRails, mineShadow } from '../../shapes/mine-carts-lamplight.ts';

type P = 'travel' | 'cartSize' | 'lampSpread' | 'lampHeight' | 'lightSize' | 'poolWidth' | 'flicker' | 'dust' | 'sparks';

// Local model units: two carts centred at x = -0.82 and +0.82, 1 unit tall, wheels on axles at ±0.42 from each centre.
const CART_CENTRE = 0.82;
const AXLE_OFFSETS = [-1.22, -0.42, 0.42, 1.22] as const;
const WHEEL_RADIUS = 0.27;
const LAMP_AWAY = 0.42;
const LANTERN_Z = 0.80;

const shut = { size: (u: number): number => Math.max(0, 1 - u * 1.15) };

/** One builder for the full and the calm reduced-motion version, so they cannot drift apart. */
function make(fx: Fx<P>, calm: boolean): void {
  const p = fx.p as Record<P, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const D = fx.duration;
  const phase = fx.rand.angle();
  const flickPhase = fx.rand.angle();
  const wheelPhase = fx.rand.angle();

  const H = p.cartSize * k;
  const A = p.travel * k;
  const swing = calm ? 0.2 : 1;
  const lampX = p.lampSpread * k;
  const lampH = p.lampHeight * k;
  const away = LAMP_AWAY * k;
  const lanternY = LANTERN_Z * lampH;
  const rx = 0.95 * p.lightSize * k;
  const ry = 0.55 * p.lightSize * p.poolWidth * k;
  const cy = 0.22 * k;
  const flick = p.flicker * (calm ? 0.3 : 1);
  const gauge = 0.34 * H;
  const railW = 0.12 * k;
  const ties = 0.34 * k;
  const tieW = 0.11 * k;
  const tieLen = gauge + 0.18 * k;
  const railsHalf = A + 1.5 * H + 0.4 * k;
  const haloR = 0.32 * p.lightSize * k;

  // The train rolls back and forth along the track, one pass each way per period.
  const xTrain = (u: number): number => A * swing * Math.sin(TAU * u + phase);
  const x0 = xTrain(0);
  const roll = (u: number): number => wheelPhase + (xTrain(u) - x0) / (WHEEL_RADIUS * H);
  const trainHalf = (CART_CENTRE + 0.72) * H;
  const trainX = (u: number): number => xTrain(u);

  const heat = (side: number) => (u: number): number =>
    0.86 + 0.14 * p.flicker * (calm ? 0.35 : 1) *
      (0.62 * Math.sin(TAU * 3 * u + flickPhase + side * 1.7) + 0.38 * Math.sin(TAU * 7 * u + flickPhase * 2.3 + side));

  // ---- Ground: the two pools of lamplight, flickering and dimming as the carts pass beneath each lamp.
  fx.shape(mineLamplight, {
    name: 'lamplight', space: 'ground', pos: [0, 0, 0], size: [lampX + rx + 0.05 * k, cy + ry + 0.05 * k],
    color: 'core', color2: 'secondary', color3: 'primary', alpha: 1, glow: flat ? 0 : 0.35,
    p: {
      lamp: lampX, rx, ry, cy, flick, phase: flickPhase, cartX: trainX, cartHalf: 1.15 * H,
    },
    close: { alpha: shut.size, p: {
      rx: (u: number): number => Math.max(0, 1 - u * 1.15),
      ry: (u: number): number => Math.max(0, 1 - u * 1.15),
    } },
  });

  // ---- Ground: two steel rails and their sleepers, lying lit on the floor along the track.
  fx.shape(mineRails, {
    name: 'rails', space: 'ground', pos: [0, 0, 0], size: [railsHalf + 0.06 * k, tieLen + 0.06 * k],
    color: 'primary', color2: 'secondary', color3: 'core', alpha: 1, glow: 0,
    p: { half: railsHalf, gauge, railW, tieGap: ties, tieW, tieLen },
    close: { alpha: shut.size, p: { half: (u: number): number => Math.max(0, 1 - u * 1.15) } },
  });

  // ---- Ground: soft cast shadows sliding under the carts.
  fx.shape(mineShadow, {
    name: 'shadows', space: 'ground', pos: [0, 0, 0], size: [A + trainHalf + 0.09 * k, 0.30 * H + 0.06 * k],
    color: 'dark', color2: 'dark', alpha: 1, glow: 0,
    p: { cartX: trainX, spacing: CART_CENTRE * H, rx: 0.72 * H, ry: 0.30 * H },
    close: { alpha: shut.size, p: {
      rx: (u: number): number => Math.max(0, 1 - u * 1.15),
      ry: (u: number): number => Math.max(0, 1 - u * 1.15),
    } },
  });

  // ---- The two lamp posts standing behind the track, each with a warm halo and a light on its lantern.
  fx.mesh({
    name: 'lamps', geometry: lampPost, size: lampH, pos: [0, away, 0], radius: lampX, count: 2, variation: 0,
    rot: 0, tilt: 0, color: 'secondary', color2: 'primary', color3: 'core', rim: 0.58, emissive: 0.14,
    fallback: 'none', close: shut,
  });
  for (const side of [-1, 1] as const) {
    const warm = heat(side);
    const pos: readonly [number, number, number] = [side * lampX, lanternY, -away];
    if (flat) {
      fx.shape(disc, {
        name: 'lamplight', pos, size: (u: number): number => haloR * 1.55 * (0.86 + 0.16 * warm(u)),
        color: 'primary', color2: 'core', alpha: 1, glow: 0, p: { radius: 0.62, hole: -0.2, bloom: 0.5 }, close: shut,
      });
    } else {
      fx.shape(glow, {
        name: 'lamplight', pos, size: (u: number): number => haloR * (0.9 + 0.16 * warm(u)),
        color: 'primary', color2: 'core', alpha: (u: number): number => 0.62 + 0.32 * warm(u),
        glow: 0.9, p: { radius: 1, power: 2 }, close: shut,
      });
    }
    fx.light({
      name: 'lamplight', pos, color: 'primary', radius: rx * 1.7,
      intensity: (u: number): number => k * (0.72 + 0.36 * warm(u)),
      close: { alpha: (u: number): number => Math.max(0, 1 - u * 1.15) },
    });
  }

  // ---- The carts: a pair of solid open tubs on four spoked axles, rolling along the track.
  fx.mesh({
    name: 'carts', geometry: cartBody, size: H, pos: (u: number): [number, number, number] => [xTrain(u), 0, 0],
    rot: 0, tilt: 0, count: 1, variation: 0,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.56, emissive: 0.1, fallback: 'none', close: shut,
  });
  for (const off of AXLE_OFFSETS) {
    fx.mesh({
      name: 'carts', geometry: cartWheels, size: H,
      pos: (u: number): [number, number, number] => [xTrain(u) + off * H, 0, WHEEL_RADIUS * H],
      rot: 0, tilt: roll, count: 1, variation: 0,
      color: 'secondary', color2: 'primary', color3: 'core', rim: 0.5, emissive: 0.08, fallback: 'none', close: shut,
    });
  }

  // ---- Dust motes drifting in the lamplight, spread through the air in three dimensions.
  fx.field({
    name: 'dust', sprite: 'mote', rate: p.dust * fx.intensity, life: [1, 2],
    from3d: { shape: 'box', at: [0, 0.78 * k, -0.28 * k], w: 3.6 * k, h: 1.15 * k, d: 1.0 * k },
    speed: [0.04, 0.2], drag: 0.7, gravity: -0.035, gravityZ: 0.02, dragZ: 0.7,
    flow: { strength: 0.06, scale: 0.9, scroll: 0.5, z: 0.035 },
    size: [0.028 * k, 0.058 * k], sizeOver: keys([0, 0.55], [0.3, 1], [1, 0.75]), alphaOver: fade(0.22, 0.35),
    color: ['core', 'accent', 'primary'], glow: 0.85, close: shut,
  });

  // ---- Glowing sparks kicked up from the rails as the iron wheels roll over them.
  fx.field({
    name: 'sparks', sprite: 'spark', rate: p.sparks * fx.intensity, life: [0.5, 1],
    from3d: { shape: 'box', at: [0, 0.07 * k, 0], w: 2 * (A + 1.5 * H), h: 0.04, d: 0.86 * H },
    dir: Math.PI / 2, spread: 1.1, speed: [0.35, 1.35], gravity: 2.6, drag: 0.8,
    size: [0.02 * k, 0.045 * k], aspect: [1.4, 2.4], rot: 'velocity',
    sizeOver: (u: number): number => 1 - 0.75 * u, alphaOver: keys([0, 0], [0.08, 1], [0.45, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.9, close: shut,
  });

  fx.sound('hum', { loop: true, volume: 0.16, pitch: 0.55 });
}

export default defineEffect({
  id: 'ambient.mine-carts-lamplight',
  title: 'Mine carts rolling through lamplight',
  category: 'ambient',
  use: 'Place along a mine track lit by two lamp posts to show a pair of solid mine carts rolling back and forth through pools of flickering lamplight.',
  find: {
    en: ['mine carts rolling through lamplight', 'carts rolling past mine lamps', 'lamplit mine track with ore carts', 'ore carts shuttling through lamplight', 'mine lamp glow on rolling carts'],
    zh: ['矿车在灯光中滚动', '矿灯照亮矿车轨道', '矿井里来回滚动的矿车', '灯光下的矿车', '矿车穿过矿灯'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.6, attack: 0.2,
  extent: 2.5, extentMax: 3.2, center: [0, 0.52],
  kind: 'glow', objects: ['carts', 'lamps', 'rails'], needs: ['light'],
  params: {
    travel: { default: 0.85, min: 0.45, max: 1.15, about: 'Half-distance the cart train rolls along the track.' },
    cartSize: { default: 0.62, min: 0.46, max: 0.72, about: 'Height of each mine cart in units.' },
    lampSpread: { default: 1.5, min: 1.2, max: 1.85, about: 'Half the distance between the two lamp posts.' },
    lampHeight: { default: 1.3, min: 1.0, max: 1.6, about: 'Height of the lamp posts in units.' },
    lightSize: { default: 1, min: 0.7, max: 1.35, about: 'Reach of each pool of lamplight and its lantern halo.' },
    poolWidth: { default: 1, min: 0.7, max: 1.35, about: 'How wide the lamplight pools spread across the track.' },
    flicker: { default: 0.5, min: 0, max: 1, about: 'How much the lamplight wavers and dims, 0 for steady lamps.' },
    dust: { default: 14, min: 4, max: 34, about: 'Dust motes drifting in the lamplight each second.' },
    sparks: { default: 8, min: 0, max: 26, about: 'Glowing sparks kicked from the rails each second; 0 for none.' },
  },
  variants: {
    amberLantern: {
      about: 'Warm amber lamps light a slow, heavy train through thick drifting dust.',
      colors: ['#ffb347', '#7a3a1e', '#ffe6a6', '#fff7df'], speed: 0.72,
      params: { travel: 0.72, cartSize: 0.68, lightSize: 1.2, poolWidth: 1.15, flicker: 0.85, dust: 30 },
    },
    ghostTrain: {
      about: 'Cool blue lamps light two pale carts with no sparks and only a few drifting motes.',
      colors: ['#8fdcff', '#27436e', '#d9f6ff', '#ffffff'], speed: 0.82,
      params: { cartSize: 0.68, lightSize: 1.25, flicker: 0.12, dust: 6 },
      parts: { sparks: { off: true } },
    },
    rush: {
      about: 'A fast, small train rattles through tight bright pools in a shower of sparks.',
      colors: ['#ff7a3d', '#5a1f24', '#ffd15c', '#fff4e0'], speed: 1.45,
      params: { travel: 1.08, cartSize: 0.5, lightSize: 0.78, poolWidth: 0.78, flicker: 0.9, dust: 22, sparks: 24 },
    },
    wideBeam: {
      about: 'Tall lamps throw broad overlapping pools across a short stretch of track.',
      speed: 0.85,
      params: { lampHeight: 1.6, lampSpread: 1.25, lightSize: 1.35, poolWidth: 1.3, flicker: 0.25, travel: 0.7 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
