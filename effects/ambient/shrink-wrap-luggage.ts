import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import {
  filmRollSpool,
  steelTurntable,
  suitcaseBody,
  suitcaseHandle,
  suitcaseWheel,
  turntableLug,
  turntablePlatter,
  wrappedSuitcase,
} from '../../shapes/ambient-shrink-wrap-luggage.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param =
  | 'bagSize'
  | 'spinSpeed'
  | 'filmSheen'
  | 'wrapLayers'
  | 'ribbonWidth'
  | 'spoolTravel'
  | 'platterRadius'
  | 'glints';

// 2 seconds: whole number of frames at both 15 fps (30) and 12 fps (24), so stepped themes loop seamlessly.
const PERIOD = 2;
const RELEASE = 0.5;

/** Clean shrink-shut curve over the release: brief wrap-finish pulse, then solid collapse to 0 with no ghosting. */
function closeSnap(e: number): number {
  if (e < 0.14) return 1 + 0.06 * ease.out(e / 0.14);
  return 1.06 * (1 - ease.in(Math.min(1, (e - 0.14) / 0.56)));
}

/** Faster retraction for the side film ribbon and spool so no thin detached ribbon lingers during close. */
function closeFilm(e: number): number {
  if (e < 0.1) return 1 + 0.04 * ease.out(e / 0.1);
  return 1.04 * (1 - ease.in(Math.min(1, (e - 0.1) / 0.34)));
}

/**
 * Luggage shrink-wrap turntable loop. `calm` is the reduced-motion version: the suitcase, turntable and film spool
 * hold steady in place while the pale film sheen breathes softly and dust glints drift gently without rapid spin.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const S = fx.p.bagSize;
  const spinTurns = calm ? 0 : Math.round(fx.p.spinSpeed);
  const sheen = fx.p.filmSheen;
  const layers = Math.round(fx.p.wrapLayers);
  const ribW = fx.p.ribbonWidth * S;
  const stroke = calm ? fx.p.spoolTravel * 0.25 : fx.p.spoolTravel;
  const platR = fx.p.platterRadius * S;
  const glintRate = fx.p.glints * fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const omega = (TAU * spinTurns) / PERIOD;

  // When a game recolours one part on its own, paint its hot highlight with `primary` so a single colour given to
  // that part never washes out to white (or dark ink on a light backdrop).
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const closeScale = flat ? (e: number) => (closeSnap(e) < 0.24 ? 0 : closeSnap(e)) : closeSnap;
  const filmCloseScale = flat ? (e: number) => (closeFilm(e) < 0.22 ? 0 : closeFilm(e)) : closeFilm;
  const closeSpin = (e: number): number => 1 + spinTurns * (RELEASE / PERIOD) * e * 0.6;
  const bagScale = 1.18 * S * k;
  const baseZ = 0.14 * S - (0.214 * platR + 0.59 * bagScale);
  const topDeckZ = baseZ + 0.214 * platR;
  const bagCenterY = 0.14 * S;
  const deckY = baseZ + 0.14 * platR;
  const spoolX = Math.max(platR * 0.85, 0.96 * S) + 0.34 * S;
  const spoolY = (u: number): number => bagCenterY + stroke * S * Math.sin(u * TAU);
  const suitcaseRot = (u: number): number => TAU * spinTurns * u;

  // Point on the rotating suitcase's rounded outer perimeter at world azimuth theta (0 = right, PI/2 = front +z, PI = left).
  const perimeterAt = (theta: number, rotA: number, hx: number, hd: number): [number, number] => {
    const dx = Math.cos(theta);
    const dz = Math.sin(theta);
    const ca = Math.cos(rotA);
    const sa = Math.sin(rotA);
    const dlx = dx * ca + dz * sa;
    const dly = dx * sa - dz * ca;
    const denom = Math.pow(Math.abs(dlx / hx), 4) + Math.pow(Math.abs(dly / hd), 4);
    const r = Math.pow(Math.max(denom, 1e-6), -0.25);
    const lx = dlx * r;
    const ly = dly * r;
    return [lx * ca + ly * sa, lx * sa - ly * ca];
  };

  // ---- 1. Solid rotating brushed-steel turntable platter seated beneath the suitcase with 8 spinning lugs.
  fx.mesh({
    name: 'turntable',
    geometry: turntablePlatter,
    pos: [0, 0, baseZ],
    size: () => platR,
    rot: suitcaseRot,
    variation: 0,
    color: own('turntable') ? 'primary' : 'secondary',
    color2: 'primary',
    color3: hot('turntable'),
    rim: 0.65,
    emissive: soft ? 0.2 : 0,
    close: { size: closeScale },
    fallback: {
      shape: steelTurntable,
      spec: {
        name: 'turntable',
        pos: [0, deckY],
        size: platR / 0.76,
        color: own('turntable') ? 'primary' : 'secondary',
        color2: 'primary',
        color3: hot('turntable'),
        glow: soft ? 0.35 : 0,
        p: { radius: 0.76, spin: spinTurns, turn: 1, sheen },
        close: { size: closeScale, p: { turn: closeSpin } },
      },
    },
  });
  const ribbonFadeClose = { size: keys([0, 1], [0.14, 0]), alpha: keys([0, 1], [0.14, 0]) };
  const lugClose = { size: keys([0, 1], [0.14, 0]) };
  fx.mesh({
    name: 'turntable',
    geometry: 'ring3',
    pos: [0, 0, baseZ + 0.12 * platR],
    size: () => platR,
    rot: suitcaseRot,
    variation: 0,
    color: own('turntable') ? 'primary' : 'secondary',
    color2: 'primary',
    color3: hot('turntable'),
    rim: 0.65,
    emissive: soft ? 0.22 : 0,
    close: { size: closeScale },
    fallback: 'none',
  });
  fx.mesh({
    name: 'turntable',
    geometry: turntableLug,
    count: 8,
    pos: [0, 0, baseZ + 0.195 * platR],
    radius: () => 0.76 * platR,
    size: () => platR,
    rot: suitcaseRot,
    variation: 0,
    color: own('turntable') ? 'secondary' : 'accent',
    color2: 'secondary',
    color3: hot('turntable'),
    rim: 0.6,
    emissive: soft ? 0.18 : 0,
    close: lugClose,
    fallback: 'none',
  });

  // ---- 2. Soft overhead booth spotlight glow recessed behind the wrapped suitcase on soft-edged themes.
  if (soft) {
    fx.shape(glow, {
      name: 'suitcase',
      pos: [0, bagCenterY + 0.08 * S, -0.28 * S],
      size: [1.18 * S, 1.32 * S],
      color: 'primary',
      color2: hot('suitcase'),
      alpha: (u) => (0.18 + 0.1 * Math.cos(u * TAU * Math.max(1, Math.abs(spinTurns)))) * Math.min(sheen, 1.5),
      glow: 0.9,
      p: { power: 1.8 },
      close: { alpha: keys([0, 1], [0.65, 0]) },
    });
  }

  // ---- 3. Solid rotating hard-shell suitcase (ribbed body, open handle arch, casters) anchored on the turntable hub.
  const bagMeshBase = {
    name: 'suitcase',
    pos: [0, 0, topDeckZ] as Vec3,
    size: () => bagScale,
    rot: suitcaseRot,
    variation: 0,
    rim: 0.72,
    emissive: soft ? 0.22 : 0,
    close: { size: closeScale },
  };
  fx.mesh({
    ...bagMeshBase,
    geometry: suitcaseBody,
    color: 'primary',
    color2: 'secondary',
    color3: hot('suitcase'),
    fallback: {
      shape: wrappedSuitcase,
      spec: {
        name: 'suitcase',
        pos: [0, bagCenterY],
        size: bagScale,
        color: 'primary',
        color2: 'secondary',
        color3: hot('suitcase'),
        glow: soft ? 0.35 : 0,
        p: { spin: spinTurns, turn: 1, layers, sheen },
        close: { size: closeScale, p: { turn: closeSpin } },
      },
    },
  });
  fx.mesh({
    ...bagMeshBase,
    geometry: suitcaseHandle,
    color: own('suitcase') ? 'primary' : 'secondary',
    color2: 'primary',
    color3: hot('suitcase'),
    fallback: 'none',
  });
  fx.mesh({
    ...bagMeshBase,
    geometry: suitcaseWheel,
    count: 2,
    radius: () => 0.31 * bagScale,
    color: own('suitcase') ? 'primary' : 'secondary',
    color2: 'primary',
    color3: hot('suitcase'),
    close: lugClose,
    fallback: 'none',
  });

  // Spiral cling-film wrap bands hugging all four faces and corners of the rotating suitcase in 3D space.
  const wrapHx = 0.47 * bagScale;
  const wrapHd = 0.245 * bagScale;
  fx.ribbon({
    name: 'suitcase',
    path: (s, u): Vec3 => {
      const rotA = suitcaseRot(u);
      const theta = s * layers * TAU;
      const [wx, wz] = perimeterAt(theta, rotA, wrapHx, wrapHd);
      const wy = topDeckZ + (0.17 + 0.84 * s) * bagScale;
      return [wx, wy, wz];
    },
    width: (0.036 + 0.026 * Math.min(sheen, 1.4)) * S,
    taper: (s) => (s < 0.05 ? s / 0.05 : s > 0.95 ? (1 - s) / 0.05 : 1),
    color: own('suitcase') ? ['primary', 'secondary'] : ['accent', hot('suitcase'), 'accent'],
    alpha: flat ? 0.92 : 0.42 + 0.24 * Math.min(sheen, 1.4),
    glow: soft ? 0.5 : 0,
    segments: 68,
    close: ribbonFadeClose,
  });

  // ---- 4. Continuous taut 3D cling-film ribbon feeding from the side spool around the rotating suitcase front face.
  const feedHx = 0.484 * bagScale;
  const feedHd = 0.26 * bagScale;
  const filmRibbonClose = ribbonFadeClose;

  fx.ribbon({
    name: 'filmRibbon',
    path: (s, u): Vec3 => {
      const rotA = suitcaseRot(u);
      const sy = spoolY(u);
      const bagY = bagCenterY + 0.72 * (sy - bagCenterY);
      const [edgeX, edgeZ] = perimeterAt(0, rotA, feedHx, feedHd);
      if (s <= 0.45) {
        // Feed span: dispenser roll front edge -> right corner of the rotating suitcase in 3D.
        const t = s / 0.45;
        const startX = spoolX - 0.06 * S;
        const startZ = 0.03 * S;
        const x = startX + (edgeX - startX) * t;
        const z = startZ + (edgeZ - startZ) * t;
        const sag = Math.sin(t * Math.PI) * 0.03 * S;
        const y = sy + (bagY - sy) * t - sag;
        return [x, y, z];
      }
      // Wrap span: hugs around the front rounded perimeter from right edge (0) across front (+z) to left edge (PI).
      const t = (s - 0.45) / 0.55;
      const [wx, wz] = perimeterAt(t * Math.PI, rotA, feedHx, feedHd);
      const bow = Math.sin(t * Math.PI) * 0.03 * S;
      const pitch = t * 0.08 * S * (spinTurns < 0 ? -1 : 1);
      return [wx, bagY + pitch - bow, wz];
    },
    width: ribW,
    taper: (s) => (s < 0.06 ? 0.75 + 4 * s : s > 0.92 ? 0.75 + 3 * (1 - s) : 1),
    color: own('filmRibbon') ? ['primary', 'secondary'] : ['accent', hot('filmRibbon'), 'accent'],
    alpha: flat ? 1 : 0.72 + 0.16 * Math.min(sheen, 1.4),
    glow: soft ? 0.8 : 0,
    segments: 28,
    close: filmRibbonClose,
  });

  // ---- 5. Vertical cling-film dispenser roll riding its solid steel side carriage mast.
  const mastHeight = Math.max(1.75, (bagCenterY - baseZ + 0.65 * S + 0.28 * S) / S);
  fx.mesh({
    name: 'filmSpool',
    geometry: {
      kind: 'lathe',
      segments: 10,
      profile: [
        [0.16, 0],
        [0.16, 0.05],
        [0.05, 0.08],
        [0.05, mastHeight - 0.06],
        [0.09, mastHeight - 0.02],
        [0, mastHeight + 0.03],
      ],
    },
    pos: [spoolX + 0.05 * S, 0.14 * S, baseZ],
    size: () => S,
    variation: 0,
    color: own('filmSpool') ? 'primary' : 'secondary',
    color2: 'primary',
    color3: hot('filmSpool'),
    rim: 0.6,
    emissive: soft ? 0.16 : 0,
    close: { size: filmCloseScale },
    fallback: 'none',
  });
  fx.shape(filmRollSpool, {
    name: 'filmSpool',
    pos: (u): Vec3 => [spoolX, spoolY(u), 0.02 * S],
    size: 0.46 * S * k,
    color: own('filmSpool') ? 'primary' : 'accent',
    color2: 'secondary',
    color3: hot('filmSpool'),
    glow: soft ? 0.45 : 0,
    p: { width: 0.34, height: Math.min(0.7, 0.36 + 0.55 * fx.p.ribbonWidth), sheen },
    close: { size: filmCloseScale },
  });

  // ---- 6. Booth-light sheen glints & static dust specks orbiting the turntable (max life 1.0 s divides PERIOD = 2 s).
  if (fx.p.glints >= 1) {
    const shrinkClose = { size: keys([0, 1], [0.32, 0]) };

    // Crisp specular booth-light glints twinkling along the freshly wrapped suitcase corners in 3D.
    fx.sprites({
      name: 'sheenGlints',
      sprite: 'flare',
      rate: glintRate * 0.55,
      life: [0.5, 1.0],
      from: { shape: 'box', w: 0.95 * S, h: 1.05 * S, at: [0, bagCenterY] },
      dir: Math.PI / 2,
      spread: 1.4,
      speed: calm ? [0.12, 0.35] : [0.22, 0.58],
      gravity: calm ? -0.45 : -1.1,
      drag: 1.8,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.92 * S,
      size: soft ? [0.085, 0.15] : [0.06, 0.105],
      sizeOver: keys([0, 0.2], [0.25, 1], [0.74, 0.78], [1, 0]),
      alphaOver: flat ? undefined : fade(0.14, 0.32),
      color: own('sheenGlints') ? ['primary', 'secondary'] : ['core', 'accent'],
      glow: soft ? 1 : 0.35,
      close: shrinkClose,
    });

    // Fine static dust specks orbiting low around the steel turntable platter and settling under real gravity.
    fx.sprites({
      name: 'sheenGlints',
      sprite: 'mote',
      rate: glintRate * 0.45,
      life: [0.5, 1.0],
      from: { shape: 'box', w: platR * 1.8, h: platR * 0.65, at: [0, deckY] },
      dir: Math.PI / 2,
      spread: 2.6,
      speed: calm ? [0.15, 0.35] : [0.3, 0.72],
      gravity: calm ? 0.8 : 2.0,
      drag: 1.6,
      orbit: calm ? 0 : [omega * 0.4, omega * 0.8],
      depthOffset: (p) => (p.r[3] - 0.5) * platR * 1.5,
      size: [0.048, 0.084],
      sizeOver: keys([0, 0.35], [0.22, 1], [0.75, 0.76], [1, 0]),
      alphaOver: flat ? undefined : fade(0.12, 0.32),
      color: own('sheenGlints') ? ['primary', 'secondary'] : ['accent', 'primary', 'secondary'],
      glow: soft ? 0.75 : 0.15,
      close: shrinkClose,
    });
  }

  // ---- 7. Clean film-cut seal snap when stop() ends the wrap.
  if (flat) {
    fx.shape(solidRing, {
      name: 'filmRibbon',
      when: 'stop',
      dur: RELEASE * 0.72,
      pos: [0, bagCenterY, 0],
      facing: 'floor',
      size: 1.12 * S * k,
      color: own('filmRibbon') ? 'primary' : 'accent',
      color2: hot('filmRibbon'),
      glow: 0,
      p: { radius: keys([0, 0.4], [0.9, 0.92]), width: keys([0, 0.16], [0.3, 0.12], [0.85, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'filmRibbon',
      when: 'stop',
      dur: RELEASE * 0.75,
      pos: [0, bagCenterY, 0],
      facing: 'floor',
      size: 1.2 * S * k,
      color: own('filmRibbon') ? 'primary' : 'accent',
      color2: hot('filmRibbon'),
      alpha: keys([0, 0.25], [0.22, 0.85], [1, 0]),
      glow: 0.9,
      p: { radius: keys([0, 0.38], [1, 0.88]), width: keys([0, 0.14], [1, 0.025]), bloom: 0.75 },
    });
  }

  // ---- 8. Overhead booth light and soft continuous turntable motor hum + film-cut snap audio.
  fx.light({
    name: 'boothLight',
    pos: [0, bagCenterY + 0.55 * S],
    color: 'primary',
    intensity: (u) => (0.55 + 0.16 * Math.cos(u * TAU * Math.max(1, Math.abs(spinTurns)))) * Math.min(sheen, 1.5),
    radius: (2.6 + S * 1.4) * k,
    close: { alpha: keys([0, 1], [0.7, 0]) },
  });

  fx.sound('charge', { loop: true, volume: 0.22 });
  fx.sound('pop', { when: 'stop', volume: 0.58 });
}

export default defineEffect({
  id: 'ambient.shrink-wrap-luggage',
  title: 'Luggage Shrink Wrap',
  category: 'ambient',
  kind: 'orbit',
  objects: ['turntable', 'suitcase', 'filmSpool'],
  use: 'A hard-shell suitcase rotates steadily on a brushed-steel airport turntable while a clear cling-film ribbon feeds off a side roll, layering pale bands across the corners in a soft booth-light sheen.',
  find: {
    en: ['luggage shrink wrap', 'suitcase wrap', 'cling film', 'airport turntable', 'baggage wrap', 'plastic wrap', 'turntable spin'],
    zh: ['行李缠膜', '行李打包机', '保鲜膜打包', '转盘缠绕', '机场行李包装'],
  },
  events: ['ambient.dust', 'charge.gather'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.12,
  extent: 2.15,
  center: [0.35, -0.05],
  extentMax: 4.1,
  elemental: true,
  source: 'shrink-wrap-luggage/cling-film-turntable-spin',
  params: {
    bagSize: {
      default: 1.0,
      min: 0.55,
      max: 1.6,
      about: 'Scale of the hard-shell suitcase, brushed-steel turntable and side film roll.',
    },
    spinSpeed: {
      default: 1,
      min: -2,
      max: 3,
      about: 'Whole rotations the turntable makes per 2 s loop: positive spins one way, negative the other, 0 holds still; rounded to a whole number so the loop stays seamless.',
    },
    filmSheen: {
      default: 1.0,
      min: 0.25,
      max: 1.85,
      about: 'Brightness and sweep width of the booth-light sheen catching the wrapped cling film.',
    },
    wrapLayers: {
      default: 4,
      min: 2,
      max: 7,
      about: 'Number of pale cling-film bands wrapped across the suitcase shell and corners; rounded to a whole number.',
    },
    ribbonWidth: {
      default: 0.34,
      min: 0.14,
      max: 0.6,
      about: 'Width of the taut cling-film ribbon feeding off the dispenser roll onto the rotating suitcase, in units.',
    },
    spoolTravel: {
      default: 0.36,
      min: 0.08,
      max: 0.65,
      about: 'Vertical up-and-down stroke of the film roll carriage along the suitcase height, in units.',
    },
    platterRadius: {
      default: 1.12,
      min: 0.72,
      max: 1.65,
      about: 'Radius of the brushed-steel turntable platter beneath the suitcase, in units.',
    },
    glints: {
      default: 12,
      min: 0,
      max: 30,
      about: 'Booth-light sheen glints and static dust specks orbiting the turntable per second; 0 for none.',
    },
  },
  variants: {
    airportBooth: {
      about: 'A bright modern airport wrapping booth: cool cyan-steel turntable, crisp ice-blue cling film and brisk double spin.',
      colors: ['#66c7ff', '#314f75', '#d9f6ff'],
      params: { spinSpeed: 2, filmSheen: 1.45, wrapLayers: 5 },
    },
    amberCustoms: {
      about: 'A heavy amber customs wrap: thick golden-tinted film bands, wide ribbon and a slower, sturdy turntable.',
      colors: ['#f2a93b', '#6b3e1e', '#fff0a6'],
      speed: 0.78,
      params: { wrapLayers: 6, ribbonWidth: 0.54, bagSize: 1.18, filmSheen: 1.3 },
    },
    expressWrap: {
      about: 'A speedy carry-on wrap: compact suitcase spinning rapidly with a narrow teal film ribbon and lively glints.',
      colors: ['#4be8b8', '#225959', '#c8fff0'],
      scale: 0.85,
      params: { bagSize: 0.75, spinSpeed: 3, ribbonWidth: 0.22, glints: 24 },
    },
    matteCargo: {
      about: 'A quiet freight-pallet wrap: wide industrial slate turntable, minimal film layers, soft sheen and no orbiting glints.',
      colors: ['#8b78d6', '#332c54', '#c9c2ff'],
      params: { platterRadius: 1.55, filmSheen: 0.4, wrapLayers: 2, glints: 0 },
      parts: { sheenGlints: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
