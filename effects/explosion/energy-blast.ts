import { defineEffect, ease, fall, keys, materialShape, ramp, TAU } from '../../core/index.ts';
import { shockRing } from '../../blocks/impact.ts';
import type { Fx } from '../../core/index.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';
import { plasmaArcs, plasmaShell } from '../../shapes/plasma.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'radius' | 'arcs' | 'arcLength' | 'rings' | 'ringWidth' | 'shellThick' | 'motes' | 'spread';

// Total length: gone cleanly by 0.7 s with zero fire or smoke left behind.
const DURATION = 0.7;
// The plasma sphere inflates in 0.12 s, then hollows out from the centre and thins away.
const INFLATE = 0.12;
const SHELL_DUR = 0.44;
const INFLATE_U = INFLATE / SHELL_DUR;

/** Shared builder for full and reduced-motion versions; `calm` removes the flash, shake, crackle and fast fling. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const R = fx.p.radius * k;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;

  // ---- 1. Flash: brief white-hot core ignition pop (dropped in reduced motion)
  if (!calm) {
    if (soft) {
      fx.shape(glow, {
        name: 'flash', dur: 0.09, size: ramp(R * 1.15, R * 1.75, ease.outExpo),
        color: 'primary', color2: 'core', glow: 1, alpha: fall(0.15, ease.out), p: { radius: 0.9, power: 1.8 },
      });
    }
    fx.shape(burst, {
      name: 'flash', dur: 0.1, size: ramp(R * 1.2, R * 1.9, ease.outExpo), rot: fx.rand.angle(),
      color: 'primary', color2: 'core', glow: soft ? 0.95 : 0.2, alpha: soft ? fall(0.3) : 1,
      p: { radius: 0.58, spikes: 6, sharp: 2.2, inner: ramp(0.32, 0.1), jitter: 0.3 },
    });
    fx.shape(disc, {
      name: 'flash', dur: 0.075, size: ramp(R * 0.55, R * 0.9, ease.outExpo),
      color: 'core', color2: 'core', glow: 1, alpha: soft ? fall(0.35) : 1,
      p: { radius: 0.56, hole: -0.1, bloom: soft ? 0.85 : 0 },
    });
  }

  // ---- 2. Plasma shell: sphere inflates in 0.12 s, then hollows into a thinning shell that vanishes cleanly
  const shellQuad = (R * 1.14) / 0.72;
  const shellR = (u: number): number => {
    if (u < INFLATE_U) {
      const f = u / INFLATE_U;
      return 0.16 + 0.5 * (calm ? ease.outCubic(f) : ease.outExpo(f));
    }
    const f = (u - INFLATE_U) / (1 - INFLATE_U);
    return 0.66 + 0.08 * ease.out(f);
  };
  const shellHole = (u: number): number => {
    if (u <= INFLATE_U) return 0;
    const f = Math.min(1, (u - INFLATE_U) / (0.93 - INFLATE_U));
    // shellThick controls how quickly the hollow overtakes the outer rim (smaller = thinner bubble wall).
    const catchUp = f ** (0.65 * fx.p.shellThick);
    return shellR(u) * catchUp;
  };
  const shellAlpha = flat ? 1 : keys([0, 0.95], [INFLATE_U, 1], [0.72, 0.88], [0.95, 0]);
  fx.shape(plasmaShell, {
    name: 'shell', dur: SHELL_DUR,
    // Drop quad size to 0 right after the wall hits 0 so flat/pixel themes never hold an empty full-size quad.
    size: (u) => (u > 0.95 ? 0 : shellQuad),
    color: 'primary', color2: 'accent', color3: 'secondary',
    glow: soft ? 0.85 : 0.2,
    alpha: shellAlpha,
    p: {
      radius: shellR,
      hole: shellHole,
      core: keys([0, 1], [INFLATE_U, 0.85], [0.65, 0.25], [1, 0]),
      halo: soft ? keys([0, 1], [0.55, 0.85], [0.95, 0]) : 0,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Two crisp rings expanding at different speeds: fast upright ring + slower, wider ground ring
  const maxRingR = R * fx.p.rings;
  const rw = fx.p.ringWidth * (flat ? Math.sqrt(chunk) : 1);
  // Upright ring (view space): faster, tighter, crisp bright edge that exits before turning dull.
  const upQuad = (maxRingR * 0.86) / 0.78;
  const upDur = calm ? 0.38 : 0.3;
  if (flat) {
    fx.shape(solidRing, {
      name: 'rings', at: 0.02, dur: upDur, size: upQuad, facing: [0.45, 0.22, 0.86],
      color: 'accent', color2: 'core', glow: 0.15,
      p: {
        radius: ramp(0.18, 0.78, ease.outCubic),
        width: (u) => Math.max(0, 0.14 * rw * (1 - ease.out(u))),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'rings', at: 0.02, dur: upDur, size: upQuad, facing: [0.45, 0.22, 0.86],
      color: 'accent', color2: 'core', glow: 0.95,
      alpha: keys([0, 0.95], [0.16, 1], [0.62, 0.75], [0.92, 0]),
      p: {
        radius: ramp(0.16, 0.78, ease.outCubic),
        width: ramp(0.13 * rw, 0.028 * rw, ease.out),
        bloom: 0.9,
      },
    });
  }
  // Ground ring (ground space): slower and wider, sweeping cleanly across the floor and gone before turning dull.
  shockRing(fx, 'ground', { at: 0.04, duration: calm ? 0.46 : 0.4, radius: fx.p.radius * fx.p.rings * 1.05,
    pos: [0, -0.42 * R], depth: 0.45, width: 0.054 * fx.p.ringWidth, material: 'lightning' });

  // ---- 4. Jagged arcs crackling off the shell's surface
  const arcCount = Math.round(fx.p.arcs);
  if (arcCount > 0) {
    const arcLenU = R * fx.p.arcLength;
    const arcOuter = R * 1.12 + arcLenU;
    // Keep arcs strictly within 0.78 of their quad so soft glow never clips the quad edge.
    const arcQuad = arcOuter / 0.78;
    const baseArcW = 0.025 * Math.sqrt(chunk) * (flat ? 1.05 : 1.08) * (R / arcQuad) * 1.75;
    fx.shape(plasmaArcs, {
      name: 'arcs', at: 0.04, dur: 0.4, facing: [-0.42, 0.28, 0.86],
      size: (u) => (u > 0.94 ? 0 : arcQuad),
      ...materialShape('lightning'),
      glow: soft ? 0.95 : 0.2,
      alpha: flat ? 1 : keys([0, 0], [0.08, 1], [0.74, 0.9], [0.95, 0]),
      p: {
        arcs: arcCount,
        inner: (u) => (R * (0.76 + 0.34 * ease.out(u))) / arcQuad,
        reach: (u) => (arcLenU * keys([0, 0.28], [0.16, 1], [0.74, 0.88], [0.94, 0])(u)) / arcQuad,
        width: (u) => baseArcW * keys([0, 0.85], [0.16, 1.15], [0.72, 0.7], [0.94, 0])(u),
        jag: (0.28 * arcLenU) / arcQuad,
        crackle: calm ? 0 : 18,
        halo: soft ? 1 : 0,
      },
    });
  }

  // ---- 5. Bright square and diamond motes flying outward and winking out one by one
  const moteTotal = fx.p.motes * n;
  const spd = (calm ? 0.55 : 1) * fx.p.spread * R;
  // Keep geometric marks crisp and bold in neon without letting chunk over-bloat them in flat themes.
  const moteScale = k * (soft ? 1.18 : 1 / (chunk ** 0.42));
  // Crisp hold-then-wink-out curves so each mote stays bright in flight and snaps cleanly off at its own life.
  const winkSize = keys([0, 0.4], [0.08, 1], [0.76, 0.92], [0.93, 0.22], [1, 0]);
  const winkAlpha = keys([0, 0.75], [0.08, 1], [0.8, 1], [0.96, 0.2], [1, 0]);
  const diamondCount = moteTotal > 0 ? Math.max(1, Math.round(moteTotal * 0.56)) : 0;
  const squareCount = moteTotal > 0 ? Math.max(1, Math.round(moteTotal * 0.44)) : 0;
  if (diamondCount > 0) {
    fx.sprites({
      name: 'motes', sprite: 'diamond', at: 0.03, count: diamondCount, emit: 0.07, life: [0.24, 0.57],
      from: { shape: 'ring', r: R * 0.52 },
      speed: [3.2 * spd, 8.8 * spd], drag: 4.3, gravity: 1.8 * R,
      size: [0.095 * moteScale, 0.165 * moteScale], sizeOver: winkSize, alphaOver: winkAlpha,
      rot: [0, TAU], spin: calm ? 0 : [-4.5, 4.5],
      color: ['core', 'primary', 'secondary'], glow: 1,
      depthOffset: (p) => (p.r[3] - 0.5) * R * 2.2 * fx.p.spread * ease.out(p.u),
    });
  }
  if (squareCount > 0) {
    fx.sprites({
      name: 'motes', sprite: 'square', at: 0.04, count: squareCount, emit: 0.07, life: [0.22, 0.55],
      from: { shape: 'ring', r: R * 0.45 },
      speed: [2.6 * spd, 7.6 * spd], drag: 4.1, gravity: 1.8 * R,
      size: [0.082 * moteScale, 0.145 * moteScale], sizeOver: winkSize, alphaOver: winkAlpha,
      rot: [0, TAU], spin: calm ? 0 : [-3.5, 3.5],
      color: ['core', 'primary', 'secondary'], glow: 1,
      depthOffset: (p) => (p.r[3] - 0.5) * R * 1.9 * fx.p.spread * ease.out(p.u),
    });
  }

  // ---- 6. Light, camera feel and crisp sci-fi detonation sounds
  fx.light({
    name: 'light', dur: 0.44, color: 'primary', radius: 5.5 * R,
    intensity: calm ? keys([0, 0], [0.2, 1.3], [1, 0]) : keys([0, 2.2], [0.16, 1.5], [1, 0]),
  });
  fx.feel(calm ? { hitstop: 35 } : { shake: 0.28, zoom: 0.03, hitstop: 40 });
  fx.sound('zap', { volume: 0.75, pitch: 1.15 });
  fx.sound('explosion', { at: 0.02, volume: 0.55, pitch: 1.45 });
}

export default defineEffect({
  id: 'explosion.energy-blast',
  title: 'Plasma explosion',
  category: 'explosion',
  kind: 'rings',
  objects: [],
  use: 'A clean sci-fi detonation with no fire or smoke: a destroyed drone, turret or energy grenade. Play it where the blast occurs.',
  find: {
    en: ['plasma explosion', 'energy blast', 'sci-fi explosion', 'drone explosion', 'energy grenade', 'plasma burst', 'ion blast', 'clean blast'],
    zh: ['等离子爆炸', '能量爆炸', '科幻爆炸', '电磁爆裂', '能量手雷'],
  },
  events: ['explode.small', 'death.enemy'],
  timing: 'once',
  duration: DURATION,
  extent: 3.1,
  // At radius 2.8 (with default rings 1.9) the outer ring quad reaches 6.82; with rings 3 too, ~10.7.
  extentMax: 8.5,
  elemental: true,
  params: {
    radius: { default: 1.2, min: 0.5, max: 2.8, about: 'Radius of the plasma shell in units; 1.2 suits a drone or energy grenade.' },
    arcs: { default: 6, min: 0, max: 12, about: 'Number of short jagged arcs crackling off the shell surface; 0 leaves a smooth blast.' },
    arcLength: { default: 0.65, min: 0.25, max: 1.3, about: 'How far the jagged arcs reach past the shell, as a share of the shell radius.' },
    rings: { default: 1.9, min: 1.1, max: 3, about: 'How far the outer shockwave ring expands, as a multiple of the shell radius.' },
    ringWidth: { default: 1, min: 0.4, max: 2.2, about: 'Thickness of the upright and ground shockwave rings.' },
    shellThick: { default: 1, min: 0.4, max: 2, about: 'Wall thickness of the hollowing plasma shell before it thins away.' },
    motes: { default: 26, min: 0, max: 60, about: 'Number of bright square and diamond motes flying out and winking off; 0 for none.' },
    spread: { default: 1, min: 0.5, max: 1.8, about: 'How far the geometric motes travel outward before winking out.' },
  },
  variants: {
    ion: {
      about: 'A crisp ice-blue ion burst with twelve long jagged arcs, wide fast rings and sparse motes.',
      colors: ['#47d8ff', '#1b5cff', '#d9faff'],
      params: { arcs: 12, arcLength: 1.15, rings: 2.5, ringWidth: 0.7, motes: 12 },
    },
    antimatter: {
      about: 'A deep violet detonation with a thick shell, heavy rings, no arcs and a dense cloud of geometric motes.',
      colors: ['#b347ff', '#4b0f9e', '#f0c4ff'],
      params: { radius: 1.7, shellThick: 1.7, arcs: 0, ringWidth: 1.7, motes: 52, spread: 1.4 },
      parts: { arcs: { off: true } },
      pitch: 0.75, shake: 1.4,
    },
    micro: {
      about: 'A small, snappy pop for a tiny drone or energy cell: compact radius, thin rings and a handful of motes.',
      params: { radius: 0.6, arcs: 4, rings: 1.4, ringWidth: 0.65, motes: 12, spread: 0.65 },
      volume: 0.65, pitch: 1.35, shake: 0.4,
    },
    overcharge: {
      about: 'A fierce emerald reactor burst with thick walls, wide double rings, long arcs and a swarm of fast motes.',
      colors: ['#4dff7a', '#0c8c3a', '#dcff99'],
      params: { radius: 2.1, arcs: 10, arcLength: 1.1, rings: 2.6, shellThick: 1.5, motes: 48, spread: 1.4 },
      shake: 1.7, pitch: 0.85,
    },
    clean: {
      about: 'A sleek golden shockwave sphere with bold double rings and zero arcs or motes, for a crisp shield pop.',
      colors: ['#ffd859', '#ff8c24', '#fff9db'],
      params: { arcs: 0, motes: 0, ringWidth: 1.4, shellThick: 1.3 },
      parts: { arcs: { off: true }, motes: { off: true } },
      pitch: 1.2,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
