import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import {
  figureSkateBlade,
  rinkIcePatch,
  rinkLightGlint,
} from '../../shapes/ice-figure-skate-edge-tracings.ts';

type Param =
  | 'hairlineWidth'
  | 'edgeGlow'
  | 'fadeSpeed'
  | 'curveSpan'
  | 'curveDepth'
  | 'bladeScale'
  | 'iceSpray'
  | 'glintSize';

const DURATION = 1.4;
const UP = Math.PI / 2;

function buildTracing(fx: Fx<Param>, calm: boolean): void {
  const { hairlineWidth, edgeGlow, fadeSpeed, curveSpan, curveDepth, bladeScale, iceSpray, glintSize } = fx.p;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const px = fx.look.theme.pixel;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hiRole = (part: string): Role => (own(part) ? 'primary' : 'accent');

  // Sweeping inside-edge curve etched across the polished rink ice (s in [0, 1] from left to right).
  const W = curveSpan * 0.92;
  const bow = 0.42 + 0.58 * curveDepth;
  const arcX = (s: number): number => (-1 + 2 * s) * W;
  const arcY = (s: number): number => (-0.34 + 0.64 * Math.pow(2 * s - 1, 2)) * bow - 0.06;
  const arcAngle = (s: number): number => {
    const dx = 2 * W;
    const dy = 2.56 * (2 * s - 1) * bow;
    return Math.atan2(dy, dx);
  };

  // Timeline: rink ice opens cleanly first (0..0.10 s), then the blade carves cleanly from s=0..1 over 0.10..0.64 s
  // and lifts off while the hairline catches the rink light and dims progressively from start (tail) toward end (head).
  // The rink ice holds full size until the hairline and star glint finish dimming, then shrinks cleanly away.
  const carveAt = 0.10;
  const carveDur = 0.54;
  const traceDur = Math.max(0.68, Math.min(1.06, 1.08 - 0.22 * (fadeSpeed - 0.45)));
  const tailStart = Math.max(0.18, Math.min(0.54, 0.56 - 0.20 * fadeSpeed));
  const tailEnd = 0.92;
  const traceDoneAt = carveAt + traceDur * tailEnd;
  const iceDur = 1.34;
  const iceExit = Math.max(0.66, Math.min(0.84, traceDoneAt / iceDur));

  // ---- 1) Polished oval patch of rink ice catching diagonal overhead lamp sheen on the floor
  fx.shape(rinkIcePatch, {
    name: 'rinkIce',
    space: 'ground',
    at: 0,
    dur: iceDur,
    pos: [0, -0.06, 0],
    size: [curveSpan * 1.18, (0.58 + 0.26 * curveDepth) * 1.08],
    color: 'secondary',
    color2: 'primary',
    color3: hiRole('rinkIce'),
    glow: 0.45 * Math.min(1.4, 0.6 + 0.4 * edgeGlow),
    alpha: flat ? 1 : keys([0, 0], [0.07, 1], [iceExit, 1], [0.95, 0], [1, 0]),
    p: {
      scale: keys([0, 0.34], [0.08, 1], [iceExit, 1], [0.94, 0], [1, 0]),
      sheen: edgeGlow,
      px,
    },
  });

  // ---- 2) Recessed chilled groove band cut along the inside edge beneath the bright hairline
  const grooveW = (0.105 + 0.08 * hairlineWidth) * (0.85 + 0.15 * edgeGlow) * (flat ? 1.15 : 1);
  const grooveColor: Role | readonly Role[] = own('grooveShadow')
    ? (soft ? ['secondary', 'primary'] : 'primary')
    : soft
      ? ['secondary', 'primary']
      : 'primary';
  fx.ribbon({
    name: 'grooveShadow',
    space: 'ground',
    at: carveAt,
    dur: traceDur,
    path: (s) => [arcX(s), arcY(s) - 0.025, 0.015],
    head: keys([0, 0.02], [carveDur / traceDur, 1], [1, 1]),
    tail: keys([0, 0], [tailStart, 0], [tailEnd, 1], [1, 1]),
    width: keys([0, grooveW * 0.4], [0.12, grooveW], [0.76, grooveW * 0.72], [0.94, 0], [1, 0]),
    taper: (s) => 0.22 + 0.78 * Math.sin(s * Math.PI),
    color: grooveColor,
    alpha: flat ? keys([0, 1], [0.92, 1], [0.94, 0], [1, 0]) : keys([0, 0.2], [0.1, 0.80], [0.75, 0.65], [0.95, 0], [1, 0]),
    glow: 0.65 * Math.min(1.4, 0.55 + 0.45 * edgeGlow),
    segments: 28,
  });

  // ---- 3) Razor-bright inside-edge hairline catching the rink light and dimming from start toward end
  const lineW = (0.062 + 0.058 * hairlineWidth) * (0.82 + 0.22 * edgeGlow) * (flat ? 1.25 : 1);
  const lineColor: Role | readonly Role[] = own('hairline')
    ? (soft ? ['primary', 'secondary'] : 'primary')
    : soft
      ? ['primary', 'accent', 'accent']
      : 'accent';
  fx.ribbon({
    name: 'hairline',
    space: 'ground',
    at: carveAt,
    dur: traceDur,
    path: (s) => [arcX(s), arcY(s), 0.032],
    head: keys([0, 0.02], [carveDur / traceDur, 1], [1, 1]),
    tail: keys([0, 0], [tailStart * 0.96, 0], [tailEnd, 1], [1, 1]),
    width: keys([0, lineW * 0.5], [0.14, lineW], [0.74, lineW * 0.85], [0.94, 0], [1, 0]),
    taper: (s) => 0.22 + 0.78 * Math.sin(s * Math.PI),
    color: lineColor,
    alpha: flat ? keys([0, 1], [0.92, 1], [0.94, 0], [1, 0]) : keys([0, 0.3], [0.12, 1], [0.72, 0.94], [0.95, 0], [1, 0]),
    glow: Math.min(1, 0.60 + 0.40 * edgeGlow),
    segments: 28,
  });

  // ---- 4) Upright steel figure-skate blade carving smoothly along the inside-edge floor curve then lifting off
  const bladeDur = carveDur + 0.22;
  const bladeSize = 0.78 * bladeScale;
  const bladeProg = (u: number): number => ease.inOut(Math.min(1, (u * bladeDur) / carveDur));
  fx.shape(figureSkateBlade, {
    name: 'skateBlade',
    space: 'ground',
    facing: 'upright',
    at: carveAt,
    dur: bladeDur,
    pos: (u) => {
      const s = bladeProg(u);
      const t = u * bladeDur;
      const lift = t > carveDur ? ease.out((t - carveDur) / 0.22) * 0.28 * bladeScale : 0;
      // Place the blade's bottom ice-contact point (uv.y = -0.56) right on the floor hairline in 3D.
      return [arcX(s), arcY(s), 0.58 * bladeSize + lift];
    },
    rot: (u) => arcAngle(bladeProg(u)) * 0.14,
    size: bladeSize,
    color: 'primary',
    color2: hiRole('skateBlade'),
    color3: 'secondary',
    glow: 0.52 * Math.min(1.4, 0.6 + 0.4 * edgeGlow),
    alpha: flat ? 1 : keys([0, 0], [0.08, 1], [0.74, 1], [0.94, 0], [1, 0]),
    p: {
      scale: keys([0, 0.32], [0.09, 1], [0.74, 1], [0.92, 0], [1, 0]),
      gleam: edgeGlow,
      px,
    },
  });

  // ---- 5) Crystalline four-point rink-lamp star glint sliding along the freshly cut hairline
  if (glintSize > 0) {
    const glintAt = carveAt + 0.16;
    const glintDur = Math.max(0.45, traceDur - 0.24);
    const glintQ = (0.28 + 0.22 * glintSize) * (0.78 + 0.22 * edgeGlow);
    fx.shape(rinkLightGlint, {
      name: 'rinkGlint',
      space: 'ground',
      facing: 'camera',
      at: glintAt,
      dur: glintDur,
      pos: (u) => {
        const s = calm ? 0.5 : 0.12 + 0.78 * ease.inOut(u);
        return [arcX(s), arcY(s), 0.08];
      },
      size: glintQ,
      color: hiRole('rinkGlint'),
      color2: 'primary',
      color3: 'secondary',
      glow: Math.min(1, 0.6 + 0.4 * edgeGlow),
      alpha: flat ? 1 : fade(0.14, 0.28),
      p: {
        swell: keys([0, 0.24], [0.22, 1], [0.76, 0.9], [0.94, 0], [1, 0]),
        gleam: edgeGlow,
        px,
      },
    });
  }

  // ---- 6) Glittering shaved-ice frost spray kicked off the carving inside edge and falling back under gravity
  const sprayN = iceSpray > 0 ? Math.max(2, Math.round(iceSpray * fx.intensity)) : 0;
  if (sprayN > 0) {
    fx.sprites({
      name: 'iceSpray',
      sprite: 'mote',
      at: carveAt + 0.04,
      emit: carveDur * 0.85,
      count: sprayN,
      life: [0.24, 0.44],
      from: { shape: 'box', w: W * 1.45, h: 0.24 * bow, at: [0, 0.12 * bow] },
      depthOffset: (p) => -arcY(Math.max(0, Math.min(1, 0.5 + p.x / Math.max(0.1, 2 * W)))) * 0.85 + (p.r[3] - 0.5) * 0.42 * bow,
      dir: UP,
      spread: 1.65,
      speed: [1.05, 2.25],
      gravity: 4.4,
      drag: 1.25,
      size: px > 0 ? [0.05, 0.08] : [0.045, 0.085],
      sizeOver: keys([0, 0.35], [0.16, 1], [0.78, 0.75], [1, 0]),
      alphaOver: flat ? undefined : fade(0.08, 0.3),
      color: own('iceSpray') ? ['primary', 'secondary'] : [hiRole('iceSpray'), 'primary', 'secondary'],
      glow: 0.88,
    });
  }

  // ---- 7) Shimmering rink-lamp reflection light over the carved hairline and dimming toward the end
  fx.light({
    name: 'light',
    space: 'ground',
    color: 'primary',
    pos: [0, -0.06],
    radius: curveSpan * 1.9,
    intensity: keys([0, 0.2], [0.28, 1.2 * Math.min(1.5, 0.55 + 0.45 * edgeGlow)], [0.72, 0.75], [1, 0]),
  });

  if (!calm) {
    fx.feel({ at: carveAt + 0.22, shake: 0.04, zoom: 0.01 });
  }
  fx.sound('whoosh', { at: carveAt, pitch: 1.55, volume: 0.55 });
  fx.sound('sparkle', { at: carveAt + 0.24, pitch: 1.45, volume: 0.6 });
}

export default defineEffect({
  id: 'ice.figure-skate-edge-tracings',
  title: 'Figure Skate Edge Tracings',
  category: 'ice',
  kind: 'trace',
  objects: ['rinkIce', 'skateBlade'],
  use: 'Play on an ice rink, frozen pond or skating dash: a tilted figure-skate blade carves a bright inside-edge hairline across the ice that catches the rink light and dims from start to end.',
  find: {
    en: ['figure skate', 'ice skate', 'blade tracing', 'inside edge', 'ice hairline', 'rink glint', 'ice carve', 'skate trail'],
    zh: ['花样滑冰', '冰刀刻痕', '内刃弧线', '冰面反光', '滑冰轨迹', '冰花飞溅'],
  },
  events: ['dash', 'footstep'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  center: [0, 0.1],
  // At curveSpan 1.85, curveDepth 1.75, bladeScale 1.5: skateBlade reaches x ≈ 2.85, y ≈ 2.1.
  extentMax: 3.55,
  elemental: true,
  params: {
    hairlineWidth: {
      default: 1, min: 0.45, max: 2.0,
      about: 'Width of the carved bright hairline and recessed groove along the inside edge: 0.45 is fine, 2.0 bold.',
    },
    edgeGlow: {
      default: 1, min: 0.3, max: 1.8,
      about: 'Strength of the rink-lamp reflection, ice sheen and luminous edge glow along the hairline.',
    },
    fadeSpeed: {
      default: 1, min: 0.45, max: 1.8,
      about: 'How quickly the hairline dims from the start of the stroke toward the end: 0.45 lingers, 1.8 clears briskly.',
    },
    curveSpan: {
      default: 1.35, min: 0.75, max: 1.85,
      about: 'Horizontal reach of the sweeping inside-edge figure curve across the ice, in units.',
    },
    curveDepth: {
      default: 1, min: 0.35, max: 1.75,
      about: 'Deepness of the inside-edge arc bow: 0.35 is a shallow glide, 1.75 a deep figure curve.',
    },
    bladeScale: {
      default: 1, min: 0.65, max: 1.5,
      about: 'Scale of the gliding steel figure-skate blade, stanchions and toe pick.',
    },
    iceSpray: {
      default: 20, min: 0, max: 44,
      about: 'Fine shaved-ice crystals kicked off the blade edge to fall back onto the ice under gravity: 0 for none.',
    },
    glintSize: {
      default: 1, min: 0, max: 1.8,
      about: 'Size of the crystalline rink-lamp star glint sliding along the freshly cut hairline: 0 for none.',
    },
  },
  variants: {
    arenaIce: {
      about: 'Crisp glacier-blue Olympic arena ice with a wide bright hairline, dazzling lamp glint and sparkling frost spray.',
      colors: ['#4fd8ff', '#1c4478', '#ebfbff'],
      params: { edgeGlow: 1.55, glintSize: 1.45, iceSpray: 32, curveSpan: 1.65 },
    },
    deepCarve: {
      about: 'Steep indigo figure-eight lean carving a deep bowed arc with a thick groove and lingering frozen trail.',
      colors: ['#7d8cff', '#25246b', '#e6f0ff'],
      speed: 0.85,
      params: { curveDepth: 1.65, hairlineWidth: 1.75, fadeSpeed: 0.5, bladeScale: 1.3 },
    },
    goldenRink: {
      about: 'Warm sunset-gold spotlight skating on twilight outdoor ice with brisk hairline fade and delicate spray.',
      colors: ['#ffd15c', '#6e3a1a', '#fff7d6'],
      speed: 1.25,
      params: { fadeSpeed: 1.6, edgeGlow: 1.4, curveDepth: 0.65, iceSpray: 14 },
    },
    riverSunset: {
      about: 'A golden sunset glint sweeps across a stretch of blue river ice.',
      colors: ['#ff8750', '#246897', '#69aece'],
      speed: 0.6,
      volume: 0,
      params: { curveSpan: 1.8, curveDepth: 0.35, edgeGlow: 1, fadeSpeed: 0.5, glintSize: 0.9, iceSpray: 20 },
      parts: {
        rinkIce: { size: 1.15 },
        skateBlade: { off: true },
        grooveShadow: { off: true },
        hairline: { off: true },
        iceSpray: { colors: ['#ffda82', '#ff8543'], size: 0.95 },
        rinkGlint: { colors: ['#ffd36c', '#ff7736', '#ff593d'] },
      },
    },
    quietGlide: {
      about: 'Mint-silver whisper-quiet inside glide with a fine subtle hairline, zero ice spray and no star glint.',
      colors: ['#66f0d2', '#1a5c5c', '#e6fff9'],
      params: { hairlineWidth: 0.55, edgeGlow: 0.45, iceSpray: 0, glintSize: 0 },
      parts: { grooveShadow: { off: true } },
      volume: 0.5,
    },
    chipScatter: {
      about: 'A skate blade cuts a shallow arc and kicks up a spray of blue-white ice chips.',
      colors: ['#76c6ef', '#173c64', '#e8fbff'],
      scale: 1.5,
      glow: 0.2,
      params: { curveSpan: 0.9, curveDepth: 0.4, bladeScale: 0.8, iceSpray: 40, glintSize: 0, edgeGlow: 0.45 },
      parts: {
        rinkIce: { off: true },
        iceSpray: { size: 1.15, colors: ['#c2f4ff', '#269fd9'] },
        hairline: { off: true },
        grooveShadow: { off: true },
        light: { off: true },
      },
    },
    crimsonEdge: {
      about: 'Dramatic crimson-and-pearl spotlight stroke sweeping wide across the rink with heavy shaved-ice burst.',
      colors: ['#ff477e', '#59163a', '#ffe8f2'],
      params: { curveSpan: 1.75, curveDepth: 1.35, iceSpray: 40, hairlineWidth: 1.4, glintSize: 1.5 },
    },
  },
  source: 'figure-skate-edge-tracings/inside-edge-bright-hairline',
  build(fx) {
    buildTracing(fx, false);
  },
  reduced(fx) {
    buildTracing(fx, true);
  },
});
