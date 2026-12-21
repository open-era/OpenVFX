import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import {
  brassWindingKey,
  clockworkRatchet,
  tinplateMainspring,
} from '../../shapes/ambient-wind-up-toy-clockwork-walk.ts';

type Params =
  | 'clickCount'
  | 'turnSpeed'
  | 'springTension'
  | 'bodySize'
  | 'keySize'
  | 'coilTurns'
  | 'sparks'
  | 'pawlSnap';

const DURATION = 1.6;
// Half-height of tinplateMainspring shell is 0.58 * bodyQuad; default bodyQuad = 1.2 * 1.38 = 1.656.
const BASE_HUB = 0.58 * 1.2 * 1.38;

/** Rounded-rectangle outline in [right, up] matching tinplateMainspring's shell silhouette. */
function roundedBoxOutline(hw: number, hh: number, r: number): [number, number][] {
  const pts: [number, number][] = [];
  const corners: readonly [number, number, number][] = [
    [hw - r, hh - r, 0],
    [-hw + r, hh - r, Math.PI * 0.5],
    [-hw + r, -hh + r, Math.PI],
    [hw - r, -hh + r, Math.PI * 1.5],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= 3; i += 1) {
      const a = a0 + (i / 3) * (Math.PI * 0.5);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  return pts;
}

/** Closed cylinder aligned along the X axis for the side keyhole bushing on the tinplate casing. */
function sideCylinder(
  xA: number,
  xB: number,
  zc: number,
  r: number,
  segs = 12,
): { kind: 'custom'; positions: number[]; indices: number[] } {
  const x0 = Math.min(xA, xB);
  const x1 = Math.max(xA, xB);
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < segs; i += 1) {
    const t = (i / segs) * TAU;
    const cy = r * Math.cos(t);
    const cz = zc + r * Math.sin(t);
    positions.push(x0, cy, cz, x1, cy, cz);
  }
  const c0 = segs * 2;
  const c1 = c0 + 1;
  positions.push(x0, 0, zc, x1, 0, zc);
  for (let i = 0; i < segs; i += 1) {
    const j = (i + 1) % segs;
    const a = i * 2;
    const b = a + 1;
    const d = j * 2;
    const c = d + 1;
    indices.push(a, c, b, a, d, c);
    indices.push(c0, d, a);
    indices.push(c1, b, c);
  }
  return { kind: 'custom', positions, indices };
}

const BODY_OUTLINE = roundedBoxOutline(0.60, 0.57, 0.115);
const KEYHOLE_BUSHING = sideCylinder(0.56, 0.64, 0, 0.105, 12);

/** Stepped mechanical ratchet progress over u in 0..1 across `clicks` crisp teeth. */
function ratchetProgress(u: number, clicks: number, calm: boolean): number {
  const x = Math.max(0, Math.min(1, u));
  if (calm) return ease.inOut(x);
  const scaled = x * clicks;
  const idx = Math.min(clicks - 1, Math.floor(scaled));
  const f = scaled - idx;
  if (x >= 1) return 1;
  // Brisk mechanical advance over the first 44% of each tooth, then crisp catch & hold.
  const stepF = f < 0.44 ? ease.outBack(f / 0.44) : 1;
  return (idx + stepF) / clicks;
}

/** Pawl lift impulse (0..1) peaking as each ratchet tooth slips underneath the click pawl. */
function pawlImpulse(u: number, clicks: number, calm: boolean): number {
  if (u <= 0 || u >= 1) return 0;
  if (calm) return 0.25 * Math.sin(u * Math.PI);
  const f = (u * clicks) % 1;
  if (f < 0.46) return Math.sin((f / 0.46) * Math.PI);
  return 0;
}

/** Builds both normal and reduced-motion (calm) versions from one shared choreography. */
function make(fx: Fx<Params>, calm: boolean): void {
  const clicks = Math.round(fx.p.clickCount);
  const spd = fx.p.turnSpeed;
  const tension = fx.p.springTension;
  const bodyR = fx.p.bodySize;
  const keyS = fx.p.keySize;
  const turns = fx.p.coilTurns;
  const sparkCount = Math.round(fx.p.sparks);
  const snapAmt = fx.p.pawlSnap;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Part-specific recolour helper: swap hot core to primary when a part is recoloured on its own.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Anchor coordinates: riveted tinplate drum left-of-center standing on z = 0, bold brass winding key sliding into its right wall.
  const bodyQuad = bodyR * 1.38 * k;
  const drumX = -0.36 * bodyR * k;
  const drumY = 0.58 * bodyQuad;
  const boxDepth = 0.34;
  const boxMidAway = boxDepth * 0.5 * bodyQuad;
  // Compact coaxial ratchet wheel leaves the full coiled mainspring clearly visible around it.
  const ratchetQuad = bodyR * 0.56 * k;
  const keyQuad = 0.84 * keyS * k;
  // Seated key slides cleanly into the side keyhole bushing on the right wall of the tinplate body.
  const keySeatedX = drumX + bodyR * 0.88 * k + keyQuad * 0.32;
  const keyStartX = keySeatedX + 0.50 * keyS * k;

  // Choreography timestamps in seconds, scaled by turnSpeed while finishing cleanly before DURATION.
  const tSlideEnd = Math.min(0.28, 0.20 / Math.pow(spd, 0.6));
  const tWindEnd = Math.min(1.18, tSlideEnd + 0.84 / Math.pow(spd, 0.72));
  const tEnd = Math.min(1.42, tWindEnd + 0.28 / Math.pow(spd, 0.35));

  // Subtle per-play angle offset so consecutive plays feel alive.
  const startAngle = fx.rand.range(-0.28, 0.28);

  /** Smooth pop-in and clean close-shrink scale curve (0 at end so flat themes leave zero ghost). */
  const boxScale = (full: number, openFrac: number, closeFrac: number) => (u: number): number => {
    if (u < openFrac) return full * (0.14 + 0.86 * ease.outBack(u / Math.max(1e-4, openFrac)));
    if (u > closeFrac) return full * Math.max(0, 1 - ease.in((u - closeFrac) / Math.max(1e-4, 1 - closeFrac)));
    return full;
  };

  /** Normalised winding clock 0..1 across [tSlideEnd, tWindEnd] from layer time u over tEnd. */
  const windNorm = (u: number): number => {
    const t = u * tEnd;
    if (t <= tSlideEnd) return 0;
    if (t >= tWindEnd) return 1;
    return (t - tSlideEnd) / Math.max(1e-4, tWindEnd - tSlideEnd);
  };

  // ---- 1. Vintage riveted tinplate side & internal coiled mainspring
  fx.mesh({
    name: 'body', dur: tEnd,
    pos: [drumX, boxMidAway, drumY],
    size: boxScale(bodyQuad, 0.12, 0.84),
    geometry: { kind: 'extrude', outline: BODY_OUTLINE, depth: boxDepth, bevel: 0.036 },
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.38, emissive: 0.22,
    fallback: 'none',
  });
  fx.mesh({
    name: 'body', dur: tEnd,
    pos: [drumX, boxMidAway, drumY],
    size: boxScale(bodyQuad, 0.12, 0.84),
    geometry: KEYHOLE_BUSHING,
    color: 'accent', color2: 'primary', color3: 'secondary',
    rim: 0.35, emissive: 0.28,
    fallback: 'none',
  });
  fx.shape(tinplateMainspring, {
    name: 'body', dur: tEnd, facing: 'upright', pos: [drumX, drumY, 0.018 * bodyQuad],
    size: boxScale(bodyQuad, 0.12, 0.84),
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.62 : 0.08,
    p: {
      turns,
      wind: (u) => ratchetProgress(windNorm(u), clicks, calm),
      tension,
      glow: soft ? 0.72 : 0,
    },
  });

  // ---- 2. Stepped sawtooth clockwork ratchet wheel & spring-loaded click pawl
  fx.shape(clockworkRatchet, {
    name: 'ratchet', dur: tEnd, facing: 'upright', pos: [drumX, drumY, 0.055 * bodyQuad],
    size: boxScale(ratchetQuad, 0.14, 0.84),
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.72 : 0.12,
    p: {
      angle: (u) => startAngle - ratchetProgress(windNorm(u), clicks, calm) * (TAU * 0.12 * clicks),
      pawlLift: (u) => Math.min(1, pawlImpulse(windNorm(u), clicks, calm) * snapAmt),
      teeth: 10,
      flash: (u) => Math.min(1, pawlImpulse(windNorm(u), clicks, calm) * Math.min(1.5, 0.6 + 0.6 * snapAmt)),
      glow: soft ? 0.8 : 0,
    },
  });

  // ---- 3. Bold brass wing-bow winding key sliding into the tinplate slot and turning in 3D clicks
  const slideEndU = tSlideEnd / tEnd;
  const closeKeyU = 0.84;
  const keyPos = (u: number): Vec3 => {
    if (u < slideEndU) {
      const f = ease.outCubic(u / Math.max(1e-4, slideEndU));
      return [keyStartX + (keySeatedX - keyStartX) * f, drumY, -boxMidAway];
    }
    if (u > closeKeyU) {
      const f = ease.in((u - closeKeyU) / Math.max(1e-4, 1 - closeKeyU));
      return [keySeatedX + 0.22 * keyS * k * f, drumY, -boxMidAway];
    }
    return [keySeatedX, drumY, -boxMidAway];
  };
  fx.shape(brassWindingKey, {
    name: 'key', dur: tEnd, facing: 'upright', pos: keyPos,
    size: boxScale(keyQuad, 0.10, closeKeyU),
    color: 'primary', color2: 'secondary', color3: hot('key'),
    glow: soft ? 0.78 : 0.12,
    p: {
      // Each click turns the brass butterfly bow by a crisp half-turn, visibly foreshortening in 3D.
      turn: (u) => ratchetProgress(windNorm(u), clicks, calm) * clicks * (Math.PI * 0.5),
      sheen: (u) => 0.78 + 0.65 * pawlImpulse(windNorm(u), clicks, calm),
      glow: soft ? 0.82 : 0,
    },
  });

  // ---- 4. Warm spiralling tension line ribbon tightening along the internal spring with each click
  const arcAt = tSlideEnd * 0.85;
  const arcDur = Math.max(0.32, tEnd - arcAt - 0.08);
  const arcW = (0.062 + 0.055 * tension) * (flat ? Math.min(chunk, 1.35) : 1) * k;
  const arcEndU = Math.min(0.84, (tWindEnd - arcAt) / arcDur);
  const arcHead = (u: number): number => {
    const prog = u >= arcEndU ? 1 : ratchetProgress(u / Math.max(1e-4, arcEndU), clicks, calm);
    return Math.min(1, 0.12 + 0.88 * prog);
  };
  const arcTail = (u: number): number => (u <= arcEndU ? 0 : ease.in((u - arcEndU) / Math.max(1e-4, 1 - arcEndU)));
  const arcWidth = keys([0, arcW * 0.72], [arcEndU * 0.5, arcW], [arcEndU, arcW * 1.12], [0.94, arcW * 0.18], [1, 0]);

  fx.ribbon({
    name: 'tensionArc', at: arcAt, dur: arcDur,
    path: (s, u): Vec3 => {
      const prog = u >= arcEndU ? 1 : ratchetProgress(u / Math.max(1e-4, arcEndU), clicks, calm);
      const totalRad = TAU * (1.35 + 0.32 * turns * 0.38);
      const ang = startAngle + s * totalRad - prog * 1.6;
      // Spiral tightens radially inward along the coiled spring barrel as the clicks accumulate.
      const rOuter = bodyQuad * (0.42 - 0.05 * prog);
      const rInner = bodyQuad * 0.20;
      const rad = rInner + (rOuter - rInner) * s;
      return [drumX + Math.cos(ang) * rad, drumY + Math.sin(ang) * rad, (0.025 + 0.065 * s) * bodyQuad];
    },
    head: arcHead, tail: arcTail,
    width: arcWidth,
    taper: (s) => 0.45 + 0.55 * Math.sin(s * Math.PI),
    color: own('tensionArc') ? ['primary', 'secondary', 'primary'] : ['accent', 'core', 'accent'],
    alpha: flat ? 1 : keys([0, 0.94], [0.85, 0.9], [1, 0]),
    glow: soft ? 1 : 0.28,
    segments: 32,
  });

  // ---- 5. Brass ratchet filings & click sparks kicking off the pawl tooth under real gravity
  if (sparkCount > 0) {
    const sparkAt = tSlideEnd;
    const sparkEmit = Math.max(0.16, tWindEnd - sparkAt);
    const sparkMaxLife = Math.max(0.20, Math.min(0.42, tEnd - sparkAt - sparkEmit));
    const sparkMinLife = Math.max(0.13, sparkMaxLife * 0.55);
    const sparkBase = (0.068 + 0.036 * snapAmt) * k * (flat ? 1.08 : 1.05);
    const pawlCatchX = drumX + ratchetQuad * 0.22;
    const pawlCatchY = drumY + ratchetQuad * 0.40;

    fx.sprites({
      name: 'sparks', sprite: 'spark',
      at: sparkAt, emit: sparkEmit, count: sparkCount * n,
      life: [sparkMinLife, sparkMaxLife],
      from: { shape: 'disc', r: 0.10 * k, at: [pawlCatchX, pawlCatchY] },
      depthOffset: (p) => 0.07 * bodyQuad + (p.r[3] - 0.5) * 0.55 * p.u * k,
      dir: Math.PI * 0.36, spread: 1.5,
      speed: [1.2, 2.7],
      gravity: 7.2,
      drag: 1.1,
      size: [sparkBase * 0.72, sparkBase * 1.28],
      aspect: pix ? [1.2, 1.6] : [1.7, 2.7],
      rot: 'velocity',
      sizeOver: pix ? keys([0, 0.5], [0.16, 1], [0.76, 0.85], [1, 0]) : keys([0, 0.4], [0.16, 1], [0.74, 0.78], [1, 0]),
      alphaOver: pix ? undefined : fade(0.06, 0.28),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.98 : 0.22,
    });
  }

  // ---- 6. Warm clockwork glints twinkling on the tightening coils and brass key
  const glintCount = Math.max(4, Math.round((calm ? 5 : 11) * (0.55 + 0.45 * tension) * n));
  const glintAt = tSlideEnd + 0.03;
  const glintEmit = Math.max(0.16, tWindEnd - glintAt);
  const glintMaxLife = Math.max(0.15, Math.min(0.32, tEnd - glintAt - glintEmit));
  const glintMinLife = Math.max(0.10, glintMaxLife * 0.58);
  const glintSize = (0.072 + 0.048 * tension) * (soft ? 1.28 : 0.96) * k;

  fx.sprites({
    name: 'glints', sprite: 'flare',
    at: glintAt, emit: glintEmit, count: glintCount,
    life: [glintMinLife, glintMaxLife],
    from: { shape: 'line', from: [drumX - bodyQuad * 0.25, drumY + 0.08], to: [keySeatedX + keyQuad * 0.25, drumY + 0.12] },
    depthOffset: (p) => 0.06 * bodyQuad + (p.r[3] - 0.5) * 0.45 * k,
    dir: Math.PI / 2, spread: 1.5,
    speed: calm ? [0.06, 0.18] : [0.18, 0.55],
    gravity: -0.75,
    drag: 2.2,
    size: [glintSize * 0.78, glintSize * 1.35],
    sizeOver: pix ? keys([0, 0.35], [0.24, 1], [0.72, 0.8], [1, 0]) : keys([0, 0.2], [0.24, 1], [0.72, 0.78], [1, 0]),
    alphaOver: pix ? undefined : fade(0.12, 0.32),
    rot: [-0.4, 0.4],
    spin: calm ? 0 : [-1.8, 1.8],
    color: own('glints') ? ['primary', 'secondary'] : ['core', 'accent', 'primary'],
    glow: soft ? 1 : 0.35,
  });

  // ---- Clockwork warm light, stepped click feel, and timed mechanical sounds
  fx.light({
    name: 'light', dur: tEnd, pos: [drumX, drumY],
    color: 'primary',
    intensity: (u) => {
      const w = windNorm(u);
      const closeM = u > 0.84 ? Math.max(0, 1 - (u - 0.84) / 0.16) : 1;
      return (0.35 + 0.75 * w * tension + 0.35 * pawlImpulse(w, clicks, calm)) * closeM;
    },
    radius: bodyR * 2.2 + 1.0,
  });

  fx.sound('whoosh', { at: 0.02, pitch: 1.45 * Math.pow(spd, 0.2), volume: 0.42 });
  const clickSounds = Math.min(clicks, 4);
  for (let i = 0; i < clickSounds; i += 1) {
    const clickTime = tSlideEnd + ((i + 0.25) / clicks) * (tWindEnd - tSlideEnd);
    fx.sound('pop', { at: Math.min(tEnd - 0.14, clickTime), pitch: 1.25 + i * 0.12, volume: 0.52 });
  }
  if (!calm) {
    fx.feel({ at: tSlideEnd + 0.04, shake: 0.045, zoom: 0.012 });
  }
  fx.sound('sparkle', { at: Math.min(tEnd - 0.10, tWindEnd), pitch: 1.35, volume: 0.42 });
}

export default defineEffect({
  id: 'ambient.wind-up-toy-clockwork-walk',
  title: 'Wind-Up Toy Clockwork Walk',
  category: 'ambient',
  use: 'A brass wing-bow key slides into a riveted tinplate toy and winds its ratchet in short clicks as a warm line of tension coils along the internal mainspring. Play it at the toy or clockwork mechanism.',
  find: {
    en: ['wind up', 'clockwork', 'ratchet', 'tin toy', 'brass key', 'mainspring', 'spring tension', 'winding key', 'toy click'],
    zh: ['发条玩具', '上发条', '发条钥匙', '棘轮', '铁皮玩具', '发条弹簧', '机械发条'],
  },
  events: ['ui.ready', 'charge.release'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  center: [0, BASE_HUB],
  kind: 'orbit',
  objects: ['body', 'ratchet', 'key'],
  extentMax: 3.3,
  elemental: true,
  source: 'wind-up-toy-clockwork-walk/tinplate-key-ratchet-clicks',
  params: {
    clickCount: {
      default: 4, min: 2, max: 7,
      about: 'Number of discrete ratchet tooth clicks the brass key turns; rounded to a whole number.',
    },
    turnSpeed: {
      default: 1, min: 0.55, max: 1.8,
      about: 'How quickly the brass key slides into the tin side and clicks through its turns.',
    },
    springTension: {
      default: 1, min: 0.35, max: 2,
      about: 'Brightness and thickness of the warm tension line coiling along the internal mainspring.',
    },
    bodySize: {
      default: 1.2, min: 0.75, max: 1.65,
      about: 'Radius in units of the riveted tinplate clockwork cutaway body.',
    },
    keySize: {
      default: 1, min: 0.65, max: 1.45,
      about: 'Size and slide-in reach of the brass wing-bow winding key.',
    },
    coilTurns: {
      default: 3.2, min: 2, max: 5,
      about: 'Number of flat-wire coils visible inside the mainspring drum.',
    },
    sparks: {
      default: 14, min: 0, max: 36,
      about: 'Tiny brass ratchet filings and click sparks kicked off the pawl tooth under gravity; 0 for none.',
    },
    pawlSnap: {
      default: 1, min: 0.25, max: 1.8,
      about: 'Amplitude of the click pawl lift and tooth-catch gleam on each ratchet click.',
    },
  },
  variants: {
    vintageBrass: {
      about: 'Warm antique brass key and glowing honey mainspring inside a deep bronze tinplate shell.',
      colors: ['#f5b83b', '#7a3e14', '#ffe88a'],
      params: { clickCount: 5, springTension: 1.55, keySize: 1.15 },
    },
    overwound: {
      about: 'High-tension crimson clockwork wound rapidly through seven tight clicks with a shower of brass sparks.',
      colors: ['#ff4b3e', '#7d1522', '#ffd24c'],
      params: { clickCount: 7, turnSpeed: 1.55, springTension: 1.9, coilTurns: 4.8, sparks: 32 },
    },
    musicBox: {
      about: 'Delicate sapphire-and-silver nursery music-box key turning slowly with gleaming coils and no sparks.',
      colors: ['#66c7ff', '#27467a', '#d4f4ff'],
      speed: 0.82,
      params: { clickCount: 3, turnSpeed: 0.7, springTension: 1.35, sparks: 0 },
      parts: { sparks: { off: true } },
    },
    exposedGear: {
      about: 'Bare emerald-teal ratchet wheel, pawl and tension spring winding freely with the tin housing hidden.',
      colors: ['#34e0a1', '#144d47', '#c2ff6b'],
      params: { clickCount: 6, pawlSnap: 1.6, keySize: 1.22 },
      parts: { body: { off: true } },
    },
    pocketToy: {
      about: 'Compact miniature tinplate toy: small body, quick three-click wind and tiny wing key.',
      scale: 0.65,
      speed: 1.3,
      params: { bodySize: 0.9, keySize: 0.8, clickCount: 3, sparks: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
