import { defineEffect, ease } from '../../core/index.ts';

export default defineEffect({
  id: 'light.reflected-pulse',
  title: 'Reflected pulse with long shadows',
  category: 'light',
  use: 'Place at the waterline or a polished floor where a flare sends a mirrored wave through long shadows.',
  find: {
    en: ['reflected pulse with stretched shadows', 'mirrored shockwave', 'light pulse on wet floor', 'long cast shadows', 'rippled light reflection'],
    zh: ['倒映的光脉冲', '拉长的投影', '水面光波倒影', '镜面冲击波', '地面反光'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.05, extent: 2.1, extentMax: 2.95,
  kind: 'reflect', objects: [],
  params: {
    radius: { default: 1.75, min: 1.15, max: 2.25, about: 'How far the wave spreads along the surface.' },
    width: { default: 0.16, min: 0.09, max: 0.24, about: 'Thickness of the luminous wave front.' },
    depth: { default: 0.72, min: 0.42, max: 0.98, about: 'Vertical stretch of the reflected arc below the surface.' },
    ripple: { default: 0.05, min: 0.01, max: 0.1, about: 'Sideways displacement of the reflection by little waves.' },
    shadows: { default: 6, min: 3, max: 9, about: 'Number of shadows cutting across the reflected light.' },
    length: { default: 1.62, min: 0.85, max: 2.25, about: 'Distance the shadows reach towards the viewer.' },
    delay: { default: 0.09, min: 0.03, max: 0.18, about: 'Time in seconds before the reflected wave rolls out.' },
  },
  variants: {
    stillPool: { about: 'A deep, almost unbroken mirror image for calm water.', colors: ['#38cbff', '#3752cd', '#73ffe5'], params: { ripple: 0.012, depth: 0.96, shadows: 3, length: 1.05 }, speed: 0.78 },
    sunset: { about: 'A low amber wave draws long shadows over wet paving.', colors: ['#ff8b31', '#b73665', '#ffe37a'], params: { depth: 0.45, length: 2.2, shadows: 8, width: 0.21 } },
    skip: { about: 'A small quick pulse skips across a choppy surface.', scale: 0.75, speed: 1.4, params: { ripple: 0.1, radius: 1.32, delay: 0.16, shadows: 4, width: 0.11 } },
    needleSkip: {
      about: 'A tight sharp pulse snaps out from one contact point and fades fast, like a stylus skipping a groove.',
      colors: ['#d8ecff', '#3d6bff', '#ffffff'], scale: 0.68, speed: 1.75, intensity: 1.45, glow: 1.45,
      params: { radius: 1.18, width: 0.105, depth: 0.5, ripple: 0.01, shadows: 3, length: 0.85, delay: 0.03 },
    },
    tabletop: {
      about: 'Warm bright highlights bloom across a still polished tabletop with no ripples or long shadows.',
      colors: ['#ffc46b', '#9a5a2a', '#fff2c0'], speed: 0.9, intensity: 1.12, glow: 1.55,
      params: { radius: 1.92, width: 0.22, depth: 0.44, ripple: 0.01, shadows: 3, length: 0.85, delay: 0.05 },
      parts: {
        shadows: { off: true }, pulse: { opacity: 0.86 },
        glints: { size: 1.45, glow: 1.2 }, reflection: { size: 1.25, glow: 1.25, brightness: 1.15 },
      },
    },
  },
  build(fx) {
    const { radius, width, depth, ripple, shadows, length, delay } = fx.p as Record<'radius' | 'width' | 'depth' | 'ripple' | 'shadows' | 'length' | 'delay', number>;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const W = width * k;
    const phase = fx.rand.range(0, Math.PI * 2);
    const swell = (u: number) => 0.1 + 0.9 * ease.outCubic(u);
    const body = (u: number) => Math.max(0, 1 - u * u) ** 2;
    // Bands of reflected light give the shadows something to cut out even on dark ground.
    // Tilt the mirrored reflection, glints and shadows forward in +z from the waterline; 2D ignores z.
    const zSlope = 1.15;
    for (let i = 0; i < 8; i++) {
      const f = (i + 0.55) / 8;
      const offset = fx.rand.range(-1, 1);
      const spread = R * Math.sqrt(1 - f * f) * fx.rand.range(0.84, 1.02);
      const y = -f * R * depth;
      fx.ribbon({
        name: 'reflection', segments: 12, at: delay + f * 0.24, dur: 0.6,
        path: (s, u) => [spread * (2 * s - 1) * swell(u) + ripple * k * offset, y, -y * zSlope],
        width: u => (R * depth / 8) * 0.86 * Math.sin(Math.PI * u) ** 2,
        taper: s => Math.sin(Math.PI * s) ** 0.45,
        color: ['secondary', i % 3 === 1 ? 'accent' : 'primary', 'secondary'], glow: 0.12,
      });
    }
    // The two halves share their endpoints. Water displaces only the submerged image.
    for (const mirror of [false, true]) {
      for (const echo of [false, true]) {
        const at = (mirror ? delay : 0) + (echo ? 0.13 : 0);
        const reach = R * (echo ? 0.76 : 1);
        fx.ribbon({
          name: mirror ? 'reflection' : 'pulse', at, dur: mirror ? (echo ? 0.7 : 0.81) : (echo ? 0.77 : 0.92),
          path: (s, u) => {
            const a = Math.PI * s;
            const r = reach * swell(u);
            const h = Math.sin(a);
            const x = -r * Math.cos(a);
            const distortion = ripple * k * h * Math.sin(19 * h + phase + 5 * u);
            return mirror ? [x + distortion, -depth * r * h, depth * r * h * zSlope + (echo ? 0.02 : 0)] : [x, r * h, (echo ? 0.06 : 0.14) * r * h];
          },
          width: u => W * (echo ? 0.66 : 1.2) * (mirror ? body(u) : body(u ** 1.5)),
          taper: s => 0.48 + 0.52 * Math.sin(Math.PI * s),
          color: mirror ? ['secondary', 'accent', 'secondary'] : echo ? 'accent' : ['secondary', 'primary', 'core', 'primary', 'secondary'],
          glow: mirror ? 0.24 : 0.68,
        });
      }
    }
    // Broken horizontal highlights form a path of light towards the viewer.
    for (let i = 0; i < 9; i++) {
      const f = (i + 1) / 10;
      const y = -f * depth * R;
      const x = fx.rand.range(-0.16, 0.16) * R * f;
      const w = R * fx.rand.range(0.12, 0.25) * (0.55 + f);
      fx.ribbon({
        name: 'glints', segments: 8, at: delay + f * 0.33, dur: 0.5,
        path: (s, u) => [x + w * (s * 2 - 1) + ripple * k * Math.sin(phase + i + 5 * u), y, -y * zSlope + 0.03],
        width: u => W * 0.55 * Math.sin(Math.PI * u) ** 2,
        taper: s => Math.sin(Math.PI * s), color: i % 3 === 0 ? 'core' : 'primary', glow: 0.52,
      });
    }
    const n = Math.round(shadows);
    for (let i = 0; i < n; i++) {
      const f = (i * 2 + 1 - n) / n + fx.rand.range(-0.28, 0.28) / n;
      const foot = f * R * 0.67;
      const span = length * k * fx.rand.range(0.77, 1.04) * (1 - 0.23 * Math.abs(f));
      const breadth = W * fx.rand.range(0.78, 1.35);
      fx.ribbon({
        name: 'shadows', segments: 12, at: delay + 0.1 * Math.abs(f), dur: 0.74,
        path: (s, u) => {
          const d = s * span * swell(u) * (1 - u ** 5);
          return [foot + f * d * 0.66, -d, d * zSlope + 0.05];
        },
        width: u => breadth * Math.sin(Math.PI * Math.pow(u, 0.68)) ** 2,
        taper: s => (0.42 + 1.1 * s) * (1 - s ** 6),
        color: fx.recoloured('shadows') ? 'secondary' : 'dark', glow: 0,
      });
    }
    fx.ribbon({
      name: 'waterline', dur: 0.86,
      path: (s, u) => [(s * 2 - 1) * R * 1.1 * swell(u), 0, 0.01],
      width: u => W * 1.35 * body(u), taper: s => Math.sin(Math.PI * s),
      color: ['secondary', 'primary', 'core', 'primary', 'secondary'], glow: 0.64,
    });
    fx.feel({ shake: 0.06 });
    fx.sound('hit', { volume: 0.54 });
  },
});
