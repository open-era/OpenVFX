import { defineEffect } from '../../core/index.ts';
import { riverMirror, riverWake, riverWax } from '../../shapes/river-candle.ts';
import { riverCandleFlame } from '../../shapes/ambient-river-candle-depth.ts';

export default defineEffect({
  id: 'ambient.river-candle',
  title: 'Flickering river candle',
  category: 'ambient',
  use: 'Place at the waterline for a floating votive that rocks with the current and casts a broken reflection downstream.',
  find: {
    en: ['flickering candle on river', 'floating candle', 'water candle reflection', 'bobbing votive', 'candlelight on ripples'],
    zh: ['河面上摇曳的烛光', '漂浮的蜡烛', '水中烛影', '祈愿河灯', '随波起伏的蜡烛'],
  },
  events: ['fire.burn'],
  timing: 'loop', duration: 4, release: 0.56,
  extent: 1.86, extentMax: 2.48,
  kind: 'glow', objects: ['candle'], elemental: true,
  params: {
    width: { default: 0.43, min: 0.3, max: 0.58, about: 'Half-width of the floating wax pillar.' },
    height: { default: 0.57, min: 0.33, max: 0.79, about: 'Height of wax above the water.' },
    flame: { default: 0.65, min: 0.4, max: 0.84, about: 'Height of the flame before it flutters.' },
    flicker: { default: 0.73, min: 0.16, max: 1.15, about: 'How far the tip bends and stretches in a gust.' },
    bob: { default: 0.105, min: 0.026, max: 0.2, about: 'Vertical travel and rocking in the current.' },
    radius: { default: 1.65, min: 1.25, max: 2.15, about: 'Reach of the ripple crests around the candle.' },
    count: { default: 3, min: 2, max: 5, about: 'Number of ripple intervals across the wake.' },
    reflection: { default: 1.36, min: 0.88, max: 1.86, about: 'Length of the reflected light on the water.' },
  },
  variants: {
    stillPond: { about: 'A broad tea light on a still pond with a long clear reflection.',
      speed: 0.68, params: { height: 0.33, width: 0.55, bob: 0.027, flicker: 0.23, reflection: 1.75, count: 2 } },
    rapids: { about: 'A low buffeted candle amid close ripples on faster water.',
      speed: 1.32, params: { bob: 0.19, flicker: 1.12, height: 0.42, count: 5, radius: 2.03, reflection: 0.92 } },
    vigil: { about: 'A tall amber votive with a narrow stem for a nighttime vigil.',
      colors: ['#ffab48', '#b24437', '#ffe6a3', '#fff9da'], params: { width: 0.31, height: 0.76, flame: 0.79, radius: 1.32 } },
  },
  build(fx) {
    const { width, height, flame, flicker, bob, radius, count, reflection } = fx.p as
      Record<'width' | 'height' | 'flame' | 'flicker' | 'bob' | 'radius' | 'count' | 'reflection', number>;
    const phase = fx.rand.int(100000) * Math.PI / 50000;
    const move = fx.reduced ? 0.15 : 1;
    const k = Math.sqrt(fx.intensity);
    const angle = (u: number) => 2 * Math.PI * u;
    const wave = (u: number) => Math.sin(2 * angle(u) + phase);
    const pos = (u: number): [number, number] => [
      k * move * (0.08 + bob) * Math.sin(angle(u) + phase),
      k * move * bob * (wave(u) + 0.23 * Math.sin(5 * angle(u) - phase)),
    ];
    const rock = (u: number) => move * bob * 0.84 * Math.cos(2 * angle(u) + phase);
    const pulse = (u: number) => move * flicker * (0.15 * Math.sin(11 * angle(u) + phase)
      + 0.085 * Math.cos(17 * angle(u) - phase) + 0.045 * Math.sin(23 * angle(u)));
    const bend = (u: number) => move * flicker * (0.19 * Math.sin(4 * angle(u) + phase)
      + 0.095 * Math.sin(9 * angle(u) - phase) + 0.052 * Math.cos(15 * angle(u)));
    const close = { size: (u: number) => Math.max(0, 1 - 1.43 * u) ** 2 };
    const base = height + 0.122;
    const reach = base + flame * (1.07 + 0.29 * flicker);
    const length = reflection * (1.04 + 0.14 * flicker);
    const pillar = Math.max(height + 0.22, width + 0.03);
    // The flame volume box and its centred 2D fallback pivot on the middle of the flame above the waterline,
    // while the drawn flame stays exactly where it was: the two positions follow the rocking of the candle.
    const mid = base + flame * 0.5;
    const flameAt = (u: number): [number, number, number] => {
      const [x, y] = pos(u);
      const r = rock(u);
      return [x - Math.sin(r) * mid * k, y + Math.cos(r) * mid * k, 0];
    };
    fx.shape(riverWake, {
      name: 'ripples', space: 'ground', pos, size: radius * k, close,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.24,
      p: { phase, motion: move, count },
    });
    fx.shape(riverMirror, {
      name: 'reflection', space: 'ground', pos, size: length * k, close,
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0.42,
      p: { phase, motion: move, span: u => reflection * (1 + 0.46 * pulse(u)) / length,
        lean: u => (0.5 * bend(u) - rock(u) * base) / length, width: width / length, seam: base / (base + flame) },
    });
    // The water hides the submerged section. Vary the exposed height around the
    // waterline while the top and wick follow the full vertical excursion.
    const drift = (u: number) => pos(u)[0];
    const tilt = (u: number) => -rock(u);
    const wax = { name: 'candle', close, tilt, radius: drift, emissive: 0, rim: 0.18 } as const;
    const exposed = (u: number) => k + pos(u)[1] / (height + width);
    fx.mesh({ ...wax, size: exposed, color: 'primary', color2: 'secondary', color3: 'core',
      geometry: { kind: 'lathe', segments: 32, profile: [
        [width * 0.94, -0.09 * pillar], [width, -0.02 * pillar], [width, height - 0.06 * pillar],
        [0.96 * width, height], [0.78 * width, height + 0.018 * pillar],
      ] },
      fallback: { shape: riverWax, spec: { name: 'candle', pos, rot: rock, size: pillar * k, close,
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
        p: { height: height / pillar, width: width / pillar } } },
    });
    const waxAt = (u: number): [number, number, number] => [drift(u), pos(u)[1], 0];
    fx.shape(riverWax, {
      name: 'candle', pos: waxAt, facing: 'upright', rot: rock, size: pillar * k, close,
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { height: height / pillar, width: width / pillar, glaze: 1 },
    });
    fx.ribbon({ name: 'candle', color: 'secondary', glow: 0, width: 0.055 * pillar * k,
      close: { ...close, alpha: close.size },
      segments: 8, taper: s => 1 - 0.24 * s,
      path: (s, u) => {
        const r = rock(u), [x, y] = pos(u);
        const root = height * exposed(u);
        const up = root + s * (base * k + y - root);
        const bend = -0.018 * pillar * k * Math.sin(2.65 * s);
        return [x - up * Math.sin(r) + bend, up * Math.cos(r), 0.012 * k * s];
      },
    });
    // The flame is an upright fire volume puffed with noise, with the same wick flame drawn on the waterline
    // plane as its 2D fallback. Its box is framed 0.24 x 0.42 of the old quad around the flame's middle.
    fx.volume({
      name: 'flame', material: 'fire', fallback: riverCandleFlame, pos: flameAt, rot: rock,
      size: [0.24 * reach * k, 0.42 * reach * k], close,
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.3,
      thickness: 0.85, density: 1, turbulence: 0.35, flow: 0.7,
      p: { base: base / reach, length: u => flame * (1 + pulse(u)) / reach,
        lean: u => bend(u) / reach, width: u => (0.087 + 0.142 * flame) * (1 - 0.42 * pulse(u)) / reach,
        sx: 0.24, sy: 0.42, gy: mid / reach },
    });
    // The glow pool on the water and the lit candle: a short warm light at the flame, breathing with the flicker.
    fx.light({
      name: 'flame', color: 'accent', pos: [0, mid * k], radius: 3.0 * k,
      intensity: u => k * (1.3 + 0.9 * pulse(u)),
    });
    fx.sound('rain', { loop: true, volume: 0.09 });
  },
});
