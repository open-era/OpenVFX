import { clamp01, defineEffect, ease, fall, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';

type Controls = 'count' | 'tilt' | 'height' | 'bend' | 'reach' | 'trails' | 'flight' | 'linger' | 'width' | 'embers';

/** Whole effect length in seconds: every comet, willow and ember is done by this moment. */
const SPAN = 2.25;
/** Ribbons stop this long before the end so no last drawing holds a full-opacity trail. */
const RIBBON_END = 0.14;
/** Drag on the willow trails so they spread fast, then hang and drift. */
const DRAG = 2.2;
/** Length in seconds of the burst flash at each apex. */
const FLASH = 0.42;

function smooth(t: number): number {
  const v = clamp01(t);
  return v * v * (3 - 2 * v);
}

interface Comet {
  x0: number;
  H: number;
  lean: number;
  launchAt: number;
  burstAt: number;
  ax: number;
  ay: number;
  climbDur: number;
  climbAt: (s: number) => [number, number];
  flashR: number;
  shedDir: number;
}

function show(fx: Fx<Controls>, calm: boolean): void {
  const { count, tilt, height, bend, reach, trails, flight, linger, width, embers } = fx.p;
  const comets = Math.max(1, Math.round(count));
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const gauge = width * Math.sqrt(fx.intensity);
  const energy = calm ? 0.6 : 1;
  const air = calm ? 0.55 : 1;

  const plans: Comet[] = [];
  for (let i = 0; i < comets; i++) {
    const lane = i - (comets - 1) / 2;
    const x0 = lane * 0.72 * fx.rand.range(0.92, 1.08) + fx.rand.range(-0.04, 0.04);
    const H = height * fx.rand.range(0.92, 1.07);
    const lean = Math.tan(tilt) * H * fx.rand.range(0.86, 1.14) * (calm ? 0.7 : 1);
    const launchAt = 0.045 * i;
    // Angled climb: fast launch that slows to a hanging apex, leaning with the wind.
    const climbAt = (s: number): [number, number] => {
      const k = 2 * s - s * s;
      return [x0 + lean * k, H * k];
    };
    plans.push({
      x0, H, lean, launchAt,
      burstAt: launchAt + flight,
      ax: x0 + lean,
      ay: H,
      climbDur: flight + 0.16,
      climbAt,
      flashR: Math.max(0.32, reach * 0.38 + gauge * 0.7),
      shedDir: Math.atan2(-H, -lean),
    });
  }

  // Pass 1, all ribbons: they merge into one draw batch.
  for (const c of plans) {
    const span = 0.24;
    fx.ribbon({
      name: 'comets', at: c.launchAt, dur: c.climbDur, segments: 8,
      path: (s, u) => {
        const t = u * c.climbDur;
        const head = clamp01(t / flight);
        const tail = clamp01((t - span) / flight);
        if (head - tail < 1e-4) return c.climbAt(head);
        return c.climbAt(tail + s * (head - tail));
      },
      width: u => {
        const t = u * c.climbDur;
        return gauge * Math.max(0, Math.min(1, t / 0.045, (c.climbDur - t) / 0.13));
      },
      taper: s => 0.2 + 0.8 * s ** 0.7,
      color: ['secondary', 'secondary', 'accent', 'gold', 'gold', 'core'], glow: 0.68,
    });
  }
  const phase = fx.rand.range(0, TAU);
  const wind = bend * 4.2 * air + 0.12 * fx.look.wind;
  const gravity = 3.0 * reach;
  const v0 = reach * 1.9;
  const composed = Math.max(4, Math.round(trails * (calm ? 0.6 : 1) * Math.pow(fx.intensity, 0.3)));
  const wBase = gauge * (pixel ? 1.25 : 1);
  for (const c of plans) {
    const willowDur = Math.max(0.3, SPAN - RIBBON_END - c.burstAt);
    const grow = Math.min(linger, willowDur * 0.78);
    const fade = Math.max(0.14, willowDur - grow);
    for (let j = 0; j < composed; j++) {
      const theta = phase + ((j + 0.5) / composed) * TAU + fx.rand.range(-0.28, 0.28) * TAU / composed;
      const spd = v0 * fx.rand.range(0.82, 1.14);
      const ct = Math.cos(theta);
      const st = Math.sin(theta);
      fx.ribbon({
        name: 'willows', at: c.burstAt, dur: willowDur, segments: 7,
        path: (s, u) => {
          const t = u * willowDur;
          const tau = s * Math.min(grow, t);
          const d = (1 - Math.exp(-DRAG * tau)) / DRAG;
          const g = (tau - d) / DRAG;
          return [c.ax + spd * ct * d + wind * g, c.ay + spd * st * d - gravity * g];
        },
        width: u => {
          const t = u * willowDur;
          return wBase * Math.max(0, Math.min(1, t / 0.055, (willowDur - t) / fade));
        },
        taper: s => 0.34 + 0.66 * s ** 0.6,
        color: ['secondary', 'secondary', 'secondary', 'accent', 'accent', 'gold', 'gold', 'gold', 'gold', 'core'], glow: 0.64,
      });
    }
  }

  // Pass 2, all shapes: comet head flares, burst flashes and their halos or rings.
  for (const c of plans) {
    const headSize = Math.max(0.2, gauge * 1.7);
    fx.shape(burst, {
      name: 'comets', at: c.launchAt, dur: flight, pos: u => c.climbAt(u),
      size: u => headSize * (0.62 + 0.38 * Math.sin(Math.PI * clamp01(u * 1.4))) * (1 - smooth((u - 0.86) / 0.14)),
      color: 'gold', color2: 'core', glow: 0.95,
      p: { spikes: 6, inner: 0.36, sharp: 2, jitter: 0.24, radius: 0.82 },
    });
  }
  for (const c of plans) {
    fx.shape(burst, {
      name: 'bursts', at: c.burstAt, dur: FLASH, pos: [c.ax, c.ay],
      size: u => c.flashR * (0.32 + 0.9 * Math.sin(Math.PI * clamp01(u))) * (pixel ? 1.25 : 1),
      color: 'gold', color2: 'core', glow: 0.95,
      p: { spikes: 7, inner: 0.34, sharp: 2, jitter: 0.26, radius: 0.84 },
    });
  }
  if (soft) {
    for (const c of plans) {
      fx.shape(glow, {
        name: 'bursts', at: c.burstAt, dur: FLASH + 0.12, pos: [c.ax, c.ay],
        color: 'gold', color2: 'core',
        size: u => c.flashR * (1.05 + 1.55 * ease.outCubic(clamp01(u))),
        alpha: u => 0.5 * (1 - u) ** 2, glow: 0.8,
        p: { radius: 1, power: 2 },
      });
    }
  } else {
    for (const c of plans) {
      fx.shape(ring, {
        name: 'bursts', at: c.burstAt, dur: FLASH + 0.08, pos: [c.ax, c.ay],
        color: 'gold', color2: 'core',
        size: u => c.flashR * (0.4 + 1.25 * ease.outCubic(clamp01(u))),
        p: { radius: 0.74, width: u => (pixel ? 0.16 : 0.13) * Math.max(0, 1 - clamp01(u)) ** 0.8, bloom: 0 },
      });
    }
  }

  // Pass 3, all embers: the sprite layers merge into one draw batch.
  for (const c of plans) {
    const ec = Math.max(1, Math.round(embers * energy * fx.intensity));
    // Embers shed during the angled climb: they fall under real gravity and the game's wind.
    const climbShed = Math.max(1, Math.round(ec * 0.45));
    fx.sprites({
      name: 'embers', at: c.launchAt + flight * 0.12, dur: flight * 0.8,
      sprite: 'spark', count: climbShed, emit: flight * 0.72,
      from: { shape: 'line', from: [c.x0, c.H * 0.12], to: [c.ax, c.H * 0.86] },
      dir: c.shedDir, spread: 1.2, speed: [0.55, 1.7], drag: 1.8, gravity: 3.2,
      life: [0.3, 0.52], size: [0.045, 0.078], aspect: [1.4, 2.3], rot: 'velocity',
      sizeOver: fall(0.28), color: ['core', 'gold', 'secondary', 'secondary'], glow: 0.88,
    });
    // Embers flung at the burst, carried rightward by the crosswind.
    fx.sprites({
      name: 'embers', at: c.burstAt, sprite: 'spark', count: ec,
      from: { shape: 'disc', r: reach * 0.05, at: [c.ax, c.ay] },
      dir: -0.12, spread: 1.25, speed: [0.85, 2.5], drag: 1.7, gravity: 2.5,
      life: [0.4, 0.72], size: pixel ? [0.054, 0.084] : [0.06, 0.098], aspect: [1.3, 2.2], rot: 'velocity',
      sizeOver: fall(0.26), color: ['core', 'gold', 'secondary', 'secondary'], glow: 0.88,
    });
    // Slow golden motes hanging in the wind after the burst.
    const drift = Math.max(1, Math.round(ec * 0.55));
    fx.sprites({
      name: 'embers', at: c.burstAt + 0.18, sprite: 'mote', count: drift, emit: 0.3,
      from: { shape: 'disc', r: reach * 0.42, at: [c.ax + reach * 0.35, c.ay - reach * 0.3] },
      dir: -0.1, spread: 1.5, speed: [0.35, 1.25], drag: 1.2, gravity: 1.7,
      life: [0.55, 0.88], size: [0.055, 0.095], sizeOver: fall(0.3),
      color: ['gold', 'accent', 'secondary', 'secondary'], glow: 0.8,
    });
  }

  for (let i = 0; i < plans.length; i++) {
    const c = plans[i]!;
    fx.sound('boom', { at: c.burstAt, volume: 0.3, pitch: 1.02 + 0.04 * i });
    fx.sound('sparkle', { at: c.burstAt + 0.24, volume: 0.24, pitch: 1.16 + 0.03 * i });
  }
  fx.sound('whoosh', { volume: 0.4, pitch: 1.12 });
  if (!calm) fx.feel({ shake: 0.08, zoom: 0.02 });
}

export default defineEffect({
  id: 'celebration.sidewind-firework-trails',
  title: 'Sidewind firework trails',
  category: 'celebration',
  use: 'Place the origin at the launch point in a celebration sky to fire angled golden comets whose falling willow trails bend sideways in a crosswind.',
  find: {
    en: [
      'golden firework trails blowing sideways',
      'wind-blown golden fireworks',
      'angled firework launch with sideways willow trails',
      'crosswind firework streamers',
      'golden sparks drifting sideways',
    ],
    zh: ['金色烟花拖尾被风吹向一侧', '侧风中的烟花柳枝', '斜射烟花随风横飘', '金色礼花横向飘散'],
  },
  events: ['victory', 'level.complete'],
  timing: 'once',
  duration: SPAN,
  center: [1.6, 1.9],
  extent: 3.7,
  extentMax: 6.9,
  kind: 'trail',
  objects: [],
  elemental: true,
  params: {
    count: { default: 3, min: 1, max: 4, about: 'Number of angled comets fired in the volley.' },
    tilt: { default: 0.42, min: 0.1, max: 0.65, about: 'Sideways lean of each launch from vertical, in radians.' },
    height: { default: 2.6, min: 1.7, max: 3.2, about: 'Height each comet climbs before bursting.' },
    bend: { default: 1.0, min: 0.3, max: 1.5, about: 'Strength of the crosswind that sweeps the falling willow trails sideways.' },
    reach: { default: 1.7, min: 1.2, max: 2.4, about: 'Spread radius of each willow burst.' },
    trails: { default: 11, min: 5, max: 18, about: 'Number of golden willow trails in each burst.' },
    flight: { default: 0.5, min: 0.32, max: 0.62, about: 'Seconds each comet takes to climb to its apex.' },
    linger: { default: 1.15, min: 0.8, max: 1.35, about: 'Seconds the willow trails fall and hang before fading.' },
    width: { default: 0.15, min: 0.09, max: 0.2, about: 'Thickness of the comet and willow trails.' },
    embers: { default: 12, min: 4, max: 24, about: 'Loose sparks and drifting motes shed by each comet.' },
  },
  variants: {
    goldenWillow: {
      about: 'Classic golden weeping willows in a strong crosswind, with long dense streamers sweeping far to the right.',
      colors: ['#ffd24a', '#ff8a1e', '#fff3b8'],
      params: { bend: 1.35, trails: 16, linger: 1.3, reach: 2.0, tilt: 0.46, width: 0.16 },
    },
    blueVolley: {
      about: 'A cool electric blue volley of four tight comets whose shorter trails bend gently across the sky.',
      colors: ['#39c6ff', '#5b4dff', '#b9f4ff'],
      params: { count: 4, trails: 9, tilt: 0.3, bend: 0.95, reach: 1.85 },
    },
    miniPair: {
      about: 'Two small quick comets popping low and close for a short, light celebration.',
      params: { count: 2, height: 1.8, reach: 1.25, trails: 6, flight: 0.36, linger: 0.85, embers: 6 },
    },
    gale: {
      about: 'A fierce gust whips the willow trails nearly horizontal as they stream across the sky.',
      params: { bend: 1.5, tilt: 0.6, reach: 2.15, trails: 14, width: 0.18, linger: 1.25 },
    },
    grandFinale: {
      about: 'A dense four-comet finale with heavy trails and a thick cloud of drifting golden embers.',
      params: { count: 4, height: 3.1, reach: 2.3, trails: 18, width: 0.19, embers: 22, linger: 1.28, bend: 1.2 },
    },
  },
  build(fx) {
    show(fx, false);
  },
  reduced(fx) {
    show(fx, true);
  },
});
