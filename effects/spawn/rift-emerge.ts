import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { tearLips, tearVoid } from '../../shapes/emerge-tear.ts';

type Params = 'height' | 'width' | 'jag' | 'rim' | 'wisps' | 'crackle' | 'smoke' | 'drift';

/** The whole entrance, in seconds: the smoke has drifted away and vanished by then. */
const DURATION = 1.4;
/** The vertical crack splits open from its middle to both tips in 0.2 s. */
const SPLIT = 0.2;
/** The lips swing open into the full eye-shaped opening by this time. */
const WIDE = 0.36;
/** The eye holds open for ~0.6 s while the creature emerges, then snaps shut at 0.8 s. */
const SNAP = 0.8;
/** The eye has snapped back to a blazing hairline here. */
const SHUT = 0.87;
/** The hairline zips inward from both tips to nothing here: the tear shapes end cleanly. */
const GONE = 0.94;
/** The crack's half-length as a share of its quad's half-height: the rest leaves room for the glow. */
const LEN = 0.84;
/** How far the bottom tip floats above the origin, in units: a tear in the air just over the ground. */
const LIFT = 0.15;

/** The eye's opening over the tear's own time in seconds: a hairline that parts, widens for emergence, then snaps shut. */
function openAt(t: number): number {
  if (t < 0.05) return 0;
  if (t < SPLIT) return 0.14 * ease.out((t - 0.05) / (SPLIT - 0.05));
  if (t < WIDE) return 0.14 + 0.86 * ease.outBack((t - SPLIT) / (WIDE - SPLIT));
  if (t < SNAP) {
    // Subtle heave as the creature pushes through mid-opening.
    const w = (t - WIDE) / (SNAP - WIDE);
    return 1 + 0.08 * Math.sin(w * Math.PI) + 0.03 * Math.sin(w * Math.PI * 4);
  }
  if (t < SHUT) return 1 - ease.inCubic((t - SNAP) / (SHUT - SNAP));
  return 0;
}

/** How far the vertical crack has run toward its tips: fast split out from centre, then zipped back in once shut. */
function splitAt(t: number): number {
  if (t < SPLIT) return ease.outCubic(t / SPLIT);
  if (t < SHUT) return 1;
  return Math.max(0, 1 - ease.in((t - SHUT) / (GONE - SHUT)));
}

/** Both versions share one builder; `calm` is the reduced-motion one: steady edge, fewer arcs, gentler wisps & smoke. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = fx.intensity;
  const H = fx.p.height;
  const W = fx.p.width;
  const jag = fx.p.jag;
  const cy = H + LIFT;
  // Flat themes have no see-through paint and no soft light: keep shapes solid, skip additive glow, and vanish marks by shrinking.
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;

  // The tear's quad: tall enough for the full crack and glow, wide enough for the widest ragged teeth and outer halo.
  const hh = H / LEN;
  const hw = W * (1 + 0.62 * jag) + 0.12 * jag * hh + 0.24 * hh + 0.12;
  const rimUnits = (flat ? 0.072 * Math.sqrt(chunk) : 0.056) * fx.p.rim;
  const tearSeed = fx.rand.next();
  const recess = Math.min(0.14 * W + 0.05, 0.1 * H) * (calm ? 0.65 : 1);
  const spreadZ = (calm ? 0.55 : 1) * (0.6 + 1.0 * W);
  const openU = (u: number): number => openAt(u * GONE);
  const outline = {
    len: LEN, eye: W / hh, jag, seed: tearSeed,
    split: (u: number) => splitAt(u * GONE),
    open: openU,
  };

  // True dark smoke by default (flat: pure dark; soft: secondary-to-dark so it reads over dark backdrops); when the
  // game recolours the effect or the part, pure secondary takes 100% of the game's colour with no theme dark left behind.
  const wispPaint: Role | readonly Role[] = fx.recoloured('wisps') ? 'secondary' : flat ? 'dark' : ['secondary', 'dark'];
  const smokePaint: Role | readonly Role[] = fx.recoloured('smoke') ? 'secondary' : flat ? 'dark' : ['secondary', 'secondary', 'dark'];
  const puffFade = flat ? undefined : fade(0.1, 0.42);
  const smokeFade = flat ? undefined : fade(0.06, 0.48);

  // ---- 1. Wisps spilling outward in space from both torn sides (behind the glowing lips so the eye stays crisp & legible).
  if (fx.p.wisps > 0) {
    const halfWisps = fx.p.wisps * 0.5 * n;
    const wispSize: readonly [number, number] = flat ? [0.09, 0.15] : [0.16, 0.28];
    const wispSpeed: readonly [number, number] = calm ? [0.45, 0.9] : [0.85, 1.85];
    const wispGrow = keys([0, 0.3], [0.22, 1], [0.72, 0.88], [1, 0]);
    const wispWobble = calm ? undefined : { amp: 0.07, freq: 1.5 };
    const wispCommon = {
      name: 'wisps', sprite: 'puff' as const, at: 0.12, count: halfWisps, emit: 0.54, life: [0.36, 0.64] as const,
      spread: 1.15, speed: wispSpeed, drag: 2.3, gravity: 0.55, wobble: wispWobble,
      depthOffset: (p: { readonly r: readonly number[]; readonly u: number }) => (p.r[3]! - 0.5) * spreadZ * (0.4 + 0.65 * p.u),
      size: wispSize, sizeOver: wispGrow, alpha: soft ? 0.84 : 1, alphaOver: puffFade, color: wispPaint, glow: soft ? 0.12 : 0,
    };
    // Left lip wisps spill left; right lip wisps spill right.
    fx.sprites({
      ...wispCommon,
      from: { shape: 'line', from: [-W * 0.45, cy - H * 0.55], to: [-W * 0.45, cy + H * 0.8] },
      dir: Math.PI + 0.1,
    });
    fx.sprites({
      ...wispCommon,
      from: { shape: 'line', from: [W * 0.45, cy - H * 0.55], to: [W * 0.45, cy + H * 0.8] },
      dir: -0.1,
    });
  }

  // ---- 2. The void: upright recessed interior planes giving the opening visible depth behind the front torn lips.
  fx.shape(tearVoid, {
    name: 'void', dur: GONE, facing: 'upright', pos: (u): Vec3 => [0, cy, -recess * 1.45 * openU(u)],
    size: [hw * 0.78, hh * 0.9], color: 'secondary', color2: 'dark', color3: 'accent', glow: 0,
    p: { ...outline, veins: calm ? 0.45 : 0.85, crisp: flat ? 1 : 0 },
  });
  fx.shape(tearVoid, {
    name: 'void', dur: GONE, facing: 'upright', pos: (u): Vec3 => [0, cy, -recess * 0.65 * openU(u)],
    size: [hw, hh], color: 'secondary', color2: 'dark', color3: 'accent', glow: 0,
    p: { ...outline, veins: calm ? 0.65 : 1, crisp: flat ? 1 : 0 },
  });

  // ---- 3. The ragged glowing edge in the bad role standing upright in front of the recessed void, crackling with accent knots.
  const flare = keys([0, 1.1], [SPLIT / GONE, 1], [(SNAP - 0.02) / GONE, 1], [SHUT / GONE, 1.55], [1, 1.1]);
  fx.shape(tearLips, {
    name: 'edge', dur: GONE, facing: 'upright', pos: [0, cy, 0.02], size: [hw, hh], color: 'bad', color2: 'core', color3: 'accent',
    glow: flat ? 0 : 0.9,
    p: { ...outline, rim: (u: number) => (rimUnits / hh) * flare(u), halo: soft ? 1 : 0, flicker: calm ? 0 : 1 },
  });

  // ---- 4. Crackle: stray sparks spat in space while open, plus jagged 3D snap-shut arcs and a spatial spark burst at 0.8 s.
  if (fx.p.crackle > 0) {
    const line = { shape: 'line' as const, from: [0, cy - H * 0.82] as const, to: [0, cy + H * 0.82] as const };
    const sparkShrink = keys([0, 1], [0.62, 0.85], [1, 0]);
    if (!calm) {
      fx.sprites({
        name: 'crackle', sprite: 'spark', at: 0.22, count: fx.p.crackle * 0.35 * n, emit: 0.5, life: [0.12, 0.22],
        from: line, speed: [1.6, 3.4], drag: 3, gravity: 2.5, size: [0.045, 0.068], aspect: [2.2, 3.6],
        depthOffset: (p) => (p.r[3]! - 0.5) * spreadZ * (0.3 + 0.8 * p.u),
        sizeOver: sparkShrink, color: ['core', 'accent', 'bad'], glow: flat ? 0 : 1,
      });
    }
    fx.sprites({
      name: 'crackle', sprite: 'spark', at: SNAP + 0.01, count: fx.p.crackle * n, emit: 0.05, life: [0.18, 0.34],
      from: line, speed: calm ? [1.6, 3.2] : [2.8, 6.2], drag: 3.8, gravity: 3.2, size: [0.05, 0.08], aspect: [2.4, 4.2],
      depthOffset: (p) => (p.r[3]! - 0.5) * (1.2 + 1.3 * W) * (0.25 + 0.85 * p.u),
      sizeOver: sparkShrink, color: ['core', 'accent', 'bad'], glow: flat ? 0 : 1,
    });
    // Jagged electric crackle arcs bowing through depth along the closing seam at snap-shut.
    const arcCount = calm ? 1 : 3;
    for (let i = 0; i < arcCount; i += 1) {
      const side = i === 0 ? 1 : i === 1 ? -1 : 0.4;
      const bowZ = (i === 0 ? 1 : i === 1 ? -1 : 0.65) * (0.24 + 0.36 * W);
      const yOff = (i - 1) * H * 0.22;
      const phase = fx.rand.next() * 6.283;
      const arcW = (flat ? 0.095 : 0.08) * Math.sqrt(Math.min(1.6, fx.p.crackle / 18));
      fx.ribbon({
        name: 'crackle', at: SNAP + i * 0.018, dur: 0.14, segments: 10,
        path: (s, u): Vec3 => {
          const y = cy + yOff + (s - 0.5) * H * 1.35;
          const kink = Math.sin(s * 17 + phase + u * 6) * (0.14 + 0.14 * jag) * (1 - Math.abs(s - 0.5) * 1.6);
          const arch = Math.sin(s * Math.PI) * side * (0.18 + W * 0.45) * (1 - 0.5 * u);
          const z = Math.sin(s * Math.PI) * bowZ * (1 - 0.35 * u) + Math.cos(s * 13 + phase) * 0.07 * jag;
          return [arch + kink, y, z];
        },
        head: keys([0, 0.15], [0.35, 1], [1, 1]),
        tail: keys([0, 0], [0.45, 0.1], [1, 1]),
        width: keys([0, arcW], [0.4, arcW * 1.15], [1, 0]),
        taper: (s) => Math.sin(s * Math.PI),
        color: ['bad', 'accent', 'core'], alpha: 1, glow: flat ? 0 : 1,
      });
    }
    if (soft) {
      fx.shape(glow, {
        name: 'crackle', at: SNAP, dur: 0.15, facing: 'upright', pos: [0, cy, 0.04], size: [W * 1.9 + 0.45, H * 1.05], color: 'accent', color2: 'core', glow: 1,
        alpha: keys([0, 0], [0.42, 0.58], [1, 0]), p: { power: 1.6 },
      });
    }
  }

  // ---- 5. Puff of dark smoke billowing outward in space where the tear snapped shut, fading cleanly before 1.4 s.
  if (fx.p.smoke > 0) {
    const drift = fx.p.drift * (calm ? 0.65 : 1);
    const smokeSize: readonly [number, number] = flat ? [0.11, 0.21] : [0.21, 0.38];
    fx.sprites({
      name: 'smoke', sprite: 'puff', at: SHUT - 0.02, count: fx.p.smoke * n, emit: 0.06, life: [0.32, 0.46],
      from: { shape: 'box', w: W * 0.7, h: H * 1.15, at: [0, cy] }, speed: [0.45 * drift, 1.3 * drift], drag: 2.6,
      gravity: -1.45 * drift, wobble: calm ? undefined : { amp: 0.09, freq: 1.3 },
      depthOffset: (p) => (p.r[3]! - 0.5) * (0.95 + 1.0 * W) * (0.35 + 0.65 * p.u),
      size: smokeSize, sizeOver: keys([0, 0.42], [0.22, 1], [0.72, 0.88], [1, 0]), alpha: soft ? 0.9 : 1,
      alphaOver: smokeFade, color: smokePaint, glow: soft ? 0.14 : 0,
    });
  }

  fx.signal('emerge', 0.35);

  fx.light({
    name: 'light', dur: GONE, pos: [0, cy], color: 'bad', radius: 2.6 * H + 1,
    intensity: keys([0, 0], [SPLIT / GONE, 0.55], [WIDE / GONE, 0.95], [SNAP / GONE, 0.95], [SHUT / GONE, 1.6], [1, 0]),
  });

  fx.feel({ at: SPLIT, zoom: 0.02 });
  fx.feel({ at: SNAP + 0.02, shake: 0.22 });
  fx.sound('zap', { volume: 0.45, pitch: 0.82 });
  fx.sound('portal', { at: SPLIT - 0.05, volume: 0.55, pitch: 0.72 });
  fx.sound('zap', { at: SNAP, volume: 0.8, pitch: 1.12 });
  fx.sound('pop', { at: SHUT, volume: 0.5, pitch: 0.7 });
}

export default defineEffect({
  id: 'spawn.rift-emerge',
  title: 'Dark rift spawn',
  category: 'spawn',
  kind: 'rim',
  objects: [],
  use: 'An enemy steps out of a tear in the air: play it where the enemy stands and reveal it while the eye is open, from the "emerge" signal at 0.35 s to 0.8 s.',
  find: {
    en: ['rift spawn', 'dark rift', 'tear in the air', 'enemy spawn', 'void tear', 'dimension rip', 'monster appears', 'portal crack'],
    zh: ['裂隙出生', '黑暗裂缝', '空间撕裂', '敌人出现', '虚空裂口', '怪物登场'],
  },
  events: ['spawn.enemy'],
  timing: 'once',
  duration: DURATION,
  // The tear stands on its bottom tip just over the origin, so the square that holds it sits round its middle.
  center: [0, 1.35],
  extent: 1.85,
  // At height 2.2, width 0.68, jag 2 and drift 1.8, the tall tear and rising smoke reach ~4.7 units from center.
  extentMax: 4.9,
  params: {
    height: { default: 1.2, min: 0.6, max: 2.2, about: 'Half the height of the tear, from its middle to each tip, in units; 1.2 stands a character tall.' },
    width: { default: 0.38, min: 0.16, max: 0.68, about: 'Half-width of the eye at its widest when fully open, in units.' },
    jag: { default: 1, min: 0.2, max: 2, about: 'How ragged the crack and its torn lips are: 0.2 a clean cut, 2 a deeply torn wound.' },
    rim: { default: 1, min: 0.5, max: 2, about: 'Thickness of the glowing edge along the lips, as a share of the usual.' },
    wisps: { default: 16, min: 0, max: 36, about: 'Dark wisps spilling outward from the torn edges while it is open; 0 for none.' },
    crackle: { default: 18, min: 0, max: 40, about: 'Sparks and snap arcs thrown off as the tear shuts (and a few spat while open); 0 for none.' },
    smoke: { default: 12, min: 0, max: 24, about: 'Puffs of dark smoke left where the tear shut; 0 for none.' },
    drift: { default: 1, min: 0.4, max: 1.8, about: 'How fast and far the smoke puffs outward and drifts upward after the tear shuts.' },
  },
  variants: {
    void: {
      about: 'A tear into the void: a deep violet, wide-open eye with rich veins and a heavy spill of wisps.',
      colors: ['#a46bff', '#2c0b52', '#e6ccff'], params: { width: 0.58, wisps: 32, crackle: 10 },
    },
    infernal: {
      about: 'A hellish wound: a jagged fiery tear with a thick burning edge, a fierce crackle and dense smoke.',
      colors: ['#ff5a1f', '#6e1400', '#ffd04a'], params: { jag: 1.8, rim: 1.7, crackle: 36, smoke: 22 },
    },
    mini: {
      about: 'A small slit for a critter or an imp: about half the size, with a few wisps and sparks.',
      params: { height: 0.65, width: 0.18, wisps: 6, crackle: 8, smoke: 6 }, pitch: 1.3,
    },
    stealth: {
      about: 'A quiet, clean cut for an ambusher: smooth lips, no crackle, faint smoke, and soft sound.',
      params: { jag: 0.25, crackle: 0, smoke: 4, wisps: 6 }, volume: 0.4, parts: { light: { off: true } },
    },
    boss: {
      about: 'A grand entrance: a huge tall tear with a wide eye, violent crackle, heavy plume of smoke and strong shake.',
      params: { height: 2.1, width: 0.62, crackle: 34, smoke: 22, drift: 1.4 }, shake: 2,
    },
    paper: {
      about: 'A jagged glowing rip torn through parchment: deep ragged teeth, a bright hot edge, and flecks of paper dust instead of smoke.',
      colors: ['#ffe6a0', '#e8d3a6', '#ffa63d'],
      glow: 1.25,
      params: { height: 1.05, width: 0.26, jag: 2, rim: 1.5, wisps: 16, crackle: 8, smoke: 0 },
      parts: { wisps: { size: 1.4, colors: '#f6eed9' } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
