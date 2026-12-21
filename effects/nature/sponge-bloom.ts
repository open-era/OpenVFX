import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { hullBeam, hullFrame, spongeClump, spongeMat, wreckHull } from '../../shapes/sponge-bloom.ts';

type Params = 'reach' | 'colonies' | 'tubes' | 'pores' | 'spread' | 'spores' | 'lobes' | 'patches';

/** Whole play in seconds. */
const DUR = 3;
/** Seconds the sponge and its wreck crumble away at the end. */
const FADE = 0.68;
/** Quad half-size as a multiple of the sponge's reach, so lobes and satellite patches fit inside it. */
const QUAD = 1.39;
/** Normalized reach of the mat inside its quad. */
const NORM = 1 / QUAD;
/** Up, in the effect's plane. */
const UP = Math.PI / 2;

/** Shared builder for the full and the calm (reduced-motion) versions, so they cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { reach: R, colonies, tubes, pores, spread, spores, lobes, patches } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();
  const soft = fx.look.edge > 0.2;
  const growT = Math.max(0.4, spread);
  const fadeAt = DUR - FADE;
  /** 0 at the start, 1 once the sponge has reached the wreck. */
  const grow = (u: number): number => ease.outCubic(clamp01((u * DUR) / growT));
  /** 1 while the colony stands, 0 as it sinks away at the end. */
  const settle = (u: number): number => 1 - ease.smooth(clamp01((u * DUR - fadeAt) / FADE));
  const fading = (u: number): number => clamp01((u * DUR - fadeAt) / FADE);

  // ---- 1. The wreck (object): a broken wooden hull lying on the sea floor, a gash torn in its deck.
  fx.shape(wreckHull, {
    name: 'wreck', space: 'ground', dur: DUR,
    size: (u: number) => R * 1.3 * settle(u),
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.16 : 0.03,
    p: { broken: 0.6, fade: fadeAt, dur: DUR },
  });

  // ---- 2. Sponge mat: a lobed porous sheet creeping over the wreck's deck and the floor around it, on the ground.
  fx.shape(spongeMat, {
    name: 'spongeMat', space: 'ground', dur: DUR,
    size: (u: number) => R * QUAD * settle(u),
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.2 : 0.04,
    p: { reach: NORM, grow: growT, lobes, pore: pores, patches, fade: fadeAt, dur: DUR },
  });

  // ---- 3. Wreck timbers: broken hull ribs and a snapped mast rising from the deck, solid columns in space.
  const ribPaint = { color: 'secondary' as const, color2: 'secondary' as const, color3: 'accent' as const, rim: 0.45, emissive: 0.03 };
  const ribH = R * 0.78;
  const halfW = R * 0.28;
  const stations = [
    { x: -R * 0.5, rot: UP - 0.1, size: ribH * 0.87 },
    { x: 0, rot: UP, size: ribH },
    { x: R * 0.5, rot: UP + 0.12, size: ribH * 0.89 },
  ];
  for (const st of stations) {
    const fallbackSize = st.size * 0.56;
    fx.mesh({
      name: 'wreck', geometry: 'column', dur: DUR, count: 2,
      pos: [st.x, 0, 0], radius: halfW, rot: st.rot, tilt: -0.7,
      size: (u: number) => st.size * settle(u),
      speed: 0, lift: 0, gravity: 0, spin: 0, variation: 0.1, ...ribPaint,
      fallback: {
        shape: hullFrame,
        spec: {
          name: 'wreck', dur: DUR, pos: [st.x, fallbackSize * 0.9],
          size: (u: number) => fallbackSize * settle(u), rot: 0,
          color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.12 : 0.02, p: { lean: 0.4 },
        },
      },
    });
  }
  // Snapped mast leaning off the mid deck.
  const mastX = -R * 0.16;
  const mastSize = R * 0.72;
  fx.mesh({
    name: 'wreck', geometry: 'column', dur: DUR, count: 1,
    pos: [mastX, R * 0.16, 0.02], rot: 2.5, tilt: 0.62,
    size: (u: number) => mastSize * settle(u),
    speed: 0, lift: 0, gravity: 0, spin: 0, variation: 0.05, ...ribPaint,
    fallback: {
      shape: hullBeam,
      spec: {
        name: 'wreck', dur: DUR, pos: [mastX, mastSize * 0.46], rot: UP,
        size: [(u: number) => mastSize * 0.9 * settle(u), (u: number) => mastSize * 0.55 * settle(u)],
        color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.12 : 0.02, p: { grain: 0.6 },
      },
    },
  });

  // ---- 4. Colonies: faceted porous lumps budding outward across the spreading mat, in space on the ground.
  const colonyEnv = (u: number, delay: number): number =>
    ease.outCubic(clamp01((u * DUR - delay) / Math.max(0.4, growT * 0.55))) * settle(u);
  const nCol = Math.max(2, Math.round(colonies * fx.intensity));
  const nInner = Math.max(1, Math.ceil(nCol * 0.55));
  const nOuter = Math.max(1, nCol - nInner);
  const colonyPaint = { color: 'primary' as const, color2: 'secondary' as const, color3: 'accent' as const, variation: 0.5 };
  const colonyFallback = (env: (u: number) => number, size: number, seed: number) => ({
    shape: spongeClump,
    spec: {
      name: 'colonies', dur: DUR, pos: [0, R * 0.06] as [number, number],
      size: (u: number) => size * env(u),
      color: 'primary' as const, color2: 'secondary' as const, color3: 'accent' as const,
      glow: soft ? 0.2 : 0.04,
      p: {
        grow: (u: number) => clamp01(grow(u) * 1.05), out: fading,
        reach: 0.82, pore: pores, clusters: 5, seed,
      },
    },
  });
  const innerEnv = (u: number): number => colonyEnv(u, 0.08);
  const outerEnv = (u: number): number => colonyEnv(u, 0.26);
  fx.mesh({
    name: 'colonies', geometry: 'chunks', dur: DUR, count: nInner,
    pos: [0, 0, 0.02], radius: (u: number) => R * (0.10 + 0.30 * grow(u)), rot: phase * Math.PI * 2,
    size: (u: number) => 0.21 * R * k * innerEnv(u),
    speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0, ...colonyPaint, rim: 0.6, emissive: soft ? 0.16 : 0.05,
    fallback: colonyFallback(innerEnv, R * 0.66, 0.3),
  });
  fx.mesh({
    name: 'colonies', geometry: 'chunks', dur: DUR, count: nOuter,
    pos: [0, 0, 0.02], radius: (u: number) => R * (0.14 + 0.40 * grow(u)), rot: phase * Math.PI * 2 + 0.9,
    size: (u: number) => 0.16 * R * k * outerEnv(u),
    speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0, ...colonyPaint, rim: 0.6, emissive: soft ? 0.16 : 0.05,
    fallback: colonyFallback(outerEnv, R * 0.5, 1.9),
  });

  // ---- 5. Tubes: upright barrel sponges sprouting from the wreck's heart, three-dimensional columns.
  const tubeEnv = (u: number): number => colonyEnv(u, 0.22);
  fx.mesh({
    name: 'tubes', geometry: 'column', dur: DUR,
    count: Math.max(2, Math.round(tubes * fx.intensity)),
    pos: [0, 0, 0], radius: R * 0.34, rot: phase * Math.PI * 2 + 0.7,
    tilt: 0.2, speed: 0, lift: 0, gravity: 0, spin: 0,
    size: (u: number) => 0.3 * R * k * tubeEnv(u),
    variation: 0.5, color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.8, emissive: soft ? 0.2 : 0.06,
    fallback: {
      shape: spongeClump,
      spec: {
        name: 'tubes', dur: DUR, pos: [0, R * 0.08],
        size: (u: number) => R * 0.5 * tubeEnv(u),
        color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.22 : 0.05,
        p: {
          grow: (u: number) => clamp01(((u * DUR - 0.22) / Math.max(0.35, growT * 0.55)) * 1.1),
          out: fading, reach: 0.82, pore: pores * 1.2, clusters: 4, seed: 4.7,
        },
      },
    },
  });

  // ---- 6. Spores: buoyant motes lifting off the whole sponge in three dimensions.
  const emitDur = Math.min(1.28, Math.max(0.3, spread * 0.7));
  fx.field({
    name: 'spores', at: 0.12, dur: DUR, sprite: 'mote',
    count: Math.max(8, Math.round(spores * fx.intensity)), emit: emitDur,
    life: [0.7, 1.3],
    from: { shape: 'box', w: R * 1.4, h: R * 1.4, at: [0, 0] },
    from3d: { shape: 'box', at: [0, 0.12, 0], w: R * 1.4, h: 0.18, d: R * 1.4 },
    dir: UP, spread: calm ? 0.5 : 1.35, tilt: 1.22,
    speed: calm ? [0.08, 0.22] : [0.14, 0.52], drag: 0.5, dragZ: 0.4,
    gravity: -0.22,
    flow: { strength: calm ? 0.04 : 0.16, scale: 0.8, scroll: 0.8, z: calm ? 0 : 0.1 },
    size: [0.05, 0.1], sizeOver: keys([0, 0.45], [0.14, 1], [0.72, 1], [1, 0.15]),
    alphaOver: fade(0.1, 0.48), color: ['core', 'accent', 'primary'],
    glow: soft ? 0.8 : 0.45,
  });

  // ---- Sound.
  fx.sound('bubble', { at: 0.12, pitch: 0.82, volume: 0.34 });
  fx.sound('rise', { at: 0.04, pitch: 0.9, volume: 0.22 });
  fx.sound('shimmer', { at: Math.min(DUR - 0.5, spread * 0.9), pitch: 0.95, volume: 0.24 });
}

export default defineEffect({
  id: 'nature.sponge-bloom',
  title: 'Sponge bloom',
  category: 'nature',
  use: 'Play at the foot of a shipwreck when orange sponge colonies spread over its broken timbers and the floor around it.',
  find: {
    en: ['orange sponge spreading across shipwreck', 'porous sponge overgrowing a wreck', 'sponge colony bloom', 'marine sponge creep', 'reef sponge overgrowth'],
    zh: ['橙色海绵爬满沉船', '多孔海绵蔓延', '沉船上的海绵', '海绵菌落生长', '海洋海绵覆盖残骸'],
  },
  events: ['spell.cast', 'spawn'],
  timing: 'once',
  duration: DUR,
  extent: 1.78,
  extentMax: 2.4,
  kind: 'growth',
  objects: ['wreck'],
  params: {
    reach: { default: 1.35, min: 0.9, max: 1.85, about: 'Reach of the spreading sponge mat in effect units.' },
    colonies: { default: 14, min: 6, max: 26, about: 'Raised porous sponge lumps budding across the mat.' },
    tubes: { default: 6, min: 2, max: 14, about: 'Barrel sponge tubes sprouting upright on the wreck.' },
    pores: { default: 1, min: 0.55, max: 1.7, about: 'Size of the open pits across the sponge surface.' },
    spread: { default: 1.7, min: 1, max: 2, about: 'Seconds the sponge takes to spread across the wreck.' },
    spores: { default: 200, min: 50, max: 360, about: 'Spores drifting up off the whole colony.' },
    lobes: { default: 0.55, min: 0.15, max: 1, about: 'How ragged the mat edge and its lobes are.' },
    patches: { default: 5, min: 2, max: 7, about: 'Small satellite colonies sprouting ahead of the mat.' },
  },
  variants: {
    coralOrange: {
      about: 'Bright orange sponge with golden pore rims for a sunlit reef bloom.',
      colors: ['#ff8a1f', '#8a3a0a', '#ffd27a', '#fff0c8'],
      params: { pores: 1.12, colonies: 16, tubes: 8, lobes: 0.62 },
      speed: 1.05,
    },
    mini: {
      about: 'A small quick patch of sponge for a tiny prop or a short spell.',
      params: { reach: 0.9, colonies: 7, tubes: 3, spread: 1, spores: 70, lobes: 0.35 },
      speed: 1.15,
    },
    overgrowth: {
      about: 'A huge dense bloom that buries the whole wreck in thick sponge.',
      params: { reach: 1.85, colonies: 26, tubes: 14, pores: 1.5, spread: 2, spores: 300, lobes: 0.95, patches: 7 },
    },
    bleached: {
      about: 'Pale, pitted sponge on bare ground with the wreck hidden, for a faded growth.',
      colors: ['#d8cdb8', '#8c7b63', '#f4ead6', '#ffffff'],
      parts: { wreck: { off: true } },
      params: { pores: 1.5, spores: 60, colonies: 10, tubes: 4, lobes: 0.8 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
