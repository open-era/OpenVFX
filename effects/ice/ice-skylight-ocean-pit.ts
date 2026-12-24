import { bump, defineEffect, ease, fade, fall, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { skylightFrostCrust, skylightOceanWell, skylightRimGleam } from '../../shapes/ice-ice-skylight-ocean-pit.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'radius' | 'creepRate' | 'frostThickness' | 'edgeGleam' | 'facets' | 'caustics' | 'bubbles' | 'glints';

const UP = Math.PI / 2;
/** Two seconds: a whole number of drawings at both 15 fps (toon) and 12 fps (pixel), so loops stay smooth. */
const PERIOD = 2;
/** Seconds the skylight takes to fracture open and creep its initial frost crust inward. */
const OPEN = 0.65;
/** Seconds the ending takes after stop(). */
const RELEASE = 0.55;
/** Radius of the skylight opening inside its quad half-size, leaving generous margin for rim glow and frost overhang. */
const DISC = 0.72;
/** Quad margin for expanding fracture rings so their glow never clips against quad edges. */
const RING_ROOM = 1.24;

/**
 * Closing size curve for the skylight pit (0 at stop, 1 at the end of release): swells briefly as the ice shifts,
 * then freezes shut cleanly to zero well before the release finishes.
 */
function closePit(flat: boolean): (e: number) => number {
  return (e) => {
    const s = e < 0.14
      ? 1 + 0.05 * ease.out(e / 0.14)
      : 1.05 * (1 - ease.in(Math.min(1, (e - 0.14) / 0.6)));
    return s < (flat ? 0.22 : 0.06) ? 0 : s;
  };
}

/** Both standard and reduced-motion versions share one builder; `calm` holds ripples, creep surge and glints steady. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const k = Math.sqrt(fx.intensity);
  const quad = R / DISC;
  const scale = R / 1.3;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const phase = fx.rand.next();

  const facets = Math.round(fx.p.facets);
  const gleam = fx.p.edgeGleam;
  const caustics = fx.p.caustics;
  // Whole cycles per period keep the sustained loop seamless across wraps (0 in reduced motion holds steady).
  const creepCycles = calm ? 0 : Math.max(1, Math.round(fx.p.creepRate));
  const waveCycles = calm ? 0 : 1;
  // Standing inward frost reach in quad units: dramatic jagged crystal teeth reaching inward while keeping the ocean pit open.
  const standCreep = Math.min(DISC * 0.68, 0.36 * fx.p.frostThickness * (0.56 + 0.44 * fx.p.creepRate));
  // Rim band width scales with edgeGleam and chunk so flat themes draw a crisp glowing cut-ice lip underneath the frost.
  const rimWidth = Math.min(0.11, 0.036 * chunk * (0.52 + 0.48 * gleam));
  const surgeAmt = calm ? 0 : Math.min(0.42, 0.2 + 0.1 * fx.p.creepRate);
  // Opening creep ends at the standing loop's U=0 level (`1 - surge * 0.42`), so the handoff at OPEN has zero jump.
  const handoffCreep = standCreep * (1 - surgeAmt * 0.42);
  const shut = closePit(flat);
  const breathe = pulse(1);

  const wellBase = { radius: DISC, caustics, cycles: waveCycles, phase, solid: flat ? 1 : 0, gleam };
  const rimBase = { radius: DISC, width: rimWidth, gleam, cycles: waveCycles, phase, solid: flat ? 1 : 0 };
  const frostBase = { radius: DISC, facets, cycles: creepCycles, phase, gleam, solid: flat ? 1 : 0, surge: surgeAmt };

  // Closing curves: the rim flares briefly and thins to nothing; the frost crust surges inward then shatters away;
  // particles shrink out quickly so flat and pixel themes never leave trailing dots or checker ghosts.
  const closeWell = { size: shut };
  const closeRim = {
    size: shut,
    p: { width: keys([0, 1.25], [0.16, 1.1], [0.56, 0]) },
  };
  const closeFrost = {
    size: shut,
    p: { creep: keys([0, 1.2], [0.16, 1.32], [0.58, 0]) },
  };
  const closeParticles = { size: keys([0, 1], [0.32, 0]) };

  // ---- Opening (0..OPEN): the skylight hole opens through the pack ice and fine frost creeps inward over the lit cut edge.
  const openSize = (u: number): number => quad * (0.32 + 0.68 * ease.outCubic(u));
  const openCreep = (u: number): number => handoffCreep * (0.14 + 0.86 * ease.outCubic(u));

  fx.shape(skylightOceanWell, {
    name: 'well', loop: false, dur: OPEN, space: 'ground', size: openSize,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.15,
    p: { ...wellBase, cycles: 0 }, close: closeWell,
  });
  fx.shape(skylightRimGleam, {
    name: 'rimGlow', loop: false, dur: OPEN, space: 'ground', size: openSize,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.88,
    p: { ...rimBase, cycles: 0, width: ramp(rimWidth * 1.35, rimWidth, ease.outCubic) }, close: closeRim,
  });
  fx.shape(skylightFrostCrust, {
    name: 'frostCrust', loop: false, dur: OPEN, space: 'ground', size: openSize,
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.45,
    p: { ...frostBase, cycles: 0, surge: 0, creep: openCreep }, close: closeFrost,
  });

  // Cut-ice fracture ring starting cleanly on the opening rim and expanding outward.
  if (flat) {
    fx.shape(solidRing, {
      name: 'rimGlow', loop: false, dur: 0.34, space: 'ground', size: quad * RING_ROOM,
      color: 'primary', color2: 'core', glow: 0,
      p: { radius: ramp((DISC * 0.34) / RING_ROOM, (DISC * 1.02) / RING_ROOM, ease.outCubic), width: ramp(0.095, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'rimGlow', loop: false, dur: 0.34, space: 'ground', size: quad * RING_ROOM,
      color: 'primary', color2: 'core', glow: 0.9, alpha: fall(0.22, ease.out),
      p: {
        radius: ramp((DISC * 0.34) / RING_ROOM, (DISC * 1.02) / RING_ROOM, ease.outCubic),
        width: ramp(0.095 / RING_ROOM, 0.022 / RING_ROOM, ease.outCubic),
        bloom: 0.78 * Math.min(1.3, gleam),
      },
    });
  }

  // Opening burst of cut ice chips falling with real gravity.
  fx.sprites({
    name: 'iceShards', loop: false, at: 0.04, sprite: 'shard', count: 12 * k, emit: 0.08,
    life: [0.22, 0.36], from: { shape: 'ring', r: R * 0.92 },
    speed: [1.1 * scale, 2.2 * scale], drag: 4.2, gravity: 3.4,
    size: pix ? [0.065 * scale, 0.1 * scale] : [0.08 * scale, 0.135 * scale],
    aspect: pix ? [1, 1.4] : [1.3, 2.1], rot: pix ? 0 : [0, TAU], spin: calm || pix ? 0 : [-7, 7],
    sizeOver: fall(0.35), ...(flat ? {} : { alphaOver: fall(0.55) }),
    color: ['core', 'accent', 'primary'], glow: 0.75,
  });

  if (soft) {
    fx.shape(glow, {
      name: 'well', loop: false, dur: 0.35, space: 'ground', size: R * 1.15,
      color: 'primary', color2: 'core', glow: 1, alpha: ramp(0.42 * Math.min(1.5, gleam), 0, ease.out),
      p: { power: 1.8 },
    });
  }

  // ---- Sustained hold (at: OPEN, repeating every PERIOD = 2s).
  // Draw order: deep ocean well -> backlit cut-ice rim glow beneath -> jagged creeping frost crust on top.
  fx.shape(skylightOceanWell, {
    name: 'well', at: OPEN, space: 'ground', size: quad,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.15,
    p: wellBase, close: closeWell,
  });
  fx.shape(skylightRimGleam, {
    name: 'rimGlow', at: OPEN, space: 'ground', size: quad,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.88,
    p: rimBase, close: closeRim,
  });
  fx.shape(skylightFrostCrust, {
    name: 'frostCrust', at: OPEN, space: 'ground', size: quad,
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.45,
    p: { ...frostBase, creep: standCreep }, close: closeFrost,
  });

  // Rising gas bubbles from the deep ocean pit (negative gravity = buoyancy, responds to game gravity & wind).
  // Max life 1.0 s divides PERIOD (2 s) cleanly for exact looping.
  const bubbleSize = pix ? [0.065 * scale, 0.11 * scale] as const : [0.078 * scale, 0.135 * scale] as const;
  fx.sprites({
    name: 'bubbles', sprite: 'mote', rate: fx.p.bubbles * fx.intensity, life: [0.55, 1.0],
    from: { shape: 'disc', r: R * 0.56, at: [0, -0.06 * R] },
    dir: UP, spread: 0.34, speed: [0.38 * scale, 0.72 * scale], gravity: -1.25 * scale, drag: 1.1,
    size: bubbleSize,
    sizeOver: pix ? keys([0, 0.45], [0.18, 1], [0.76, 0.88], [1, 0]) : keys([0, 0.35], [0.18, 1], [0.78, 0.92], [1, 0.15]),
    ...(pix ? {} : { alphaOver: fade(0.14, 0.3) }),
    wobble: calm ? undefined : { amp: 0.085, freq: 2.1 },
    color: ['core', 'primary', 'secondary'], glow: 0.95, close: closeParticles,
  });

  // Twinkling frost crystal glints sparkling right along the jagged creeping frost tips.
  const glintRingR = Math.max(R * 0.38, R * (1 - (standCreep / DISC) * 0.72));
  fx.sprites({
    name: 'rimeGlints', sprite: 'flare', rate: fx.p.glints * fx.intensity, life: [0.45, 1.0],
    from: { shape: 'ring', r: glintRingR }, speed: 0,
    orbit: calm ? 0 : [-0.22, 0.22],
    size: [0.115 * scale, 0.20 * scale],
    sizeOver: bump(0.42), ...(pix ? {} : { alphaOver: bump(0.42) }),
    spin: calm || pix ? 0 : [-2.4, 2.4],
    color: ['core', 'accent'], glow: 1, close: closeParticles,
  });

  // Upwelling cyan skylight pool light breathing gently with the frost creep.
  fx.light({
    name: 'light', color: 'primary',
    intensity: (u) => (0.55 + 0.32 * gleam) * (calm ? 0.9 : 0.78 + 0.22 * breathe(u)),
    radius: 2.6 * R + 0.8,
    close: { alpha: keys([0, 1], [0.15, 1.25], [0.72, 0]) },
  });

  // ---- Ending (when: 'stop'): the frosted rim flashes and shatters into falling shards as the skylight seals shut.
  if (flat) {
    const inner = (DISC * 0.88) / RING_ROOM;
    const reach = keys([0, 1.02], [0.3, 1.12], [1, 0.88]);
    const outer = (u: number): number => (DISC * reach(u)) / RING_ROOM;
    fx.shape(solidRing, {
      name: 'rimGlow', when: 'stop', dur: 0.24, space: 'ground', size: quad * RING_ROOM,
      color: 'primary', color2: 'core', glow: 0,
      p: { radius: (u) => (inner + outer(u)) / 2, width: (u) => Math.max(0, outer(u) - inner) },
    });
  } else {
    fx.shape(ring, {
      name: 'rimGlow', when: 'stop', dur: 0.26, space: 'ground', size: quad * RING_ROOM,
      color: 'primary', color2: 'core', glow: 0.9, alpha: keys([0, 0.7], [0.22, 0.82], [1, 0]),
      p: {
        radius: ramp(DISC / RING_ROOM, (DISC * 1.08) / RING_ROOM, ease.outCubic),
        width: ramp(0.048 / RING_ROOM, 0.08 / RING_ROOM, ease.outCubic),
        bloom: 0.7 * Math.min(1.3, gleam),
      },
    });
  }

  // Shattering frost shards flying off the rim and falling under gravity; finish early on flat themes so no stray pixels linger.
  fx.sprites({
    name: 'iceShards', when: 'stop', at: flat ? 0.05 : 0.02, sprite: 'shard', count: 16 * k,
    life: flat ? [0.16, 0.26] : [0.22, 0.34],
    from: { shape: 'ring', r: R * 0.94 },
    speed: [1.2 * scale, 2.5 * scale], drag: 4.2, gravity: 3.6,
    size: pix ? [0.068 * scale, 0.105 * scale] : [0.082 * scale, 0.145 * scale],
    aspect: pix ? [1, 1.4] : [1.3, 2.2], rot: pix ? 0 : [0, TAU], spin: calm || pix ? 0 : [-8, 8],
    sizeOver: flat ? keys([0, 1], [0.7, 0.8], [1, 0]) : fall(0.35),
    ...(flat ? {} : { alphaOver: fall(0.5) }),
    color: ['core', 'accent', 'primary'], glow: 0.8,
  });

  fx.sound('shield', { volume: 0.65 });
  fx.sound('sparkle', { at: 0.12, volume: 0.5 });
  fx.sound('pop', { when: 'stop', volume: 0.7 });
  if (!calm) {
    fx.feel({ shake: 0.04, zoom: 0.01 });
    fx.feel({ when: 'stop', shake: 0.06 });
  }
}

export default defineEffect({
  id: 'ice.ice-skylight-ocean-pit',
  title: 'Ice skylight ocean pit',
  category: 'ice',
  kind: 'creep',
  objects: ['well'],
  use: 'A round skylight opening cut into pack ice over deep glowing water, with crystalline frost creeping inward from the rim and bubbles rising from below. Place it on the ice surface and stop it when the hole seals.',
  find: {
    en: ['ice skylight', 'ocean pit', 'ice hole', 'frost creep', 'rime rim', 'frozen lake hole', 'pack ice', 'glacial well', 'ice opening'],
    zh: ['冰洞天窗', '冰海深坑', '霜边蔓延', '冰面开口', '寒冰井', '冰下海光'],
  },
  events: ['portal.open', 'debuff.freeze'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.35,
  // At radius 2.2 with max creep, rim gleam, ring margin and rising bubbles/shards, everything fits inside 4.1 units.
  extentMax: 4.1,
  elemental: true,
  params: {
    radius: { default: 1.3, min: 0.6, max: 2.2, about: 'Radius of the round ice skylight opening in units.' },
    creepRate: { default: 1, min: 0.4, max: 2.2, about: 'How fast and far the rim frost creeps inward and pulses across the opening.' },
    frostThickness: { default: 1, min: 0.35, max: 1.8, about: 'Radial thickness and crystal tooth depth of the creeping frost crust around the rim.' },
    edgeGleam: { default: 1, min: 0.25, max: 2, about: 'Strength and breadth of the backlit cyan gleam catching along the cut ice edge.' },
    facets: { default: 10, min: 5, max: 18, about: 'Number of crystalline frost teeth around the skylight rim; rounded to a whole number.' },
    caustics: { default: 1, min: 0, max: 2, about: 'Strength of the skylight caustic net rippling in the deep water; 0 leaves calm dark water.' },
    bubbles: { default: 10, min: 0, max: 28, about: 'Rising ocean bubbles per second emerging from the pit; 0 for none.' },
    glints: { default: 7, min: 0, max: 20, about: 'Rime crystal sparkles per second along the creeping frost edge; 0 for none.' },
  },
  variants: {
    glacial: {
      about: 'A crystalline glacier pit in bright cyan and deep navy with thick frost teeth and shimmering caustics.',
      colors: ['#5ee8ff', '#10499c', '#d8f9ff'],
      params: { frostThickness: 1.45, edgeGleam: 1.5, caustics: 1.5, glints: 14 },
    },
    abyssal: {
      about: 'A deep dark indigo ocean pit with thin frost, calm unlit water and steady rising gas bubbles.',
      colors: ['#4287ff', '#0b1847', '#9ec5ff'],
      params: { frostThickness: 0.5, edgeGleam: 0.6, caustics: 0.3, bubbles: 18, glints: 2 },
      parts: { rimGlow: { opacity: 0.75 } },
    },
    volcanic: {
      about: 'A molten caldera skylight with glowing orange edges, golden crust teeth and rapid heat bubbles.',
      colors: ['#ff8826', '#7a1608', '#ffd859'],
      params: { creepRate: 1.8, frostThickness: 1.2, edgeGleam: 1.7, bubbles: 22 },
      sounds: { shield: 'charge', pop: 'heavy' },
    },
    mini: {
      about: 'A compact ice hole with delicate frost and light rime glints, for a small floor hazard or fishing spot.',
      params: { radius: 0.7, frostThickness: 0.85, bubbles: 5, glints: 4 },
      volume: 0.65,
    },
    sealing: {
      about: 'A rapidly refreezing pit with heavy jagged frost creeping deep across the opening and a bright glowing rim.',
      params: { radius: 1.75, creepRate: 2.1, frostThickness: 1.7, facets: 14, edgeGleam: 1.6, glints: 16 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
