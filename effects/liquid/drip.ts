import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dripCrown, dripDrop, dripPendant, dripRipple } from '../../shapes/liquid-drip.ts';

type Params = 'height' | 'dropSize' | 'splash' | 'ripple' | 'swell' | 'viscosity' | 'droplets' | 'gloss';

// 4/3 s (1.333 s): exact whole number of stepped drawings in toon (20 at 15 fps) and pixel (16 at 12 fps).
const PERIOD = 4 / 3;
const RELEASE = 0.55;
const UP = Math.PI / 2;

/** Shared builder for normal and reduced-motion versions; `calm` softens the splash hop while keeping every beat clear. */
function make(fx: Fx<Params>, calm: boolean): void {
  const H = fx.p.height;
  const S = fx.p.dropSize;
  const k = Math.sqrt(fx.intensity);
  const splashScale = fx.p.splash;
  const rippleScale = fx.p.ripple;
  const visc = fx.p.viscosity;
  const gloss = fx.p.gloss;

  const soft = fx.look.edge > 0.2;
  const solid = fx.look.solid > 0.2 ? 1 : 0;
  const chunk = soft ? 1 : 1 + 0.28 * (fx.look.chunk - 1);

  // Subtle per-play natural variation so adjacent drips in a cave or leaky pipe are never identical clones.
  const dropJitter = 0.94 + 0.12 * fx.rand.next();
  const size = S * dropJitter;
  const xJit = (fx.rand.next() - 0.5) * 0.05;

  // Cycle breakdown: swell slowly at ceiling, stretch liquid neck, snap off at breakAt, fall to -H by landAt.
  const breakU = fx.p.swell;
  const breakAt = breakU * PERIOD;
  const stretchStartU = Math.max(0.2, breakU - (0.11 + 0.06 * visc));

  // Ceiling pendant quad: top meniscus (uv.y = 0.78) aligns exactly with world origin y = 0.
  const pendHalf = 0.45 * size * (0.86 + 0.28 * visc);
  const pendCenterY = -0.78 * pendHalf;
  // World y where the stretched bulb sits at the moment of pinch-off.
  const releaseY = -(0.79 + 0.34 * visc) * pendHalf;

  // Physical fall from releaseY down to floor line -H.
  const fallDist = Math.max(0.25, H + releaseY);
  const fallDur = Math.min(0.36, 0.13 + 0.095 * Math.sqrt(fallDist / 1.85));
  const landAt = breakAt + fallDur;
  const v0 = 0.45;
  const gBase = (2 * Math.max(0.1, fallDist - v0 * fallDur)) / (fallDur * fallDur);
  const gEff = gBase * Math.max(0, fx.look.gravity);
  const landX = xJit + Math.max(-1.2, Math.min(1.2, 0.5 * fx.look.wind * fallDur * fallDur));
  const reachesFloor = fx.look.gravity > 0.12;

  // Clean shrink-out close curves so flat and pixel themes never leave alpha ghosts after stop().
  const closeShrink = { size: keys([0, 1], [0.75, 0], [1, 0]) };
  const closeFast = { size: keys([0, 1], [0.45, 0], [1, 0]) };

  // ---- 1. Ceiling pendant drop: swells patiently from a tiny meniscus bead, stretches its neck, snaps, and recoils.
  // Recoil settles back to the exact starting meniscus size before u = 1 so the 1.333 s loop closes seamlessly.
  const recoilEndU = Math.min(0.96, breakU + 0.14);
  const pendSwell = (u: number): number => {
    if (u < breakU) return 0.22 + 0.78 * ease.inOut(u / breakU);
    if (u < recoilEndU) {
      const r = (u - breakU) / Math.max(0.01, recoilEndU - breakU);
      // Little surface-tension bounce as the residual ceiling bead snaps back up.
      return 0.22 + 0.14 * (1 - r) * Math.abs(Math.cos(r * TAU * 0.75));
    }
    return 0.22;
  };
  const pendStretch = (u: number): number => {
    if (u < stretchStartU || u >= breakU) return 0;
    return ease.in((u - stretchStartU) / Math.max(0.01, breakU - stretchStartU));
  };
  const pendNeck = (u: number): number => {
    if (u >= breakU) return 0;
    if (u < stretchStartU) return 1;
    const s = (u - stretchStartU) / Math.max(0.01, breakU - stretchStartU);
    return 1 - 0.65 * ease.inCubic(s);
  };

  // Give the pendant and drop real z-thickness plus a perpendicular side plane for full 360-degree volume.
  const planes = ['upright', [1, 0, 0]] as const;
  const pendantLayers: readonly [typeof planes[number], number, number][] = [
    ['upright', -0.04 * size, 0],
    ['upright', 0, soft ? 0.45 : 0.1],
    ['upright', 0.04 * size, 0],
    [[1, 0, 0], 0, 0],
  ];
  for (const [facing, zOff, glow] of pendantLayers) {
    fx.shape(dripPendant, {
      name: 'pendant',
      pos: [xJit, pendCenterY, zOff],
      facing,
      size: pendHalf,
      color: 'primary',
      color2: 'accent',
      color3: 'secondary',
      glow,
      p: {
        swell: pendSwell,
        stretch: pendStretch,
        neck: pendNeck,
        visc,
        gloss,
        solid,
      },
      close: closeShrink,
    });
  }

  // ---- 2. Falling teardrop accelerating from ceiling pinch-off down to the floor line under gravity & wind.
  const dropHalf = 0.34 * size;
  const fallU = fallDur / PERIOD;
  const fallPos = (u: number, zOff = 0): [number, number, number] => {
    const t = Math.min(fallDur * 1.15, u * PERIOD);
    const x = xJit + 0.5 * fx.look.wind * t * t;
    const y = releaseY - v0 * t - 0.5 * gEff * t * t;
    return [x, Math.max(-H - dropHalf * 0.4, y), zOff];
  };
  const dropActive = (u: number): number => (u <= fallU * 1.12 ? 1 : 0);

  const dropLayers: readonly [typeof planes[number], number, number][] = [
    ['upright', -0.03 * size, 0],
    ['upright', 0, soft ? 0.55 : 0.12],
    ['upright', 0.03 * size, 0],
    [[1, 0, 0], 0, 0],
  ];
  for (const [facing, zOff, glow] of dropLayers) {
    fx.shape(dripDrop, {
      name: 'drop',
      at: breakAt,
      pos: (u) => fallPos(u, zOff),
      facing,
      size: (u) => (dropActive(u) > 0 ? dropHalf : 0),
      color: 'primary',
      color2: 'accent',
      color3: 'secondary',
      glow,
      p: {
        radius: (u) => (dropActive(u) > 0 ? 0.42 : 0),
        stretch: (u) => 1.18 + 0.95 * ease.out(Math.min(1, u / Math.max(0.01, fallU))),
        // Smoothly slice the bottom of the drop as it enters the floor surface at y = -H.
        clipY: (u) => {
          if (!reachesFloor) return -1.5;
          const py = fallPos(u)[1];
          return (-H - py) / Math.max(dropHalf, 0.01);
        },
        gloss,
        solid,
      },
      close: closeFast,
    });
  }

  // ---- 3. Floor impact (crown splash, hopping droplets, thin spreading floor ripple ring).
  // Anchored at at: landAt so the very first drop has no phantom splash before landing, and every subsequent
  // splash wraps seamlessly across the 1.333 s period boundary with zero discontinuity.
  if (reachesFloor) {
    // 3a. Crossed 3D crown splash + brief central rebound jet right at (landX, -H, 0).
    const crownDur = 0.28;
    const crownEndU = crownDur / PERIOD;
    const crownHalf = 0.44 * size * splashScale * k;
    for (const facing of planes) {
      fx.shape(dripCrown, {
        name: 'crown',
        at: landAt,
        pos: [landX, -H + 0.68 * crownHalf, 0],
        facing,
        size: (u) => (u < crownEndU ? crownHalf : 0),
        color: 'primary',
        color2: 'core',
        glow: soft ? 0.6 : 0.12,
        p: {
          progress: (u) => Math.min(1, u / crownEndU),
          scale: 1,
          gloss,
          solid,
        },
        close: closeFast,
      });
    }

    // 3b. Tiny glossy splash droplets arcing upward in a 3D cone and falling back under real gravity.
    const dropletCount = Math.round(fx.p.droplets * (0.55 + 0.45 * splashScale) * fx.intensity);
    if (dropletCount > 0) {
      const hop = (calm ? 0.65 : 1) * (0.65 + 0.35 * splashScale) * (0.75 + 0.25 * size);
      fx.sprites({
        name: 'droplets',
        at: landAt,
        sprite: 'mote',
        count: dropletCount,
        emit: 0.02,
        life: [0.18, 0.28],
        from: { shape: 'line', from: [landX - 0.12 * size, -H + 0.04], to: [landX + 0.12 * size, -H + 0.04] },
        depthOffset: (p) => (p.r[3] - 0.5) * 0.9 * size,
        dir: UP,
        spread: 1.45,
        speed: [1.8 * hop, 3.2 * hop],
        drag: 0.8,
        gravity: 14,
        size: [0.055 * Math.sqrt(size), 0.088 * Math.sqrt(size)],
        sizeOver: keys([0, 0.7], [0.15, 1], [0.78, 0.75], [1, 0]),
        alphaOver: fade(0.04, 0.25),
        color: ['core', 'primary', 'accent'],
        glow: soft ? 0.7 : 0.15,
        close: closeFast,
      });
    }

    // 3c. Ripple ring lying flat on the floor plane at y = -H (keeps ground: false so ceiling origin stays elevated).
    const rippleDur = 0.48;
    const rippleEndU = rippleDur / PERIOD;
    const rippleHalf = 0.86 * rippleScale * (0.7 + 0.3 * size) * k;
    const rippleBaseW = 0.068 * chunk;
    fx.shape(dripRipple, {
      name: 'ripple',
      at: landAt,
      pos: [landX, -H, 0],
      facing: 'floor',
      size: [(u) => (u < rippleEndU ? rippleHalf : 0), (u) => (u < rippleEndU ? rippleHalf * 0.36 : 0)],
      color: 'primary',
      color2: 'core',
      alpha: soft ? (u) => 1 - ease.in(Math.min(1, u / rippleEndU)) : 1,
      glow: soft ? 0.65 : 0.15,
      p: {
        radius: (u) => 0.14 + 0.72 * ease.outCubic(Math.min(1, u / rippleEndU)),
        width: (u) => (u >= rippleEndU ? 0 : rippleBaseW * (1 - ease.in(Math.min(1, u / rippleEndU)))),
        echo: (u) => Math.min(1, u / rippleEndU),
        solid,
      },
      close: closeFast,
    });
  }

  // Crisp water-drop plink at floor impact.
  fx.sound('pop', { at: landAt, pitch: 1.55 - 0.25 * (S - 1), volume: 0.6 });
}

export default defineEffect({
  id: 'liquid.drip',
  title: 'Dripping',
  category: 'liquid',
  kind: 'drops',
  objects: ['pendant'],
  use: 'Water, acid, honey or oil drips from a ceiling, pipe or stalactite: place it at the drip point above the floor and set height to the drop distance.',
  find: {
    en: ['drip', 'dripping', 'water drip', 'leaking pipe', 'stalactite', 'ceiling drop', 'liquid drop', 'cave drip'],
    zh: ['滴水', '水滴', '漏水', '液滴', '滴落', '钟乳石滴水'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.55,
  center: [0, -1.1],
  // Single-parameter max reach is ~3.3 (at height 4.0); combined max (height 4.0, dropSize 1.9, ripple 2.0) reaches ~4.0.
  extentMax: 4.1,
  elemental: true,
  params: {
    height: { default: 2.2, min: 1.0, max: 4.0, about: 'Drop distance in units from the ceiling origin (0, 0) down to the floor line.' },
    dropSize: { default: 1.0, min: 0.5, max: 1.9, about: 'Size multiplier of the swelling ceiling pendant and falling teardrop.' },
    splash: { default: 1.0, min: 0.3, max: 2.0, about: 'Size and energy of the tiny crown splash when the drop hits the floor.' },
    ripple: { default: 1.0, min: 0.4, max: 2.0, about: 'How wide the thin concentric ripple ring spreads across the floor line.' },
    swell: { default: 0.72, min: 0.45, max: 0.85, about: 'Share of each 1.33 s cycle spent swelling and stretching before the drop breaks off.' },
    viscosity: { default: 0.45, min: 0.1, max: 1.0, about: 'How long and thick the liquid neck stretches before snapping: 0.1 crisp water, 1.0 heavy honey or slime.' },
    droplets: { default: 6, min: 0, max: 16, about: 'Number of tiny splash droplets arcing upward from the impact; 0 for none.' },
    gloss: { default: 1.0, min: 0.2, max: 1.8, about: 'Strength of the bright specular highlight on the liquid drop and splash.' },
  },
  variants: {
    acid: {
      about: 'A corrosive acid leak: glowing toxic green drops stretching heavily into a wider sizzling splash and ripple.',
      colors: ['#7dff38', '#1d8a14', '#e8ff8a'],
      glow: 1.4,
      params: { viscosity: 0.8, splash: 1.45, droplets: 12, ripple: 1.35 },
    },
    blood: {
      about: 'Slow crimson drips: heavy ruby drops with thick stretch, a compact splash and no floor ripple ring.',
      colors: ['#e02432', '#6e050c', '#ff99a0'],
      speed: 0.82,
      params: { dropSize: 1.25, viscosity: 0.85, splash: 0.65, droplets: 4 },
      parts: { ripple: { off: true } },
    },
    cave: {
      about: 'A tall cavern stalactite drip: a long fall down to a wide, delicate ripple ring with minimal splash.',
      colors: ['#63d4ff', '#1c6ca8', '#e6f9ff'],
      params: { height: 3.4, dropSize: 1.4, splash: 0.55, ripple: 1.75, droplets: 3 },
    },
    honey: {
      about: 'Thick golden honey dripping slowly: large glossy amber drops with maximum stretch and tiny splash.',
      colors: ['#ffb829', '#a65300', '#fff0a6'],
      speed: 0.72,
      params: { dropSize: 1.45, viscosity: 1.0, splash: 0.45, droplets: 2, gloss: 1.6 },
      parts: { ripple: { off: true } },
    },
    oil: {
      about: 'Heavy dark slick drips from a leaky pipe: viscous purple-slate drops with bright specular sheen and wide ripples.',
      colors: ['#6e5aa3', '#2a1e47', '#d8ccff'],
      params: { dropSize: 1.3, viscosity: 0.9, gloss: 1.7, ripple: 1.45, droplets: 5 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
