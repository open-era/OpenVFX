import { clamp01, defineEffect, ease, fade, keys, lerp, pulse, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { gasworksLattice, ivySpiralCanopy } from '../../shapes/nature-overgrown-city-vine-reclaim.ts';

type Params =
  | 'spiralTurns'
  | 'growthRate'
  | 'rustTint'
  | 'towerHeight'
  | 'towerWidth'
  | 'vineWidth'
  | 'leaves'
  | 'rustFlakes';

// Two seconds: an exact whole number of frames at both 15 fps (toon) and 12 fps (pixel) so the loop never stutters.
const PERIOD = 2;
// Opening climb duration before the standing growth loop takes over.
const GROW = 0.35;
// Release duration after stop(): the tower vines retract cleanly and release a final scatter of leaves and spores.
const RELEASE = 0.65;
const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;

/** Closing climb curve over the release: retracts cleanly from crown to base by 0.72 with zero base sliver. */
function retractClimb(e: number): number {
  const v = 1 - ease.inOut(clamp01(e / 0.72));
  return v < 0.06 ? 0 : v;
}

/** Shared builder for normal and reduced-motion versions so both stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const H = fx.p.towerHeight;
  const W = fx.p.towerWidth;
  const turns = fx.p.spiralTurns;
  const rate = fx.p.growthRate;
  const rust = fx.p.rustTint;
  const vineW = fx.p.vineWidth;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const lightBg = fx.look.backdrop === 'light';

  const phase = fx.rand.next();
  // Whole pulse waves per 2 s period keep the standing shader loop 100% seamless while scaling smoothly with growthRate.
  const pulseWaves = calm ? 1 : Math.max(1, Math.min(3, Math.round(rate)));
  const rungs = Math.max(4, Math.min(8, Math.round(2.4 * H)));
  const quadH = H * 0.56;
  const quadW = W * 1.38;
  const towerCenterY = H * 0.52;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const closeRetract = { p: { climb: retractClimb }, size: keys([0, 1], [0.70, 1], [0.73, 0]) };
  const closeRibbon = { size: keys([0, 1], [0.32, 0]), alpha: keys([0, 1], [0.28, 1], [0.34, 0]) };
  const shrinkOut = { size: keys([0, 1], [0.32, 0]) };
  const barW = (flat ? 0.056 * Math.sqrt(chunk) : 0.05) * Math.sqrt(0.85 / W);
  const stemW = (flat ? 0.072 * Math.sqrt(chunk) : 0.064) * vineW;
  const quadAspect = quadW / Math.max(0.2, quadH);

  // ---- 1. Dead gasworks iron framework: rises cleanly during GROW, then holds with rust patina deepening under each ivy wave.
  fx.shape(gasworksLattice, {
    name: 'towerFrame',
    loop: false,
    dur: GROW,
    pos: [0, towerCenterY],
    size: [quadW, quadH],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: soft && !lightBg ? 0.34 : 0,
    // Steps aside at u = 1 at the exact instant the standing copy takes over.
    alpha: (u) => (u < 1 ? 1 : 0),
    p: {
      rungs,
      rust,
      climb: (u) => 0.12 + 0.88 * ease.outCubic(u),
      barW,
      pulse: 1,
    },
  });
  fx.shape(gasworksLattice, {
    name: 'towerFrame',
    at: GROW,
    pos: [0, towerCenterY],
    size: [quadW, quadH],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: soft && !lightBg ? 0.34 : 0,
    p: {
      rungs,
      rust,
      climb: 1,
      barW,
      pulse: pulseWaves,
    },
    close: closeRetract,
  });

  // ---- 2. Climbing helical ivy spiral & unfurling leaves wrapping rung by rung around the tower.
  const flashBoost = clamp01(0.45 + 0.45 * rate) * (calm ? 0.55 : 1);
  fx.shape(ivySpiralCanopy, {
    name: 'ivyCanopy',
    loop: false,
    dur: GROW,
    pos: [0, towerCenterY],
    size: [quadW, quadH],
    color: 'primary',
    color2: 'accent',
    color3: hot('ivyCanopy'),
    glow: soft ? (lightBg ? 0.22 : 0.55) : 0.08,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: {
      turns,
      width: stemW,
      climb: (u) => 0.08 + 0.92 * ease.outCubic(u),
      pulseCount: 1,
      flashBoost,
      phase,
      aspect: quadAspect,
    },
  });
  fx.shape(ivySpiralCanopy, {
    name: 'ivyCanopy',
    at: GROW,
    pos: [0, towerCenterY],
    size: [quadW, quadH],
    color: 'primary',
    color2: 'accent',
    color3: hot('ivyCanopy'),
    glow: soft ? (lightBg ? 0.22 : 0.55) : 0.08,
    p: {
      turns,
      width: stemW,
      climb: 1,
      pulseCount: pulseWaves,
      flashBoost,
      phase,
      aspect: quadAspect,
    },
    close: closeRetract,
  });

  // ---- 3. Live climbing ivy runner ribbon snaking up the helical lattice path.
  const helixPath = (s: number, _u: number): [number, number] => {
    const y01 = clamp01(s);
    const y = lerp(0.06 * H, 0.96 * H, y01);
    const halfW = lerp(0.70, 0.46, y01) * quadW;
    const ang = y01 * turns * TAU + phase * TAU;
    return [halfW * Math.sin(ang), y];
  };
  const ribbonW = (0.075 + 0.045 * vineW) * Math.sqrt(W / 0.85) * (calm ? 0.65 : 1);
  // Opening runner zips up the base rungs.
  fx.ribbon({
    name: 'vineRunner',
    loop: false,
    dur: GROW,
    path: helixPath,
    head: (u) => ease.outCubic(u),
    tail: (u) => ease.in(u) * 0.45,
    width: keys([0, ribbonW * 0.65], [0.45, ribbonW], [0.95, 0]),
    taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.45,
    color: own('vineRunner') ? ['secondary', 'primary', 'primary'] : ['secondary', 'primary', hot('vineRunner')],
    alpha: flat ? 1 : keys([0, 0.3], [0.15, 0.92], [0.85, 0.8], [1, 0]),
    glow: soft ? (lightBg ? 0.28 : 0.82) : 0.15,
    segments: 34,
  });
  // Standing luminous growth runner surges up the spiral every period (0 width at u=0 and u=1 -> seamless loop).
  const runnerSpan = clamp01(0.32 + 0.14 * rate);
  fx.ribbon({
    name: 'vineRunner',
    at: GROW,
    path: helixPath,
    head: (u) => clamp01(u / (1 - runnerSpan * 0.25)),
    tail: (u) => clamp01((u - runnerSpan * 0.45) / (1 - runnerSpan * 0.45)),
    width: keys([0, 0], [0.14, ribbonW], [0.78, ribbonW * 0.9], [0.96, 0]),
    taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.5,
    color: own('vineRunner') ? ['secondary', 'primary', 'primary'] : ['secondary', 'primary', hot('vineRunner')],
    alpha: flat ? 1 : keys([0, 0], [0.14, calm ? 0.6 : 0.88], [0.82, calm ? 0.5 : 0.8], [1, 0]),
    glow: soft ? (lightBg ? 0.26 : 0.85) : 0.15,
    segments: 36,
    close: closeRibbon,
  });

  // ---- 4. Pale green unfurling leaf flashes popping off the rungs as new leaves open.
  const leafRate = fx.p.leaves * (0.65 + 0.35 * rate) * fx.intensity;
  const leafSize = pix ? keys([0, 0.4], [0.18, 1], [0.72, 0.85], [1, 0]) : keys([0, 0.3], [0.18, 1], [0.76, 0.75], [1, 0]);
  if (leafRate > 0) {
    fx.sprites({
      name: 'leafFlashes',
      sprite: 'petal',
      rate: leafRate,
      // Max life = 1 divides PERIOD (2) cleanly so the particle stream closes seamlessly.
      life: [0.5, 1],
      from: { shape: 'box', w: W * 1.45, h: H * 0.82, at: [0, H * 0.52] },
      dir: UP,
      spread: calm ? 0.4 : 1.15,
      speed: [0.25 * rate, 0.65 * rate],
      // Negative gravity: buoyant unfurling leaf drift steered by game gravity & wind.
      gravity: -0.75,
      drag: 1.5,
      size: [0.095 * Math.sqrt(vineW), 0.175 * Math.sqrt(vineW)],
      rot: [-0.8, 0.8],
      spin: calm ? 0 : [-1.8, 1.8],
      sizeOver: leafSize,
      alphaOver: pix ? undefined : fade(0.12, 0.38),
      wobble: calm ? undefined : { amp: 0.12, freq: 1.7 },
      color: own('leafFlashes') ? ['primary', 'secondary'] : [hot('leafFlashes'), 'primary', 'accent'],
      glow: soft ? (lightBg ? 0.25 : 0.85) : 0.18,
      close: shrinkOut,
    });
    // Ending flourish on stop(): a last flutter of unfurled leaves drifting clear of the tower.
    fx.sprites({
      name: 'leafFlashes',
      when: 'stop',
      sprite: 'petal',
      count: Math.max(3, Math.round(fx.p.leaves * 0.55 * k)),
      emit: 0.12,
      life: [0.22, 0.36],
      from: { shape: 'box', w: W * 1.4, h: H * 0.78, at: [0, H * 0.52] },
      dir: UP,
      spread: 1.3,
      speed: [0.55, 1.25],
      gravity: -0.9,
      drag: 1.4,
      size: [0.08 * Math.sqrt(vineW), 0.14 * Math.sqrt(vineW)],
      rot: [-0.9, 0.9],
      sizeOver: keys([0, 1], [0.7, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.06, 0.35),
      color: own('leafFlashes') ? ['primary', 'secondary'] : [hot('leafFlashes'), 'primary', 'accent'],
      glow: soft ? (lightBg ? 0.22 : 0.7) : 0.15,
    });
  }

  // ---- 5. Weathered rust flakes shedding downward from the iron rungs under real downward gravity.
  const flakeRate = fx.p.rustFlakes * (0.6 + 0.4 * rust) * fx.intensity;
  if (flakeRate > 0) {
    fx.sprites({
      name: 'rustFlakes',
      sprite: 'shard',
      rate: flakeRate,
      life: [0.45, 1],
      from: { shape: 'box', w: W * 1.25, h: H * 0.72, at: [0, H * 0.58] },
      dir: DOWN,
      spread: 0.55,
      speed: [0.15, 0.45],
      // Real positive downward gravity so gravity: 0 and floor options visibly govern the falling rust.
      gravity: 2.6,
      drag: 0.65,
      size: [0.055, 0.095],
      rot: [-0.6, 0.6],
      spin: calm ? 0 : [-2.4, 2.4],
      sizeOver: pix ? keys([0, 0.5], [0.15, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.4], [0.15, 1], [0.78, 0.75], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.35),
      color: own('rustFlakes') ? ['primary', 'secondary'] : ['secondary', 'accent'],
      glow: soft && !lightBg ? 0.25 : 0,
      close: shrinkOut,
    });
  }

  // ---- 6. Pale sunlit pollen spores rising gently through the overgrown iron lattice.
  const sporeRate = (7 + 6 * rate) * fx.intensity;
  fx.sprites({
    name: 'spores',
    sprite: 'mote',
    rate: sporeRate,
    life: [0.55, 1],
    from: { shape: 'box', w: W * 1.65, h: H * 0.85, at: [0, H * 0.5] },
    dir: UP,
    spread: calm ? 0.25 : 0.75,
    speed: [0.35, 0.85],
    gravity: -1.05,
    drag: 0.9,
    size: [0.055, 0.105],
    sizeOver: pix ? keys([0, 0.4], [0.18, 1], [0.72, 0.8], [1, 0]) : keys([0, 0.25], [0.18, 1], [0.76, 0.7], [1, 0]),
    alphaOver: pix ? undefined : fade(0.14, 0.4),
    wobble: calm ? undefined : { amp: 0.14, freq: 1.5 },
    color: own('spores') ? ['primary', 'secondary'] : [hot('spores'), 'primary'],
    glow: soft ? (lightBg ? 0.24 : 0.9) : 0.12,
    close: shrinkOut,
  });
  // Brief closing spore lift on stop() so the ending feels organic and airy.
  fx.sprites({
    name: 'spores',
    when: 'stop',
    sprite: 'mote',
    count: Math.round(9 * k),
    emit: 0.1,
    life: [0.22, 0.34],
    from: { shape: 'box', w: W * 1.35, h: H * 0.75, at: [0, H * 0.55] },
    dir: UP,
    spread: 0.7,
    speed: [0.65, 1.4],
    gravity: -1.2,
    drag: 1.1,
    size: [0.06, 0.105],
    sizeOver: keys([0, 1], [0.72, 0.82], [1, 0]),
    alphaOver: pix ? undefined : fade(0.05, 0.3),
    color: own('spores') ? ['primary', 'secondary'] : [hot('spores'), 'primary'],
    glow: soft ? (lightBg ? 0.22 : 0.75) : 0.1,
  });

  // ---- 7. Breathing verdant light climbing along the lattice.
  const breathe = pulse(pulseWaves);
  fx.light({
    name: 'light',
    at: GROW,
    pos: [0, towerCenterY],
    color: 'primary',
    intensity: (u) => 0.55 + 0.45 * breathe(u),
    radius: H * 1.35 + W,
    close: { alpha: keys([0, 1], [0.78, 0]) },
  });

  // ---- 8. Organic climbing rustle & soft release breeze.
  fx.sound('rise', { volume: 0.52, pitch: 0.85 + 0.15 * rate });
  fx.sound('rain', { loop: true, volume: 0.22, pitch: 1.35 });
  fx.sound('whoosh', { when: 'stop', volume: 0.45, pitch: 1.1 });
}

export default defineEffect({
  id: 'nature.overgrown-city-vine-reclaim',
  title: 'Overgrown City Vine Reclaim',
  category: 'nature',
  kind: 'growth',
  objects: ['towerFrame'],
  use: 'Ivy climbs a dead rusted gasworks iron tower in a slow spiral, flashing pale green as each leaf unfurls while rust flakes fall away. Place it at the base of a structure or bound target and stop it when the overgrowth recedes.',
  find: {
    en: ['overgrown vines', 'ivy spiral', 'gasworks tower', 'vine reclaim', 'climbing ivy', 'rusted lattice', 'nature overgrowth', 'entangle vines'],
    zh: ['藤蔓攀爬', '常春藤螺旋', '废城藤蔓', '铁塔绿植', '锈蚀蔓延', '自然复苏'],
  },
  events: ['buff.regen', 'debuff.slow', 'ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: GROW,
  extent: 2.35,
  center: [0, 1.35],
  // At towerHeight 3.8, towerWidth 1.45 and growthRate 2.2 together, buoyant leaves/spores climb to ~5.1 and rust falls to ~-1.4.
  extentMax: 4.3,
  elemental: true,
  params: {
    spiralTurns: { default: 3, min: 1.5, max: 5.5, about: 'Number of spiral turns the climbing ivy wraps around the iron tower.' },
    growthRate: { default: 1, min: 0.5, max: 2.2, about: 'How briskly new ivy shoots, leaf flashes and spores surge up the tower.' },
    rustTint: { default: 1, min: 0.2, max: 2, about: 'Strength of the oxidized rust patina along the iron girders and rungs.' },
    towerHeight: { default: 2.6, min: 1.4, max: 3.8, about: 'Height of the gasworks iron framework in units.' },
    towerWidth: { default: 0.85, min: 0.45, max: 1.45, about: 'Half-width of the iron tower base in units.' },
    vineWidth: { default: 1, min: 0.5, max: 2, about: 'Thickness of the climbing ivy vines and unfurling leaf clusters.' },
    leaves: { default: 14, min: 0, max: 36, about: 'Unfurling leaf flashes and drifting petals per second; 0 for none.' },
    rustFlakes: { default: 10, min: 0, max: 28, about: 'Loose rust flakes shedding downward from the iron rungs per second; 0 for none.' },
  },
  variants: {
    verdantSpire: {
      about: 'A lush emerald-gold reclamation: tall tower, dense five-turn ivy canopy and bright surging leaf flashes.',
      colors: ['#4ce870', '#5a4638', '#d4a238', '#e6ff9e'],
      params: { spiralTurns: 5, towerHeight: 3.1, vineWidth: 1.55, leaves: 28, growthRate: 1.6 },
    },
    rustedShell: {
      about: 'A heavily corroded industrial hulk: broad iron frame stained deep rust orange, shedding heavy flakes with sparse vines.',
      colors: ['#7aa852', '#7a3520', '#e86f2c', '#ffd38a'],
      params: { towerWidth: 1.25, rustTint: 1.9, rustFlakes: 26, vineWidth: 0.7, leaves: 6 },
    },
    moonlitIvy: {
      about: 'A quiet nocturnal climb: cool silver-teal ivy creeping slowly up a narrow iron spire with no falling rust.',
      colors: ['#5ee6c8', '#3c4a63', '#8fb8ff', '#e8fffb'],
      speed: 0.75,
      params: { towerWidth: 0.6, spiralTurns: 3.5, growthRate: 0.65, rustFlakes: 0 },
      parts: { rustFlakes: { off: true } },
    },
    autumnCrawl: {
      about: 'An amber-crimson autumn vine reclaim: thick climbing stems with bright copper leaves and warm drifting spores.',
      colors: ['#e85b35', '#523a30', '#ffb838', '#fff0b8'],
      params: { spiralTurns: 4, vineWidth: 1.45, rustTint: 1.4, leaves: 24 },
    },
  },
  source: 'overgrown-city-vine-reclaim/gasworks-tower-ivy-spiral',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
