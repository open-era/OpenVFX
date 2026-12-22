import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { floorPuddle, sillFilm, spillSheet, wetPane } from '../../shapes/water-window-sill-overflow.ts';

type Params = 'sillWidth' | 'sheetWidth' | 'filmDrop' | 'flowRate' | 'dropSize' | 'streams' | 'tongues' | 'poolSpread' | 'splash';

// Whole play in seconds: 30 frames at 15 fps (toon) and 24 at 12 fps (pixel), so the loop steps evenly.
const PERIOD = 2;
const RELEASE = 0.6;

// Where the window stands in world units (floor y = 0, +y up, +z toward the viewer). The origin is on the floor under
// the front lip of the sill: the sill board projects forward from the wall, the window frame stands behind it, and the
// water pools on the sill top, rolls over the lip and lands in a puddle on the floor below.
const TOP = 1.18;
const SILL_T = 0.17;
const APRON = 0.12;
const DEPTH = 0.62;
const LIP_Z = 0.20;
const SILL_AWAY = DEPTH * 0.5 - LIP_Z;
const FRAME_Z = -0.47;
const FRAME_AWAY = -FRAME_Z;
const FRAME_T = 0.14;
const FRAME_H = 0.98;
const JAMB = 0.15;
const RAIL = 0.22;
const MULL = 0.055;
const PANE_Z = -0.445;
const PUDDLE_Z = 0.26;

const closeAll = { size: keys([0, 1], [0.30, 1], [0.86, 0]) };
const closeSprites = { size: keys([0, 1], [0.34, 0], [1, 0]) };

const WET_ROLES = ['primary', 'secondary', 'accent'] as const;

/** Hue distance in degrees from water blue (205), 180 for a grey. */
function waterHue(c: readonly [number, number, number]): number {
  const max = Math.max(c[0], c[1], c[2]);
  const chroma = max - Math.min(c[0], c[1], c[2]);
  if (chroma < 0.15) return 180;
  const h = max === c[0] ? (c[1] - c[2]) / chroma : max === c[1] ? (c[2] - c[0]) / chroma + 2 : (c[0] - c[1]) / chroma + 4;
  const deg = ((h * 60) % 360 + 360) % 360;
  const d = Math.abs(deg - 205);
  return Math.min(d, 360 - d);
}

/** Perceived brightness of a resolved role colour. */
function brightness(c: readonly [number, number, number]): number {
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

/**
 * Paint the water from the theme's own palette: its most watery role as the body, the next most watery as the deep
 * shade (or the body again when the palette has only one blue), and the brighter of the remaining roles for glints.
 * All three stay roles, so a game's colours for the play or a part still reach every drop and sheet.
 */
function waterRoles(fx: Fx<Params>): { body: Role; shade: Role; glint: Role } {
  const ranked = WET_ROLES.map((r) => ({ r, d: waterHue(fx.look.rgb[r]), b: brightness(fx.look.rgb[r]) }))
    .sort((a, b) => a.d - b.d);
  const first = ranked[0]!;
  const body: Role = first.d <= 90 ? first.r : 'primary';
  const second = ranked[1]!;
  const shade: Role = second.d <= 105 ? second.r : body;
  const rest = ranked.filter((x) => x.r !== body && x.r !== shade).sort((a, b) => b.b - a.b);
  const glint: Role = rest[0]?.r ?? body;
  return { body, shade, glint };
}

/** Shared builder: `calm` builds the reduced-motion version with slower flow and fewer marks. */
function make(fx: Fx<Params>, calm: boolean): void {
  const {
    sillWidth: WS, sheetWidth, filmDrop, flowRate, dropSize, streams, tongues, poolSpread, splash,
  } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const cycles = calm ? 1 : 2;
  const quiet = calm ? 0.5 : 1;
  const phase = fx.rand.angle();
  const run0 = fx.rand.next();
  const seed = fx.rand.range(1.2, 8.6);
  const { body, shade, glint } = waterRoles(fx);
  const inked = fx.look.outline > 0.05;
  // Compensate for the flat themes' boost on small marks, so a bead stays a drop in toon and pixel too.
  const sizeK = 1 / (1 + 0.55 * (fx.look.chunk - 1));

  // Sill and window geometry from the sill width.
  const innerX = WS - JAMB;
  const frameTop = TOP + FRAME_H;
  const railBottom = frameTop - RAIL;
  const sillOutline: readonly (readonly [number, number])[] = [
    [-WS, TOP], [WS, TOP], [WS, TOP - SILL_T], [WS * 0.86, TOP - SILL_T],
    [WS * 0.86, TOP - SILL_T - APRON], [-WS * 0.86, TOP - SILL_T - APRON],
    [-WS * 0.86, TOP - SILL_T], [-WS, TOP - SILL_T],
  ];
  const frameOutline: readonly (readonly [number, number])[] = [
    [-WS, TOP], [-WS, frameTop], [WS, frameTop], [WS, TOP],
    [innerX, TOP], [innerX, railBottom], [MULL, railBottom], [MULL, TOP],
    [-MULL, TOP], [-MULL, railBottom], [-innerX, railBottom], [-innerX, TOP],
  ];

  const paneHalfW = innerX + 0.015;
  const paneBottom = TOP - 0.06;
  const paneTop = TOP + FRAME_H - RAIL + 0.01;
  const paneHalfH = (paneTop - paneBottom) * 0.5;
  const paneY = (paneTop + paneBottom) * 0.5;

  const spillHalfW = WS * sheetWidth;
  const sheetHalfW = spillHalfW + 0.08;
  const sheetHalfH = filmDrop * 0.5;
  const sheetY = TOP - sheetHalfH;

  const puddleHalfW = WS * (0.64 + 0.34 * poolSpread);
  const puddleHalfD = 0.36 + 0.22 * poolSpread;

  const sweep = (u: number): number => phase + TAU * cycles * u;
  const scroll = (u: number): number => run0 + cycles * u;

  // 1. The wet glass pane of the window, upright behind the frame in real space.
  fx.shape(wetPane, {
    name: 'window', facing: 'upright', pos: [0, paneY, PANE_Z], size: [paneHalfW, paneHalfH],
    color: body, color2: glint, color3: shade, glow: 0.08,
    p: { ax: paneHalfW / paneHalfH, phase: sweep, run: scroll, seed },
    close: closeAll,
  });

  // 2. The window sill board: a solid slab with a narrow apron underneath, cut from its front outline and extruded
  //    across the wall depth.
  fx.mesh({
    name: 'sill', geometry: { kind: 'extrude', outline: sillOutline, depth: DEPTH, bevel: 0.022 },
    size: 1, count: 1, variation: 0, pos: [0, SILL_AWAY, 0],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.36, emissive: 0.05,
    fallback: 'none', close: closeAll,
  });

  // 3. The window frame standing on the back of the sill: two jambs, a top rail and a centre mullion.
  fx.mesh({
    name: 'window', geometry: { kind: 'extrude', outline: frameOutline, depth: FRAME_T, bevel: 0.015 },
    size: 1, count: 1, variation: 0, pos: [0, FRAME_AWAY, 0],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.32, emissive: 0.04,
    fallback: 'none', close: closeAll,
  });

  // 4. The puddle on the floor beneath the fall, lying on the ground plane.
  fx.shape(floorPuddle, {
    name: 'puddle', space: 'ground', pos: [0, -PUDDLE_Z, 0.008], size: [puddleHalfW, puddleHalfD],
    color: body, color2: shade, color3: glint, glow: 0.10,
    p: {
      ax: puddleHalfW / puddleHalfD, phase: sweep, run: scroll, seed, tongues,
      spillq: (spillHalfW * 0.82) / puddleHalfD,
    },
    close: closeAll,
  });

  // 5. Rainwater gathered on the sill top, its front edge spilling in tongues toward the lip.
  fx.shape(sillFilm, {
    name: 'pool', space: 'ground', pos: [0, SILL_AWAY, TOP + 0.008], size: [WS, DEPTH * 0.5],
    color: body, color2: shade, color3: glint, glow: 0.12,
    p: { tongues, phase: sweep, spill: sheetWidth },
    close: closeAll,
  });

  // 6. The sheet of water rolling over the lip and hanging down the front of the sill, standing upright at the lip.
  fx.shape(spillSheet, {
    name: 'sheet', facing: 'upright', pos: [0, sheetY, LIP_Z + 0.008], size: [sheetHalfW, sheetHalfH],
    color: body, color2: shade, color3: glint, glow: 0.16,
    p: { wx: spillHalfW / sheetHalfW, tongues, phase: sweep },
    close: closeAll,
  });

  // 7. Falling water: one channel per stream across the lip. Each channel has a planar disc for the flat projection
  //    and a spatial sphere just in front of the lip for 3D hosts, with thin streaks and plump beads falling together.
  const n = Math.max(2, Math.round(streams));
  const fallRate = flowRate * fx.intensity * quiet / n;
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0.5;
    const x = (t * 2 - 1) * spillHalfW * 0.86 + fx.rand.range(-0.07, 0.07) * spillHalfW;
    const zc = LIP_Z + fx.rand.range(0.10, 0.22);
    const mouth = 0.045 + 0.03 * fx.rand.next();
    const lean = fx.rand.range(-0.09, 0.09);
    fx.sprites({
      name: 'drops', sprite: inked ? 'disc' : 'streak', rate: fallRate * 0.62, life: 0.5,
      from: { shape: 'disc', at: [x, TOP - 0.05], r: mouth },
      flight: { from3d: { shape: 'sphere', at: [x, TOP - 0.05, zc], r: mouth }, tilt: 0.18 },
      dir: -Math.PI / 2 + lean, spread: 0.42, speed: [0.02, 0.24], gravity: 8.6,
      size: [dropSize * 0.20 * k * sizeK, dropSize * 0.32 * k * sizeK],
      aspect: inked ? [1.8, 2.8] : [2.6, 4.4], rot: 'velocity',
      sizeOver: keys([0, 0.30], [0.10, 1], [0.86, 0.92], [1, 0]),
      color: [glint, body, shade],
      alphaOver: keys([0, 0], [0.08, 1], [0.84, 1], [1, 0]), glow: 0.22,
      close: closeSprites,
    });
    fx.sprites({
      name: 'drops', sprite: 'mote', rate: fallRate * 0.38, life: 0.5,
      from: { shape: 'disc', at: [x + lean * 0.2, TOP - 0.06], r: mouth },
      flight: { from3d: { shape: 'sphere', at: [x + lean * 0.2, TOP - 0.06, zc + 0.03], r: mouth }, tilt: 0.20 },
      dir: -Math.PI / 2 + lean * 1.4, spread: 0.42, speed: [0.02, 0.24], gravity: 8.6,
      size: [dropSize * 0.42 * k * sizeK, dropSize * 0.72 * k * sizeK], aspect: [0.85, 1.25], rot: [-0.5, 0.5],
      sizeOver: keys([0, 0.28], [0.12, 1], [0.86, 0.95], [1, 0.25]),
      color: [glint, body, shade],
      alphaOver: keys([0, 0], [0.08, 1], [0.84, 1], [1, 0]), glow: 0.25,
      close: closeSprites,
    });
  }

  // 8. Splash droplets leaping off the wet floor where the falling streams strike.
  fx.field({
    name: 'splash', sprite: 'mote', rate: splash * fx.intensity * quiet, life: 0.5,
    from3d: { shape: 'box', at: [0, 0.05, LIP_Z + 0.20], w: spillHalfW * 1.80, h: 0.06, d: 0.32 },
    from: { shape: 'box', w: spillHalfW * 1.80, h: 0.06, at: [0, 0.05] },
    dir: Math.PI / 2, spread: 1.9, speed: [0.35, 1.55], gravity: 7.5, tilt: 0.15,
    size: [dropSize * 0.30 * k, dropSize * 0.58 * k], aspect: [0.9, 1.4], rot: 'velocity',
    sizeOver: keys([0, 0.15], [0.1, 1], [0.8, 0.86], [1, 0]),
    color: [glint, body, shade],
    alphaOver: keys([0, 0.06], [0.06, 1], [0.78, 1], [1, 0]), glow: 0.28,
    close: closeSprites,
  });

  // Sound: the steady wash of the spill and a soft drip as a tongue lets go.
  fx.sound('water', { loop: true, volume: 0.28, pitch: calm ? 1.0 : 1.12 });
  fx.sound('drip', { at: 0.45, volume: 0.16, pitch: 1.2 });
}

export default defineEffect({
  id: 'water.window-sill-overflow',
  title: 'Rainwater spilling over a window sill',
  category: 'water',
  use: 'Place centred on a window sill when rainwater gathers on the ledge and spills over the front lip in a sheet and falling drops onto the floor below.',
  find: {
    en: [
      'rainwater spilling over window sill', 'rain water spilling over a window sill', 'water overflowing the window sill',
      'sill runoff pouring off the ledge', 'rain running off the window ledge',
    ],
    zh: ['雨水从窗台溢出', '窗台积水溢出流下', '雨水漫过窗沿', '窗台漏水'],
  },
  events: ['weather.rain', 'weather.storm'],
  timing: 'loop', duration: PERIOD, release: RELEASE,
  extent: 1.55, extentMax: 2.3, center: [0, 0.68],
  kind: 'liquid', objects: ['sill', 'window'], elemental: true,
  params: {
    sillWidth: { default: 1.5, min: 1.05, max: 2, about: 'Half-width of the window sill and frame in units.' },
    sheetWidth: { default: 0.68, min: 0.4, max: 0.92, about: 'Share of the sill width covered by the overflowing sheet.' },
    filmDrop: { default: 0.55, min: 0.32, max: 0.86, about: 'How far the film hangs down the front of the sill before it breaks into drops.' },
    flowRate: { default: 52, min: 18, max: 86, about: 'Falling water streaks and beads per second.' },
    dropSize: { default: 0.14, min: 0.09, max: 0.19, about: 'Size of the falling drops and beads.' },
    streams: { default: 3, min: 2, max: 4, about: 'Number of separate falling streams draining over the lip.' },
    tongues: { default: 5, min: 3, max: 8, about: 'Number of flowing tongues and splash points across the spill.' },
    poolSpread: { default: 1, min: 0.6, max: 1.35, about: 'Spread of the puddle gathered on the floor below the sill.' },
    splash: { default: 16, min: 6, max: 32, about: 'Splash droplets thrown up per second where the water lands.' },
  },
  variants: {
    downpour: {
      about: 'A heavy storm forces a broad sheet and a thick fall of drops over the whole sill.',
      colors: ['#9fdcff', '#2f6fb8', '#e8fbff'],
      params: { sheetWidth: 0.9, flowRate: 80, dropSize: 0.17, streams: 4, splash: 28, poolSpread: 1.25, tongues: 7 },
    },
    drizzle: {
      about: 'A light drizzle leaves a narrow, slow trickle of small drops and a small puddle.',
      params: { sheetWidth: 0.42, filmDrop: 0.34, flowRate: 20, dropSize: 0.095, streams: 2, tongues: 3, poolSpread: 0.68, splash: 8 },
      speed: 0.8,
    },
    moonlit: {
      about: 'Cold moonlit water spills in silver-blue streams and gathers in a wide still puddle.',
      colors: ['#cfe4ff', '#4a6ab0', '#ffffff'],
      params: { sheetWidth: 0.78, flowRate: 36, dropSize: 0.13, poolSpread: 1.3, splash: 10 },
      speed: 0.85,
    },
    weathered: {
      about: 'Weathered timber sill and misted old glass with a slow steady leak.',
      parts: {
        sill: { colors: ['#a07a4e', '#4f3419', '#f0d4a2'] },
        window: { colors: ['#5b6a72', '#2c373d', '#dfe9ef'] },
      },
      params: { flowRate: 30, sheetWidth: 0.62, filmDrop: 0.74 },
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
