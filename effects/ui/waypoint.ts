import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { waypointBeam, waypointMarker, waypointRing } from '../../shapes/waypoint.ts';

type Params =
  | 'height'
  | 'bob'
  | 'ringSize'
  | 'markerSize'
  | 'beamWidth'
  | 'spin'
  | 'pulseReach'
  | 'motes'
  | 'labelSize';

const UP = Math.PI / 2;
// Two seconds: an exact whole number of drawings in every stepped theme (30 at 15 fps, 24 at 12 fps),
// and matches the brief's 2 s floor-ring pulse cadence.
const PERIOD = 2;
// Quick, crisp lock-in opening; the looping layers start right where the opening finishes.
const OPEN = 0.25;
// Seconds the marker takes to close cleanly after stop().
const RELEASE = 0.45;
// Quad room multiplier so expanding rings never clip their glow against their quad edge.
const ROOM = 1.24;

// Crisp pop-shrink close curve: slight lift, then solid shrink to 0 well before the last stepped frame.
const closeShut = keys([0, 1], [0.16, 1.08], [0.8, 0], [1, 0]);
// Fast solid shrink for in-flight particles and expanding pulse rings on stop.
const closeQuick = keys([0, 1], [0.35, 0], [1, 0]);

/** Shared builder for both full and reduced-motion versions so they never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const H = fx.p.height;
  const bob = calm ? 0 : fx.p.bob;
  const R = fx.p.ringSize;
  const M = fx.p.markerSize;
  const BW = fx.p.beamWidth;
  // Whole turns per 2 s period so the faceted marker loops with no jump.
  const spin = calm ? 0 : Math.round(fx.p.spin);
  const pulseReach = fx.p.pulseReach;
  const moteRate = fx.p.motes * fx.intensity;
  const labelSize = fx.p.labelSize;
  // Fixed random phase per play (0..1) so seeds vary starting facet angle & mote placement cleanly.
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;

  // Floor ring quad size: outer ring sits at radius 0.74 of the quad so glow has ample room.
  const ringQuad = R / 0.74;
  // Marker quad half-size: diamond spans ~0.78 of its quad height, giving room for neon halo.
  const markerQuad = M / 0.66;
  // Vertical beam spans from the floor ring (y = 0) up toward the floating marker, tapering cleanly below the chevron.
  const beamTop = Math.max(0.5, H - M * 1.15);
  const beamHalfH = beamTop * 0.55;
  const beamCenterY = beamTop * 0.5;
  const beamHalfW = BW * (flat ? 0.85 * Math.sqrt(chunk) : 1.3);

  // Label sits neatly beneath the floating downward chevron tip, with clean breathing room above the floor ring.
  const labelBaseY = Math.max(0.28, H - M * 1.52);
  const bobOffset = (u: number): number => Math.sin(u * TAU) * bob;

  // ---- Opening (0..OPEN): floor ring pops open, column rises, marker drops cleanly into place.
  fx.shape(waypointRing, {
    name: 'ring', loop: false, space: 'ground', dur: OPEN,
    size: (u) => ringQuad * (0.15 + 0.85 * ease.outBack(u)),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.65 : 0,
    p: { radius: 0.74, width: Math.min(0.14, 0.085 * chunk), breath: 0, tick: 0.16 },
  });

  fx.shape(waypointBeam, {
    name: 'beam', loop: false, dur: OPEN,
    pos: (u) => [0, beamCenterY * ease.outCubic(u)],
    size: [beamHalfW, (u) => Math.max(0.02, beamHalfH * ease.outCubic(u))],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.85 : 0,
    p: { pulse: 0, taper: 0.65 },
  });

  fx.shape(waypointMarker, {
    name: 'marker', loop: false, dur: OPEN,
    pos: (u) => [0, H + 0.28 * (1 - ease.outCubic(u))],
    size: (u) => markerQuad * (0.18 + 0.82 * ease.outBack(u)),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.65 : 0,
    p: { spin: 0, phase, width: 0.56, facet: 1 },
  });

  fx.text({
    name: 'label', loop: false, dur: OPEN,
    pos: (u) => [0, labelBaseY + 0.2 * (1 - ease.outCubic(u))],
    size: (u) => labelSize * ease.outCubic(u),
    color: 'core',
    alpha: flat ? 1 : fade(0.35, 0),
  });

  // ---- Standing loop (from OPEN onward, repeating seamlessly every 2 s):

  // 1. Steady floor target ring (ground space).
  fx.shape(waypointRing, {
    name: 'ring', at: OPEN, space: 'ground', size: ringQuad,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.65 : 0,
    p: { radius: 0.74, width: Math.min(0.14, 0.085 * chunk), breath: calm ? 0 : 0.04, tick: 0.16 },
    close: { size: closeShut },
  });

  // 2. Floor ring pulsing outward every 2 s (ground space).
  const pulseQuad = R * pulseReach * ROOM;
  const startFrac = Math.min(0.65, 1 / (pulseReach * ROOM));
  const endFrac = 1 / ROOM;
  if (flat) {
    // Solid ring thinning cleanly to 0 width in toon/pixel: zero alpha ghost, zero checker dither.
    fx.shape(solidRing, {
      name: 'pulse', at: OPEN, space: 'ground', size: pulseQuad,
      color: 'accent', color2: 'primary', glow: 0,
      p: {
        radius: (u) => {
          const t = Math.min(1, u / 0.68);
          return startFrac + (endFrac - startFrac) * ease.outCubic(t);
        },
        width: (u) => (u >= 0.68 ? 0 : (0.16 * Math.sqrt(chunk) / ROOM) * (1 - ease.out(u / 0.68))),
      },
      close: { size: closeQuick },
    });
  } else {
    fx.shape(ring, {
      name: 'pulse', at: OPEN, space: 'ground', size: pulseQuad,
      color: 'accent', color2: 'primary', glow: 0.9,
      alpha: keys([0, 0], [0.05, 0.85], [0.68, 0], [1, 0]),
      p: {
        radius: (u) => {
          const t = Math.min(1, u / 0.68);
          return startFrac + (endFrac - startFrac) * ease.outCubic(t);
        },
        width: (u) => (0.11 / ROOM) * (1 - 0.65 * Math.min(1, u / 0.68)),
        bloom: 0.85,
      },
      close: { size: closeQuick },
    });
  }

  // 3. Thin vertical column of light rising from the floor ring toward the floating marker.
  fx.shape(waypointBeam, {
    name: 'beam', at: OPEN,
    pos: (u) => [0, beamCenterY + bobOffset(u) * 0.35],
    size: [beamHalfW, (u) => Math.max(0.1, beamHalfH + bobOffset(u) * 0.35)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.85 : 0,
    p: { pulse: calm ? 0 : 1, taper: 0.65 },
    close: { size: closeShut },
  });

  // 4. Floating downward-pointing diamond/arrow, bobbing gently and turning slowly.
  fx.shape(waypointMarker, {
    name: 'marker', at: OPEN,
    pos: (u) => [0, H + bobOffset(u)],
    size: markerQuad,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.65 : 0,
    p: { spin, phase, width: 0.56, facet: 1 },
    close: { size: closeShut },
  });

  // 5. Optional distance label tucked neatly under the floating arrow.
  fx.text({
    name: 'label', at: OPEN,
    pos: (u) => [0, labelBaseY + bobOffset(u)],
    size: labelSize,
    color: 'core',
    close: { size: closeShut },
  });

  // 6. Subtle guide motes drifting upward from the floor ring along the beam.
  // Max life 1.0 s divides the 2 s period evenly so the loop closes seamlessly.
  // Rise uses real negative gravity (buoyancy) so a game's `gravity` and `wind` options reach it.
  const riseScale = H / 1.65;
  fx.sprites({
    name: 'motes', at: OPEN, sprite: 'mote', rate: moteRate, life: [0.65, 1.0],
    from: { shape: 'ring', r: R * 0.58, at: [0, 0.04] },
    depthOffset: (p) => Math.sin(p.r[3] * TAU) * R * 0.65,
    dir: UP, spread: 0.16, speed: [0.22 * riseScale, 0.42 * riseScale],
    gravity: -1.65 * riseScale, drag: 0.35,
    wobble: calm ? undefined : { amp: 0.04, freq: 1.5 },
    size: [0.055, 0.095],
    sizeOver: flat ? keys([0, 0.4], [0.15, 1], [0.72, 0.8], [1, 0]) : keys([0, 0.2], [0.15, 1], [0.8, 0.75], [1, 0.15]),
    alphaOver: flat ? undefined : fade(0.1, 0.3),
    color: ['core', 'accent', 'secondary'], glow: soft ? 1 : 0,
    close: { size: closeQuick },
  });

  // 7. Gentle ground light pulsing on the 2 s cadence.
  fx.light({
    name: 'light', at: OPEN, pos: [0, 0.3], color: 'primary',
    intensity: (u) => 0.55 + (calm ? 0 : 0.35 * (0.5 + 0.5 * Math.cos(u * TAU)) ** 2),
    radius: R * 3.2 + 1.2,
    close: { alpha: keys([0, 1], [0.8, 0]) },
  });

  // ---- Closing flourish when stop() is called (waypoint reached or cleared):
  // A brief, clean upward lift of a few motes that shrink away well before release ends.
  if (fx.p.motes > 0) {
    fx.sprites({
      name: 'motes', when: 'stop', sprite: 'mote',
      count: Math.min(10, Math.max(4, Math.round(fx.p.motes * 0.6))) * fx.intensity,
      emit: 0.08, life: [0.18, 0.26],
      from: { shape: 'ring', r: R * 0.6, at: [0, 0.15] },
      depthOffset: (p) => Math.sin(p.r[3] * TAU) * R * 0.65,
      dir: UP, spread: 0.35, speed: [1.4 * riseScale, 2.4 * riseScale],
      gravity: -1.8 * riseScale, drag: 1.2,
      size: [0.055, 0.09], sizeOver: keys([0, 1], [0.65, 0.85], [1, 0]),
      alphaOver: flat ? undefined : fade(0.05, 0.25),
      color: ['core', 'accent', 'primary'], glow: soft ? 1 : 0,
    });
  }

  // Subtle placement chime on start and a soft confirmation pop when dismissed.
  fx.sound('sparkle', { at: 0, volume: 0.45, pitch: 1.15 });
  fx.sound('pop', { when: 'stop', volume: 0.4, pitch: 1.3 });
}

export default defineEffect({
  id: 'ui.waypoint',
  title: 'Waypoint marker',
  category: 'ui',
  kind: 'rings',
  objects: ['marker'],
  use: 'Marks where the player should go next with a floating downward-pointing diamond over a pulsing floor ring and a thin column of light; place it at the destination spot on the ground and pass a distance string as text if desired.',
  find: {
    en: ['waypoint', 'quest waypoint beacon', 'quest waypoint', 'waypoint beacon', 'objective marker', 'destination', 'quest marker', 'nav marker', 'goal indicator', 'arrow marker', 'navigation'],
    zh: ['路径点', '目标标记', '任务指引', '导航标记', '目的地指示', '路标'],
  },
  events: ['objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  // Zero attack fade so flat themes pop in cleanly by size during OPEN without alpha ghosts.
  attack: 0,
  extent: 2.3,
  // Center sits above the floor origin so the square frames both the ground ring and the floating marker.
  center: [0, 0.92],
  // At max height (2.8), bob (0.45) and markerSize (0.85) or max ringSize (1.1) and pulseReach (2.6).
  extentMax: 4.4,
  needs: ['text'],
  params: {
    height: { default: 1.85, min: 1.1, max: 2.8, about: 'Height of the floating downward-pointing marker above the ground spot, in units.' },
    bob: { default: 0.18, min: 0, max: 0.45, about: 'Vertical bob amplitude of the marker over each 2 s cycle, in units; 0 holds it still.' },
    ringSize: { default: 0.55, min: 0.25, max: 1.1, about: 'Radius of the steady floor ring in units; the pulsing ring expands outward from it.' },
    markerSize: { default: 0.48, min: 0.28, max: 0.85, about: 'Size of the floating downward-pointing diamond marker, in units.' },
    beamWidth: { default: 0.24, min: 0.08, max: 0.5, about: 'Width of the thin vertical column of light rising from the floor ring, in units.' },
    spin: {
      default: 1, min: -2, max: 2,
      about: 'Full turns the faceted marker makes per 2 s cycle; negative turns the other way, 0 holds it still. Rounded to a whole number so the loop has no jump.',
    },
    pulseReach: { default: 1.85, min: 1.2, max: 2.6, about: 'How far the 2 s floor ring pulse expands outward, as a multiple of the ring size.' },
    motes: { default: 8, min: 0, max: 24, about: 'Guide motes drifting upward along the light column per second; 0 for none.' },
    labelSize: { default: 0.32, min: 0.18, max: 0.55, about: 'Cap height of the optional distance label sitting under the floating arrow, in units.' },
  },
  variants: {
    quest: {
      about: 'A golden main-quest waypoint: taller, with a larger faceted diamond and a wider ground pulse.',
      colors: ['#ffd43b', '#e07a00', '#fff29c'],
      params: { height: 2.15, markerSize: 0.64, ringSize: 0.7, pulseReach: 2.2, motes: 12 },
    },
    danger: {
      about: 'An urgent crimson threat marker: faster cadence, deeper bob, rapid spin and a bold column of light.',
      colors: ['#ff3b3b', '#940e24', '#ffb703'],
      speed: 1.5,
      params: { bob: 0.32, spin: 2, beamWidth: 0.38, markerSize: 0.58 },
    },
    stealth: {
      about: 'A low-profile tactical waypoint: cool cyan, compact, with no light column and no rising motes.',
      colors: ['#3be8ff', '#1b5e82', '#b8fff3'],
      params: { height: 1.15, markerSize: 0.36, ringSize: 0.38, motes: 0 },
      parts: { beam: { off: true } },
    },
    rally: {
      about: 'A wide squad rally point: emerald green with a broad floor ring, tall column and dense rising motes.',
      colors: ['#2ee67a', '#0c7c48', '#d4ff5e'],
      params: { height: 2.3, ringSize: 0.92, beamWidth: 0.34, motes: 20, pulseReach: 2.1 },
    },
    compact: {
      about: 'A small, steady marker with no bob and no distance label, for crowded maps or close targets.',
      params: { height: 1.12, bob: 0, markerSize: 0.32, ringSize: 0.34, beamWidth: 0.12, motes: 4 },
      parts: { label: { off: true } },
      volume: 0.5,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
