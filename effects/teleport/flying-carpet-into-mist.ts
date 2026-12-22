import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';
import { carpetBody, carpetPanel, carpetTasselsLeft, carpetTasselsRight, curlingMist } from '../../shapes/flying-carpet-mist.ts';

type Param = 'span' | 'hover' | 'sway' | 'veil' | 'swirl' | 'curl' | 'drift' | 'puffs' | 'motes' | 'erase';

const DURATION = 3.6;
const UP = Math.PI / 2;

export default defineEffect({
  id: 'teleport.flying-carpet-into-mist',
  title: 'Flying carpet into mist',
  category: 'teleport',
  use: 'Place at the vanishing point of a mount or traveller to let a billowing flying carpet unravel and dissolve into drifting mist.',
  find: {
    en: ['flying carpet disappears into mist', 'carpet dissolving into fog', 'magic rug vanishes in mist', 'flying carpet swallowed by mist', 'hovering rug turns to fog'],
    zh: ['飞毯消失在雾中', '飞毯化作薄雾', '魔法地毯消失', '飞毯隐入迷雾'],
  },
  events: ['teleport.out'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  center: [0, 1.3],
  extentMax: 4.1,
  kind: 'fog',
  objects: ['carpet'],
  params: {
    span: { default: 1, min: 0.78, max: 1.26, about: 'Size of the hovering rug and its shadow.' },
    hover: { default: 1.22, min: 0.95, max: 1.62, about: 'Height the rug floats above the floor before it vanishes.' },
    sway: { default: 0.14, min: 0.05, max: 0.26, about: 'How strongly the rug rocks and banks as it billows.' },
    veil: { default: 1, min: 0.72, max: 1.32, about: 'Size of the mist bank that rolls in to swallow the rug.' },
    swirl: { default: 1, min: 0.6, max: 1.4, about: 'Radius of the wisps spiralling around the rug.' },
    curl: { default: 1, min: 0.5, max: 1.4, about: 'How deeply the mist folds into curling eddies.' },
    drift: { default: 1, min: 0.5, max: 1.7, about: 'How fast the mist and loose puffs rise and drift outward.' },
    puffs: { default: 34, min: 12, max: 54, about: 'Number of mist puffs boiling off the rug.' },
    motes: { default: 46, min: 18, max: 80, about: 'Number of loose glints released as the weave unravels.' },
    erase: { default: 0.28, min: 0.1, max: 0.36, about: 'Share of the play before the rug begins to unravel.' },
  },
  variants: {
    dusty: {
      about: 'A wide ochre dust storm billows up and carries the carpet off in dry swirls.',
      colors: ['#e2ad62', '#7a4426', '#fff0cc'],
      params: { veil: 1.24, puffs: 48, drift: 1.45, span: 1.14, curl: 1.3, hover: 1.34 },
      speed: 1.08,
    },
    quietMoon: {
      about: 'Pale cold mist gathers slowly around a high hovering rug and swallows it quietly.',
      colors: ['#a9c9ea', '#2c3b6b', '#f2f8ff'],
      params: { hover: 1.52, veil: 0.9, puffs: 16, motes: 30, swirl: 0.72, drift: 0.72, sway: 0.09 },
      speed: 0.86,
      parts: { motes: { off: true } },
    },
    quickExit: {
      about: 'A quick bright vanish: the rug unravels fast in a small green mist with a swirl of sparks.',
      colors: ['#b6ff7a', '#2c5738', '#f4ffe0'],
      params: { erase: 0.12, puffs: 42, motes: 74, veil: 0.84, span: 0.86, drift: 1.55, swirl: 1.22 },
      speed: 1.36,
    },
    heavyHaze: {
      about: 'A large low carpet slowly drowns in thick, heavy grey haze.',
      colors: ['#cfd3da', '#4b515f', '#ffffff'],
      params: { veil: 1.3, drift: 0.58, hover: 1.02, span: 1.22, curl: 1.36, sway: 0.2, puffs: 52 },
      speed: 0.82,
    },
  },
  build(fx) {
    const { span, hover, sway, veil, swirl, curl, drift, puffs, motes, erase } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const n = fx.intensity;
    const calm = fx.reduced;
    const motion = calm ? 0.38 : 1;
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;

    // ---- Timeline. The rug floats, its weave eats away from the outer edge inward while the mist rolls over it.
    const bodyErase = (u: number) => ease.inOut(clamp01((u - erase) / 0.36));
    const panelErase = (u: number) => ease.inOut(clamp01((u - erase - 0.03) / 0.32));
    const fringeErase = (u: number) => ease.inOut(clamp01((u - erase + 0.02) / 0.28));
    const front = (u: number) => ease.smooth(clamp01((u - 0.04) / 0.42));
    const out = (u: number) => ease.inOut(clamp01((u - 0.66) / 0.34));

    // ---- The rug floats in space: [right, away, height]. It drifts, bobs, rocks and banks.
    const driftX = (u: number) => 0.14 * drift * motion * Math.sin(TAU * 0.5 * u + 0.35) * k;
    const awayY = (u: number) => 0.07 * sway * k * Math.sin(TAU * 0.8 * u + 1.3) * motion;
    const bob = (u: number) => hover + (0.05 + 0.16 * sway) * motion * Math.sin(TAU * 1.05 * u + 0.6)
      + 0.11 * motion * ease.inCubic(clamp01((u - erase) / 0.6));
    const meshPos = (u: number): Vec3 => [driftX(u), awayY(u), bob(u)];
    const meshTilt = (u: number) => sway * motion * (0.72 * Math.sin(TAU * 0.92 * u + 0.4) + 0.38 * Math.sin(TAU * 1.63 * u + 1.7));
    const meshRot = (u: number) => 0.16 * motion * Math.sin(TAU * 0.42 * u + 0.9);
    const meshSize = (u: number) => span * k * (1 + 0.03 * sway * motion * Math.sin(TAU * 1.25 * u + 0.2));

    // ---- Contact shadow on the floor under the hovering rug. It hugs the ground plane and thins away.
    const shadowIn = keys([0, 0.3], [0.1, 1], [0.46, 0.86], [0.76, 0]);
    const shadowSize = keys([0, 0.86], [0.1, 1], [0.72, 0.82], [1, 0.5]);
    fx.shape(disc, {
      name: 'shadow', at: 0, dur: DURATION, space: 'ground',
      pos: (u: number): Vec2 => [driftX(u), awayY(u)],
      size: (u: number) => span * k * 0.94 * (1 - 0.5 * bodyErase(u)) * shadowSize(u),
      color: 'dark', color2: 'dark', glow: 0,
      alpha: (u: number) => shadowIn(u) * (flat ? 0.58 : 0.4),
      p: { radius: 0.82, hole: -0.1, bloom: 0.62 },
    });

    // ---- Wisps of mist spiral around the rug at separate depths, wrapping it before lifting off and closing.
    const phases = [fx.rand.range(0, TAU), fx.rand.range(0, TAU), fx.rand.range(0, TAU)];
    const wispWidth = keys([0, 0], [0.16, 1], [0.62, 0.9], [0.92, 0]);
    const wispHead = keys([0, 0], [0.18, 1]);
    const wispTail = keys([0, 0], [0.22, 0], [0.95, 1]);
    for (let i = 0; i < 3; i += 1) {
      const ph = phases[i]!;
      const tier = i - 1;
      fx.ribbon({
        name: 'swirl', at: 0, dur: DURATION, segments: 32,
        color: ['secondary', 'primary', 'accent'],
        alpha: flat ? 1 : 0.44,
        glow: soft ? 0.3 : 0,
        width: (u: number) => 0.26 * veil * k * wispWidth(u),
        taper: (s: number) => Math.pow(Math.sin(Math.PI * s), 0.72),
        head: wispHead, tail: wispTail,
        path: (s: number, u: number): [number, number, number] => {
          const run = ease.smooth(clamp01((u - 0.05) / 0.88));
          const ang = ph + s * 2.3 + run * (2.4 + 0.4 * tier) * motion;
          const radius = (0.38 + 0.86 * run) * span * swirl * k * (0.84 + 0.15 * i);
          const x = Math.cos(ang) * radius * 1.1 + driftX(u) * 0.6 + (0.08 + 0.5 * sway) * motion * Math.sin(TAU * 0.9 * u + i);
          const y = bob(u) + 0.06 + tier * 0.22 * veil * k
            + (0.12 + 0.4 * run) * veil * k * drift * motion * Math.pow(Math.sin(Math.PI * s), 0.8)
            + (0.08 + 0.4 * sway) * motion * Math.sin(TAU * 1.1 * u + i * 1.3) * (1 - 0.4 * s);
          const z = Math.sin(ang) * radius * 0.6 + tier * 0.16 * veil * k;
          return [x, y, z];
        },
      });
    }

    // ---- The rug itself: a solid rippling sheet with a raised lozenge medallion and tassels at both ends.
    fx.mesh({
      name: 'carpet', at: 0, dur: DURATION, geometry: carpetBody,
      pos: meshPos, rot: meshRot, tilt: meshTilt, size: meshSize, erode: bodyErase,
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.6, emissive: soft ? 0.14 : 0.04, variation: 0, fallback: 'none',
    });
    fx.mesh({
      name: 'carpet', at: 0, dur: DURATION, geometry: carpetPanel,
      pos: meshPos, rot: meshRot, tilt: meshTilt, size: meshSize, erode: panelErase,
      color: 'accent', color2: 'secondary', color3: 'core',
      rim: 0.55, emissive: soft ? 0.2 : 0.06, variation: 0, fallback: 'none',
    });
    fx.mesh({
      name: 'carpet', at: 0, dur: DURATION, geometry: carpetTasselsLeft,
      pos: meshPos, rot: meshRot, tilt: meshTilt, size: meshSize, erode: fringeErase,
      color: 'accent', color2: 'primary', color3: 'core',
      rim: 0.45, emissive: soft ? 0.08 : 0.02, variation: 0, fallback: 'none',
    });
    fx.mesh({
      name: 'carpet', at: 0, dur: DURATION, geometry: carpetTasselsRight,
      pos: meshPos, rot: meshRot, tilt: meshTilt, size: meshSize, erode: fringeErase,
      color: 'accent', color2: 'primary', color3: 'core',
      rim: 0.45, emissive: soft ? 0.08 : 0.02, variation: 0, fallback: 'none',
    });

    // ---- The mist bank rolls over the rug from a wisp to a full cloud, then drifts apart.
    const mistX = (u: number) => (0.12 * drift * motion * (front(u) - 0.42) - 0.04) * k;
    const mistY = (u: number) => hover * 0.96 + 0.1 + 0.22 * drift * motion * front(u) * k;
    const grow = (u: number) => 0.16 + 0.84 * front(u);
    const scroll = (u: number) => u * drift * 1.15 * motion;
    const mistShow = keys([0, 0.22], [0.14, 1], [1, 1]);
    const fadeSize = keys([0, 1], [0.66, 1], [0.9, 0.72], [1, 0]);
    const fadeAlpha = keys([0, 1], [0.82, 1], [1, 0]);
    const density = keys([0, 0.08], [0.12, 0.5], [0.3, 0.95], [0.55, 1.18], [0.82, 0.95], [1, 0.62]);
    fx.shape(curlingMist, {
      name: 'mist', at: 0, dur: DURATION,
      pos: (u: number): Vec3 => [mistX(u) * 1.15, mistY(u) + 0.22 * veil * k, -0.42 * veil * k],
      size: [(u: number) => (0.32 + 1.08 * front(u)) * 1.24 * veil * k * fadeSize(u), (u: number) => (0.24 + 0.66 * front(u)) * 1.24 * veil * k * fadeSize(u)],
      color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: (u: number) => mistShow(u) * fadeAlpha(u) * (flat ? 1 : 0.86), glow: soft ? 0.16 : 0,
      p: { progress: grow, curl, drift: scroll, depth: 0.86, dissolve: out },
    });
    fx.volume({
      name: 'mist', material: 'steam', fallback: curlingMist, at: 0, dur: DURATION,
      pos: (u: number): Vec3 => [mistX(u), mistY(u) + 0.05, 0],
      size: [(u: number) => (0.38 + 0.98 * front(u)) * 1.3 * veil * k * fadeSize(u), (u: number) => (0.26 + 0.62 * front(u)) * 1.3 * veil * k * fadeSize(u)],
      thickness: 0.9 * veil,
      density: (u: number) => density(u) * (0.86 + 0.22 * veil),
      turbulence: (u: number) => curl * (1 - 0.5 * out(u)) * (calm ? 0.72 : 1),
      flow: 0.44 * motion,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.18 : 0,
      alpha: (u: number) => mistShow(u) * fadeAlpha(u) * (flat ? 1 : 0.86),
      p: { progress: grow, curl, drift: scroll, depth: 0.92, dissolve: out },
    });
    fx.shape(curlingMist, {
      name: 'mist', at: 0, dur: DURATION,
      pos: (u: number): Vec3 => [mistX(u) * 0.85 + 0.1 * k, mistY(u) - 0.3 * veil * k, 0.38 * veil * k],
      size: [(u: number) => (0.28 + 0.76 * front(u)) * 1.06 * veil * k * fadeSize(u), (u: number) => (0.18 + 0.46 * front(u)) * 1.06 * veil * k * fadeSize(u)],
      color: 'accent', color2: 'secondary', color3: 'core',
      alpha: (u: number) => mistShow(u) * fadeAlpha(u) * (flat ? 1 : 0.72), glow: soft ? 0.2 : 0,
      p: { progress: grow, curl, drift: scroll, depth: 0.78, dissolve: out },
    });

    // ---- Puffs boil off the rug in space, rising and curling outward as the weave disappears.
    fx.field({
      name: 'puffs', sprite: 'puff', at: 0, dur: DURATION,
      count: Math.max(6, Math.round(puffs * n)), emit: 2.7, life: [0.45, 0.82],
      from: { shape: 'box', w: 1.9 * span * k, h: 0.52 * span * k, at: [0, hover] },
      from3d: { shape: 'box', w: 2.0 * span * k, h: 0.56 * span * k, d: 1.0 * span * k, at: [0, hover, 0] },
      dir: UP, spread: 2.2,
      speed: [0.22 * drift * motion * k, 0.82 * drift * motion * k],
      gravity: -0.32 * drift * motion, drag: 1.45,
      flow: { strength: 0.34 * curl * motion, scale: 0.8, scroll: 0.55, z: 0.16 * curl * motion },
      size: [0.3 * veil * k, 0.6 * veil * k], aspect: [1.02, 1.55], rot: [-0.65, 0.65],
      sizeOver: keys([0, 0.36], [0.24, 1], [0.68, 1.12], [1, 0.26]),
      alpha: flat ? 0.84 : 0.52,
      alphaOver: keys([0, 0], [0.12, 1], [0.62, 0.84], [1, 0]),
      color: ['primary', 'secondary', 'accent', 'core'] as Role[],
      glow: soft ? 0.14 : 0,
    });

    // ---- Loose glints thrown off as the rug unravels, drifting up and out in three dimensions.
    fx.field({
      name: 'motes', sprite: 'mote', at: 0, dur: DURATION,
      count: Math.max(8, Math.round(motes * n)), emit: 2.5, life: [0.55, 1.0],
      from: { shape: 'box', w: 2.1 * span * k, h: 0.9 * span * k, at: [0, hover] },
      from3d: { shape: 'box', w: 2.2 * span * k, h: 0.95 * span * k, d: 1.15 * span * k, at: [0, hover + 0.1, 0] },
      dir: UP, spread: 2.0,
      speed: [0.42 * drift * motion * k, 1.3 * drift * motion * k],
      gravity: -0.34 * drift * motion, drag: 1.15,
      flow: { strength: 0.22 * curl * motion, scale: 0.9, scroll: 0.8, z: 0.1 * curl * motion },
      size: [0.032, 0.075],
      sizeOver: keys([0, 0.45], [0.22, 1], [0.72, 0.72], [1, 0]),
      alphaOver: keys([0, 0], [0.1, 1], [0.58, 0.86], [1, 0]),
      spin: [-1.2, 1.2],
      color: ['primary', 'secondary', 'accent', 'core'] as Role[],
      glow: soft ? 0.55 : 0.12,
    });

    fx.sound('whoosh', { at: 0.18 * DURATION, pitch: 0.68, volume: 0.26 });
    fx.sound('shimmer', { at: 0.52 * DURATION, pitch: 1.04, volume: 0.3 });
  },
});
