import { defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { iceRinkReflection, skaterSpiralPose } from '../../shapes/ice-skater-spiral-glide-arcs.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'pushStrength'
  | 'leanAngle'
  | 'glideLength'
  | 'skaterSize'
  | 'arcCurve'
  | 'ribbonWidth'
  | 'iceSpray'
  | 'frostWake';

const DURATION = 1.45;

/** Shared builder for full and reduced-motion versions (`calm` softens flashes, wobble and camera feel). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { pushStrength, leanAngle, glideLength, skaterSize, arcCurve, ribbonWidth, iceSpray, frostWake } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const halfSpan = glideLength * 0.5;
  const liftY = -0.32;
  const bendH = arcCurve * (0.62 + 0.55 * (leanAngle / 0.28) * 0.45);
  const sSize = skaterSize * (0.94 + 0.06 * Math.min(k, 1.25));

  // Parametric blade contact curve sweeping across the rink from left push-off to far right glide exit.
  const glidePos = (s: number): Vec2 => {
    const x = lerp(-halfSpan, halfSpan, s);
    // Sweeping convex figure-skating spiral arc dipping at entry, rising smoothly through the mid-rink edge.
    const y = liftY + bendH * (Math.sin(s * Math.PI) * 0.85 - 0.18 * (1 - s));
    return [x, y];
  };

  // Push-driven glide progression: strong push accelerates briskly off the stroke then settles into an effortless glide.
  const pushEase = (u: number): number => {
    const p = 1.35 + 0.45 * Math.min(1.8, pushStrength);
    return 1 - Math.pow(1 - Math.min(1, Math.max(0, u)), p);
  };

  const pushPt = glidePos(0.03);
  const glideDur = DURATION - 0.06;

  // ---- 1. Gleaming perspective rink-ice reflection sheet beneath the carved spiral path.
  const sheenW = (halfSpan * 1.14 + 0.36 * sSize) * 1.24;
  const sheenH = (0.42 + 0.96 * bendH) * (0.90 + 0.10 * sSize);
  fx.shape(iceRinkReflection, {
    name: 'rinkSheen', dur: glideDur, pos: [0, liftY + 0.30 * bendH],
    size: [sheenW, sheenH],
    color: 'primary', color2: 'secondary', color3: own('rinkSheen') ? 'primary' : 'accent',
    alpha: flat ? 1 : (calm ? 0.68 : 0.88),
    glow: soft ? 0.42 : 0,
    p: {
      sweep: (u: number) => pushEase(u),
      curve: Math.min(1.0, arcCurve * 0.85),
      bloom: soft ? 0.52 : 0,
      flatMode: flat ? 1 : 0,
    },
  });

  // ---- 2. First-push blade bite ring & sharp frost glint at the stroke origin.
  const pushDur = 0.42;
  const pushRad = (0.46 + 0.28 * pushStrength) * (0.85 + 0.15 * sSize) * (flat ? 1 : 1.28);
  fx.shape(flat ? solidRing : ring, {
    name: 'pushBurst', at: 0.02, dur: pushDur, pos: pushPt,
    size: [(u) => pushRad * (0.22 + 0.82 * ease.outCubic(u)), (u) => pushRad * 0.48 * (0.22 + 0.82 * ease.outCubic(u))],
    color: own('pushBurst') ? 'primary' : 'accent', color2: hot('pushBurst'),
    alpha: flat ? (u) => (u > 0.78 ? 0 : 1) : (u) => (calm ? 0.6 : 0.92) * fade(0.06, 0.55)(u),
    glow: soft ? 0.88 : 0.15,
    p: flat
      ? { width: (u: number) => (u > 0.76 ? 0 : lerp(0.18, 0.03, ease.out(u))) }
      : { radius: 0.6, width: (u: number) => lerp(0.125, 0.024, ease.out(u)) },
  });
  fx.shape(burst, {
    name: 'pushBurst', at: 0.02, dur: 0.28, pos: pushPt,
    size: (u) => {
      const s = (0.26 + 0.16 * pushStrength) * Math.sin(Math.min(1, u) * Math.PI);
      return flat && s < 0.06 ? 0 : s;
    },
    rot: (u) => (calm ? 0.25 : 0.25 + u * 0.6),
    color: hot('pushBurst'), color2: 'primary',
    alpha: flat ? (u) => (u > 0.80 ? 0 : 1) : (u) => (calm ? 0.65 : 0.95) * fade(0.06, 0.52)(u),
    glow: soft ? 1 : 0.15,
    p: { spikes: 4, sharp: 2.7, inner: 0.15, jitter: 0.1 },
  });

  // ---- 3. Twin carved spiral glide ribbons: luminous ice blade groove + upper outstretched air-stream arc.
  const bladeW = (0.095 + 0.048 * ribbonWidth) * (0.85 + 0.15 * sSize);
  const airW = bladeW * 0.72;
  const bladeCol: readonly Role[] = own('bladeArc')
    ? ['primary', 'secondary']
    : onDark ? ['secondary', 'primary', hot('bladeArc')] : ['secondary', 'primary'];
  const airCol: readonly Role[] = own('bladeArc')
    ? ['primary', 'secondary']
    : onDark ? ['accent', hot('bladeArc'), 'accent'] : ['accent', 'primary'];

  fx.ribbon({
    name: 'bladeArc', dur: glideDur,
    path: (s) => glidePos(s),
    head: (u) => pushEase(Math.min(1, u / 0.80)),
    tail: (u) => ease.in(Math.max(0, (u - 0.30) / 0.56)),
    width: (u) => {
      if (flat && u > 0.82) return 0;
      return bladeW * (1 - 0.34 * ease.in(u));
    },
    taper: (s) => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.65,
    color: bladeCol,
    alpha: flat ? (u) => (u > 0.82 ? 0 : 1) : (u) => (calm ? 0.72 : 0.96) * fade(0.05, 0.24)(u),
    glow: soft ? 0.88 : 0.1,
    segments: 28,
  });

  fx.ribbon({
    name: 'bladeArc', at: 0.06, dur: glideDur - 0.06,
    path: (s) => {
      const [bx, by] = glidePos(s);
      // Traces the sweeping spiral height of the lifted free leg & outstretched arms right behind the skater.
      const heightOff = sSize * (0.34 + 0.15 * Math.sin(s * Math.PI));
      const tiltShift = -Math.sin(leanAngle) * 0.14 * sSize;
      return [bx + tiltShift, by + heightOff];
    },
    head: (u) => pushEase(Math.min(1, u / 0.78)),
    tail: (u) => ease.in(Math.max(0, (u - 0.24) / 0.58)),
    width: (u) => {
      if (flat && u > 0.80) return 0;
      return airW * (1 - 0.40 * ease.in(u));
    },
    taper: (s) => Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) ** 0.75,
    color: airCol,
    alpha: flat ? (u) => (u > 0.80 ? 0 : 0.96) : (u) => (calm ? 0.58 : 0.86) * fade(0.08, 0.28)(u),
    glow: soft ? 0.92 : 0.1,
    segments: 26,
  });

  // ---- 4. Figure skater silhouette pushing off and lifting the free leg straight back into a low tilted spiral.
  const skaterScale = (u: number): number => {
    if (u < 0.09) return sSize * (0.45 + 0.55 * ease.outBack(u / 0.09));
    if (u <= 0.70) return sSize;
    const e = Math.min(1, (u - 0.70) / 0.16);
    const v = 1 - ease.inCubic(e);
    return flat && (v < 0.30 || u > 0.83) ? 0 : sSize * v;
  };
  const skaterAlpha = (u: number): number => {
    if (flat) return skaterScale(u) <= 0 ? 0 : 1;
    if (u < 0.06) return u / 0.06;
    if (u <= 0.68) return 1;
    return Math.max(0, 1 - (u - 0.68) / 0.18);
  };
  const skaterCenter = (u: number): Vec2 => {
    const [bx, by] = glidePos(pushEase(Math.min(1, u / 0.88)));
    // Standing blade sits at local y = -0.58 inside the shape, so offset center upward by 0.58 * sSize.
    return [bx, by + 0.58 * sSize];
  };

  if (soft) {
    fx.shape(glow, {
      name: 'skater', dur: glideDur, pos: skaterCenter,
      size: [sSize * 1.15, sSize * 0.95],
      color: 'primary', color2: hot('skater'), glow: 1,
      alpha: (u) => 0.26 * skaterAlpha(u) * (calm ? 0.7 : 1),
      p: { power: 1.9 },
    });
  }

  fx.shape(skaterSpiralPose, {
    name: 'skater', dur: glideDur, pos: skaterCenter,
    size: (u) => skaterScale(u),
    color: 'primary', color2: 'secondary', color3: own('skater') ? 'primary' : 'accent',
    alpha: skaterAlpha,
    glow: soft ? 0.36 : 0,
    p: {
      // Lifts free leg smoothly from first push (0) straight back into the low spiral glide line (1).
      lift: (u: number) => ease.outCubic(Math.min(1, u / 0.26)),
      lean: leanAngle * (calm ? 0.75 : 1),
      bloom: soft ? 0.54 : 0,
    },
  });

  // ---- 5. Shaved ice crystals kicked backward off the blade on the first push stroke (real gravity & wind).
  if (iceSpray > 0) {
    const sprayCount = Math.max(4, Math.round(iceSpray * fx.intensity));
    const sprayCol: readonly Role[] = own('iceSpray')
      ? ['primary', 'secondary']
      : onDark ? ['core', 'primary', 'accent'] : ['accent', 'secondary'];
    fx.sprites({
      name: 'iceSpray', sprite: 'shard', at: 0.03, count: sprayCount,
      life: [0.28, 0.62],
      from: { shape: 'disc', r: 0.14 * sSize, at: pushPt },
      dir: Math.PI * 0.78, spread: 0.95,
      speed: [0.85 * pushStrength * (calm ? 0.5 : 1), 2.35 * pushStrength * (calm ? 0.5 : 1)],
      gravity: 2.8, drag: 1.6,
      size: pix ? [0.062, 0.098] : flat ? [0.052, 0.084] : [0.056, 0.096],
      sizeOver: keys([0, 0.35], [0.15, 1], [0.72, 0.75], [1, 0]),
      rot: [-0.8, 0.8], spin: calm ? 0 : [-4, 4],
      alphaOver: pix ? undefined : fade(0.08, 0.42),
      color: sprayCol, glow: soft ? 0.85 : 0.15,
    });
  }

  // ---- 6. Glittering frost dust glints lifted along the gliding blade arc and settling back down (real gravity).
  if (frostWake > 0) {
    const wakeRate = (frostWake * fx.intensity) / 0.64;
    const wakeCol: readonly Role[] = own('frostWake')
      ? ['primary', 'secondary']
      : onDark ? ['core', 'accent', 'primary'] : ['accent', 'primary'];
    const gs = soft ? 1.25 : 0.92;
    fx.sprites({
      name: 'frostWake', sprite: 'flare', at: 0.08, dur: 0.64, rate: wakeRate,
      life: [0.22, 0.44],
      from: { shape: 'box', w: glideLength * 0.78, h: Math.max(0.24, bendH * 0.75), at: [0, liftY + 0.32 * bendH] },
      dir: Math.PI * 0.62, spread: 1.6,
      speed: [0.22 * (calm ? 0.45 : 1), 0.78 * (calm ? 0.45 : 1)],
      gravity: 1.1, drag: 1.9,
      size: pix ? [0.052 * gs, 0.082 * gs] : [0.054 * gs, 0.092 * gs],
      sizeOver: keys([0, 0.2], [0.22, 1], [0.72, 0.8], [1, 0]),
      rot: [-0.3, 0.3], spin: calm ? 0 : [-2.2, 2.2],
      alphaOver: pix ? undefined : fade(0.10, 0.38),
      color: wakeCol, glow: 1,
    });
  }

  // ---- 7. Soft rink spotlight over the spiral arc + crisp blade scrape, glide hum and ice sparkle sounds.
  fx.light({
    name: 'light', dur: glideDur, pos: [0, liftY + 0.35 * bendH],
    color: 'primary',
    intensity: (u) => (0.75 + 0.25 * Math.sin(u * Math.PI)) * skaterAlpha(u),
    radius: (1.8 + 0.6 * glideLength) * (0.85 + 0.15 * sSize),
  });
  fx.sound('slash', { at: 0.02, volume: 0.55 * Math.min(1.4, pushStrength), pitch: 1.15 });
  fx.sound('sweep', { at: 0.12, volume: 0.48, pitch: 0.96 + 0.22 * leanAngle });
  fx.sound('sparkle', { at: 0.42, volume: 0.36, pitch: 1.28 });
  if (!calm) {
    fx.feel({ at: 0.03, shake: 0.14 * Math.min(1.4, pushStrength), zoom: 0.025 });
  }
}

export default defineEffect({
  id: 'ice.skater-spiral-glide-arcs',
  title: 'Skater Spiral Glide Arcs',
  category: 'ice',
  kind: 'trail',
  objects: ['rinkSheen', 'skater'],
  use: 'A figure skater pushes off the ice with one stroke, lifting the free leg straight back into a low tilted spiral line that carves a gleaming arc across the rink.',
  find: {
    en: ['figure skater', 'spiral glide', 'ice skating', 'blade arc', 'arabesque', 'ice trail', 'rink glide', 'skate push'],
    zh: ['花样滑冰', '燕式步滑行', '冰刀弧线', '滑冰拖尾', '冰面反光', '冰场滑行'],
  },
  events: ['dash', 'footstep'],
  timing: 'once',
  duration: DURATION,
  attack: 0.05,
  extent: 2.35,
  // At max glideLength (3.3), skaterSize (1.45), arcCurve (1.25), pushStrength (1.8), stays within 4.1 units.
  extentMax: 4.1,
  elemental: true,
  params: {
    pushStrength: { default: 1, min: 0.4, max: 1.8, about: 'Power of the initial blade push-off, scaling the push burst, spray speed and entry snap.' },
    leanAngle: { default: 0.28, min: 0.08, max: 0.52, about: 'Tilt angle of the skater spiral body line and edge lean in radians: 0.08 upright, 0.52 deep edge.' },
    glideLength: { default: 2.4, min: 1.4, max: 3.3, about: 'Horizontal sweep distance of the spiral glide arc across the rink in units.' },
    skaterSize: { default: 1.05, min: 0.65, max: 1.45, about: 'Scale of the figure skater silhouette and rink reflection.' },
    arcCurve: { default: 0.68, min: 0.2, max: 1.25, about: 'Vertical sweep depth of the curved spiral arc carved into the ice.' },
    ribbonWidth: { default: 1, min: 0.35, max: 1.8, about: 'Boldness of the carved ice blade trail and outstretched air-stream ribbon.' },
    iceSpray: { default: 16, min: 0, max: 36, about: 'Shaved ice crystals kicked back off the blade during the first push stroke; 0 for none.' },
    frostWake: { default: 14, min: 0, max: 32, about: 'Glittering frost dust glints lifted along the gliding blade arc; 0 for none.' },
  },
  variants: {
    spotlightGala: {
      about: 'Evening exhibition gala: ice-blue carved arc, midnight-indigo rink sheen, golden sash and lively frost sparkles.',
      colors: ['#74c0fc', '#364fc7', '#ffd43b', '#f8f9fa'],
      glow: 1.25,
      params: { glideLength: 2.8, leanAngle: 0.36, ribbonWidth: 1.25, frostWake: 22 },
    },
    crimsonSolo: {
      about: 'Dramatic championship solo: scarlet costume and spiral trail, cool slate ice mirror, cyan blade gleam and heavy push spray.',
      colors: ['#e03131', '#495057', '#66d9e8', '#fff5f5'],
      params: { pushStrength: 1.6, leanAngle: 0.44, arcCurve: 1.0, iceSpray: 30 },
    },
    dawnPractice: {
      about: 'Calm early-morning practice glide: soft lilac and teal spiral at unhurried pace with gentle arc and no push spray.',
      colors: ['#9775fa', '#3bc9db', '#96f2d7', '#f3f0ff'],
      speed: 0.82,
      params: { pushStrength: 0.6, arcCurve: 0.38, iceSpray: 0, frostWake: 18 },
    },
    compactEdge: {
      about: 'Tight short-rink technical spiral: crisp emerald and blue edge carve, tall silhouette, no push ring and no frost wake.',
      colors: ['#20c997', '#1971c2', '#ffe066', '#e6fcf5'],
      params: { glideLength: 1.6, skaterSize: 1.25, frostWake: 0 },
      parts: { pushBurst: { off: true } },
    },
    deckWash: {
      about: 'Twin arcs of turquoise and coral wash across a wet deck and trail off its edge.',
      colors: ['#10dfcd', '#2466ed', '#ff4878', '#ffca60'],
      glow: 0.78,
      params: { glideLength: 3.25, skaterSize: 0.72, arcCurve: 0.66, ribbonWidth: 1.75, iceSpray: 0, frostWake: 15 },
      parts: {
        skater: { off: true }, pushBurst: { off: true }, bladeArc: { size: 1.6 },
        frostWake: { colors: ['#17cbc5', '#3287de'], size: 1.35 },
        rinkSheen: { colors: ['#ca8955', '#714554'], size: 0.89 },
      },
    },
  },
  source: 'skater-spiral-glide-arcs/spiral-glide-first-push',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
