import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { cageLamp, singingTube } from '../../shapes/lantern-chime-swing.ts';

function build(fx: Fx) {
  const { count, span, lanternSize, tubeLength, tubeWidth, resonance, beamWidth, scatter } = fx.p as
    Record<'count' | 'span' | 'lanternSize' | 'tubeLength' | 'tubeWidth' | 'resonance' | 'beamWidth' | 'scatter', number>;
  const calm = fx.reduced;
  const n = Math.round(count);
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const phase = fx.rand.angle();
  const depthSlope = fx.rand.range(0.16, 0.26);
  const size = keys([0, 0], [0.065, 1], [0.81, 1], [0.885, 0.84], [0.956, 0]);
  const reach = span * 1.085;
  const pivot = 2.16;
  const length = 1.96;
  const sweep = (u: number) => -Math.cos(Math.PI * clamp01((u - 0.035) / 0.735))
    - 0.56 * ease.inOut(clamp01((u - 0.77) / 0.22));
  // A pendulum in a slightly yawed plane. The hanging arm keeps its length in xyz.
  const lamp = (u: number): Vec2 => {
    const x = reach * sweep(u) * (calm ? 0.12 : 1);
    const z = depthSlope * x;
    return [x, pivot - Math.sqrt(length * length - x * x - z * z)];
  };
  const angle = (u: number) => 0.43 * Math.asin(lamp(u)[0] / length);
  const rack = (x: number) => -0.45 + 0.135 * (x / span) ** 2;
  const lightX = (u: number) => reach * sweep(u);
  const vanish = keys([0, 1], [0.89, 1], [0.95, 0]);
  const even = () => 1;
  const lampScale = (u: number) => lanternSize * size(u) * (1 + 0.09 * (k - 1));

  fx.ribbon({ name: 'lantern', path: (s, u) => {
    const [x, y] = lamp(u);
    return [s*x, pivot + (y - pivot)*s];
  }, width: u => (flat ? 0.081 : 0.063) * size(u), alpha: vanish, taper: s => 1 + 2 * Math.max(0, 1 - s * 15),
    segments: 18, color: ['primary', 'accent', 'primary'] });
  // In the calm version only the pool travels, like a lantern with a turning reflector.
  fx.ribbon({ name: 'beam', path: (s, u) => {
    const [x, y] = lamp(u);
    const spot = lightX(u);
    return [x + (spot - x)*s, y + (rack(spot) - 0.36 - y)*s];
  }, width: u => beamWidth * size(u) * (flat ? 0.86 : 1.12), taper: s => 0.12 + 0.88 * s,
    alpha: u => (flat ? 0.94 : 0.45) * vanish(u), color: ['core', 'accent', 'primary'], glow: 0.75, segments: 8 });
  if (!flat) fx.shape(glow, { name: 'beam', pos: lamp, size: u => 1.88 * lampScale(u),
    color: 'primary', color2: 'accent', alpha: 0.64, glow: 1 });

  fx.ribbon({ name: 'rack', path: s => {
    const x = (2*s - 1) * (span + 0.18);
    return [x, rack(x)];
  }, width: u => 0.115 * size(u), alpha: vanish, taper: even, color: ['secondary', 'primary', 'secondary'], segments: 16 });

  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = span * (2*t - 1);
    const z = x * depthSlope;
    const y = rack(x);
    const h = tubeLength * (1.12 - 0.42*t) * fx.rand.range(0.97, 1.03);
    const w = Math.min(tubeWidth, 0.81 * span / (n - 1));
    const gleam = fx.rand.range(-0.13, 0.13);
    // Invert the swing instead of spacing the beats uniformly: notes slow near each apex.
    const pass = 0.035 + 0.735 * Math.acos(-x / reach) / Math.PI;
    const at = pass * fx.duration;
    const age = (u: number) => (u - pass) * fx.duration;
    const heat = (u: number) => ease.smooth(clamp01(1 + age(u) / 0.12)) * (1 - ease.smooth(clamp01(age(u) / resonance)));
    const rock = (u: number) => {
      const a = Math.max(0, age(u));
      return calm ? 0 : 0.145 * Math.sin(16 * a) * Math.exp(-4*a);
    };
    const mid = (u: number): Vec2 => [x + 1.15 * h * size(u) * Math.sin(rock(u)), y - 1.15 * h * size(u) * Math.cos(rock(u))];
    const foot = y - 1.92 * h;
    fx.shape(singingTube, { name: 'chimes', pos: mid, rot: rock,
      size: [u => 1.45 * w * size(u) * (1 + 0.24 * heat(u)), u => 1.42 * h * size(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.13,
      p: { note: heat, wave: u => clamp01(age(u) / (0.64 * resonance)), gleam } });
    fx.ribbon({ name: 'resonance', at, dur: resonance, path: (s, u) => {
      const a = s * 2 * Math.PI;
      const r = w * (0.9 + (calm ? 0.38 : 1.24) * ease.out(u));
      return [x + r * Math.cos(a), foot + 0.34 * r * Math.sin(a)];
    }, taper: even, segments: 24, width: u => 0.072 * (1 - u*u),
      color: ['accent', 'core', 'accent'], alpha: u => 1 - u*u, glow: 0.73 });
    fx.field({ name: 'sparks', at: at + 0.09, sprite: 'spark', count: Math.round(scatter * fx.intensity),
      from3d: { shape: 'sphere', at: [x, foot, z], r: w * 0.63 }, speed: calm ? 0.25 : [0.53, 1.62],
      gravity: 1.3, drag: 2.4, life: [0.24, 0.46], size: [0.034, 0.069], sizeOver: u => 1 - u*u,
      color: ['core', 'accent', 'primary'], glow: 0.8 });
    fx.light({ name: 'resonance', pos: [x, y - h], at, dur: resonance, radius: 1.15,
      color: 'accent', intensity: u => 0.72 * k * (1 - ease.out(u)) });
    fx.sound('chime', { at, volume: 0.42, pitch: 0.78 * 2 ** (Math.round(12*t) / 12) });
  }
  fx.shape(cageLamp, { name: 'lantern', pos: lamp, rot: angle, size: lampScale, color: 'accent',
    color2: 'secondary', color3: 'core', p: { heat: u => 0.91 + 0.09 * Math.sin(phase + 23*u),
      turn: u => 0.092 * sweep(u) }, glow: 0.23 });
}

export default defineEffect({
  id: 'light.lantern-chime-swing', category: 'light', title: 'Swinging lantern and chimes',
  use: 'Place at the centre of a musical puzzle to swing a lantern over a row of chimes and light each one as its note rings.',
  find: {
    en: ['swinging lantern lights chimes sequentially', 'pendulum lamp plays wind chimes', 'tubular bells light up in turn', 'ascending chime puzzle'],
    zh: ['摇摆的灯笼依次点亮风铃', '吊灯扫过一排管钟', '风铃逐个发光奏响', '音乐解谜机关'],
  },
  events: ['achievement'], kind: 'lamprow', objects: ['lantern', 'rack', 'chimes'], elemental: true,
  timing: 'once', duration: 3.6, extent: 2.43, extentMax: 2.82,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of tuned chimes along the rail.' },
    span: { default: 1.44, min: 1.12, max: 1.65, about: 'Distance from the centre to the outer chimes.' },
    lanternSize: { default: 0.52, min: 0.36, max: 0.64, about: 'Half-height of the swinging lantern.' },
    tubeLength: { default: 0.69, min: 0.48, max: 0.82, about: 'Half-length of the low chimes before graduation.' },
    tubeWidth: { default: 0.21, min: 0.13, max: 0.28, about: 'Width of each bell before fitting to the rail.' },
    resonance: { default: 0.54, min: 0.28, max: 0.78, about: 'Seconds the light rings at each chime.' },
    beamWidth: { default: 0.49, min: 0.23, max: 0.74, about: 'Spread of the light at the top of the chime.' },
    scatter: { default: 9, min: 3, max: 18, about: 'Spark count at the mouth of each ringing tube.' },
  },
  variants: {
    vesper: { about: 'Three broad bronze chimes sound slowly under a large amber lamp.', speed: 0.8,
      colors: ['#ffb838', '#884325', '#ffe692'], params: { count: 3, tubeWidth: 0.28, lanternSize: 0.64, resonance: 0.77 } },
    iceScale: { about: 'Seven slender ice bells answer a fast blue sweep.', speed: 1.23,
      colors: ['#5ae6ff', '#4768d8', '#c2fff3'], params: { count: 7, span: 1.62, tubeWidth: 0.15, scatter: 16, resonance: 0.36 } },
    musicBox: { about: 'A compact set of four short bells gives a quiet rose-coloured cue.', scale: 0.76, volume: 0.65,
      colors: ['#ff78b1', '#914589', '#ffe1b8'], params: { count: 4, span: 1.13, tubeLength: 0.5, scatter: 3, beamWidth: 0.28 } },
  },
  build, reduced: build,
});
