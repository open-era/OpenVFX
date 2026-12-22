import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Pen, Role } from '../../core/index.ts';
import { TRUCK_SOLID, unfoldingRoadMap } from '../../shapes/unfolding-road-map.ts';

type Controls = 'count' | 'mapSize' | 'routeReach' | 'truck' | 'stepTime' | 'glowSize' | 'pulseRate' | 'foldTime' | 'motes';

const DURATION = 3.1;
// Paper proportions inside the map quad, shared with the map shader.
const PAPER_W = 0.94;
// Half-size of the map quad at mapSize 1.
const MAP_HALF = 1.32;
// Half-height of the oval route loop in paper units (shared with the map shader's printed loop).
const LOOP_B = 0.11;
// Lamp dome centre height in truck model units (the truck model is 1 tall).
const LAMP_H = 0.83;

const TONES: readonly Role[] = ['core', 'accent', 'primary'];

/** Point and unit tangent on the oval route loop, in paper units, for u in [0, 1) clockwise from the top left. */
function loopPoint(u: number, reach: number): { x: number; y: number; tx: number; ty: number } {
  const b = LOOP_B;
  const sx = Math.max(reach - b, 0.05);
  const per = 4 * sx + TAU * b;
  let s = (((u % 1) + 1) % 1) * per;
  if (s <= 2 * sx) return { x: -sx + s, y: b, tx: 1, ty: 0 };
  s -= 2 * sx;
  if (s <= Math.PI * b) {
    const phi = Math.PI / 2 - s / b;
    return { x: sx + Math.cos(phi) * b, y: Math.sin(phi) * b, tx: Math.sin(phi), ty: -Math.cos(phi) };
  }
  s -= Math.PI * b;
  if (s <= 2 * sx) return { x: sx - s, y: -b, tx: -1, ty: 0 };
  s -= 2 * sx;
  const phi = -Math.PI / 2 - s / b;
  return { x: -sx + Math.cos(phi) * b, y: Math.sin(phi) * b, tx: Math.sin(phi), ty: -Math.cos(phi) };
}

interface Beacon { x: number; y: number; t0: number; lampZ: number }
interface Mote {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  age: number; life: number; size: number; tone: number;
}
interface State {
  motes: Mote[]; acc: number[]; fired: boolean[]; beacons: Beacon[]; rate: number; burstN: number;
  calm: boolean; flat: boolean;
  endStart: number; endDur: number;
}

/**
 * Shared body for the normal and reduced-motion plays: the folded paper map unfolds flat, the route loop draws
 * itself across it, each truck standing on the loop lights its beacon in turn with a floor pool, pulse ring and
 * rising motes, then the map folds closed and vanishes.
 */
function make(fx: Fx<Controls>, calm: boolean): void {
  const { count: countRaw, mapSize, routeReach, truck, stepTime, glowSize, pulseRate, foldTime, motes: motesAmt } =
    fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const count = Math.max(1, Math.round(countRaw));
  const hw = MAP_HALF * mapSize * k;
  const paperHalfW = PAPER_W * hw;
  const truckWorld = truck * mapSize * k;
  const routeHalfW = routeReach * paperHalfW;
  const grain = fx.rand.range(1, 40);
  const soft = fx.look.edge > 0.2 && fx.look.solid <= 0;

  // ---- Timeline (seconds) ----
  const endFoldStart = 2.78;
  const endFoldDur = 0.28;
  const mapOutStart = endFoldStart + 0.2;
  const mapOutDur = 0.12;
  const firstIgnite = 0.78 * foldTime + 0.1;
  const lastIgnite = firstIgnite + (count - 1) * stepTime;
  const routeStart = foldTime * 0.35;
  const routeDur = 0.9 * foldTime;
  const routeTailStart = endFoldStart + 0.02;
  const routeTailDur = 0.24;
  const routeOutStart = endFoldStart + 0.18;
  const routeOutDur = 0.12;
  const beaconEndStart = 2.82;
  const beaconEndDur = 0.22;
  const driveEnd = 3.08;

  const endGone = (t: number, start: number, dur: number): number => 1 - ease.in(clamp01((t - start) / dur));

  // ---- Beacons and trucks placed around the oval loop ----
  const beacons: Beacon[] = [];
  const spots: { x: number; y: number; heading: number; t0: number; popAt: number }[] = [];
  for (let i = 0; i < count; i += 1) {
    const p = loopPoint((i + 0.5) / count, routeReach);
    const wx = p.x * paperHalfW;
    const wy = p.y * paperHalfW;
    const t0 = firstIgnite + i * stepTime;
    const popAt = Math.max(0.42, t0 - 0.3);
    spots.push({ x: wx, y: wy, heading: Math.atan2(p.ty, p.tx), t0, popAt });
    beacons.push({ x: wx, y: wy, t0, lampZ: LAMP_H * truckWorld });
  }

  // ---- 1. The paper map, lying on the floor and unfolding panel by panel ----
  const openAt = (u: number): number => {
    const t = u * DURATION;
    const up = ease.inOut(clamp01(t / foldTime));
    const down = ease.inOut(clamp01((t - endFoldStart) / endFoldDur));
    return up * (1 - down);
  };
  const mapScale = (u: number): number => {
    const t = u * DURATION;
    const grow = 0.78 + 0.22 * ease.outCubic(clamp01(t / 0.22));
    return hw * grow * endGone(t, mapOutStart, mapOutDur);
  };
  fx.shape(unfoldingRoadMap, {
    name: 'map', space: 'ground', size: mapScale,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { panels: 4, open: openAt, route: routeReach, grain },
  });

  // ---- 2. The glowing route loop drawn around the map ----
  fx.ribbon({
    name: 'route', space: 'ground', segments: 56,
    path: (s) => {
      const p = loopPoint(0.001 + s * 0.998, routeReach);
      return [p.x * paperHalfW, p.y * paperHalfW, 0.03 + 0.012 * Math.sin(TAU * s)];
    },
    head: (u) => ease.inOut(clamp01((u * DURATION - routeStart) / routeDur)),
    tail: (u) => 0.98 * ease.inOut(clamp01((u * DURATION - routeTailStart) / routeTailDur)),
    width: (u) => 0.065 * k * endGone(u * DURATION, routeOutStart, routeOutDur),
    alpha: (u) => endGone(u * DURATION, routeOutStart, routeOutDur),
    color: ['accent', 'primary', 'core'], glow: 0.8,
  });

  // ---- 3. Little trucks standing along the loop, each one a real solid with a lamp dome on its cab ----
  for (const s of spots) {
    const sizeAt = (u: number): number => {
      const t = u * DURATION;
      return truckWorld * ease.outBack(clamp01((t - s.popAt) / 0.24)) * endGone(t, endFoldStart + 0.06, 0.24);
    };
    fx.mesh({
      name: 'trucks', geometry: TRUCK_SOLID, pos: [s.x, s.y, 0], rot: s.heading, variation: 0, spin: 0, tilt: 0,
      size: sizeAt, color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.6, emissive: calm ? 0.08 : 0.14, fallback: 'none',
    });
  }

  // ---- 4. Beacon lights and rising motes, driven by one ground-space simulation ----
  const rate = 5.5 * motesAmt * Math.sqrt(fx.intensity) * (calm ? 0.35 : 1);
  const burstN = Math.max(2, Math.round(4 * motesAmt));
  fx.sim<State>({
    name: 'beacons', space: 'ground',
    init: () => ({
      motes: [], acc: beacons.map(() => 0), fired: beacons.map(() => false), beacons, rate, burstN,
      calm, flat: !soft, endStart: beaconEndStart, endDur: beaconEndDur,
    }),
    step(state, dt, t, rng, io) {
      const wx = io.wind;
      const fall = -2.5 * io.gravity;
      const landZ = io.floor ? io.floor.y : 0.05;
      const spawnEnd = driveEnd - 0.52;
      const spawn = (b: Beacon, count: number): void => {
        let left = count;
        while (left > 0 && state.motes.length < 140) {
          left -= 1;
          const a = rng.next() * TAU;
          const rad = rng.range(0.01, 0.05) * k * glowSize;
          state.motes.push({
            x: b.x + Math.cos(a) * rad, y: b.y + Math.sin(a) * rad, z: b.lampZ + rng.range(-0.02, 0.04),
            vx: Math.cos(a) * rng.range(0.05, 0.2), vy: Math.sin(a) * rng.range(0.05, 0.2),
            vz: rng.range(0.4, 0.8),
            age: 0, life: rng.range(1.15, 1.45), size: rng.range(0.03, 0.06) * k * Math.sqrt(glowSize),
            tone: rng.int(TONES.length),
          });
        }
      };
      for (let i = 0; i < state.beacons.length; i += 1) {
        const b = state.beacons[i]!;
        if (t >= b.t0 && !state.fired[i]) {
          state.fired[i] = true;
          spawn(b, state.burstN);
        }
        if (t >= b.t0 && t < spawnEnd) {
          const burst = 1 + 2.5 * Math.exp(-(t - b.t0) * 5);
          state.acc[i]! += state.rate * burst * dt * 0.34;
          let n = 0;
          while (state.acc[i]! >= 1) {
            state.acc[i]! -= 1;
            n += 1;
          }
          if (n > 0) spawn(b, n);
        }
      }
      const drag = Math.exp(-1.4 * dt);
      for (const m of state.motes) {
        m.age += dt;
        m.vx = (m.vx + wx * 0.2 * dt) * drag;
        m.vy = m.vy * drag;
        m.vz = m.vz * drag + fall * dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.z += m.vz * dt;
        // A spark that has risen and fallen back onto the map or floor settles there and goes out.
        if (m.z <= landZ && m.vz < 0) {
          m.z = landZ;
          m.age = m.life;
        }
      }
      state.motes = state.motes.filter((m) => m.age < m.life);
    },
    draw(state, pen: Pen, t) {
      const gone = endGone(t, state.endStart, state.endDur);
      for (const m of state.motes) {
        const mu = m.age / m.life;
        if (state.flat) {
          const taper = mu < 0.8 ? 1 - mu * 0.7 : ((1 - mu) / 0.2) * 0.44;
          const size = m.size * 1.6 * Math.max(0, taper) * gone;
          if (size > 0.004) {
            pen.mark({
              x: m.x, y: m.y, z: m.z, sprite: 'mote', color: TONES[m.tone] ?? 'core',
              size, alpha: 1, glow: 0.45, aspect: 1,
            });
          }
        } else {
          pen.mark({
            x: m.x, y: m.y, z: m.z, sprite: mu < 0.3 ? 'spark' : 'mote', color: TONES[m.tone] ?? 'core',
            size: m.size * (1 - 0.55 * mu), alpha: (1 - mu * mu) * 0.9 * gone, glow: 0.85, aspect: 1.4,
          });
        }
      }
      for (const b of state.beacons) {
        if (t >= b.t0) {
          const lt = t - b.t0;
          const beat = (lt * pulseRate) % 1;
          const env = state.calm ? 0.6 + 0.2 * Math.cos(TAU * lt * pulseRate * 0.5) : Math.exp(-beat * 4.2);
          const flare = state.calm ? 0.15 : Math.exp(-lt * 6);
          const gs = glowSize * k;
          if (state.flat) {
            // Flat themes draw no see-through light: solid alpha-1 marks that shrink instead of fading.
            const poolSize = (0.13 + 0.045 * env + 0.07 * flare) * gs * gone;
            if (poolSize > 0.004) {
              pen.mark({ x: b.x, y: b.y, z: 0.035, sprite: 'mote', color: 'accent', size: poolSize, alpha: 1, glow: 0.4 });
            }
            if (!state.calm) {
              const expand = 0.075 + 0.2 * ease.outCubic(beat);
              const shrink = beat < 0.85 ? 1 : Math.max(0, 1 - (beat - 0.85) / 0.15);
              const rr = expand * shrink * gs * gone;
              if (rr > 0.008) {
                pen.mark({ x: b.x, y: b.y, z: 0.04, sprite: 'ring', color: 'primary', size: rr, alpha: 1, glow: 0.15 });
              }
            } else {
              pen.mark({ x: b.x, y: b.y, z: 0.04, sprite: 'ring', color: 'primary', size: 0.17 * gs * gone, alpha: 1, glow: 0.15 });
            }
            const orbSize = (0.085 + 0.035 * env + 0.05 * flare) * gs * gone;
            pen.mark({ x: b.x, y: b.y, z: b.lampZ, sprite: 'mote', color: 'core', size: orbSize, alpha: 1, glow: 0.6 });
          } else {
            // Soft pool of beacon light printed over the map around the truck.
            pen.mark({
              x: b.x, y: b.y, z: 0.035, sprite: 'glow', color: 'accent',
              size: (0.2 + 0.09 * env + 0.12 * flare) * gs,
              alpha: (0.42 + 0.3 * env + 0.2 * flare) * gone, glow: 0.9,
            });
            // Pulse ring spreading across the map on each beat.
            if (!state.calm) {
              const rr = 0.1 + 0.4 * ease.outCubic(beat);
              pen.mark({
                x: b.x, y: b.y, z: 0.04, sprite: 'ring', color: 'primary',
                size: rr * gs, alpha: Math.pow(1 - beat, 1.6) * 0.85 * gone, glow: 0.7,
              });
            } else {
              pen.mark({
                x: b.x, y: b.y, z: 0.04, sprite: 'ring', color: 'primary',
                size: (0.26 + 0.02 * env) * gs, alpha: 0.5 * gone, glow: 0.6,
              });
            }
            // Lamp halo and hot orb at the beacon's height.
            pen.mark({
              x: b.x, y: b.y, z: b.lampZ, sprite: 'glow', color: 'core',
              size: (0.13 + 0.07 * env + 0.1 * flare) * gs,
              alpha: (0.7 + 0.3 * env) * gone, glow: 1,
            });
            pen.mark({
              x: b.x, y: b.y, z: b.lampZ, sprite: 'mote', color: 'core',
              size: (0.065 + 0.03 * env + 0.055 * flare) * gs,
              alpha: gone, glow: 1,
            });
          }
        }
      }
    },
  });

  // ---- 5. A pooled glow on the floor that grows as each beacon comes on ----
  fx.light({
    name: 'beacons', color: 'accent', radius: routeHalfW * 1.6 + 0.9 * k,
    pos: [0, 0, 0.5 * k],
    intensity: (u) => {
      const t = u * DURATION;
      let lit = 0;
      for (const b of beacons) if (t >= b.t0) lit += 1;
      return 0.9 * (lit / beacons.length) * endGone(t, beaconEndStart, beaconEndDur);
    },
  });

  // ---- 6. Sounds and a small camera nudge: paper flutter, a tick per beacon, the fold closing ----
  fx.sound('whoosh', { at: 0.04, volume: 0.26, pitch: 1.25 });
  for (let i = 0; i < count; i += 1) {
    fx.sound('pop', { at: firstIgnite + i * stepTime, volume: 0.26, pitch: 0.86 + 0.07 * i });
  }
  fx.sound('sparkle', { at: lastIgnite, volume: 0.18, pitch: 1.3 });
  fx.sound('sweep', { at: endFoldStart, volume: 0.2, pitch: 0.92 });
  fx.feel({ at: lastIgnite, zoom: 0.01, shake: 0.04 });
}

export default defineEffect({
  id: 'ambient.unfolding-truck-map',
  title: 'Unfolding map with truck beacons',
  category: 'ambient',
  use: 'Play on the floor when a route reveals its delivery stops: a folded paper map unfolds and truck beacons light one by one around its loop.',
  find: {
    en: ['unfolding map with truck beacons', 'folded road map unfolding', 'trucks lighting beacons on a map', 'map showing truck locations', 'delivery route map reveal'],
    zh: ['展开的地图与卡车信标', '折叠地图展开显示卡车位置', '卡车信标地图', '路线地图亮起信标'],
  },
  events: ['checkpoint', 'ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 1.4,
  extentMax: 1.8,
  kind: 'lamprow',
  objects: ['map', 'trucks'],
  params: {
    count: { default: 5, min: 3, max: 6, about: 'Number of truck beacons around the route loop.' },
    mapSize: { default: 1, min: 0.75, max: 1.25, about: 'Size of the unfolded paper map.' },
    routeReach: { default: 0.64, min: 0.52, max: 0.72, about: 'Half-length of the oval route loop on the map.' },
    truck: { default: 0.44, min: 0.26, max: 0.46, about: 'Size of each truck standing on the map.' },
    stepTime: { default: 0.14, min: 0.07, max: 0.2, about: 'Seconds between one truck beacon lighting and the next.' },
    glowSize: { default: 1, min: 0.6, max: 1.4, about: 'Size of the beacon halo and floor glow.' },
    pulseRate: { default: 2.2, min: 1, max: 4, about: 'Beacon flashes per second once lit.' },
    foldTime: { default: 1.25, min: 0.7, max: 1.6, about: 'Seconds the map takes to unfold.' },
    motes: { default: 1, min: 0.25, max: 2, about: 'How many glowing motes rise from the beacons.' },
  },
  variants: {
    convoy: { about: 'A dense convoy lights six stops in quick succession on the standard map.', params: { count: 6, stepTime: 0.08, truck: 0.32 } },
    survey: { about: 'A large slow survey map with wide beacons and a long route loop.', params: { mapSize: 1.22, routeReach: 0.7, glowSize: 1.3, truck: 0.36, foldTime: 1.5 } },
    pocket: { about: 'A small pocket map with four tiny trucks and a tight loop.', params: { mapSize: 0.78, routeReach: 0.55, count: 4, truck: 0.3, glowSize: 0.75 } },
    nightRun: {
      about: 'A warm amber night run with a bright hot beacon core and quicker flashes.',
      colors: ['#ffb24a', '#6b3110', '#fff0c2', '#ff6a2a'],
      params: { pulseRate: 3.2, glowSize: 1.15 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
