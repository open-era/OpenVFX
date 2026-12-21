import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { floodWater, mudPlug, tunnelMouth } from '../../shapes/mud-plug.ts';

type Params = 'mouth' | 'plugSize' | 'swell' | 'lumps' | 'flood' | 'spray' | 'speed' | 'crumbs';

const D = 2.2;
const CLOSE_START = 1.72;
const GROW_START = 0.14;
const OPENING = 0.6;

function make(fx: Fx<Params>, calm: boolean): void {
  const { mouth, plugSize, swell, lumps, flood, spray, speed, crumbs } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = mouth * k;
  const sc = (mouth / 1.7) * k;
  const growEnd = 0.34 + swell;
  const closeSpan = D - CLOSE_START;
  const lumpPhase = fx.rand.range(0, Math.PI * 2);
  const offX = fx.rand.range(-0.02, 0.02) * R;
  const offY = fx.rand.range(-0.018, 0.018) * R;

  const endScale = (t: number): number => 1 - ease.smooth(clamp01((t - CLOSE_START) / closeSpan));
  const frameIn = (t: number): number => 0.8 + 0.2 * ease.outCubic(clamp01(t / 0.16));
  const growAt = (t: number): number => {
    const w = clamp01((t - GROW_START) / Math.max(0.2, growEnd - GROW_START));
    const g = ease.smooth(w);
    if (t > growEnd) {
      const dt = t - growEnd;
      return g * (1 + 0.025 * Math.sin(dt * 17) * Math.exp(-dt * 6.5));
    }
    return g;
  };
  const plugUvR = (t: number): number => 0.6786 * plugSize * growAt(t) / frameIn(t);

  // ---- the clay tunnel mouth (object): a rough sediment arch with a dark bore, opening in then closing out.
  fx.shape(tunnelMouth, {
    name: 'tunnel', dur: D,
    size: (u) => R * frameIn(u * D) * endScale(u * D),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.1,
    p: { opening: OPENING, wear: 1, phase: lumpPhase, wet: 0.55 },
  });

  // ---- the flood inside the passage: churning water with a wavy surface and foam squeezed round the plug.
  fx.shape(floodWater, {
    name: 'flood', dur: D,
    size: (u) => R * frameIn(u * D) * endScale(u * D),
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0.22,
    p: {
      opening: OPENING,
      level: (u) => flood + 0.05 * growAt(u * D),
      flow: calm ? 0.25 : 0.55 + 0.2 * speed,
      churn: calm ? 0.35 : 0.75 + 0.12 * speed,
      plug: (u) => plugUvR(u * D),
      phase: lumpPhase,
    },
  });

  // ---- the mud plug: swells from the middle of the passage until it fills and seals the opening.
  const plugDur = D - GROW_START;
  fx.shape(mudPlug, {
    name: 'plug', at: GROW_START, dur: plugDur, pos: [offX, -0.02 * R + offY],
    size: (u) => {
      const t = GROW_START + u * plugDur;
      return R * 0.78 * plugSize * growAt(t) * endScale(t);
    },
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.06,
    p: {
      lumps: Math.round(lumps),
      phase: lumpPhase,
      swell: (u) => clamp01((GROW_START + u * plugDur) / growEnd),
      rough: 1,
      sheen: calm ? 0.55 : 0.85,
    },
  });

  // ---- water jets squeezed out around the swelling plug, arcing outward and drooping under their own weight.
  const angles = [2.28, 0.9, 2.95, 0.22, 1.58];
  const span = growEnd - GROW_START;
  for (let i = 0; i < angles.length; i += 1) {
    const a = (angles[i] ?? 0) + fx.rand.range(-0.14, 0.14);
    const start = GROW_START + span * (0.1 + 0.15 * i);
    const dur = Math.min(0.55, Math.max(0.3, growEnd - start + 0.16));
    const r0 = R * 0.52;
    const x0 = Math.cos(a) * r0;
    const y0 = Math.sin(a) * r0 * 0.95 - 0.04 * R;
    const L = (R * 1.0 + speed * 0.22) * (calm ? 0.72 : 1);
    const curl = fx.rand.range(-0.22, 0.22);
    const dx = Math.cos(a + curl);
    const dy = Math.sin(a + curl);
    const droop = (R * 0.42 + speed * 0.09) * (calm ? 0.6 : 1);
    const w0 = R * 0.135 * (0.75 + 0.075 * speed) * (calm ? 0.6 : 1);
    const widthCurve = keys([0, 0], [0.08, 1], [0.5, 0.9], [1, 0]);
    fx.ribbon({
      name: 'jet', at: start, dur,
      path: (s): Vec2 => [x0 + dx * L * s, y0 + dy * L * s * 0.72 - droop * s * s],
      head: (u) => ease.outCubic(clamp01(u / 0.55)),
      tail: (u) => ease.in(clamp01((u - 0.42) / 0.58)),
      width: (u) => w0 * widthCurve(u),
      taper: (s) => 1 - 0.7 * s,
      segments: 14,
      color: ['core', 'accent', 'core'], glow: 0.35,
    });
  }

  // ---- water droplets flung out as the plug squeezes the passage shut.
  const sprayAt = Math.max(0.06, growEnd - 0.3);
  const sprayCount = Math.max(1, Math.round(spray * fx.intensity * (calm ? 0.3 : 1)));
  const vScale = (calm ? 0.5 : 1) * k;
  fx.sprites({
    name: 'spray', sprite: 'mote', count: sprayCount, at: sprayAt, emit: 0.4,
    from: { shape: 'ring', r: 0.5 * R * plugSize },
    speed: [speed * 0.6 * vScale, speed * 1.1 * vScale],
    gravity: 5.2, drag: 1.5, life: [0.34, 0.56],
    size: [0.065 * sc, 0.14 * sc], aspect: [1, 1.3],
    sizeOver: fall(0.3, ease.out), alphaOver: fall(0.5),
    color: ['core', 'accent', 'secondary'], glow: 0.55,
  });

  // ---- a few drops leak from under the seated plug and fall away.
  const dripAt = Math.min(growEnd + 0.1, 1.22);
  fx.sprites({
    name: 'spray', sprite: 'mote', count: Math.max(1, Math.round(6 * fx.intensity * (calm ? 0.4 : 1))),
    at: dripAt, emit: 0.26,
    from: { shape: 'line', from: [-0.3 * R, -0.58 * R], to: [0.3 * R, -0.58 * R] },
    dir: -Math.PI / 2, spread: 0.35, speed: [0.2 * k, 0.9 * k], gravity: 7.5, drag: 0.3,
    life: [0.3, 0.48], size: [0.05 * sc, 0.095 * sc],
    sizeOver: fall(0.3, ease.out), alphaOver: fall(0.5),
    color: ['core', 'accent'], glow: 0.5,
  });

  // ---- clods of clay shaken loose as the plug seats itself.
  fx.sprites({
    name: 'crumbs', sprite: 'shard', count: Math.max(1, Math.round(crumbs * fx.intensity * (calm ? 0.35 : 1))),
    at: Math.max(0.1, growEnd - 0.14), emit: 0.24,
    from: { shape: 'ring', r: 0.52 * R * plugSize },
    speed: [0.9 * k, 2.1 * k], gravity: 8.5, drag: 0.9, spin: calm ? 0 : [-7, 7],
    life: [0.3, 0.5], size: [0.05 * sc, 0.1 * sc], aspect: [1.2, 2], rot: [0, 6.28],
    sizeOver: fall(0.3, ease.out), alphaOver: fall(0.45),
    color: ['secondary', 'primary', 'accent'], glow: 0.05,
  });

  fx.sound('water', { at: 0.04, volume: 0.45, pitch: 0.82 });
  fx.sound('splash', { at: GROW_START + 0.04, volume: 0.5, pitch: 0.9 });
  fx.sound('bubble', { at: Math.max(0.1, growEnd - 0.02), volume: 0.35, pitch: 0.75 });
  fx.sound('drip', { at: Math.min(growEnd + 0.3, 1.55), volume: 0.25, pitch: 1 });
  if (!calm) fx.feel({ at: growEnd, shake: 0.09 });
}

export default defineEffect({
  id: 'earth.mud-plug',
  title: 'Mud plug seals flooded tunnel',
  category: 'earth',
  kind: 'deform',
  objects: ['tunnel'],
  use: 'Place on a flooded clay tunnel mouth when a swell of mud squeezes the water out and plugs the passage shut.',
  find: {
    en: ['mud plug', 'flooded tunnel', 'mud blocks tunnel', 'flooded passage sealed', 'mud slide plug', 'tunnel seal', 'water squeezed out of tunnel'],
    zh: ['泥塞封堵隧道', '泥浆堵住淹水隧道', '洪水隧道被封', '泥块堵住通道', '隧道堵水', '泥浆封堵'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: D,
  extent: 3,
  center: [0, 0],
  extentMax: 4.3,
  elemental: true,
  params: {
    mouth: { default: 1.7, min: 1.25, max: 2.15, about: 'Half-size of the clay tunnel mouth in units; everything scales with it.' },
    plugSize: { default: 1.08, min: 1, max: 1.28, about: 'How far the mud plug bulges past the tunnel opening.' },
    swell: { default: 0.58, min: 0.35, max: 0.85, about: 'Seconds the mud takes to swell and seal the passage.' },
    lumps: { default: 5, min: 3, max: 7, about: 'Number of mud lobes in the plug; rounded to a whole number.' },
    flood: { default: 0.4, min: 0.16, max: 0.54, about: 'Height of the flood water in the passage as a share of the mouth half-size.' },
    spray: { default: 24, min: 6, max: 44, about: 'Water droplets squeezed out around the swelling plug.' },
    speed: { default: 3.6, min: 2, max: 5.6, about: 'Speed the squeezed water and droplets fly outward, in units per second.' },
    crumbs: { default: 9, min: 2, max: 20, about: 'Clods of clay shaken loose as the plug seals.' },
  },
  variants: {
    redClay: {
      about: 'Warm red clay walls with silty flood water and a fast heavy plug.',
      colors: ['#c4713f', '#6a3220', '#ffcf8a', '#fff3dd'],
      params: { swell: 0.48, plugSize: 1.12, speed: 4.2, spray: 28 },
      speed: 1.05,
    },
    peatBog: {
      about: 'Dark peat sludge oozing slowly into a wider, lumpier plug with only a few drops.',
      colors: ['#7b6a3a', '#3d3220', '#d9c778', '#fbf5d2'],
      params: { swell: 0.82, plugSize: 1.22, lumps: 7, speed: 2.6, spray: 10, crumbs: 14 },
      speed: 0.85,
    },
    flashFlood: {
      about: 'A violent burst of water as a quick plug slams shut the passage, throwing a storm of droplets.',
      colors: ['#3aa9e0', '#24458a', '#ffd27a', '#f2fbff'],
      params: { swell: 0.35, mouth: 1.75, spray: 42, speed: 5.4, crumbs: 18 },
      shake: 1.5,
    },
    stillSeep: {
      about: 'A calm, small seep: gentle water, a modest slow plug and almost no spray.',
      colors: ['#8a8f6a', '#3f4430', '#e0d9a0', '#f6f4e0'],
      params: { swell: 0.72, plugSize: 1.04, speed: 2.2, spray: 7, crumbs: 3, mouth: 1.35 },
      speed: 0.9,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
