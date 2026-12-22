import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { warpSphere } from '../../shapes/warp-sphere.ts';

type Param = 'size' | 'streaks' | 'reach' | 'height' | 'motes' | 'ringWidth' | 'peel' | 'swirl';

const DURATION = 0.82;
const SWELL_END = 0.25;
const BURST_AT = 0.35;
// Extra quad headroom for soft `ring` layers so their outer glow never touches uv = +-1 (`quad-clipped`).
const ROOM = 1.4;

/** Shared builder for full and reduced-motion versions so both stay in sync. */
function makeWarpIn(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const S = fx.p.size * k;
  const reach = fx.p.reach * k;
  const bodyY = fx.p.height;
  const ringW = fx.p.ringWidth;
  const peelEnergy = fx.p.peel;
  const swirl = calm ? 0 : fx.p.swirl;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixelated = fx.look.theme.pixel > 0;

  // ---- 1. Pinpoint star -> swelling sphere (0..0.25 s) -> bright hold (0.25..0.35 s) -> peeling glow (0.35..0.72 s).
  const sphereDur = 0.72;
  const uSwell = SWELL_END / sphereDur;
  const uBurst = BURST_AT / sphereDur;
  const sphereQuad = S * 1.42;

  if (soft) {
    fx.shape(glow, {
      name: 'sphere', dur: 0.74, pos: [0, bodyY],
      size: keys([0, S * 0.5], [uSwell, S * 1.5], [uBurst, S * 1.7], [1, S * 1.15]),
      color: 'primary', color2: 'core', glow: 1,
      alpha: calm
        ? keys([0, 0.25], [uSwell, 0.65], [uBurst, 0.7], [1, 0])
        : keys([0, 0.4], [uSwell, 0.85], [uBurst, 0.95], [0.7, 0.42], [1, 0]),
      p: { power: 1.85 },
    });
  }

  fx.shape(warpSphere, {
    name: 'sphere', dur: sphereDur, pos: [0, bodyY],
    size: flat
      ? (u) => (u < 0.96 ? sphereQuad : 0)
      : sphereQuad,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.9,
    alpha: flat ? 1 : keys([0, 0.95], [uBurst, 1], [0.82, 0.72], [1, 0]),
    p: {
      radius: (u) => {
        if (u < uSwell) return 0.08 + 0.54 * ease.outCubic(u / uSwell);
        if (u < uBurst) return 0.62 + 0.03 * Math.sin(((u - uSwell) / (uBurst - uSwell)) * Math.PI);
        return 0.62 - 0.04 * ease.out((u - uBurst) / (1 - uBurst));
      },
      peel: (u) => (u <= uBurst ? 0 : ease.out((u - uBurst) / (1 - uBurst))),
      energy: peelEnergy,
      swirl,
      glint: (u) => (u < uSwell * 0.62 ? 1 - u / (uSwell * 0.62) : 0),
    },
  });

  // ---- 2. Streaks pulled inward toward the swelling sphere (0..0.34 s).
  const aimInward = (p: Particle): void => {
    p.rot = Math.atan2(bodyY - p.y, -p.x);
  };
  fx.sprites({
    name: 'streaks', sprite: 'spark', count: fx.p.streaks * fx.intensity, emit: 0.16,
    life: [0.16, 0.22],
    from: { shape: 'ring', r: reach * 0.95, at: [0, bodyY] },
    speed: 0,
    orbit: swirl === 0 ? 0 : [swirl * 0.75, swirl * 1.25],
    pull: { to: [0, bodyY], over: (u) => ease.in(u) },
    size: pixelated ? [0.075, 0.11] : [0.065, 0.1],
    aspect: calm ? [2.2, 3.2] : pixelated ? [2.4, 3.6] : [3.5, 5.6],
    sizeOver: flat
      ? keys([0, 0.5], [0.2, 1], [0.8, 0.78], [0.95, 0], [1, 0])
      : keys([0, 0.25], [0.25, 1], [0.85, 0.8], [1, 0.1]),
    alphaOver: flat ? 1 : fade(0.1, 0.16),
    color: ['primary', 'core', 'core'], glow: flat ? 0 : 1,
    each: aimInward,
  });

  // ---- 3. Signal when the sphere holds bright so the game reveals the character.
  fx.signal('arrived', 0.3);

  // ---- 4. Arrival burst at 0.35 s: a ring along the floor + an upright ring racing ahead of the peeling body glow.
  const floorR = reach * 0.8;
  if (flat) {
    fx.shape(solidRing, {
      name: 'floorRing', space: 'ground', at: BURST_AT, dur: 0.4, size: floorR,
      color: 'primary', color2: 'core', glow: 0,
      p: {
        radius: ramp(0.18, 0.94, ease.outCubic),
        width: keys([0, 0.22 * ringW], [0.58, 0.1 * ringW], [0.78, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'floorRing', space: 'ground', at: BURST_AT, dur: 0.42, size: floorR * ROOM,
      color: 'primary', color2: 'core', glow: 0.9,
      alpha: calm ? keys([0, 0], [0.18, 0.65], [1, 0]) : fall(0.2, ease.out),
      p: {
        radius: ramp(0.18 / ROOM, 0.92 / ROOM, ease.outCubic),
        width: ramp((0.18 * ringW) / ROOM, (0.025 * ringW) / ROOM, ease.out),
      },
    });
  }

  const uprightR = reach * 0.82;
  if (flat) {
    fx.shape(solidRing, {
      name: 'burstRing', at: BURST_AT, dur: 0.36, pos: [0, bodyY], size: uprightR,
      color: 'primary', color2: 'core', glow: 0,
      p: {
        radius: ramp(0.32, 0.94, ease.outExpo),
        width: keys([0, 0.2 * ringW], [0.64, 0.06 * ringW], [0.88, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'burstRing', at: BURST_AT, dur: 0.38, pos: [0, bodyY], size: uprightR * ROOM,
      color: 'primary', color2: 'core', glow: 0.95,
      alpha: calm ? keys([0, 0], [0.18, 0.65], [1, 0]) : fall(0.2, ease.out),
      p: {
        radius: ramp(0.3 / ROOM, 0.92 / ROOM, ease.outExpo),
        width: ramp((0.18 * ringW) / ROOM, (0.025 * ringW) / ROOM, ease.out),
      },
    });
  }

  // ---- 5. Scatter of bright motes bursting outward past the rings and drifting gently upward.
  if (fx.p.motes >= 1) {
    const moteCount = fx.p.motes * fx.intensity;
    fx.sprites({
      name: 'motes', sprite: 'mote', at: BURST_AT, count: moteCount, emit: 0.05,
      life: flat ? [0.24, 0.38] : [0.28, 0.42],
      from: { shape: 'ring', r: S * 0.5, at: [0, bodyY] },
      speed: calm ? [reach * 0.9, reach * 1.6] : [reach * 1.4, reach * 2.5],
      drag: 2.8, gravity: -1.6,
      size: [0.08, 0.135],
      sizeOver: flat ? keys([0, 0.55], [0.18, 1], [0.72, 0.48], [0.88, 0], [1, 0]) : bump(0.2),
      alphaOver: flat ? 1 : fade(0.06, 0.42),
      wobble: { amp: 0.07, freq: 2.2 },
      color: ['core', 'primary', 'primary', 'secondary'], glow: flat ? 0 : 1,
    });
  }

  // ---- 6. Light, camera feel, and gather-in + pop arrival audio.
  fx.light({
    name: 'light', dur: 0.74, pos: [0, bodyY], color: 'primary',
    intensity: keys([0, 0.25], [uSwell, 1.8], [uBurst, 2.5], [0.65, 1.1], [1, 0]),
    radius: reach * 2.2,
  });
  if (!calm) {
    fx.feel({ at: BURST_AT, shake: 0.16, zoom: 0.04 });
  }
  fx.sound('whoosh', { at: 0, pitch: 1.3, volume: 0.62 });
  fx.sound('pop', { at: BURST_AT, pitch: 1.05, volume: 0.9 });
  fx.sound('sparkle', { at: BURST_AT + 0.02, pitch: 1.15, volume: 0.55 });
}

export default defineEffect({
  id: 'teleport.warp-in',
  title: 'Warp in',
  category: 'teleport',
  kind: 'glow',
  objects: [],
  use: 'A character arrives from elsewhere: a sphere of light swells at body height while streaks pull in, signals "arrived" during its bright hold, then bursts into rings and motes. Place it at the character feet.',
  find: {
    en: ['warp in', 'teleport in', 'spawn', 'materialize', 'arrive', 'teleport arrival', 'warp sphere', 'summon'],
    zh: ['传送抵达', '瞬移出现', '传送出现', '跃迁抵达', '角色登场', '闪现到达'],
  },
  events: ['teleport.in', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.65,
  center: [0, 0.72],
  // At size 2, reach 3.4, height 1.3, ringWidth 1.8: floorRing (with ROOM) and streaks stay cleanly inside 5.2 units.
  extentMax: 5.2,
  elemental: true,
  params: {
    size: { default: 1, min: 0.5, max: 2, about: 'Radius of the glowing warp sphere at full swell, in units; 1 suits a character one unit wide.' },
    streaks: { default: 18, min: 4, max: 40, about: 'How many light streaks are pulled inward as the sphere swells.' },
    reach: { default: 2.1, min: 1.1, max: 3.4, about: 'How far out the inward streaks start and the burst rings expand, in units.' },
    height: { default: 0.72, min: 0.2, max: 1.3, about: 'Body height of the warp sphere above the feet, in units.' },
    motes: { default: 20, min: 0, max: 48, about: 'How many bright motes scatter outward when the sphere bursts open; 0 for none.' },
    ringWidth: { default: 1, min: 0.45, max: 1.8, about: 'Thickness of the floor ring and upright burst ring.' },
    peel: { default: 1, min: 0.4, max: 2, about: 'How jagged and energetic the dissolving shell pattern is as the glow peels off.' },
    swirl: { default: 0.8, min: -2.4, max: 2.4, about: 'Spin of the inward streaks and warp shell as they gather; 0 pulls straight in.' },
  },
  variants: {
    cyber: {
      about: 'A sharp cyan-and-magenta sci-fi digital warp: straight high-speed streaks, crisp rings and bright diamond motes.',
      colors: ['#2ef2ff', '#ff2fd4', '#ffffff'], shapes: { mote: 'diamond' },
      params: { streaks: 30, swirl: 0, ringWidth: 1.3, peel: 1.6 },
    },
    arcane: {
      about: 'A swirling violet sorcery arrival: tightly spiralling streaks, a wide sphere and rich mystic motes.',
      colors: ['#b35cff', '#4320d9', '#f0d8ff'],
      params: { size: 1.25, streaks: 26, swirl: 2.2, motes: 34, peel: 1.4 },
    },
    holy: {
      about: 'A radiant golden descent: slow, grand sphere of light with wide golden rings and abundant shimmering motes.',
      colors: ['#ffd64a', '#ff8e1f', '#fffbe6'], speed: 0.78,
      params: { size: 1.3, reach: 2.6, motes: 36, ringWidth: 1.45 },
    },
    quick: {
      about: 'A snappy blink-style arrival for fast combat: compact sphere, quick playback and no floor ring.',
      speed: 1.45,
      params: { size: 0.72, streaks: 12, reach: 1.5, motes: 12 },
      parts: { floorRing: { off: true } },
    },
    boss: {
      about: 'A massive crimson arrival for a heavyweight foe: oversized sphere, dense streaks, thick shock rings and heavy shake.',
      colors: ['#ff3b4e', '#8c0d28', '#ffd99a'],
      params: { size: 1.75, streaks: 36, reach: 3.1, motes: 40, ringWidth: 1.6, swirl: -1.5 },
      shake: 2, volume: 1.3,
    },
    iceRing: {
      about: 'A single ring of ice-blue light expands and fades with a few glints of frost.',
      colors: ['#299dff', '#1755ce', '#83e8ff', '#e1fcff'], speed: 0.95, glow: 1.3, shake: 0, volume: 0,
      shapes: { mote: 'diamond' },
      params: { reach: 2.85, ringWidth: 0.9, size: 1.9, motes: 8, streaks: 8, swirl: 0 },
      parts: {
        sphere: { off: true }, floorRing: { off: true }, light: { off: true },
        streaks: { size: 0.85 }, motes: { size: 1.05 },
      },
    },
    whiteStreak: {
      about: 'A single white streak cuts inward through a swelling pool of blue and violet light.',
      colors: ['#2332e6', '#b017ff', '#458aff', '#1444bb'], density: 0.25, speed: 0.75, shake: 0,
      params: { size: 1.75, reach: 1.45, streaks: 4, swirl: 0, peel: 0.45, motes: 0 },
      parts: {
        streaks: { colors: ['#ffffff'], size: 3.5 },
        floorRing: { off: true }, burstRing: { off: true },
      },
    },
    converge: {
      about: 'Dense short trails of green light spiral inward and merge into one bright orb that flares open in a sharp burst.',
      colors: ['#8dff5a', '#19d9a5', '#f4fff0'], speed: 0.9, glow: 1.3,
      params: { size: 1.05, streaks: 40, reach: 1.9, motes: 18, ringWidth: 1.25, peel: 1.8, swirl: 1.2 },
      parts: { streaks: { colors: ['#8dff5a', '#b9ff8a'], size: 1.35 } },
    },
  },
  build(fx) {
    makeWarpIn(fx, false);
  },
  reduced(fx) {
    makeWarpIn(fx, true);
  },
});
