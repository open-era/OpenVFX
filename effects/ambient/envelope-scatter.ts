import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { foldedMail } from '../../shapes/envelope-draft.ts';

export default defineEffect({
  id: 'ambient.envelope-scatter', category: 'ambient', title: 'Envelopes scattering on the floor',
  use: 'Place at floor level when a dropped bundle of mail fans out, lands corner first and slides to a stop.',
  find: {
    en: ['falling envelopes scattering on floor', 'dropped mail', 'letters flutter down and skid', 'spilled pile of sealed envelopes'],
    zh: ['信封飘落散落一地', '一叠信件掉在地上', '信封落地滑开', '邮件散落'],
  },
  events: ['item.drop'], kind: 'debris', objects: [], elemental: true,
  timing: 'once', duration: 2.75, extent: 2.55, extentMax: 3.4, center: [0, 1.36],
  params: {
    count: { default: 6, min: 3, max: 9, about: 'Number of letters released from the bundle.' },
    size: { default: 0.53, min: 0.38, max: 0.69, about: 'Half width of the paper before foreshortening.' },
    height: { default: 3.07, min: 2.1, max: 3.8, about: 'Drop height in units above the floor.' },
    spread: { default: 1.74, min: 1.05, max: 2.31, about: 'Distance to the outermost letter after sliding.' },
    stagger: { default: 0.83, min: 0.38, max: 1.05, about: 'Seconds between the leading and trailing letters.' },
    flutter: { default: 0.72, min: 0.14, max: 1, about: 'Sideways sway, pitch and flex of the paper in flight.' },
    skid: { default: 0.34, min: 0.12, max: 0.57, about: 'Share of the outward travel covered after impact.' },
    seal: { default: 0.16, min: 0.08, max: 0.23, about: 'Size of the seal relative to its envelope.' },
  },
  variants: {
    loveLetters: { about: 'Three oversized rose envelopes drift apart slowly under heavy seals.',
      colors: ['#ffb7c6', '#992652', '#ff7365', '#fff2db'], speed: 0.82,
      params: { count: 3, size: 0.68, spread: 1.38, seal: 0.225, flutter: 0.38 } },
    avalanche: { about: 'A dense shower of small letters drops in quick succession and skates wide.',
      params: { count: 9, size: 0.41, spread: 2.28, stagger: 0.49, skid: 0.54 }, speed: 1.2 },
    invitations: { about: 'A short drop leaves a close heap of cream and gold invitations with blue folds.',
      colors: ['#fceac7', '#345278', '#e49e32', '#fff7e6'],
      params: { count: 5, spread: 1.07, height: 2.14, flutter: 0.2, skid: 0.13, stagger: 1.04 } },
    fabricScraps: { about: 'Several small cloth offcuts in sage, dusty rose and plum twist down in a slow scatter and settle softly on the floor.',
      colors: ['#9db7a5', '#4f3d5c', '#d18b7f', '#f4ebd8'], speed: 0.88,
      params: { count: 9, size: 0.44, height: 2.85, spread: 2.08, stagger: 0.92, flutter: 1, skid: 0.16, seal: 0.08 } },
    flutteringCard: { about: 'A single pale card flutters down slowly and settles flat on the floor.',
      colors: ['#f4e9d0', '#e2d2b0', '#b8563f', '#fffaf0'], speed: 0.64,
      params: { count: 3, size: 0.65, height: 3.4, spread: 1.05, stagger: 0.38, flutter: 1, skid: 0.12, seal: 0.08 },
      parts: { envelopes: { off: true }, scuffs: { off: true }, shadows: { off: true } } },
  },
  build(fx) {
    const { count, size, height, spread, stagger, flutter, skid, seal } = fx.p as Record<
      'count' | 'size' | 'height' | 'spread' | 'stagger' | 'flutter' | 'skid' | 'seal', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const n = Math.max(3, Math.min(9, Math.round(count * k * (calm ? 0.64 : 1))));
    const floor = fx.look.floor;
    const motion = calm ? 0.22 : 1;
    const gravity = fx.look.gravity;
    const side = fx.rand.sign();
    const papers = Array.from({ length: n }, (_, i) => {
      // Deal alternately to either side, keeping the last drop near the centre.
      const index = i % 2 === 0 ? i / 2 : n - (i + 1) / 2;
      const lane = side * (2 * index / (n - 1) - 1);
      const depth = (index % 2 ? -0.25 : 0.27) + fx.rand.range(-0.18, 0.18);
      const base = floor ? floor.y + Math.max(0, depth) : depth;
      const r = size * k * fx.rand.range(0.93, 1.07) * (depth < 0 ? 1.07 : 0.94);
      const start = stagger * i / (n - 1);
      const dur = fx.duration - start - 0.09 - fx.rand.range(0, 0.16);
      const phase = fx.rand.angle();
      const angle = fx.rand.range(-0.33, 0.33);
      const lean = fx.rand.range(-0.7, 0.7);
      const drop = (height * fx.rand.range(0.91, 1.03) - depth) * (calm ? 0.29 : 1);
      const fall = Math.sqrt(2 * drop / (7.8 * (calm ? 0.29 : 1))) * fx.rand.range(0.94, 1.08);
      const hit = gravity > 0 ? fall / Math.sqrt(gravity) : Infinity;
      const slide = skid * motion * (floor ? 1 - floor.friction : 1);
      const xEnd = spread * lane + fx.rand.range(-0.09, 0.09);
      const xHit = xEnd * (1 - slide);
      const xStart = xHit * (1 - 0.68 * motion) + fx.rand.range(-0.36, 0.36) * motion;
      const glide = (t: number) => ease.outCubic(clamp01((t - hit) / 0.42));
      const wave = (t: number) => phase + t * 8.2;
      const swing = (t: number) => motion * flutter * (1 - ease.smooth(clamp01(t / hit)));
      const x = (t: number) => xStart + (xHit - xStart) * Math.min(1, t / hit)
        + 0.46 * swing(t) * Math.sin(wave(t)) + (xEnd - xHit) * glide(t)
        + 0.5 * fx.look.wind * Math.min(t, hit) ** 2;
      const lift = (t: number) => {
        if (t < hit) return drop * (1 - gravity * (t / fall) ** 2);
        const air = 2 * hit * (floor?.bounce ?? 0.16 * motion);
        return drop * gravity / (fall * fall) * (t - hit) * Math.max(0, air - (t - hit));
      };
      const width = (u: number) => r * ease.outCubic(clamp01(u * dur / 0.15)) * ease.smooth(clamp01((1 - u) * dur / 0.46));
      return { i, start, dur, r, base, depth, angle, lean, hit, wave, swing, glide, x, lift, width };
    });
    // The lead pair casts a moving shadow, then the inner letters share a pool of shade.
    for (const { i, start, dur, base, x, lift, width, hit } of papers.slice(0, 3)) {
      const middle = i === 2;
      const shade = (u: number) => width(u) * ease.smooth(clamp01(1 - lift(u * dur) / 1.1));
      fx.shape(disc, { name: 'shadows', at: start, dur,
        pos: u => [middle ? x(u * dur) * 0.32 + 0.34 * fx.look.wind * Math.min(u * dur, hit) ** 2 : x(u * dur),
          middle ? (floor?.y ?? 0) : base - 0.065],
        size: [u => (middle ? 1.5 * spread : 1.34) * shade(u), u => (middle ? 0.62 : 0.32) * shade(u)],
        color: 'secondary', color2: 'secondary', alpha: middle ? 0.26 : 0.48, glow: 0,
        p: { radius: 0.88, hole: -0.1, bloom: 0 } });
    }
    papers.sort((a, b) => b.depth - a.depth);
    for (const { i, start, dur, base, r, angle, lean, hit, wave, swing, glide, x, lift, width } of papers) {
      if (i < 2 && hit + 0.26 < dur && !calm) {
        for (const dir of [-1, 1]) {
          fx.ribbon({ name: 'scuffs', at: start + hit, dur: 0.26, segments: 6,
            path: (s, u) => [x(hit) + dir * r * (0.73 + (0.29 + skid) * (1.1 * s + u)), base + r * (0.06 + 0.4 * s * (2 - s))],
            head: ease.out, tail: ease.in, width: u => 0.18 * r * Math.sin(Math.PI * u),
            taper: s => 1 - s * 0.76, color: ['primary', 'accent'], glow: 0 });
        }
      }
      const flat = (t: number) => ease.smooth(clamp01((t - hit + 0.15) / 0.23));
      const plain = i % 3 === 1 || i % 6 === 5;
      fx.shape(foldedMail, { name: plain ? 'letters' : 'envelopes', at: start, dur,
        pos: u => [x(u * dur), base + lift(u * dur)],
        size: [u => 1.2 * width(u), u => 1.2 * width(u) * (1 - 0.25 * flat(u * dur)
          - 0.6 * swing(u * dur) * Math.sin(wave(u * dur)) ** 4)],
        rot: u => angle + motion * lean * (1 - glide(u * dur)) + 0.76 * swing(u * dur) * Math.cos(wave(u * dur)),
        color: plain ? 'primary' : 'accent', color2: 'secondary', color3: 'core', glow: 0,
        p: { seal, bow: u => 0.14 * swing(u * dur) * Math.cos(wave(u * dur)) } });
    }
    fx.sound('whoosh', { volume: 0.24, pitch: 1.3 });
    for (const { i, hit, start } of papers) {
      if (i % 2 === 0 && start + hit < fx.duration) fx.sound('hit', { at: start + hit, volume: 0.065, pitch: 1.8 });
    }
  },
});
