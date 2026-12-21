import { defineEffect, keys } from '../../core/index.ts';

// Half of a hollow mantle, from the hem through the shoulder to the crown.
// The same knots locate the grains at birth and the moving highlights.
function edge(t: number, side: number, radius: number, height: number, shoulder: number): [number, number] {
  const knots = [
    [0, 0.025], [0.62, 0.04], [0.94, 0.1], [0.84, 0.27],
    [0.92, 0.48], [shoulder, 0.64], [0.63, 0.73], [0.56, 0.9], [0, 1],
  ] as const;
  const i = Math.min(7, Math.floor(t * 8));
  const f = t * 8 - i;
  const a = knots[Math.max(0, i - 1)]!;
  const b = knots[i]!;
  const c = knots[i + 1]!;
  const d = i === 7 ? [-0.56, 0.9] as const : knots[i + 2]!;
  const smooth = (j: 0 | 1) => {
    const m = (c[j] - a[j]) / 2;
    const n = (d[j] - b[j]) / 2;
    const delta = c[j] - b[j];
    return b[j] + f * (m + f * (3 * delta - 2 * m - n + f * (m + n - 2 * delta)));
  };
  return [side * radius * smooth(0), height * smooth(1)];
}

export default defineEffect({
  id: 'aura.sparking-dust-outline',
  title: 'Sparking dust outline aura',
  category: 'aura',
  use: 'Place at a character’s feet to trace their outline with sparkling dust while a power builds, then stop to scatter the last grains.',
  find: {
    en: ['sparking dust outline aura', 'glittering silhouette', 'spark dust rim', 'shimmering character outline', 'pixie dust aura', 'sparkling powder halo'],
    zh: ['火花尘光环', '闪粉轮廓', '角色描边光环', '星尘环绕', '闪光粒子轮廓', '蓄力光晕'],
  },
  events: ['charge.gather'],
  timing: 'sustained',
  duration: 2,
  attack: 0.16,
  release: 0.55,
  extent: 1.72,
  center: [0, 1.16],
  extentMax: 2.55,
  elemental: true,
  kind: 'rim',
  objects: [],
  params: {
    radius: { default: 0.65, min: 0.44, max: 0.92, about: 'Half width of the dust mantle at the waist, in units.' },
    height: { default: 2.1, min: 1.55, max: 2.65, about: 'Height of the crown above the feet, in units.' },
    shoulder: { default: 1.08, min: 0.82, max: 1.38, about: 'How far the shoulder flares out relative to the waist.' },
    width: { default: 0.072, min: 0.052, max: 0.115, about: 'Thickness of the luminous seam beneath the dust.' },
    count: { default: 156, min: 70, max: 260, about: 'Number of powder grains released along the outline each second.' },
    grain: { default: 0.055, min: 0.042, max: 0.07, about: 'Radius of the larger grains of glitter.' },
    speed: { default: 0.88, min: 0.38, max: 1.45, about: 'Outward speed of the dust and the sparks that escape it.' },
    sparkle: { default: 0.14, min: 0.085, max: 0.205, about: 'Size of the brightest pinpricks along the rim.' },
  },
  variants: {
    pollen: { about: 'Use a loose cloud of gold pollen for a gentle nature buff.', colors: ['#ffc338', '#c26422', '#fff39a'], speed: 0.72, params: { count: 235, grain: 0.069, width: 0.052, speed: 1.24, sparkle: 0.09 } },
    frost: { about: 'A narrow silver-blue edge holds a few large glints close to a chilled character.', colors: ['#73d6ff', '#4265d5', '#dafdff'], params: { radius: 0.52, speed: 0.43, count: 86, sparkle: 0.2, width: 0.092 } },
    cinders: { about: 'Fast copper sparks fly from broad shoulders as a heavy attack charges.', colors: ['#ff721e', '#b32642', '#ffde71'], speed: 1.3, params: { shoulder: 1.33, speed: 1.4, radius: 0.79, grain: 0.046, width: 0.085 } },
    moondust: { about: 'A pale silver-blue cloud of slow moondust pools wide around the shoulders and pulses softly for a calm lunar buff.', colors: ['#a9c4ff', '#5d73c9', '#e6f0ff'], speed: 0.6, glow: 1.15, density: 1.6, particleSize: 1.35, params: { radius: 0.7, height: 1.55, shoulder: 1.38, width: 0.115, count: 260, grain: 0.07, speed: 1.45, sparkle: 0.085 }, parts: { rim: { off: true }, gleam: { off: true }, sparks: { off: true }, glints: { opacity: 0.55, offset: [0, 0.85], stretch: [1, 0.55] }, dust: { offset: [0, 0.85], stretch: [1, 0.55] } } },
  },
  build(fx) {
    const { radius, height, shoulder, width, count, grain, speed, sparkle } = fx.p as Record<
      'radius' | 'height' | 'shoulder' | 'width' | 'count' | 'grain' | 'speed' | 'sparkle', number>;
    const phase = fx.rand.next();
    const flat = fx.look.solid > 0;
    const weight = Math.sqrt(fx.intensity);
    const seam = width * weight * (flat ? 1.18 : 1);
    const pixel = fx.look.theme.pixel > 0;
    const fleck = grain * (pixel ? 0.72 : flat ? 0.96 : 1.85);
    const close = { size: keys([0, 1], [0.36, 0]) };
    for (const side of [-1, 1]) {
      const point = (t: number) => edge(t, side, radius, height, shoulder);
      fx.ribbon({
        name: 'rim', path: point, segments: 56, taper: s => 0.85 + 0.15 * Math.cos(s * 10 * Math.PI),
        width: u => seam * (1 + 0.1 * Math.sin((u + phase) * 2 * Math.PI)),
        color: ['secondary', 'primary', 'accent', 'primary', 'secondary'], glow: 0.58,
        close: { size: keys([0, 1], [0.1, 1.15], [0.54, 0]), alpha: keys([0, 1], [0.28, 1], [0.54, 0]) },
      });
      // Two beads of light climb the seam. Taper both ends before wrapping at the crown.
      for (let j = 0; j < 2; j++) {
        const head = (u: number) => (u + j / 2 + phase + side * 0.07 + 1) % 1;
        fx.ribbon({
          name: 'gleam', segments: 14, path: (s, u) => point(0.2 * s + 0.8 * head(u)),
          taper: s => Math.sin(Math.PI * s), width: u => seam * 1.45 * Math.sin(Math.PI * head(u)),
          color: ['primary', 'core', 'accent'], glow: 0.9,
          close: { size: close.size, alpha: keys([0, 1], [0.18, 1], [0.36, 0]) },
        });
      }
      for (let i = 0; i < 8; i++) {
        const from = { shape: 'line' as const, from: point(i / 8), to: point((i + 1) / 8) };
        const angle = i < 2 ? -0.38 : i > 5 ? (i - 5) * 0.53 : 0.18;
        const dir = side > 0 ? angle : Math.PI - angle;
        fx.sprites({
          name: 'dust', from, sprite: 'mote', rate: count * fx.intensity / 16, life: [0.42, 1],
          dir, spread: 1.65, speed: [0.12 * speed, speed], gravity: -0.95, drag: 2.1,
          size: [fleck * 0.45, fleck], sizeOver: keys([0, 0.52], [0.18, 1], [0.62, 0.74], [1, 0]),
          color: ['accent', 'primary', 'secondary'], glow: 0.65, close,
        });
        if (i % 2 === 0) {
          fx.sprites({
            name: 'sparks', from, sprite: 'spark', rate: 3.8 * fx.intensity, life: [0.25, 0.5],
            dir, spread: 1.12, speed: [speed, 2.35 * speed], drag: 2.4, gravity: 1.35,
            size: [0.32 * fleck, 0.58 * fleck], aspect: [2.4, 4.1], rot: 'velocity',
            sizeOver: keys([0, 0.56], [0.14, 1], [1, 0]), color: ['core', 'accent', 'primary'], glow: 0.96, close,
          });
        } else {
          const r = sparkle * (pixel ? 0.9 : flat ? 1.2 : 1.72);
          fx.sprites({
            name: 'glints', from, sprite: 'star', rate: 2.6 * fx.intensity, life: [0.32, 0.5],
            dir, spread: 0.85, speed: [0.08 * speed, 0.4 * speed], gravity: -0.45,
            size: [r * 0.58, r], rot: [-0.24, 0.24], spin: [-1.2, 1.2],
            sizeOver: keys([0, 0], [0.32, 1], [0.52, 0.72], [1, 0]), color: ['primary', 'core', 'accent'], glow: 1, close,
          });
        }
      }
      fx.sprites({
        name: 'dust', when: 'stop', sprite: 'mote', count: count * 0.095 * fx.intensity, emit: 0.045,
        from: { shape: 'line', from: point(0.25), to: point(0.625) }, life: [0.22, 0.43],
        dir: side > 0 ? 0.22 : Math.PI - 0.22, spread: 1.7, speed: [0.4 * speed, 1.55 * speed],
        gravity: 3.2, drag: 1.65, size: [0.55 * fleck, fleck], sizeOver: u => 1 - u * u,
        color: ['accent', 'primary', 'secondary'], glow: 0.7,
      });
    }
    fx.sound('charge', { loop: true, volume: 0.21, pitch: 1.28 });
    fx.sound('hit', { when: 'stop', volume: 0.14, pitch: 1.65 });
  },
});
