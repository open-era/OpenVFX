import { clamp01, defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { portalPool, portalVortex } from '../../shapes/title-fold-portal.ts';

type Params =
  | 'portalRadius' | 'foldSpread' | 'foldTime' | 'openHold' | 'tileDepth'
  | 'gap' | 'sparks' | 'motes' | 'swirl' | 'pulse';

const DURATION = 2.65;
/** Seconds before the title begins to fold apart. */
const FOLD_START = 0.3;
/** Seconds the portal takes to seal at the end. */
const CLOSE = 0.5;
/** Widest span a long label shrinks to fit, so the title never overruns its frame. */
const FIT_SPAN = 3.3;
/** Share of the fold time that separates the innermost letter from the outermost one. */
const STAGGER = 0.22;
/** Tile width and blank width over cap height. */
const TILE_W = 1.2;
const SPACE_W = 0.5;
/** Screen foreshortening of upright solids in the 2D floor view. */
const FLOOR_Y = Math.sqrt(0.75);

/** Closed rounded rectangle for an extruded letter tile, hinged at x = 0 and standing on z = up. */
function roundedTile(x0: number, x1: number, hh: number, r: number, steps = 3): Vec2[] {
  const pts: Vec2[] = [];
  const corners: [number, number, number][] = [
    [x1 - r, hh - r, 0],
    [x0 + r, hh - r, Math.PI / 2],
    [x0 + r, -hh + r, Math.PI],
    [x1 - r, -hh + r, Math.PI * 1.5],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= steps; i += 1) {
      const a = a0 + (i / steps) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  return pts;
}

function build(fx: Fx<Params>): void {
  const { portalRadius: R, foldSpread, foldTime, openHold, tileDepth, gap, sparks, motes, swirl, pulse } =
    fx.p as Record<Params, number>;
  const calm = fx.reduced;
  const soft = fx.look.edge > 0.2;
  const tOf = (u: number): number => u * DURATION;

  // ---- Titles: lay the label out from the play's label, falling back to OPEN when none is given.
  const raw = Array.from(fx.label.trim());
  const chars = raw.length > 0 ? raw : ['O', 'P', 'E', 'N'];
  const count = chars.length;
  const nonSpace = chars.filter((c) => c !== ' ').length;
  const spaces = count - nonSpace;
  const fit = FIT_SPAN - Math.max(0, count - 1) * gap;
  const cap = Math.min(0.66, Math.max(0.2, fit / Math.max(1, TILE_W * nonSpace + SPACE_W * spaces)));
  const tileW = TILE_W * cap;
  const blankW = SPACE_W * cap;
  const hh = cap * 0.82;
  const widths = chars.map((c) => (c === ' ' ? blankW : tileW));
  let total = 0;
  for (let i = 0; i < count; i += 1) total += widths[i]! + (i < count - 1 ? gap : 0);
  const totalHalf = total / 2;
  const centreX: number[] = [];
  let cursor = -totalHalf;
  for (let i = 0; i < count; i += 1) {
    centreX.push(cursor + widths[i]! / 2);
    cursor += widths[i]! + gap;
  }

  // ---- Timeline: the title folds open, the portal holds, then seals.
  const foldEnd = FOLD_START + foldTime;
  const closeStart = foldEnd + openHold;
  /** Height of the title row and the portal centre; the portal stands on the floor. */
  const Hc = R + 0.03;
  const portalZ = -0.9 - R * 0.15;
  const titleY2 = FLOOR_Y * Hc;
  const leftCount = Math.ceil(count / 2);
  const seedTurn = fx.rand.next();
  const seedPool = fx.rand.next();
  const seedPulse = fx.rand.next();

  const grow = (t: number): number => ease.outCubic(clamp01((t - 0.05) / Math.max(0.12, foldEnd - 0.05)));
  const seal = (t: number): number => 1 - ease.in(clamp01((t - closeStart) / CLOSE));
  const pulseAt = (t: number): number => pulse * (0.5 + 0.5 * Math.sin(TAU * (t * 1.25 + seedPulse)));
  const portalScale = (t: number): number => (0.14 + 0.86 * grow(t)) * seal(t);

  // ---- 1. Floor pool: a wide, shallow rune pool lying on the floor at the foot of the gate, a little in front.
  const poolIn = (t: number): number => ease.outCubic(clamp01((t - 0.05) / Math.max(0.12, foldEnd - 0.05))) * seal(t);
  fx.shape(portalPool, {
    name: 'pool', space: 'ground', pos: [0, -R * 0.16],
    size: [(u) => (R * 1.5 / 0.78) * poolIn(tOf(u)), (u) => (R * 0.66 / 0.78) * poolIn(tOf(u))],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.45 : 0.06,
    p: {
      radius: 0.78, ticks: 12, spin: calm ? 0.2 : 1, turn: 0, phase: seedPool,
      pulse: (u) => pulseAt(tOf(u)),
    },
  });

  // ---- 2. The portal disc: an upright swirling well behind the title, growing open as the letters part.
  const quad = R / 0.78;
  fx.shape(portalVortex, {
    name: 'portal', pos: [0, Hc, portalZ], facing: 'upright',
    size: (u) => quad * portalScale(tOf(u)),
    color: 'primary', color2: 'secondary', color3: 'core', glow: soft ? 0.65 : 0.1,
    p: {
      radius: 0.78, hole: 0.28, arms: 3, twist: -4.4, spin: -swirl * (calm ? 0.24 : 1),
      turn: 0, phase: seedTurn, rim: 0.052, halo: soft ? 1 : 0, pulse: (u) => pulseAt(tOf(u)),
    },
  });

  // ---- 3. Solid gate ring: a torus standing upright around the vortex, in front of the floor pool.
  fx.mesh({
    name: 'portal', geometry: 'ring3', space: 'view',
    pos: [0, Hc, portalZ], size: (u) => R * 1.06 * portalScale(tOf(u)),
    variation: 0, color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.75, emissive: 0.55, fallback: 'none',
  });

  // ---- 4. Light from the open gate for lit hosts.
  fx.light({
    name: 'portal', pos: [0, Hc, portalZ + 0.3], color: 'primary', radius: R * 3.4,
    intensity: (u) => {
      const t = tOf(u);
      const on = grow(t) * seal(t);
      return on * (1.5 + 0.5 * pulseAt(t));
    },
  });

  // ---- 5. The title: each letter is a solid extruded tile hinged at its outer edge with its letter on its face.
  const cornerR = Math.min(0.075, hh * 0.3, tileW * 0.22);
  const bevel = Math.min(0.03, tileDepth * 0.25);
  const tileLeft = { kind: 'extrude' as const, outline: roundedTile(0, tileW, hh, cornerR), depth: tileDepth, bevel };
  const tileRight = { kind: 'extrude' as const, outline: roundedTile(-tileW, 0, hh, cornerR), depth: tileDepth, bevel };
  const tiltMax = 0.32 * (calm ? 0.35 : 1);

  const glyphs = chars.map((ch, index) => ({ ch, index })).filter((g) => g.ch !== ' ');
  for (const { ch, index: i } of glyphs) {
    const side = i < leftCount ? -1 : 1;
    const cx = centreX[i]!;
    const hingeX = cx + side * tileW * 0.5;
    const lx = -side * tileW * 0.5;
    const d = totalHalf > 1e-4 ? Math.min(1, Math.abs(cx) / totalHalf) : 0;
    const start = FOLD_START + STAGGER * d * foldTime;
    const dur = Math.max(0.12, foldEnd - start);

    const pose = (t: number) => {
      const e = ease.inOut(clamp01((t - start) / dur));
      const ec = ease.inOut(clamp01((t - closeStart) / CLOSE));
      const pop = ease.outCubic(clamp01(t / 0.22));
      const px = hingeX + side * foldSpread * (0.7 * e + 0.35 * ec);
      const py = foldSpread * (0.3 * e + 0.28 * ec);
      const tilt = side * (tiltMax * e + 0.3 * ec);
      const size = (0.6 + 0.4 * pop) * (1 - 0.35 * e) * (1 - ec);
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);
      const yWorld = Hc - size * lx * sinT;
      const xWorld = px + size * lx * cosT;
      // The 2D floor view projects an upright tile with its height squared by cos 30 and its depth lifted.
      const y2d = FLOOR_Y * yWorld + 0.5 * py;
      const vis = clamp01(1 - (e - 0.58) / 0.38);
      return { px, py, tilt, size, xWorld, y2d, vis };
    };

    fx.mesh({
      name: 'title', geometry: side < 0 ? tileLeft : tileRight,
      pos: (u) => { const p = pose(tOf(u)); return [p.px, p.py, Hc]; },
      size: (u) => pose(tOf(u)).size,
      tilt: (u) => pose(tOf(u)).tilt,
      variation: 0, color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.6, emissive: 0.22, fallback: 'none',
    });
    fx.text({
      name: 'title', text: ch,
      pos: (u) => { const p = pose(tOf(u)); return [p.xWorld, p.y2d, tileDepth * 0.5 + 0.04 - p.py]; },
      size: (u) => { const p = pose(tOf(u)); return cap * p.size * p.vis; },
      rot: (u) => pose(tOf(u)).tilt,
      facing: 'upright', color: 'core',
    });
  }

  // ---- 6. Sparks thrown loose as the title splits open, spread through depth by depthOffset.
  fx.sprites({
    name: 'sparks', sprite: 'spark',
    at: FOLD_START + 0.05, emit: foldTime * 0.55,
    count: Math.max(1, Math.round(sparks * fx.intensity)),
    life: [0.24, 0.52],
    from: { shape: 'box', w: Math.max(0.5, total * 0.72), h: hh * 2.2, at: [0, Hc * 0.88] },
    speed: [1.0 + 1.4 * R, 2.2 + 1.4 * R], drag: 2.6, gravity: 2.8,
    size: [0.045, 0.085], aspect: [2, 4], rot: 'velocity',
    sizeOver: fall(0.25), alphaOver: fade(0.05, 0.35),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.9 : 0.12,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.9,
  });

  // ---- 7. Portal motes: real 3D motes born in a sphere at the gate and drifting out in depth.
  fx.field({
    name: 'motes', sprite: 'mote',
    count: Math.max(1, Math.round(motes * fx.intensity)),
    at: FOLD_START + foldTime * 0.16, emit: foldTime * 0.55 + openHold * 0.5,
    life: [0.55, 1.0],
    from3d: { shape: 'sphere', r: R * 0.78, at: [0, Hc, portalZ] },
    speed: [0.2, 0.95], drag: 1.2, gravity: -0.3,
    flow: { strength: 0.3, scale: 0.9, scroll: 0.8, z: 0.25 },
    size: [0.042, 0.09], sizeOver: keys([0, 0.15], [0.12, 1], [0.72, 0.82], [1, 0]),
    alphaOver: fade(0.15, 0.4),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.9 : 0.12,
  });

  // ---- 8. Feel and sound.
  fx.feel({ at: FOLD_START + foldTime * 0.62, zoom: calm ? 0 : 0.02, shake: calm ? 0 : 0.045 });
  fx.sound('whoosh', { at: FOLD_START, volume: 0.55, pitch: 0.94 });
  fx.sound('portal', { at: FOLD_START + foldTime * 0.55, volume: 0.42, pitch: 1.02 });
  fx.sound('sparkle', { at: closeStart, volume: 0.4, pitch: 0.9 });
}

export default defineEffect({
  id: 'portal.title-fold-portal',
  title: 'Folding title portal',
  category: 'portal',
  use: 'Play at the centre of a title card when the title word folds apart like shutters to reveal a glowing portal standing behind it.',
  find: {
    en: ['title text folds open portal', 'title letters fold apart', 'folding title portal', 'letters open portal', 'title reveals portal', 'folding letter gate'],
    zh: ['标题文字折叠打开传送门', '字牌折叠开传送门', '标题展开传送门', '折叠标题开门'],
  },
  events: ['level.start'],
  needs: ['text'],
  timing: 'once',
  duration: DURATION,
  extent: 2.2,
  extentMax: 3.0,
  center: [0, 0.3],
  kind: 'peel',
  objects: ['title'],
  params: {
    portalRadius: { default: 0.95, min: 0.62, max: 1.22, about: 'Radius of the upright portal in units.' },
    foldSpread: { default: 0.78, min: 0.3, max: 1.15, about: 'How far the letter tiles travel outward and back as they fold open.' },
    foldTime: { default: 0.75, min: 0.42, max: 0.85, about: 'Seconds the title takes to fold apart.' },
    openHold: { default: 0.95, min: 0.45, max: 0.95, about: 'Seconds the portal stays open before it seals.' },
    tileDepth: { default: 0.16, min: 0.09, max: 0.26, about: 'Thickness of each solid letter tile.' },
    gap: { default: 0.09, min: 0.04, max: 0.18, about: 'Gap between neighbouring letter tiles.' },
    sparks: { default: 18, min: 6, max: 40, about: 'Sparks thrown loose as the title splits open.' },
    motes: { default: 26, min: 8, max: 60, about: 'Portal motes drifting out while it is open.' },
    swirl: { default: 2, min: 1, max: 4, about: 'Turns the portal swirl makes across the play.' },
    pulse: { default: 0.5, min: 0, max: 1, about: 'How deeply the portal breathes while it holds; 0 for steady light.' },
  },
  variants: {
    vault: {
      about: 'A heavy golden vault opens slowly between thick wide letter tiles.',
      colors: ['#e6a53a', '#4a2b52', '#ffe39a', '#fff7dc'],
      params: { portalRadius: 1.12, foldSpread: 0.92, foldTime: 0.85, openHold: 0.92, tileDepth: 0.24, swirl: 2, motes: 42, pulse: 0.8 },
    },
    rift: {
      about: 'A quick thin cyan rift snaps open with a storm of sparks.',
      colors: ['#49d8ff', '#153a6e', '#b8ffea', '#f2ffff'],
      params: { portalRadius: 0.72, foldSpread: 1.05, foldTime: 0.42, openHold: 0.5, tileDepth: 0.1, gap: 0.14, sparks: 40, motes: 50, swirl: 4 },
      speed: 1.1,
    },
    still: {
      about: 'A calm, quiet reveal with still swirl and only a few motes.',
      colors: ['#9adfbf', '#22475a', '#e8fff4', '#fbfffa'],
      params: { portalRadius: 0.86, foldSpread: 0.55, foldTime: 0.85, openHold: 0.9, swirl: 1, motes: 8, sparks: 6, pulse: 0 },
    },
    thin: {
      about: 'A slim gate with narrow tiles and a wide gap, streaked with fast swirl.',
      scale: 0.9,
      colors: ['#ff63c3', '#3a1457', '#ffd86b', '#fff0f8'],
      params: { portalRadius: 0.8, foldSpread: 1.0, gap: 0.18, tileDepth: 0.09, swirl: 3, sparks: 28 },
    },
  },
  build,
});
