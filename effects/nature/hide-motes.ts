import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { moteShaft, ripplingHide } from '../../shapes/hide-motes.ts';

type Controls = 'span' | 'thickness' | 'scales' | 'amplitude' | 'travel' | 'count' | 'grain' | 'lift' | 'beam';

function shed(fx: Fx<Controls>, calm: boolean): void {
  const p = fx.p;
  const flat = fx.look.solid > 0;
  const rise = p.amplitude * (calm ? 0.23 : 1);
  const start = 0.12;
  const sweep = p.travel;
  const skinTime = sweep + 0.84;
  const open = keys([0, 0], [0.14, 1], [0.70, 1], [0.98, 0]);
  const envelope = (u: number) => ease.smooth(open(u));
  const k = Math.sqrt(fx.intensity);

  fx.shape(moteShaft, {
    name: 'rays', dur: skinTime, pos: (u) => [0, (0.24 + 0.41 * p.beam) * envelope(u)],
    size: [(u) => p.span * (0.65 + 0.6 * p.beam) * envelope(u), (u) => (0.29 + 1.12 * p.beam) * envelope(u)],
    color: 'secondary', color2: 'primary', glow: 0.65,
    alpha: flat ? 1 : p.beam, p: { spread: p.beam },
  });
  fx.shape(ripplingHide, {
    name: 'hide', dur: skinTime, size: [(u) => p.span / 0.94 * envelope(u), envelope],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
    p: {
      crest: (u) => (u * skinTime - start) * 2.5 / sweep - 1.25,
      amplitude: rise, scales: Math.round(p.scales), thickness: p.thickness,
    },
  });

  // Birth times invert the ridge's path. From here on the particles are free to drift.
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 0.21;
    const at = start + sweep * (x + 1.25) / 2.5;
    const y = 0.14 - 0.36 * x * x + rise * 0.94 + 0.24 * p.thickness * Math.sqrt(1 - x*x);
    const from = { shape: 'disc' as const, at: [x * p.span, y] as const, r: 0.09 * p.span + 0.0012 * p.count };
    const gravity = -p.lift * (calm ? 0.28 : 1);
    const grain = p.grain * k * (flat ? 0.62 : 1);
    fx.sprites({
      name: 'motes', at, from, sprite: 'mote', count: p.count * fx.intensity / 9, emit: 0.12,
      life: [0.57, 0.99], dir: Math.PI / 2 - x * 0.38, spread: 1.6,
      speed: calm ? [0.05, 0.18] : [0.26, 0.84], gravity,
      wobble: { amp: calm ? 0.02 : 0.09, freq: 1.6 },
      size: [grain * 0.45, grain * 1.12], sizeOver: keys([0, 0.1], [0.16, 1], [0.55, 0.86], [1, 0]),
      color: ['accent', 'core', 'primary', 'secondary'], glow: 0.86,
    });
    if (i % 2 === 0) {
      fx.sprites({
        name: 'glints', at: at + 0.04, from, sprite: 'flare', count: fx.intensity,
        life: [0.44, 0.72], gravity, dir: Math.PI / 2, spread: 0.9, speed: calm ? 0.15 : [0.62, 1.15],
        size: [1.25 * grain, 1.92 * grain], sizeOver: keys([0, 0], [0.35, 1], [0.51, 0.7], [1, 0]),
        color: ['primary', 'core', 'accent'], glow: 0.9, spin: [-1.2, 1.2],
      });
    }
  }
  fx.sound('sweep', { at: start, pitch: 0.8, volume: 0.28 });
  fx.sound('sparkle', { at: start + sweep * 0.44, volume: 0.34 });
}

export default defineEffect({
  id: 'nature.hide-motes',
  title: 'Rippling hide shedding glowing motes',
  category: 'nature',
  use: 'Place across a creature’s back when a shiver runs along its scales and shakes loose luminous dust.',
  find: {
    en: ['rippling hide shedding glowing motes', 'shivering scales', 'skin ripple', 'glowing dust from scales', 'creature shedding light'],
    zh: ['兽皮起伏散出光点', '鳞片波动', '皮肤涟漪', '发光鳞粉'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2.25, center: [0, 0.46], extent: 1.95, extentMax: 2.7,
  kind: 'motes', objects: ['hide'], elemental: true,
  params: {
    span: { default: 1.55, min: 0.82, max: 2.06, about: 'Half the width of the shedding surface in units.' },
    thickness: { default: 1, min: 0.68, max: 1.16, about: 'Depth of the scaled patch from its upper to its lower edge.' },
    scales: { default: 9, min: 6, max: 14, about: 'Number of interlocking scales across the hide.' },
    amplitude: { default: 0.28, min: 0.08, max: 0.35, about: 'Height of the fold lifting the scales in units.' },
    travel: { default: 0.89, min: 0.56, max: 1.08, about: 'Seconds for the fold to travel from flank to flank.' },
    count: { default: 45, min: 18, max: 90, about: 'Number of motes released along the crest.' },
    grain: { default: 0.105, min: 0.065, max: 0.15, about: 'Base half size of the glowing grains in units.' },
    lift: { default: 1.8, min: 0.6, max: 2.7, about: 'Buoyant acceleration of the drifting dust in units per second squared.' },
    beam: { default: 0.16, min: 0.05, max: 1, about: 'Width and strength of the rays catching the dust.' },
  },
  variants: {
    sunbeam: {
      about: 'A warm shaft of light picks out drifting specks in the air without the creature.',
      colors: ['#ffcc66', '#c47834', '#fff3a1'], parts: { hide: { off: true } },
      params: { span: 0.92, beam: 1, amplitude: 0.08, thickness: 0.7, count: 72, grain: 0.083 }, speed: 0.72,
    },
    frost: {
      about: 'A slow shiver lifts a few large ice crystals from broad blue scales.',
      colors: ['#66c9ff', '#26478c', '#b7fff5'], params: { scales: 6, grain: 0.145, travel: 1.08, count: 27, lift: 1.1 },
    },
    cinders: {
      about: 'A hot twitch scatters a dense cloud of tiny embers from fine red scales.',
      colors: ['#ff6129', '#801233', '#ffce49'], params: { scales: 14, count: 81, grain: 0.075, lift: 2.6, travel: 0.6 }, speed: 1.3,
    },
    gourdSpark: {
      about: 'A green gourd rind buzzes fast and flicks golden sparks from its ridges.',
      colors: ['#ff9a2e', '#9c3a0f', '#ffe36b'],
      parts: { hide: { colors: ['#7fa63a', '#3f5b1f', '#e0b020'] } },
      params: { scales: 12, count: 74, grain: 0.088, lift: 1.6, travel: 0.56, amplitude: 0.34, thickness: 0.88, span: 1.72 }, speed: 1.22,
    },
    fallingGold: {
      about: 'A golden scaled hide shivers and sheds a heavy shower of gold dust that falls away from its scales.',
      colors: ['#ffd700', '#b0741c', '#fff2b0'],
      gravity: -2, speed: 0.8,
      params: { lift: 2.7, amplitude: 0.08, travel: 0.9, count: 90, grain: 0.115, scales: 11, thickness: 1.04 },
    },
    rattler: {
      about: 'A narrow strip of dry tan scales shudders like a shaking rattlesnake tail and scatters loose pale dust.',
      colors: ['#c99a55', '#6b4524', '#f2e2b6'],
      gravity: -1.1, speed: 1.22,
      params: { span: 0.82, thickness: 0.68, scales: 14, amplitude: 0.35, travel: 0.56, count: 82, grain: 0.075, lift: 0.72, beam: 0.08 },
    },
  },
  build(fx) { shed(fx, false); },
  reduced(fx) { shed(fx, true); },
});
