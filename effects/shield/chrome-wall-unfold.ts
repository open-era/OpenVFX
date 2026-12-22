import { clamp01, defineEffect, ease, fade, fall, keys, lerp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ballGloss, floorRing, wallSheen } from '../../shapes/chrome-wall-unfold.ts';

type Params = 'wallWidth' | 'wallHeight' | 'panels' | 'unfoldTime' | 'curl' | 'ballSize' | 'sparkCount' | 'shine' | 'ringReach';

// Seconds: the ball sits, then its chrome plates fan open into a flat wall, lock, hold and fold shut.
// 1.9 s is a whole number of drawings in the stepped themes (28 at 15 fps toon, 22 at 12 fps pixel).
const DURATION = 1.9;
const OPEN_START = 0.24;
const FOLD_DUR = 0.42;

// Lathe sphere, radius 0.5 and height 1, so `size` equals the ball's diameter.
const BALL_PROFILE: Vec2[] = Array.from({ length: 11 }, (_, i): Vec2 => {
  const a = -Math.PI / 2 + (i / 10) * Math.PI;
  return [0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)];
});

/** Chamfered upright plate outline in local units: width w, height h, standing on y = 0. */
function panelOutline(w: number, h: number, r: number): Vec2[] {
  return [
    [-w / 2 + r, 0], [w / 2 - r, 0], [w / 2, r], [w / 2, h - r],
    [w / 2 - r, h], [-w / 2 + r, h], [-w / 2, h - r], [-w / 2, r],
  ];
}

/** Floor rail outline: width w, height h, sitting on y = 0. */
function railOutline(w: number, h: number): Vec2[] {
  return [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]];
}

/** Shared builder for the ordinary and reduced-motion versions. */
function buildChromeWall(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const wallWidth = p.wallWidth;
  const wallHeight = p.wallHeight;
  const unfoldTime = p.unfoldTime;
  const curl = p.curl;
  const ballSize = p.ballSize;
  const sparkCount = p.sparkCount;
  const shine = p.shine;
  const ringReach = p.ringReach;
  const panelCount = Math.max(1, Math.round(p.panels));

  const k = Math.sqrt(fx.intensity);
  const W = wallWidth * k;
  const H = wallHeight * k;
  const B = ballSize * k;
  const R = ringReach * k;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;

  // Phases in seconds, all inside DURATION.
  const tLock = OPEN_START + unfoldTime;
  const tFold0 = Math.max(tLock + 0.22, DURATION - FOLD_DUR - 0.06);
  const tEnd = tFold0 + FOLD_DUR;
  const ballShrinkStart = OPEN_START + unfoldTime * 0.12;
  const ballShrinkEnd = OPEN_START + unfoldTime * 0.82;
  const expandDur = Math.min(0.55, unfoldTime * 0.8 + 0.08);

  const nrm = (v: number, a: number, b: number): number => clamp01((v - a) / Math.max(1e-5, b - a));

  // 0 closed .. 1 open; a small settle overshoot after the wall slams flat.
  const openAt = (t: number): number => {
    const q = nrm(t, OPEN_START, tLock);
    if (calm) return ease.inOut(q);
    const settle = 0.045 * Math.sin(Math.PI * clamp01((q - 0.66) / 0.34));
    return ease.smooth(q) + settle;
  };
  // 0 intact .. 1 folded shut.
  const closeAt = (t: number): number => (calm ? ease.inOut : ease.inCubic)(nrm(t, tFold0, tEnd));
  // Ball swell before it opens, then it shrinks out as the plates take over.
  const ballScaleAt = (t: number): number => {
    const swell = calm ? 0.02 : 0.05;
    if (t <= ballShrinkStart) return 1 + swell * ease.inOut(nrm(t, 0.04, OPEN_START));
    if (t >= ballShrinkEnd) return 0;
    return (1 + swell) * (1 - ease.inOut(nrm(t, ballShrinkStart, ballShrinkEnd)));
  };

  // ---- 1. Floor contact mark: chrome reflection pool under the ball, shock ring as it opens.
  const ringQuad = R * 0.95;
  const footprint = clamp01((B * 0.5) / ringQuad);
  const ringExp = (t: number): number => nrm(t, OPEN_START, OPEN_START + expandDur);
  fx.shape(floorRing, {
    name: 'ring', at: 0, dur: DURATION, space: 'ground', pos: [0, 0, 0.012],
    size: [
      (u): number => ringQuad * (1 - closeAt(u * DURATION)),
      (u): number => ringQuad * (1 - closeAt(u * DURATION)),
    ],
    color: 'primary', color2: 'core', color3: 'accent',
    glow: soft ? 0.75 : 0.15,
    p: {
      radius: (u): number => {
        const grow = ease.outCubic(ringExp(u * DURATION));
        return lerp(footprint, 0.78, grow);
      },
      thick: (u): number => 0.045 + 0.05 * Math.sin(Math.PI * ringExp(u * DURATION)),
      inner: (u): number => 0.62 * (1 - 0.92 * ringExp(u * DURATION)),
      bright: (u): number => {
        const t = u * DURATION;
        return (1 - 0.58 * ease.inOut(ringExp(t))) * (1 - closeAt(t));
      },
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Chrome plates: folded around the ball, then fanning flat into the wall.
  const gap = 0.028 * k;
  const panelW = (W - gap * (panelCount - 1)) / panelCount;
  const depth = Math.max(0.04, 0.056 * H);
  const chamfer = Math.min(0.06, panelW * 0.18, H * 0.08);
  const bevel = Math.min(0.028, depth * 0.34, chamfer * 0.35, panelW * 0.08, H * 0.03);
  const panelGeometry = { kind: 'extrude' as const, outline: panelOutline(panelW, H, chamfer), depth, bevel };
  const foldedH = Math.min(0.66 * B, 0.72 * H);
  const sizeStart = foldedH / H;
  for (let i = 0; i < panelCount; i += 1) {
    const s = panelCount === 1 ? 0 : (i / (panelCount - 1)) * 2 - 1;
    const endX = (i - (panelCount - 1) / 2) * (panelW + gap);
    const startX = s * 0.12 * B;
    const tiltStart = -s * curl * 0.72;
    const yawStart = s * curl * 0.9;
    const lag = calm ? 0 : Math.abs(s) * 0.055;
    fx.mesh({
      name: 'wall', at: 0, dur: DURATION,
      geometry: panelGeometry,
      pos: (u): [number, number, number] => {
        const t = u * DURATION;
        const open = openAt(t - lag);
        const close = closeAt(t);
        const x = (startX + (endX - startX) * open) * (1 - close);
        return [x, 0, 0];
      },
      rot: (u): number => {
        const t = u * DURATION;
        const open = openAt(t - lag);
        const close = closeAt(t);
        return yawStart * (1 - open) + s * curl * 0.55 * close;
      },
      tilt: (u): number => {
        const t = u * DURATION;
        const open = openAt(t - lag);
        const close = closeAt(t);
        return tiltStart * (1 - open) + s * curl * 0.5 * close;
      },
      size: (u): number => {
        const t = u * DURATION;
        const open = openAt(t - lag);
        const close = closeAt(t);
        return (sizeStart + (1 - sizeStart) * open) * (1 - close);
      },
      variation: 0,
      color: 'primary', color2: 'secondary', color3: 'core',
      rim: clamp01(0.55 + 0.32 * shine),
      emissive: clamp01(0.1 + 0.18 * shine),
      fallback: 'none',
    });
  }

  // ---- 3. Chrome floor rail the plates lock into.
  const railH = Math.min(0.075, H * 0.06);
  const railDepth = Math.max(0.12, 0.11 * H * 0.9);
  const railBevel = Math.min(0.012, railH * 0.22, railDepth * 0.22);
  fx.mesh({
    name: 'wall', at: 0, dur: DURATION,
    geometry: { kind: 'extrude' as const, outline: railOutline(W, railH), depth: railDepth, bevel: railBevel },
    pos: [0, 0, 0],
    size: (u): number => {
      const t = u * DURATION;
      const open = openAt(t);
      const close = closeAt(t);
      return (0.18 + 0.82 * open) * (1 - close);
    },
    variation: 0,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: clamp01(0.45 + 0.35 * shine),
    emissive: clamp01(0.14 + 0.2 * shine),
    fallback: 'none',
  });

  // ---- 4. Energy sheen sweeping the wall face: split seam at the ball, joints, lock rails, sliding band.
  // The card lies upright in the wall plane (world x/y), just in front of the plates; its centre and height
  // match the 30-degree foreshortened wall of the flat themes.
  const sheenHalfW = (W * 0.5) / 0.83;
  const sheenHalfH = (H * 0.433) / 0.85;
  const sheenGrowAt = (t: number): number => clamp01(openAt(t)) * (1 - closeAt(t));
  const sheenVisAt = (t: number): number => {
    const smooth = (v: number): number => { const s = clamp01(v); return s * s * (3 - 2 * s); };
    const open = clamp01(openAt(t));
    return smooth((open - 0.42) / 0.36) * smooth((sheenGrowAt(t) - 0.16) / 0.2);
  };
  fx.shape(wallSheen, {
    name: 'sheen', at: 0, dur: DURATION,
    facing: 'upright', pos: [0, H * 0.433, 0.075],
    size: [(u): number => {
      return sheenHalfW * sheenGrowAt(u * DURATION);
    }, (u): number => {
      return sheenHalfH * sheenGrowAt(u * DURATION);
    }],
    color: 'accent', color2: 'core', color3: 'secondary',
    glow: soft ? 0.24 : 0.08,
    p: {
      sweep: (u): number => {
        const t = u * DURATION;
        if (t <= tLock) return lerp(-0.8, 0.12, ease.outCubic(nrm(t, OPEN_START, tLock)));
        return lerp(0.12, 0.48, nrm(t, tLock, tFold0));
      },
      seam: (u): number => {
        const t = u * DURATION;
        const open = clamp01(openAt(t));
        const pulse = 0.35 * Math.max(0, 1 - Math.abs(t - tLock) / 0.18);
        return (1 - open) * 1.25 + pulse;
      },
      joints: panelCount,
      bright: 0.65 + 0.35 * shine,
      vis: (u): number => sheenVisAt(u * DURATION),
      solid: flat ? 1 : 0,
    },
  });

  // ---- 5. Chrome ball and its reflection gloss.
  fx.mesh({
    name: 'ball', at: 0, dur: DURATION,
    geometry: { kind: 'lathe' as const, profile: BALL_PROFILE, segments: 22 },
    pos: [0, 0, 0],
    size: (u): number => B * ballScaleAt(u * DURATION),
    variation: 0,
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: clamp01(0.72 + 0.28 * shine),
    emissive: clamp01(0.22 + 0.26 * shine),
    fallback: 'none',
  });
  const glossSize = B * 0.42;
  fx.shape(ballGloss, {
    name: 'ball', at: 0, dur: DURATION,
    pos: [0, B * 0.45, B * 0.55],
    size: (u): number => {
      const t = u * DURATION;
      return glossSize * Math.min(1, ballScaleAt(t));
    },
    color: 'core', color2: 'primary', color3: 'secondary',
    glow: soft ? 0.55 : 0.1,
    p: { sweep: (u): number => lerp(-1.0, 0.75, clamp01((u * DURATION) / (OPEN_START + unfoldTime * 0.35))) },
  });

  // ---- 6. Lock glints along the wall's top edge (buoyant, sparks of chrome light).
  const glintCount = Math.max(3, Math.round((3 + sparkCount * 0.35) * k));
  const lockY = H * 0.9;
  fx.sprites({
    name: 'glints', sprite: 'flare',
    at: Math.max(0, tLock - 0.03), emit: calm ? 0.2 : 0.12, count: glintCount, life: [0.26, 0.5],
    from: { shape: 'line', from: [-W * 0.42, lockY], to: [W * 0.42, lockY] },
    depthOffset: (q) => (q.r[3] - 0.5) * 0.3 * k,
    dir: Math.PI / 2, spread: 1.05, speed: [0.25, 0.9 + 0.3 * shine], drag: 1.6, gravity: -0.7,
    size: [0.055, 0.115], sizeOver: keys([0, 0.4], [0.22, 1], [0.7, 0.8], [1, 0]), aspect: [1.3, 2.4],
    spin: calm ? [0, 0] : [0.6, 1.8], color: ['core', 'primary', 'accent'],
    alpha: 0.95, alphaOver: fade(0.06, 0.45), glow: 1,
  });

  // ---- 7. Chrome sparks flung out of the ball in 3D as the plates fan open.
  const sparkN = Math.round(sparkCount * k);
  if (sparkN > 0) {
    fx.field({
      name: 'sparks', sprite: 'spark',
      at: OPEN_START + 0.02, emit: calm ? Math.min(0.22, unfoldTime * 0.4) : Math.min(0.18, unfoldTime * 0.35),
      count: sparkN, life: [0.34, 0.72],
      from: { shape: 'disc', r: 0.3 * B, at: [0, B * 0.47] },
      from3d: { shape: 'sphere', r: 0.34 * B, at: [0, B * 0.5, 0] },
      speed: [1.1, 3.4], drag: 2.3, gravity: 4.2,
      size: [0.034, 0.074], sizeOver: fall(0.4), aspect: [1.5, 3.0], rot: 'velocity',
      color: ['core', 'primary', 'accent'], alphaOver: fade(0.05, 0.42), glow: 0.95,
    });
  }

  // ---- 8. Light, feel and sounds.
  fx.light({
    name: 'wall', at: Math.max(0, tLock - 0.04), dur: 0.7, pos: [0, H * 0.45, 0.15],
    color: 'accent', radius: 2.4 * k + W * 0.35,
    intensity: keys([0, 0.4 * fx.intensity], [0.3, (0.9 + 0.5 * shine) * fx.intensity], [1, 0]),
  });
  fx.feel({ at: OPEN_START, shake: 0.08 });
  fx.feel({ at: tLock, shake: 0.15, hitstop: 12, zoom: 0.01 });
  fx.sound('whoosh', { at: OPEN_START, pitch: 1.15, volume: 0.42 });
  fx.sound('sparkle', { at: OPEN_START + 0.08, pitch: 1.25, volume: 0.32 });
  fx.sound('shield', { at: tLock, volume: 0.5 });
  fx.sound('sweep', { at: tFold0 + 0.04, pitch: 1.2, volume: 0.3 });
}

export default defineEffect({
  id: 'shield.chrome-wall-unfold',
  title: 'Chrome ball unfolds into wall',
  category: 'shield',
  use: 'A polished chrome ball sits on the floor and fans open into a broad, flat barrier wall: play where a deployable energy or metal barrier unfolds from a compact orb.',
  find: {
    en: ['chrome ball wall', 'metal sphere unfolds', 'unfolding barrier', 'chrome barrier', 'folding wall deploy', 'mirror ball wall'],
    zh: ['铬球展开成墙', '金属球展开屏障', '镜面球展开', '折叠墙体', '展开成墙'],
  },
  events: ['spawn', 'ui.confirm', 'charge.release'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  extentMax: 2.7,
  center: [0, 0.45],
  kind: 'peel',
  objects: [],
  elemental: false,
  params: {
    wallWidth: { default: 3.0, min: 2.0, max: 4.2, about: 'Width of the unfolded barrier wall in effect units.' },
    wallHeight: { default: 1.5, min: 1.0, max: 2.0, about: 'Height of the unfolded barrier wall in effect units.' },
    panels: { default: 5, min: 3, max: 7, about: 'How many chrome plates unfold to form the wall.' },
    unfoldTime: { default: 0.62, min: 0.36, max: 0.86, about: 'Seconds the chrome plates take to fan open from the ball into the wall.' },
    curl: { default: 1.0, min: 0.35, max: 1.7, about: 'How tightly the plates fan and wrap around the ball before opening, in radians.' },
    ballSize: { default: 1.0, min: 0.7, max: 1.25, about: 'Diameter of the chrome ball at the start.' },
    sparkCount: { default: 18, min: 0, max: 40, about: 'How many chrome sparks and lock glints fly off as the ball opens; 0 for none.' },
    shine: { default: 1.0, min: 0.35, max: 1.8, about: 'Brightness of the chrome rim light, the sweeping sheen and the wall lock glow.' },
    ringReach: { default: 1.7, min: 0.9, max: 2.3, about: 'Radius of the floor chrome ring that expands under the unfolding ball.' },
  },
  variants: {
    mirrorCyan: {
      about: 'Bright mirror-chrome barrier fanning into a wide seven-plate cyan wall with a strong sliding sheen.',
      colors: ['#dfeaf5', '#3f5470', '#5ff2ff'],
      params: { wallWidth: 3.7, wallHeight: 1.4, panels: 7, shine: 1.6, curl: 1.25 },
    },
    heavyGate: {
      about: 'Slow, massive steel gate unfolding in three tall plates with a deep amber lock flash.',
      colors: ['#c9ced6', '#3a3f49', '#ffc46b'],
      speed: 0.86,
      params: { wallWidth: 2.5, wallHeight: 1.95, panels: 3, unfoldTime: 0.84, curl: 0.7, shine: 1.15, ringReach: 1.8 },
    },
    swiftAegis: {
      about: 'Quick compact chrome barrier that snaps open in a blink with an extra spray of sparks.',
      colors: ['#e6e8ee', '#4a4f5c', '#ff7ad9'],
      speed: 1.12,
      params: { unfoldTime: 0.38, wallWidth: 2.3, wallHeight: 1.25, panels: 4, curl: 0.5, sparkCount: 34, ringReach: 1.0 },
    },
    calmWall: {
      about: 'A quiet, compact pale-cyan wall that unfolds without sparks, glints or a floor shock ring.',
      colors: ['#aab6c6', '#2f3c50', '#9fe8ff'],
      params: { panels: 4, wallWidth: 2.6, wallHeight: 1.35, curl: 0.55, sparkCount: 0, shine: 0.8 },
      parts: { ring: { off: true }, glints: { off: true } },
    },
  },
  build(fx) {
    buildChromeWall(fx, false);
  },
  reduced(fx) {
    buildChromeWall(fx, true);
  },
});
