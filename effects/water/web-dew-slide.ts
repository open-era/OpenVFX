import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import type { Vec2 } from '../../core/types.ts';
import { dewLens, dewStar, dewSurface } from '../../shapes/water-web-dew-slide.ts';

type Control = 'span' | 'count' | 'radius' | 'slide' | 'sag' | 'thread' | 'sparkle' | 'tiles' | 'wake';
const smooth = (x: number) => ease.smooth(clamp01(x));

function dew(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { span, count, radius, slide, sag, thread, sparkle, tiles, wake } = fx.p as Record<Control, number>;
    const scale = Math.sqrt(fx.intensity);
    const w = span * scale;
    const tiled = tiles > 0.5;
    const turn = fx.rand.range(-0.14, 0.14);
    const mirror = fx.rand.range(0, 1) > 0.5 ? 1 : -1;
    const n = Math.min(5, Math.max(1, Math.round(count * scale)));
    const reveal = (u: number) => smooth(u / 0.13) * smooth((0.97 - u) / 0.17);
    fx.shape(dewSurface, {
      name: 'surface', size: w, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      alpha: u => fx.look.solid > 0 ? (u >= 0.97 ? 0 : 1) : reveal(u),
      p: { sag, thread, turn, tiles, reveal },
    });

    const gravity = fx.look.gravity - fx.look.lift * 0.035;
    const floor = fx.look.floor;
    const wind = Math.tanh(fx.look.wind * 0.065);
    for (let i = 0; i < n; i++) {
      const lane = Math.ceil(i / 2) * (i % 2 ? -1 : 1) * mirror;
      const a = turn + lane * Math.PI / 6;
      const lead = i === 0;
      const r = radius * w * (lead ? 1 : fx.rand.range(0.61, 0.84));
      const at = 0.32 + i * 0.085 + fx.rand.range(0, 0.055);
      const dur = slide * (lead ? 1 : fx.rand.range(0.76, 0.94));
      const phase = fx.rand.range(0.02, 0.18);
      const start = tiled ? fx.rand.range(-0.72, -0.35) : lead ? -0.62 : fx.rand.range(0.20, 0.32);
      const end = tiled ? fx.rand.range(0.58, 0.74) : 0.79 + 0.065 * Math.cos(a);
      const drive = gravity * (tiled ? 1 : Math.cos(a)) + (tiled ? 0 : wind * Math.sin(a) * 0.67);
      const travel = Math.min(1, Math.abs(drive) * 1.65) * (calm ? 0.25 : 1);
      const tileX = lane * 0.32 + fx.rand.range(-0.085, 0.085);
      const path = (s: number): Vec2 => {
        const f = drive < 0 ? 1 - travel * s : travel * s;
        const v = start + (end - start) * f;
        const x = tiled ? tileX + 0.055 * wind * f : Math.sin(a) * v;
        const y = tiled ? -v : 0.10 - Math.cos(a) * v;
        const top = w * (tiled ? -start : 0.10 - Math.cos(a) * start);
        return [w * x, floor && top >= floor.y ? Math.max(floor.y, w * y) : w * y];
      };
      // Cling at a junction, then slip again, keeping lens, reflection and wet thread together.
      const slip = (u: number) => 0.39 * smooth((u - 0.06) / 0.36) + 0.61 * smooth((u - 0.43) / 0.44);
      const pos = (u: number) => path(slip(u));
      const swell = (u: number) => r * smooth(u / 0.14) * smooth((1 - u) / 0.14);
      const pull = (u: number) => travel * (slip(u + 0.065) - slip(u - 0.065));
      fx.ribbon({
        name: 'wake', at, dur, segments: 12, path: s => path(s),
        head: slip, tail: u => slip(u - 0.20), width: u => swell(u) * wake,
        taper: s => 0.28 + 0.72 * s, color: ['secondary', 'accent', 'primary'], glow: 0.15,
      });
      fx.shape(dewLens, {
        name: 'drops', at, dur, pos, rot: tiled ? 0 : a,
        size: [u => 1.52 * swell(u) * (1 - 0.35 * pull(u)), u => 1.52 * swell(u) * (1.04 + pull(u))],
        p: { pull: u => 0.12 + 1.9 * pull(u), roll: u => 0.14 * Math.sin(9 * slip(u)) },
        color: fx.look.theme.pixel > 0 ? 'accent' : 'primary', color2: 'secondary', color3: 'core', glow: 0.02,
      });
      const twinkle = (u: number) => {
        const wave = Math.cos((u - phase + i * 0.17) * Math.PI * 4);
        return calm ? 0.48 : 0.21 + 0.79 * Math.pow(0.5 - 0.5 * wave, 2.5);
      };
      fx.shape(dewStar, {
        name: 'glints', at, dur, pos: u => {
          const [x, y] = pos(u);
          return [x - 0.38 * swell(u), y + 0.49 * swell(u)];
        },
        size: u => sparkle * swell(u) * twinkle(u), rot: u => 0.15 + 0.6 * slip(u),
        color: 'core', color2: 'accent', glow: 0.65,
      });
      fx.sound('pop', { at: at + dur * 0.43, pitch: 1.35 + phase * 1.6, volume: 0.12 / Math.sqrt(n) });
    }
  };
}

export default defineEffect({
  id: 'water.web-dew-slide', category: 'water', title: 'Glittering dew sliding down a web',
  use: 'Place at the centre of a spiderweb to show morning dew slipping down the silk and catching the light.',
  find: {
    en: ['glittering dew sliding down web', 'water beads on spider silk', 'sparkling cobweb droplets', 'dew running down spiderweb'],
    zh: ['露珠沿蛛网滑落', '蜘蛛网上闪亮的露水', '蛛丝水珠下滑'],
  },
  kind: 'drops', objects: ['surface'], events: ['water.splash'], elemental: true,
  timing: 'once', duration: 3, extent: 2.05, extentMax: 2.55,
  params: {
    span: { default: 2, min: 1.4, max: 2.5, about: 'Half width of the wet surface and its paths.' },
    count: { default: 3, min: 1, max: 5, about: 'Number of dew drops following separate runs.' },
    radius: { default: 0.127, min: 0.075, max: 0.15, about: 'Size of the lead bead relative to the surface.' },
    slide: { default: 1.96, min: 1.15, max: 2.1, about: 'Seconds for the leading bead to run down its thread.' },
    sag: { default: 0.115, min: 0.045, max: 0.21, about: 'How deeply the web bows between spokes.' },
    thread: { default: 0.014, min: 0.009, max: 0.028, about: 'Thickness of the silk as a fraction of the span.' },
    sparkle: { default: 1.62, min: 0.72, max: 2.1, about: 'Length of the glint rays in bead radii.' },
    tiles: { default: 0, min: 0, max: 1, about: 'Above half use glazed tiles; 0 keeps the silk web.' },
    wake: { default: 0.33, min: 0.15, max: 0.74, about: 'Width of the wet trace behind each drop.' },
  },
  variants: {
    tiles: { about: 'Dew runs down a wall of blue glazed tiles.', params: { tiles: 1, count: 5, wake: 0.55 }, colors: ['#63cfff', '#174667', '#89e9ff', '#f1ffff'] },
    sunrise: { about: 'One large slow drop glitters on a golden web at dawn.', params: { count: 1, radius: 0.15, slide: 2.1, sag: 0.18 }, colors: ['#ffbf62', '#b55a33', '#ffe987', '#fff9d6'] },
    mist: { about: 'Tiny quick droplets scatter along fine silver threads.', params: { count: 5, radius: 0.08, slide: 1.28, thread: 0.01, sparkle: 1.1 }, colors: ['#a6eee8', '#5983ac', '#daf4f9'] },
    lanterns: {
      about: 'Amber lantern lights glow and dim one by one along the dark web strands.',
      params: { count: 5, radius: 0.15, slide: 2.1, sag: 0.16, thread: 0.016, wake: 0.42 },
      colors: ['#ffd76b', '#c96a1e', '#fff4c7', '#fffbe8'],
      parts: {
        surface: { colors: { primary: '#7a4a24', secondary: '#20140d', accent: '#a86a30' } },
        glints: { off: true },
      },
    },
  },
  build: dew(false), reduced: dew(true),
});
