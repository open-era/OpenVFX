import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { shockLens } from '../../shapes/lens.ts';

const params = {
  radius: { default: 2, min: 1.35, max: 2.8, about: 'Reach of the projected scanlines on either side of the touch.' },
  lines: { default: 15, min: 9, max: 21, about: 'Number of scanlines running through the ripple.' },
  bend: { default: 0.105, min: 0.045, max: 0.16, about: 'How far the passing wave pushes the picture out of alignment.' },
  width: { default: 0.042, min: 0.027, max: 0.064, about: 'Thickness of the bright wave front relative to its reach.' },
  travel: { default: 0.66, min: 0.51, max: 0.76, about: 'Seconds for the first wave to cross the projection.' },
  print: { default: 0.23, min: 0.16, max: 0.32, about: 'Size of the fingertip impression relative to the projection.' },
  spacing: { default: 0.125, min: 0.08, max: 0.17, about: 'Seconds between the leading ripple and its echo.' },
};

function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

const tau = 2 * Math.PI;
const buildTouch = (calm: boolean) => function build(fx: Fx<keyof typeof params>) {
  const { radius, lines, bend, width, travel, print, spacing } = fx.p as Record<keyof typeof params, number>;
  const r = radius * Math.sqrt(fx.intensity);
  const roll = fx.rand.range(-0.44, 0.44);
  const phase = fx.rand.range(0, tau);
  const flat = fx.look.solid > 0;
  const front = (u: number) => calm ? 0.63 + 0.06 * u : 0.075 + 0.86 * u * (1.6 - 0.6 * u);
  const depth = bend * (calm ? 0.32 : 1);
  const dur = travel + spacing;
  const rows = Math.round(lines);

  // The lens samples the game image. The projected raster carries the same wave without it.
  if (!calm) fx.post(shockLens, {
    name: 'ripple', anchored: true, fallback: 'none', dur: travel,
    p: { start: r * front(0), end: r * front(1), width: 0.21 * r, strength: 1.6 * depth * r },
  });
  for (let i = 0; i < rows; i++) {
    const y = 1.46 * ((i + 0.5) / rows - 0.5);
    const span = Math.sqrt(1 - y * y) * fx.rand.range(0.83, 1);
    const skew = fx.rand.range(-0.046, 0.046);
    const weight = r * (flat ? 0.046 : 0.039) * Math.sqrt(15 / rows) * fx.rand.range(0.85, 1.13);
    const path = (s: number, u: number): [number, number, number] => {
      const x = (2 * s - 1) * span + skew;
      const d = Math.hypot(x, y) - front(Math.min(1, u * dur / travel));
      const wave = depth * Math.exp(-10 * d * d) * Math.cos(13 * d) * smooth((1 - u) / 0.32);
      return [r * (x + wave * x), r * (y + wave * (0.84 + 0.32 * y)), r * wave * 1.55];
    };
    const wake = (u: number) => smooth((u - 0.13 * Math.abs(y)) / 0.18) * smooth((0.94 - u) / 0.42);
    fx.ribbon({
      name: 'scanlines', dur, path, segments: 14, head: 1, tail: 0,
      taper: s => smooth(s / 0.19) * smooth((1 - s) / 0.19)
        * (0.1 + 0.9 * smooth((Math.hypot((2 * s - 1) * span + skew, y) / print - 0.68) / 0.58)),
      width: u => weight * wake(u),
      color: i % 3 === 0 ? ['secondary', 'primary', 'secondary'] : ['secondary', 'accent', 'secondary'],
      glow: 0.26, alpha: flat ? 1 : 0.68,
    });
  }

  // Separate the leading rim into illuminated sectors, with a counter-rotating echo.
  for (let j = 0; j < 2; j++) {
    const n = j ? 3 : 4;
    for (let i = 0; i < n; i++) {
      const a = phase + tau * (i + 0.44 * j) / n;
      const arc = tau / n * fx.rand.range(0.76, 0.97);
      fx.ribbon({
        name: j ? 'echo' : 'ripple', at: j * spacing, dur: travel, segments: j ? 12 : 10,
        path: (s, u): [number, number, number] => {
          const angle = a + arc * s + (calm ? 0 : (j ? -0.52 : 0.38) * u);
          const reach = r * front(u) * (j ? (calm ? 0.65 : 0.9) : 1);
          const env = smooth((1 - u) / 0.32);
          const z = j ? -r * (0.04 + 0.65 * depth * env) : r * (0.03 + 1.55 * depth * env);
          return [reach * Math.cos(angle), reach * Math.sin(angle), z];
        },
        head: 1, tail: u => smooth((u - 0.65) / 0.34),
        taper: s => 0.42 + 0.58 * Math.sin(Math.PI * s),
        width: u => r * width * (j ? 1.06 : 1.65) * smooth(u / 0.11) * smooth((1 - u) / 0.44),
        color: j ? ['secondary', 'accent', 'secondary'] : ['primary', 'core', 'primary'], glow: 0.82,
      });
    }
  }

  // Open ridges curl around an off-centre whorl like the pad of a finger.
  for (let i = 0; i < 5; i++) {
    const a = -1.23 + 0.26 * i;
    const scale = 0.16 + 0.206 * i;
    fx.ribbon({
      name: 'fingerprint', dur: dur * 0.89, segments: 17,
      path: (s, u): [number, number, number] => {
        const t = a + s * (5.56 - 0.29 * i);
        const x = 0.76 * scale * Math.cos(t) + 0.12 * Math.sin(2 * t) * scale;
        const y = scale * Math.sin(t) + 0.13 - 0.035 * i;
        const size = r * print * (calm ? 1 : 0.75 + 0.25 * smooth(u / 0.28));
        const dome = r * (0.06 + 0.055 * (1 - Math.min(1, scale)));
        return [size * (x - y * roll), size * (y + x * roll), dome];
      },
      head: u => calm ? 1 : 0.48 + 0.52 * smooth(u / 0.26), tail: u => smooth((u - 0.43 - i * 0.04) / 0.4),
      width: u => r * print * 0.117 * smooth((1 - u) / 0.39), taper: s => 0.65 + 0.35 * Math.sin(Math.PI * s),
      color: ['accent', 'core', 'primary'], glow: 0.63,
    });
  }
  fx.sound('sweep', { volume: 0.32, pitch: 1.45 });
};

export default defineEffect({
  id: 'tech.hologram-touch', title: 'Hologram touch ripple', category: 'tech',
  use: 'Play at a fingertip on a holographic display to send a pair of ripples through its scanlines.',
  find: {
    en: ['rippling hologram touch distortion', 'holographic touchscreen', 'fingerprint ripple', 'scanline refraction', 'tap projection', 'hologram interference'],
    zh: ['全息触摸波纹', '全息投影扭曲', '指纹扫描', '触屏涟漪', '扫描线变形'],
  },
  events: ['ui.select', 'ui.confirm'], timing: 'once', duration: 1, extent: 2.2, extentMax: 3.1,
  kind: 'rings', objects: [], needs: ['scene-image'], params,
  variants: {
    keypad: { about: 'A tight, fast tap for a small projected key.', scale: 0.72, params: { travel: 0.51, lines: 9, print: 0.31, spacing: 0.08 } },
    breach: { about: 'A heavy amber pulse buckles the display when access is refused.', colors: ['#ff8a23', '#e42a40', '#ffde76'], params: { bend: 0.16, width: 0.062, spacing: 0.17 } },
    glass: { about: 'A fine blue raster and slow, narrow rings for a glass control panel.', colors: ['#53ecff', '#365af4', '#91afff'], params: { lines: 20, travel: 0.76, width: 0.029, bend: 0.05 }, parts: { fingerprint: { off: true } } },
    crystal: { about: 'A bright prismatic crystal ripple: dense sharp facets, a narrow luminous wave and a cool violet-ice glint from the touch.', colors: ['#a9f2ff', '#6f5cff', '#ff9de8'], params: { lines: 21, bend: 0.14, width: 0.029, travel: 0.72, spacing: 0.11, print: 0.19 }, parts: { scanlines: { brightness: 1.2 }, ripple: { glow: 1.3 }, echo: { brightness: 1.1, glow: 1.15 }, fingerprint: { brightness: 1.12 } } },
    gust: { about: 'A fast, wide mint-green gust sweeps a heavy wave through the hologram scanlines like wind tearing across a projected billboard.', colors: ['#8cffc2', '#2ae0b0', '#f2fff4'], stretch: [1.8, 0.86], params: { bend: 0.16, radius: 2.3, lines: 21, travel: 0.6, spacing: 0.08 }, parts: { ripple: { off: true }, echo: { off: true }, fingerprint: { off: true }, scanlines: { brightness: 1.15, glow: 1.35 } } },
  },
  build: buildTouch(false), reduced: buildTouch(true),
});
