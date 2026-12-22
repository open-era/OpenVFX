import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Rgb, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { pressDisc } from '../../shapes/button-press.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'size' | 'sparkles' | 'ringReach' | 'ringWidth' | 'sparkleSize' | 'flick' | 'ticks';

const DURATION = 0.35;
/** Quad margin for soft-edge shapes so their outer halo fades to zero well inside the quad edge. */
const ROOM = 1.28;
const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/**
 * Shared builder for normal and reduced-motion playback. `calm` softens the flick speed and removes sparkle spin
 * while keeping the crisp press circle, expanding ring and soft click intact.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.size;
  const kS = Math.sqrt(S / 0.72);
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const spSize = fx.p.sparkleSize;
  const flick = fx.p.flick;
  // Over a light backdrop `core` can darken for ink contrast; keep bright highlights clean by checking luminance.
  const hot: Role = lum(fx.look.rgb.core) > lum(fx.look.rgb.primary) ? 'core' : 'primary';

  // ---- 1. Filled circle popping from small to the button's size in 0.08 s and clearing cleanly (0 -> 0.18 s)
  const pressDur = flat ? 0.175 : 0.18;
  const pressPeak = 0.08 / pressDur;
  const pressMax = 0.74;
  const pressQuad = (S / pressMax) * ROOM;
  const pressRadius = (u: number): number => {
    if (u < pressPeak) return (pressMax / ROOM) * (0.22 + 0.78 * ease.outCubic(u / pressPeak));
    const tail = (u - pressPeak) / (1 - pressPeak);
    return (pressMax / ROOM) * (1 + 0.06 * ease.out(tail));
  };

  // Extrude the button cap and expanding ring as tight upright slices so 0 deg and 45 deg views show true thickness.
  const zK = S / 0.72;
  const pressSlices = [
    { z: -0.18 * zK, s: 0.9, w: 0.34, g: 0.2 },
    { z: -0.1 * zK, s: 0.96, w: 0.42, g: 0.28 },
    { z: -0.02 * zK, s: 0.99, w: 0.52, g: 0.38 },
    { z: 0.06 * zK, s: 1, w: 0.78, g: 0.68 },
  ];

  if (flat) {
    // Flat themes have no translucent fade: the solid circle pops to full size in 0.08 s, then hollows rapidly from
    // the centre into a crisp opening ring at full alpha and cuts out cleanly with zero ghost or pixel checker.
    const hollow = (u: number): number => {
      if (u <= pressPeak) return 0;
      const tail = (u - pressPeak) / (1 - pressPeak);
      return pressRadius(u) * ease.out(Math.min(1, tail * 1.15));
    };
    for (const sl of pressSlices) {
      fx.shape(pressDisc, {
        name: 'press', dur: pressDur, size: pressQuad,
        facing: 'upright', pos: [0, 0, sl.z],
        color: 'primary', color2: 'core', color3: 'secondary', glow: 0, alpha: 1,
        p: { radius: pressRadius, hole: hollow, bloom: 0 },
      });
    }
  } else {
    const pressAlpha = keys([0, 0.94], [pressPeak, 0.9], [0.68, 0.4], [1, 0]);
    for (const sl of pressSlices) {
      fx.shape(pressDisc, {
        name: 'press', dur: pressDur, size: pressQuad * sl.s,
        facing: 'upright', pos: [0, 0, sl.z],
        color: 'primary', color2: hot, color3: 'secondary', glow: 0.72 * sl.g,
        alpha: (u) => pressAlpha(u) * sl.w,
        p: { radius: pressRadius, hole: 0, bloom: 0.75 * sl.g },
      });
    }
  }

  // ---- 2. Thin crisp ring expanding past the button's size (0.04 -> 0.31 s)
  const ringMaxR = S * fx.p.ringReach;
  const ringQuad = ringMaxR * ROOM;
  const ringStart = Math.min(0.68, (0.68 * S) / ringMaxR);
  const ringEnd = 0.9;
  const ringR = ramp(ringStart / ROOM, ringEnd / ROOM, ease.outCubic);
  const baseW = (flat ? 0.125 * Math.sqrt(chunk) : 0.09) * fx.p.ringWidth;
  const ringSlices = [
    { z: -0.22 * zK, w: 0.34, g: 0.22 },
    { z: -0.145 * zK, w: 0.44, g: 0.32 },
    { z: -0.07 * zK, w: 0.56, g: 0.46 },
    { z: 0, w: 0.85, g: 0.82 },
  ];

  if (flat) {
    for (const sl of ringSlices) {
      fx.shape(solidRing, {
        name: 'ring', at: 0.04, dur: 0.25, size: ringQuad,
        facing: 'upright', pos: [0, 0, sl.z],
        color: 'primary', color2: 'accent', glow: 0,
        p: {
          radius: ringR,
          width: ramp((baseW * 1.38) / ROOM, 0, ease.in),
        },
      });
    }
  } else {
    const ringAlpha = keys([0, 1], [0.6, 0.88], [1, 0]);
    // `ring` paints c0 at the band centre and c1 into its outer halo, so primary->accent blooms richly on soft themes.
    for (const sl of ringSlices) {
      fx.shape(ring, {
        name: 'ring', at: 0.04, dur: 0.27, size: ringQuad,
        facing: 'upright', pos: [0, 0, sl.z],
        color: 'primary', color2: 'accent', glow: sl.g,
        alpha: (u) => ringAlpha(u) * sl.w,
        p: {
          radius: ringR,
          width: ramp((baseW * 1.25) / ROOM, (baseW * 0.28) / ROOM, ease.out),
          bloom: sl.g,
        },
      });
    }
  }

  // ---- 3. Four tiny sparkles flicking out diagonally past the button edge (45, 135, 225, 315 degrees)
  const spTotal = Math.round(fx.p.sparkles * k);
  const tickTotal = Math.round(fx.p.ticks * k);
  const flickSpeed = (calm ? 6.0 : 8.6) * kS * flick;
  const spBirthR = S * 0.72;
  const jitterAngle = (fx.rand.next() - 0.5) * 0.18;

  // Distribute sparkles evenly across the four diagonals so default 4 gives one crisp glint per diagonal.
  if (spTotal > 0) {
    const groups = Math.min(spTotal, 4);
    const step = TAU / groups;
    const baseCount = Math.floor(spTotal / groups);
    const rem = spTotal % groups;
    const spMin = (soft ? 0.21 : 0.14) * spSize * kS;
    const spMax = (soft ? 0.28 : 0.185) * spSize * kS;
    for (let i = 0; i < groups; i += 1) {
      const cnt = baseCount + (i < rem ? 1 : 0);
      const ang = Math.PI / 4 + i * step + jitterAngle;
      const dz = (i % 2 === 0 ? 1 : -1) * 0.22 * kS;
      fx.sprites({
        name: 'sparkles', at: 0.04, sprite: 'flare', count: cnt, emit: cnt > 1 ? 0.018 : 0,
        life: [0.19, 0.23], from: { shape: 'point', at: [Math.cos(ang) * spBirthR, Math.sin(ang) * spBirthR] },
        dir: ang, spread: cnt > 1 ? 0.4 : 0.12, speed: [flickSpeed * 0.86, flickSpeed * 1.14], drag: 4.8,
        size: [spMin, spMax],
        sizeOver: keys([0, 0.42], [0.16, 1.14], [0.76, 0.9], [1, 0]),
        alphaOver: flat ? fade(0.03, 0.04) : keys([0, 1], [0.72, 0.94], [1, 0]),
        rot: [0, TAU], spin: calm ? 0 : [-4.5, 4.5],
        depthOffset: (p) => dz * (0.4 + 0.6 * p.u),
        color: flat ? [hot, 'primary', 'primary'] : [hot, 'accent', 'accent'], glow: 1,
      });
    }
  }

  // ---- 4. Tiny crisp diagonal flick streaks shooting out along the same diagonals
  if (tickTotal > 0) {
    const groups = Math.min(tickTotal, 4);
    const step = TAU / groups;
    const baseCount = Math.floor(tickTotal / groups);
    const rem = tickTotal % groups;
    for (let i = 0; i < groups; i += 1) {
      const cnt = baseCount + (i < rem ? 1 : 0);
      const ang = Math.PI / 4 + i * step + jitterAngle;
      const dz = (i % 2 === 0 ? 1 : -1) * 0.18 * kS;
      fx.sprites({
        name: 'ticks', at: 0.03, sprite: 'spark', count: cnt, emit: cnt > 1 ? 0.018 : 0,
        life: [0.14, 0.19], from: { shape: 'point', at: [Math.cos(ang) * S * 0.62, Math.sin(ang) * S * 0.62] },
        dir: ang, spread: cnt > 1 ? 0.36 : 0.12, speed: [flickSpeed * 0.72, flickSpeed * 0.96], drag: 5.5,
        size: [0.058 * spSize * kS, 0.08 * spSize * kS],
        aspect: [2.3, 3.5],
        sizeOver: keys([0, 0.65], [0.18, 1.05], [0.74, 0.78], [1, 0]),
        alphaOver: flat ? fade(0.03, 0.04) : keys([0, 1], [0.6, 0.88], [1, 0]),
        depthOffset: (p) => dz * (0.35 + 0.65 * p.u),
        color: [hot, 'secondary', 'secondary'], glow: 0.95,
      });
    }
  }

  // ---- 5. Subtle brief press light & soft click sound
  fx.light({
    name: 'light', dur: 0.24, color: 'primary', radius: S * 3 + 0.8,
    intensity: keys([0, 0.9], [0.32, 1.15], [1, 0]),
  });

  fx.sound('pop', { at: 0, pitch: 1.45, volume: 0.45 });
  if (spTotal > 0) {
    fx.sound('sparkle', { at: 0.04, pitch: 1.55, volume: 0.22 });
  }
}

export default defineEffect({
  id: 'ui.button-press',
  title: 'Button press',
  category: 'ui',
  use: 'A button or menu choice is pressed: a filled circle pops to the button size while a thin ring expands past it and four tiny sparkles flick out diagonally. Play it at the finger or cursor.',
  find: {
    en: ['button press', 'ui click', 'menu select', 'tap', 'button tap', 'confirm', 'ripple', 'ui confirm', 'touch feedback'],
    zh: ['按钮点击', '按键反馈', '菜单选择', '点击波纹', '确认按钮', '轻触反馈'],
  },
  events: ['ui.confirm', 'ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  extentMax: 4.8,
  elemental: true,
  params: {
    size: {
      default: 0.72, min: 0.35, max: 1.35,
      about: 'Radius of the filled press circle in units, matching the button size.',
    },
    sparkles: {
      default: 4, min: 0, max: 12,
      about: 'Number of tiny sparkles flicking out diagonally; 0 for none.',
    },
    ringReach: {
      default: 1.75, min: 1.15, max: 2.5,
      about: 'How far the thin expanding ring travels past the button, as a multiple of size.',
    },
    ringWidth: {
      default: 1, min: 0.45, max: 2.2,
      about: 'Thickness of the expanding ring relative to its usual thin line.',
    },
    sparkleSize: {
      default: 1, min: 0.5, max: 1.9,
      about: 'Size of the diagonal sparkles and flick streaks.',
    },
    flick: {
      default: 1, min: 0.45, max: 1.8,
      about: 'How far the diagonal sparkles flick outward relative to size.',
    },
    ticks: {
      default: 4, min: 0, max: 12,
      about: 'Tiny crisp flick streaks shooting out diagonally behind the sparkles; 0 for none.',
    },
  },
  variants: {
    confirm: {
      about: 'A bright green confirmation tap: wider crisp ring and six lively sparkles for accepting a choice.',
      colors: ['#4af28f', '#138a4b', '#d9ffea'],
      params: { sparkles: 6, ticks: 6, ringReach: 2.0, sparkleSize: 1.2 },
      pitch: 1.12,
    },
    cancel: {
      about: 'A sharp crimson back or cancel tap: tighter thick ring and four short flicks with no sparkles.',
      colors: ['#ff4a60', '#8c1428', '#ff99a6'],
      params: { ringReach: 1.4, ringWidth: 1.8, sparkles: 0, ticks: 4, flick: 0.75 },
      parts: { sparkles: { off: true } },
      pitch: 0.82,
    },
    gold: {
      about: 'A celebratory golden menu select: larger radiant press with eight twinkling sparkles and a wide ring.',
      colors: ['#ffd447', '#d47412', '#fff7cc'],
      params: { size: 0.95, sparkles: 8, ticks: 8, ringReach: 2.2, sparkleSize: 1.35, flick: 1.3 },
      pitch: 1.25,
    },
    subtle: {
      about: 'A quiet, minimal tap for dense menus: compact circle and thin ripple with no sparkles or flicks.',
      params: { size: 0.55, ringReach: 1.45, ringWidth: 0.65, sparkles: 0, ticks: 0 },
      parts: { sparkles: { off: true }, ticks: { off: true } },
      volume: 0.55,
    },
    arcade: {
      about: 'A punchy arcade press: oversized chunky ring and fast, bold diagonal sparkles.',
      colors: ['#ff3ec8', '#6e2bff', '#70f8ff'],
      params: { size: 1.05, ringReach: 2.1, ringWidth: 1.7, sparkles: 8, sparkleSize: 1.5, flick: 1.4 },
      pitch: 1.32, volume: 1.15,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
