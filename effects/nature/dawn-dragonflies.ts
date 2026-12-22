import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { daybreakSun, pondDragonfly } from '../../shapes/dawn-dragonflies.ts';

type Controls = 'count' | 'span' | 'spread' | 'climb' | 'flapRate' | 'breadth' | 'sunSize' | 'reflection';

function envelope(u: number, entry: number, exit: number) {
  return ease.smooth(clamp01(u / entry)) * ease.smooth(clamp01((1 - u) / exit));
}

function morning(fx: Fx<Controls>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const length = fx.duration;
  const sun = (u: number) => 1.28 * k * p.sunSize * envelope(u, 0.17, 0.32);
  fx.shape(daybreakSun, {
    name: 'sun', dur: length * 0.94, pos: [0, 0, -0.45 * k], facing: 'upright', size: sun,
    color: 'accent', color2: 'gold', glow: 0.12,
    p: { elevation: u => -0.34 + (calm ? 0.25 : 0.48) * ease.out(u) },
  });

  // Broken reflections narrow to a few points below the horizon.
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? -1 : 1;
    const drift = fx.rand.angle();
    const x = i === 0 ? 0 : side * fx.rand.range(0.11, 0.45) * (1 - i / 13);
    const w = i === 0 ? 1.28 : fx.rand.range(0.34, 0.68) * (1 - i / 11);
    const shimmer = (u: number) => Math.sin(drift + u * (calm ? 3 : 12));
    // Pad the narrow discs so their antialiased edges fit inside the quad.
    const open = (u: number) => envelope(u, 0.12, 0.29) * k * 1.34;
    fx.shape(disc, {
      name: 'reflection', at: 0.025 * i, dur: length * 0.9 - 0.03 * i,
      space: 'ground',
      pos: u => [k * p.reflection * (x + (i === 0 ? 0 : 0.08 * shimmer(u))), -k * (0.04 + i * 0.115), 0.015],
      size: [u => open(u) * w * p.reflection * (1 + (i === 0 ? 0 : 0.23 * shimmer(u))),
        u => open(u) * (i === 0 ? 0.056 : 0.046)],
      color: i % 2 ? 'primary' : 'secondary', color2: i % 2 ? 'accent' : 'secondary',
      p: { hole: -0.1, radius: 0.70, bloom: 0.1 },
    });
  }

  // Stagger the outside pair behind the leader, then fill the lanes between them.
  const count = Math.max(2, Math.round(p.count * k));
  const lanes = [0, -0.86, 0.89, -0.44, 0.4, -1, 0.96, -0.16, 0.65];
  const zLanes = [0.75, -0.62, 0.9, 0.34, -0.82, 0.52, -0.68, 0.18, -0.95];
  for (let i = 0; i < count; i++) {
    const lane = count === 2 ? (i === 0 ? 0.53 : -0.58) : lanes[i % lanes.length]!;
    const zLane = count === 2 ? (i === 0 ? 0.78 : -0.78) : zLanes[i % zLanes.length]!;
    const phase = fx.rand.angle();
    const delay = 0.018 + 0.34 * i / count;
    const dur = length * (0.76 - 0.10 * i / count);
    const depth = i < 5 ? 1 : 0.81;
    const flight = p.climb * (i === 0 ? 1.05 : depth * fx.rand.range(0.88, 0.99));
    const scale = p.span * depth * (i === 0 ? 1.15 : fx.rand.range(0.72, 0.98));
    const speed = p.flapRate * dur * Math.PI * 2 * fx.rand.range(0.88, 1.07);
    const beat = (u: number) => u * (calm ? 5 : speed) + phase;
    const turn = (u: number) => phase + u * (calm ? 3 : 10);
    const step = (u: number) => u + (calm ? 0 : 0.036 * Math.sin(u * 16 + phase));
    fx.shape(pondDragonfly, {
      name: 'dragonflies', at: delay * length, dur,
      facing: [0.35 * lane, 0.28, 1],
      pos: u => {
        const rise = calm ? 0.27 + 0.43 * u : step(u);
        const sway = (calm ? 0.05 : 0.18) * Math.sin(turn(u));
        const zSway = (calm ? 0.05 : 0.24) * Math.cos(turn(u));
        return [
          k * (p.spread * lane * (0.69 + 0.32 * rise) + sway),
          k * (0.12 + flight * rise + 0.16 * Math.abs(lane)),
          k * (p.spread * 0.56 * zLane * (0.55 + 0.45 * rise) + zSway),
        ];
      },
      rot: u => -0.24 * lane - (calm ? 0.05 : 0.29) * Math.cos(turn(u)),
      size: u => k * scale * envelope(u, 0.13, 0.24) * (1 - 0.14 * u),
      color: 'primary', color2: 'core', color3: 'secondary', glow: 0.08,
      p: {
        front: u => 0.87 + (calm ? 0.04 : 0.13) * Math.cos(beat(u)),
        back: u => 0.86 + (calm ? 0.04 : 0.14) * Math.cos(beat(u) - 1.7),
        breadth: p.breadth,
      },
    });
  }
  fx.sound('rise', { volume: 0.14, pitch: 1.34 });
  fx.sound('sparkle', { at: 0.63, volume: 0.1, pitch: 1.16 });
}

export default defineEffect({
  id: 'nature.dawn-dragonflies',
  title: 'Ascending dragonflies at dawn',
  category: 'nature',
  use: 'Place at the waterline of a pond as the first dragonflies lift into the morning light.',
  find: {
    en: ['ascending dragonflies at dawn', 'dragonfly swarm', 'dragonflies taking flight', 'sunrise over a pond', 'insects rising from water'],
    zh: ['黎明时飞起的蜻蜓', '蜻蜓群', '清晨池塘', '日出水面', '蜻蜓升空'],
  },
  events: ['spawn'],
  timing: 'once', duration: 3.6, center: [0, 1.35], extent: 2.55, extentMax: 3.5,
  kind: 'flock', objects: ['sun'],
  params: {
    count: { default: 5, min: 2, max: 8, about: 'Number of dragonflies leaving the pond.' },
    span: { default: 0.63, min: 0.45, max: 0.78, about: 'Half the wingspan of a dragonfly in flight.' },
    spread: { default: 1.81, min: 1.28, max: 2.3, about: 'How far the outer flyers bank away from the leader.' },
    climb: { default: 3.48, min: 2.6, max: 4.15, about: 'Height gained from the waterline before disappearing.' },
    flapRate: { default: 3.4, min: 1.5, max: 5, about: 'Wing strokes per second, with a small variation between flyers.' },
    breadth: { default: 1, min: 0.75, max: 1.24, about: 'Width of the wing membranes relative to their length.' },
    sunSize: { default: 1.12, min: 0.68, max: 1.47, about: 'Size of the rising sun behind the swarm.' },
    reflection: { default: 1.42, min: 0.78, max: 1.94, about: 'Width of the ripples reflecting the sun.' },
  },
  variants: {
    firstPair: {
      about: 'Two large, slow flyers skim a small pool at first light.',
      params: { count: 2, span: 0.78, flapRate: 1.8, reflection: 0.85, climb: 2.7 }, speed: 0.8,
    },
    amberMarsh: {
      about: 'A dense flight of small blue dragonflies rises against a broad amber sun.',
      colors: ['#39c4d6', '#193464', '#fb7842', '#fff3c1'],
      params: { count: 8, span: 0.47, spread: 2.23, sunSize: 1.47, reflection: 1.8 },
    },
    freeFlight: {
      about: 'A fast, high climb with no painted horizon, for use over an existing pond.',
      objects: false, speed: 1.3, params: { climb: 4.1, breadth: 1.2, flapRate: 4.6, spread: 1.38 },
    },
    waterEmergence: {
      about: 'A slow, wet rise straight out of cool blue pond water with the sun still below the horizon.',
      colors: ['#5fd8e6', '#103b52', '#8fd4ff', '#e6fbff'],
      speed: 0.82,
      parts: { sun: { off: true } },
      params: { count: 3, climb: 2.6, spread: 1.38, flapRate: 2.1, reflection: 1.94, breadth: 1.05 },
    },
  },
  build: fx => morning(fx, false),
  reduced: fx => morning(fx, true),
});
