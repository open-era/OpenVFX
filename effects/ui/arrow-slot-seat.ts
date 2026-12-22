import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { arrowSlotGlow, slotContact } from '../../shapes/arrow-slot-seat.ts';

type Params = 'count' | 'pitch' | 'shaftLength' | 'drop' | 'slideTime' | 'stagger' | 'sparks' | 'flare';

const DURATION = 1.8;
const LEAD = 0.12;
const VANISH = 0.3;
const VANISH_START = DURATION - VANISH;
const RAIL_TOP = 0.6;
const BEAM_BOTTOM = 0.22;
const LEG_W = 0.13;
const NOTCH_BOTTOM = 0.36;
const NOTCH_W = 0.15;
const NOTCH_CHAMFER = 0.022;
const SEAT_H = NOTCH_BOTTOM + 0.03;
const RACK_DEPTH = 0.34;
const RACK_BEVEL = 0.016;
const RACK_MARGIN = 0.34;
const GLOW_Y = 0.35;
const GLOW_H = 0.56;
const GLOW_PAD = 0.56;
const ENTRY_Z = -0.42;
const ENTRY_X = 0.15;
const ENTRY_LEAN = 0.1;

// A turned arrow: broadhead point at the bottom, slender shaft, flared fletching and a nock at the top.
const ARROW_PROFILE: readonly Vec2[] = [
  [0, 0], [0.072, 0.165], [0.08, 0.19], [0.026, 0.215], [0.024, 0.85],
  [0.058, 0.9], [0.06, 0.955], [0.03, 0.985], [0.03, 1],
];
const ARROW_SOLID = { kind: 'lathe' as const, profile: ARROW_PROFILE, segments: 10 };

/** The ammo rail's upright outline: a long beam on two end legs, with one chamfered U notch per slot. */
function rackOutline(xs: readonly number[], rowHalf: number): Vec2[] {
  const L = rowHalf + RACK_MARGIN;
  const hw = NOTCH_W / 2;
  const pts: Vec2[] = [
    [-L, 0], [-L + LEG_W, 0], [-L + LEG_W, BEAM_BOTTOM], [L - LEG_W, BEAM_BOTTOM],
    [L - LEG_W, 0], [L, 0], [L, RAIL_TOP],
  ];
  for (let i = xs.length - 1; i >= 0; i -= 1) {
    const sx = xs[i]!;
    pts.push(
      [sx + hw, RAIL_TOP], [sx + hw, NOTCH_BOTTOM + NOTCH_CHAMFER], [sx + hw - NOTCH_CHAMFER, NOTCH_BOTTOM],
      [sx - hw + NOTCH_CHAMFER, NOTCH_BOTTOM], [sx - hw, NOTCH_BOTTOM + NOTCH_CHAMFER], [sx - hw, RAIL_TOP],
    );
  }
  pts.push([-L, RAIL_TOP]);
  return pts;
}

/** Shared builder for the full play and the calmer reduced-motion one. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, pitch, shaftLength, drop, slideTime, stagger, sparks, flare } = fx.p as Record<Params, number>;
  const n = Math.max(2, Math.round(count));
  const k = Math.sqrt(fx.intensity);
  const rowHalf = ((n - 1) / 2) * pitch;
  const rackHalf = rowHalf + RACK_MARGIN;
  const xs = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * pitch);
  const firstSeat = LEAD + slideTime;
  const lastSeat = firstSeat + (n - 1) * stagger;
  const dropEff = drop * (calm ? 0.32 : 1);
  const entryZ = ENTRY_Z * (calm ? 0.3 : 1);
  const reach = 0.2 * flare * k;
  const scaleAt = (t: number): number => 1 - ease.smooth(clamp01((t - VANISH_START) / VANISH));

  // Soft contact shadow on the floor under the rack.
  fx.shape(slotContact, {
    name: 'contact', space: 'ground', dur: DURATION,
    pos: [0, 0, 0.006],
    size: [
      (u) => (rackHalf + 0.02) * k * scaleAt(u * DURATION),
      (u) => 0.1 * k * scaleAt(u * DURATION),
    ],
    color: 'secondary', color2: 'dark', glow: 0, p: { radius: 0.86 },
  });

  // Rack: one extruded ammo rail with a U slot per arrow, standing on two legs on the floor.
  fx.mesh({
    name: 'rack', dur: DURATION,
    geometry: { kind: 'extrude', outline: rackOutline(xs, rowHalf), depth: RACK_DEPTH, bevel: RACK_BEVEL },
    size: (u) => k * scaleAt(u * DURATION),
    pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.32, emissive: 0.06, fallback: 'none',
  });

  // Slot light row: a ring on each socket that fills with light and rings out as its shaft seats.
  fx.shape(arrowSlotGlow, {
    name: 'slotGlow', dur: DURATION,
    pos: (u): Vec3 => {
      const sv = scaleAt(u * DURATION);
      return [0, GLOW_Y * k * sv, 0.2 * k * sv];
    },
    size: [
      (u) => (rowHalf + GLOW_PAD) * k * scaleAt(u * DURATION),
      (u) => GLOW_H * k * scaleAt(u * DURATION),
    ],
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.72,
    p: { count: n, pitch: pitch * k, first: firstSeat, gap: stagger, reach, room: (rowHalf + GLOW_PAD) * k },
  });

  // Each arrow shaft is a solid lathe that slides down from above and in front, then seats in its slot.
  for (let i = 0; i < n; i += 1) {
    const x0 = xs[i]!;
    const side = i % 2 === 0 ? 1 : -1;
    const dx0 = side * ENTRY_X * (0.72 + 0.28 * fx.rand.next());
    const lean0 = -side * ENTRY_LEAN * (0.8 + 0.4 * fx.rand.next()) * (calm ? 0.35 : 1);
    const restLean = fx.rand.range(-0.026, 0.026) * (calm ? 0.5 : 1);
    const start = LEAD + i * stagger;
    const layerDur = DURATION - start;
    const slide = (t: number): number => ease.outCubic(clamp01(t / slideTime));
    const settle = (t: number): number => {
      const dt = t - slideTime;
      return calm || dt <= 0 ? 0 : -0.032 * Math.exp(-13 * dt) * Math.sin(28 * dt);
    };
    fx.mesh({
      name: 'shafts', at: start, dur: layerDur, geometry: ARROW_SOLID,
      pos: (u): Vec3 => {
        const t = u * layerDur;
        const e = slide(t);
        const sv = scaleAt(start + t);
        return [
          (x0 + dx0 * (1 - e)) * k * sv,
          entryZ * (1 - e) * k * sv,
          (SEAT_H + dropEff * (1 - e) + settle(t)) * k * sv,
        ];
      },
      tilt: (u): number => {
        const e = slide(u * layerDur);
        return lean0 * (1 - e) + restLean * e;
      },
      size: (u): number => {
        const t = u * layerDur;
        return shaftLength * k * scaleAt(start + t) * ease.outCubic(clamp01(t / 0.1));
      },
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.4, emissive: 0.16, fallback: 'none',
    });
    fx.sound('click', { at: firstSeat + i * stagger, pitch: 1.02 + 0.07 * i, volume: 0.16 });
  }

  // Flecks thrown up from the slots as the shafts land, spread across the row in space.
  const sparkCount = Math.max(1, Math.round(sparks * n * fx.intensity));
  const emit = Math.max(0.001, lastSeat - firstSeat);
  fx.field({
    name: 'sparks', sprite: 'spark', at: firstSeat, emit, count: sparkCount,
    life: [0.18, 0.34],
    from: {
      shape: 'line',
      from: [-(rowHalf + 0.05) * k, (NOTCH_BOTTOM + 0.01) * k],
      to: [(rowHalf + 0.05) * k, (NOTCH_BOTTOM + 0.01) * k],
    },
    from3d: { shape: 'box', at: [0, (NOTCH_BOTTOM + 0.01) * k, 0], w: (2 * rowHalf + 0.12) * k, h: 0.07 * k, d: 0.3 * k },
    dir: Math.PI / 2, spread: 1.3, speed: [0.7 * k, 2.1 * k], gravity: 3.2, drag: 1.8,
    size: [0.03 * k, 0.062 * k], aspect: [1.5, 2.6], rot: 'velocity',
    sizeOver: (u) => 1 - u * u, alphaOver: (u) => 1 - u * u,
    color: ['core', 'primary', 'accent'], glow: 0.85,
    flow: { strength: 0.3, z: 0.22, scale: 0.5, scroll: 1 },
  });

  fx.signal('seated', lastSeat);
}

export default defineEffect({
  id: 'ui.arrow-slot-seat',
  title: 'Arrow shafts sliding into slots',
  category: 'ui',
  use: 'Play on an ammo rack or quiver row when arrows refill the quiver: each shaft slides down into its own slot and seats with a click.',
  find: {
    en: ['arrow shafts sliding into slots', 'arrows slide into ammo slots', 'shafts seat in quiver slots', 'arrow reload row', 'load arrows into rack', 'ammo slots light up'],
    zh: ['箭杆滑入槽位', '箭矢装入箭槽', '弹药栏箭矢入位', '箭杆嵌入插槽', '箭矢归位'],
  },
  events: ['pickup.item', 'ui.confirm'],
  timing: 'once', duration: DURATION,
  center: [0, 0.72], extent: 1.38, extentMax: 2.56,
  kind: 'debris', objects: ['rack'],
  params: {
    count: { default: 4, min: 2, max: 6, about: 'Number of slots and arrow shafts in the row, rounded to a whole number.' },
    pitch: { default: 0.6, min: 0.5, max: 0.78, about: 'Distance in units between neighbouring slots.' },
    shaftLength: { default: 0.98, min: 0.76, max: 1.16, about: 'Length of each arrow shaft from point to nock.' },
    drop: { default: 0.85, min: 0.45, max: 1.1, about: 'Height each shaft starts above its slot before sliding down.' },
    slideTime: { default: 0.32, min: 0.22, max: 0.36, about: 'Seconds one shaft takes to slide into its slot.' },
    stagger: { default: 0.15, min: 0.08, max: 0.18, about: 'Seconds between one shaft starting its slide and the next.' },
    sparks: { default: 10, min: 4, max: 18, about: 'Flecks of light thrown up from each slot as its shaft seats.' },
    flare: { default: 1, min: 0.65, max: 1.4, about: 'Size of the slot ring and the flash when a shaft seats.' },
  },
  variants: {
    quickVolley: {
      about: 'Six slim shafts snap into the row in a fast ripple with small crisp flashes.',
      params: { count: 5, pitch: 0.56, shaftLength: 0.86, drop: 0.6, slideTime: 0.24, stagger: 0.1, sparks: 7, flare: 0.85 },
    },
    heavyBolts: {
      about: 'Three long steel bolts drop from high with broad rings and a shower of flecks.',
      colors: ['#9fd6ff', '#31506e', '#ffe28a'], speed: 0.92,
      params: { count: 3, pitch: 0.74, shaftLength: 1.16, drop: 1.08, slideTime: 0.36, stagger: 0.18, sparks: 18, flare: 1.38 },
    },
    slowGlow: {
      about: 'Four long shafts drift down slowly and settle with wide warm glows.',
      colors: ['#7cf2d0', '#175f5a', '#ffe680'], glow: 0.9,
      params: { count: 4, pitch: 0.68, shaftLength: 1.05, drop: 1.05, slideTime: 0.36, stagger: 0.18, sparks: 14, flare: 1.3 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
