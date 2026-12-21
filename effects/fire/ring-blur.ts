// A blazing hoop of fire stands on a smouldering bed of coals, and whatever the scene shows behind the
// ring is thrown out of focus so the opening reads as a soft blurred window framed by sharp flames.
import { clamp01, defineEffect, fade, fall, keys, materialPaint, materialShape, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { blurVeil, emberBed, ringBlur, ringFlames } from '../../shapes/fire-ring-blur.ts';

type Param = 'radius' | 'blur' | 'thickness' | 'tongues' | 'flicker' | 'heat' | 'embers' | 'smoke' | 'bed';

/** Two seconds: a whole number of drawings at 15 fps (toon) and 12 fps (pixel). */
const PERIOD = 2;
/** Seconds from stop() to the effect being empty. */
const RELEASE = 0.7;
/** Flame-shape quad half-size as a multiple of the hoop radius (room for the licking tips and glow). */
const ROOM = 2.2;
/** Ground coal-bed quad half-size as a multiple of its patch radius. */
const BED_SCALE = 1.8;
const UP = Math.PI / 2;

/** Shared builder for the full and the reduced-motion (`calm`) versions. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { radius, blur, thickness, tongues, flicker, heat, embers, smoke, bed } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const S = R * ROOM;
  const band = R * thickness;
  const bedR = R * bed;
  const bedS = bedR * BED_SCALE;
  const phase = fx.rand.next();
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const nTongues = Math.max(1, Math.round(tongues));
  const flick = calm ? flicker * 0.3 : flicker;
  const heatNow = calm ? heat * 0.35 : heat;
  const drift = calm ? 0 : 1;
  const str = clamp01(blur / 0.5);
  const blurClose = keys([0, 1], [0.52, 0]);
  const shut = keys([0, 1], [0.52, 0]);
  const collapse = keys([0, 1], [0.58, 0]);
  const emberClose = keys([0, 1], [0.35, 0]);
  // Soft themes: deep translucent wash. Flat themes: clean flat blocking (cool pane, warm bands, bright bokeh).
  const veilCol = flat
    ? { color: 'secondary' as const, color2: 'core' as const, color3: 'accent' as const }
    : { color: 'secondary' as const, color2: 'primary' as const, color3: 'accent' as const };
  const veilSpec = {
    name: 'blur', pos: [0, R] as const, size: S,
    ...veilCol,
    alpha: 1, glow: soft ? 0.4 : 0,
    p: { window: 1 / ROOM, feather: (thickness * 1.25) / ROOM, strength: str, ripple: heatNow, phase, gate: 1, drift },
  };

  // 1. The blurred scene behind the ring, drawn first so the background is defocused under the flames.
  //    Symmetric 16-tap blur warp where the host hands over its picture; a frosted veil draws where it cannot.
  fx.post(ringBlur, {
    name: 'blur', anchored: true, ...veilCol,
    p: { cx: 0, cy: R, radius: R, feather: band * 1.15, strength: blur, ripple: heatNow, phase },
    close: { alpha: blurClose },
    fallback: {
      shape: blurVeil,
      spec: {
        ...veilSpec,
        close: { size: blurClose, p: { gate: shut } },
      },
    },
  });
  // Reduced motion drops scene warps; a still frosted window keeps the blurred opening readable.
  if (calm) {
    fx.shape(blurVeil, {
      ...veilSpec,
      close: { size: blurClose, p: { gate: shut } },
    });
  }

  // 2. Smouldering coal bed on the floor under the hoop (lies flat on the ground in 3D hosts).
  fx.shape(emberBed, {
    name: 'floor', space: 'ground', pos: [0, 0], size: [bedS, bedS],
    color: 'primary', color2: 'core', color3: 'secondary', glow: soft ? 0.75 : 0.1,
    p: { ring: 0.5, width: 0.14, phase, gate: 1 },
    close: { p: { gate: keys([0, 1], [0.55, 0]) }, size: keys([0, 1], [0.6, 0]) },
  });

  // 3. The blazing ring of fire standing upright on the floor, its quad centred R units up.
  fx.shape(ringFlames, {
    name: 'flames', pos: [0, R], size: S,
    ...materialShape('fire'), glow: soft ? 0.85 : 0.12,
    p: { ring: 1 / ROOM, thick: thickness / ROOM, tongues: nTongues, flicker: flick, phase, gate: 1 },
    close: { p: { gate: shut }, size: collapse },
  });

  // 4. Warm point light the fire throws on its surroundings (hosts with lighting only).
  fx.light({
    name: 'flames', color: 'primary', radius: R * 3.4, pos: [0, R],
    intensity: (u) => (calm ? 0.75 : 1.05) * (0.86 + 0.14 * Math.sin(u * TAU * 2 + phase * TAU)),
    close: { alpha: keys([0, 1], [0.55, 0]) },
  });

  // 5. Embers lifting off the rim in 3D: three volumes along the top and upper sides of the hoop.
  const emberRate = embers * fx.intensity;
  if (emberRate > 0.01) {
    const es = 0.115 * Math.sqrt(R);
    const spots: readonly (readonly [number, number, number, number, number])[] = [
      [0, R * 1.82, R * 1.45, R * 0.3, 0.5],
      [-R * 0.82, R * 1.12, R * 0.3, R * 0.62, 0.25],
      [R * 0.82, R * 1.12, R * 0.3, R * 0.62, 0.25],
    ];
    for (const [sx, sy, sw, sh, share] of spots) {
      fx.field({
        name: 'embers', sprite: 'spark', at: 0.15, rate: emberRate * share, life: [0.5, 1.0],
        from3d: { shape: 'box', at: [sx, sy, 0], w: sw, h: sh, d: R * 0.34 },
        from: { shape: 'box', w: sw, h: sh, at: [sx, sy] },
        dir: UP, spread: 0.8, tilt: 0.22,
        speed: [0.25 * R, 0.85 * R], gravity: -0.42 * R, gravityZ: -0.16 * R, drag: 0.8, dragZ: 0.8,
        size: [es, es * 1.7], sizeOver: fall(0.4), aspect: [2.2, 3.8], rot: 'velocity',
        alphaOver: fade(0.08, 0.38), color: materialPaint('embers'), glow: 0.95,
        close: { size: emberClose },
      });
    }
  }

  // 6. Smoke puffs peeling off the top of the hoop and drifting up in 3D.
  const smokeRate = smoke * fx.intensity;
  if (smokeRate > 0.01) {
    fx.field({
      name: 'smoke', sprite: 'puff', at: 0.18, rate: smokeRate, life: [0.6, 1.0],
      from3d: { shape: 'box', at: [0, R * 1.9, 0], w: R * 1.05, h: R * 0.2, d: R * 0.3 },
      from: { shape: 'box', w: R * 1.05, h: R * 0.2, at: [0, R * 1.9] },
      dir: UP, spread: 0.75, tilt: 0.28,
      speed: [0.22 * R, 0.52 * R], gravity: -0.45 * R, gravityZ: -0.12 * R, drag: 0.55, dragZ: 0.55,
      size: [0.15 * R, 0.27 * R], sizeOver: keys([0, 0.35], [0.3, 1], [1, 1.35]),
      alphaOver: keys([0, 0], [0.12, 0.85], [0.58, 0.6], [1, 0]),
      rot: pixel ? 0 : [0, TAU], spin: calm || pixel ? 0 : [-0.7, 0.7],
      color: materialPaint('smoke'), glow: soft ? 0.2 : 0,
      close: { size: emberClose },
    });
  }

  fx.sound('fire', { loop: true, volume: calm ? 0.28 : 0.36, pitch: 0.86 });
  fx.sound('whoosh', { at: 0.02, volume: 0.26, pitch: 0.9 });
  fx.sound('hiss', { when: 'stop', volume: 0.34, pitch: 0.82 });
  fx.feel({ zoom: calm ? 0 : 0.02, shake: calm ? 0 : 0.03 });
}

export default defineEffect({
  id: 'fire.ring-blur',
  title: 'Fire ring blur',
  category: 'fire',
  use: 'Play on a burning barrier or gateway to blur the scene behind a ring of fire and frame what lies through it.',
  find: {
    en: ['blur background behind fire ring', 'fire ring backdrop blur', 'blazing ring of fire', 'ring of fire depth of field', 'flaming hoop blur', 'blurred background fire hoop'],
    zh: ['火圈背景模糊', '火焰环虚化背景', '火环模糊', '燃烧火圈', '后面背景虚化的火圈'],
  },
  events: ['fire.burn', 'debuff.burn'],
  timing: 'sustained', duration: PERIOD, release: RELEASE,
  extent: 2.25, extentMax: 3.45, center: [0, 1.35],
  kind: 'rings', objects: [], elemental: true, needs: ['scene-image'],
  params: {
    radius: { default: 1.15, min: 0.78, max: 1.7, about: 'Radius of the ring of fire in units.' },
    blur: { default: 0.5, min: 0.15, max: 0.85, about: 'How far the scene behind the ring is defocused, in units.' },
    thickness: { default: 0.15, min: 0.08, max: 0.24, about: 'Thickness of the flame band as a share of the ring radius.' },
    tongues: { default: 10, min: 5, max: 18, about: 'Number of flame tongues licking around the ring.' },
    flicker: { default: 0.55, min: 0.1, max: 0.95, about: 'Reach of the licking flame tips in band thicknesses.' },
    heat: { default: 0.5, min: 0, max: 1, about: 'Rising heat waves inside the blurred window; 0 for a still blur.' },
    embers: { default: 16, min: 0, max: 36, about: 'Embers per second lifting off the ring; 0 for none.' },
    smoke: { default: 6, min: 0, max: 12, about: 'Smoke puffs per second above the ring; 0 for none.' },
    bed: { default: 0.4, min: 0.2, max: 0.7, about: 'Radius of the smouldering coal bed under the hoop as a share of the ring radius.' },
  },
  variants: {
    bonfire: {
      about: 'A towering bonfire hoop with thick licking flames, heavy embers and a deep blur behind it.',
      speed: 0.85,
      params: { radius: 1.6, thickness: 0.21, flicker: 0.85, tongues: 16, embers: 34, smoke: 11, blur: 0.72, heat: 0.8 },
    },
    focus: {
      about: 'A slim cold-blue lens hoop with the sharpest defocus, for a clear blurred gateway.',
      colors: ['#5ad8ff', '#1a3cff', '#e8fbff'],
      params: { radius: 1.0, thickness: 0.09, tongues: 6, flicker: 0.3, blur: 0.8, heat: 0.05, embers: 6, smoke: 0 },
    },
    campfire: {
      about: 'A low, small campfire ring with soft flames, plenty of smoke and a gentle blur.',
      speed: 0.8,
      params: { radius: 0.82, thickness: 0.19, flicker: 0.78, tongues: 7, embers: 10, smoke: 11, blur: 0.28, heat: 0.3 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
