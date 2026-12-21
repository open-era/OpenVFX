import { clamp01, defineEffect, ease, keys, ramp, type Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { dottedTrail } from '../../shapes/dotted-cable-trails.ts';

type Param =
  | 'height'
  | 'climb'
  | 'trails'
  | 'spiral'
  | 'turns'
  | 'spacing'
  | 'dotSize'
  | 'trailLen'
  | 'gauge'
  | 'motes'
  | 'collar';

const DURATION = 2;
const TAU = Math.PI * 2;

function makeBuild(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { height, climb, trails, spiral, turns, spacing, dotSize, trailLen, gauge, motes, collar } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const H = height;
    const cable = gauge * k;
    const dotR = dotSize * k;
    const wind = spiral * Math.sqrt(k);
    const socketR = collar * k;
    const count = Math.max(1, Math.min(10, Math.round(trails * fx.intensity)));
    const stagger = count > 1 ? 0.22 / (count - 1) : 0;
    const trailT = trailLen / H;
    const gap = spacing / H;
    const soft = Math.min(0.05, gap * 0.8);
    const margin = 0.5;
    const halfH = H / 2 + margin;
    const halfW = wind + dotR * 3 + 0.25;

    // Socket on the ground: a soft accent pool, a floor pulse ring and the 3D torus collar around the cable foot.
    const socketEnv = keys([0, 0.3], [0.1, 1], [0.84, 1], [0.97, 0], [1, 0]);
    fx.shape(disc, {
      name: 'socket', space: 'ground', at: 0, dur: 1.65, pos: [0, 0],
      size: u => socketR * 0.98 * socketEnv(u),
      color: 'secondary', color2: 'primary', glow: 0.4,
      p: { radius: 0.82, hole: -0.1, bloom: 0.2 },
    });
    fx.shape(ring, {
      name: 'socket', space: 'ground', at: 0, dur: 0.8, pos: [0, 0],
      size: u => socketR * 1.5 * (0.85 + 0.25 * ease.outCubic(clamp01(u))),
      color: 'accent', color2: 'primary', glow: 0.55,
      p: { radius: ramp(0.18, 0.74, ease.outCubic), width: keys([0, 0.16], [0.5, 0.09], [1, 0]), bloom: 0.35 },
    });
    fx.mesh({
      name: 'socket', geometry: 'ring3', size: u => socketR * socketEnv(u), pos: [0, 0, 0.05],
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.8, emissive: 0.35,
      fallback: {
        shape: ring,
        spec: {
          size: u => socketR * 1.05 * socketEnv(u), color: 'primary', color2: 'accent', glow: 0.35,
          p: { radius: 0.86, width: 0.24, bloom: 0.3 },
        },
      },
    });

    // The cable jacket and its highlight run up the axis, retracting cleanly at the end.
    const cableAlpha = keys([0, 0], [0.06, 1], [0.85, 1], [0.96, 0], [1, 0]);
    fx.ribbon({
      name: 'cable', path: s => [0, s * H], width: () => cable, taper: () => 1,
      alpha: cableAlpha, color: 'secondary', glow: 0.05, segments: 16,
    });
    fx.ribbon({
      name: 'cable', path: s => [-cable * 0.22, s * H], width: () => cable * 0.34, taper: () => 1,
      alpha: cableAlpha, color: 'accent', glow: 0.35, segments: 16,
    });

    // Dotted light trails spiralling up around the cable. The calm version reveals and holds the dots instead.
    const reveal = ease.outCubic;
    const shrink = keys([0, 1], [0.76, 1], [0.97, 0], [1, 0]);
    const head = calm
      ? (u: number) => reveal(clamp01(u / 0.42)) * (1.25 + trailT)
      : (u: number) => ease.inOut(clamp01(u)) * (1 + trailT);
    const tail = calm ? () => -0.06 : (u: number) => head(u) - trailT;
    const baseSpin = fx.rand.range(0, TAU);
    for (let i = 0; i < count; i++) {
      const spin = baseSpin + (i * TAU) / count;
      const windTurns = Math.max(0.2, turns + fx.rand.range(-0.12, 0.12));
      fx.shape(dottedTrail, {
        name: 'trails', at: calm ? 0 : i * stagger, dur: climb,
        pos: [0, H / 2], size: [halfW, halfH],
        color: 'primary', color2: 'core', color3: 'accent', glow: 0.85,
        p: {
          ky: halfH / H, gap, sx: wind / halfH, turns: windTurns, spin, radius: dotR / halfH,
          head, tail, soft, grow: calm ? shrink : 1,
        },
      });
    }

    // Light motes shed around the cable in 3D, drifting upward on real buoyancy.
    fx.field({
      name: 'sparks', sprite: 'mote', count: Math.max(1, Math.round(motes * fx.intensity)),
      emit: 0.95, life: [0.5, 0.95],
      from3d: { shape: 'box', w: 0.42, h: H * 0.94, d: 0.42, at: [0, H * 0.47, 0] },
      dir: Math.PI / 2, spread: 1.15, speed: [0.12, 0.55], gravity: -0.42, drag: 0.9,
      tilt: 0.16, gravityZ: -0.25, dragZ: 0.9, flow: { strength: 0.22, scale: 0.6, scroll: 0.9, z: 0.18 },
      size: [0.045 * k, 0.09 * k], sizeOver: keys([0, 0.35], [0.25, 1], [1, 0.15]),
      alphaOver: keys([0, 0], [0.12, 1], [0.6, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.85,
    });

    fx.sound('sweep', { volume: 0.35 });
    fx.sound('sparkle', { at: climb, volume: 0.3 });
  };
}

export default defineEffect({
  id: 'light.dotted-cable-climb',
  title: 'Dotted lights climbing a cable',
  category: 'light',
  kind: 'pathpulse',
  objects: ['socket', 'cable'],
  use: 'Place at the foot of a cable to send dotted light trails spiralling up it as a signal or charge climbs the line.',
  find: {
    en: ['dotted light trails climbing cable', 'dotted lights climbing a cable', 'dotted pulses up a wire', 'light dots running up a cable', 'signal dots spiralling up a line'],
    zh: ['光点沿电缆向上爬', '点状光轨爬升电缆', '电缆上的虚线光流', '光点螺旋爬缆线'],
  },
  events: ['charge.release', 'level.start'],
  timing: 'once', duration: DURATION, extent: 2.85, extentMax: 3.7, center: [0, 2.05],
  params: {
    height: { default: 4.2, min: 3.2, max: 5.2, about: 'Height of the cable the trails climb.' },
    climb: { default: 1.15, min: 0.75, max: 1.5, about: 'Seconds a dotted trail takes to climb the cable.' },
    trails: { default: 3, min: 1, max: 4, about: 'Number of dotted trails climbing the cable.' },
    spiral: { default: 0.36, min: 0.12, max: 0.52, about: 'Radius the dotted trails wind around the cable.' },
    turns: { default: 1.45, min: 0.5, max: 2.5, about: 'Turns a trail makes around the cable from foot to top.' },
    spacing: { default: 0.28, min: 0.18, max: 0.42, about: 'Gap between the light dots along a trail.' },
    dotSize: { default: 0.135, min: 0.09, max: 0.18, about: 'Radius of each light dot.' },
    trailLen: { default: 2.1, min: 1.1, max: 2.8, about: 'Length of a dotted trail along the cable.' },
    gauge: { default: 0.11, min: 0.075, max: 0.15, about: 'Thickness of the cable.' },
    motes: { default: 20, min: 6, max: 44, about: 'Number of light motes shed around the climbs.' },
    collar: { default: 0.42, min: 0.3, max: 0.58, about: 'Radius of the socket collar at the cable foot.' },
  },
  variants: {
    fiber: {
      about: 'A single hair-thin cyan trail races up a slim cable for quiet data lines.',
      colors: '#17eaff',
      params: { trails: 1, gauge: 0.075, dotSize: 0.1, spacing: 0.2, trailLen: 1.4, spiral: 0.18, turns: 0.7, climb: 0.8, motes: 8, collar: 0.36 },
    },
    surge: {
      about: 'Four thick amber trails wind fast up a heavy cable as a big charge discharges.',
      colors: ['#ff9a2d', '#7a3b19', '#ffe066', '#fff7d6'],
      params: { trails: 4, gauge: 0.145, dotSize: 0.17, spacing: 0.24, trailLen: 2.5, spiral: 0.5, turns: 2, climb: 0.95, height: 4.8, motes: 36, collar: 0.5 },
    },
    slowSpiral: {
      about: 'Two wide violet trails wind slowly up a tall cable for eerie deep-sea power.',
      colors: ['#9a7cff', '#2a1d6b', '#69f0ff', '#f2f7ff'],
      params: { trails: 2, gauge: 0.085, dotSize: 0.11, spacing: 0.4, trailLen: 2.6, spiral: 0.5, turns: 2.4, climb: 1.45, height: 4.9, motes: 12, collar: 0.32 },
    },
    descend: {
      about: 'A dense rose-gold glow spirals back down the cable to its socket, like a signal draining down an audio lead.',
      reverse: true,
      colors: ['#ff4fa3', '#4a1230', '#ffd27a', '#fff5fa'],
      params: { trails: 1, gauge: 0.1, dotSize: 0.14, spacing: 0.18, trailLen: 2.8, spiral: 0.42, turns: 2.4, climb: 1.45, height: 4.4, motes: 14, collar: 0.4 },
    },
  },
  build: makeBuild(false),
  reduced: makeBuild(true),
});
