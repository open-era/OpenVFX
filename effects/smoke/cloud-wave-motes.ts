import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cloudBreaker } from '../../shapes/cloud-breaker.ts';

type Params = 'travel' | 'height' | 'length' | 'curl' | 'count' | 'moteSize' | 'drift' | 'billows';

function wave(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const motion = calm ? 0.26 : 1;
  const travel = p.travel * k * motion;
  const w = p.length * k;
  const h = p.height * k;
  const swell = keys([0, 0], [0.16, 0.82], [0.33, 1], [0.59, 0.96], [0.75, 0.77], [0.95, 0]);
  const x = (u: number) => travel * (u * (1.32 - 0.32 * u) - 0.54);
  const y = (u: number) => h * motion * (0.22 * Math.sin(6.28 * u - 1.1) - 0.05);
  const roll = (u: number) => p.curl * (0.72 + motion * (u - 0.22));
  const dur = 1.9;
  const mote = p.moteSize * k / Math.sqrt(fx.look.chunk);
  const soft = fx.look.edge > 0.2;

  fx.shape(cloudBreaker, {
    name: 'cloud', dur, pos: u => [x(u), y(u)], size: [u => w * 1.45 * swell(u), u => h * swell(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
    alpha: soft ? u => 0.84 * fade(0.14, 0.38)(u) : 1,
    p: { curl: roll, phase: u => 6.28 * motion * u },
  });

  // The lit eddy follows the underside of the lip as it turns over.
  fx.ribbon({
    name: 'eddy', dur, segments: 26, glow: 0.28,
    path(s, u) {
      const angle = 2.85 - s * (3.7 + 1.25 * roll(u));
      const r = (0.52 - 0.29 * s) * swell(u);
      return [x(u) + w * (0.59 * swell(u) + r * Math.cos(angle)),
        y(u) + h * (0.09 * swell(u) + r * Math.sin(angle))];
    },
    width: u => 0.092 * h * swell(u), taper: s => Math.sin(Math.PI * s) ** 0.7,
    color: ['primary', 'accent', 'core'],
  });

  // Sample the moving bank at emission, then let the wind carry its tufts and dust independently.
  for (let i = 0; i < 6; i++) {
    const u = 0.09 + i * 0.112;
    const a = swell(u);
    const cx = x(u), cy = y(u);
    const speed = travel * (1.32 - 0.64 * u) / dur;
    const life = Math.min(0.86, 2.04 - dur * u - 0.18);
    fx.sprites({
      name: 'tufts', at: dur * u, emit: 0.14, count: p.billows * fx.intensity / 6,
      sprite: 'puff', from: { shape: 'line', from: [cx - 1.12 * w * a, cy - 0.35 * h * a], to: [cx + 0.2 * w * a, cy + 0.26 * h * a] },
      life: [life * 0.6, life], dir: 0, spread: 0.65, speed: [speed * 0.2, speed * 0.82],
      gravity: -0.42 * h * motion, size: [0.1 * h / fx.look.chunk, 0.24 * h / Math.sqrt(fx.look.chunk)], sizeOver: keys([0, 0], [0.32, 1], [1, 0]),
      color: ['secondary', 'primary', 'accent'], alphaOver: fade(0.18, 0.5), alpha: soft ? 0.52 : 1, glow: 0.05,
    });
    fx.sprites({
      name: 'motes', at: dur * u, emit: 0.16, count: p.count * fx.intensity / 6,
      sprite: i % 3 === 1 ? 'flare' : 'mote', life: [life * 0.62, life],
      from: i % 2 === 0
        ? { shape: 'disc', r: 0.33 * h * a, at: [cx + 0.38 * w * a, cy + 0.48 * h * a] }
        : { shape: 'line', from: [cx - 1.02 * w * a, cy - 0.27 * h * a], to: [cx + 0.3 * w * a, cy + 0.41 * h * a] },
      dir: 0, spread: 1.2, speed: [speed * 0.58, speed * 1.35], gravity: -p.drift * k * motion,
      wobble: { amp: 0.16 * k * motion, freq: 1.4 }, size: [0.55 * mote, 1.24 * mote],
      sizeOver: keys([0, 0], [0.19, 1], [0.65, 0.85], [1, 0]), alphaOver: fade(0.12, 0.4),
      color: ['accent', 'core', 'core', 'primary'], glow: 0.75,
    });
  }
  fx.sound('whoosh', { volume: 0.46, pitch: 0.78 });
  fx.sound('sparkle', { at: 0.41, volume: 0.26, pitch: 1.14 });
}

export default defineEffect({
  id: 'smoke.cloud-wave-motes',
  title: 'Cloud wave carrying motes',
  category: 'smoke', kind: 'fog', objects: [], elemental: true,
  use: 'Place at the middle of a gust to send a curling bank of cloud and its drifting motes along the facing direction.',
  find: {
    en: ['cloud wave carrying motes', 'curling mist with drifting particles', 'rolling cloud crest', 'sparkling fog surge', 'windblown fairy dust'],
    zh: ['云浪携带微粒', '翻卷的云雾', '随风飘动的光尘', '雾浪卷起星屑'],
  },
  events: ['dash', 'spell.cast'], timing: 'once', duration: 2.15, extent: 2.35, extentMax: 3.2,
  params: {
    travel: { default: 2.35, min: 1.25, max: 3.15, about: 'Distance covered by the bank as it rolls past.' },
    height: { default: 1.2, min: 0.86, max: 1.55, about: 'Height of the crest and the tufts shed beneath it.' },
    length: { default: 1.28, min: 0.92, max: 1.65, about: 'Horizontal span of the cloud and the dust it carries.' },
    curl: { default: 1, min: 0.48, max: 1.38, about: 'How far the lip turns back into the wave.' },
    count: { default: 72, min: 30, max: 114, about: 'Number of luminous motes caught in the gust.' },
    moteSize: { default: 0.094, min: 0.064, max: 0.14, about: 'Radius of the glints breaking off the crest.' },
    drift: { default: 1.85, min: 0.5, max: 3.2, about: 'Buoyancy of the motes once released.' },
    billows: { default: 32, min: 12, max: 54, about: 'Number of loose cloud tufts along the wake.' },
  },
  variants: {
    pollen: { about: 'A low green gust scatters a dense cloud of golden pollen.', colors: ['#97cd74', '#387667', '#ffdc70', '#fffada'], params: { height: 0.9, count: 108, drift: 2.9 } },
    squall: { about: 'A tall, fast blue breaker rolls over with a heavy wake.', speed: 1.38, colors: ['#70bcdf', '#454499', '#93f0ed'], params: { curl: 1.36, height: 1.5, travel: 3, billows: 50 } },
    dream: { about: 'A slow lilac cloud carries a few large drifting stars.', speed: 0.7, colors: ['#ce95ee', '#6b4ea2', '#ffc5d2'], params: { travel: 1.4, moteSize: 0.14, count: 36, curl: 0.55 } },
    darkHaze: {
      about: 'Bright golden sparkles linger and fade into a slow, deep violet-black haze.',
      speed: 0.86, glow: 1.25, colors: ['#3b3456', '#14101d', '#ffc85c', '#fff4d6'],
      params: { count: 114, moteSize: 0.088, drift: 3.05, billows: 48, height: 1.3 },
    },
  },
  build(fx) { wave(fx, false); },
  reduced(fx) { wave(fx, true); },
});
