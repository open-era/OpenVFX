import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import {
  glassPane, inkFilm, rollerDrum2d, rollerHandle2d, rollerHub2d, wetSheen,
} from '../../shapes/ink-roller-glass.ts';

type Control = 'paneW' | 'paneD' | 'drum' | 'handle' | 'rollTime' | 'streaks' | 'cover' | 'gloss' | 'beads';

const DUR = 2.2;
const ROLL_START = 0.24;
const EXIT_START = 1.8;
const EXIT_END = 2.1;
const PAD = 0.1;
const MARGIN = 0.06;
const HANDLE_DEG = 48;
const COS_H = Math.cos((HANDLE_DEG * Math.PI) / 180);
const SIN_H = Math.sin((HANDLE_DEG * Math.PI) / 180);
const TOP = 0.02;

/** Closed capsule outline for an extruded rod, from a to b with half-width r. */
function capsuleOutline(ax: number, ay: number, bx: number, by: number, r: number, n = 6): Vec2[] {
  const dx = bx - ax;
  const dy = by - ay;
  const ang = Math.atan2(dy, dx);
  const pts: Vec2[] = [];
  for (let i = 0; i <= n; i += 1) {
    const a = ang - Math.PI / 2 + (Math.PI * i) / n;
    pts.push([bx + Math.cos(a) * r, by + Math.sin(a) * r]);
  }
  for (let i = 0; i <= n; i += 1) {
    const a = ang + Math.PI / 2 + (Math.PI * i) / n;
    pts.push([ax + Math.cos(a) * r, ay + Math.sin(a) * r]);
  }
  return pts;
}

/** Simple round outline for an extruded disc. */
function circleOutline(r: number, n = 12): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

/** Lathe profile of the rubber drum in units of its radius, bottom to top, with two groove rings. */
function drumProfile(L: number): Vec2[] {
  const pts: Vec2[] = [[0.84, -L / 2], [0.97, -L / 2 + 0.05], [1, -L / 2 + 0.13]];
  for (const f of [0.33, 0.67]) {
    const c = -L / 2 + L * f;
    pts.push([1, c - 0.15], [0.9, c - 0.045], [0.9, c + 0.045], [1, c + 0.15]);
  }
  pts.push([1, L / 2 - 0.13], [0.97, L / 2 - 0.05], [0.84, L / 2]);
  return pts;
}

/** Shared builder: `calm` draws the reduced-motion version with the roller resting and the wet coat already half laid. */
function rollerPass(fx: Fx<Control>, calm: boolean): void {
  const { paneW, paneD, drum, handle, rollTime, streaks, cover, gloss, beads } = fx.p as Record<Control, number>;
  const T = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const W = paneW * k;
  const D = paneD * k;
  const R = drum * k;
  const Hh = handle * k;
  const HX = Math.max(0.4, W - MARGIN);
  const HY = Math.max(0.3, D - MARGIN);
  const hd = D * 0.84;
  const Sx = W + PAD;
  const Sy = D + PAD;
  const rad = Math.min(0.17, D * 0.24);
  const seed = fx.rand.range(1.5, 9.5);
  const hubR = Math.max(0.11, R * 0.55);
  const spanX = Hh * COS_H;
  const spanY = Hh * SIN_H;

  const rollStart = ROLL_START;
  const rollEnd = rollStart + rollTime;
  const travel = (t: number): number => {
    const v = clamp01((t - rollStart) / Math.max(0.05, rollTime));
    return v * v * (3 - 2 * v);
  };
  const x0 = -(HX + 0.02);
  const x1 = HX + 0.05;
  const exitAt = (t: number): number => 1 - ease.inOut(clamp01((t - EXIT_START) / (EXIT_END - EXIT_START)));
  const filmXAt = (t: number): number => (calm ? W * 0.16 : x0 + (x1 - x0) * travel(t));
  const frontAt = (t: number): number => filmXAt(t) - 0.01;
  const showAt = (t: number): number => ease.outCubic(clamp01(t / 0.16)) * exitAt(t);
  const rollerXAt = (t: number): number => filmXAt(t) * exitAt(t);
  const show = (u: number): number => showAt(u * T);
  const rollerX = (u: number): number => rollerXAt(u * T);
  const frontN = (u: number): number => frontAt(u * T) / Sx;
  const growX = (u: number): number => Sx * show(u);
  const growY = (u: number): number => Sy * show(u);
  const hw = W / Sx;
  const hh = D / Sy;
  const radN = rad / Sy;

  // 1. The glass pane lies flat on the floor; see-through in soft styles, a solid tinted plate in flat ones.
  fx.shape(glassPane, {
    name: 'glass', space: 'ground', pos: [0, 0, TOP], dur: T, size: [growX, growY],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { hw, hh, rad: radN, seed },
  });

  // 2. The wet ink coat advancing behind the roller across the pane.
  fx.shape(inkFilm, {
    name: 'ink', space: 'ground', pos: [0, 0, TOP + 0.02], dur: T, size: [growX, growY],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
    p: { hw, hh, rad: radN, front: frontN, streaks, cover, seed },
  });

  // 3. Glossy highlights riding the wet front, the glass and the fresh film.
  const sweep = (u: number): number => (calm ? 0.62 : clamp01(travel(u * T) * 1.02 - 0.01));
  fx.shape(wetSheen, {
    name: 'sheen', space: 'ground', pos: [0, 0, TOP + 0.04], dur: T, size: [growX, growY],
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.45,
    p: { hw, hh, rad: radN, front: frontN, drum: R / Sy, gloss, sweep, seed },
  });

  // 4. Tiny wet glints squeezed onto the film, hopping a little in the air above the pane.
  const gw = 2 * HX * 0.74;
  const gh = 2 * HY * 0.7;
  fx.field({
    name: 'glints', space: 'ground', sprite: 'mote',
    count: Math.max(1, Math.round(beads * fx.intensity)),
    at: calm ? 0.2 : rollStart + 0.06,
    emit: calm ? 0.9 : Math.max(0.2, rollTime * 0.86),
    life: calm ? [1.1, 1.4] : [0.3, 0.62],
    from: { shape: 'box', w: gw, h: gh },
    from3d: { shape: 'box', w: gw, h: gh, d: 0.1, at: [0, 0, TOP + 0.06] },
    dir: Math.PI / 2, spread: 2.2, tilt: calm ? 0.25 : 1.2,
    speed: calm ? [0.02, 0.06] : [0.3, 0.9], gravityZ: calm ? 0 : -2.2,
    drag: 0.5, dragZ: 0.5,
    size: [0.025, 0.06],
    sizeOver: keys([0, 0.35], [0.2, 1], [0.7, 0.85], [1, 0.2]),
    color: ['core', 'accent', 'primary'],
    alphaOver: keys([0, 0], [0.16, 1], [0.55, 0.8], [1, 0]),
    glow: 0.8, spin: [-2.5, 2.5],
  });

  // 5. The roller prop: a solid turned rubber drum lying across the pane, axis along the pane's depth.
  const drumLen = (2 * hd) / R;
  fx.mesh({
    name: 'roller', geometry: { kind: 'lathe', profile: drumProfile(drumLen), segments: 14 },
    dur: T, size: (u: number) => R * show(u), pos: (u: number): Vec3 => [rollerX(u), 0, TOP + R * show(u)],
    rot: Math.PI / 2, tilt: Math.PI / 2, variation: 0,
    color: 'secondary', color2: 'primary', color3: 'core', rim: 0.55, emissive: 0.12,
    fallback: {
      shape: rollerDrum2d,
      spec: {
        space: 'ground', dur: T, pos: (u: number): Vec2 => [rollerX(u), 0],
        size: [(u: number) => (R + 0.06) * show(u), (u: number) => (hd + 0.06) * show(u)],
        color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
        p: { hr: R / (R + 0.06), hd: hd / (hd + 0.06), seed },
      },
    },
  });

  // The metal end plate on the near end of the drum.
  const hubY = -(hd + 0.07);
  fx.mesh({
    name: 'roller', geometry: { kind: 'extrude', outline: circleOutline(hubR, 12), depth: 0.12, bevel: 0.02 },
    dur: T, size: show, pos: (u: number): Vec3 => [rollerX(u), hubY, TOP + R * show(u)],
    variation: 0,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.65, emissive: 0.16,
    fallback: {
      shape: rollerHub2d,
      spec: {
        space: 'ground', dur: T, pos: (u: number): Vec2 => [rollerX(u), hubY + 0.05],
        size: [(u: number) => (hubR + 0.05) * show(u), (u: number) => (hubR + 0.05) * show(u)],
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
        p: { r: hubR / (hubR + 0.05), seed },
      },
    },
  });

  // The handle rises up and back from the axle at the near end of the drum.
  const rodY = -(hd + 0.17);
  const handlePivotY = -(hd + 0.06);
  const rodQx = 0.44 * spanX + 0.16;
  const rodQy = 0.2 * spanX + 0.16;
  fx.mesh({
    name: 'roller', geometry: { kind: 'extrude', outline: capsuleOutline(0, 0, -spanX, spanY, 0.082, 6), depth: 0.11, bevel: 0.022 },
    dur: T, size: show, pos: (u: number): Vec3 => [rollerX(u), rodY, TOP + R * show(u)],
    variation: 0,
    color: 'primary', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.12,
    fallback: {
      shape: rollerHandle2d,
      spec: {
        space: 'ground', dur: T,
        pos: (u: number): Vec2 => [rollerX(u) - 0.44 * spanX, handlePivotY - 0.2 * spanX],
        size: [(u: number) => rodQx * show(u), (u: number) => rodQy * show(u)],
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
        p: { span: spanX / rodQx, w: 0.085 / rodQy, seed },
      },
    },
  });

  fx.sound('sweep', { at: calm ? 0.12 : rollStart, volume: calm ? 0.32 : 0.42, pitch: 0.78 });
  fx.sound('shimmer', { at: calm ? 0.9 : rollEnd - 0.03, volume: 0.24, pitch: 1.12 });
}

export default defineEffect({
  id: 'ambient.ink-roller-glass',
  title: 'Ink roller coats glass',
  category: 'ambient',
  use: 'Play at the middle of a bench as an ink brayer rolls across a glass pane and leaves a wet, see-through coat with glossy reflections.',
  find: {
    en: ['roller coats glass with ink', 'ink roller coating glass pane', 'brayer rolling wet ink on glass', 'translucent ink film on glass', 'glossy ink coat on a pane'],
    zh: ['油墨滚筒涂过玻璃', '滚筒给玻璃上墨', '玻璃上的透明油墨', '玻璃板上的湿墨反光'],
  },
  events: ['ui.select', 'ui.confirm'],
  timing: 'once',
  duration: DUR,
  extent: 2.65,
  extentMax: 3.4,
  kind: 'creep',
  objects: ['glass', 'roller'],
  params: {
    paneW: { default: 2.05, min: 1.55, max: 2.55, about: 'Half the length of the glass pane; the roller rolls this far.' },
    paneD: { default: 0.92, min: 0.62, max: 1.15, about: 'Half the depth of the glass pane and of the roller drum.' },
    drum: { default: 0.3, min: 0.2, max: 0.4, about: 'Radius of the rubber roller drum.' },
    handle: { default: 0.66, min: 0.4, max: 0.92, about: 'Length of the handle rising from the roller.' },
    rollTime: { default: 1, min: 0.7, max: 1.35, about: 'Seconds the roller takes to cross the pane.' },
    streaks: { default: 7, min: 3, max: 12, about: 'Drag lanes in the wet ink coat.' },
    cover: { default: 0.8, min: 0.45, max: 1, about: 'Density of the ink coat; lower leaves more glass showing through.' },
    gloss: { default: 0.7, min: 0.2, max: 1, about: 'Strength of the wet gloss highlights and reflections.' },
    beads: { default: 12, min: 4, max: 24, about: 'Tiny wet glints hopping on the fresh ink.' },
  },
  variants: {
    thinWash: {
      about: 'A quick, thin wash of pale cyan ink lets most of the glass shine through.',
      colors: ['#27b8c9', '#0d4d68', '#d6fff8', '#f4fffd'],
      params: { cover: 0.48, streaks: 11, rollTime: 0.78, gloss: 0.92, beads: 18 },
      speed: 1.1,
    },
    heavyBlack: {
      about: 'Thick black letterpress ink rolls slowly over a wide pane with a broad drum and few streaks.',
      colors: ['#1c1c24', '#4a4a58', '#8b93a6', '#eef2fa'],
      params: { cover: 1, drum: 0.38, streaks: 4, rollTime: 1.25, gloss: 0.5, paneD: 1.05 },
      speed: 0.92,
    },
    vermilion: {
      about: 'Red printmaker ink is laid fast by a small roller across a slim pane, with a bright wet edge.',
      colors: ['#d2202b', '#6d1216', '#ff7a55', '#ffe7dd'],
      params: { paneD: 0.7, drum: 0.22, handle: 0.5, rollTime: 0.74, streaks: 9, gloss: 0.9, beads: 16 },
      speed: 1.12,
    },
    miniature: {
      about: 'A small compact pane and a short handle for a quick close-up print-shop detail.',
      colors: ['#4be08a', '#14603f', '#e8ff9c', '#f6fff0'],
      params: { paneW: 1.58, paneD: 0.64, drum: 0.21, handle: 0.42, beads: 6, streaks: 5, rollTime: 0.8 },
      speed: 1.05,
    },
  },
  build(fx) { rollerPass(fx, false); },
  reduced(fx) { rollerPass(fx, true); },
});
