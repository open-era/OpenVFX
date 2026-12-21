import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { hoseTurn } from '../../shapes/hose-turn.ts';

type Params = 'turns' | 'spacing' | 'width' | 'bend' | 'bulge' | 'pulseLength' | 'beats' | 'breath';

function coil(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const turns = Math.round(p.turns);
  const beats = Math.round(p.beats);
  const offset = fx.rand.next();
  // Leave room around the end flanges and the widest pressure crest for edge filtering.
  const span = turns * p.spacing * 0.5 + 0.98;
  const height = 1.86 + 0.25 * p.spacing * Math.tan(p.bend / 2);
  const scale = 0.54 * Math.sqrt(fx.intensity);
  const pulse = (u: number): number => Math.sin(TAU * (u * (calm ? 1 : beats) + offset));
  const common = {
    turns, pitch: p.spacing, bend: p.bend, span, height,
    bore: (u: number) => p.width * (1 + p.breath * pulse(u) * (calm ? 0.18 : 1)),
    phase: (u: number) => offset + (calm ? 0 : beats * u),
    surge: p.bulge * (calm ? 0.45 : 1), length: p.pulseLength,
  };
  const spec = {
    dur: 4, size: [span * scale, height * scale] as const, glow: 0,
    close: { size: keys([0, 1], [0.12, 0.96], [0.48, 0.29], [0.7, 0], [1, 0]) },
  };
  fx.shape(hoseTurn, {
    ...spec, name: 'hose', color: 'primary', color2: 'secondary', color3: 'core', p: { ...common, layer: 0 },
  });
  fx.shape(hoseTurn, {
    ...spec, name: 'pulse', color: 'accent', color2: 'primary', color3: 'core',
    glow: 0.16, p: { ...common, layer: 1 },
  });
  fx.shape(hoseTurn, {
    ...spec, name: 'couplings', color: 'primary', color2: 'secondary', color3: 'core', p: { ...common, layer: 2 },
  });
  fx.sound('rain', { loop: true, volume: 0.09, pitch: 0.72 });
}

export default defineEffect({
  id: 'ambient.clear-hose-loops',
  title: 'Pulsing clear hose loops',
  category: 'ambient',
  use: 'Center the coils on a pump or healing station to show fluid moving through clear tubing.',
  find: {
    en: ['clear hose loops gently pulsing', 'coiled transparent tubing', 'coolant pump pressure wave', 'fluid moving through a hose'],
    zh: ['轻轻脉动的透明软管圈', '盘绕的透明输液管', '冷却液脉冲', '软管中的液流'],
  },
  events: ['buff.regen'],
  timing: 'loop', duration: 4, release: 0.55,
  extent: 2.5, extentMax: 3.65,
  kind: 'pathpulse', objects: ['hose', 'couplings'], elemental: true,
  params: {
    turns: { default: 3, min: 2, max: 4, about: 'Number of complete loops between the two fittings.' },
    spacing: { default: 2.65, min: 2.5, max: 3, about: 'Distance between neighboring turns in bend radii.' },
    width: { default: 0.17, min: 0.12, max: 0.22, about: 'Resting tube radius relative to a loop.' },
    bend: { default: 0.94, min: 0.67, max: 1.2, about: 'Angle of the crossover where each loop folds back.' },
    bulge: { default: 0.26, min: 0.08, max: 0.53, about: 'Extra width pushed out by a passing pressure front.' },
    pulseLength: { default: 0.22, min: 0.12, max: 0.36, about: 'Length of the liquid slug as a share of the space between beats on each side.' },
    beats: { default: 2, min: 1, max: 3, about: 'Pump strokes in each four-second cycle.' },
    breath: { default: 0.11, min: 0.03, max: 0.22, about: 'How strongly the whole line expands with each stroke.' },
  },
  variants: {
    coolant: { about: 'Four slender blue coils for a slowly circulating cooling system.', colors: ['#54caff', '#2056a4', '#57ffe8'], params: { turns: 4, width: 0.13, beats: 1 } },
    infusion: { about: 'Two tall loops carry short pink doses into a healing pod.', colors: ['#fa99af', '#8c416d', '#ff4260'], params: { turns: 2, bend: 1.18, pulseLength: 0.13 } },
    overdrive: { about: 'A thick amber line swells rapidly when a pump works overtime.', colors: ['#f7aa38', '#9a4020', '#ffe577'], params: { beats: 3, width: 0.21, bulge: 0.48, breath: 0.2 } },
    airPocket: { about: 'A pale bubble pushes the walls of a blue pipe outward as it travels through the bends.', colors: ['#3da5d8', '#112c63', '#75e5ef'], scale: 1.32, glow: 0.1, params: { turns: 2, spacing: 2.5, bend: 0.7, width: 0.22, bulge: 0.53, pulseLength: 0.12, beats: 1, breath: 0.03 } },
    iceFlakes: { about: 'Short white ice flakes sweep quickly through clear, steady-walled tubing.', colors: ['#8fd4f2', '#2f5f82', '#ffffff', '#bfefff'], speed: 1.35, scale: 1.05, glow: 0.3, params: { turns: 4, spacing: 2.5, width: 0.17, bend: 1.05, bulge: 0.08, pulseLength: 0.12, beats: 3, breath: 0.03 }, parts: { hose: { colors: ['#4e93b8', '#21496b', '#9fdcf5'], saturation: 0.8, opacity: 0.75 }, pulse: { speed: 2.4, brightness: 1.2 } } },
    concretePump: { about: 'A thick grey pump hose swells visibly as a slow, heavy pressure wave pushes concrete through its run.', colors: ['#9d9d97', '#4a4a48', '#d9d5c9', '#f2efe7'], speed: 0.8, scale: 1.18, glow: 0.05, saturation: 0.85, params: { turns: 3, spacing: 2.5, width: 0.22, bulge: 0.53, pulseLength: 0.34, beats: 1, breath: 0.22 } },
  },
  build(fx) { coil(fx, false); },
  reduced(fx) { coil(fx, true); },
});
