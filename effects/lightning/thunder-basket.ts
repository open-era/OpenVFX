import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { willowBasket, thunderFork } from '../../shapes/thunder-basket.ts';

type Param = 'width' | 'courses' | 'handle' | 'tilt' | 'speed' | 'bolt' | 'reach' | 'count';
const duration = 1.64;

function shake(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const side = fx.rand.next() < 0.5 ? -1 : 1;
  const appear = keys([0, 0], [0.09, 1], [0.73, 1], [0.79, 1.03], [0.94, 0]);
  const scale = (u: number) => k * appear(u);
  const envelope = keys([0, 0], [0.15, 0], [0.2, 1], [0.4, 0.43], [0.47, 0.74], [0.72, 0.08], [0.81, 0]);
  const swing = (u: number) => {
    const phase = (u - 0.15) * duration * (calm ? 1.3 : p.speed);
    return side * p.tilt * (calm ? 0.17 : 1) * Math.sin(TAU * phase) * envelope(u);
  };

  for (const hand of [-1, 1]) {
    const first = hand === side;
    const at = first ? 0.17 : 0.64;
    const size = p.bolt * k * (first ? 1 : 0.78);
    const strike = keys([0, 0], [0.19, 1], [0.48, 0.89], [1, 0]);
    fx.shape(thunderFork, {
      name: 'lightning', at, dur: calm ? 0.54 : 0.4,
      size: [u => 0.76 * size * strike(u), u => size * strike(u)],
      pos: u => [hand * (0.76 * p.width + 0.23) * k, k * (1.61 + (calm ? 0 : 0.24 * (1 - u)))],
      rot: -0.09 * hand, p: { side: hand }, color: 'core', color2: 'accent', glow: 0.22,
    });
    // Paired air vibrations sweep away from the rim on each rumble.
    for (const dir of [-1, 1]) {
      for (const echo of [0, 1]) {
        const ring = keys([0, 0], [0.23, 1], [0.48, 0.86], [1, 0]);
        fx.ribbon({
          name: 'rumble', at: at + 0.09 + echo * 0.09, dur: 0.47,
          path: (s, u) => {
            const y = 2 * s - 1;
            const x = 0.96 * p.width + 0.14 + p.reach * (calm ? 0.39 : u) - y * y * 0.14;
            return [k * dir * x, k * (0.76 + y * (0.32 + u * 0.23))];
          },
          width: u => k * (echo ? 0.092 : 0.152) * ring(u), taper: s => 0.18 + 3.28 * s * (1 - s),
          color: echo ? 'accent' : ['secondary', 'primary', 'core'], glow: 0.17,
        });
      }
      fx.sprites({
        name: 'dust', at: at + 0.15, emit: 0.085,
        from: { shape: 'disc', r: 0.068 * k, at: [dir * 0.57 * p.width * k, 0.085 * k] },
        count: p.count * fx.intensity, sprite: 'puff', size: [0.058 * k, 0.105 * k],
        sizeOver: keys([0, 0.4], [0.26, 1], [1, 0]), life: [0.23, 0.42],
        dir: dir > 0 ? 0.52 : Math.PI - 0.52, spread: 0.8, speed: [1.3 * k, 2.7 * k],
        gravity: 4.6 * k, drag: 2.5, color: ['accent', 'primary', 'secondary'], glow: 0,
      });
    }
    fx.sound('thunder', { at: at + 0.08, pitch: first ? 1.07 : 0.82, volume: first ? 0.86 : 0.44 });
    if (!calm) fx.feel({ at: at + 0.08, shake: first ? 0.19 : 0.1 });
  }

  fx.shape(willowBasket, {
    name: 'basket', dur: duration, size: [u => p.width * scale(u), scale],
    pos: u => [-scale(u) * 0.82 * swing(u), scale(u) * (0.85 + p.width * 0.38 * Math.abs(swing(u)))],
    rot: swing, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { courses: Math.round(p.courses), hoop: p.handle, flex: u => 0.48 * (swing(u) - swing(u - 0.055)) },
  });
}

export default defineEffect({
  id: 'lightning.thunder-basket',
  title: 'Basket shaking from thunder',
  category: 'lightning',
  use: 'Place at the foot of a wicker basket to make it rattle and kick up dust during a thunderstorm.',
  find: {
    en: ['basket shaking from thunder', 'wicker basket rattling', 'thunderclap rocking a hamper', 'basket trembles in a storm'],
    zh: ['雷声震动篮子', '竹篮摇晃', '雷鸣时颤抖的藤篮'],
  },
  events: ['weather.thunder'],
  timing: 'once', duration, center: [0, 1.04], extent: 1.86, extentMax: 2.24,
  kind: 'jolt', objects: ['basket'],
  params: {
    width: { default: 1.08, min: 0.83, max: 1.32, about: 'Width of the willow basket and its handle.' },
    courses: { default: 5, min: 3, max: 7, about: 'Rows of willow woven across the front.' },
    handle: { default: 0.76, min: 0.48, max: 0.87, about: 'Height of the arch above the rim.' },
    tilt: { default: 0.29, min: 0.13, max: 0.43, about: 'Peak rocking angle in radians.' },
    speed: { default: 3.8, min: 2.5, max: 4.6, about: 'Rocking cycles per second during the rumble.' },
    bolt: { default: 0.56, min: 0.36, max: 0.72, about: 'Half height of the first lightning bolt.' },
    reach: { default: 0.61, min: 0.34, max: 0.81, about: 'Distance the sound waves travel past the rim.' },
    count: { default: 9, min: 4, max: 18, about: 'Dust puffs per side on each impact.' },
  },
  variants: {
    picnic: { about: 'A wide honey wicker picnic basket rocks under a summer storm.', colors: ['#ffc25c', '#793827', '#ea5344', '#fffbc6'], params: { width: 1.3, handle: 0.54, courses: 4 } },
    distant: { about: 'Distant rolling thunder gives the basket a slow tremor.', speed: 0.79, params: { tilt: 0.14, speed: 2.7, count: 4, bolt: 0.37 }, shake: 0.32 },
    squall: { about: 'A sharp violet strike rocks a tall hamper in a sudden squall.', colors: ['#bbadff', '#5538ad', '#5ff2fa'], params: { width: 0.86, tilt: 0.42, count: 16, bolt: 0.7, handle: 0.85 } },
    strawDust: {
      about: 'A wicker basket rocks gently as wisps of straw dust lift from its rim.',
      colors: ['#e8af55', '#804622', '#ffda87'], speed: 0.74, shake: 0, gravity: -1.6, wind: 7,
      params: { width: 1.04, courses: 6, handle: 0.58, tilt: 0.13, speed: 2.5, count: 12 },
      sounds: { thunder: {} },
      parts: {
        lightning: { off: true }, rumble: { off: true },
        dust: {
          offset: [0, 0.73], stretch: [0.68, 1], speed: 0.75, size: 2.8, opacity: 0.48,
          colors: ['#ebbd6b', '#c99344', '#fff1b5'],
        },
      },
    },
    flashJolt: {
      about: 'A white-hot lightning flash jolts a tall-handled cradle basket and the camera with a hard shake.',
      colors: ['#d9b36c', '#8a6536', '#bfe9ff', '#ffffff'], glow: 1.8, shake: 1.85,
      params: { width: 1.0, handle: 0.87, tilt: 0.4, speed: 3.3, bolt: 0.72, reach: 0.74, count: 6 },
      parts: {
        lightning: { glow: 2, size: 1.08 },
        dust: { opacity: 0.55, size: 0.85 },
        rumble: { opacity: 0.65, colors: ['#bfe9ff', '#8a6536', '#ffffff'] },
      },
    },
  },
  build: fx => shake(fx, false),
  reduced: fx => shake(fx, true),
});
