import { defineEffect, keys, type Vec3 } from '../../core/index.ts';

type Knob = 'width' | 'length' | 'shake' | 'beat' | 'count' | 'speed' | 'radius' | 'settle';

export default defineEffect({
  id: 'earth.curtain-dust', title: 'Dust bursting from shaken curtains', category: 'earth',
  use: 'Place below the centre of a window when a tug shakes loose the dust trapped in the folds of its curtains.',
  find: {
    en: ['dust bursting from shaken curtains', 'shake out dusty drapes', 'powder puffing from fabric folds', 'curtain dust cloud'],
    zh: ['抖动窗帘扬起灰尘', '拍打帷幔', '布褶里飞出的粉尘', '窗帘抖落尘埃'],
  },
  events: ['hit.light'], kind: 'grains', objects: ['curtains'], timing: 'once', duration: 1.64,
  center: [0, 1.3], extent: 2.05, extentMax: 2.86,
  params: {
    width: { default: 1.02, min: 0.76, max: 1.26, about: 'Width of each pleated panel at the rail.' },
    length: { default: 2.28, min: 1.6, max: 2.52, about: 'Hanging length of fabric above the hem.' },
    shake: { default: 0.34, min: 0.14, max: 0.49, about: 'Sideways throw of the moving folds.' },
    beat: { default: 0.2, min: 0.15, max: 0.28, about: 'Seconds from the first snap to the return stroke.' },
    count: { default: 18, min: 8, max: 30, about: 'Grains released by each fold with a matching share of puffs.' },
    speed: { default: 3.1, min: 1.7, max: 4.1, about: 'Speed of dust leaving the cloth.' },
    radius: { default: 0.18, min: 0.11, max: 0.26, about: 'Size of the dust clumps and the loose flecks they shed.' },
    settle: { default: 1.45, min: 0.48, max: 2.6, about: 'Downward acceleration of suspended grit.' },
  },
  variants: {
    attic: { about: 'A hard pull on long faded drapes throws out thick clouds of old dust.', colors: ['#967063', '#583e40', '#e2b475', '#fff1ce'], params: { shake: 0.46, count: 29, radius: 0.25, speed: 3.7 } },
    cafe: { about: 'Short kitchen curtains give a quick twitch and shed a handful of crumbs.', scale: 0.84, speed: 1.2, params: { length: 1.62, width: 0.79, count: 9, beat: 0.16, settle: 2.5 } },
    moonlight: { about: 'A gentle shake leaves silver dust suspended in the moonlight.', colors: ['#597eb4', '#2e345c', '#97c8eb', '#f5fcff'], speed: 0.82, params: { shake: 0.17, beat: 0.27, speed: 2.2, settle: 0.52, radius: 0.13 } },
  },
  build(fx) {
    const { width, length, shake, beat, count, speed, radius, settle } = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const pull = shake * (fx.reduced ? 0.22 : 1);
    const delay = fx.rand.range(0.018, 0.063);
    const stroke = keys([0, 0], [0.078, -0.26], [0.17, 1], [0.17 + beat, -0.52],
      [0.32 + beat, 0.33], [0.46 + beat, -0.12], [0.66 + beat, 0]);
    const scale = keys([0, 0.82], [0.1, 1], [0.93, 1], [1.03, 0.92], [1.28, 0]);
    // Measure across from the split and down from the hooks. The ripples travel down
    // the fabric; the turned-back edges of the pleats sit behind their raised faces.
    const cloth = (side: number, across: number, down: number, t: number): Vec3 => {
      const phase = t - (side > 0 ? delay : 0) - down * 0.135 - across * 0.036;
      const wave = pull * stroke(phase);
      const fold = Math.sin(across * 6 * Math.PI);
      const x = side * (0.045 + width * (across + down * (0.23 - 0.16 * across))
        + down * (wave + 0.11 * Math.sin(down * 3.7)));
      const y = 0.2 + length * (1 - down) + down * (0.041 * fold + 0.26 * Math.abs(wave));
      const z = width * (0.115 * fold - 0.17 * across) + down * pull * stroke(phase - 0.06) * (0.9 - across);
      return [x, y, z];
    };
    const soft = fx.look.edge > 0.2;
    const dur = 1.28;
    const hem = (u: number) => k * scale(u * dur);
    // Continuous woven backing, with the front ridges standing out from it in space.
    fx.ribbon({ name: 'curtains', dur, segments: 3, path: (s, u) => [
      (2 * s - 1) * (width + 0.22) * hem(u), (length + 0.31) * hem(u)],
      width: u => 0.06 * hem(u), taper: () => 1, color: 'secondary', glow: 0 });
    for (const side of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        const ridge = (j + 0.5) / 3;
        const foldAt = (s: number, u: number, a: number): [number, number] => {
          const [x, y] = cloth(side, a, s, u * dur);
          return [hem(u) * x, hem(u) * y];
        };
        fx.ribbon({ name: 'curtains', dur, segments: 18, path: (s, u) => foldAt(s, u, ridge),
          width: u => 0.384 * width * hem(u), taper: s => 1 - 0.14 * s,
          color: ['primary', 'secondary', 'secondary', 'primary'], glow: 0 });
        fx.ribbon({ name: 'curtains', dur, segments: 18, path: (s, u) => foldAt(s, u, ridge - 0.058),
          width: u => 0.19 * width * hem(u), taper: s => 0.68 + 0.32 * Math.sin(2.8 * s),
          color: ['accent', 'primary', 'primary', 'accent'], glow: 0 });
        fx.ribbon({ name: 'curtains', dur, segments: 8, path: (s, u) => [
          side * (0.045 + ridge * width + 0.052 * Math.cos(Math.PI * s)) * hem(u),
          (length + 0.19 + 0.18 * Math.sin(Math.PI * s)) * hem(u)],
          width: u => 0.035 * hem(u), taper: () => 1, color: 'accent', glow: 0 });
      }
    }
    fx.sim({
      name: 'curtains',
      init: () => ({ bend: 0, velocity: 0 }),
      step(state, dt, _t, _rng, io) {
        state.velocity += (io.wind * 0.22 - 35 * state.bend - 8 * state.velocity) * dt;
        state.bend += state.velocity * dt;
      },
      draw(state, pen, t, io) {
        const rows = Math.max(1, Math.round(6 * io.density));
        const m = k * scale(t);
        if (m <= 0) return;
        const rail = width + 0.22;
        for (const side of [-1, 1]) {
          pen.mark({ x: side * rail * m, y: (length + 0.31) * m, z: 0,
            sprite: 'disc', size: 0.077 * m, color: 'accent', glow: 0 });
          for (let pleat = 0; pleat < 3; pleat++) {
            const a = (pleat + 0.25) / 3;
            const w = width * 0.045;
            for (let row = 0; row < rows; row++) {
              const r = row / rows;
              const [x, y, z] = cloth(side, a, r, t);
              const [xx, yy, zz] = cloth(side, a, r + 1 / rows, t);
              const dx = xx - x + state.bend / rows;
              pen.mark({ x: m * (x + dx / 2 + state.bend * r), y: m * (y + yy) / 2, z: m * (z + zz) / 2,
                sprite: 'square', size: w * m, aspect: Math.hypot(dx, yy - y) * (soft ? 0.96 : 0.54) / w,
                rot: Math.atan2(yy - y, dx), color: 'accent', glow: 0 });
            }
          }
        }
      },
    });

    const puff = radius * k * (soft ? 1.68 : 0.76);
    const bloom = keys([0, 0.18], [0.23, 0.93], [0.45, 1], [0.73, 0.66], [1, 0]);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const a = (i % 3 + 0.25) / 3;
        const d = (i < 3 ? 0.24 : 0.61) + fx.rand.range(0, 0.27);
        const back = i >= 3;
        const at = 0.17 + d * 0.135 + a * 0.036 + (side > 0 ? delay : 0) + (back ? beat : 0);
        const [x, y, z] = cloth(side, a, d, at);
        const from3d = { shape: 'sphere' as const, at: [x * k, y * k, z * k] as const, r: 0.085 * k };
        const sign = i % 3 === 0 ? -side : side;
        const dir = (sign > 0 ? 0 : Math.PI) + sign * fx.rand.range(-0.16, 0.54);
        const tilt = fx.rand.range(0.32, 1.03) * (i === 4 ? -1 : 1);
        const v = speed * k * (fx.reduced ? 0.46 : 1) * (back ? 0.84 : 1);
        const dose = count * fx.intensity;
        const from = { shape: 'disc' as const, at: [x * k, y * k] as const, r: from3d.r };
        fx.sprites({ name: 'powder', at, from, count: dose * 0.38, emit: 0.07, life: [0.42, 0.76],
          sprite: 'puff', dir, flight: { from3d, tilt, dragZ: 2.4, flowZ: 0.23 * k }, spread: 1.34, speed: [v * 0.42, v], drag: 3.5,
          gravity: settle * 0.29,
          size: [puff * 0.5, puff * 1.25], spin: [-2, 2], sizeOver: bloom,
          color: ['accent', 'core', 'core', 'primary'], glow: 0, alpha: soft ? 0.64 : 0.82, alphaOver: u => 1 - u * u });
        fx.sprites({ name: 'motes', at: at + 0.012, from, count: dose, emit: 0.09, life: [0.55, 0.86],
          sprite: 'mote', dir, flight: { from3d, tilt: tilt * 0.71, dragZ: 2.1, flowZ: 0.3 * k },
          spread: 1.86, speed: [v * 0.66, v * 1.4], drag: 3.3, gravity: settle,
          size: [puff * 0.072, puff * 0.21], sizeOver: keys([0, 0.7], [0.16, 1], [0.67, 0.72], [1, 0]),
          color: ['core', 'core', 'accent'], glow: 0.14, alphaOver: u => 1 - u * u });
      }
    }
    fx.sound('whoosh', { at: 0.11, pitch: 1.23, volume: 0.26 });
    fx.sound('sweep', { at: 0.13 + beat, pitch: 1.41, volume: 0.17 });
  },
});
