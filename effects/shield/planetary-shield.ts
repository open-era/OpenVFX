import { defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { planetaryShield } from '../../shapes/planetary-shield.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'radius' | 'planetSize' | 'pulses' | 'reach' | 'thickness'
  | 'grid' | 'rim' | 'spin' | 'motes' | 'breath';

// Planet and shell are real 3D spheres built from two domes (upper and lower hemisphere) at the globe centre.
const SHELL = 0.68;
// Seconds the shield takes to snap on at the start.
const OPEN = 0.34;
// Flat 2D projection of the raised 3D view: a height sits at cos(30 deg) of the frame height.
const ELEV = Math.sqrt(0.75);
// The pulse shader's quad maps uv radius GROUND_SPAN onto the pulse's outer edge.
const GROUND_SPAN = 0.94;
// Ground flare ring quad: uv radius FLARE_SPAN is the shell radius.
const FLARE_SPAN = 0.86;
// Planet radius at least this small leaves room for the closing ring; kept inside the shader's own clamp.
const MIN_PLANET = 0.12;

/** Both versions share one builder; `calm` is the reduced-motion one: the globe holds still and nothing swirls. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const R = p.radius;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  // Everything that travels (sparks) grows with the shield, so a big world still throws rim sparks off its rim.
  const big = R / 1.55;
  const phase = fx.rand.next();
  const pulses = p.pulses * k;
  const n = Math.max(1, Math.min(8, Math.round(pulses)));
  const planetSize = Math.max(p.planetSize, MIN_PLANET);
  const rp = R * planetSize;
  // The shield sphere rests on the floor at the play origin; the globe floats inside it at height H.
  const H = R;
  const turns = calm ? 0 : Math.round(p.spin);
  const period = fx.duration > 0 ? fx.duration : 2;
  const pulseDur = period / n;
  // The shell breathes with the inward pulse wave: n surges per period.
  const wave = (u: number): number => 0.5 + 0.5 * Math.cos(TAU * n * (u + phase));
  const shared = {
    core: planetSize,
    reach: p.reach,
    pulses,
    thickness: p.thickness,
    grid: p.grid,
    rim: p.rim,
    spin: calm ? 0 : p.spin,
    breath: p.breath,
    solid: flat ? 1 : 0,
    phase,
  };
  const pulseRadius = (u: number): number => R * (p.reach + (planetSize - p.reach) * (u * u * (1.55 - 0.55 * u)));
  const ringSoftAlpha = keys([0, 0], [0.045, 0], [0.095, 1], [0.9, 0.95], [0.955, 0], [1, 0]);
  const ringEnv = keys([0, 0], [0.05, 1], [0.94, 1], [1, 0]);
  const ringSize = (u: number): number => (flat ? pulseRadius(u) * ringEnv(u) : pulseRadius(u));
  const ringFallback = {
    shape: ring, spec: {
      name: 'pulses', pos: [0, ELEV * H] as [number, number], size: [pulseRadius, (u: number) => pulseRadius(u) * 0.5] as const,
      color: 'primary' as const, color2: 'core' as const, glow: soft ? 0.85 : 0.2,
      alpha: ringSoftAlpha,
      p: { radius: 0.93, width: 0.14, bloom: 1 },
      close: { size: keys([0, 1], [0.32, 1], [0.86, 0], [1, 0]) },
    },
  } as const;

  // ---- Planet: a shaded 3D globe floating in the shield. Upper and lower domes share one sphere; the world turns
  // with spin. In flat Canvas 2D hosts the two domes fall back to the painted globe inside the same silhouette.
  const planetRot = (u: number): number => TAU * (turns * u + phase);
  const planetClose = { size: keys([0, 1], [0.18, 1], [0.82, 0], [1, 0]) };
  fx.mesh({
    name: 'planet', geometry: 'dome', pos: [0, 0, H], size: rp,
    rot: planetRot, color: 'secondary', color2: flat ? 'secondary' : 'primary', color3: 'accent',
    rim: 0.5, emissive: soft ? 0.16 : 0.04, close: planetClose,
    fallback: {
      shape: planetaryShield,
      spec: {
        name: 'planet', pos: [0, ELEV * H], size: R / SHELL,
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
        p: { ...shared, layer: 0, radius: SHELL },
        close: planetClose,
      },
    },
  });
  fx.mesh({
    name: 'planet', geometry: 'dome', pos: [0, 0, H], size: rp,
    tilt: Math.PI, rot: (u: number) => planetRot(u) + Math.PI, color: 'secondary', color2: flat ? 'secondary' : 'primary', color3: 'accent',
    rim: 0.5, emissive: soft ? 0.16 : 0.04, close: planetClose, fallback: 'none',
  });

  // ---- Shell: a translucent energy sphere around the globe. Its surface is an eroded glowing lattice that turns
  // with the planet, brightens and thickens toward its rim, and breathes with the pulse wave.
  const grid = Math.max(0.4, Math.min(2, p.grid));
  const shellBase = soft ? 0.27 : 1;
  const shellRim = Math.max(0.18, 0.8 * p.rim * (0.7 + 0.3 * grid));
  const shellEm = (soft ? 0.62 : 0.1) * (0.5 + 0.35 * grid);
  // Flat themes draw the shell as an open web of lines and rim only, as the painted shader did, so the globe shows
  // through it; soft themes keep a fuller glass film.
  const shellThreshold = flat
    ? Math.max(0.3, Math.min(0.86, 0.6 - 0.07 * grid))
    : Math.max(0.08, Math.min(0.72, 0.7 - 0.2 * grid));
  const erodeAmp = flat ? 0.04 : 0.09;
  const shellRot = (u: number): number => TAU * (turns * u + phase);
  const shellAlpha = (u: number): number => (soft ? shellBase * (0.72 + 0.28 * wave(u)) : 1);
  const shellErode = (u: number): number => Math.max(0.04, Math.min(0.9, shellThreshold + erodeAmp * p.breath * (wave(u) * 2 - 1)));
  const shellSize = (u: number): number => R * (1 + 0.03 * p.breath * (wave(u) * 2 - 1));
  const shellClose = { size: keys([0, 1], [0.28, 1.04], [0.86, 0], [1, 0]) };
  fx.mesh({
    name: 'shell', geometry: 'dome', pos: [0, 0, H], size: shellSize,
    rot: shellRot, color: 'accent', color2: flat ? 'accent' : 'core', color3: 'core',
    rim: shellRim, emissive: shellEm, alpha: shellAlpha, erode: shellErode, close: shellClose,
    fallback: {
      shape: planetaryShield,
      spec: {
        name: 'shell', pos: [0, ELEV * H], size: R / SHELL,
        color: 'accent', color2: 'core', glow: soft ? 0.55 : 0,
        p: { ...shared, layer: 1, radius: SHELL },
        close: { size: shellClose.size, p: { rim: keys([0, 1], [0.25, 1.6], [0.8, 0]) } },
      },
    },
  });
  fx.mesh({
    name: 'shell', geometry: 'dome', pos: [0, 0, H], size: shellSize,
    tilt: Math.PI, rot: (u: number) => shellRot(u) + Math.PI, color: 'accent', color2: flat ? 'accent' : 'core', color3: 'core',
    rim: shellRim, emissive: shellEm, alpha: shellAlpha, erode: shellErode, close: shellClose, fallback: 'none',
  });

  // ---- Contact pool: the shield's light spilling onto the floor under the resting sphere, breathing with the wave.
  if (!flat) {
    fx.shape(glow, {
      name: 'shell', space: 'ground', pos: [0, 0], size: R * 1.05,
      color: 'secondary', color2: 'primary', glow: soft ? 0.28 : 0.06,
      alpha: (u: number) => 0.4 * (0.7 + 0.3 * wave(u)),
      p: { radius: 0.92, power: 2.2 },
      close: { size: keys([0, 1], [0.3, 1], [0.86, 0], [1, 0]) },
    });
  }

  // ---- Pulses: energy rings travelling inward across the floor toward the globe, each flaring hot on contact.
  const pulseQuad = (R * p.reach) / GROUND_SPAN;
  fx.shape(planetaryShield, {
    name: 'pulses', space: 'ground', pos: [0, 0], size: pulseQuad,
    color: 'primary', color2: 'core', color3: 'accent', glow: soft ? 0.85 : 0.2,
    p: { ...shared, layer: 2, radius: GROUND_SPAN / p.reach },
    close: { size: keys([0, 1], [0.32, 1], [0.86, 0], [1, 0]) },
  });
  // Raised hoop: a real torus orbiting the globe's equator, contracting from outside the shell onto the planet.
  fx.mesh({
    name: 'pulses', geometry: 'ring3', pos: [0, 0, H],
    size: ringSize,
    tilt: 0.3,
    alpha: flat ? 1 : ringSoftAlpha,
    color: 'primary', color2: 'core', color3: 'accent', rim: 0.8, emissive: soft ? 0.8 : 0.22,
    loop: true, dur: pulseDur,
    close: { size: keys([0, 1], [0.32, 1], [0.86, 0], [1, 0]) },
    fallback: ringFallback,
  });

  // ---- Motes: energy motes born around the shell and drawn radially inward toward the planet, scattered through
  // the whole volume of the sphere, fading as they sink into the globe.
  fx.field({
    name: 'motes', sprite: 'mote', rate: p.motes * fx.intensity, life: [0.5, 1],
    from3d: { shape: 'sphere', r: R * 1.02, at: [0, H * 0.92, 0] },
    speed: [-R * 1.6, -R * 0.8], drag: 1.6,
    flow: { strength: 0.06 * big, scale: 0.5 * big, scroll: 1.1, z: 0.18 * big },
    size: [0.04 * big, 0.08 * big], sizeOver: keys([0, 1], [0.35, 1], [0.85, 0.65], [1, 0.1]),
    alphaOver: keys([0, 1], [0.12, 1], [0.75, 0.9], [1, 0]), color: ['core', 'primary', 'accent'], glow: 1,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  // ---- Flare: the shield snaps on with a ring sweeping across the floor from the globe out to the shell rim, with
  // a soft light pulse and a burst of sparks off the sphere; when stopped a ring sweeps back in as the shell collapses.
  const flareQuad = R / FLARE_SPAN;
  const flareRadius = (u: number): number => (planetSize + (1 - planetSize) * ease.outCubic(u)) * FLARE_SPAN;
  if (flat) {
    fx.shape(solidRing, {
      name: 'flare', space: 'ground', loop: false, dur: OPEN, pos: [0, 0], size: flareQuad, color: 'core', color2: 'primary', glow: 0,
      p: { radius: flareRadius, width: ramp(0.14, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'flare', space: 'ground', loop: false, dur: OPEN, pos: [0, 0], size: flareQuad, color: 'core', color2: 'primary', glow: 0.9,
      alpha: fall(0.4, ease.out),
      p: { radius: flareRadius, width: ramp(0.13, 0.035) },
    });
    fx.shape(glow, {
      name: 'flare', space: 'ground', loop: false, dur: 0.18, pos: [0, 0], size: R * 0.95, color: 'primary', color2: 'core', glow: 1,
      alpha: ramp(0.5, 0, ease.out), p: { radius: 0.9, power: 1.5 },
    });
  }
  fx.field({
    name: 'flare', loop: false, at: 0.06, sprite: 'spark', count: Math.round((4 + p.pulses * 2) * fx.intensity),
    life: [0.18, 0.38], from3d: { shape: 'sphere', r: R * 0.98, at: [0, H * 0.94, 0] },
    speed: [1.8 * big, 4.2 * big], drag: 7, gravity: 2.4 * big,
    size: [0.04 * big, 0.075 * big], aspect: [2.4, 4], sizeOver: fall(0.3),
    ...(flat ? {} : { alphaOver: fall(0.5) }), color: ['core', 'primary'], glow: flat ? 0.4 : 1,
  });
  const stopRadius = (u: number): number => (1 + (planetSize - 1) * ease.inCubic(u)) * FLARE_SPAN;
  if (flat) {
    fx.shape(solidRing, {
      name: 'flare', space: 'ground', when: 'stop', pos: [0, 0], dur: 0.3, size: flareQuad, color: 'primary', color2: 'core', glow: 0,
      p: { radius: stopRadius, width: ramp(0.14, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'flare', space: 'ground', when: 'stop', pos: [0, 0], dur: 0.32, size: flareQuad, color: 'primary', color2: 'core', glow: 0.9,
      alpha: keys([0, 1], [0.6, 1], [1, 0]),
      p: { radius: stopRadius, width: ramp(0.10, 0.025) },
    });
    fx.shape(glow, {
      name: 'flare', space: 'ground', when: 'stop', pos: [0, 0], dur: 0.2, size: R * 0.85, color: 'accent', color2: 'core', glow: 1,
      alpha: ramp(0.55, 0, ease.out), p: { radius: 0.9, power: 1.5 },
    });
  }

  fx.sound('shield', { loop: true, volume: 0.45 });
  fx.sound('pop', { when: 'stop', volume: 0.6 });
  if (!calm) {
    fx.feel({ shake: 0.04, zoom: 0.01 });
    fx.feel({ when: 'stop', shake: 0.07 });
  }
}

export default defineEffect({
  id: 'shield.planetary-shield',
  title: 'Planetary shield',
  category: 'shield',
  use: 'Place a sustained glowing shield around a planet or boss world while it is protected: pulses contract inward onto the globe and the shell collapses when the game stops it.',
  find: {
    en: ['planetary shield', 'glowing planetary shield', 'planet shield', 'planet force field', 'orbital barrier', 'inward pulse shield'],
    zh: ['行星护盾', '星球护盾', '行星屏障', '能量护盾', '向内脉冲'],
  },
  events: ['shield.on', 'buff.defense'],
  timing: 'sustained',
  duration: 2,
  release: 0.5,
  attack: 0.2,
  elemental: true,
  extent: 2.6,
  extentMax: 3.4,
  center: [0, 0.85],
  kind: 'rings',
  objects: ['planet'],
  params: {
    radius: { default: 1.55, min: 1, max: 2.2, about: 'Radius of the shield shell in units; 1.55 wraps a small planet.' },
    planetSize: { default: 0.58, min: 0.35, max: 0.78, about: 'Planet radius as a share of the shell radius.' },
    pulses: { default: 3, min: 1, max: 5, about: 'Inward pulse rings per period; rounded to a whole number.' },
    reach: { default: 1.12, min: 1, max: 1.3, about: 'How far outside the shell, as a share of its radius, each pulse starts.' },
    thickness: { default: 1, min: 0.4, max: 2.2, about: 'Thickness of the inward pulse rings; 2.2 makes bold bands.' },
    grid: { default: 1, min: 0.4, max: 2, about: 'Density and brightness of the turning globe lattice; 0.4 is sparse and faint, 2 dense and bright.' },
    rim: { default: 1, min: 0.4, max: 2, about: 'Thickness of the bright shell rim; 2 is twice as thick.' },
    spin: { default: 1, min: -2, max: 2, about: 'Whole turns of the planet and shield lattice per period; 0 holds them still, negative turns back.' },
    motes: { default: 12, min: 0, max: 28, about: 'Energy motes drawn in toward the planet each second; 0 for none.' },
    breath: { default: 0.6, min: 0, max: 1, about: 'Depth of the shell breathing and halo pulse with each wave; 0 holds a steady glow.' },
  },
  variants: {
    crimsonAlert: {
      about: 'A red alert shield with rapid, thick inward pulses and a dense bright lattice, for an incoming strike.',
      colors: ['#ff4d3a', '#b3172a', '#ffd28a', '#fff6e0'],
      params: { pulses: 5, thickness: 1.6, grid: 1.5, breath: 0.9 },
    },
    ghostShell: {
      about: 'A bare icy-blue energy shell with no planet inside, glowing through a tight lattice with four thin pulses.',
      colors: ['#22c8ff', '#2440ff', '#86e8ff', '#f2ffff'],
      parts: { planet: { off: true } },
      params: { planetSize: 0.35, pulses: 4, thickness: 0.8, grid: 1.8, rim: 1.2, motes: 18 },
    },
    slowWard: {
      about: 'A wide, calm, thinly pulsing ward with faint lattice lines and few motes, for passive planetary protection.',
      colors: ['#7a8cff', '#3c2f8f', '#b8c6ff', '#eef0ff'],
      speed: 0.75,
      params: { radius: 2, planetSize: 0.7, pulses: 2, thickness: 0.55, grid: 0.5, rim: 0.7, motes: 5, breath: 0.35 },
    },
    siegeBulwark: {
      about: 'A heavy amber fortress ward with a large planet, a thick rim and four bold thick pulses, for boss defenses.',
      colors: ['#ffb347', '#8a3d12', '#fff0b8', '#fffbe6'],
      params: { radius: 1.85, planetSize: 0.72, pulses: 4, thickness: 2, grid: 1.4, rim: 1.8, motes: 22, breath: 0.9 },
      shake: 1.5,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
