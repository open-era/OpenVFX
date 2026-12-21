import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { spiderCamouflage } from '../../shapes/spider-camouflage.ts';

type Controls = 'copies' | 'size' | 'legs' | 'spread' | 'chroma' | 'linger' | 'masking' | 'motes' | 'flecks';
type Role = 'primary' | 'secondary' | 'accent' | 'core';
const GHOST_ROLES: readonly (readonly [Role, Role, Role])[] = [
  ['accent', 'core', 'secondary'],
  ['primary', 'core', 'accent'],
  ['secondary', 'core', 'primary'],
  ['accent', 'core', 'primary'],
];
const smooth = (t: number): number => ease.smooth(clamp01(t));
const out = (t: number): number => ease.out(clamp01(t));

export default defineEffect({
  id: 'nature.spider-camouflage-ghost',
  title: 'Spider camouflage afterimage',
  category: 'nature',
  use: 'Play on the floor where a spider slips into camouflage: its banded colours peel away as spider-shaped colour ghosts while its markings mottle and sink into the ground.',
  find: {
    en: ['spider camouflage color afterimage fading', 'fading spider colour ghost', 'spider blending into camouflage', 'spider afterimage colour', 'cryptic spider ghost', 'spider camouflaging on the ground'],
    zh: ['蜘蛛伪装残影', '蜘蛛渐隐彩影', '蜘蛛保护色', '蜘蛛残像消失', '蜘蛛隐身', '变色伪装蜘蛛'],
  },
  events: ['dash', 'enemy.lost'],
  timing: 'once',
  duration: 2,
  extent: 1.58,
  extentMax: 2.32,
  kind: 'echo',
  objects: ['spider'],
  elemental: true,
  params: {
    copies: { default: 3, min: 2, max: 4, about: 'Number of spider-shaped colour ghost copies left behind.' },
    size: { default: 0.96, min: 0.72, max: 1.24, about: 'Half-size of the spider and its ghosts in units.' },
    legs: { default: 1, min: 0.82, max: 1.22, about: 'Reach of the eight legs away from the body.' },
    spread: { default: 0.34, min: 0.16, max: 0.56, about: 'How far the spider skitters and the ghosts fan out in units.' },
    chroma: { default: 0.055, min: 0.02, max: 0.11, about: 'Colour fringe separation inside each ghost in units.' },
    linger: { default: 0.86, min: 0.52, max: 1.2, about: 'Seconds each colour ghost takes to fade away.' },
    masking: { default: 0.85, min: 0.4, max: 1, about: 'How completely the vivid markings sink into mottled camouflage.' },
    motes: { default: 26, min: 10, max: 48, about: 'Rising colour motes shed from the spider.' },
    flecks: { default: 16, min: 6, max: 34, about: 'Camouflage flecks shaken loose as the markings settle.' },
  },
  variants: {
    spectral: {
      about: 'A cold blue spider sheds four long pale ghosts and a thick cloud of glittering colour motes.',
      colors: ['#8ff4ff', '#2f6bff', '#e6ffff', '#ffffff'],
      params: { copies: 4, linger: 1.15, chroma: 0.1, masking: 1, motes: 44, size: 1.02 },
    },
    vivid: {
      about: 'A large amber spider keeps its bold bands while wide warm colour fringes linger across the floor.',
      colors: ['#ff8a2a', '#a82d16', '#ffe86b', '#fff3d6'],
      params: { size: 1.14, legs: 1.2, chroma: 0.1, spread: 0.5, masking: 0.45, flecks: 30 },
    },
    hidden: {
      about: 'A small mossy spider sinks into camouflage at once, leaving only two brief faint ghosts.',
      colors: ['#7fae6b', '#3b4a35', '#c9cf8f', '#f2f7dd'],
      params: { size: 0.8, spread: 0.2, copies: 2, linger: 0.6, masking: 1, motes: 14, flecks: 8 },
    },
    chromatic: {
      about: 'A magenta spider with the widest colour split stretches four violet and yellow ghosts far across the ground.',
      colors: ['#ff2d95', '#6a1b9a', '#fff36b', '#ffe6f4'],
      params: { copies: 4, chroma: 0.11, linger: 1.05, masking: 0.7, spread: 0.46 },
      speed: 1.12,
    },
  },
  build(fx) {
    const { copies, size, legs, spread, chroma, linger, masking, motes, flecks } = fx.p as Record<Controls, number>;
    const calm = fx.reduced === true;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const r = size * k;
    const D = fx.duration;
    const n = Math.max(2, Math.round(calm ? Math.min(copies, 2) : copies));
    const salt = fx.rand.next();
    const gait0 = fx.rand.angle();
    const angle = fx.rand.angle();
    const bend = fx.rand.sign();
    const travel = spread * k * 2.0;
    const walkDur = 0.62;
    const progress = (t: number): number => calm ? 0.5 : ease.outCubic(clamp01(t / walkDur));
    const spiderX = (t: number): number => travel * (progress(t) - 0.5);
    const spiderY = (t: number): number => bend * 0.075 * r * Math.sin(Math.PI * progress(t));
    const gait = (t: number): number => gait0 + (calm ? 0 : 12 * progress(t));
    const walking = (t: number): number => calm ? 0 : 1 - smooth((t - walkDur) / 0.24);
    const spiderFade = (t: number): number =>
      out(t / 0.1) * (1 - 0.45 * smooth((t - 0.9) / 0.7)) * (1 - smooth((t - (D - 0.58)) / 0.5));

    // Contact shadow under the spider: a contact mark on the floor, part of the spider object.
    fx.shape(disc, {
      name: 'spider', space: 'ground', dur: D,
      pos: u => [spiderX(u * D) - 0.06 * r, spiderY(u * D) + 0.05 * r],
      size: [u => r * 1.0 * spiderFade(u * D), u => r * 0.7 * spiderFade(u * D)],
      color: 'dark', color2: 'dark', alpha: 0.46, glow: 0,
      p: { radius: 0.9, hole: -0.1, bloom: 0 },
    });

    // Colour ghost copies: each keeps the pose and place the spider had when it peeled off.
    const sep = clamp01(chroma / r) * 1.6;
    for (let i = 0; i < n; i++) {
      const s = n > 1 ? i / (n - 1) : 0.5;
      // Births are spread evenly along the skitter, inverting the ease-out of the spider's path.
      const at = calm ? 0 : walkDur * (1 - Math.cbrt(1 - s));
      const life = Math.max(0.2, Math.min(linger, D - at - 0.02));
      const lane = i - (n - 1) / 2;
      const side = bend * lane;
      const bx = spiderX(at) - 0.06 * r;
      const by = spiderY(at) + side * spread * k * 0.55;
      const driftX = -spread * k * 0.12;
      const driftY = lane === 0 ? 0 : Math.sign(side) * spread * k * 0.35;
      const roles = GHOST_ROLES[i % GHOST_ROLES.length] as readonly [Role, Role, Role];
      const stride = gait(at);
      const walk = walking(at);
      fx.shape(spiderCamouflage, {
        name: 'ghosts', space: 'ground', at, dur: life,
        pos: u => [bx + driftX * ease.outCubic(u), by + driftY * ease.outCubic(u)],
        size: u => r * (flat ? 0.94 * (1 - 0.1 * u) : 0.94 + 0.12 * out(u)),
        color: roles[0], color2: roles[1], color3: roles[2],
        alpha: keys([0, 0], [0.1, 1], [0.5, 0.78], [1, 0]),
        glow: 0.22,
        p: { mode: 1, splay: legs, stride, walk, camouflage: 0, split: u => sep * (0.55 + 0.45 * out(u)), angle, salt },
      });
    }

    // The spider itself: steps along the floor, then its vivid bands sink into cryptic mottling.
    fx.shape(spiderCamouflage, {
      name: 'spider', space: 'ground', dur: D,
      pos: u => [spiderX(u * D), spiderY(u * D)],
      size: r,
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: u => spiderFade(u * D),
      glow: 0.05,
      p: {
        mode: 0, splay: legs, stride: u => gait(u * D), walk: u => walking(u * D),
        camouflage: u => masking * smooth((u * D - 0.18) / 1.15),
        split: 0, angle, salt,
      },
    });

    // Rising colour motes in a volume above the spider (from3d).
    const moteCount = Math.round(motes * fx.intensity * (calm ? 0.5 : 1));
    if (moteCount > 0) {
      fx.field({
        name: 'motes', sprite: 'mote', at: 0.16, emit: 0.9,
        count: moteCount, life: [0.5, 0.88],
        from3d: { shape: 'sphere', r: 0.34 * r, at: [0, 0.14 * r, 0] },
        speed: [0.22 * r, 0.95 * r],
        gravity: -0.34, gravityZ: 0.1, drag: 1.3, dragZ: 1.4,
        size: [0.038 * k, 0.078 * k],
        sizeOver: u => 0.75 + 0.5 * u,
        alphaOver: keys([0, 0], [0.1, 1], [0.55, 0.8], [1, 0]),
        color: ['core', 'accent', 'primary', 'secondary'],
        glow: 0.85,
        flow: { strength: 0.2, scale: 0.8, scroll: 1.1, z: 0.18 },
      });
    }

    // Camouflage flecks shaken loose as the markings settle, falling back to the floor.
    const fleckCount = Math.round(flecks * fx.intensity * (calm ? 0.5 : 1));
    if (fleckCount > 0) {
      fx.field({
        name: 'flecks', sprite: 'shard', at: 0.3, emit: 0.78,
        count: fleckCount, life: [0.42, 0.76],
        from3d: { shape: 'sphere', r: 0.3 * r, at: [0.02, 0.2 * r, 0] },
        speed: [0.25 * r, 0.8 * r],
        gravity: 1.15, gravityZ: 0.25, drag: 0.5,
        size: [0.03 * k, 0.058 * k], aspect: [1.25, 1.9],
        rot: [0, TAU], spin: [-4, 4],
        alphaOver: keys([0, 0], [0.1, 1], [0.62, 0.85], [1, 0]),
        color: ['primary', 'accent', 'secondary'],
        glow: 0.18,
      });
    }

    fx.sound('whoosh', { at: 0.02, volume: 0.26, pitch: 0.72 });
    fx.sound('shimmer', { at: 0.1, volume: 0.34, pitch: 1.05 });
    fx.sound('pop', { at: D * 0.74, volume: 0.22, pitch: 0.62 });
  },
});
