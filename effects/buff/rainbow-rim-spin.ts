import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { rainbowChase, rainbowRim, rimGlint } from '../../shapes/rainbow-rim.ts';

type Param = 'radius' | 'thickness' | 'spin' | 'bands' | 'laps' | 'chase' | 'bright' | 'glints';

const DURATION = 2;
const RELEASE = 0.6;
const FLAT = Math.sqrt(3) / 2; // a vertical hoop in the flat view is 0.866 as tall as it is wide
const RIM_UV = 0.72; // ring radius inside the shape's quad, in uv units
const GAP = 0.16; // gap between the floor and the bottom of the hovering hoop, in units

// The rim swells a little as the state ends and then collapses shut, leaving nothing behind in flat styles.
const closeSize = keys([0, 1], [0.4, 1.06], [0.75, 0.6], [0.95, 0]);
const closeShrink = keys([0, 1], [0.08, 1], [0.62, 0]);

/** Shared builder for the full play and its calm reduced-motion version. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { radius, thickness, spin, bands, laps, chase, bright, glints } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const R = radius * k;
  const gap = GAP * k;
  const H = R + gap; // height of the hoop centre above the floor
  const Y = FLAT * H; // its centre in the flat view, where the camera-facing shapes sit
  const W = R / RIM_UV; // shape quad half width
  const Hq = W * FLAT; // shape quad half height
  const turns = calm ? 1 : Math.max(1, Math.round(spin));
  const cycles = Math.max(1, Math.round(bands));
  const lapCount = calm ? 1 : Math.max(1, Math.round(laps));
  const phase = fx.rand.next();
  const head0 = fx.rand.next();
  const widthUv = 0.075 * thickness;
  const chaseWidth = 0.17 * thickness;
  const arc = clamp01(chase);
  // Both the colours and the chase head travel the same way around the rim.
  const turn = (u: number): number => phase + u * turns;
  const head = (u: number): number => head0 + u * lapCount;
  const shapeClose = { size: closeSize };

  // ---- 1. The rim's rainbow light pools as a small turning ring on the floor beneath the hoop.
  const floorR = R * 0.36;
  const floorW = floorR / RIM_UV;
  fx.shape(rainbowRim, {
    name: 'floorGlow', space: 'ground', pos: [0, 0],
    size: [floorW, floorW],
    color: 'secondary', color2: 'accent', color3: 'primary',
    glow: soft ? 0.4 : 0.1,
    close: shapeClose,
    p: { radius: RIM_UV, width: 0.062 * thickness, turn, bands: cycles, bloom: soft ? 0.8 : 0.1, sheen: 0.25, tone: 0.55 },
  });

  // ---- 2. The hoop itself: an upright 3D torus hovering above the floor.
  fx.mesh({
    name: 'rim', geometry: 'ring3', count: 1, variation: 0,
    size: R / 0.96,
    pos: [0, 0, H],
    rot: Math.PI / 2, tilt: Math.PI / 2,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.85, emissive: soft ? 0.55 : 0.35,
    close: shapeClose,
    fallback: {
      shape: ring,
      spec: {
        pos: [0, Y], size: [W, Hq], color: 'primary', color2: 'core',
        close: shapeClose, glow: 0.3,
        p: { radius: RIM_UV, width: 0.12, bloom: 0.2 },
      },
    },
  });

  // ---- 3. The whole rim stays lit while its three-colour spectrum rotates around it.
  fx.shape(rainbowRim, {
    name: 'rim', pos: [0, Y], size: [W, Hq],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.8 : 0.3,
    close: shapeClose,
    p: { radius: RIM_UV, width: widthUv, turn, bands: cycles, bloom: soft ? 1 : 0.2, sheen: 1, tone: 1 },
  });

  // ---- 4. A brief rainbow highlight chases around the rim, its head flashing with a small star.
  fx.shape(rainbowChase, {
    name: 'highlight', pos: [0, Y], size: [W, Hq],
    color: 'core', color2: 'accent', color3: 'primary',
    glow: soft ? 0.95 : 0.35,
    close: shapeClose,
    p: { radius: RIM_UV, width: chaseWidth, head, arc, power: bright, flare: soft ? 1 : 0.5 },
  });

  // ---- 5. Glints ride the rim behind the highlight, twinkling as they circle.
  const beadCount = Math.max(2, Math.round(glints * fx.intensity * (calm ? 0.5 : 1)));
  for (let i = 0; i < beadCount; i += 1) {
    const f = (i + 0.75) / beadCount; // 0 near the head, 1 at the far tail
    const lag = (0.03 + f * 0.86) * arc;
    const sizeBase = R * (0.2 - 0.06 * f);
    const spinBead = i * 0.37 + phase;
    fx.shape(rimGlint, {
      name: 'glints',
      pos: (u: number) => {
        const th = (head(u) - lag) * TAU;
        return [Math.cos(th) * R, Y + Math.sin(th) * R * FLAT];
      },
      size: (u: number) => sizeBase * (0.86 + 0.14 * Math.sin(TAU * (u * 2 + i * 0.43))),
      rot: (u: number) => (spinBead + u * turns) * TAU,
      color: 'accent', color2: 'core', color3: 'primary',
      glow: soft ? 0.9 : 0.3,
      close: { size: closeShrink },
      p: { waist: 0.16, sharp: 2.5, bloom: soft ? 1 : 0 },
    });
  }

  // ---- 6. Loose sparkles shed off the rim and lift slowly in 3D depth.
  const motesRate = glints * 1.1 * fx.intensity * (calm ? 0.5 : 1);
  fx.sprites({
    name: 'motes', sprite: 'spark',
    rate: motesRate,
    life: [0.5, 1],
    from: { shape: 'ring', r: R * 0.985, at: [0, Y] },
    speed: calm ? [0.01, 0.05] : [0.03, 0.11],
    drag: 0.6,
    gravity: calm ? -0.05 : -0.12,
    size: [0.04, 0.08],
    aspect: [1.4, 2.4],
    rot: 'velocity',
    color: ['core', 'primary', 'accent'],
    alphaOver: (u: number) => clamp01(Math.min(1, u * 7) * Math.min(1, (1 - u) * 3)),
    glow: 0.9,
    depth: R * 0.5,
    close: { size: closeShrink },
  });

  fx.sound('shimmer', { loop: true, volume: 0.3, pitch: 1.15 });
  fx.sound('pop', { when: 'stop', volume: 0.35, pitch: 1.25 });
}

export default defineEffect({
  id: 'buff.rainbow-rim-spin',
  title: 'Spinning rainbow rim',
  category: 'buff',
  use: 'Place around a character while a spinning rainbow rim buff or shield is up; its lit ring turns colour and a bright highlight circles the rim.',
  find: {
    en: ['rainbow spinning rim', 'circling rainbow ring', 'spinning rim highlight', 'chasing rainbow halo', 'rotating rainbow hoop', 'prism rim aura'],
    zh: ['彩虹旋转光环', '旋转彩虹边缘', '环绕彩虹高光', '彩虹圈追逐', '自转彩虹轮辋', '棱彩光环'],
  },
  events: ['invincible', 'buff.luck'],
  timing: 'sustained',
  duration: DURATION,
  release: RELEASE,
  extent: 1.7,
  extentMax: 2.5,
  center: [0, 0.6],
  kind: 'rim',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 1, min: 0.72, max: 1.35, about: 'Radius of the spinning rim in effect units.' },
    thickness: { default: 1, min: 0.55, max: 1.55, about: 'Thickness of the lit rim band and the chasing highlight.' },
    spin: { default: 2, min: 1, max: 3, about: 'Full turns the rim colours rotate each cycle.' },
    bands: { default: 2, min: 1, max: 3, about: 'Colour waves around the rim; 1 is one full rainbow cycle.' },
    laps: { default: 2, min: 1, max: 3, about: 'Laps the rainbow highlight chases around the rim each cycle.' },
    chase: { default: 0.24, min: 0.12, max: 0.48, about: 'Share of the rim the chasing rainbow highlight covers.' },
    bright: { default: 1, min: 0.5, max: 1.4, about: 'Brightness of the chasing highlight and its head flare.' },
    glints: { default: 8, min: 4, max: 11, about: 'Trailing glints on the rim and loose sparkles shed from it.' },
  },
  variants: {
    rainbow: {
      about: 'A vivid four-colour rainbow chases around the rim with extra sparkles.',
      colors: ['#ff3b6b', '#ffd23f', '#36c9ff', '#b06bff'],
      params: { bright: 1.2, glints: 11, chase: 0.36 },
    },
    slowHalo: {
      about: 'A calm, wide halo with slow colours and a faint chasing highlight.',
      params: { radius: 1.28, thickness: 1.35, spin: 1, laps: 1, chase: 0.46, bright: 0.65, glints: 6 },
      speed: 0.6,
    },
    fastComet: {
      about: 'A quick comet chases a thin bright rim with dense sparkles.',
      params: { radius: 0.9, thickness: 0.72, spin: 3, bands: 1, laps: 3, chase: 0.2, bright: 1.35, glints: 11 },
      speed: 1.5,
    },
    wideBands: {
      about: 'A broad rim striped with three colour waves under a long sweeping highlight.',
      params: { radius: 1.12, thickness: 1.5, spin: 1, bands: 3, laps: 1, chase: 0.48, bright: 1, glints: 8 },
      speed: 0.9,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
