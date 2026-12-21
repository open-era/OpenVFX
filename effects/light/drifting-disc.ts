import { defineEffect } from '../../core/index.ts';
import { driftingDisc } from '../../shapes/drifting-disc.ts';

const duration = 3.2;

function makeBuild(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return function build(fx) {
    const { radius, drift, sway, softness, rim, linger, tilt } = fx.p as Record<'radius' | 'drift' | 'sway' | 'softness' | 'rim' | 'linger' | 'tilt', number>;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, Math.PI * 2);
    const motion = calm ? 0.18 : 1;
    const x = (u: number) => motion * drift * (u - 0.5);
    const y = (u: number) => motion * sway * Math.sin(phase + 2 * Math.PI * u);
    const light = (u: number) => {
      const t = Math.max(0, Math.min(1, u / 0.24, (0.97 - u) / (0.97 - linger)));
      return t * t * (3 - 2 * t);
    };
    const r = (u: number) => radius * k * (flat ? light(u) : Math.sqrt(light(u)))
      * (1 + 0.05 * motion * Math.sin(phase + 2 * Math.PI * u));
    const angle = (u: number) => tilt + motion * (u - 0.5) * 0.7;

    const size = drift / 2 + radius * k * 1.08 * (1 + softness);
    const wash = {
      dx: (u: number) => x(u) / size, dy: (u: number) => y(u) / size,
      radius: (u: number) => r(u) / size, angle, spread: softness,
    };
    const solid = (u: number) => r(u) > 0.04 * k ? 1 : 0;
    fx.shape(driftingDisc, {
      name: 'halo', dur: duration, size, color: 'secondary', color2: 'accent', color3: 'secondary',
      p: { ...wash, spill: 1 }, alpha: flat ? solid : u => 0.23 * light(u), glow: 0.85,
    });
    fx.shape(driftingDisc, {
      name: 'face', dur: duration, size, color: 'secondary', color2: 'primary', color3: 'accent',
      p: wash, alpha: flat ? solid : u => 0.34 * light(u), glow: 0.45,
    });
    fx.ribbon({
      name: 'rim', dur: duration, color: ['primary', 'core', 'accent'],
      path: (s, u) => {
        const a = angle(u) + 1.2 + (s - 0.5) * 2.65;
        const d = r(u) * (1 - rim * 0.63);
        return [x(u) + d * Math.cos(a), y(u) + d * Math.sin(a)];
      },
      width: u => flat && !solid(u) ? 0 : rim * r(u), taper: s => Math.sin(Math.PI * s),
      alpha: flat ? 1 : u => 0.34 * light(u) * Math.sin(Math.PI * u), glow: 0.7,
    });
    fx.sound('chime' as Parameters<typeof fx.sound>[0], { volume: 0.12 });
  };
}

export default defineEffect({
  id: 'light.drifting-disc',
  title: 'Faint drifting glowing disc',
  category: 'light', kind: 'glow', objects: [],
  use: 'Place the midpoint of a single softly glowing disc’s drift over a quiet scene for a passing glimmer of light.',
  find: {
    en: ['faint drifting glowing disc', 'floating bokeh light', 'slow luminous disk', 'dim drifting circle of light'],
    zh: ['微光漂浮圆盘', '缓缓飘过的光斑', '朦胧散景光圈'],
  },
  events: ['spell.cast'], elemental: true,
  timing: 'once', duration, extent: 1.65, extentMax: 2.6,
  params: {
    radius: { default: 0.63, min: 0.38, max: 0.88, about: 'Radius of the luminous face at full size.' },
    drift: { default: 1.7, min: 0.55, max: 2.6, about: 'Distance the disc travels from left to right.' },
    sway: { default: 0.24, min: 0.04, max: 0.47, about: 'Height of the gentle bend in the path.' },
    softness: { default: 0.56, min: 0.2, max: 0.95, about: 'How far the halo spreads past the edge of the disc.' },
    rim: { default: 0.13, min: 0.06, max: 0.29, about: 'Thickness of the crescent highlight relative to the radius.' },
    linger: { default: 0.56, min: 0.34, max: 0.74, about: 'Fraction of the passage before the light starts to dwindle.' },
    tilt: { default: 0.6, min: -1.2, max: 2.4, about: 'Turn of the colour wash and crescent in radians.' },
  },
  variants: {
    firefly: { about: 'A tiny gold light weaves briskly through the air.', colors: ['#ffc048', '#ef6724', '#ffe981'], speed: 1.4, params: { radius: 0.39, sway: 0.46, drift: 2.4 } },
    glidingFlake: {
      about: 'A single pale flake of light glides slowly downward with a soft cold glow.',
      colors: ['#c7ecff', '#5fb6ff', '#e8f7ff'],
      scale: 0.85, speed: 0.75, glow: 1.25,
      params: { radius: 0.38, drift: 2.55, sway: 0.45, softness: 0.8, linger: 0.7, tilt: 1.2 },
      parts: {
        halo: { rotation: -Math.PI / 2 },
        face: { rotation: -Math.PI / 2 },
        rim: { rotation: -Math.PI / 2, off: true },
      },
    },
    moonHaze: { about: 'A broad cool pool of light hangs in a bank of mist.', colors: ['#95cbff', '#5354bc', '#7ffbdf'], speed: 0.74, params: { radius: 0.87, softness: 0.92, drift: 0.65, sway: 0.09 }, parts: { rim: { off: true } } },
    paleReveal: {
      about: 'A pale ivory disc slowly emerges from the dark and hangs almost still before fading.',
      colors: ['#fff7df', '#e4e9f5', '#fffef7'], speed: 0.52, glow: 1.65, intensity: 1.5,
      params: { radius: 0.72, drift: 0.55, sway: 0.04, softness: 0.2, linger: 0.72 },
      parts: { rim: { off: true } },
    },
    roseLens: { about: 'A rose reflection slides nearly level with a wide glint along its lower edge.', colors: ['#ff8ead', '#9139ae', '#ffb568'], params: { tilt: 2.35, rim: 0.28, softness: 0.24, sway: 0.05, linger: 0.72 } },
  },
  build: makeBuild(false),
  reduced: makeBuild(true),
});
