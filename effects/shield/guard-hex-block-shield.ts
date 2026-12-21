import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, MarkShape, Role } from '../../core/index.ts';
import {
  blockContactStar,
  contactStarSolid,
  crossedGuardBrace,
  guardBraceSolid,
  hexGuardLattice,
  hexLatticeSolid,
  hexRimBarSolid,
} from '../../shapes/shield-guard-hex-block-shield.ts';

type GuardParams =
  | 'flareSize'
  | 'sparkCount'
  | 'hexCells'
  | 'crossAngle'
  | 'rimHold'
  | 'deflectReach'
  | 'chipCount'
  | 'sparkSpeed';

/** How far ricochet sparks stretch along their flight, by the mark shape the theme or game uses. */
const SPARK_STRETCH: Partial<Record<MarkShape, number>> = {
  streak: 1,
  drop: 0.95,
  triangle: 0.8,
  diamond: 0.7,
  glow: 0.5,
  disc: 0.4,
  petal: 0.5,
};

// The block lands at chest height H above the floor: a grounded 3D play, with the hex barrier and crossed
// forearm bars standing upright in space above the contact point.
const H = 1.85;
// 2D hosts draw solids elevated 30 degrees, so fallback shapes sit at cos(30 deg) of the solid's height.
const ELEV = Math.sqrt(0.75);
// Framing centre: between the elevated solids (0.866 H) and the 1:1 spatial streams (H).
const CENTER_Y = 1.72;

function buildGuard(fx: Fx<GuardParams>, reduced: boolean): void {
  const { flareSize, sparkCount, hexCells, crossAngle, rimHold, deflectReach, chipCount, sparkSpeed } = fx.p;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const k = Math.sqrt(fx.intensity);
  // Every layer closes cleanly by 0.56 s inside the 0.62 s duration so stepped flat/pixel themes end spotless.
  const endAll = 0.56;
  const guardTilt = (fx.rand.next() - 0.5) * 0.18;
  const latticeSpin = (fx.rand.next() - 0.5) * 0.2;

  // 1. Hexagonal honeycomb guard barrier: a real 3D honeycomb lattice of solid bars standing upright at the block
  //    height, snapping open briskly on impact, fanning out, then dropping away BEFORE the warm rim ends.
  const hexDur = Math.min(endAll - 0.14, 0.26 + rimHold * 0.32);
  const hexQuad = (flareSize / 0.72) * k;
  const hexLineW = (pixel ? 0.072 : soft ? 0.056 : 0.064) * Math.sqrt(1.15 / Math.max(flareSize, 0.55));
  const hexFan = keys([0, 0.26], [0.18, 1], [0.56, 0.96], [0.84, 0.4], [0.92, 0]);
  const hexWidth = keys([0, hexLineW * 1.2], [0.2, hexLineW], [0.74, hexLineW * 0.88], [0.91, 0]);
  // Denser honeycomb cells put more glowing bars in the barrier, so the lattice glows a little brighter.
  const cellDensity = Math.max(0, Math.min(1, (Math.min(hexCells, 4.5) - 2) / 2.5));
  const hexSize = (u: number): number => hexQuad * hexFan(u);
  const hexTilt = -(guardTilt + latticeSpin);
  const hexFallback = {
    shape: hexGuardLattice,
    spec: {
      name: 'hexLattice',
      at: 0,
      dur: hexDur,
      pos: [0, ELEV * H] as [number, number],
      size: hexQuad,
      rot: guardTilt + latticeSpin,
      color: 'primary' as const,
      color2: 'accent' as const,
      color3: hot('hexLattice'),
      alpha: fall(0.92),
      glow: soft ? 0.76 : 0.15,
      p: {
        fan: hexFan,
        cells: hexCells,
        width: hexWidth,
        wave: ramp(0.05, 1.12, ease.outCubic),
        glow: soft ? 0.72 : 0,
      },
    },
  };
  fx.mesh({
    name: 'hexLattice',
    at: 0,
    dur: hexDur,
    geometry: hexLatticeSolid(hexCells),
    pos: [0, 0, H],
    size: hexSize,
    tilt: hexTilt,
    color: 'primary',
    color2: 'accent',
    color3: hot('hexLattice'),
    rim: soft ? 0.82 + 0.1 * cellDensity : 0.32 + 0.08 * cellDensity,
    emissive: soft ? 0.45 + 0.2 * cellDensity : 0.1 + 0.08 * cellDensity,
    alpha: fall(0.92),
    fallback: hexFallback,
  });
  // The thick hexagonal rim: six accent-lit solid bar sides around the honeycomb lattice.
  for (let k = 0; k < 6; k += 1) {
    fx.mesh({
      name: 'hexLattice',
      at: 0,
      dur: hexDur,
      geometry: hexRimBarSolid(k),
      pos: [0, 0, H],
      size: hexSize,
      tilt: hexTilt,
      color: 'accent',
      color2: 'primary',
      color3: hot('hexLattice'),
      rim: soft ? 0.85 : 0.35,
      emissive: soft ? 0.5 : 0.12,
      alpha: fall(0.92),
      fallback: k === 0 ? hexFallback : 'none',
    });
  }

  // 2. Crossed forearm X-brace: two solid forearm plates crossing in space (one arm in front of the other), catching
  //    the strike and holding the warm lingering rim for `rimHold` after the lattice drops!
  const crossDur = Math.min(endAll, 0.18 + rimHold * 0.82);
  const crossQuad = (1.02 + 0.36 * (flareSize / 1.15)) * k;
  const baseCrossW = pixel ? 0.15 : 0.13;
  // Stays bold on contact, drops smoothly into a warm skin-hugging rim that lingers cleanly after hexLattice closes.
  const crossReach = keys([0, 0.56], [0.15, 0.72], [0.78, 0.68], [0.93, 0.36]);
  const crossWidth = keys([0, baseCrossW * 1.15], [0.16, baseCrossW], [0.74, baseCrossW * 0.68], [0.92, 0]);
  const crossHot = keys([0, 1.1], [0.2, 0.85], [0.55, 0.35], [0.9, 0]);
  const crossSize = (u: number): number => crossQuad * (crossReach(u) / 0.72);
  for (const side of [-1, 1] as const) {
    fx.mesh({
      name: 'guardCross',
      at: 0,
      dur: crossDur,
      geometry: guardBraceSolid(),
      pos: [0, side * 0.085, H],
      size: crossSize,
      tilt: side * crossAngle - guardTilt,
      color: 'secondary',
      color2: 'accent',
      color3: hot('guardCross'),
      rim: soft ? 0.8 : 0.35,
      emissive: soft ? 0.32 : 0.08,
      alpha: fall(0.9),
      fallback: side === 1
        ? {
            shape: crossedGuardBrace,
            spec: {
              name: 'guardCross',
              at: 0,
              dur: crossDur,
              pos: [0, ELEV * H],
              size: crossQuad,
              rot: guardTilt,
              color: 'secondary',
              color2: 'accent',
              color3: hot('guardCross'),
              alpha: fall(0.9),
              glow: soft ? 0.64 : 0.12,
              p: { angle: crossAngle, width: crossWidth, reach: crossReach, hot: crossHot, glow: soft ? 0.62 : 0 },
            },
          }
        : 'none',
    });
  }

  // 3. Six-pointed contact flare: a solid beveled star snapping right at the impact crosspoint for the opening frames.
  const flareDur = reduced ? 0.18 : 0.22;
  const starOpen = keys([0, 0.45], [0.22, 1], [0.65, 0.68], [0.92, 0]);
  const starTilt = guardTilt + Math.PI / 6;
  fx.mesh({
    name: 'impactFlare',
    at: 0,
    dur: flareDur,
    geometry: contactStarSolid(),
    pos: [0, 0, H],
    size: (u: number) => flareSize * 0.95 * k * starOpen(u),
    tilt: -starTilt,
    color: 'secondary',
    color2: 'primary',
    color3: hot('impactFlare'),
    rim: soft ? 0.9 : 0.4,
    emissive: soft ? 0.8 : 0.2,
    alpha: fall(0.88),
    fallback: {
      shape: blockContactStar,
      spec: {
        name: 'impactFlare',
        at: 0,
        dur: flareDur,
        pos: [0, ELEV * H],
        size: flareSize * 0.95 * k,
        rot: starTilt,
        color: 'secondary',
        color2: 'primary',
        color3: hot('impactFlare'),
        alpha: fall(0.88),
        glow: soft ? 0.92 : 0.2,
        p: { open: starOpen, sharp: 2.3, glow: soft ? 0.88 : 0 },
      },
    },
  });

  // 4. Twin symmetrical deflection ribbons showing the descending strike glancing wide past the crossed guard,
  //    their paths bowing through depth on opposite sides so the arcs sweep in space.
  const deflectDur = Math.min(endAll - 0.08, 0.32 + rimHold * 0.18);
  const deflectW = (0.17 + 0.055 * (flareSize / 1.15)) * k;
  const deflectWidthCurve = keys([0, deflectW * 0.42], [0.18, deflectW], [0.68, deflectW * 0.7], [0.9, 0]);
  const cosG = Math.cos(guardTilt);
  const sinG = Math.sin(guardTilt);
  const rotG = (x: number, y: number): [number, number] => [x * cosG - y * sinG, x * sinG + y * cosG];

  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'deflectRibbons',
      at: 0.015,
      dur: deflectDur,
      head: ramp(0.15, 1, ease.outCubic),
      tail: keys([0, 0], [0.42, 0], [0.92, 0.82]),
      width: deflectWidthCurve,
      taper: (s) => Math.sin(s * Math.PI * 0.92) * (0.35 + 0.65 * s),
      color: own('deflectRibbons') ? ['secondary', 'primary'] : soft ? ['secondary', 'secondary', 'accent'] : ['accent', 'secondary'],
      alpha: fall(0.88),
      glow: soft ? 0.82 : 0.15,
      segments: 18,
      path: (s, u) => {
        const sweep = ease.outCubic(u);
        const reach = deflectReach * (0.65 + 0.35 * sweep);
        const lx = side * s * reach;
        const ly = (0.38 * s - 0.44 * s * s) * reach * (reduced ? 0.45 : 1) + 0.08 * (1 - s);
        const lz = side * (0.30 * s * sweep) + 0.12 * s;
        const [rx, ry] = rotG(lx, ly);
        return [rx, H + ry, lz];
      },
    });
  }

  // 5. Ricochet impact sparks streaking cleanly past the outer hexagon rim under real gravity, fanning out in depth.
  const totalSparks = Math.max(4, Math.round(sparkCount * (reduced ? 0.45 : 1) * fx.intensity));
  const stretchAmt = pixel ? 0 : (SPARK_STRETCH[fx.look.sprites.spark] ?? 0.4) * (soft ? 1 : 0.45);
  const spd = sparkSpeed * (reduced ? 0.55 : 1);
  fx.sprites({
    name: 'blockSparks',
    sprite: 'spark',
    count: totalSparks,
    at: 0.01,
    emit: 0.035,
    life: [0.18, 0.36],
    from: { shape: 'ring', at: [0, H], r: flareSize * 0.28 },
    depthOffset: (p) => (p.r[3] - 0.5) * 0.9 * (0.3 + 0.7 * p.u),
    dir: Math.PI * 0.5 + guardTilt,
    spread: Math.PI * 1.45,
    speed: [spd * 0.46, spd],
    drag: 4.1,
    gravity: 5.2,
    size: pixel ? [0.062, 0.092] : [0.068, 0.112],
    aspect: [1 + 1.6 * stretchAmt, 1 + 3.4 * stretchAmt],
    rot: 'velocity',
    sizeOver: fall(0.32),
    alphaOver: fall(0.55),
    color: own('blockSparks') ? ['primary', 'secondary'] : soft ? ['core', 'primary', 'secondary'] : ['primary', 'secondary'],
    glow: soft ? 0.95 : 0.2,
  });

  // 6. Glowing hexagonal lattice flecks sheared off the barrier rim on contact, tumbling downward under real gravity,
  //    spreading through depth as they fly.
  const totalChips = Math.max(3, Math.round(chipCount * (reduced ? 0.45 : 1) * fx.intensity));
  fx.sprites({
    name: 'hexChips',
    sprite: 'shard',
    count: totalChips,
    at: 0.02,
    emit: 0.045,
    life: [0.2, 0.38],
    from: { shape: 'ring', at: [0, H], r: flareSize * 0.68 },
    depthOffset: (p) => (p.r[3] - 0.5) * 1.1 * (0.25 + 0.75 * p.u),
    spread: 1.8,
    speed: [1.5 * (reduced ? 0.5 : 1), 3.8 * (reduced ? 0.5 : 1)],
    drag: 3.3,
    gravity: 4.6,
    size: pixel ? [0.07, 0.105] : [0.082, 0.13],
    aspect: pixel ? [1, 1.35] : [1.15, 1.8],
    rot: pixel ? 0 : [0, 6.283],
    spin: reduced || pixel ? 0 : [-7, 7],
    sizeOver: keys([0, 0.5], [0.2, 1], [0.7, 0.85], [1, 0]),
    alphaOver: fall(0.58),
    color: own('hexChips') ? ['primary', 'secondary'] : soft ? ['secondary', 'accent', 'secondary'] : ['secondary', 'accent'],
    glow: soft ? 0.75 : 0.15,
  });

  // Crisp contact flash light at the block crosspoint.
  fx.light({
    name: 'light',
    at: 0,
    dur: 0.32,
    pos: [0, H],
    color: 'primary',
    intensity: (u) => fall(0.12)(u) * (0.9 + 0.4 * (flareSize / 1.15)),
    radius: flareSize * 2.4,
  });

  if (!reduced) {
    fx.feel({ at: 0, shake: 0.14, hitstop: 35, zoom: 0.03 });
  }

  // Timed fighting-game parry audio: crisp hex barrier snap, solid block thud, and warm rim settle.
  fx.sound('shield', { at: 0, pitch: 1.15, volume: 0.85 });
  fx.sound('hit', { at: 0.01, pitch: 1.36, volume: 0.65 });
  fx.sound('sparkle', { at: 0.14, pitch: 1.18, volume: 0.42 });
}

export default defineEffect({
  id: 'shield.guard-hex-block-shield',
  title: 'Guard Hex Block Shield',
  category: 'shield',
  kind: 'spray',
  objects: ['guardCross'],
  use: 'Two crossed forearms meet a strike and snap open a solid hexagonal honeycomb barrier that fans out, throws sparks, and drops into a warm lingering rim above the crossed guard; anchored on the floor under the block or parry contact point.',
  find: {
    en: ['guard block', 'hex shield', 'parry', 'forearm block', 'honeycomb barrier', 'deflect', 'fighting guard', 'block spark'],
    zh: ['格挡六边形护盾', '双臂格挡', '防反盾纹', '六角蜂窝护盾', '防御火花', '格挡闪光'],
  },
  events: ['hit.blocked', 'shield.hit'],
  timing: 'once',
  duration: 0.62,
  extent: 2.05,
  extentMax: 3.6,
  center: [0, CENTER_Y],
  elemental: true,
  source: 'guard-hex-block-shield/crossed-forearm-lattice-flare',
  params: {
    flareSize: {
      default: 1.15,
      min: 0.55,
      max: 1.75,
      about: 'Radius of the hexagonal guard lattice and contact flare in units.',
    },
    sparkCount: {
      default: 18,
      min: 4,
      max: 42,
      about: 'How many ricochet sparks spray outward from the crossed forearms on impact.',
    },
    hexCells: {
      default: 3.6,
      min: 2,
      max: 6,
      about: 'Density of the hexagonal honeycomb cells across the guard barrier.',
    },
    crossAngle: {
      default: 0.62,
      min: 0.32,
      max: 1.05,
      about: 'Half-angle of the crossed forearm guard brace in radians, from tight vertical to wide X.',
    },
    rimHold: {
      default: 0.42,
      min: 0.16,
      max: 0.56,
      about: 'Seconds the warm rim remains along the crossed forearms after the hex lattice snaps back.',
    },
    deflectReach: {
      default: 1.38,
      min: 0.7,
      max: 1.95,
      about: 'How far the left and right parry deflection arcs sweep outward from the contact point.',
    },
    chipCount: {
      default: 10,
      min: 3,
      max: 24,
      about: 'How many glowing hex-lattice flecks shear off the outer barrier edge on contact.',
    },
    sparkSpeed: {
      default: 8.8,
      min: 4,
      max: 13.5,
      about: 'Launch speed of the ricochet sparks flying off the guard in units per second.',
    },
  },
  variants: {
    perfectParry: {
      about: 'Golden just-frame perfect parry: wide blazing hex lattice, intense flare and a dense shower of fast sparks.',
      colors: ['#ffd94a', '#ff7b24', '#63f2ff', '#ffffff'],
      params: { flareSize: 1.55, sparkCount: 36, sparkSpeed: 12.5, deflectReach: 1.7 },
      shake: 1.6,
      hitstop: 1.5,
    },
    heavyGuard: {
      about: 'Bracing against a heavy overhead smash: dense steel-cyan honeycomb, wide X-brace and long warm rim hold.',
      colors: ['#4fd8ff', '#274782', '#ff8c42', '#eefaff'],
      speed: 0.82,
      params: { flareSize: 1.4, hexCells: 5.4, crossAngle: 0.92, rimHold: 0.54, chipCount: 20 },
    },
    lightJabBlock: {
      about: 'Quick block of a fast jab: compact violet lattice snapping shut briskly with sparse sparks and no deflection arcs.',
      speed: 1.35,
      colors: ['#b89cff', '#49318c', '#ff6ec7', '#ffffff'],
      params: { flareSize: 0.72, sparkCount: 8, rimHold: 0.2, chipCount: 4 },
      parts: { deflectRibbons: { off: true } },
    },
    jadeAegis: {
      about: 'Calm emerald martial ward: broad coarse honeycomb cells lingering warmly on the arms with no flying chips.',
      colors: ['#56e89a', '#1b6b4c', '#ffe066', '#f2fff8'],
      params: { hexCells: 2.3, flareSize: 1.3, rimHold: 0.54, sparkCount: 14 },
      parts: { hexChips: { off: true } },
    },
    raisedGuardFlash: {
      about: 'A bright yellow flash bursts where two raised forearms cross, leaving a brief gold rim along the guard.',
      colors: ['#ffed00', '#ffe51a', '#ffbd00', '#ffffba'],
      params: { crossAngle: 0.49, flareSize: 1.14, rimHold: 0.23, sparkCount: 7, sparkSpeed: 7.2 },
      parts: { hexLattice: { off: true }, hexChips: { off: true }, deflectRibbons: { off: true } },
    },
    crimsonCounter: {
      about: 'Aggressive scarlet counter-guard: fierce red-orange flare with fast wide ricochet sparks and no crossed brace.',
      colors: ['#ff4a4a', '#7d192a', '#ffd24c', '#fff2d9'],
      params: { flareSize: 1.25, sparkCount: 36, sparkSpeed: 13, deflectReach: 1.8 },
      parts: { guardCross: { off: true } },
    },
  },
  build(fx) {
    buildGuard(fx, false);
  },
  reduced(fx) {
    buildGuard(fx, true);
  },
});
