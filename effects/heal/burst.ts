import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Rgb, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { healColumn } from '../../shapes/heal-column.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'height' | 'crosses' | 'radius' | 'columnWidth' | 'crossSize' | 'motes' | 'sway' | 'lift';

const UP = Math.PI / 2;
const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Shared builder for normal and reduced-motion (`calm`) playback so both stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const H = fx.p.height;
  const R = fx.p.radius;
  const cw = fx.p.columnWidth;
  const lift = fx.p.lift * (calm ? 0.7 : 1);
  const sway = calm ? 0 : fx.p.sway;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0 ? 1.3 : 1;
  const chunk = fx.look.chunk;

  // Luminance-guarded highlight for default theme playback: over light backgrounds neon turns core into deep ink,
  // so fall back to good there. When recoloured (whole effect or part), paint every requested role on every backdrop.
  const re = fx.recoloured();
  const defaultHot: Role = lum(fx.look.rgb.core) > lum(fx.look.rgb.good) ? 'core' : 'good';
  const isRecoloured = (part: string): boolean => re || fx.recoloured(part);
  const subRole = (part: string): Role => (isRecoloured(part) ? 'secondary' : 'good');
  const hiRole = (part: string): Role => (isRecoloured(part) ? 'accent' : defaultHot);
  // Soft themes blur thin cross arms, so scale crosses slightly larger there to keep crisp weight.
  const plus = (1 + 0.35 * fx.look.edge) * fx.p.crossSize;

  // 1. Floor ring at the feet: snaps open swiftly as the light column launches upward.
  const ringSize = 1.2 * R * k;
  const ringOuter = subRole('ring');
  const ringInner = hiRole('ring');
  if (flat) {
    fx.shape(solidRing, {
      name: 'ring', space: 'ground', dur: 0.4, size: ringSize, color: ringOuter, color2: ringInner, glow: 0,
      p: {
        radius: ramp(0.24, 0.9, ease.outCubic),
        width: keys([0, 0.16 * pix], [0.22, 0.13 * pix], [0.64, 0.075 * pix], [0.78, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'ring', space: 'ground', dur: 0.38, size: ringSize, color: ringOuter, color2: ringInner, glow: 0.9,
      alpha: keys([0, 0.4], [0.14, 0.95], [0.72, 0.38], [1, 0]),
      p: {
        radius: ramp(0.24, 0.9, ease.outCubic),
        width: ramp(0.15, 0.025, ease.out),
        bloom: 1.15,
      },
    });
  }

  // 2. Rising column of light: sweeps up through the character in 0.3 s, then washes upward and clears cleanly.
  const colHalfW = 0.88 * R * cw * k;
  const colHalfH = 0.5 * H * k;
  fx.shape(healColumn, {
    name: 'column', dur: 0.68, pos: [0, colHalfH], size: [colHalfW, colHalfH],
    color: 'good', color2: hiRole('column'), glow: flat ? 0.15 : 0.95,
    alpha: flat ? 1 : keys([0, 0.45], [0.14, 1], [0.72, 0.62], [1, 0]),
    p: {
      // Launches immediately from 0.14 and reaches top at ~0.30 s (0.44 of 0.68 s).
      rise: (u) => 0.14 + 0.86 * ease.outCubic(Math.min(1, u / 0.44)),
      clear: keys([0, 0], [0.34, 0], [0.92, 1]),
      pinch: flat
        ? keys([0, 0.92], [0.22, 1], [0.76, 0.68], [0.9, 0])
        : keys([0, 0.9], [0.24, 1], [1, 0.72]),
      crest: calm ? 0.55 : 1,
      streaks: 3,
      solid: flat ? 1 : 0,
    },
  });

  // 3. Gentle glow wrapping the body and dimming. Soft themes use a luminous aura; flat themes use clean outer
  // rising light arcs that frame the wash and thin to zero width with no grey fade.
  const glowRe = isRecoloured('bodyGlow');
  if (soft) {
    fx.shape(glow, {
      name: 'bodyGlow', at: 0.02, dur: 0.72, pos: [0, 0.46 * H], size: [1.05 * R * k, 0.54 * H * k],
      color: glowRe ? 'secondary' : 'good', color2: glowRe ? 'good' : defaultHot, glow: 0.95,
      alpha: keys([0, 0], [0.22, calm ? 0.4 : 0.58], [0.7, 0.28], [1, 0]),
      p: { power: 1.55 },
    });
  } else {
    const ribbonColors: readonly Role[] = glowRe ? ['accent', 'secondary'] : [defaultHot, 'good'];
    for (const side of [-1, 1] as const) {
      fx.ribbon({
        name: 'bodyGlow', at: 0.04, dur: 0.46,
        path: (s, u) => {
          const ang = (s * 0.95 + u * 0.35) * Math.PI + (side > 0 ? 0 : Math.PI);
          const rx = 0.84 * R * (0.9 + 0.12 * Math.sin(s * Math.PI));
          const y = (0.08 + 0.68 * s + 0.2 * u) * H;
          return [Math.cos(ang) * rx, y];
        },
        head: ramp(0.2, 1, ease.outCubic),
        tail: keys([0, 0], [0.36, 0], [0.9, 0.96], [1, 1]),
        width: keys([0, 0.085 * chunk], [0.28, 0.1 * chunk], [0.78, 0.04 * chunk], [0.9, 0]),
        taper: (s) => Math.sin(s * Math.PI),
        color: ribbonColors, alpha: 1, glow: 0, segments: 18,
      });
    }
  }

  // 4. Plus signs bursting outward from the body and floating up, swaying gently, gone cleanly by 0.94 s.
  const crossColors: readonly Role[] = isRecoloured('crosses')
    ? ['accent', 'good', 'secondary']
    : [defaultHot, 'good', 'good', 'good'];
  fx.sprites({
    name: 'crosses', at: 0.06, sprite: 'cross', count: fx.p.crosses * fx.intensity, emit: 0.12,
    life: [0.58, 0.76],
    from: { shape: 'box', w: 1.12 * R, h: 0.5 * H, at: [0, 0.38 * H] },
    depthOffset: (p) => (p.r[3] - 0.5) * 1.4 * R * (0.4 + 0.6 * p.u),
    dir: UP, spread: 1.75, speed: [1.45 * lift, 3.05 * lift], drag: 2.1, gravity: -1.4 * lift,
    wobble: sway > 0 ? { amp: 0.16 * sway, freq: 2.2 } : undefined,
    rot: [-0.14, 0.14],
    size: [0.14 * plus, 0.23 * plus],
    sizeOver: keys([0, 0.25], [0.14, 1], [0.78, 0.86], [0.93, 0.28], [1, 0]),
    alphaOver: fade(0.08, 0.26),
    color: crossColors, glow: 0.95,
  });

  // 5. Soft light motes rising up and fanning out with the healing wash.
  if (fx.p.motes >= 1) {
    const moteColors: readonly Role[] = isRecoloured('motes')
      ? ['accent', 'accent', 'good', 'secondary']
      : [defaultHot, 'good', 'good', 'good'];
    fx.sprites({
      name: 'motes', at: 0.02, sprite: 'mote', count: fx.p.motes * fx.intensity, emit: 0.15,
      life: [0.5, 0.72],
      from: { shape: 'box', w: 1.2 * R, h: 0.38 * H, at: [0, 0.24 * H] },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.5 * R * (0.4 + 0.6 * p.u),
      dir: UP, spread: 1.25, speed: [1.5 * lift, 3.2 * lift], drag: 2, gravity: -1.5 * lift,
      wobble: sway > 0 ? { amp: 0.12 * sway, freq: 2.6 } : undefined,
      size: [0.07, 0.125],
      sizeOver: keys([0, 0.3], [0.16, 1], [0.76, 0.8], [1, 0]),
      alphaOver: fade(0.08, 0.3),
      color: moteColors, glow: 1,
    });
  }

  // 6. Soft warm light, gentle zoom lift and warm chime.
  fx.light({
    name: 'light', pos: [0, 0.5 * H], dur: 0.7, color: 'good',
    intensity: keys([0, 0], [0.18, 1.55], [0.7, 0.6], [1, 0]),
    radius: 2.5 * R + 0.75 * H,
  });
  fx.feel({ zoom: 0.02 });
  fx.sound('heal', { volume: 0.7, pitch: 1.15 });
  fx.sound('sparkle', { at: 0.08, volume: 0.62, pitch: 1.06 });
}

export default defineEffect({
  id: 'heal.burst',
  title: 'Instant heal',
  category: 'heal',
  kind: 'glow',
  objects: [],
  use: 'A potion, spell or medkit restores health in one go. Play it at the character\'s feet for a quick upward wash of healing light.',
  find: {
    en: ['instant heal', 'heal burst', 'healing pulse', 'heal pulse', 'ally heal', 'potion heal', 'medkit', 'health restore', 'heal flash', 'cure', 'recovery'],
    zh: ['瞬间治疗', '治疗爆发', '回血药水', '医疗包', '生命恢复', '治愈光柱'],
  },
  events: ['pickup.health'],
  timing: 'once',
  duration: 1,
  extent: 2.35,
  center: [0, 1.05],
  // At height 3.8, radius 1.8, lift 1.65 and crossSize 1.8 the floating plus signs climb to ~5.3 units (4.25 above center).
  extentMax: 4.5,
  params: {
    height: { default: 2.5, min: 1.3, max: 3.8, about: 'Height of the rising column of light in units; 2.5 covers a standing character.' },
    crosses: { default: 12, min: 4, max: 28, about: 'How many plus signs burst outward and float up.' },
    radius: { default: 1.05, min: 0.55, max: 1.8, about: 'Radius of the floor ring and width of the healing burst, in units.' },
    columnWidth: { default: 1, min: 0.45, max: 1.8, about: 'Thickness of the rising column of light relative to the floor ring.' },
    crossSize: { default: 1, min: 0.55, max: 1.8, about: 'Size of the floating plus signs.' },
    motes: { default: 14, min: 0, max: 32, about: 'How many soft light motes rise up with the healing wash; 0 for none.' },
    sway: { default: 1, min: 0, max: 2.2, about: 'How widely the rising plus signs and motes sway side to side; 0 rises straight.' },
    lift: { default: 1, min: 0.45, max: 1.65, about: 'How far outward and upward the plus signs and motes burst and float.' },
  },
  variants: {
    potion: {
      about: 'A quick compact potion gulp: a brisk, narrow mint-green wash with fewer plus signs.',
      colors: ['#47ffa8', '#14a66a', '#e3fff2'],
      speed: 1.3,
      params: { height: 1.7, radius: 0.72, columnWidth: 0.75, crosses: 8, motes: 10 },
    },
    holy: {
      about: 'A grand golden divine mend: a tall, wide golden light pillar bursting with large swaying plus signs.',
      colors: ['#ffd95c', '#ff9e2c', '#fff7cc'],
      params: { height: 3.5, columnWidth: 1.45, crosses: 20, crossSize: 1.35, lift: 1.3 },
    },
    elixir: {
      about: 'A bright cyan-blue mana elixir burst: rising diamond glints swirling up a tall blue wash with no plus signs.',
      colors: ['#47d7ff', '#1c78e0', '#d8f9ff'],
      shapes: { mote: 'diamond' },
      particleSize: 1.5,
      parts: { crosses: { off: true } },
      params: { motes: 28, height: 2.9, sway: 1.5 },
    },
    medkit: {
      about: 'A crisp red-and-white first-aid burst: upright plus signs rising straight from a tight ring with no soft aura.',
      colors: ['#ff4d5a', '#b81d2c', '#ffffff'],
      parts: { bodyGlow: { off: true } },
      params: { sway: 0, columnWidth: 0.65, crosses: 16, crossSize: 1.25, motes: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
