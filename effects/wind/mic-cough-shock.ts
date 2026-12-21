import { defineEffect, ease, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { coughRipple, coughWarp } from '../../shapes/mic-cough-shock.ts';

export default defineEffect({
  id: 'wind.mic-cough-shock',
  title: 'Cough rippling air at a microphone',
  category: 'wind',
  use: 'Place on a microphone capsule when someone coughs into it: a short pressure ring bends the air around the capsule and throws a little breath cloud and spittle forward.',
  find: {
    en: ['cough distorting air around microphone', 'cough into microphone', 'air ripple around mic', 'short cough air distortion', 'mic pop air shock'],
    zh: ['咳嗽扭曲麦克风周围空气', '对着麦克风咳嗽', '话筒周围空气波纹', '麦克风前气流折射'],
  },
  events: ['hit.light', 'enemy.alert'],
  timing: 'once',
  duration: 0.9,
  extent: 1.95,
  extentMax: 2.45,
  kind: 'shimmer',
  objects: [],
  needs: ['scene-image'],
  elemental: true,
  params: {
    reach: { default: 1.5, min: 1.0, max: 2.1, about: 'Radius the warped air ring expands to around the microphone.' },
    bend: { default: 0.2, min: 0.08, max: 0.32, about: 'How strongly the cough air bends the scene and thickens the ring of compressed air.' },
    ripple: { default: 0.11, min: 0.03, max: 0.2, about: 'Wobble of the air rings, in effect units.' },
    waves: { default: 5, min: 2, max: 9, about: 'Number of pressure ripples around each air ring.' },
    width: { default: 0.1, min: 0.055, max: 0.16, about: 'Thickness of the leading air band, in effect units.' },
    puffs: { default: 32, min: 10, max: 60, about: 'Breath puffs in the cough burst.' },
    spray: { default: 22, min: 6, max: 44, about: 'Spittle droplets flung out by the cough.' },
    speed: { default: 2.4, min: 1.2, max: 3.6, about: 'Speed the cough air bursts outward, in units per second.' },
  },
  variants: {
    dryTick: {
      about: 'A tiny dry tick: a thin tight ring of air and a few flying specks.',
      params: { reach: 1.05, bend: 0.1, ripple: 0.05, width: 0.065, puffs: 12, spray: 28, speed: 2 },
    },
    wetHack: {
      about: 'A heavy wet hack: a broad churning ring, a thick cloud and a heavy spray of spittle.',
      colors: ['#2f86c9', '#1c4a72', '#9fe8ff', '#ffffff'],
      params: { reach: 1.85, bend: 0.24, ripple: 0.17, waves: 7, width: 0.13, puffs: 50, spray: 42, speed: 2.8 },
    },
    sneezeBlast: {
      about: 'A big explosive sneeze: the widest, fastest ring with every puff and droplet flung out.',
      params: { reach: 2.1, bend: 0.32, ripple: 0.2, waves: 9, width: 0.14, puffs: 60, spray: 44, speed: 3.5 },
      speed: 1.15,
    },
    quietMuffle: {
      about: 'A quiet muffled cough behind a hand: a slow, soft ring with almost no spray.',
      params: { reach: 1.15, bend: 0.08, ripple: 0.04, waves: 3, width: 0.12, puffs: 36, spray: 6, speed: 1.3 },
      speed: 0.78,
    },
  },
  build(fx) {
    const { reach, bend, ripple, waves, width, puffs, spray, speed } = fx.p as Record<
      'reach' | 'bend' | 'ripple' | 'waves' | 'width' | 'puffs' | 'spray' | 'speed', number>;
    const calm = fx.reduced;
    const soft = fx.look.edge > 0.2;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(waves);
    const phase = fx.rand.next();
    const ringSize = reach * 1.12 * k;
    const wobble = (ripple * (calm ? 0.55 : 1)) / ringSize;
    const band = keys([0, 0.35], [0.1, 1], [0.5, 0.88], [0.82, 0.4], [1, 0]);
    const mouth = [-0.2 * k, 0, 0] as const;

    // 1. The air around the microphone visibly bends: a short wobbly pressure ring warps the scene, and the
    //    same ripple is drawn as a wobbly shell of compressed air so flat themes, reduced motion and three.js
    //    keep the moment even though the scene warp does not run there.
    fx.post(coughWarp, {
      name: 'airWarp', anchored: true, dur: 0.62, fallback: 'none',
      p: {
        strength: bend * k, start: 0.14, end: reach * 0.92 * k,
        width: 0.44 * k, ripple, waves: n, phase, pulse: 0.62,
      },
    });
    fx.shape(coughRipple, {
      name: 'airWarp', dur: 0.8, size: ringSize,
      color: 'primary', color2: 'accent', color3: 'secondary',
      glow: soft ? 0.5 : 0,
      p: {
        start: 0.1, end: 0.79,
        width: (u) => (width * 0.5 / ringSize) * band(u),
        ripple: wobble, bulge: bend, waves: n, phase,
        echo: 0.78, fringe: 0.68, bloom: 1,
      },
    });

    // 2. The hot pop at the capsule as the cough breaks against the microphone.
    const popR = (0.2 + 0.55 * bend) * k;
    fx.shape(disc, {
      name: 'pop', dur: 0.22, size: (u) => popR * keys([0, 0.55], [0.22, 1], [0.7, 0.82], [1, 0])(u),
      color: 'core', color2: 'accent', glow: soft ? 0.85 : 0,
      p: { radius: 0.84, hole: -0.1, bloom: 1 },
    });
    fx.light({
      name: 'pop', color: 'accent', pos: [0, 0],
      intensity: keys([0, 0], [0.08, 1.1], [0.5, 0.3], [1, 0]),
      radius: 1.1 + 0.7 * reach * k,
    });

    // 3. The cough itself: a warm 3D cone of breath puffs blown across the microphone, spreading through
    //    depth so it reads as volumes of air around the capsule, not a card.
    fx.field({
      name: 'breath', sprite: 'puff',
      count: Math.max(2, Math.round(puffs * fx.intensity)),
      emit: 0.1,
      life: [0.3, 0.62],
      from3d: { shape: 'cone', at: [mouth[0], mouth[1], mouth[2]], h: 0.26, r: 0.36 },
      dir: 0, tilt: 0, spread: 0.5,
      speed: [0.72 * speed * k, 1.45 * speed * k],
      gravity: -0.5, gravityZ: 0, drag: 2.4, dragZ: 2.2,
      flow: { strength: calm ? 0.18 : 0.5, scale: 0.42, scroll: 0.8, z: 0.35 },
      size: [0.28 * k, 0.58 * k],
      sizeOver: keys([0, 0.18], [0.22, 0.72], [0.58, 1], [1, 0]),
      alpha: soft ? 0.82 : 1,
      alphaOver: keys([0, 0], [0.1, 1], [0.55, 0.78], [0.88, 0], [1, 0]),
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.32 : 0,
    });

    // 4. Spittle droplets thrown forward and down out of the same 3D cone.
    fx.field({
      name: 'droplets', sprite: 'mote',
      count: Math.max(2, Math.round(spray * fx.intensity)),
      emit: 0.08,
      life: [0.24, 0.5],
      from3d: { shape: 'cone', at: [mouth[0], mouth[1], mouth[2]], h: 0.22, r: 0.28 },
      dir: 0, tilt: 0, spread: 0.5,
      speed: [0.75 * speed * k, 1.55 * speed * k],
      gravity: 2.4, gravityZ: 0, drag: 2.6, dragZ: 2.4,
      size: [0.06 * k, 0.11 * k],
      sizeOver: keys([0, 0.4], [0.15, 1], [0.7, 0.85], [1, 0]),
      aspect: [1.5, 2.8], rot: 'velocity',
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.7 : 0,
    });

    fx.feel({ shake: 0.08, zoom: 0.012 });
    fx.sound('hiss', { at: 0, volume: 0.55, pitch: 1.15 });
    fx.sound('pop', { at: 0.015, volume: 0.6, pitch: 0.9 });
  },
});
