import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';

function fillTube(fx: Fx, calm: boolean) {
  const { radius, height, level, fillTime, ripple, count, bubbleSize, current, bore, tubes } = fx.p as Record<'radius' | 'height' | 'level' | 'fillTime' | 'ripple' | 'count' | 'bubbleSize' | 'current' | 'bore' | 'tubes', number>;
  const group = Math.round(tubes);
  const scale = 2.15 * Math.sqrt(fx.intensity);
  const r = scale * radius / group, h = height * scale;
  const phase = fx.rand.angle();
  const open = (u: number) => {
    const t = Math.min(1, u / 0.12, (1 - u) / 0.21);
    return t * t * (3 - 2 * t);
  };
  const flow = (u: number) => u * current * (calm ? 0.18 : 1);
  const surface = (u: number, a: number) => {
    const t = Math.max(0, Math.min(1, (u - 0.065) / fillTime));
    const start = calm ? level * 0.62 : 0.075;
    const fill = start + (level - start) * t * t * (3 - 2 * t);
    const wave = scale * ripple * (calm ? 0.13 : 1) * (1 - 0.8 * Math.min(1, Math.max(0, (u - fillTime) * 6)));
    return h * (2 * fill - 1) + wave * (Math.sin(3 * a + phase + flow(u)) + 0.4 * Math.sin(5 * a - flow(u)));
  };
  // Coordinates are measured from the foot. The flat mesh projection looks down
  // 30 degrees; interpolate the same cross-section from its front edge in 2D.
  const projection = Math.sqrt(0.75);
  const frame = {
    life: 2.6, size: r, alphaOver: 1, from: { shape: 'point' },
    flight: { from3d: { shape: 'sphere', at: [0, 0, r], r: 0 } },
    // The vessel confines the current; lift and wind only nudge the contents.
    gravity: 0, drag: 26, dir: 0, speed: 0,
  } as const;
  const tau = 2 * Math.PI;
  const foot = r * 0.1;
  const place = (p: { x: number; y: number; z: number }, x: number, y: number, z: number) => {
    const flat = p.z === 0;
    p.x += x;
    p.y += (foot + h + y) * (flat ? projection : 1) - (flat ? 0.5 * z : 0);
    if (!flat) p.z += z - r;
    return flat ? projection : 1;
  };
  for (let j = 0; j < group; j++) {
    const cx = (j - (group - 1) / 2) * 2.7 * r;
    fx.mesh({ name: 'glass', geometry: 'ring3', pos: [cx, 0, foot],
      size: u => r * 1.16 * (fx.look.solid ? open(u) : 1),
      color: 'primary', color2: 'secondary', color3: 'core', alpha: fx.look.solid ? 1 : open, emissive: 0.15, fallback: 'none' });
    fx.sprites({ ...frame, name: 'glass', sprite: 'disc', count: 64, color: 'primary', glow: 0.15,
      each(p) {
        const a = tau * p.i / p.n;
        place(p, cx + 1.065 * r * Math.cos(a), h, 1.065 * r * Math.sin(a));
        p.size = r * Math.max(0.095, 5.4 / p.n); p.alpha *= open(p.u);
      } });
    // Adjacent vertical chords wrap all the way around the cylindrical wall.
    fx.sprites({ ...frame, name: 'water', sprite: 'square', count: 40, rot: Math.PI / 2,
      color: 'primary', glow: 0.08, each(p) {
        const a = tau * p.i / p.n, x = Math.cos(a), z = Math.sin(a);
        const top = surface(p.u, a), width = r * Math.sin(Math.PI / p.n) * 2.15;
        const rise = place(p, cx + (r - width * 0.7) * x, (top - h) / 2, r * z);
        p.size = width / 0.72;
        p.aspect = rise * (top + h) / (2 * width);
        p.alpha *= open(p.u);
        const stripe = Math.pow(Math.max(0, Math.cos(a - 2.1 + 0.08 * Math.sin(flow(p.u)))), 60);
        const shade = 0.28 + 0.24 * x;
        for (const k of [0, 1, 2] as const) {
          const base = p.rgb[k] * (1 - shade) + fx.look.rgb.secondary[k] * shade;
          p.rgb[k] = base + (fx.look.rgb.accent[k] - base) * stripe * 0.6;
        }
      } });
    // Dampen the wave towards the centre so that the surface meets at one height.
    fx.sprites({ ...frame, name: 'water', sprite: 'disc', count: 88, color: 'accent', glow: 0.08,
      each(p) {
        const a = 2.39996 * p.i, d = Math.sqrt((p.i + 0.5) / p.n);
        const w = Math.min(0.44 * (1 - bore), 2.1 / Math.sqrt(p.n));
        const inner = bore > 0 ? bore + w : 0;
        const radial = inner + d * (1 - inner - w * 0.62);
        const mid = (surface(p.u, a) + surface(p.u, a + Math.PI)) / 2;
        const y = mid + radial * (surface(p.u, a) - mid) - w * r * 0.36;
        place(p, cx + r * radial * Math.cos(a), y, r * radial * Math.sin(a));
        p.size = r * w * 0.72; p.aspect = 1.55; p.alpha *= open(p.u);
      } });
    fx.sprites({ ...frame, name: 'meniscus', sprite: 'disc', count: 56, color: ['core', 'primary', 'accent'], glow: 0.36,
      each(p) {
        const a = tau * p.i / p.n;
        place(p, cx + r * Math.cos(a), surface(p.u, a), r * Math.sin(a));
        p.size = r * Math.max(0.084, 5.6 / p.n); p.alpha *= open(p.u);
      } });
    const orbs = group === 3 && bubbleSize / radius > 0.2 && !bore;
    fx.sprites({ ...frame, name: 'bubbles', sprite: orbs ? 'disc' : 'ring', count: count * (orbs ? 1 : 3),
      from: { shape: 'disc', r: r * 0.08 }, flight: { from3d: { shape: 'sphere', at: [0, 0, r], r: r * 0.08 } },
      color: ['accent', 'primary', 'core'], glow: 0.42, each(p) {
        const progress = ((p.i + p.r[1] * 0.65) / p.n + flow(p.u) * 0.19 / count) % 1;
        const a = phase + p.i * 2.4 + 0.35 * Math.sin(flow(p.u) + p.r[0] * tau);
        const radial = r * (bore + (1 - bore) * (orbs ? 0.13 : 0.45 + p.r[2] * 0.28));
        const y = h * (2 * progress - 1);
        const bead = Math.min(r * (1 - bore) * (orbs ? 0.44 : 0.24), scale * bubbleSize / group * (0.65 + p.r[3] * 0.55) * (orbs ? 2 : 1));
        p.size = Math.max(0, Math.min(bead, y + h, surface(p.u, a) - y));
        place(p, cx + radial * Math.cos(a), y, radial * Math.sin(a));
        p.alpha *= open(p.u);
      } });
    fx.sprites({ ...frame, name: 'glass', sprite: 'square', count: 4, color: 'primary', glow: 0.15, rot: Math.PI / 2,
      each(p) {
        const a = tau * p.i / p.n + 0.16;
        const rise = place(p, cx + 1.065 * r * Math.cos(a), 0, 1.065 * r * Math.sin(a));
        p.size = r * 0.056 / 0.72; p.aspect = h * rise / (0.056 * r); p.alpha *= open(p.u);
      } });
    fx.sprites({ ...frame, name: 'glass', sprite: 'square', count: 2, color: 'core', glow: 0.15, rot: Math.PI / 2,
      each(p) {
        const rise = place(p, cx - 0.79 * r, h * (p.i ? 0.06 : 0.49), 0.71 * r);
        p.size = r * 0.05 / 0.72; p.aspect = h * rise * (p.i ? 0.046 : 0.32) / (0.05 * r);
        p.alpha *= open(p.u);
      } });
    fx.sprites({ ...frame, name: 'glass', sprite: 'square', count: 11, color: 'core', glow: 0.15,
      each(p) {
        const w = r * ((p.i + 1) % 3 === 0 ? 0.23 : 0.13);
        place(p, cx + r * 0.9 - w, h * (2 * (p.i + 1) / (p.n + 1) - 1), 0.74 * r);
        p.size = 0.042 * r / 0.72; p.aspect = w / (0.042 * r); p.alpha *= open(p.u);
      } });
  }
  fx.sound('splash', { at: 0.21, volume: 0.35 });
}

export default defineEffect({
  id: 'water.rising-tube',
  title: 'Water rising in a tube',
  category: 'water',
  use: 'Place at the middle of a glass gauge to show a reservoir filling or a water pump starting.',
  find: {
    en: ['water rising in tube', 'glass cylinder filling with water', 'liquid level rising', 'bubbling water gauge'],
    zh: ['管内水位上升', '玻璃量筒注水', '液面升高', '冒泡水柱'],
  },
  events: ['water.splash'],
  elemental: true,
  timing: 'once',
  duration: 2.6,
  center: [0, 1.5],
  extent: 2.04,
  extentMax: 2.16,
  kind: 'liquid',
  objects: ['glass'],
  params: {
    radius: { default: 0.34, min: 0.24, max: 0.45, about: 'Width of the bore and the curved glass lip.' },
    height: { default: 0.76, min: 0.56, max: 0.82, about: 'Height of the graduated column.' },
    level: { default: 0.88, min: 0.42, max: 0.94, about: 'Fraction of the vessel filled at rest.' },
    fillTime: { default: 0.64, min: 0.34, max: 0.73, about: 'Share of the play spent raising the waterline.' },
    ripple: { default: 0.032, min: 0.005, max: 0.055, about: 'Wave amplitude on the moving surface.' },
    count: { default: 4, min: 2, max: 7, about: 'Bubble rows along a full tube.' },
    bubbleSize: { default: 0.052, min: 0.03, max: 0.094, about: 'Radius of the air pockets under the waterline.' },
    current: { default: 19, min: 8, max: 32, about: 'Speed of the current carrying the bubbles.' },
    bore: { default: 0, min: 0, max: 0.64, about: 'Width of the dry opening through the column, 0 for a solid fill.' },
    tubes: { default: 1, min: 1, max: 3, about: 'Number of parallel tubes in the gauge.' },
  },
  variants: {
    lightOrbs: {
      about: 'Three glass tubes carry bright gold orbs up through violet fluid for a charging machine.',
      colors: ['#754ace', '#272362', '#ffe768', '#fffce3'],
      params: { tubes: 3, radius: 0.44, bubbleSize: 0.091, count: 3, current: 30, fillTime: 0.36 },
      parts: { bubbles: { colors: ['#ffe569', '#ff9c3a', '#ffffed'], blend: 'add' } },
    },
    hollowColumn: {
      about: 'A wide sleeve of water rises around an open centre without the glass gauge.',
      params: { bore: 0.55, radius: 0.45, ripple: 0.049, bubbleSize: 0.037 },
      parts: { glass: { off: true } },
      colors: ['#19bddb', '#1559ae', '#6aedff', '#dbffff'],
    },
    slowSample: {
      about: 'A slender sample tube fills halfway with a few large bubbles for a slow measurement.',
      params: { radius: 0.25, count: 2, level: 0.51, ripple: 0.009, current: 9, bubbleSize: 0.074 },
      speed: 0.78, colors: ['#49dbab', '#14695c', '#c5ff92'],
    },
    groundFlood: {
      about: 'Murky groundwater creeps slowly up a broad gauge until the column is nearly full.',
      params: { radius: 0.44, height: 0.82, level: 0.94, fillTime: 0.73, ripple: 0.012, count: 4, bubbleSize: 0.038, current: 9 },
      speed: 0.62, colors: ['#6f9a5b', '#234236', '#b6d987', '#eefbe0'],
    },
    dyeStreams: {
      about: 'Three slender glass tubes hold smooth parallel dye streams rising side by side in vivid colour.',
      params: { tubes: 3, radius: 0.27, height: 0.82, level: 0.9, fillTime: 0.7, ripple: 0.006, count: 2, bubbleSize: 0.03, current: 10 },
      parts: { bubbles: { off: true } },
      colors: ['#ff2d95', '#4a1fa8', '#5ffbf1', '#fff7e0'],
    },
    warmGauge: {
      about: 'A glass gauge fills with warm amber fluid and bright bubbles until the column glows nearly full.',
      params: { radius: 0.36, height: 0.8, level: 0.92, fillTime: 0.58, ripple: 0.038, count: 5, bubbleSize: 0.062, current: 23 },
      speed: 1.06,
      colors: ['#f07a24', '#7a2406', '#ffd35c', '#fff4d2'],
      parts: { bubbles: { colors: ['#ffe07a', '#ff9a3c', '#fff9e6'], blend: 'add' } },
    },
  },
  build(fx) { fillTube(fx, false); },
  reduced(fx) { fillTube(fx, true); },
});
