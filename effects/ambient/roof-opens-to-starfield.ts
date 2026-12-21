import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';
import { roofPanel, roofRail, roofSlab, starRays, starfield } from '../../shapes/roof-starfield.ts';

type Param =
  | 'opening'
  | 'openSpeed'
  | 'courses'
  | 'stars'
  | 'starSize'
  | 'twinkle'
  | 'band'
  | 'tilt'
  | 'bloom'
  | 'dust'
  | 'shoot';

/** Seconds of the whole play: the closed beat, the parting, the open sky, the close and the vanish. */
const DURATION = 2.8;
const OPEN_AT = 0.07;
const OPEN_FULL = 0.34;
const CLOSE_AT = 0.69;
const CLOSE_FULL = 0.87;
const SKY_GONE = 0.895;
const ROOF_GONE = 0.985;
/** Drawn half-width and half-height of the roof in units; each panel is half the roof wide. */
const PANEL_W = 0.85;
const ROOF_H = 1.3;
/** All roof shapes draw inside the middle 94% of their quad so their edges fade inside the quad. */
const INSET = 0.94;
/** How far the panels tilt outward as they part, in radians. */
const LEAN = 0.065;
/** Thickness of each solid roof half through depth, in effect units at intensity 1. */
const THICK = 0.22;
/** How far each roof half slides back into depth as it opens, in effect units at intensity 1. */
const RECEDE = 0.10;
/** The painted shingle face sits a hair in front of its solid's front face. */
const FACE_EPS = 0.004;
/** The solid is drawn a little inside the painted face's outline so a flat host's silhouette hides behind it,
 *  narrower than the face and only slightly shorter. */
const SLAB_INSET_X = 0.90;
const SLAB_INSET_Z = 0.985;

export default defineEffect({
  id: 'ambient.roof-opens-to-starfield',
  title: 'Roof opens to starfield',
  category: 'ambient',
  use: 'Place at the centre of a roof or observatory that splits into two shingled halves to reveal a twinkling field of stars and a shooting star.',
  find: {
    en: ['roof opens to starfield', 'roof panels part to stars', 'skylight reveals night sky', 'observatory roof opening', 'starfield reveal', 'roof splits open sky'],
    zh: ['屋顶打开露出星空', '屋顶分开繁星', '天窗星空', '观星屋顶开启', '星空显露'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.66,
  extentMax: 2.95,
  kind: 'glints',
  objects: ['roof'],
  params: {
    opening: { default: 0.86, min: 0.45, max: 1.1, about: 'Half-width of the gap each panel slides open, in units.' },
    openSpeed: { default: 1, min: 0.55, max: 1.8, about: 'How fast the panels part: higher snaps open, lower glides.' },
    courses: { default: 6, min: 4, max: 9, about: 'Number of shingle rows on the roof.' },
    stars: { default: 8, min: 5, max: 14, about: 'Density of the star field: grid cells across each half of the sky.' },
    starSize: { default: 1, min: 0.6, max: 1.8, about: 'Size multiplier for every star in the field.' },
    twinkle: { default: 1.1, min: 0, max: 2.5, about: 'How fast and strongly the stars pulse; 0 for steady stars.' },
    band: { default: 0.7, min: 0, max: 1.3, about: 'Brightness of the nebula band across the sky; 0 for a plain star field.' },
    tilt: { default: -0.5, min: -1.2, max: 1.2, about: 'Angle of the nebula band across the opening.' },
    bloom: { default: 1, min: 0.4, max: 1.8, about: 'Size and strength of the starlight bloom and rays.' },
    dust: { default: 16, min: 0, max: 34, about: 'Stardust motes drifting out of the opening; 0 for none.' },
    shoot: { default: 1, min: 0, max: 1.8, about: 'Length and thickness of the shooting star; 0 for none.' },
  },
  variants: {
    deepNight: {
      about: 'A deeper, colder night with a dense field and a broad bright nebula band.',
      colors: ['#7d8cff', '#0a1233', '#d8ecff', '#ffffff'],
      params: { stars: 12, band: 1.1, twinkle: 1.4, bloom: 1.15 },
    },
    meteorShower: {
      about: 'A warm meteor shower with heavy stardust, a long shooting star and bright twinkling stars.',
      colors: ['#ff9a5a', '#2a1030', '#ffe08a', '#fff7e0'],
      params: { shoot: 1.7, dust: 30, twinkle: 1.8, starSize: 1.2, band: 0.5 },
    },
    miniHatch: {
      about: 'A small narrow hatch that snaps open on a quiet patch of stars.',
      scale: 0.62,
      params: { opening: 0.48, openSpeed: 1.5, stars: 5, dust: 8, bloom: 0.7, shoot: 0.6 },
    },
    slowReveal: {
      about: 'The roof glides apart slowly and lingers on a wide, calm sky.',
      speed: 0.7,
      params: { opening: 1.05, openSpeed: 0.75, stars: 10, band: 0.9, twinkle: 0.6, dust: 20, shoot: 0.8 },
    },
  },
  build(fx: Fx<Param>) {
    const { opening, openSpeed, courses, stars, starSize, twinkle, band, tilt, bloom, dust, shoot } = fx.p;
    const n = fx.intensity;
    const k = Math.sqrt(n);
    const soft = fx.look.edge > 0.2;
    const D = fx.duration;

    const panelW = PANEL_W * k;
    const roofH = ROOF_H * k;
    // In space the roof stands upright with real thickness: each half is a solid slab that slides along a track
    // angled slightly back, so it parts sideways and recedes into depth by RECEDE while its painted shingle face
    // stays upright on the slab's front face. The face cards keep the 2D placement and rotation exactly, and the
    // solids sit just inside their outline so flat hosts draw the same picture as before.
    const tanT = RECEDE / opening;
    const cosT = 1 / Math.hypot(1, tanT);
    const sinT = tanT * cosT;
    const yaw = Math.atan(tanT);
    const thick = THICK * k;
    const openDur = (OPEN_FULL - OPEN_AT) / openSpeed;
    const openAt = (u: number): number =>
      ease.outCubic(clamp01((u - OPEN_AT) / openDur)) *
      (1 - ease.smooth(clamp01((u - CLOSE_AT) / (CLOSE_FULL - CLOSE_AT))));
    const skyGone = (u: number): number => clamp01((SKY_GONE - u) / 0.045);
    const roofGone = (u: number): number => clamp01((ROOF_GONE - u) / 0.07);
    const shift = (u: number): number => opening * k * openAt(u);
    const recede = (u: number): number => RECEDE * k * openAt(u);
    const lean = (u: number): number => LEAN * openAt(u);
    const seamAt = (u: number): number => {
      const closed = 1 - openAt(u);
      return 0.42 + 0.58 * closed * (0.75 + 0.25 * Math.sin(u * 22));
    };

    // ---- the night sky behind the roof: an upright plate in the roof's plane, fitted to the widest gap the
    //      panels can open so it always fills the opening and never shows outside the roof
    fx.shape(starfield, {
      name: 'sky', dur: D, pos: [0, 0, 0], facing: 'upright', size: [1.48 * k, 1.36 * k],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.15,
      alpha: skyGone,
      p: { stars, starSize, twinkle, band, tilt },
    });

    // ---- starlight pouring out of the opening: rays, a soft bloom and one bright star at its heart
    const raySize = 0.95 * (0.75 + 0.25 * bloom) * (0.9 + 0.1 * k) * k;
    fx.shape(starRays, {
      name: 'starlight', dur: D, pos: [0, 0, 0.04 * k], size: raySize,
      rot: (u) => 0.16 + 0.28 * u + 0.12 * openAt(u),
      color: 'accent', color2: 'core', glow: 0.85,
      alpha: (u) => openAt(u) * skyGone(u),
      p: { rays: 7, len: 0.65, width: 0.075, twist: 0 },
    });

    if (soft) {
      const glowR = (0.7 + opening * 0.35) * (0.8 + 0.2 * bloom) * k;
      fx.shape(glow, {
        name: 'starlight', dur: D, pos: [0, 0.02, 0.05 * k],
        size: (u) => glowR * (0.5 + 0.5 * openAt(u)),
        color: 'core', color2: 'accent', glow: 1,
        alpha: (u) => 0.28 * openAt(u) * skyGone(u),
        p: { radius: 1, power: 1.7 },
      });
    }

    const starR = 0.15 * (0.75 + 0.25 * bloom) * (0.8 + 0.2 * k) * k;
    fx.shape(burst, {
      name: 'starlight', dur: D, pos: [0, 0.05 * k, 0.045 * k],
      size: (u) => starR * openAt(u) * (0.86 + 0.14 * Math.sin(u * 15 + 1.2)),
      rot: (u) => 0.3 + 0.55 * u,
      color: 'core', color2: 'accent', glow: 1,
      p: { radius: 0.95, spikes: 4, sharp: 1.7, inner: 0.22, jitter: 0.15 },
    });

    // ---- a shooting star streaking across the upper sky
    const sx = Math.min(1.12, opening * 0.95) * (0.7 + 0.3 * Math.min(k, 1.2)) * k;
    fx.ribbon({
      name: 'shootingStar', at: 1.12, dur: 0.68,
      path: (s: number): [number, number, number] => [
        -sx + 2 * sx * s,
        (1.0 - 0.55 * s + 0.08 * Math.sin(s * Math.PI)) * k,
        (-0.36 + 0.14 * s - 0.03 * Math.sin(s * Math.PI)) * k,
      ],
      head: (u) => clamp01(u * 1.5),
      tail: (u) => clamp01(u * 1.5 - 0.46),
      width: (u) => 0.14 * shoot * k * (1 - u ** 6),
      taper: (s) => s ** 1.2,
      color: ['secondary', 'accent', 'core'],
      glow: 0.9, segments: 18,
    });

    // ---- the fixed beams that frame the top and bottom of the opening
    const railHalf = 0.09 * k;
    const railBound = (opening + 0.16) * k;
    const railX = railBound / INSET;
    const railY = railHalf / INSET;
    const railY0 = roofH - railHalf;
    const railCommon = {
      name: 'roof', dur: D, size: [railX, railY] as readonly [number, number],
      facing: 'upright' as const,
      color: 'primary' as const, color2: 'secondary' as const, color3: 'accent' as const,
      alpha: roofGone, glow: 0.1, p: { edge: INSET },
    };
    fx.shape(roofRail, { ...railCommon, pos: [0, railY0, 0] as Vec3 });
    fx.shape(roofRail, { ...railCommon, pos: [0, -railY0, 0] as Vec3, rot: Math.PI });

    // ---- the two shingled roof halves: solid slabs with thickness that slide apart, recede into depth and lean
    //      open; the painted shingle faces stand upright on the slabs' front faces and meet again before vanishing
    const slab = roofSlab(PANEL_W * SLAB_INSET_X, ROOF_H * SLAB_INSET_Z, THICK);
    const panel = {
      name: 'roof', dur: D, size: [panelW / INSET, roofH / INSET] as readonly [number, number],
      color: 'primary' as const, color2: 'secondary' as const, color3: 'accent' as const,
      alpha: roofGone, glow: 0.1,
    };
    // The slabs fade out well before the shingle faces do, so a flat theme's shrinking face never uncovers one.
    const slabGone = (u: number): number => roofGone(u) ** 16;
    const panelSolid = {
      name: 'roof', dur: D, geometry: slab, size: k,
      color: 'dark' as const, color2: 'dark' as const, color3: 'accent' as const,
      alpha: slabGone, rim: 0.6, emissive: soft ? 0.12 : 0.04, fallback: 'none' as const,
      variation: 0, count: 1,
    };
    fx.mesh({
      ...panelSolid,
      pos: [-panelW, (thick * 0.5) * cosT, 0],
      rot: -yaw,
      tilt: (u): number => -lean(u),
      radius: (u) => -(shift(u) / cosT),
    });
    fx.shape(roofPanel, {
      ...panel,
      pos: (u): Vec3 => [-(panelW + shift(u)), 0, -recede(u) + FACE_EPS],
      rot: (u) => lean(u),
      facing: [-sinT, 0, cosT],
      p: { side: 1, courses, seam: seamAt },
    });
    fx.mesh({
      ...panelSolid,
      pos: [panelW, (thick * 0.5) * cosT, 0],
      rot: yaw,
      tilt: (u) => lean(u),
      radius: (u) => shift(u) / cosT,
    });
    fx.shape(roofPanel, {
      ...panel,
      pos: (u): Vec3 => [panelW + shift(u), 0, -recede(u) + FACE_EPS],
      rot: (u) => -lean(u),
      facing: [sinT, 0, cosT],
      p: { side: -1, courses, seam: seamAt },
    });

    // ---- stardust drifting out of the opening
    fx.sprites({
      name: 'stardust', sprite: 'mote', count: Math.round(dust * n), at: 0.24 * D, emit: 0.35 * D,
      life: [0.6, 1.1],
      from: { shape: 'box', w: Math.max(0.12, opening * k * 1.4), h: 0.3 * k, at: [0, 0.1 * k] },
      dir: Math.PI / 2, spread: 0.95, speed: [0.35, 1.05], gravity: -0.24, drag: 0.65,
      // The motes leave the opening plane and drift out toward the viewer, fanning through a shallow volume.
      depthOffset: (p) => 0.02 + p.u * (0.18 + 0.34 * p.r[3]) + (p.r[2] - 0.5) * 0.10,
      size: [0.035 * k, 0.08 * k],
      sizeOver: (u) => 0.3 + 0.7 * Math.sin(Math.min(1, u * 4) * Math.PI * 0.5) * (1 - 0.4 * u),
      alphaOver: (u) => (u < 0.15 ? u / 0.15 : u < 0.7 ? 1 : clamp01((1 - u) / 0.3)),
      color: ['core', 'accent', 'primary'], glow: 0.85, wobble: { amp: 0.07 * k, freq: 4.5 },
    });

    // ---- the roof's rumble as it starts to part, and starlight's first breath
    fx.feel({ at: OPEN_AT * D, shake: 0.07 });
    fx.sound('sweep', { at: OPEN_AT * D, volume: 0.35 });
    fx.sound('sparkle', { at: (OPEN_FULL + 0.03) * D, volume: 0.45 });
    fx.sound('whoosh', { at: CLOSE_AT * D, volume: 0.25 });
  },
});
