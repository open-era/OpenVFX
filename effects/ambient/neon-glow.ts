import { defineEffect, keys } from '../../core/index.ts';
import { neonPool } from '../../shapes/ambient-neon-glow-depth.ts';
import { neonBend } from '../../shapes/neon-bend.ts';

export default defineEffect({
  id: 'ambient.neon-glow',
  title: 'Neon glow',
  category: 'ambient',
  use: 'Centre this breathing loop of neon tubing on a shop window, panel or doorway to light its edges.',
  find: {
    en: ['neon glow', 'neon tube light', 'glowing neon border', 'neon outline', 'electric light frame', 'neon signage'],
    zh: ['霓虹灯光', '霓虹灯管', '霓虹发光边框', '发光轮廓', '霓虹灯牌'],
  },
  events: ['ui.target'],
  timing: 'loop',
  duration: 2,
  release: 0.36,
  extent: 2.25,
  extentMax: 3.25,
  // The sign stands on the floor, so its square is centred on the tubing above its ground pool.
  center: [0, 1.15],
  kind: 'rim',
  objects: ['tube'],
  params: {
    radius: { default: 1.55, min: 0.95, max: 2.05, about: 'Half the span between the outer bends in units.' },
    height: { default: 0.58, min: 0.38, max: 0.92, about: 'Height of the frame relative to its width.' },
    bend: { default: 0.64, min: 0.18, max: 1, about: 'Corner rounding from tight bends to full semicircles.' },
    width: { default: 0.033, min: 0.021, max: 0.046, about: 'Thickness of the coloured tube wall and filament.' },
    spill: { default: 0.21, min: 0.09, max: 0.28, about: 'Reach of the light cast around the tubing.' },
    pulse: { default: 0.45, min: 0.1, max: 0.85, about: 'Depth of the travelling pulse of current.' },
    arrows: { default: 0, min: 0, max: 3, about: 'Number of inset direction chevrons, 0 for a plain border.' },
  },
  variants: {
    neonSign: {
      about: 'Three chasing pink and aqua chevrons turn the frame into a neon direction sign.',
      colors: { primary: '#ff278a', secondary: '#7726ec', accent: '#12ede1', core: '#fff2fe' },
      params: { arrows: 3, height: 0.52, bend: 0.38, pulse: 0.8 },
    },
    iceRail: {
      about: 'A thin, low strip of cool blue glass for a ledge or platform.',
      colors: ['#1bcfff', '#2353ff', '#77ffeb'],
      params: { width: 0.022, height: 0.38, bend: 0.2, spill: 0.12 }, speed: 0.65,
    },
    sunset: {
      about: 'A thick amber and rose oval with a broad wash of light for a warm shop window.',
      colors: ['#ff9831', '#ed255c', '#ff4272'],
      params: { width: 0.043, height: 0.84, bend: 1, spill: 0.26 },
    },
  },
  build(fx) {
    const { radius, height, bend, width, spill, pulse, arrows } = fx.p as Record<
      'radius' | 'height' | 'bend' | 'width' | 'spill' | 'pulse' | 'arrows', number>;
    const size = radius / 0.62 * Math.sqrt(fx.intensity);
    const cast = radius * Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    // The frame's outer half-height (0.62 * height in shape space) and tube wall, so it rests on the floor at y = 0.
    const halfH = height * cast;
    const lift = halfH + width * size;
    const TAU = Math.PI * 2;
    const glass = width * size;
    const phase = fx.rand.angle();
    const wave = (u: number) => 0.5 * Math.cos(TAU * u + phase) + 0.18 * Math.sin(2 * (TAU * u + phase));
    const p = { height: 0.62 * height, bend, width, spill, pulse, arrows: Math.round(arrows) };
    const close = { size: keys([0, 1], [0.2, 0.88], [0.5, 0.3], [0.68, 0]),
      p: { power: keys([0, 1], [0.32, 0.74], [0.7, fx.look.solid * 0.7]) } };
    // Pool of light cast on the ground under the sign: an ellipse wider than it is deep, breathing with the tubing.
    const poolW = cast * (0.7 + 1.5 * spill);
    const poolD = poolW * (0.36 + 0.3 * height);
    fx.shape(neonPool, {
      name: 'spill', space: 'ground', pos: [0, -0.16 * cast],
      size: [u => poolW * (1 + 0.05 * pulse * wave(u)), u => poolD * (1 + 0.07 * pulse * wave(u))],
      color: 'primary', color2: 'accent', glow: soft ? 0.9 : 0.2,
      alpha: soft ? (u => 0.72 + 0.35 * pulse * wave(u)) : 1,
      p: { radius: 0.94, power: 1.75 },
      close: { size: close.size, ...(soft ? { alpha: keys([0, 1], [0.68, 0]) } : {}) },
    });
    // The two walls share a centreline with the filament, but sit either side
    // of it in depth. All three contract together when the current stops.
    const upright = { facing: 'upright', size, dur: fx.duration, close } as const;
    fx.shape(neonBend, {
      ...upright, name: 'spill', pos: [0, lift, -glass], color: 'primary', color2: 'accent', color3: 'secondary',
      p: { ...p, pass: 0 }, glow: 0.85,
    });
    fx.shape(neonBend, {
      ...upright, name: 'tube', pos: [0, lift, -0.48 * glass], color: 'primary', color2: 'accent', color3: 'secondary',
      p: { ...p, pass: 1 }, glow: 0.08,
    });
    fx.shape(neonBend, {
      ...upright, name: 'filament', pos: [0, lift, 0], color: 'core', color2: 'primary', color3: 'accent',
      p: { ...p, pass: 2 }, glow: 0.22,
    });
    fx.shape(neonBend, {
      ...upright, name: 'tube', pos: [0, lift, 0.48 * glass], color: 'primary', color2: 'accent', color3: 'secondary',
      p: { ...p, pass: 1 }, glow: 0.35, alpha: 0.26,
    });
    fx.light({
      name: 'spill', pos: [0, halfH * 0.7], color: 'primary',
      intensity: u => (0.75 + 0.4 * pulse * wave(u)) * (0.8 + 0.2 * Math.min(1, fx.intensity)),
      radius: radius * 1.8 + 0.8,
      close: { alpha: keys([0, 1], [0.68, 0]) },
    });
    fx.sound('hum' as Parameters<typeof fx.sound>[0], { loop: true });
  },
});
