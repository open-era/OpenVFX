import { defineEffect, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'smoke.sagging-airplane-trail',
  title: 'Sagging airplane smoke trail',
  category: 'smoke', kind: 'vapour', objects: ['aircraft'],
  use: 'Place at the exhaust of a damaged aircraft flying right so the smoke curls back and sinks below its flight path.',
  find: {
    en: ['sagging airplane smoke trail', 'drooping aircraft exhaust', 'damaged plane trailing smoke', 'sinking jet engine smoke', 'falling smoke wake'],
    zh: ['飞机下垂烟迹', '飞机冒烟', '受损飞机拖烟', '发动机尾烟下沉', '下坠的烟带'],
  },
  events: ['fire.burn'], timing: 'loop', duration: 3, attack: 0.18, release: 0.7,
  center: [-1.5, -0.75], extent: 3.35, extentMax: 4.65,
  params: {
    length: { default: 4.5, min: 3.4, max: 5.5, about: 'Distance the exhaust travels behind the engine in one lifetime.' },
    sag: { default: 2.2, min: 1.2, max: 3.3, about: 'Distance the oldest smoke falls below level flight under normal gravity.' },
    radius: { default: 0.42, min: 0.29, max: 0.59, about: 'Radius of a fully expanded billow.' },
    rate: { default: 29, min: 19, max: 44, about: 'Number of main smoke puffs shed per second.' },
    turbulence: { default: 0.16, min: 0.06, max: 0.31, about: 'Width of the eddies tearing away from the plume.' },
    roll: { default: 2.3, min: 0.6, max: 4.6, about: 'Spin speed of the rolling puffs in radians per second.' },
    span: { default: 1.52, min: 1.1, max: 1.94, about: 'Length of the optional aircraft from nozzle to nose.' },
  },
  variants: {
    oilLeak: { about: 'A dense load of oily soot drops steeply from a struggling engine.',
      colors: ['#5e6070', '#312d39', '#989598', '#ded7c9'], params: { sag: 3.2, length: 3.6, radius: 0.55, rate: 41 } },
    thinWake: { about: 'A cruising jet leaves a narrow, gently sinking silver streak.',
      colors: ['#acbfd0', '#65788c', '#d5e7eb', '#fffdf3'], params: { sag: 1.3, length: 5.4, radius: 0.3, turbulence: 0.07 } },
    sputter: { about: 'Ragged billows break away from a short wake in turbulent air.',
      params: { length: 3.5, rate: 19, roll: 4.4, turbulence: 0.3 }, speed: 1.25, parts: { soot: { opacity: 0.58 } } },
  },
  build(fx) {
    const { length, sag, radius, rate, turbulence, roll, span } = fx.p as Record<
      'length' | 'sag' | 'radius' | 'rate' | 'turbulence' | 'roll' | 'span', number>;
    const k = Math.sqrt(fx.intensity);
    const life = fx.reduced ? 3 : 1;
    const drift = fx.rand.range(0.92, 1.08) * turbulence / Math.sqrt(life);
    const r = radius * k * (fx.look.solid > 0 ? 0.93 : 1.26) / Math.sqrt(fx.look.chunk);
    const flat = fx.look.solid > 0;
    const close = { size: keys([0, 1], [0.16, 0.62], [0.4, 0], [1, 0]) };

    // All three streams leave level. Horizontal distance grows with age, drop with age squared.
    // A longer lifetime in reduced motion keeps the same arc with slower transport and roll.
    for (const [name, weight, speed, fall, size] of [
      ['wisps', 0.68, 0.94, 1.13, 0.73],
      ['soot', 1, 1, 1, 1],
      ['folds', 0.73, 0.99, 0.87, 0.67],
    ] as const) {
      const fringe = name === 'wisps';
      const v = speed * length / life;
      const w = size * r;
      const spin = roll / life;
      fx.sprites({
        name, sprite: 'puff', material: 'smoke', rate: rate * weight * fx.intensity / life,
        life: [life * (fringe ? 0.76 : 0.88), life],
        dir: Math.PI, spread: (fringe ? 3.8 : 0.85) * drift / length, speed: [v * 0.97, v * 1.03],
        gravity: 2 * sag * fall / (life * life), wobble: { amp: drift * (fringe ? 1 : 0.35), freq: 1.5 / life },
        depthOffset: (p) => (p.r[3] - 0.5) * radius * (fringe ? 2.4 : name === 'soot' ? 1.6 : 1.9) * (0.15 + 1.45 * p.u),
        size: [0.76 * w, 1.19 * w], rot: [0, Math.PI * 2], spin: [-spin, spin], aspect: [0.87, 1.24],
        sizeOver: keys([0, 0.16], [0.15, 0.48], [0.53, 0.98], [0.78, 1.12], [0.93, 0.75], [1, 0]),
        color: name === 'soot' ? ['secondary', 'secondary', 'primary', 'primary'] :
          fringe ? ['secondary', 'primary', 'accent'] : ['primary', 'accent', 'core'],
        alpha: flat ? 1 : fringe ? 0.39 : name === 'soot' ? 0.85 : 0.52,
        alphaOver: keys([0, 0.7], [0.09, 1], [0.6, 0.95], [0.88, 0.54], [1, 0]), glow: 0, close,
      });
    }

    // Closely spaced pulses seal the nozzle before the exhaust starts to expand.
    fx.sprites({
      name: 'exhaust', sprite: 'puff', material: 'smoke', rate: 2.6 * rate * fx.intensity / life,
      life: life / 3, dir: Math.PI, spread: drift * 0.17, speed: length / life, gravity: 2 * sag / (life * life),
      depthOffset: (p) => (p.r[3] - 0.5) * radius * 0.45 * (0.3 + p.u),
      size: [r * 0.22, r * 0.31], aspect: [1.4, 2], rot: 'velocity',
      color: ['secondary', 'primary', 'accent'], sizeOver: keys([0, 0.73], [0.55, 1.33], [1, 0]),
      alphaOver: u => 1 - u * u, glow: 0, close,
    });

    // The nozzle is the play origin. Keep the whole banked silhouette on one removable part.
    const l = span * k;
    const airframeClose = { size: keys([0, 1], [0.15, 0.85], [0.23, 0], [1, 0]),
      alpha: keys([0, 1], [0.12, 1], [0.23, 0], [1, 0]) };
    const phase = fx.rand.range(0, 2 * Math.PI);
    const bank = (u: number) => Math.sin(2 * Math.PI * u + phase) * (fx.reduced ? 0.018 : 0.07);
    const plane = (x: number, y: number, dx: number, dy: number, width: number,
      color: 'primary' | 'secondary' | 'accent' | 'core', taper: (s: number) => number, z0 = 0, dz = 0) => {
      fx.ribbon({ name: 'aircraft', segments: 16, path: (s, u) => {
        const pitch = bank(u);
        const a = l * (x + s * dx), b = l * (y + s * dy), c = l * (z0 + s * dz);
        return [a - b * pitch, b + a * pitch, c];
      },
        width: width * l, taper, color, glow: 0, close: airframeClose });
    };
    plane(0.59, 0.03, -0.32, 0.33, 0.22, 'secondary', s => 1 - s * 0.79, -0.04, -0.46);
    plane(0.19, 0.03, -0.15, 0.21, 0.13, 'primary', s => 1 - s * 0.63);
    plane(0, 0, 1, 0, 0.17, 'primary', keys([0, 0.46], [0.32, 0.96], [0.68, 1], [0.89, 0.61], [1, 0]));
    plane(0.02, -0.023, 0.96, 0.02, 0.073, 'secondary', s => Math.sin(Math.PI * s), 0.02, 0);
    plane(0.63, 0.066, 0.23, -0.02, 0.095, 'core', s => Math.sin(Math.PI * s), 0.035, 0);
    plane(0.57, -0.014, -0.34, -0.29, 0.2, 'accent', s => 1 - s * 0.8, 0.04, 0.46);
    fx.sound('whoosh', { loop: true, pitch: 0.59, volume: 0.23 });
  },
});
