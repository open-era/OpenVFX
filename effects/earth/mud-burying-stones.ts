import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { mudMound, mudPool, rockLump } from '../../shapes/mud-bury.ts';

type Param = 'radius' | 'rise' | 'spread' | 'tongues' | 'stones' | 'stoneSize' | 'spatter' | 'clods' | 'wet';

const D = 2.8;

/** Shared builder for the full and reduced-motion versions (`calm` keeps the same burial, only gentler debris). */
function bury(fx: Fx<Param>, calm: boolean): void {
  const { radius, rise, spread, tongues, stones: nStones, stoneSize, spatter, clods, wet } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const turn = fx.rand.angle();
  const slickTurn = fx.rand.angle();
  const flow = calm ? 0.35 : 1;

  // Timeline in seconds: the mud heaves up over the stones in `rise`, holds and sags, then sinks into the slick.
  const tRise = rise;
  const uRise = clamp01(tRise / D);
  const tSurge = rise * 0.62;

  const grow = (u: number): number => 0.10 + 0.90 * Math.pow(clamp01(u / uRise), 1.6);
  // After the crest reaches full height the heap slowly sags, then sinks away into the slick as it erodes.
  const settle = (u: number): number => 1 - 0.09 * ease.smooth(clamp01((u - uRise) / Math.max(0.06, 0.58 - uRise)));
  const sink = (u: number): number => 1 - 0.88 * ease.inOut(clamp01((u - 0.58) / 0.20));
  const moundErode = (u: number): number => ease.inOut(clamp01((u - 0.58) / 0.20));
  const moundSize = (u: number): number => R * grow(u) * settle(u) * sink(u);

  // 1. The wet mud slick spreading on the ground around the stones, then receding into the soil.
  const slickGrow = (u: number): number => 0.14 + 0.86 * ease.outCubic(clamp01(u / Math.max(0.08, uRise * 1.3)));
  const slickRecede = (u: number): number => ease.inOut(clamp01((u - 0.70) / 0.24));
  const slickSize = (u: number): number => spread * k * slickGrow(u) * (1 - 0.40 * ease.inCubic(clamp01((u - 0.82) / 0.12)));
  fx.shape(mudPool, {
    name: 'slick', space: 'ground', dur: D,
    pos: [0, 0.02 - 0.05 * spread * k],
    size: [slickSize, (u: number) => slickSize(u) * 0.62],
    color: 'accent', color2: 'primary', color3: 'secondary',
    glow: 0.12,
    alpha: keys([0, 1], [0.92, 1], [0.975, 0], [1, 0]),
    p: { recede: slickRecede, phase: (u: number) => 4.2 * u * flow, wet, turn: slickTurn },
  });

  // 2. The stones (the object the mud swallows): faceted boulders standing on the ground, sinking as mud rises.
  const stoneErode = (u: number): number => ease.inCubic(clamp01((u - uRise * 0.45) / Math.max(0.02, uRise * 0.57)));
  const stoneSizeAt = (u: number): number => 1 - ease.inCubic(clamp01((u - uRise * 0.45) / Math.max(0.02, uRise * 0.57)));
  const count = Math.max(1, Math.round(nStones));
  for (let i = 0; i < count; i++) {
    const ang = turn + TAU * i / count + fx.rand.range(-0.32, 0.32);
    const dist = R * (0.22 + 0.40 * fx.rand.next());
    const sz0 = stoneSize * k * (0.78 + 0.36 * fx.rand.next());
    const sx = Math.cos(ang) * dist;
    const sy = Math.sin(ang) * dist;
    const sizeAt = (u: number): number => sz0 * stoneSizeAt(u);
    const spin = fx.rand.angle();
    fx.mesh({
      name: 'stones', geometry: 'chunks', dur: D,
      pos: [sx, sy, 0],
      rot: spin, variation: 0.1,
      speed: 0, lift: 0, gravity: 0, spin: 0,
      size: sizeAt, erode: stoneErode,
      rim: 0.8, emissive: 0.05,
      color: 'primary', color2: 'secondary', color3: 'accent',
      fallback: {
        shape: rockLump,
        spec: {
          name: 'stones', dur: D,
          pos: (u: number) => [sx, sy * 0.48 + 0.60 * sizeAt(u)],
          size: sizeAt,
          color: 'accent', color2: 'primary', color3: 'secondary',
          glow: 0.06,
          p: {
            erode: stoneErode, round: 0.04, turn: spin * 0.2,
            wet: (u: number) => 0.2 + 0.8 * wet * ease.out(clamp01(u / Math.max(0.08, uRise))),
          },
        },
      },
    });
  }

  // 3. Thick mud tongues rolling in from the sides around the stones (behind the main heap so they merge into it).
  const nTongues = Math.max(1, Math.round(tongues));
  for (let i = 0; i < nTongues; i++) {
    const ang = turn + TAU * i / nTongues + fx.rand.range(-0.28, 0.28);
    const erodeAt = (u: number): number => ease.inOut(clamp01((u - 0.56 - 0.02 * i) / 0.20));
    const sinkAt = (u: number): number => 1 - 0.86 * ease.inOut(clamp01((u - 0.56 - 0.02 * i) / 0.20));
    const tongueSize = (u: number): number =>
      R * 0.62 * (0.18 + 0.82 * ease.smooth(clamp01(u / uRise))) * sinkAt(u);
    const tongueRadius = (u: number): number => R * (1.0 - 0.64 * ease.smooth(clamp01(u / uRise)));
    fx.mesh({
      name: 'mud', geometry: 'dome', dur: D,
      size: tongueSize, rot: ang, radius: tongueRadius,
      speed: 0, lift: 0, gravity: 0, spin: 0, variation: 0,
      erode: erodeAt, rim: 1.05, emissive: 0.12,
      color: 'primary', color2: 'secondary', color3: 'accent',
      fallback: {
        shape: mudMound,
        spec: {
          name: 'mud', dur: D,
          pos: (u: number) => [Math.cos(ang) * tongueRadius(u), Math.sin(ang) * tongueRadius(u) * 0.48 + 0.50 * tongueSize(u)],
          size: tongueSize,
          color: 'accent', color2: 'primary', color3: 'secondary',
          glow: 0.1,
          p: { erode: erodeAt, wet, lobes: 1.15, turn: ang, phase: (u: number) => 1.4 * u * flow + 0.6 * i },
        },
      },
    });
  }

  // 4. The main mud mound heaving up over the stones (a 3D hemisphere), then sinking into the slick as it erodes.
  const moundTurn = fx.rand.angle();
  const moundTurnAt = (u: number): number =>
    moundTurn + 0.10 * Math.sin((u - uRise) * 12.0) * clamp01((u - uRise) / 0.08) * clamp01((0.60 - u) / 0.08);
  fx.mesh({
    name: 'mud', geometry: 'dome', dur: D,
    size: moundSize, rot: moundTurnAt, variation: 0,
    erode: moundErode, rim: 1.12, emissive: 0.14,
    color: 'primary', color2: 'secondary', color3: 'accent',
    fallback: {
      shape: mudMound,
      spec: {
        name: 'mud', dur: D,
        pos: (u: number) => [0, 0.50 * moundSize(u)],
        size: moundSize,
        color: 'accent', color2: 'primary', color3: 'secondary',
        glow: 0.1,
        p: { erode: moundErode, wet, lobes: 0.75, turn: moundTurnAt, phase: (u: number) => 1.6 * u * flow },
      },
    },
  });

  // 5. Heavy mud clods thrown clear of the surge, tumbling up and landing back on the wet mud.
  if (clods > 0) {
    fx.sprites({
      name: 'clods', sprite: 'mote', at: tSurge, emit: 0.08,
      count: Math.max(1, Math.round(clods * fx.intensity)),
      from: { shape: 'disc', r: 0.34 * R, at: [0, 0.12] },
      dir: Math.PI / 2, spread: 1.7,
      speed: [1.0 * k, 2.0 * k * (calm ? 0.55 : 1)],
      gravity: 7.5 * k * (calm ? 0.7 : 1), drag: 0.35,
      life: [0.4, 0.62], size: [0.07 * k, 0.135 * k], aspect: [1, 1.5],
      rot: [0, TAU], spin: [-7, 7],
      sizeOver: keys([0, 0.5], [0.12, 1], [0.75, 0.9], [1, 0]),
      alphaOver: keys([0, 1], [0.68, 1], [0.95, 0]),
      color: ['primary', 'secondary', 'accent'], glow: 0.03,
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0.15 * R], r: 0.3 * R }, tilt: 0.45, dragZ: 0.4 },
    });
  }

  // 6. Wet mud spatter flung up out of the surging mud (3D volume emission), arcing up and back down.
  if (spatter > 0) {
    fx.field({
      name: 'spatter', sprite: 'mote', at: tSurge, emit: 0.06,
      count: Math.round(spatter * fx.intensity),
      from3d: { shape: 'sphere', r: 0.34 * R, at: [0, 0.35 * R, 0] },
      dir: Math.PI / 2, spread: 1.75, tilt: 0.35,
      speed: [1.0 * k, 2.7 * k * (calm ? 0.55 : 1)],
      gravity: 7.5 * k * (calm ? 0.7 : 1), drag: 0.55,
      life: [0.32, 0.68], size: [0.034 * k, 0.09 * k], aspect: [1, 1.6],
      sizeOver: keys([0, 0.45], [0.15, 1], [0.62, 0.85], [1, 0]),
      alphaOver: keys([0, 1], [0.6, 1], [0.92, 0]),
      color: ['accent', 'primary', 'secondary'], glow: 0.10,
    });
  }

  // 7. Wet glints twinkling on the fresh mud as the sheen catches the light.
  fx.field({
    name: 'glints', sprite: 'mote', at: tRise * 0.7, emit: 1.0,
    count: Math.max(1, Math.round(30 * wet * fx.intensity)),
    from3d: { shape: 'box', w: 1.3 * R, h: 0.35 * R, d: 0.9 * R, at: [0, 0.42 * R, 0] },
    speed: [0.02, 0.18], drag: 2, life: [0.35, 0.75],
    size: [0.032 * k, 0.075 * k], aspect: [1, 1.5], rot: [0, TAU],
    sizeOver: keys([0, 0.3], [0.2, 1], [0.5, 0.45], [0.72, 0.95], [1, 0]),
    alphaOver: keys([0, 0], [0.16, 1], [0.46, 0.25], [0.7, 0.95], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.95,
  });

  fx.sound('bubble', { at: tSurge * 0.7, pitch: 0.55, volume: 0.35 });
  fx.sound('splash', { at: tSurge, pitch: 0.58, volume: 0.75 });
  fx.sound('heavy', { at: tRise, pitch: 0.6, volume: 0.55 });
  fx.feel({ at: tSurge, shake: 0.22, hitstop: 16 });
  fx.signal('surge', tSurge);
  fx.signal('bury', Math.min(D - 0.05, tRise + 0.06));
}

export default defineEffect({
  id: 'earth.mud-burying-stones',
  title: 'Wet grey mud burying stones',
  category: 'earth',
  use: 'Place on a patch of ground where thick wet mud wells up and swallows a cluster of stones, ending once they are buried.',
  find: {
    en: ['wet grey mud burying stones', 'mud swallowing stones', 'thick mud engulfing rocks', 'mud surge over stones', 'wet silt burying boulders'],
    zh: ['湿灰泥埋没石头', '泥浆淹没石块', '泥流吞没石头', '湿泥覆盖岩石'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: D,
  extent: 1.6,
  extentMax: 1.95,
  center: [0, 0.02],
  kind: 'liquid',
  objects: ['stones'],
  elemental: true,
  params: {
    radius: { default: 1.1, min: 0.85, max: 1.4, about: 'Radius of the mud mound and how far it covers.' },
    rise: { default: 0.85, min: 0.5, max: 1.15, about: 'Seconds the mud takes to well up and cover the stones.' },
    spread: { default: 1.5, min: 1.05, max: 1.85, about: 'Half-width of the wet mud slick spreading on the ground.' },
    tongues: { default: 3, min: 2, max: 4, about: 'Number of thick mud tongues rolling in around the stones.' },
    stones: { default: 3, min: 2, max: 5, about: 'Number of stones the mud buries.' },
    stoneSize: { default: 0.52, min: 0.34, max: 0.68, about: 'Radius of each buried stone.' },
    spatter: { default: 30, min: 0, max: 56, about: 'Mud droplets flung up in the surge, 0 for none.' },
    clods: { default: 9, min: 4, max: 16, about: 'Heavy mud clods thrown clear of the surge.' },
    wet: { default: 0.7, min: 0.25, max: 1, about: 'Wet gloss on the fresh mud and how many glints twinkle.' },
  },
  variants: {
    wetGrey: {
      about: 'Thick grey mud wells up slowly over a cluster of stones and swallows them beneath glossy wet streaks.',
      colors: ['#868d90', '#3e4447', '#c8d3d7', '#f2f7f8'],
      params: { radius: 1.12, rise: 0.88, spread: 1.45, stones: 3, stoneSize: 0.52, spatter: 24, clods: 8, wet: 0.85, tongues: 3 },
    },
    slurry: {
      about: 'A runny pale slurry floods wide and splashes hard while small stones vanish in seconds.',
      colors: ['#8f979b', '#565e63', '#c6d0d4', '#eef2f3'],
      speed: 1.1,
      params: { radius: 1.05, rise: 0.55, spread: 1.85, stones: 4, stoneSize: 0.38, spatter: 52, clods: 5, wet: 0.95, tongues: 4 },
    },
    clayHeavy: {
      about: 'Thick dark red-brown clay heaves up slowly over big stones and swallows them with heavy clods.',
      colors: ['#a56a4a', '#5e3826', '#e0a97c', '#ffe6c8'],
      speed: 0.85,
      params: { radius: 1.4, rise: 0.95, spread: 1.2, stones: 3, stoneSize: 0.66, spatter: 14, clods: 16, wet: 0.5, tongues: 2 },
    },
    siltFlood: {
      about: 'A broad shallow flood of grey silt spreads far while small stones sink beneath a glossy film.',
      colors: ['#7c878c', '#454e53', '#b9c8cf', '#f0f6f8'],
      params: { radius: 1.28, rise: 0.7, spread: 1.85, stones: 5, stoneSize: 0.36, spatter: 36, clods: 6, wet: 0.8, tongues: 4 },
    },
    moonSilver: {
      about: 'Cold silver moonlight glints across a wide sheet of wet mud as dark mud slowly swallows two small stones.',
      colors: ['#5d6d7c', '#232e3a', '#cfdce8', '#f4faff'],
      speed: 0.85,
      params: { radius: 1.15, rise: 1.05, spread: 1.8, stones: 2, stoneSize: 0.34, spatter: 0, clods: 4, wet: 1, tongues: 2 },
    },
  },
  build(fx) { bury(fx, false); },
  reduced(fx) { bury(fx, true); },
});
