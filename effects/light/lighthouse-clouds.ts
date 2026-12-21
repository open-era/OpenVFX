import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { beamFan, beamSpot, cloudBank, lighthouse, seaShimmer } from '../../shapes/lighthouse-clouds.ts';

type Param = 'sweep' | 'sweepTime' | 'reach' | 'beamWidth' | 'clouds' | 'cloudSize' | 'mist' | 'tide';

const DUR = 3.6;
const LAMP: readonly [number, number] = [0, 1.94];
const TOWER_W = 0.78;
const TOWER_H = 1.28; // half height in units; the tower shape spans 2.56 units from the waterline to its finial

interface Lobe {
  x: number;
  y: number;
  w: number;
  h: number;
  phi: number;
  light: number;
  tint: number;
}

const wrapPi = (a: number): number => {
  let v = a;
  while (v > Math.PI) v -= Math.PI * 2;
  while (v < -Math.PI) v += Math.PI * 2;
  return v;
};

/** Full and reduced-motion versions share one builder; the calm one narrows the sweep and slows the drifting air. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { sweep, sweepTime, reach, beamWidth, clouds, cloudSize, mist, tide } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const airy = fx.look.solid > 0 ? 0.72 : 1;
  const grain = calm ? 0.3 : 1;

  // The whole scene opens quickly and closes down to nothing before the end, so no layer leaves a ghost.
  const enter = (u: number): number => ease.outCubic(clamp01(u / 0.13));
  const leave = (u: number): number => ease.smooth(clamp01((0.965 - u) / 0.16));
  const scene = (u: number): number => k * enter(u) * leave(u);

  const seedPhase = fx.rand.angle();
  const seedShift = fx.rand.range(-0.16, 0.16);
  const lampX = LAMP[0];
  const lampY = LAMP[1];

  // ---- Beam sweep timing and geometry.
  const arc = sweep * (calm ? 0.3 : 1);
  const sweepStart = 0.18;
  const sweepEnd = Math.min(sweepStart + sweepTime, DUR - 0.5);
  const sweepProgress = (u: number): number => {
    const raw = clamp01((u * DUR - sweepStart) / Math.max(0.1, sweepEnd - sweepStart));
    return 0.82 * raw + 0.18 * ease.inOut(raw);
  };
  const beamAngle = (u: number): number => Math.PI * 0.5 + arc * (1 - 2 * sweepProgress(u));
  const open = (u: number): number => ease.outCubic(clamp01((u * DUR - 0.06) / 0.72));
  const reachAt = (u: number): number => reach * (0.42 + 0.58 * open(u));
  const direction = (u: number): readonly [number, number] => {
    const a = beamAngle(u);
    return [Math.cos(a), Math.sin(a)];
  };
  const tipPoint = (u: number): readonly [number, number] => {
    const [dx, dy] = direction(u);
    const len = reachAt(u) * 0.97;
    return [lampX + dx * len, lampY + dy * len];
  };

  // ---- Cloud lobes laid across the sky, each lighting up as the beam direction nears it.
  const n = Math.max(1, Math.round(clouds));
  const spanX = 2.5 * cloudSize;
  const lobes: Lobe[] = [];
  for (let i = 0; i < n; i++) {
    const along = n > 1 ? i / (n - 1) : 0.5;
    const x = (along * 2 - 1) * spanX + fx.rand.range(-0.2, 0.2) * cloudSize;
    const y = (3.42 + 0.14 * Math.sin(i * 1.9 + seedPhase)) * (0.88 + 0.12 * cloudSize) + fx.rand.range(-0.1, 0.1) * cloudSize;
    const w = (1.14 + 0.16 * Math.cos(i * 2.3 + seedPhase * 1.4)) * cloudSize * (n >= 7 ? 0.92 : 1);
    const h = (0.56 + 0.08 * Math.sin(i * 2.9 + seedPhase * 0.7)) * cloudSize;
    lobes.push({
      x, y, w, h,
      phi: Math.atan2(y - lampY, x - lampX),
      light: Math.atan2(lampY - y, lampX - x),
      tint: fx.rand.next(),
    });
  }
  const litAt = (i: number, u: number): number => {
    const lobe = lobes[i] as Lobe;
    const delta = wrapPi(beamAngle(u) - lobe.phi);
    const near = Math.exp(-(delta * delta) / (0.62 * 0.62));
    return clamp01(near * 1.18) * (0.5 + 0.5 * open(u));
  };

  // ---- 1. Clouds: ray-marched cloud banks in a low ceiling, with the cloudBank shape as their 2D fallback.
  for (let i = 0; i < lobes.length; i++) {
    const c = lobes[i] as Lobe;
    const drift = 0.3 + 0.35 * c.tint;
    fx.volume({
      name: 'clouds', material: 'smoke', fallback: cloudBank,
      dur: DUR,
      pos: [c.x * k, c.y * k],
      size: [u => c.w * scene(u), u => c.h * scene(u)],
      thickness: 0.82, density: 1.05, turbulence: 0.55, flow: 0.35,
      color: 'secondary', color2: 'primary', color3: 'core',
      alpha: 1,
      glow: soft ? 0.24 : 0,
      p: {
        light: c.light,
        lit: (u) => litAt(i, u),
        age: (u) => c.tint + drift * u * grain,
        relief: 1,
      },
    });
  }

  // ---- 2. Sea: a ground-plane patch of water whose reflection pool slides with the beam.
  const seaW = (1.75 + 0.6 * tide) * k;
  fx.shape(seaShimmer, {
    name: 'sea', space: 'ground', dur: DUR, pos: [0, 0],
    size: [u => seaW * enter(u) * leave(u), u => seaW * 0.32 * enter(u) * leave(u)],
    color: 'core', color2: 'primary', color3: 'accent',
    glow: soft ? 0.3 : 0,
    p: {
      glide: (u) => Math.cos(beamAngle(u)),
      phase: (u) => u * 1.5 + seedShift,
      ripples: 8,
      lift: (u) => tide * (0.45 + 0.55 * open(u)),
      motion: grain,
    },
  });

  // ---- 3. Tower: the lighthouse prop on its crag (objects: ['tower']), lit from the beam's side.
  fx.shape(lighthouse, {
    name: 'tower', dur: DUR,
    pos: (u) => [0, TOWER_H * scene(u)],
    size: [u => TOWER_W * scene(u), u => TOWER_H * scene(u)],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.32 : 0,
    p: {
      side: (u) => Math.cos(beamAngle(u)),
      lit: (u) => 0.38 + 0.62 * open(u),
    },
  });

  // ---- 4. Beam: an outer fan and a white-hot inner shaft, both swinging from the lantern.
  const beamQuad = (u: number, widthFactor: number): { pos: [number, number]; hw: number; hh: number; rot: number } => {
    const s = scene(u);
    const [dx, dy] = direction(u);
    const len = reachAt(u) * s;
    const lx = lampX * s;
    const ly = lampY * s;
    return {
      pos: [lx + dx * len * 0.5, ly + dy * len * 0.5],
      hw: len * 0.5,
      hh: beamWidth * s * widthFactor * 0.5,
      rot: beamAngle(u),
    };
  };
  fx.shape(beamFan, {
    name: 'beam', dur: DUR,
    pos: (u) => beamQuad(u, 1).pos,
    size: [u => beamQuad(u, 1).hw, u => beamQuad(u, 1).hh],
    rot: (u) => beamQuad(u, 1).rot,
    color: 'core', color2: 'primary', color3: 'accent',
    glow: soft ? 0.85 : 0,
    p: { rays: 0.8, fade: 0.85, core: 0.85, motion: grain },
  });
  fx.shape(beamFan, {
    name: 'beam', dur: DUR,
    pos: (u) => beamQuad(u, 0.4).pos,
    size: [u => beamQuad(u, 0.4).hw, u => beamQuad(u, 0.4).hh],
    rot: (u) => beamQuad(u, 0.4).rot,
    color: 'core', color2: 'accent', color3: 'primary',
    glow: soft ? 0.95 : 0,
    p: { rays: 0.55, fade: 1, core: 1, motion: grain },
  });
  // The pool of light the beam throws on the cloud underside.
  fx.shape(beamSpot, {
    name: 'beam', dur: DUR,
    pos: (u) => {
      const s = scene(u);
      const [tx, ty] = tipPoint(u);
      return [tx * s, ty * s];
    },
    size: [u => (0.36 + 0.24 * cloudSize) * scene(u) * (0.82 + 0.18 * open(u)), u => (0.3 + 0.2 * cloudSize) * scene(u) * (0.82 + 0.18 * open(u))],
    color: 'core', color2: 'primary', color3: 'secondary',
    glow: soft ? 0.95 : 0,
    p: { rays: 0.6, motion: grain },
  });

  // ---- 5. Lamp: the lantern flare at the top of the tower.
  const lampPos = (u: number): [number, number] => [lampX * scene(u), lampY * scene(u)];
  const flick = (u: number): number => 0.9 + 0.1 * Math.sin(u * 41 + seedPhase);
  if (soft) {
    fx.shape(glow, {
      name: 'lamp', dur: DUR, pos: lampPos,
      size: (u) => 0.52 * flick(u) * scene(u),
      color: 'primary', color2: 'core',
      glow: 1,
      p: { power: 2.2 },
    });
  }
  fx.shape(burst, {
    name: 'lamp', dur: DUR, pos: lampPos,
    size: (u) => 0.23 * flick(u) * scene(u),
    rot: (u) => seedPhase + u * (calm ? 0.5 : 2.4),
    color: 'core', color2: 'accent',
    glow: soft ? 0.92 : 0,
    p: { spikes: 7, sharp: 2.2, inner: 0.3, jitter: 0.35 },
  });

  // ---- 6. Mist: fine drizzle motes filling the 3D air beneath the cloud deck (from3d box).
  const mistCount = Math.round(mist * fx.intensity * 0.9);
  if (mistCount > 0) {
    fx.field({
      name: 'mist', sprite: 'mote', count: mistCount, emit: 2.0, at: 0.15,
      life: [0.75, 1.35],
      from3d: { shape: 'box', at: [0, 2.1 * k, 0], w: 5.0 * cloudSize * k, h: 2.2 * k, d: 2.0 * cloudSize * k },
      dir: Math.PI * 0.5, spread: 0.9,
      speed: [0.04, 0.3 * (calm ? 0.4 : 1)],
      gravity: 0.45, drag: 0.6, gravityZ: 0, dragZ: 0.6,
      size: [0.04 * airy, 0.085 * airy],
      sizeOver: keys([0, 0.15], [0.2, 1], [0.72, 0.9], [1, 0]),
      alpha: soft ? 0.78 : 1,
      alphaOver: keys([0, 0], [0.16, 1], [0.72, 0.8], [1, 0]),
      flow: { strength: 0.16 * grain, scale: 0.55, scroll: 0.7, z: 0.12 },
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.8 : 0,
    });
  }

  // ---- 7. Dynamic light and sound.
  fx.light({
    name: 'lamp', dur: DUR, pos: [lampX, lampY], color: 'primary', radius: 4.2 + cloudSize,
    intensity: (u) => (0.5 + 1.1 * open(u)) * enter(u) * leave(u) * (calm ? 0.8 : 1),
  });
  fx.sound('whoosh', { at: 0.12, pitch: 0.72, volume: 0.36 });
  fx.sound('hum', { at: 0.16, pitch: 0.85, volume: 0.2 });
}

export default defineEffect({
  id: 'light.lighthouse-clouds',
  title: 'Lighthouse beam under clouds',
  category: 'light',
  use: 'Play on a headland or above a harbour when a lighthouse beacon should sweep beneath low storm clouds, lighting each cloud bank as it passes.',
  find: {
    en: [
      'sweeping lighthouse beam under clouds',
      'lighthouse beam through clouds',
      'beacon sweeping under storm clouds',
      'searchlight under cloud deck',
      'rotating lighthouse light on clouds',
    ],
    zh: ['云层下的灯塔光束', '灯塔扫过云层', '云下扫动的灯塔光', '暴风云下的灯塔光束'],
  },
  events: ['enemy.alert', 'level.start'],
  timing: 'once',
  duration: DUR,
  extent: 3.75,
  center: [0, 1.72],
  extentMax: 5.0,
  elemental: true,
  kind: 'lightcast',
  objects: ['tower'],
  params: {
    sweep: { default: 0.95, min: 0.5, max: 1.25, about: 'Half the arc in radians the beam swings across the cloud deck.' },
    sweepTime: { default: 2.3, min: 1.1, max: 2.7, about: 'Seconds the beam takes to sweep from one side of the sky to the other.' },
    reach: { default: 1.75, min: 1.15, max: 2.35, about: 'Length of the beam from the lantern to the clouds, in units.' },
    beamWidth: { default: 1.6, min: 0.85, max: 2.3, about: 'Width of the beam fan where it reaches the clouds, in units.' },
    clouds: { default: 6, min: 3, max: 8, about: 'Number of cloud banks stretched across the sky.' },
    cloudSize: { default: 1, min: 0.65, max: 1.35, about: 'Size of each cloud bank relative to the sky.' },
    mist: { default: 80, min: 0, max: 160, about: 'Drizzle motes glinting in the air beneath the clouds; 0 for none.' },
    tide: { default: 0.85, min: 0.35, max: 1.35, about: 'Glow and reach of the beacon light reflected on the sea.' },
  },
  variants: {
    tempest: {
      about: 'A heavy storm ceiling with a wide pale beam shouldering through dense cloud banks and thick drizzle.',
      colors: ['#bfe6ff', '#243b66', '#6a8fc4', '#f2fbff'],
      params: { clouds: 8, cloudSize: 1.2, beamWidth: 1.9, reach: 2.2, mist: 130, sweepTime: 2.0 },
    },
    amberWatch: {
      about: 'A warm amber lantern sweeping slowly beneath a few low clouds over a calm sea.',
      colors: ['#ffb24a', '#7a3208', '#ffd88a', '#fff6df'],
      speed: 0.85,
      params: { clouds: 4, cloudSize: 0.9, beamWidth: 1.15, sweepTime: 2.6, reach: 2.1, tide: 1.2 },
    },
    loneBeacon: {
      about: 'A single narrow beam in a sparse sky, with the tower left to the game to draw.',
      parts: { tower: { off: true } },
      scale: 0.85,
      params: { clouds: 3, cloudSize: 0.8, beamWidth: 0.95, sweep: 0.75, mist: 40 },
    },
    silverGale: {
      about: 'A cold silver beam raking a wide cloud deck through blowing drizzle.',
      colors: ['#d8f2ff', '#1d2c52', '#8fb7e6', '#ffffff'],
      params: { sweep: 1.18, beamWidth: 1.75, reach: 2.25, mist: 140, clouds: 8, cloudSize: 1.1 },
    },
    bottleLanterns: {
      about: 'Warm candlelit bottle-glass beams sweep across a low dense ceiling of cloud, with the lighthouse tower hidden.',
      colors: ['#ffae4d', '#174a36', '#7ee2a6', '#ffe7ae'],
      speed: 0.9,
      glow: 1.1,
      parts: { tower: { off: true }, sea: { opacity: 0.4 } },
      params: { sweep: 1.25, sweepTime: 2.5, reach: 1.95, beamWidth: 2.3, clouds: 8, cloudSize: 1.35, mist: 110, tide: 0.4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
