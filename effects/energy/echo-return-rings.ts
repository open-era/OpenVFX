import { bump, defineEffect, fade, keys } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

const duration = 1.6;

// The wavefront changes direction sharply, then loses speed as it reaches the source.
function travel(u: number, turn: number) {
  const t = u < turn ? u / turn : (1 - u) / (1 - turn);
  return t * (0.8 + 0.2 * t);
}

export default defineEffect({
  id: 'energy.echo-return-rings',
  title: 'Fading echo rings',
  category: 'energy',
  use: 'Play at a sound source when a sonar pulse spreads out, bounces back and dies away at the listener.',
  find: {
    en: ['fading sound rings bouncing back', 'returning sonar ping', 'sound wave reflection', 'echolocation', 'reverberating audio pulse'],
    zh: ['声波环反弹淡出', '回声定位', '声呐回波', '音波反射', '声音涟漪回缩'],
  },
  events: ['ui.ready', 'checkpoint'],
  timing: 'once', duration, extent: 2.25, extentMax: 3.1,
  kind: 'rings', objects: [], elemental: true,
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of nested sound fronts in the pulse.' },
    radius: { default: 1.85, min: 1.2, max: 2.55, about: 'Distance the first wave travels before reflecting.' },
    width: { default: 0.055, min: 0.032, max: 0.084, about: 'Weight of the sound bands relative to the outer radius.' },
    turn: { default: 0.67, min: 0.49, max: 0.91, about: 'Seconds from launch until the wave rebounds.' },
    spacing: { default: 0.19, min: 0.13, max: 0.22, about: 'Radial separation between the wave fronts at reflection.' },
    amplitude: { default: 0.16, min: 0.085, max: 0.23, about: 'Height of the sound trace at the source relative to the range.' },
    arc: { default: 0.96, min: 0.45, max: 1.65, about: 'Angle in radians swept by each reflection crest.' },
  },
  variants: {
    deepSonar: { about: 'A slow pair of blue bands for a long underwater echo.', colors: ['#00cbbb', '#2958bf', '#7fffea'], speed: 0.73, params: { count: 2, radius: 2.45, width: 0.042, turn: 0.85 } },
    chirp: { about: 'A quick compact pulse with a tall chirping trace for a nearby response.', colors: ['#f1b429', '#ec5542', '#ffeb92'], speed: 1.38, params: { radius: 1.26, amplitude: 0.22, turn: 0.5, arc: 0.5 } },
    cavern: { about: 'Four broad violet echoes with long crests for a resonant chamber.', colors: ['#b682ff', '#613bc9', '#ff82cd'], params: { count: 4, spacing: 0.16, width: 0.072, arc: 1.58 } },
    footfall: {
      about: 'Tight amber stone rings rebound quickly and shrink back around a footfall on a stone floor.',
      colors: ['#e8b25c', '#6b5540', '#fff0c9'], speed: 0.82, glow: 0.62, scale: 0.88,
      params: { count: 2, radius: 1.3, width: 0.084, turn: 0.49, spacing: 0.15, arc: 0.62 },
      parts: { signal: { off: true } },
    },
  },
  build(fx) {
    const { count, radius, width, turn, spacing, amplitude, arc } = fx.p;
    const r = radius * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const angle = fx.rand.range(-0.36, 0.36);
    const end = duration - 0.09;
    const roles = ['primary', 'secondary', 'accent', 'primary'] as const;
    for (let i = 0; i < Math.round(count); i++) {
      const at = i * turn * 0.16;
      const dur = end - at - i * (end - turn) * 0.14;
      const peak = (turn - at) / dur;
      const reach = 1 - spacing * i;
      const weight = width * (flat ? 1.47 : 1.18) * (1 - 0.085 * i);
      const settle = keys([0, 1], [0.82, 1], [1, 0]);
      const energy = keys([0, 0], [0.08, 1], [peak - 0.09, 0.88], [peak, 1], [0.77, 0.65], [1, 0]);
      fx.shape(ring, {
        name: i === 0 ? 'wave' : 'echoes', space: 'ground', facing: 'floor', at, dur,
        pos: [0, 0, 0.04 + 0.08 * i], size: r * 1.14 * reach,
        color: roles[i % 4]!, color2: i === 0 ? 'accent' : 'primary', glow: 0.52,
        alpha: flat ? 1 : u => energy(u) * (1 - 0.09 * i),
        p: {
          radius: u => (0.225 * settle(u) + (reach - 0.225) * travel(u, peak)) / (1.14 * reach),
          width: u => weight * (flat ? energy(u) : 0.5 + 0.5 * energy(u)) / (1.14 * reach),
          bloom: 0.86,
        },
      });
    }

    // Short crests linger at the reflection radius as the fronts pull away from it.
    for (const side of [0, Math.PI]) {
      const crest = bump(0.38);
      fx.ribbon({
        name: 'crests', space: 'ground', at: turn - 0.13, dur: 0.39, segments: 24,
        path: (s, u) => {
          const a = side + angle + (s - 0.5) * arc * (0.45 + 0.75 * u);
          const d = r * (0.94 + 0.15 * crest(u));
          const z = 0.08 + 0.36 * crest(u) * Math.sin(Math.PI * s);
          return [Math.cos(a) * d, Math.sin(a) * d, z];
        },
        width: u => r * width * 1.24 * crest(u), taper: s => Math.sin(Math.PI * s),
        color: ['secondary', 'accent', 'core', 'accent', 'secondary'], glow: 0.6,
      });
    }

    const envelope = keys([0, 0.14], [0.09, 1], [0.32, 0.6], [turn / end, 1], [0.68, 0.62], [0.82, 0.85], [1, 0]);
    const signalFade = fade(0.04, 0.22);
    for (let i = -2; i <= 2; i++) {
      const phase = fx.rand.angle();
      fx.ribbon({
        name: 'signal', dur: end, segments: 8,
        path: (s, u) => {
          const h = amplitude * r * (1 - Math.abs(i) * 0.3) * (0.8 + 0.2 * Math.cos(phase + 17 * u));
          const zOff = (i % 2 === 0 ? 1 : -1) * Math.abs(i) * 0.05 * r;
          return [i * r * 0.081, (2 * s - 1) * h * envelope(u), zOff];
        },
        width: u => r * 0.054 * signalFade(u), taper: s => 0.65 + 0.35 * Math.sin(Math.PI * s),
        color: i === 0 ? 'core' : Math.abs(i) === 1 ? 'accent' : 'primary', glow: 0.55,
      });
    }
    fx.sound('pop', { volume: 0.52, pitch: 1.35 });
    fx.sound('pop', { at: turn, volume: 0.26, pitch: 1.06 });
  },
  reduced(fx) {
    const { radius, width, turn, spacing, count } = fx.p;
    const r = radius * Math.sqrt(fx.intensity);
    for (let i = 0; i < Math.round(count); i++) {
      fx.shape(ring, {
        name: i === 0 ? 'wave' : 'echoes', space: 'ground', facing: 'floor',
        at: 0.06 * i, dur: duration - 0.2 - 0.12 * i,
        pos: [0, 0, 0.04 + 0.08 * i],
        size: r, color: i === 0 ? 'primary' : 'secondary', color2: 'accent', glow: 0.3,
        p: { radius: 0.74 * (1 - spacing * i), width: u => width * bump(0.42)(u) },
        alpha: fade(0.18, 0.45),
      });
    }
    fx.sound('pop', { volume: 0.52, pitch: 1.35 });
    fx.sound('pop', { at: turn, volume: 0.26, pitch: 1.06 });
  },
});
