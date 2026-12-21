import { defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { bore, carriage, pistonMist, sleepers } from '../../shapes/train-tunnel-fog.ts';

const phase = (u: number, a: number, b: number) => Math.min(1, Math.max(0, (u - a) / (b - a)));

function build(fx: Fx) {
  const { travel, arrival, radius, height, lead, count, turbulence, lamp } = fx.p as Record<
    'travel' | 'arrival' | 'radius' | 'height' | 'lead' | 'count' | 'turbulence' | 'lamp', number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced;
  const D = fx.duration;
  const mouth = -1.72;
  const distance = travel * (calm ? 0.62 : 1);
  const roll = (u: number) => ease.inOut(phase(u, 0.035, arrival));
  const nose = (u: number) => mouth + 0.61 + distance * roll(u);
  const show = (u: number) => ease.outCubic(phase(u, 0, 0.12)) * (1 - ease.inOut(phase(u, 0.72, 0.94)));
  const trainLength = (u: number) => nose(u) - mouth + 0.34;
  const railLength = travel + 2.65;

  fx.shape(sleepers, {
    name: 'track', space: 'ground', dur: D, color: 'accent', color2: 'secondary',
    pos: u => [(mouth + (railLength * 0.5 - 0.71) * show(u)) * k, 0],
    size: [u => railLength * 0.5 * k * show(u), u => 0.23 * k * show(u)],
    alpha: u => fx.look.solid ? 1 : show(u),
  });
  fx.shape(bore, {
    name: 'tunnel', dur: D, color: 'primary', color2: 'secondary', color3: 'accent',
    pos: u => [mouth * k, 1.06 * k * show(u)], size: [u => 0.97 * k * show(u), u => 1.16 * k * show(u)],
  });
  fx.shape(carriage, {
    name: 'train', dur: D, color: 'primary', color2: 'secondary', color3: 'core',
    pos: u => [(mouth + (nose(u) - mouth - 0.47 * trainLength(u)) * show(u)) * k, 0.69 * k * show(u)],
    size: [u => trainLength(u) * k * 0.5 * show(u), u => 0.77 * k * show(u)],
    p: { length: u => trainLength(u) / 0.77, wheel: u => -distance * roll(u) / 0.15, lamp },
  });

  // The piston of air outruns the cab. The lower lip breaks free first, then rolls up the front.
  for (let i = 0; i < 4; i++) {
    const row = i / 3;
    const drift = fx.rand.range(-0.13, 0.13);
    const curl = fx.rand.range(0.92, 1.12);
    const lip = (u: number) => ease.out(phase(u, 0.055 + row * 0.045, 0.87));
    const swell = (u: number) => ease.outCubic(phase(u, 0.01 + row * 0.046, 0.37)) *
      (1 - ease.inOut(phase(u, 0.63 + row * 0.06, 0.91 + row * 0.055)));
    const r = k * radius * curl * (1.04 - 0.27 * row);
    fx.volume({
      name: i < 2 ? 'fogBank' : 'crest', dur: D, material: 'smoke', fallback: pistonMist,
      pos: u => [k * (nose(u) + 0.04 + lead * lip(u) * (0.91 - 0.53 * row) * Math.min(1, radius / 0.87) + drift),
        k * (0.32 + height * row * (0.56 + 0.53 * lip(u)) * Math.min(1, radius / 0.8) + 0.15 * lip(u))],
      size: [u => r * (1.22 + 0.41 * lip(u)) * swell(u), u => r * 0.93 * swell(u)],
      thickness: 1.15, density: u => fx.look.solid ? 1 : 1.35 * swell(u), turbulence, flow: u => 1.6 * u * turbulence,
      color: i < 2 ? 'secondary' : 'primary', color2: i < 2 ? 'primary' : 'accent', color3: 'core',
      p: { age: u => u, phase: drift * 36, curl: turbulence }, glow: 0.05,
    });
  }

  // Release successive slices from the moving front, not a stationary plume left at the portal.
  for (let j = 0; j < 5; j++) {
    const t = arrival * (0.23 + 0.155 * j);
    const x = nose(t) + lead * 0.51 * ease.out(phase(t, 0.055, 0.87));
    const speed = (nose(t + 0.085) - nose(t)) / (0.085 * D) + lead * 0.86;
    fx.field({
      name: 'wisps', sprite: 'puff', at: t * D, emit: 0.12, life: [0.36, 0.66],
      count: Math.ceil(count * fx.intensity / 5),
      from3d: { shape: 'box', at: [k * x, k * (0.48 + height * 0.31), 0], w: k * 0.26, h: k * height * 0.89, d: k * radius * 1.25 },
      dir: 0, spread: 0.42, speed: [k * speed * 0.89, k * speed * 1.27], tilt: (j % 2 ? -1 : 1) * 0.17,
      gravity: -0.69 * k, drag: 0.95, dragZ: 1.2, flow: { strength: 0.34 * turbulence * k, scale: 0.45, z: 0.32 * k },
      size: [0.075 * radius * k, 0.21 * radius * k], sizeOver: keys([0, 0], [0.27, 1], [0.62, 1.22], [1, 0]),
      aspect: [1.2, 2.1], spin: [-0.74, 0.74], alphaOver: keys([0, 0], [0.16, 0.78], [0.56, 0.57], [1, 0]),
      material: 'smoke', color: ['secondary', 'primary', 'accent', 'core'], glow: 0.03,
    });
  }
  fx.sound('whoosh', { at: 0.12, volume: 0.62 });
  fx.feel({ shake: 0.06, at: arrival * D * 0.5 });
}

export default defineEffect({
  id: 'smoke.train-tunnel-fog', title: 'Train pushing tunnel fog', category: 'smoke',
  use: 'Play at rail level as an arriving train drives a bank of mist out of a tunnel toward the right.',
  find: {
    en: ['train arrival pushes tunnel fog', 'subway piston wind', 'mist rolling ahead of a locomotive', 'railway tunnel pressure cloud'],
    zh: ['列车进站推出隧道浓雾', '地铁活塞风', '火车冲出隧道', '车头前翻滚的雾气'],
  },
  timing: 'once', duration: 2.6, extent: 3.48, extentMax: 4.5, center: [0.35, 1.04],
  kind: 'vapour', objects: ['train', 'track', 'tunnel'], events: ['spawn'], elemental: true,
  params: {
    travel: { default: 2.55, min: 1.72, max: 3.02, about: 'Distance the train rolls beyond the tunnel mouth.' },
    arrival: { default: 0.61, min: 0.47, max: 0.7, about: 'Fraction of the play before the train comes to rest.' },
    radius: { default: 0.91, min: 0.62, max: 1.13, about: 'Radius of the folded banks of fog.' },
    height: { default: 1.12, min: 0.72, max: 1.46, about: 'Height of the mist crest above the low surge.' },
    lead: { default: 0.94, min: 0.55, max: 1.35, about: 'How far the pressure front travels ahead of the nose.' },
    count: { default: 55, min: 15, max: 100, about: 'Number of loose wisps carried ahead of the bank.' },
    turbulence: { default: 0.68, min: 0.21, max: 1, about: 'Curl in the moving fog and its escaping wisps.' },
    lamp: { default: 1.1, min: 0.65, max: 1.58, about: 'Headlamp radius relative to the window trim.' },
  },
  variants: {
    express: { about: 'A fast express drives a long wake of mist ahead of its nose.', speed: 1.27, params: { travel: 3, lead: 1.31, arrival: 0.48, count: 92 } },
    groundFog: { about: 'A low ribbon of thin mist spills over the rails.', params: { radius: 0.66, height: 0.73, count: 28, turbulence: 0.28 }, parts: { crest: { off: true } } },
    nightMail: { about: 'A slow night train pushes through a tall blue fog bank.', colors: ['#5483ac', '#263359', '#8ed9df', '#ffdf94'], speed: 0.86, params: { lamp: 1.56, radius: 1.1, height: 1.44, arrival: 0.69 } },
  },
  build, reduced: build,
});
