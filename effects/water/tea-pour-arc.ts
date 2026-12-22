import { bump, defineEffect, ease, fade, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { brassTeaCup, tinTeapotSpout } from '../../shapes/water-tea-pour-arc.ts';

type Params =
  | 'arcHeight'
  | 'streamWidth'
  | 'amberTint'
  | 'pourSpan'
  | 'cupScale'
  | 'pourSpeed'
  | 'droplets'
  | 'steam';

const UP = Math.PI / 2;
const DURATION = 1.9;
const RING_ROOM = 1.2;

/** Shared builder for full and reduced-motion versions (`calm` steadies stream shimmer and removes camera tick). */
function make(fx: Fx<Params>, calm: boolean): void {
  const arcH = fx.p.arcHeight;
  const streamW = fx.p.streamWidth;
  const amber = fx.p.amberTint;
  const span = fx.p.pourSpan;
  const C = fx.p.cupScale;
  const speed = fx.p.pourSpeed;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Layout: hammered tin teapot spout on upper-left pouring across `pourSpan` into the small brass cup at lower-right.
  const spoutX = -span * 0.5;
  const spoutY = 0.40;
  const spoutHalfW = 0.78 * C;
  const spoutHalfH = 0.68 * C;
  // Exact nozzle exit point in world coordinates matching tinTeapotSpout's local tip (+0.58, +0.28).
  const nozzle: Vec2 = [spoutX + 0.58 * spoutHalfW, spoutY + 0.28 * spoutHalfH];

  const cupX = span * 0.5;
  const cupY = -0.74;
  const cupHalfW = 0.70 * C;
  const cupHalfH = 0.70 * C;
  // Exact brass cup mouth centre matching brassTeaCup's local mouth (0, +0.34).
  const cupMouth: Vec2 = [cupX, cupY + 0.34 * cupHalfH];

  // Parabolic quadratic Bezier control point so the stream climbs cleanly to `nozzle.y + arcH * 0.85` at the apex.
  const apexY = nozzle[1] + arcH * 0.85;
  const ctrl: Vec2 = [
    lerp(nozzle[0], cupMouth[0], 0.44),
    2 * apexY - 0.5 * (nozzle[1] + cupMouth[1]),
  ];

  // Pour timing scaled by pourSpeed: at every value in [0.65, 1.65], pour completes cleanly well before 1.9 s.
  const streamStart = 0.08;
  const flightDur = 0.36 / speed;
  const landAt = streamStart + flightDur;
  const holdDur = 0.52 / Math.sqrt(speed);
  const drainDur = 0.36 / speed;
  const streamDur = Math.min(1.48, flightDur + holdDur + drainDur);
  const streamEnd = streamStart + streamDur;

  const arcPoint = (s: number, u: number): Vec2 => {
    const inv = 1 - s;
    const bx = inv * inv * nozzle[0] + 2 * inv * s * ctrl[0] + s * s * cupMouth[0];
    const by = inv * inv * nozzle[1] + 2 * inv * s * ctrl[1] + s * s * cupMouth[1];
    // Subtle organic liquid breath near mid-arc (disabled in reduced motion).
    const sway = calm ? 0 : Math.sin(u * 12.566 + s * 6.283) * 0.025 * Math.sin(Math.PI * s);
    return [bx, by + sway];
  };

  // ---- 1. Hammered tin teapot spout (`spout`): opens cleanly, stays steady through the entire pour, then closes cleanly.
  const spoutDur = Math.min(1.56, streamEnd + 0.16);
  const vesselScale = (dur: number, u: number): number => {
    const t = u * dur;
    if (t < 0.09) return 0.35 + 0.65 * ease.outBack(t / 0.09);
    if (t > dur - 0.22) {
      const e = Math.min(1, (t - (dur - 0.22)) / 0.22);
      const sc = 1 - ease.in(e);
      return flat && sc < 0.25 ? 0 : sc;
    }
    return 1;
  };
  const spoutFlow = (u: number): number => {
    const t = u * spoutDur;
    if (t < streamStart || t > streamStart + flightDur + holdDur) return 0;
    return 1;
  };
  fx.shape(tinTeapotSpout, {
    name: 'spout',
    at: 0,
    dur: spoutDur,
    pos: [spoutX, spoutY],
    size: [(u) => spoutHalfW * vesselScale(spoutDur, u), (u) => spoutHalfH * vesselScale(spoutDur, u)],
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.22 : 0.04,
    alpha: flat ? 1 : keys([0, 0], [0.05, 1], [0.85, 1], [1, 0]),
    p: {
      flow: spoutFlow,
      solid: flat ? 1 : 0,
      chunk,
    },
  });

  // ---- 2. Small brass cup (`cup`): stands below, fills visibly as the amber stream lands with a soft tick, closes cleanly.
  const cupDur = 1.66;
  const cupFill = (u: number): number => {
    const t = u * cupDur;
    if (t < landAt) return 0;
    const fillSpan = Math.max(0.28, streamEnd - landAt);
    return ease.out(Math.min(1, (t - landAt) / fillSpan));
  };
  const cupTick = (u: number): number => {
    const t = u * cupDur;
    const dt = t - landAt;
    if (dt < 0) return 0;
    return Math.exp(-dt * 7.5);
  };
  fx.shape(brassTeaCup, {
    name: 'cup',
    at: 0,
    dur: cupDur,
    pos: [cupX, cupY],
    size: [(u) => cupHalfW * vesselScale(cupDur, u), (u) => cupHalfH * vesselScale(cupDur, u)],
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: soft ? Math.min(0.45, 0.22 * amber) : 0.06,
    alpha: flat ? 1 : keys([0, 0], [0.05, 1], [0.86, 1], [1, 0]),
    p: {
      fill: cupFill,
      tick: cupTick,
      tint: amber,
      solid: flat ? 1 : 0,
      chunk,
    },
  });

  // ---- 3. High curving amber tea stream (`stream`): two layered ribbons locked tightly from spout tip to cup mouth.
  // At the apex of the high curve (s ≈ 0.46), `taper` pinches the stream into a luminous slender thread of light.
  const fFrac = flightDur / streamDur;
  const tailStart = (flightDur + holdDur) / streamDur;
  const headCurve = (u: number): number => ease.out(Math.min(1, u / Math.max(fFrac, 0.08)));
  const tailCurve = (u: number): number => {
    if (u <= tailStart) return 0;
    return ease.inOut(Math.min(1, (u - tailStart) / Math.max(1 - tailStart, 0.08)));
  };
  const bodyWidth = (u: number): number => {
    const open = ease.out(Math.min(1, u / 0.08));
    const close = u > 0.92 ? Math.max(0, 1 - (u - 0.92) / 0.08) : 1;
    const w = streamW * (0.85 + 0.15 * chunk) * open * close;
    return flat && w < 0.025 ? 0 : w;
  };
  // Pinches dramatically at the top of the arc (s = 0.46) into a delicate glowing thread, fuller at spout & drop.
  const arcTaper = (s: number): number => {
    const apexPinch = Math.exp(-(((s - 0.46) / 0.20) ** 2));
    const tipSmooth = Math.sin(Math.PI * Math.min(1, Math.max(0, s))) ** 0.28;
    return (1.0 - 0.62 * apexPinch) * (0.28 + 0.72 * tipSmooth);
  };
  fx.ribbon({
    name: 'stream',
    at: streamStart,
    dur: streamDur,
    path: arcPoint,
    head: headCurve,
    tail: tailCurve,
    width: bodyWidth,
    taper: arcTaper,
    segments: 28,
    color: ['primary', 'accent', 'primary'],
    alpha: flat ? 1 : fade(0.06, 0.08),
    glow: soft ? Math.min(0.9, 0.48 * amber) : 0.12,
  });

  // Inner bright thread of light riding the same arc, peaking cleanly along the pinched top of the curve.
  const threadWidth = (u: number): number => {
    const open = ease.out(Math.min(1, u / 0.10));
    const close = u > 0.90 ? Math.max(0, 1 - (u - 0.90) / 0.10) : 1;
    const w = streamW * (0.30 + 0.22 * amber) * open * close;
    return flat && w < 0.022 ? 0 : w;
  };
  const threadTaper = (s: number): number => {
    const apexGlow = 0.55 + 0.45 * Math.exp(-(((s - 0.46) / 0.26) ** 2));
    return apexGlow * Math.sin(Math.PI * Math.min(1, Math.max(0, s))) ** 0.35;
  };
  fx.ribbon({
    name: 'stream',
    at: streamStart,
    dur: streamDur,
    path: arcPoint,
    head: headCurve,
    tail: tailCurve,
    width: threadWidth,
    taper: threadTaper,
    segments: 28,
    color: ['core', 'accent', 'core'],
    alpha: flat ? 1 : keys([0, 0], [0.10, Math.min(1, 0.72 * amber)], [0.88, Math.min(1, 0.68 * amber)], [1, 0]),
    glow: soft ? 1 : 0.35,
  });

  // ---- 4. Soft landing tick ripple (`ripple`): elliptical liquid ripple ringing flush across the brass cup mouth on impact.
  const ripDur = 0.44;
  if (flat) {
    fx.shape(solidRing, {
      name: 'ripple',
      space: 'ground',
      at: landAt,
      dur: ripDur,
      pos: cupMouth,
      size: [0.84 * C, 0.44 * C],
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0,
      p: {
        radius: ramp(0.14, 0.92, ease.outCubic),
        width: ramp(0.16 * chunk * (0.7 + 0.3 * amber), 0, ease.out),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'ripple',
      space: 'ground',
      at: landAt,
      dur: ripDur,
      pos: cupMouth,
      size: [0.86 * C * RING_ROOM, 0.46 * C * RING_ROOM],
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.9,
      alpha: keys([0, 0], [0.12, Math.min(0.9, 0.68 * amber)], [0.55, 0.36], [1, 0]),
      p: {
        radius: ramp(0.14 / RING_ROOM, 0.92 / RING_ROOM, ease.outCubic),
        width: ramp(0.16 / RING_ROOM, 0.03 / RING_ROOM, ease.out),
        bloom: Math.min(1.4, 0.85 * amber),
      },
    });
  }

  // ---- 5. Tiny landing splash droplets (`droplets`): beads of amber tea hopping off the cup surface and falling
  // under real downward gravity so gravity, wind and floor options move and bounce them cleanly.
  fx.sprites({
    name: 'droplets',
    sprite: 'spark',
    at: landAt,
    count: fx.p.droplets * k,
    emit: Math.min(0.32, holdDur * 0.65),
    life: [0.28, 0.48],
    from: { shape: 'disc', r: 0.14 * C, at: cupMouth },
    dir: UP,
    spread: calm ? 0.65 : 1.35,
    speed: calm ? [0.85, 1.55] : [1.45, 2.75],
    gravity: 6.2,
    drag: 1.4,
    size: [0.055, 0.095],
    aspect: pix ? [1.1, 1.6] : [1.4, 2.3],
    rot: 'velocity',
    sizeOver: pix ? keys([0, 0.5], [0.18, 1], [0.75, 0.65], [1, 0]) : fall(0.32),
    alphaOver: pix ? undefined : fade(0.05, 0.38),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.95 : 0.35,
  });

  // ---- 6. Rising caravan tea steam (`steam`): delicate warm wisps lifting gently out of the filling brass cup
  // on real buoyant negative gravity.
  fx.sprites({
    name: 'steam',
    sprite: 'puff',
    at: landAt + 0.06,
    count: fx.p.steam * k,
    emit: Math.min(0.45, Math.max(0.22, streamEnd - landAt)),
    life: [0.46, 0.72],
    from: { shape: 'box', w: 0.42 * C, h: 0.12 * C, at: [cupMouth[0], cupMouth[1] + 0.16 * C] },
    dir: UP,
    spread: calm ? 0.18 : 0.42,
    speed: calm ? [0.38, 0.72] : [0.62, 1.25],
    gravity: -1.35,
    drag: 0.85,
    size: pix ? [0.065, 0.105] : [0.095, 0.165],
    sizeOver: pix ? keys([0, 0.35], [0.22, 1], [0.72, 0.65], [1, 0]) : keys([0, 0.35], [0.25, 1], [1, 1.25]),
    alphaOver: pix ? undefined : fade(0.14, 0.48),
    wobble: calm ? undefined : { amp: 0.10, freq: 1.5 },
    color: ['core', 'primary', 'secondary'],
    glow: soft ? 0.55 : 0.15,
  });

  // ---- 7. Dynamic warm camp lantern light tracking the arc and cup landing.
  fx.light({
    name: 'light',
    at: 0,
    dur: cupDur,
    pos: [lerp(nozzle[0], cupMouth[0], 0.55), lerp(nozzle[1], cupMouth[1], 0.45)],
    color: 'primary',
    intensity: keys(
      [0, 0],
      [0.10, 0.55 * amber],
      [Math.min(0.55, landAt / cupDur), 1.25 * amber],
      [0.78, 0.75 * amber],
      [1, 0],
    ),
    radius: span * 1.4 + 1.5,
  });

  // ---- Timed audio & subtle tactile tick on cup landing.
  fx.sound('whoosh', { at: streamStart, pitch: 1.22 * speed, volume: 0.32 });
  fx.sound('pop', { at: landAt, pitch: 1.35, volume: 0.78 });
  fx.sound('sparkle', { at: landAt + 0.04, pitch: 1.12, volume: Math.min(0.75, 0.42 * amber) });
  if (!calm) {
    fx.feel({ at: landAt, shake: 0.035 });
  }
}

export default defineEffect({
  id: 'water.tea-pour-arc',
  title: 'Caravan Stop Tea Pours',
  category: 'water',
  kind: 'liquid',
  objects: ['spout', 'cup'],
  source: 'tea-pour-arc/caravan-spout-amber-arc',
  use: 'A slim amber tea stream leaves a hammered tin spout, climbs in a high curving arc thinning to a thread of light at its apex, and drops into a small brass cup with a soft tick.',
  find: {
    en: [
      'tea pour',
      'caravan tea',
      'amber arc',
      'pour stream',
      'teapot spout',
      'brass cup',
      'liquid arc',
      'caravan stop tea pours',
    ],
    zh: ['倒茶弧线', '琥珀茶流', '高冲泡茶', '铜杯茶壶', '茶水抛物线'],
  },
  events: ['water.splash', 'pickup.health', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.25,
  center: [0, 0.2],
  // At max pourSpan 2.65, arcHeight 1.85 and cupScale 1.5, vessels reach ~2.5 horizontally and apex ~2.3 above center.
  extentMax: 3.15,
  elemental: true,
  params: {
    arcHeight: {
      default: 1.05,
      min: 0.45,
      max: 1.85,
      about: 'How high the pouring tea arc climbs above the tin spout before dropping into the brass cup, in units.',
    },
    streamWidth: {
      default: 0.155,
      min: 0.07,
      max: 0.26,
      about: 'Base thickness of the pouring amber tea stream leaving the spout, in units.',
    },
    amberTint: {
      default: 1.0,
      min: 0.35,
      max: 1.9,
      about: 'Luminous warmth and glow of the amber stream, inner light thread and filling cup liquid.',
    },
    pourSpan: {
      default: 1.8,
      min: 1.15,
      max: 2.65,
      about: 'Horizontal distance between the tin teapot spout and the small brass cup, in units.',
    },
    cupScale: {
      default: 1.0,
      min: 0.65,
      max: 1.5,
      about: 'Size multiplier for both the hammered tin spout and small brass tea cup.',
    },
    pourSpeed: {
      default: 1.0,
      min: 0.65,
      max: 1.65,
      about: 'How briskly the tea stream leaps from the spout, fills the cup and finishes the pour.',
    },
    droplets: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Tiny splash droplets hopping up from the brass cup mouth as the stream lands; 0 for none.',
    },
    steam: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Warm curling steam wisps rising gently from the filling brass cup; 0 for none.',
    },
  },
  variants: {
    caravanAmber: {
      about: 'Classic roadside desert tea pour: warm honey-amber arc from weathered tin into a burnished brass cup.',
      colors: ['#f59d2a', '#7d5a3b', '#ffe078', '#fff8de'],
      params: { arcHeight: 1.25, amberTint: 1.4, steam: 14 },
      pitch: 1.0,
    },
    mintTea: {
      about: 'Ceremonial high mint tea pour: tall golden-jade stream climbing high with lively foam droplets and steam.',
      colors: ['#63e08a', '#3d695e', '#d6ff82', '#f7fff0'],
      params: { arcHeight: 1.65, pourSpan: 2.2, droplets: 22, steam: 18 },
      pitch: 1.15,
    },
    crimsonHibiscus: {
      about: 'Rich ruby hibiscus infusion poured thick and steady with deep rose steam wisps.',
      colors: ['#e82e59', '#5e233b', '#ff8aa5', '#ffe8ef'],
      params: { streamWidth: 0.22, amberTint: 1.5, pourSpeed: 0.82 },
      pitch: 0.88,
    },
    nightLantern: {
      about: 'Moonlit desert camp pour: slim electric-cyan thread of light arcing wide across the dark.',
      colors: ['#5ce6ff', '#28456e', '#b8f7ff', '#ffffff'],
      params: { streamWidth: 0.09, arcHeight: 1.45, pourSpan: 2.35, amberTint: 1.7 },
      pitch: 1.28,
    },
    shortServe: {
      about: 'Quick low tabletop refill from close range with no splash droplets or steam.',
      params: { arcHeight: 0.55, pourSpan: 1.3, pourSpeed: 1.45 },
      parts: { droplets: { off: true }, steam: { off: true } },
      volume: 0.65,
    },
    bucketSplash: {
      about: 'Tipping bucket throw: a broad bright-blue arc of water sails across and bursts into a wide ground splash with a dense spray of droplets.',
      colors: ['#3fb4ff', '#1a4d7a', '#9be8ff', '#f2fbff'],
      params: { streamWidth: 0.26, arcHeight: 1.6, pourSpan: 2.35, pourSpeed: 0.95, amberTint: 1.3, droplets: 28, steam: 0 },
      parts: {
        spout: { off: true },
        cup: { off: true },
        steam: { off: true },
        stream: { size: 1.45 },
        droplets: { size: 1.55 },
      },
      intensity: 1.2,
      pitch: 0.9,
      volume: 1.15,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
