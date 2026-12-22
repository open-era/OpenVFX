import { defineEffect, ease, fade, fall, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { accessCore, accessTierRings, tierGlyphNodes } from '../../shapes/tech-concentric-access-rings.ts';

type Params =
  | 'ringCount'
  | 'ringGap'
  | 'ringWidth'
  | 'breath'
  | 'spin'
  | 'coreSize'
  | 'gateGaps'
  | 'bitsRate';

// Two seconds: exact whole frame counts in stepped themes (30 at 15 fps toon, 24 at 12 fps pixel).
const PERIOD = 2;
const OPEN = 0.32;
const RELEASE = 0.55;
const UP = Math.PI / 2;

/** Both normal and reduced-motion versions share one builder; `calm` holds spin and sweep still while keeping all tiers clear. */
function make(fx: Fx<Params>, calm: boolean): void {
  const count = Math.round(fx.p.ringCount);
  const gap = fx.p.ringGap;
  const rWidth = fx.p.ringWidth;
  const breath = calm ? fx.p.breath * 0.25 : fx.p.breath;
  const spin = calm ? 0 : Math.round(fx.p.spin);
  const coreS = fx.p.coreSize;
  const gates = fx.p.gateGaps;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const phase = fx.rand.next();

  // Compute physical world radii of the innermost and outermost rings so quad margins never clip breathing or glow.
  const rInnerWorld = 0.34 * (0.85 + 0.15 * coreS);
  const rOuterWorld = rInnerWorld + (count - 1) * 0.28 * gap;
  const stackQuad = rOuterWorld / 0.80;
  const innerUV = rInnerWorld / stackQuad;
  const outerUV = 0.80;

  // Keep ring stroke readable in world units regardless of stackQuad scale, bumped slightly for hard-edged flat styles.
  const strokeUV = Math.min(0.095, ((0.068 * rWidth) / stackQuad) * (flat ? Math.min(1.55, 1.08 + 0.28 * chunk) : 1));
  const nodeUV = Math.min(0.095, ((0.10 * (0.8 + 0.2 * rWidth)) / stackQuad) * (flat ? 1.18 : 1));

  // Sequential outer-to-inner settle close: close.p multiplies standing settle (1) down to 0 over e = 0..0.68,
  // dimming/thinning the outermost tier FIRST and the innermost last, with core collapsing right behind by e = 0.72.
  const closeStack = {
    p: { settle: keys([0, 1], [0.68, 0]) },
    size: keys([0, 1], [0.68, 1], [0.76, 0]),
  };
  const closeCore = {
    p: { open: keys([0, 1], [0.36, 1], [0.70, 0]) },
    size: keys([0, 1], [0.70, 1], [0.78, 0]),
  };
  const shrinkOut = { size: keys([0, 1], [0.34, 0]) };

  const tierParams = {
    count,
    inner: innerUV,
    outer: outerUV,
    width: strokeUV,
    breath,
    spin,
    gates,
    phase,
    solid: flat ? 1 : 0,
  };
  const nodeParams = {
    count,
    inner: innerUV,
    outer: outerUV,
    nodeSize: nodeUV,
    breath,
    spin,
    phase,
    solid: flat ? 1 : 0,
  };
  const coreQuad = 0.56 * coreS;
  const coreParams = {
    radius: 0.44,
    breath,
    spin,
    phase,
    solid: flat ? 1 : 0,
  };

  // ---- Soft-theme luminous backing halo behind the central core and inner tiers.
  if (soft) {
    fx.shape(glow, {
      name: 'core',
      space: 'ground',
      pos: [0, 0, 0.02],
      at: OPEN * 0.3,
      size: rOuterWorld * 0.72,
      color: 'primary',
      color2: 'core',
      glow: 0.85,
      alpha: (u) => (0.28 + 0.12 * pulse(1)(u)) * (0.85 + 0.15 * Math.min(1, breath)),
      p: { power: 1.9 },
      close: { alpha: keys([0, 1], [0.65, 0]), size: keys([0, 1], [0.65, 0.7]) },
    });
  }

  // ---- Concentric access-tier rings: cascade open from core outward, breathe in loop, settle out from outermost inward.
  const openPhase = phase - spin * (OPEN / PERIOD);
  fx.shape(accessTierRings, {
    name: 'tiers',
    space: 'ground',
    pos: [0, 0, 0.04],
    loop: false,
    dur: OPEN,
    size: stackQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.8 : 0.12,
    p: {
      ...tierParams,
      spin: 0,
      phase: (u) => openPhase + spin * (OPEN / PERIOD) * u,
      open: ramp(0.22, 1, ease.outCubic),
      settle: 1,
    },
    close: closeStack,
  });
  fx.shape(accessTierRings, {
    name: 'tiers',
    space: 'ground',
    pos: [0, 0, 0.04],
    at: OPEN,
    size: stackQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.8 : 0.12,
    p: { ...tierParams, open: 1, settle: 1 },
    close: closeStack,
  });

  // ---- Orbiting diamond access-glyph nodes locked to the concentric ring tracks.
  fx.shape(tierGlyphNodes, {
    name: 'nodes',
    space: 'ground',
    pos: [0, 0, 0.12],
    loop: false,
    dur: OPEN,
    size: stackQuad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.9 : 0.15,
    p: {
      ...nodeParams,
      spin: 0,
      phase: (u) => openPhase + spin * (OPEN / PERIOD) * u,
      open: ramp(0.22, 1, ease.outCubic),
      settle: 1,
    },
    close: closeStack,
  });
  fx.shape(tierGlyphNodes, {
    name: 'nodes',
    space: 'ground',
    pos: [0, 0, 0.12],
    at: OPEN,
    size: stackQuad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.9 : 0.15,
    p: { ...nodeParams, open: 1, settle: 1 },
    close: closeStack,
  });

  // ---- Sweeping orbital clearance arcs gliding along mid and outer tier tracks.
  // Keep full/high alpha and close by width -> 0 so toon and pixel never show grey streaks.
  const arcDir = spin < 0 ? -1 : 1;
  const arcTurns = Math.max(1, Math.abs(spin));
  const arcSpan = 0.24 + 0.04 * Math.abs(spin);
  const arcConfigs = [
    { frac: 0.5, dir: arcDir, off: 0.12, wMul: 1.0, closeAt: 0.30, colors: ['accent', 'core', 'primary'] as const },
    { frac: 1.0, dir: -arcDir, off: 0.62, wMul: 0.85, closeAt: 0.16, colors: ['secondary', 'accent', 'core'] as const },
  ];
  for (const ac of arcConfigs) {
    const rTrack = rInnerWorld + (rOuterWorld - rInnerWorld) * ac.frac;
    const bandW = 0.068 * rWidth * ac.wMul * (flat ? Math.max(1.15, chunk * 0.9) : 1);
    fx.ribbon({
      name: 'arcs',
      space: 'ground',
      at: OPEN * 0.7,
      path: (s, u) => {
        const bWave = 0.5 - 0.5 * Math.cos(u * TAU);
        const rNow = rTrack + (0.045 * breath * stackQuad) * (0.35 + 0.65 * ac.frac) * (bWave - 0.5);
        const turnNow = calm ? 0 : u * arcTurns * ac.dir;
        const a = (turnNow + phase + ac.off + (s - 0.5) * arcSpan) * TAU;
        return [Math.cos(a) * rNow, Math.sin(a) * rNow, 0.08 + 0.08 * ac.frac];
      },
      width: (u) => bandW * (0.82 + 0.18 * Math.sin((u + ac.off) * TAU)),
      taper: (s) => Math.sin(s * Math.PI) ** 0.55,
      color: ac.colors,
      alpha: flat ? 1 : 0.92,
      glow: soft ? 0.92 : 0.12,
      segments: 20,
      close: { size: keys([0, 1], [ac.closeAt, 0]), alpha: keys([0, 1], [ac.closeAt, 1], [ac.closeAt + 0.06, 0]) },
    });
  }

  // ---- Bright central octagonal access hub core: pops open first, settles shut last.
  fx.shape(accessCore, {
    name: 'core',
    space: 'ground',
    pos: [0, 0, 0.2],
    loop: false,
    dur: OPEN,
    size: coreQuad,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.95 : 0.18,
    p: {
      ...coreParams,
      spin: 0,
      phase: (u) => openPhase + spin * (OPEN / PERIOD) * u,
      open: ramp(0.36, 1, ease.outBack),
    },
    close: closeCore,
  });
  fx.shape(accessCore, {
    name: 'core',
    space: 'ground',
    pos: [0, 0, 0.2],
    at: OPEN,
    size: coreQuad,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.95 : 0.18,
    p: { ...coreParams, open: 1 },
    close: closeCore,
  });

  // ---- Floating data motes rising gently off the access tiers with real buoyant negative gravity.
  // Max life 1.0 s divides PERIOD (2 s) cleanly so the looping stream closes seamlessly.
  const moteSize: readonly [number, number] = pix ? [0.055, 0.085] : [0.055, 0.095];
  fx.sprites({
    name: 'bits',
    sprite: 'mote',
    rate: fx.p.bitsRate * fx.intensity,
    life: [0.55, 1.0],
    from: { shape: 'ring', r: rOuterWorld * 0.72 },
    dir: UP,
    spread: 1.4,
    speed: [0.18, 0.45],
    gravity: -1.35,
    drag: 1.6,
    size: moteSize,
    sizeOver: pix ? keys([0, 0.4], [0.16, 1], [0.78, 0.85], [1, 0]) : keys([0, 0.3], [0.16, 1], [0.78, 0.8], [1, 0.2]),
    alphaOver: pix ? undefined : fade(0.12, 0.32),
    wobble: calm ? undefined : { amp: 0.06, freq: 1.4 },
    color: ['core', 'accent', 'secondary'],
    glow: soft ? 0.92 : 0.2,
    depthOffset: (p) => (p.r[3] - 0.5) * rOuterWorld * 1.4,
    close: shrinkOut,
  });

  // Crisp settling glints as the outermost tiers begin to dim on stop().
  if (fx.p.bitsRate > 0) {
    fx.sprites({
      name: 'bits',
      when: 'stop',
      at: 0.02,
      sprite: 'spark',
      count: Math.max(4, fx.p.bitsRate * 0.55) * k,
      emit: 0.06,
      life: [0.14, 0.24],
      from: { shape: 'ring', r: rOuterWorld * 0.92 },
      speed: [0.4, 1.0],
      gravity: -1.2,
      drag: 2.2,
      size: [0.05, 0.08],
      aspect: pix ? [1, 1.4] : [1.8, 3.0],
      sizeOver: fall(0.3),
      ...(flat ? {} : { alphaOver: fall(0.45) }),
      color: ['core', 'accent'],
      glow: soft ? 0.9 : 0.15,
      depthOffset: (p) => (p.r[3] - 0.5) * rOuterWorld * 1.4,
    });
  }

  // ---- Central access hub point light.
  fx.light({
    name: 'light',
    space: 'ground',
    at: OPEN * 0.4,
    color: 'primary',
    intensity: (u) => 0.75 + 0.30 * pulse(1)(u),
    radius: rOuterWorld * 2.2,
    close: { alpha: keys([0, 1], [0.75, 0]) },
  });

  // ---- Calm cyberspace audio & subtle tactile feel.
  fx.sound('charge', { pitch: 1.05, volume: 0.4 });
  fx.sound('portal', { loop: true, pitch: 1.15, volume: 0.25 });
  fx.sound('sparkle', { when: 'stop', pitch: 0.92, volume: 0.45 });
  if (!calm) {
    fx.feel({ shake: 0.02, zoom: 0.01 });
  }
}

export default defineEffect({
  id: 'tech.concentric-access-rings',
  title: 'Concentric access rings',
  category: 'tech',
  source: 'concentric-access-rings/cobalt-tier-stack-halo',
  use: 'Nested concentric access-tier rings hang around a bright core with breathing gaps and sequential outer-to-inner settling; place on a terminal, lock node, clearance zone or cyberspace hub.',
  find: {
    en: [
      'concentric rings',
      'access rings',
      'tier stack',
      'cyber halo',
      'security rings',
      'lock rings',
      'clearance dial',
      'nested rings',
      'hologram rings',
    ],
    zh: ['同心环', '访问权限环', '层级光环', '赛博光环', '安全锁环', '嵌套圆环', '全息环'],
  },
  events: ['ui.target', 'objective', 'shield.on'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.0,
  extentMax: 4.1,
  elemental: true,
  params: {
    ringCount: {
      default: 5,
      min: 3,
      max: 7,
      about: 'Number of concentric access-tier rings stacked outward from the core; rounded to a whole number.',
    },
    ringGap: {
      default: 1.0,
      min: 0.55,
      max: 1.5,
      about: 'Radial spacing between adjacent concentric rings and overall span of the tier stack.',
    },
    ringWidth: {
      default: 1.0,
      min: 0.55,
      max: 1.8,
      about: 'Stroke thickness of the concentric access rings and orbital arcs.',
    },
    breath: {
      default: 1.0,
      min: 0.0,
      max: 2.0,
      about: 'How widely the ring gaps breathe open and closed each 2 s cycle; 0 holds the spacing steady.',
    },
    spin: {
      default: 1,
      min: -2,
      max: 2,
      about: 'Whole turns the ring gates and orbiting nodes sweep per 2 s cycle; negative reverses, 0 holds still. Rounded to a whole number.',
    },
    coreSize: {
      default: 1.0,
      min: 0.5,
      max: 1.7,
      about: 'Size of the bright octagonal access hub and its cardinal reticle pointers.',
    },
    gateGaps: {
      default: 1.0,
      min: 0.0,
      max: 2.0,
      about: 'Width of the segmented security-gate openings cut into each ring; 0 draws unbroken rings.',
    },
    bitsRate: {
      default: 12,
      min: 0,
      max: 30,
      about: 'Floating data motes drifting off the concentric tiers per second; 0 for none.',
    },
  },
  variants: {
    cobaltTier: {
      about: 'Five crisp cyberspace cobalt and cyan tiers breathing calmly around a bright central core.',
      colors: ['#2b7bff', '#14338a', '#6ef0ff'],
      params: { ringCount: 5, ringGap: 1.05, breath: 1.1, gateGaps: 1.1 },
    },
    lockdown: {
      about: 'Denied-access crimson alert stack: seven thick segmented rings spinning swiftly in reverse with brisk data sparks.',
      colors: ['#ff304f', '#6b122b', '#ffbe3d'],
      params: { ringCount: 7, ringGap: 0.72, ringWidth: 1.45, spin: -2, gateGaps: 1.6, bitsRate: 24 },
    },
    emeraldKey: {
      about: 'Granted-access emerald clearance: four wide-spaced unbroken luminous tiers around an enlarged glowing hub.',
      colors: ['#22e69c', '#0e6352', '#c8ff63'],
      params: { ringCount: 4, ringGap: 1.35, ringWidth: 1.3, coreSize: 1.45, gateGaps: 0, spin: 1 },
    },
    compact: {
      about: 'Small three-ring node lock with tight spacing and gentle motes, suited to a compact terminal or waypoint.',
      params: { ringCount: 3, ringGap: 0.65, coreSize: 0.75, bitsRate: 6 },
      volume: 0.65,
    },
    quiet: {
      about: 'Steady ambient standby halo: five thin unbroken rings with zero spin, no sweeping arcs and no drifting motes.',
      params: { ringCount: 5, ringGap: 1.1, ringWidth: 0.7, spin: 0, breath: 0.4, gateGaps: 0, bitsRate: 0 },
      parts: { arcs: { off: true } },
      speed: 0.7,
      volume: 0.45,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
