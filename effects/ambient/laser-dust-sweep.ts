import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Pen, RngLike, Role, SimIo } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { beamScatter } from '../../shapes/laser-dust-sweep.ts';

type Params = 'sweepAngle' | 'reach' | 'beamWidth' | 'cloud' | 'count' | 'grain' | 'sparkle' | 'drift' | 'haze';

const PERIOD = 3;
const RELEASE = 0.6;
/** How far the sweeping ray swings through depth at its tip, as a fraction of reach. */
const SWEEP_DEPTH = 0.5;

interface Grain {
  a0: number;
  r0: number;
  rise: number;
  wob: number;
  wobRate: number;
  size: number;
  twinkle: number;
  twinklePhase: number;
  flutter: number;
  warm: boolean;
  stray: boolean;
  flare: boolean;
  rot: number;
}

interface SweepState {
  rise: number;
  vy: number;
  x: number;
  vx: number;
}

/** Both the normal and the calm reduced-motion build share this builder. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { sweepAngle, reach, beamWidth, cloud, count, grain, sparkle, drift, haze } = fx.p as Record<Params, number>;
  const soft = fx.look.edge > 0.2;
  const weight = Math.sqrt(fx.intensity);
  const half = sweepAngle * 0.5 * (calm ? 0.42 : 1);
  const angleMax = half + cloud * (calm ? 0.7 : 1);
  const rMin = 0.44;
  const phase = fx.rand.angle();
  const riseSpan = 0.42 + 0.14 * Math.min(1, reach / 3);
  const driftSpeed = (calm ? 0.32 : 1) * drift / PERIOD;

  // ---- 1. Dust grains: a seeded cloud floating through the fan the laser sweeps.
  const total = Math.round(count * fx.intensity);
  const grains: Grain[] = Array.from({ length: total }, (_, i) => {
    const stray = i % 5 === 4;
    return {
      a0: stray ? fx.rand.range(-angleMax, angleMax) : fx.rand.range(-half, half),
      r0: rMin + (reach - rMin) * Math.pow(fx.rand.next(), 0.72),
      rise: fx.rand.next(),
      wob: fx.rand.angle(),
      wobRate: fx.rand.int(2) === 0 ? 1 : 2,
      size: grain * fx.rand.range(0.55, 1.35),
      twinkle: 8 + fx.rand.int(8),
      twinklePhase: fx.rand.angle(),
      flutter: fx.rand.range(0.55, 1.5),
      warm: fx.rand.next() < (soft ? 0.5 : 0.66),
      stray,
      flare: i % 2 === 0 || fx.rand.next() < 0.35,
      rot: fx.rand.angle(),
    };
  });
  const grainScale = (soft ? 1.35 : 0.42) * (0.85 + 0.15 * weight);
  const lightLag = 0.055 * PERIOD;
  const decay = [1, 0.84, 0.68, 0.52, 0.36];

  const riseStep = (state: SweepState, dt: number, t: number, _rng: RngLike, io: SimIo) => {
    const target = driftSpeed * io.gravity;
    if (t <= dt) state.vy = target;
    state.vy += (target - state.vy) * 4 * dt;
    state.rise = (state.rise + state.vy * dt + 1) % 1;
    state.vx += (io.wind - 14 * state.x - 5.5 * state.vx) * dt;
    state.x += state.vx * dt;
  };
  const initState = (): SweepState => ({ rise: 0, vy: 0, x: 0, vx: 0 });

  const place = (g: Grain, state: SweepState, t: number): { x: number; y: number; env: number } => {
    const cycle = (g.rise + state.rise) % 1;
    const env = Math.min(1, cycle * 7, (1 - cycle) * 7);
    const r = g.r0 * (1 + 0.055 * Math.sin((TAU * t * g.wobRate) / PERIOD + g.wob));
    const a = g.a0 + 0.04 * Math.sin((TAU * t) / PERIOD + g.wob * 1.7);
    const x = r * Math.cos(a) + state.x * (0.55 + 0.25 * (r / reach));
    const y = r * Math.sin(a) + (cycle - 0.5) * riseSpan + 0.055 * Math.sin((TAU * 2 * t) / PERIOD + g.wob);
    return { x, y, env };
  };

  const angleAt = (t: number) => half * Math.cos((TAU * t) / PERIOD);
  const litAt = (x: number, y: number, th: number): number => {
    const along = x * Math.cos(th) + y * Math.sin(th);
    if (along < 0.22 || along > reach + 0.3) return 0;
    const perp = Math.abs(-x * Math.sin(th) + y * Math.cos(th));
    const widen = 0.72 + 0.5 * clamp01(along / reach);
    const radius = (beamWidth * 3.0 + 0.1) * widen;
    const l = clamp01(1 - perp / radius);
    return l * l;
  };
  const glowAt = (x: number, y: number, t: number): number => {
    let best = 0;
    for (let k = 0; k < decay.length; k += 1) {
      const l = litAt(x, y, angleAt(t - k * lightLag)) * (decay[k] ?? 0);
      if (l > best) best = l;
    }
    return best;
  };
  const twinkleAt = (g: Grain, t: number): number => {
    const pulse = 0.5 + 0.5 * Math.sin((TAU * g.twinkle * t) / PERIOD + g.twinklePhase);
    return pulse * pulse * pulse;
  };

  fx.sim<SweepState>({
    name: 'dust',
    init: initState,
    step: riseStep,
    draw(state: SweepState, pen: Pen, t: number, io: SimIo) {
      const n = Math.round(grains.length * io.density);
      for (let i = 0; i < n; i += 1) {
        const g = grains[i]!;
        if (soft || i % 2 === 0) {
          const pos = place(g, state, t);
          if (pos.env > 0.02 && (!io.floor || pos.y >= io.floor.y)) {
            const lit = glowAt(pos.x, pos.y, t);
            const tw = twinkleAt(g, t);
            const base = g.size * grainScale * pos.env;
            const size = base * (0.82 + 0.95 * lit + 0.35 * lit * tw);
            if (size >= 0.004) {
              const role: Role = lit > 0.62 ? 'core' : lit > 0.32 ? 'accent' : lit > 0.1 ? 'primary' : g.warm ? 'secondary' : 'primary';
              pen.mark({
                x: pos.x, y: pos.y, size,
                sprite: 'mote',
                color: role,
                rot: g.rot + (calm ? 0 : 0.35 * Math.sin((TAU * t) / PERIOD + g.wob)),
                aspect: 1 + 0.4 * (g.flutter - 0.55),
                alpha: soft ? 0.62 + 0.38 * lit : 1,
                glow: soft ? 0.4 + 0.5 * lit : 0,
                rand: g.wob,
              });
            }
          }
        }
      }
    },
  });

  // ---- 2. The sweeping laser ray: outer sheath, hot core and scattered haze in the dusty air.
  const line = beamWidth * weight;
  const breathe = (u: number) => 1 + (calm ? 0.02 : 0.06) * Math.sin(TAU * 3 * u + phase);
  const ray = (s: number, u: number) => {
    const a = half * Math.cos(TAU * u);
    return [
      s * reach * Math.cos(a),
      s * reach * Math.sin(a),
      s * reach * SWEEP_DEPTH * Math.sin(TAU * u),
    ] as const;
  };
  const tip = (s: number) => Math.min(1, (1 - s) * 12) * (0.62 + 0.48 * Math.min(1, s * 9));
  const pinch = keys([0, 1], [0.16, 0.78], [0.52, 0]);
  const beamClose = { size: pinch, alpha: pinch };

  fx.ribbon({
    name: 'beam', path: ray, taper: tip, segments: 16,
    width: (u) => line * 2.7 * breathe(u), color: ['secondary', 'primary', 'accent'],
    glow: soft ? 0.8 : 0, close: beamClose,
  });
  fx.ribbon({
    name: 'beam', path: ray, taper: tip, segments: 12,
    width: (u) => line * 0.82 * breathe(u), color: ['primary', 'core', 'core'],
    glow: soft ? 0.95 : 0, close: beamClose,
  });
  const hazeHalf = (beamWidth * 4.2 + 0.22) * weight;
  fx.shape(beamScatter, {
    name: 'beam',
    pos: (u) => {
      const a = half * Math.cos(TAU * u);
      return [
        0.5 * reach * Math.cos(a),
        0.5 * reach * Math.sin(a),
        0.5 * reach * SWEEP_DEPTH * Math.sin(TAU * u),
      ];
    },
    rot: (u) => half * Math.cos(TAU * u),
    facing: 'upright',
    size: [reach * 0.5, hazeHalf],
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { haze: haze, spread: 1 },
    glow: soft ? 0.4 : 0,
    close: beamClose,
  });

  // ---- 3. Emitter flare at the origin while the beam is on.
  const flareSize = line * 3.2 + 0.2 * weight;
  if (soft) {
    fx.shape(glow, {
      name: 'emitter', pos: [0, 0], size: [flareSize * 1.6, flareSize * 1.6],
      color: 'accent', color2: 'core', alpha: 0.85, glow: 0.95,
      p: { radius: 1, power: 2 }, close: { size: pinch, alpha: pinch },
    });
  } else {
    fx.shape(disc, {
      name: 'emitter', pos: [0, 0], size: [flareSize, flareSize],
      color: 'accent', color2: 'core', glow: 0, p: { radius: 0.82, hole: -0.12, bloom: 0 },
      close: { size: pinch, alpha: pinch },
    });
  }

  // ---- 4. Sparkles: four-point glints that flash on the grains the laser catches, trailing in its wake.
  fx.sim<SweepState>({
    name: 'glints',
    init: initState,
    step: riseStep,
    draw(state: SweepState, pen: Pen, t: number, io: SimIo) {
      const n = Math.round(grains.length * io.density);
      for (let i = 0; i < n; i += 1) {
        const g = grains[i]!;
        if (g.flare) {
          const pos = place(g, state, t);
          const lit = pos.env > 0.02 && (!io.floor || pos.y >= io.floor.y) ? glowAt(pos.x, pos.y, t) : 0;
          if (lit > 0.06) {
            const tw = twinkleAt(g, t);
            const flash = 0.55 + 0.45 * tw;
            const size = g.size * sparkle * (soft ? 3.8 : 2.2) * pos.env * lit * flash;
            if (size >= 0.012) {
              const role: Role = lit * flash > 0.5 ? 'core' : 'accent';
              pen.mark({
                x: pos.x, y: pos.y, size,
                sprite: 'flare',
                color: role,
                rot: g.rot * 0.6 + (calm ? 0 : 0.5 * Math.sin((TAU * t) / PERIOD + g.twinklePhase)),
                aspect: 1,
                alpha: soft ? 0.86 + 0.14 * tw : 1,
                glow: soft ? 0.96 : 0,
                rand: g.wob,
              });
            }
          }
        }
      }
    },
  });

  fx.sound('hum', { loop: true, volume: 0.22, pitch: 1.12 });
  fx.sound('sparkle', { at: 0.75, volume: 0.18 });
}

export default defineEffect({
  id: 'ambient.laser-dust-sweep',
  title: 'Dust sparkling in a sweeping laser',
  category: 'ambient',
  use: 'Place at the emitter of a sweeping laser fan or sensor so dust drifting through the air sparkles as the beam crosses it.',
  find: {
    en: ['dust sparkling in sweeping laser', 'dust motes in a sweeping laser fan', 'sparkling dust in laser beam', 'laser sweep through floating dust', 'dust glinting in a scanning beam'],
    zh: ['激光扫过尘埃闪烁', '激光束中的闪亮尘埃', '扫描激光下的浮尘', '尘埃在激光中闪烁', '扫过灰尘的激光'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: PERIOD, release: RELEASE, attack: 0.2,
  extent: 3.0, extentMax: 4.3, center: [1.5, 0],
  kind: 'motes', objects: [],
  source: 'robot-vacuums/dust-lift-infrared-beam',
  params: {
    sweepAngle: { default: 1.3, min: 0.7, max: 2.0, about: 'Arc angle in radians the laser sweeps up and down across the dust.' },
    reach: { default: 3.0, min: 2.2, max: 4.0, about: 'Length of the laser ray and depth of the dust cloud, in units.' },
    beamWidth: { default: 0.085, min: 0.045, max: 0.15, about: 'Thickness of the laser core and the band of air it lights.' },
    cloud: { default: 0.32, min: 0.12, max: 0.55, about: 'How far in radians loose dust spreads beyond the edges of the sweep.' },
    count: { default: 130, min: 70, max: 180, about: 'Number of dust grains floating in the fan of the laser.' },
    grain: { default: 0.05, min: 0.032, max: 0.075, about: 'Size of each dust grain, in units.' },
    sparkle: { default: 1.0, min: 0.55, max: 1.6, about: 'Size and brightness of the star glints that flash when the beam catches a grain.' },
    drift: { default: 1.0, min: 0.35, max: 1.8, about: 'How fast the dust floats upward through the laser fan.' },
    haze: { default: 0.62, min: 0.2, max: 1.0, about: 'Opacity of the scattered light glow around the laser in the dusty air.' },
  },
  variants: {
    scanner: {
      about: 'A thin cyan sensor beam sweeps a wide fan over fine, fast-rising floor dust with crisp little glints.',
      colors: ['#35e6ff', '#0b67c9', '#d8fbff'],
      params: { sweepAngle: 1.8, reach: 3.6, beamWidth: 0.06, grain: 0.04, sparkle: 0.75, drift: 1.5, haze: 0.4, count: 165 },
    },
    club: {
      about: 'A thick magenta-violet party laser sweeps slowly through haze and coarse drifting glitter.',
      colors: ['#ff3db8', '#6a1bff', '#ffe86b'],
      params: { sweepAngle: 1.55, beamWidth: 0.14, grain: 0.068, sparkle: 1.45, drift: 0.6, haze: 0.9, cloud: 0.45, count: 150 },
    },
    quiet: {
      about: 'A faint warm amber beam moves gently through a sparse cloud of slow specks with soft small glints.',
      colors: ['#ffc46b', '#a35a1e', '#fff0c8'],
      params: { sweepAngle: 0.8, beamWidth: 0.06, count: 85, grain: 0.044, sparkle: 0.62, drift: 0.5, haze: 0.32 },
    },
    dense: {
      about: 'A broad turquoise beam churns a thick swarm of large glittering grains with big bold sparkles.',
      colors: ['#4dffd2', '#0f8b7a', '#f2fff8'],
      params: { sweepAngle: 1.15, reach: 2.8, beamWidth: 0.11, cloud: 0.22, count: 175, grain: 0.072, sparkle: 1.35, drift: 1.3, haze: 0.7 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
