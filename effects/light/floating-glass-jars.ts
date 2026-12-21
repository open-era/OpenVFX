import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { flameHalo, flames, glassJar, groundPool, refractFan } from '../../shapes/floating-glass-jars.ts';

const PERIOD = 3;
/** Height of the jar centres above the floor plane through the effect origin. */
const BASE_Y = 0.92;
/** Centre of the effect square: the middle of the jars and their rays above the floor. */
const CENTER_Y = 0.85;
/** Jar quad half-size at jarSize 1, in effect units. */
const JAR_SCALE = 0.68;

type Params = 'jars' | 'jarSize' | 'spread' | 'float' | 'bobRate' | 'flicker' | 'bend' | 'reach' | 'beams' | 'glints' | 'glintSize' | 'motes';

/** One builder for the full play and the calm (reduced-motion) play, so their layers, motion and sound never drift. */
function make(fx: Fx<Params>, calm: boolean): void {
  const pr = fx.p;
  const n = Math.max(1, Math.min(5, Math.round(pr.jars)));
  const jScale = JAR_SCALE * pr.jarSize;
  const spreadU = 1.75 * pr.spread;
  const bob = (calm ? 0.25 : 1) * pr.float;
  const cycles = Math.max(1, Math.min(6, Math.round(pr.bobRate)));
  const flick = (calm ? 0.3 : 1) * pr.flicker;
  const bend = (calm ? 0.35 : 1) * pr.bend;
  const rays = Math.max(3, Math.min(8, Math.round(pr.beams)));
  const reach = pr.reach;
  const seed = fx.rand.next() * TAU;
  const poolW = 0.60 * jScale * reach;
  const glintCount = Math.max(1, Math.round(pr.glints));
  const moteCount = Math.max(1, Math.round(pr.motes));
  const soft = fx.look.edge > 0.2;
  const closeShut = keys([0, 1], [0.45, 0]);
  const closeParticle = keys([0, 1], [0.34, 0]);

  // The motion the shaders compute from U is mirrored here for the moving halo volumes.
  const ph = (i: number): number => seed + i * 1.7;
  const jarX = (i: number): number => (n > 1 ? (i / (n - 1) - 0.5) * spreadU : 0);
  const jarBaseY = (i: number): number => BASE_Y + 0.10 * Math.sin(i * 2.3 + seed);
  const bobAt = (i: number, u: number): number => {
    const a = cycles * TAU * u;
    const p = ph(i);
    return bob * (0.72 * Math.sin(a + p) + 0.28 * Math.sin(2 * a + p * 1.3));
  };
  const swayAt = (i: number, u: number): number => {
    const a = cycles * TAU * u;
    return 0.26 * bob * Math.sin(a + ph(i) + 0.6);
  };
  const heatAt = (i: number, u: number): number => {
    const a = TAU * u;
    const p = ph(i);
    return 0.86 + flick * (0.14 * Math.sin(3 * a + p) + 0.10 * Math.sin(5 * a + p * 1.3) + 0.06 * Math.sin(a + p * 0.7));
  };

  const halfW = 0.5 * spreadU + 0.26 * bob + 0.60 * jScale + 0.10;
  const topRel = BASE_Y + 0.10 + bob + 0.85 * jScale - CENTER_Y;
  const botRel = CENTER_Y - (BASE_Y - 0.10 - bob - 0.75 * jScale);
  const halfH = Math.max(topRel, botRel) + 0.02;
  const close = { size: closeShut, alpha: closeShut };
  const jarMotion = { n, spread: spreadU, baseY: BASE_Y, bob, cycles, scale: jScale, seed };

  // 1. The suspended glass jars: the objects the candlelight is bent by and shines through.
  fx.shape(glassJar, {
    name: 'jars', pos: [0, CENTER_Y], size: [halfW, halfH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.12 : 0,
    p: { ...jarMotion, bend, flicker: flick, halfW, halfH, offY: CENTER_Y }, close,
  });

  // 2. The candle flames inside the jars, swaying and brightening with the flicker.
  fx.shape(flames, {
    name: 'flames', pos: [0, CENTER_Y], size: [halfW, halfH],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.85,
    p: { n, spread: spreadU, baseY: BASE_Y, bob, cycles, scale: jScale, flicker: flick, seed, halfW, halfH, offY: CENTER_Y },
    close,
  });

  // 3. A warm fire volume around each flame, bobbing with its jar; it draws the ordinary glow shape as fallback.
  for (let i = 0; i < n; i++) {
    fx.volume({
      name: 'flames', material: 'fire', fallback: flameHalo,
      pos: (u) => [jarX(i) + swayAt(i, u), jarBaseY(i) + bobAt(i, u) - 0.10 * jScale],
      size: 0.55 * jScale,
      thickness: 0.6, density: 0.9, turbulence: 0.35, flow: 0.5,
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.7,
      p: { heat: (u) => heatAt(i, u) }, close,
    });
    fx.light({
      name: 'flames', color: 'accent', intensity: (u) => 0.55 * heatAt(i, u),
      radius: 1.4 * jScale + 0.8, pos: [jarX(i), jarBaseY(i) - 0.10 * jScale],
    });
  }

  // 4. The warm caustic pool each jar throws on the floor, lying flat on the ground in a 3D host.
  const halfWc = 0.5 * spreadU + poolW + 0.15;
  const halfHc = 0.55 * poolW;
  fx.shape(groundPool, {
    name: 'caustics', space: 'ground', pos: [0, 0],
    size: [halfWc, halfHc],
    color: 'secondary', color2: 'primary', color3: 'core', glow: soft ? 0.5 : 0,
    p: {
      n, spread: spreadU, baseY: BASE_Y, bob, cycles, scale: jScale, bend, flicker: flick, seed,
      poolW, halfW: halfWc, halfH: halfHc,
    },
    close,
  });

  // 5. The refracted light: a converging bundle of bent rays from each jar onto a caustic focus on the floor.
  const halfWb = 0.5 * spreadU + 0.26 * bob + 0.85 * jScale + 0.12;
  const halfHb = CENTER_Y + 0.05;
  fx.shape(refractFan, {
    name: 'beams', pos: [0, CENTER_Y], size: [halfWb, halfHb],
    color: 'primary', color2: 'secondary', color3: 'core', glow: soft ? 0.6 : 0,
    p: {
      n, spread: spreadU, baseY: BASE_Y, bob, cycles, scale: jScale, bend, flicker: flick, seed,
      rays, width: 0.085, halfW: halfWb, halfH: halfHb, offY: CENTER_Y,
    },
    close,
  });

  // 6. Glints twinkling on the glass in 3D, drifting gently down as the jars bob.
  const glintH = 1.35 * jScale + 1.5 * bob;
  fx.field({
    name: 'glints', sprite: 'spark', rate: (glintCount / 1.12) * fx.intensity, life: [0.75, 1.5],
    from3d: { shape: 'box', w: spreadU + 0.9 * jScale, h: glintH, d: 0.9 * jScale, at: [0, BASE_Y + 0.06, 0] },
    speed: [0.10, 0.42], dir: -Math.PI / 2, spread: 2.6, tilt: 0.4,
    drag: 1.3, gravity: 0.55, gravityZ: 0.15, dragZ: 1.2,
    size: [pr.glintSize * 0.62, pr.glintSize * 1.15],
    sizeOver: keys([0, 0.18], [0.32, 1], [1, 0.12]),
    alphaOver: keys([0, 0], [0.14, 1], [0.55, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.95,
    close: { size: closeParticle },
  });

  // 7. Dust motes filling the air in 3D, drifting up through the candlelight in a curl.
  const boxTop = BASE_Y + 0.10 + bob + 0.35;
  const boxBottom = 0.12;
  fx.field({
    name: 'motes', sprite: 'mote', rate: (moteCount / 1.12) * fx.intensity, life: [0.75, 1.5],
    from3d: {
      shape: 'box', w: spreadU + 1.2 * jScale, h: boxTop - boxBottom, d: 1.0 * jScale,
      at: [0, 0.5 * (boxTop + boxBottom), 0],
    },
    speed: [0.06, 0.28], dir: Math.PI / 2, spread: 2.2, tilt: 0.5,
    drag: 0.5, gravity: -0.32, gravityZ: -0.05, dragZ: 0.5,
    flow: { strength: 0.12, scale: 0.45, scroll: 0.5, z: 0.15 },
    size: [0.035, 0.072],
    sizeOver: keys([0, 0.2], [0.3, 1], [1, 0.25]),
    alphaOver: keys([0, 0], [0.18, 0.9], [0.7, 0.7], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: 0.85,
    close: { size: closeParticle },
  });

  fx.sound('fire', { loop: true, pitch: 0.92, volume: 0.16 });
}

export default defineEffect({
  id: 'light.floating-glass-jars',
  title: 'Floating glass jars',
  category: 'light',
  use: 'Play above a floor where suspended glass jars hang in the air and their bobbing bends the flickering candlelight; place the origin on the floor beneath them and stop it when the scene ends.',
  find: {
    en: ['floating glass jars refracting candlelight', 'suspended glass jars bending candlelight', 'bobbing jars of candles', 'refracted candlelight through glass jars', 'floating candle jars'],
    zh: ['悬浮玻璃罐折射烛光', '漂浮的玻璃瓶烛光', '摇曳的玻璃罐中烛光', '玻璃罐折射烛光'],
  },
  events: ['fire.burn'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.7,
  attack: 0,
  extent: 1.7,
  extentMax: 2,
  center: [0, CENTER_Y],
  kind: 'lightcast',
  objects: ['jars'],
  params: {
    jars: { default: 3, min: 1, max: 5, about: 'Number of suspended glass jars.' },
    jarSize: { default: 1, min: 0.78, max: 1.3, about: 'Size of each glass jar.' },
    spread: { default: 1, min: 0.6, max: 1.25, about: 'Horizontal spacing between the suspended jars.' },
    float: { default: 0.15, min: 0.05, max: 0.26, about: 'How far each jar bobs up and down.' },
    bobRate: { default: 2, min: 1, max: 4, about: 'Bob cycles each jar makes in one loop.' },
    flicker: { default: 0.7, min: 0.2, max: 1, about: 'Strength of the candle flicker and flame sway.' },
    bend: { default: 0.6, min: 0.05, max: 1.2, about: 'How strongly the bobbing jars bend the refracted candlelight.' },
    reach: { default: 1, min: 0.7, max: 1.3, about: 'How far the refracted beams and floor pools spread.' },
    beams: { default: 4, min: 3, max: 8, about: 'Number of refracted light rays fanning out of each jar.' },
    glints: { default: 14, min: 5, max: 26, about: 'Number of glints twinkling on the glass.' },
    glintSize: { default: 0.07, min: 0.04, max: 0.095, about: 'Half-size of each glint on the glass.' },
    motes: { default: 36, min: 12, max: 70, about: 'Number of dust motes drifting in the candlelight.' },
  },
  variants: {
    storm: {
      about: 'Gusty air swings the jars hard, bending long bright rays in a fast flickering flame.',
      params: { float: 0.25, bobRate: 4, bend: 1.15, flicker: 1, reach: 1.2, motes: 52 },
    },
    still: {
      about: 'A slow gentle float with almost straight rays, steady soft flames and many small glints.',
      params: { float: 0.06, bobRate: 1, bend: 0.12, flicker: 0.25, reach: 1.15, beams: 6, glints: 22 },
    },
    amber: {
      about: 'Five smaller jars glow in deep amber light, crowded with glints and drifting motes.',
      colors: ['#ffb347', '#a44e1e', '#ffe08a', '#fff6d0'],
      params: { jars: 5, spread: 1.2, jarSize: 0.88, glints: 24, motes: 62, reach: 1.25 },
    },
    moonlit: {
      about: 'Pale blue candle flames hover in cool moonlight with a wide fan of short, soft rays.',
      colors: ['#9fc4ff', '#3c58a8', '#dfeeff', '#ffffff'],
      params: { flicker: 0.4, bobRate: 3, float: 0.1, beams: 7, reach: 0.85, motes: 20, glints: 20 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
