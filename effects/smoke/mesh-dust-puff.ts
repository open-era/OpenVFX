import { defineEffect, fade, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'smoke.mesh-dust-puff',
  title: 'Fine dust puffing through mesh',
  category: 'smoke',
  use: 'Place at the centre of a screen when a tap shakes powder loose through its openings.',
  find: {
    en: ['fine dust puffing through mesh', 'powder through a sieve', 'dust jets through wire screen', 'filter dust puff', 'sifting flour'],
    zh: ['细尘从网孔喷出', '筛网扬尘', '筛面粉', '滤网喷粉', '粉尘穿过铁丝网'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.45,
  extent: 1.85, extentMax: 2.65, center: [0, 0.78],
  kind: 'vapour', objects: ['mesh'],
  params: {
    pitch: { default: 0.32, min: 0.23, max: 0.41, about: 'Spacing between neighbouring outlets in the weave.' },
    wire: { default: 0.041, min: 0.026, max: 0.058, about: 'Width of a strand of the screen.' },
    count: { default: 23, min: 10, max: 39, about: 'Number of fine grains shaken through each hole.' },
    speed: { default: 5.8, min: 4.1, max: 7.4, about: 'Initial speed of the powder leaving the screen.' },
    spread: { default: 0.52, min: 0.24, max: 0.86, about: 'Opening angle of each little jet in radians.' },
    radius: { default: 0.19, min: 0.12, max: 0.26, about: 'Size of the soft clumps as the dust blooms.' },
    grain: { default: 0.036, min: 0.024, max: 0.054, about: 'Size of the loose grains around the puff.' },
    pulse: { default: 0.18, min: 0.09, max: 0.28, about: 'Seconds each opening releases powder.' },
  },
  variants: {
    flour: { about: 'A slow, wide drift of pale flour above a fine sieve.', colors: ['#ffe7bf', '#ac785c', '#fff8e5'], speed: 0.8, params: { pitch: 0.25, radius: 0.25, speed: 4.4, spread: 0.82 } },
    airBlast: { about: 'A quick blast through a filter leaves tall, narrow jets of dust.', params: { speed: 7.4, spread: 0.25, pulse: 0.1, radius: 0.14, count: 36 }, speed: 1.23 },
    grit: { about: 'Large rusty grains spit through a coarse metal screen.', colors: ['#db8a3b', '#774635', '#ffcf78'], params: { grain: 0.054, count: 14, pitch: 0.39, wire: 0.044, radius: 0.12, spread: 0.75 } },
    mothPowder: { about: 'Very fine pale moth-wing powder puffs up and rains back down through a fine mesh.', colors: ['#dccfb0', '#6e5f49', '#f8f0dd'], gravity: 4, density: 1.1, speed: 0.9, params: { pitch: 0.24, wire: 0.027, count: 39, speed: 4.1, spread: 0.86, radius: 0.14, grain: 0.026, pulse: 0.28 } },
  },
  build(fx) {
    const { pitch, wire, count, speed, spread, radius, grain, pulse } = fx.p as Record<
      'pitch' | 'wire' | 'count' | 'speed' | 'spread' | 'radius' | 'grain' | 'pulse', number>;
    const flat = fx.look.solid > 0;
    const tilt = fx.rand.range(-0.065, 0.065);
    const pressure = fx.rand.range(-0.12, 0.12);
    const width = 4.5 * pitch;
    const depth = 0.56 * pitch;
    const tension = keys([0, 0.48], [0.08, 1], [0.6, 1], [1, 0]);
    const deflection = (u: number) => 0.06 * Math.cos(18 * u) * (1 - u) ** 6;
    const fleck = grain * (flat ? 1 : 1.38);

    // A low bed of powder strikes the underside first. Lay the wires over it.
    for (let i = -2; i <= 2; ++i) {
      fx.sprites({
        name: 'underside', sprite: 'puff', count: 5 * fx.intensity, emit: pulse * 0.52,
        from: { shape: 'disc', at: [i * pitch, tilt * i * pitch - depth * 1.6], r: pitch * 0.41 },
        dir: Math.PI / 2, spread: 0.42, speed: [1.4, 2], gravity: 4, drag: 4,
        size: [radius * 0.44, radius * 0.93], life: [0.24, 0.43], sizeOver: keys([0, 0.4], [0.3, 1], [1, 0]),
        color: ['secondary', 'primary', 'secondary'], alpha: flat ? 0.83 : 0.56, alphaOver: fade(0.11, 0.54), glow: 0,
      });
    }
    // Clip the two diagonals to the same oblique plane. Their half-cell offset
    // puts the open diamonds, not the wire crossings, on the release points.
    for (const side of [-1, 1]) {
      for (let i = -6; i <= 5; ++i) {
        const x = i + 0.5;
        const start = Math.max(-1.6, -4.5 - x);
        const end = Math.min(1.6, 4.5 - x);
        fx.ribbon({
          name: 'mesh', dur: 1.04, segments: 4,
          path: (s, u) => {
            const t = start + s * (end - start);
            const px = (x + t) * pitch;
            return [px, tilt * px + side * depth * t - deflection(u)];
          },
          width: u => wire * tension(u), taper: () => 1, color: side < 0 ? 'secondary' : 'primary', glow: 0,
        });
      }
      fx.ribbon({
        name: 'mesh', dur: 1.04, segments: 4,
        path: (s, u) => [side * width, tilt * side * width + (2 * s - 1) * 1.6 * depth - deflection(u)],
        width: u => wire * 1.4 * tension(u), taper: () => 1, color: 'secondary', glow: 0,
      });
      fx.ribbon({
        name: 'mesh', dur: 1.04, segments: 4,
        path: (s, u) => {
          const x = width * (2 * s - 1);
          return [x, tilt * x + side * 1.6 * depth - deflection(u)];
        },
        width: u => wire * 1.4 * tension(u), taper: () => 1, color: ['secondary', 'accent', 'secondary'], glow: 0,
      });
    }

    for (let i = -2; i <= 2; ++i) {
      const x = i * pitch;
      const at = 0.075 + Math.abs(i) * 0.035 + fx.rand.range(0, 0.05);
      const dir = Math.PI / 2 - pressure - i * 0.115 + fx.rand.range(-0.06, 0.06);
      const jet = speed * (1 - 0.1 * Math.abs(i)) * fx.rand.range(0.9, 1.06);
      const from = { shape: 'disc' as const, at: [x, tilt * x] as [number, number], r: pitch * 0.1 };
      fx.sprites({
        name: 'cloud', sprite: 'puff', from, at, emit: pulse, count: 7 * fx.intensity,
        dir, spread, speed: [jet * 0.55, jet], gravity: 0.9, drag: 3.4, life: [0.61, 0.94],
        size: [radius * 0.7, radius * (flat ? 1.1 : 1.66)], sizeOver: keys([0, 0.1], [0.27, 0.71], [0.56, 1.2], [0.79, 0.95], [1, 0]),
        color: ['accent', 'primary', 'secondary'], alpha: flat ? 0.69 : 0.86, alphaOver: fade(0.09, 0.56), glow: 0,
      });
      // The last powder slips free at lower pressure, trailing each expanding cap.
      fx.sprites({
        name: 'sift', sprite: 'mote', from, at: at + pulse * 0.42, emit: pulse * 1.35,
        count: count * 0.73 * fx.intensity, dir, spread: spread * 0.54,
        speed: [jet * 0.26, jet * 0.66], gravity: 1.9, drag: 3.1, life: [0.29, 0.61],
        size: [fleck * 0.65, fleck * 1.4], sizeOver: keys([0, 0.5], [0.29, 1], [1, 0]),
        color: ['accent', 'primary', 'secondary'], alphaOver: fade(0.07, 0.5), glow: 0,
      });
      fx.sprites({
        name: 'grains', sprite: 'mote', from, at, emit: pulse, count: count * fx.intensity,
        dir, spread: spread * 1.4, speed: [jet * 0.55, jet * 1.23], gravity: 2.6, drag: 2.85,
        life: [0.5, 0.93], size: [fleck * 0.55, fleck * 1.32], sizeOver: keys([0, 0.6], [0.25, 1], [0.7, 0.8], [1, 0]),
        color: ['core', 'accent', 'primary', 'secondary'], alphaOver: fade(0.04, 0.43), glow: 0.08,
      });
    }
    fx.sound('hit', { at: 0.055, volume: 0.19 });
  },
});
