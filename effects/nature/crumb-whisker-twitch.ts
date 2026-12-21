import { clamp01, defineEffect, ease, type Fx, type Vec3 } from '../../core/index.ts';
import { sniffNose, whiskerPads } from '../../shapes/crumb-whisker-twitch.ts';

type Chip = { x: number; y: number; vx: number; vy: number; turn: number; spin: number; r: number; born: number };
type Skip = { bite: Chip; crumbs: Chip[]; hops: number };

/** A plate normal in effect axes: right, up, toward the viewer. */
function plateFace(yaw: number, pitch: number): Vec3 {
  const c = Math.cos(pitch);
  return [Math.sin(yaw) * c, Math.sin(pitch), Math.cos(yaw) * c];
}

function build(fx: Fx) {
  const { count, length, spread, twitch, tempo, radius, bounce, grains } = fx.p as
    Record<'count' | 'length' | 'spread' | 'twitch' | 'tempo' | 'radius' | 'bounce' | 'grains', number>;
  const calm = fx.reduced;
  const k = Math.sqrt(fx.intensity);
  const reach = calm ? 0.62 : 1;
  const face = (u: number) => ease.outCubic(clamp01(u / 0.15)) * ease.smooth(clamp01((0.94 - u) / 0.22));
  const watch = (u: number) => reach * 0.16 * Math.sin(4.6 * (u - 0.39));
  // A quick sniff travels from the near cheek to the far one, then rings down.
  const flick = (u: number, side: number) => {
    const t = Math.max(0, u * fx.duration - 0.29 - 0.12 * (side + 1));
    return twitch * (calm ? 0.18 : 1) * Math.sin(t * tempo) * Math.exp(-4.2 * t);
  };
  const lift = (u: number) => 1.45 + 0.14 * (flick(u, -1) + flick(u, 1));
  // The snout stands upright in space: the cheek pads sit back, the nose pushes forward, and the whiskers
  // spring from the pad fronts and fan through depth as the sniff shakes them.
  const D = { pads: -0.11, hairs: -0.10, nose: 0.15 };
  fx.shape(whiskerPads, {
    name: 'muzzle', pos: u => [watch(u), lift(u), D.pads], facing: plateFace(0, 0.06),
    size: [u => 0.82 * face(u), u => 0.58 * face(u)],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
  });
  const n = Math.round(count);
  for (const side of [-1, 1]) {
    for (let i = 0; i < n; i++) {
      const row = 2 * i / (n - 1) - 1;
      const span = length * fx.rand.range(0.93, 1.05) * (1 - 0.12 * row * row);
      const curl = fx.rand.range(0.09, 0.2);
      fx.ribbon({
        name: 'whiskers', head: u => ease.smooth(clamp01((0.92 - u) / 0.17)), tail: 0,
        path(s, u) {
          const snap = flick(u - 0.023 * s, side);
          const x = 0.51 + span * s * (1 - 0.07 * Math.abs(snap));
          const y = row * (0.115 + spread * s) + curl * 4 * s * (1 - s) + snap * s * (0.56 + 0.14 * row);
          const z = D.hairs + s * (0.32 * row + (curl - 0.145) * 1.1 - 0.04) + 0.12 * s * (1 - s) + 0.12 * snap * s;
          return [watch(u) + side * x * face(u), lift(u) + y * face(u), z * face(u)];
        },
        width: u => (0.09 + 0.023 * fx.look.edge) * face(u) * k, taper: s => 1 - 0.57 * s,
        color: ['secondary', 'primary', 'primary'], glow: 0,
      });
    }
  }
  fx.shape(sniffNose, {
    name: 'nose', pos: u => [watch(u), lift(u) + 0.29 * face(u), D.nose], facing: plateFace(0, 0.2),
    size: [u => 0.34 * face(u), u => 0.255 * face(u)], rot: u => 0.13 * (flick(u, 1) - flick(u, -1)),
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
  });

  // Rotate a crust and a torn, lighter corner together. Chips break loose only on actual contact.
  const r = radius * k;
  const turn = fx.rand.angle();
  const gravity = calm ? 10 : 22;
  const fall = 0.5 * gravity * 0.32 ** 2;
  fx.sim<Skip>({
    name: 'crumb',
    init: () => ({
      bite: { x: -1.68 * reach, y: r + fall, vx: 2.84 * reach, vy: 0, turn, spin: -9 * reach, r, born: 0 },
      crumbs: [], hops: 0,
    }),
    step(skip, dt, t, rng, io) {
      const floor = io.floor?.y ?? 0;
      for (const c of [skip.bite, ...skip.crumbs]) {
        c.vx += io.wind * dt;
        c.vy -= gravity * io.gravity * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.turn += c.spin * dt;
        if (c.y <= floor + c.r && c.vy < 0) {
          c.y = floor + c.r;
          const main = c === skip.bite;
          c.vy *= -(io.floor?.bounce ?? (main ? bounce : 0.32));
          c.vx *= 1 - (io.floor?.friction ?? (main ? 0.08 : 0.4));
          c.spin *= 0.73;
          if (c.vy < 0.5) c.vy = 0;
          if (main && skip.hops++ < 3 && c.vy > 0.6) {
            const amount = Math.round(grains * io.density * io.intensity / skip.hops);
            for (let j = 0; j < amount; j++) {
              skip.crumbs.push({ x: c.x, y: c.y, vx: rng.range(-1.55, 1.3) * reach,
                vy: c.vy * rng.range(0.24, 0.68), turn: rng.angle(), spin: rng.range(-12, 12),
                r: r * rng.range(0.29, 0.48), born: t });
            }
          }
        }
      }
    },
    draw(skip, pen, t) {
      const c = skip.bite;
      const end = ease.smooth(clamp01((1.35 - t) / 0.24));
      const size = c.r * end * ease.outCubic(clamp01(t / 0.1));
      if (size <= 0) return;
      for (const bit of skip.crumbs) {
        const chip = bit.r * end * clamp01(1 - (t - bit.born) / 0.38);
        if (chip > 0) pen.mark({ x: bit.x, y: bit.y, size: chip, sprite: 'square', color: 'accent', rot: bit.turn, glow: 0 });
      }
      const dx = Math.cos(c.turn) * size, dy = Math.sin(c.turn) * size;
      pen.mark({ x: c.x, y: c.y, size, aspect: 1.12, rot: c.turn, sprite: 'disc', color: 'secondary', glow: 0 });
      pen.mark({ x: c.x + 0.47 * dx, y: c.y + 0.47 * dy, size: size * 0.8, rot: c.turn + 0.27,
        sprite: 'disc', color: 'accent', glow: 0 });
      pen.mark({ x: c.x - 0.36 * dx + 0.16 * dy, y: c.y - 0.36 * dy - 0.16 * dx,
        size: size * 0.69, rot: c.turn - 0.46, sprite: 'square', color: 'accent', glow: 0 });
      pen.mark({ x: c.x - 0.32 * dx - 0.54 * dy, y: c.y - 0.32 * dy + 0.54 * dx,
        size: size * 0.5, rot: c.turn, sprite: 'disc', color: 'core', glow: 0 });
    },
  });
  fx.sound('hit', { at: 0.32, pitch: 2.1, volume: 0.2 });
  fx.sound('hit', { at: 0.32 + 0.64 * bounce, pitch: 2.4, volume: 0.12 });
}

export default defineEffect({
  id: 'nature.crumb-whisker-twitch', category: 'nature', title: 'Crumb bounces past twitching whiskers',
  use: 'Place on the floor below a curious nose when a morsel skips by from the left.',
  find: {
    en: ['crumb bounces past twitching whiskers', 'cat muzzle twitch', 'sniffing nose', 'bread crumb skipping', 'mouse whiskers flick'],
    zh: ['面包屑弹过颤动的胡须', '猫咪胡须抖动', '小动物嗅探', '弹跳的食物碎屑'],
  },
  kind: 'figure', objects: ['muzzle', 'nose', 'whiskers'], events: ['hit.light'],
  timing: 'once', duration: 1.5, center: [0, 1], extent: 2.12, extentMax: 2.55,
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Whiskers on each cheek.' },
    length: { default: 1.28, min: 0.8, max: 1.72, about: 'Reach of the longest whisker from its root.' },
    spread: { default: 0.44, min: 0.24, max: 0.68, about: 'How widely the whisker tips fan apart.' },
    twitch: { default: 1.1, min: 0.4, max: 1.55, about: 'Strength of the startled nose and whisker flick.' },
    tempo: { default: 26, min: 15, max: 34, about: 'Angular frequency of the sniff in radians per second.' },
    radius: { default: 0.155, min: 0.105, max: 0.21, about: 'Half width of the tumbling morsel.' },
    bounce: { default: 0.73, min: 0.48, max: 0.83, about: 'Fraction of vertical speed kept at each landing.' },
    grains: { default: 5, min: 2, max: 10, about: 'Flakes knocked loose at the first bounce.' },
  },
  variants: {
    biscuit: { about: 'A big golden biscuit breaks up beneath a ginger muzzle.', colors: ['#f3a252', '#883c24', '#ffca55', '#fff2cf'], params: { radius: 0.21, grains: 10, bounce: 0.53 } },
    skittish: { about: 'A tiny scrap startles a wide fan of rapidly flicking whiskers.', params: { count: 5, spread: 0.65, twitch: 1.55, tempo: 32, radius: 0.11 }, speed: 1.16 },
    sleepy: { about: 'A short pair of whiskers gives a slow, gentle sniff as the crumb rolls by.', params: { count: 2, length: 0.9, twitch: 0.48, tempo: 16, grains: 2 }, speed: 0.78 },
  },
  build, reduced: build,
});
