import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import {
  contactShadow,
  cuppedHand,
  grapePile,
  handGlyph,
  handReach,
  handSolid,
  pileGlyph,
  pileLayout,
  pileSolid,
} from '../../shapes/hands-lift-grapes-pile.ts';

type Params =
  | 'grapes'
  | 'grapeSize'
  | 'mound'
  | 'lift'
  | 'riseTime'
  | 'approach'
  | 'forward'
  | 'glints'
  | 'sparkSize'
  | 'glowSize';

/** Total play time in seconds. */
const DURATION = 2.0;
/** Seconds of the dissolving lift-off at the end. */
const EXIT_SPAN = 0.5;
/** How far the hands start out to the sides before sliding in around the pile. */
const SLIDE = 0.5;
/** Height of a point lifted off the floor when shown in a 2D host's 30-degree floor projection. */
const ELEV = Math.sqrt(0.75);

const smooth01 = (x: number): number => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};

/** One shared builder for the normal and reduced-motion plays, so both tell the same scoop-and-lift story. */
function build(fx: Fx<Params>): void {
  const { grapes, grapeSize, mound, lift, riseTime, approach, forward, glints, sparkSize, glowSize } = fx.p as Record<Params, number>;
  const calm = fx.reduced === true;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  const D = DURATION;
  const R = grapeSize;

  // ---- Seeded pile layout and hand spacing: the hands always hug the pile they are holding.
  const layout = pileLayout(Math.round(grapes), R, mound, (a, b) => fx.rand.range(a, b));
  const pileR = layout.rings[0].radius + R;
  const pileTop = layout.rings[2].z + R;
  const pileMid = (layout.rings[0].z + layout.rings[2].z) / 2;
  const hx = handReach(layout);
  const pileGeo = pileSolid(layout);
  const leftGeo = handSolid(-1, hx);
  const rightGeo = handSolid(1, hx);
  const pile2d = pileGlyph(layout);
  const handR = handGlyph(1, hx);
  const handL = handGlyph(-1, hx);
  const wobblePhase = fx.rand.next() * Math.PI * 2;

  // ---- Timeline: hands slide in, cup the pile, raise it, a star and sparkles shine, then it dissolves upward.
  const tLift = approach;
  const tTop = tLift + riseTime;
  const tExit = Math.min(tTop + 0.42, D - 0.56);
  const tGone = Math.min(tExit + EXIT_SPAN, D - 0.03);

  const approachE = (t: number): number => ease.outCubic(clamp01(t / Math.max(0.05, approach)));
  const openAt = (t: number): number => (calm ? 0.08 : 0.3) * (1 - approachE(t));
  const liftE = (t: number): number => ease.outCubic(clamp01((t - tLift) / Math.max(0.1, riseTime)));
  const exitE = (t: number): number => ease.inOut(clamp01((t - tExit) / Math.max(0.1, tGone - tExit)));
  const bobAt = (t: number): number => {
    if (calm || t < tTop) return 0;
    const fadeIn = smooth01((t - tTop) / 0.3);
    const fadeOut = 1 - exitE(t);
    return 0.026 * Math.sin(Math.PI * 2 * 0.8 * (t - tTop) + wobblePhase) * fadeIn * fadeOut;
  };
  const heightAt = (t: number): number => {
    const base = lift * liftE(t) * (calm ? 0.55 : 1);
    return base + bobAt(t) + 0.11 * exitE(t) * (calm ? 0.35 : 1);
  };
  const fwdAt = (t: number): number => forward * liftE(t) * (calm ? 0.35 : 1) + 0.05 * exitE(t);
  const handDx = (side: number, t: number): number => side * (1 - approachE(t)) * SLIDE * (calm ? 0.3 : 1);
  /** Screen height of the lifted group in a 2D host's projection of the ground mesh. */
  const groupY = (t: number): number => ELEV * heightAt(t) - 0.5 * fwdAt(t);
  /** View-space height for particles, lights and soft shapes: between the 2D projection and the true 3D height. */
  const viewY = (z: number, t: number): number => 0.93 * (heightAt(t) + z) - 0.25 * fwdAt(t);

  // ---- 1. Contact shadow on the floor, shrinking as the pile leaves the ground.
  const shadowR = pileR * 1.38;
  const shadowEnv = (t: number): number => (1 - 0.42 * liftE(t)) * (1 - exitE(t));
  fx.shape(contactShadow, {
    name: 'shadow', space: 'ground', dur: D, pos: [0, 0, 0.008],
    size: [u => shadowR * shadowEnv(u * D), u => shadowR * 0.72 * shadowEnv(u * D)],
    color: 'secondary', color2: 'primary', glow: 0,
    alpha: u => 0.85 * (1 - 0.4 * liftE(u * D)) * (1 - exitE(u * D)),
    p: { dense: 0.65, feather: 0.55 },
  });

  // ---- 2. Soft halo and light: a warm glow that follows the pile up and brightens at the top.
  const glowBase = (pileR + 0.22) * 1.32 * glowSize;
  const glowSizeAt = (t: number): number => {
    const pulse = calm ? 0 : 0.08 * Math.sin(Math.PI * 2 * 0.9 * (t - tTop) + wobblePhase) * smooth01((t - tTop) / 0.25);
    return glowBase * (0.6 + 0.5 * liftE(t) + pulse) * (1 - 0.3 * exitE(t));
  };
  const glowAlphaAt = (t: number): number => smooth01(t / Math.max(0.08, approach)) * (0.5 + 0.45 * liftE(t)) * (1 - exitE(t));
  const glowPos = (u: number): Vec3 => [0, viewY(pileMid, u * D), fwdAt(u * D) - 0.22];
  if (soft) {
    fx.shape(glow, {
      name: 'glow', dur: D, pos: glowPos, size: u => glowSizeAt(u * D), alpha: u => glowAlphaAt(u * D),
      color: 'accent', color2: 'core', glow: 0.85, p: { radius: 1, power: 1.7 },
    });
  } else {
    // Flat styles draw no soft light: a crisp pulse ring swells round the pile as it reaches the top.
    const ringP = (u: number): number => clamp01((u * D - (tTop - 0.08)) / 0.75);
    const ringEnv = (u: number): number => {
      const q = ringP(u);
      return smooth01(q / 0.16) * Math.pow(1 - q, 0.9);
    };
    fx.shape(ring, {
      name: 'glow', dur: D, pos: glowPos,
      size: u => glowBase * (0.85 + 0.6 * ease.outCubic(ringP(u))),
      alpha: u => 0.9 * ringEnv(u),
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: 0.8, width: u => 0.14 - 0.1 * ringP(u), bloom: 1 },
    });
  }
  fx.light({
    name: 'glow', at: tLift, dur: Math.max(0.2, D - tLift), color: 'accent',
    intensity: u => {
      const t = tLift + u * (D - tLift);
      return 0.85 * liftE(t) * (1 - exitE(t));
    },
    radius: 2.1 * glowSize + pileR,
    pos: [0, viewY(pileMid, tTop), forward],
  });

  // ---- 3. Dust thrown up from the floor as the hands scoop under the pile.
  const dustR = pileR * 1.18;
  fx.shape(ring, {
    name: 'dust', space: 'ground', at: tLift, dur: Math.min(0.6, Math.max(0.1, tGone - tLift)),
    pos: [0, 0, 0.014],
    size: u => dustR * (0.82 + 0.55 * ease.outCubic(u)),
    alpha: keys([0, 0], [0.12, 0.85], [0.6, 0.55], [1, 0]),
    color: 'primary', color2: 'secondary', glow: soft ? 0.35 : 0,
    p: { radius: ramp(0.3, 0.94, ease.outCubic), width: ramp(0.14, 0.03, ease.out), bloom: 1 },
  });
  fx.sprites({
    name: 'dust', sprite: 'puff', at: tLift + 0.02, count: Math.max(3, Math.round(7 * fx.intensity)), emit: 0.12,
    life: [0.36, 0.6], from: { shape: 'ring', r: pileR * 0.78 },
    speed: [0.25 * k, 0.8 * k], drag: 3.1, gravity: -0.35,
    size: [0.055 * k, 0.115 * k],
    sizeOver: keys([0, 0.3], [0.3, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 0.78], [0.6, 0.55], [1, 0]),
    color: ['secondary', 'accent', 'primary'], glow: soft ? 0.12 : 0,
    depthOffset: p => (p.r[3] - 0.5) * 0.55 + 0.05,
  });

  // ---- 4. The solid grape pile and the two cupped hands, with their flat drawings as 2D fallbacks.
  const exitAlpha = (u: number): number => 1 - exitE(u * D);
  fx.mesh({
    name: 'grapes', dur: D, geometry: pileGeo, size: 1, variation: 0,
    pos: u => [0, -fwdAt(u * D), heightAt(u * D)],
    erode: u => exitE(u * D),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.7, emissive: 0.16,
    fallback: {
      shape: grapePile,
      spec: {
        dur: D, pos: u => [0, groupY(u * D) + pile2d.cy, fwdAt(u * D)],
        size: u => pile2d.half * (1 - 0.12 * exitE(u * D)),
        alpha: exitAlpha, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { ...pile2d.p },
      },
    },
  });
  for (const side of [-1, 1] as const) {
    const geo = side < 0 ? leftGeo : rightGeo;
    const anchor = side < 0 ? handL : handR;
    fx.mesh({
      name: 'hands', dur: D, geometry: geo, size: 1, variation: 0,
      pos: u => [handDx(side, u * D), -fwdAt(u * D), heightAt(u * D)],
      tilt: u => -side * openAt(u * D),
      erode: u => exitE(u * D),
      color: 'accent', color2: 'secondary', color3: 'core', rim: 0.5, emissive: 0.08,
      fallback: {
        shape: cuppedHand,
        spec: {
          dur: D,
          pos: u => {
            const t = u * D;
            const phi = -side * openAt(t);
            const c = Math.cos(phi);
            const s = Math.sin(phi);
            const rx = anchor.cx * c - anchor.cy * s;
            const ry = anchor.cx * s + anchor.cy * c;
            return [handDx(side, t) + rx, groupY(t) + ry, fwdAt(t)];
          },
          rot: u => -side * openAt(u * D),
          size: u => anchor.half * (1 - 0.12 * exitE(u * D)),
          alpha: exitAlpha, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
          p: { side },
        },
      },
    });
  }

  // ---- 5. Sparkles: a star glint over the pile as it reaches the top, and motes rising through space around it.
  const tEmit = tTop - 0.04;
  const emitWin = Math.max(0.08, Math.min(0.55, D - 0.78 - tEmit));
  const sparkY = viewY(pileMid + 0.08, tTop);
  const sparkCount = Math.max(3, Math.round(glints * fx.intensity * (calm ? 0.6 : 1)));
  fx.field({
    name: 'sparkles', sprite: 'spark', at: tEmit, count: sparkCount, emit: emitWin,
    life: [0.36, 0.65], size: [sparkSize * 0.6, sparkSize * 1.35], aspect: [1.15, 1.85],
    from3d: { shape: 'sphere', at: [0, sparkY, forward], r: pileR * 0.62 },
    speed: [0.28 * k, (calm ? 0.55 : 1.0) * k], drag: 1.8, gravity: 0.32, gravityZ: 0,
    sizeOver: keys([0, 0.35], [0.18, 1], [0.68, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.55, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.85,
  });

  const starAt = tTop - 0.03;
  const starDur = 0.32;
  const starEnv = (u: number): number => Math.pow(Math.sin(Math.PI * Math.min(1, u / 0.85)), 0.75);
  const starR = sparkSize * 2.6 * (0.7 + 0.4 * k);
  fx.shape(burst, {
    name: 'sparkles', at: starAt, dur: starDur,
    pos: u => [0, viewY(pileTop * 0.94, starAt + u * starDur), fwdAt(starAt + u * starDur) - 0.05],
    size: u => starR * starEnv(u), alpha: starEnv, color: 'core', color2: 'accent', color3: 'primary', glow: 0.75,
    p: { radius: 0.9, spikes: 8, sharp: 1.6, inner: 0.22, jitter: 0.45 },
  });

  fx.feel({ at: tTop, shake: 0.05, zoom: 0.015 });
  fx.sound('whoosh', { at: 0.02, volume: 0.3, pitch: 1.25 });
  fx.sound('rise', { at: tLift, volume: 0.45, pitch: 1.05 });
  fx.sound('chime', { at: tTop, volume: 0.42, pitch: 1.18 });
  fx.sound('sparkle', { at: tTop + 0.03, volume: 0.32, pitch: 1.1 });
}

export default defineEffect({
  id: 'pickup.hands-lift-grapes-pile',
  title: 'Hands lifting a grape pile',
  category: 'pickup',
  use: 'Play where a heap of grapes rests on the ground or a low surface when two cupped hands scoop under it, raise it and it dissolves into sparkles.',
  find: {
    en: [
      'hands lift a pile of grapes',
      'cupped hands raise grapes',
      'scoop up grapes',
      'handful of grapes lifted',
      'grapes pile pickup',
    ],
    zh: ['双手捧起一堆葡萄', '捧起葡萄', '手捧葡萄', '捧起葡萄堆', '葡萄拾取'],
  },
  events: ['pickup.item', 'pickup.health'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.05],
  extent: 1.55,
  extentMax: 2.45,
  kind: 'debris',
  objects: ['hands', 'grapes'],
  params: {
    grapes: { default: 9, min: 6, max: 14, about: 'Number of grapes piled in the cupped hands.' },
    grapeSize: { default: 0.16, min: 0.12, max: 0.2, about: 'Radius of each grape in units.' },
    mound: { default: 1, min: 0.75, max: 1.3, about: 'How tall the pile mounds up, compared with a single layer of grapes.' },
    lift: { default: 1.05, min: 0.55, max: 1.55, about: 'Height in units that the cupped hands raise the pile.' },
    riseTime: { default: 0.5, min: 0.34, max: 0.78, about: 'Seconds the hands take to raise the pile to its height.' },
    approach: { default: 0.26, min: 0.14, max: 0.42, about: 'Seconds the hands take to slide in around the resting pile.' },
    forward: { default: 0.22, min: 0, max: 0.6, about: 'How far toward the viewer the lifted pile comes in units; 0 keeps the lift straight up.' },
    glints: { default: 12, min: 4, max: 26, about: 'Sparkling motes that rise around the lifted pile.' },
    sparkSize: { default: 0.085, min: 0.05, max: 0.14, about: 'Size of the rising sparkle motes and the star glint.' },
    glowSize: { default: 1, min: 0.55, max: 1.5, about: 'Size of the soft halo, floor glow and light around the pile.' },
  },
  variants: {
    bountiful: {
      about: 'A tall generous heap of extra grapes raised high with a wider shower of sparkles.',
      params: { grapes: 13, mound: 1.25, grapeSize: 0.18, lift: 1.38, riseTime: 0.62, glints: 22, glowSize: 1.2 },
    },
    dewdrop: {
      about: 'Pale green morning grapes lifted in a fresh blossom glow with extra dew sparkles.',
      colors: ['#9be15d', '#2f8f6b', '#f5f36b', '#fffbe8'],
      params: { glints: 24, sparkSize: 0.11, glowSize: 1.3, forward: 0.34 },
    },
    quickScoop: {
      about: 'A brisk low scoop that snatches a small handful of grapes in a hurry.',
      params: { grapes: 6, grapeSize: 0.145, lift: 0.66, riseTime: 0.34, approach: 0.14, glints: 5, glowSize: 0.75, sparkSize: 0.06 },
      speed: 1.2,
    },
    armful: {
      about: 'A slow, heavy armful of oversized golden grapes held high in a broad warm glow.',
      colors: ['#f2b13c', '#9a5522', '#ffe28a', '#fff7dc'],
      params: { grapes: 12, grapeSize: 0.195, mound: 1.2, lift: 1.45, riseTime: 0.7, approach: 0.32, glowSize: 1.5, glints: 16, sparkSize: 0.115 },
      speed: 0.85,
    },
  },
  build,
  reduced: build,
});
