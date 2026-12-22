import { bump, clamp01, defineEffect, ease, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { blenderBlades, blenderJar } from '../../shapes/water-smoothie-blend-swirl.ts';

type Param = 'funnelDepth' | 'spinSpeed' | 'pulpCount' | 'jarSize' | 'swirlWidth' | 'froth' | 'splash';

// Two-second cycle: 30 drawings at 15 fps (toon), 24 at 12 fps (pixel), so the loop closes cleanly with no stutter.
const PERIOD = 2;
const OPEN = 0.24;
const RELEASE = 0.54;

/**
 * Shared builder for the smoothie blend swirl. `calm` is the reduced-motion version: the vortex and blades hold steady
 * without fast strobing or camera shake, while gentle mango flecks and froth drift upward inside the glass jar.
 */
function buildSmoothieSwirl(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const { funnelDepth, spinSpeed, pulpCount, jarSize, swirlWidth, froth, splash } = fx.p;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Whole turns per 2 s period so the standing loop wraps with zero seam.
  const spinTurns = calm ? 0 : Math.max(1, Math.round(spinSpeed));
  const phase = fx.rand.next();

  const S = jarSize * k;
  const jarW = 1.06 * S;
  const jarH = 1.25 * S;
  const depthUv = clamp01(0.18 + funnelDepth * 0.64);
  const twist = 0.72 + 0.16 * Math.max(1, Math.round(spinSpeed));

  // Clean close curves over the release (e = 0 at stop, 1 at end): everything settles and shrinks shut by e = 0.76.
  const closeOpen = keys([0, 1], [0.18, 1.04], [0.76, 0], [1, 0]);
  const closeDepth = keys([0, 1], [0.48, 0.18], [0.76, 0]);
  const closeParticles = { size: keys([0, 1], [0.32, 0]) };

  // 1. Glass blender jar with swirling smoothie liquid and deepening central vortex funnel.
  // Intro copy grows cleanly from the counter without alpha-fading in flat themes, handing off seamlessly at OPEN.
  const introPhase = (u: number): number => phase + spinTurns * (u - 1) * (OPEN / PERIOD);
  fx.shape(blenderJar, {
    name: 'jarBody',
    loop: false,
    dur: OPEN,
    size: [jarW, jarH],
    color: 'primary',
    color2: 'secondary',
    color3: own('jarBody') ? 'primary' : 'accent',
    alpha: 1,
    glow: soft ? 0.36 : 0,
    p: {
      depth: ramp(0.12, depthUv, ease.outCubic),
      spin: 0,
      phase: introPhase,
      twist,
      open: (u) => 0.32 + 0.68 * ease.outBack(u),
    },
    close: { size: closeOpen, p: { depth: closeDepth } },
  });

  fx.shape(blenderJar, {
    name: 'jarBody',
    at: OPEN,
    size: [jarW, jarH],
    color: 'primary',
    color2: 'secondary',
    color3: own('jarBody') ? 'primary' : 'accent',
    alpha: 1,
    glow: soft ? 0.36 : 0,
    p: {
      depth: depthUv,
      spin: spinTurns,
      phase,
      twist,
      open: 1,
    },
    close: {
      size: closeOpen,
      alpha: flat ? 1 : keys([0, 1], [0.48, 1], [0.78, 0], [1, 0]),
      p: { depth: closeDepth },
    },
  });

  // 2. Spinning stainless blender blades seated at the base of the vortex cone.
  // They retract cleanly ahead of the shrinking jar body on stop so they never peek below the base collar.
  const bladeY = -0.40 * jarH;
  const bladeW = 0.42 * S;
  const bladeH = 0.25 * S;
  const bladeSpin = calm ? 0 : spinTurns * 2;
  const closeBlades = { size: keys([0, 1], [0.28, 0]) };
  fx.shape(blenderBlades, {
    name: 'blades',
    loop: false,
    dur: OPEN,
    pos: [0, bladeY],
    size: [bladeW, bladeH],
    color: 'primary',
    color2: 'secondary',
    color3: hot('blades'),
    alpha: 1,
    glow: soft ? 0.55 : 0,
    p: { spin: 0, phase: (u) => phase + bladeSpin * (u - 1) * (OPEN / PERIOD), open: ramp(0.32, 1, ease.outCubic) },
    close: closeBlades,
  });

  fx.shape(blenderBlades, {
    name: 'blades',
    at: OPEN,
    pos: [0, bladeY],
    size: [bladeW, bladeH],
    color: 'primary',
    color2: 'secondary',
    color3: hot('blades'),
    alpha: 1,
    glow: soft ? 0.55 : 0,
    p: { spin: bladeSpin, phase, open: 1 },
    close: {
      size: keys([0, 1], [0.28, 0]),
      alpha: flat ? 1 : keys([0, 1], [0.24, 1], [0.3, 0], [1, 0]),
    },
  });

  // 3. Helical vortex swirl ribbons climbing up and around the inside wall of the funnel cone.
  const liqTopY = 0.45 * jarH;
  const funnelBotY = liqTopY - depthUv * 0.90 * jarH;
  const rBot = 0.09 * jarW;
  const rTop = 0.38 * jarW;
  const ribbonW = (0.055 + 0.045 * swirlWidth) * S;

  for (let i = 0; i < 2; i += 1) {
    const offsetTurns = i * 0.5 + phase;
    const swirlPath = (s: number, u: number): [number, number] => {
      const r = lerp(rBot, rTop, s ** 0.72);
      const ang = (s * (1.35 + 0.45 * funnelDepth) + offsetTurns - u * spinTurns) * TAU;
      const yBase = lerp(funnelBotY, liqTopY, s);
      return [Math.cos(ang) * r, yBase + Math.sin(ang) * r * 0.18];
    };
    fx.ribbon({
      name: 'vortexSwirl',
      at: OPEN,
      path: swirlPath,
      width: ribbonW,
      taper: (s) => Math.sin(s * Math.PI),
      color: own('vortexSwirl') ? ['secondary', 'primary', 'primary'] : ['secondary', 'primary', 'accent'],
      alpha: flat ? 1 : 0.88,
      glow: soft ? 0.72 : 0.25,
      segments: 22,
      // Drop alpha to 0 right after width reaches 0 at e = 0.44 so zero-width ribbon triangles stop emitting cleanly.
      close: { size: keys([0, 1], [0.44, 0]), alpha: keys([0, 1], [0.44, 1], [0.46, 0], [1, 0]) },
    });
  }

  fx.light({
    name: 'vortexSwirl',
    color: 'accent',
    intensity: (u) => 0.85 + 0.18 * Math.cos(u * TAU * 2),
    radius: 2.8 * S,
    close: { alpha: keys([0, 1], [0.7, 0]) },
  });

  // 4. Mango pulp flecks riding up and around the inside wall of the funnel via buoyant negative gravity + helical wobble
  // so every fleck stays cleanly inside the tapered glass carafe walls. Longest life (0.5 s) divides PERIOD (2 s).
  const pulpRate = pulpCount * (calm ? 0.6 : 1) * fx.intensity;
  const fleckAspect: readonly [number, number] = pixel ? [1.2, 1.5] : [1.4, 2.2];
  fx.sprites({
    name: 'pulpFlecks',
    sprite: 'shard',
    rate: pulpRate,
    life: [0.35, 0.5],
    from: { shape: 'line', from: [-rTop * 0.46, funnelBotY + 0.06 * S], to: [rTop * 0.46, funnelBotY + 0.06 * S] },
    dir: Math.PI * 0.5,
    spread: 0.28,
    speed: [0.55 * S, 1.25 * S],
    drag: 1.7,
    // Negative gravity lifts flecks up along the churning inside wall; gravity: 0 clearly slows their climb.
    gravity: -3.2 * S,
    wobble: { amp: (calm ? 0.04 : 0.16) * S, freq: calm ? 1.0 : 1.4 + 0.55 * spinTurns },
    size: [0.046 * S, 0.08 * S],
    aspect: fleckAspect,
    rot: [0, TAU],
    spin: calm ? 0 : [-7, 7],
    sizeOver: keys([0, 0.25], [0.18, 1], [0.74, 0.88], [1, 0]),
    alphaOver: flat ? 1 : keys([0, 0.2], [0.15, 1], [0.78, 0.9], [1, 0]),
    color: own('pulpFlecks') ? ['primary', 'secondary'] : ['accent', 'primary', 'secondary'],
    glow: soft ? 0.52 : 0,
    close: closeParticles,
  });

  // 5. Frothy top crown bubbles rising along the churning rim of the funnel.
  if (froth >= 1) {
    const frothSize = (S / Math.sqrt(fx.look.chunk)) * (flat ? 0.84 : 1);
    fx.sprites({
      name: 'frothFoam',
      sprite: 'puff',
      rate: froth * (calm ? 0.65 : 1) * fx.intensity,
      life: [0.32, 0.5],
      from: { shape: 'line', from: [-rTop * 0.85, liqTopY], to: [rTop * 0.85, liqTopY] },
      dir: Math.PI * 0.5,
      spread: 0.95,
      speed: [0.22 * S, 0.65 * S],
      drag: 3.4,
      gravity: -1.4 * S,
      wobble: { amp: 0.035 * S, freq: 2.2 },
      size: [0.085 * frothSize, 0.15 * frothSize],
      sizeOver: keys([0, 0.35], [0.3, 1], [0.78, 0.72], [1, 0]),
      rot: [0, TAU],
      spin: [-1.4, 1.4],
      alpha: flat ? 1 : 0.72,
      alphaOver: flat ? 1 : bump(0.32),
      color: own('frothFoam') ? ['primary', 'secondary'] : [hot('frothFoam'), 'accent', 'primary'],
      glow: soft ? 0.45 : 0,
      close: closeParticles,
    });
  }

  // 6. Tiny smoothie droplets flicked upward off the spinning rim and falling back under gravity, plus a settle ring on stop.
  if (splash >= 1) {
    fx.sprites({
      name: 'rimSplash',
      sprite: 'mote',
      rate: splash * (calm ? 0.5 : 1) * fx.intensity,
      life: [0.32, 0.5],
      from: { shape: 'line', from: [-rTop * 0.86, liqTopY + 0.04 * S], to: [rTop * 0.86, liqTopY + 0.04 * S] },
      dir: Math.PI * 0.5,
      spread: 1.05,
      speed: [1.3 * S, 2.55 * S],
      drag: 1.7,
      gravity: 7.6 * S,
      size: [0.046 * S, 0.076 * S],
      sizeOver: keys([0, 0.85], [0.65, 0.9], [1, 0]),
      alphaOver: flat ? 1 : fall(0.68),
      color: own('rimSplash') ? ['primary', 'secondary'] : ['accent', 'primary', 'core'],
      glow: soft ? 0.65 : 0,
      close: closeParticles,
    });
  }

  // Settle ripple at the top rim when the blender motor switches off (when: 'stop').
  fx.shape(flat ? solidRing : ring, {
    name: 'rimSplash',
    when: 'stop',
    at: 0,
    dur: 0.28,
    pos: [0, liqTopY],
    size: [rTop * 1.35, rTop * 0.52],
    color: own('rimSplash') ? 'primary' : 'accent',
    color2: hot('rimSplash'),
    alpha: flat ? 1 : fall(0.25, ease.out),
    glow: soft ? 0.75 : 0,
    p: { radius: ramp(0.22, 0.88, ease.outCubic), width: ramp(0.18, flat ? 0 : 0.02, ease.out) },
  });

  // Sounds and gentle motor feel.
  fx.sound('whoosh', { at: 0, pitch: 1.05, volume: 0.5 });
  fx.sound('charge', { loop: true, pitch: 0.78 + 0.14 * Math.max(1, Math.round(spinSpeed)), volume: 0.52 });
  fx.sound('pop', { when: 'stop', pitch: 0.92, volume: 0.58 });
  if (!calm) {
    fx.feel({ at: 0, shake: 0.06, zoom: 0.015 });
    fx.feel({ when: 'stop', shake: 0.04 });
  }
}

export default defineEffect({
  id: 'water.smoothie-blend-swirl',
  title: 'Smoothie Blend Swirl',
  category: 'water',
  kind: 'vortex',
  objects: ['jarBody', 'blades'],
  use: 'A glass blender jar whips a fruit smoothie into a deepening conical vortex with mango pulp flecks riding up the walls until stopped.',
  find: {
    en: ['smoothie blend swirl', 'blender vortex', 'mango funnel', 'jar whirlpool', 'fruit puree swirl', 'kitchen mixer', 'liquid cone'],
    zh: ['果昔搅拌漩涡', '搅拌机漩涡', '芒果漏斗涡流', '玻璃杯旋涡', '果泥旋转', '果汁涡流'],
  },
  events: ['charge.gather', 'buff.regen', 'absorb'],
  timing: 'sustained',
  duration: PERIOD,
  attack: 0.24,
  release: RELEASE,
  extent: 2.15,
  // At jarSize 1.65 with splash 24 and froth 24, the tall carafe and rim splashes stay inside 3.3 units.
  extentMax: 3.35,
  elemental: true,
  source: 'smoothie-blend-swirl/mango-cone-jar-funnel',
  params: {
    funnelDepth: { default: 0.74, min: 0.22, max: 1.15, about: 'How deep the hollow spinning vortex cone dips toward the blades inside the jar.' },
    spinSpeed: { default: 2, min: 1, max: 4, about: 'Whole vortex turns per 2 s cycle; rounded to a whole number so the loop closes seamlessly.' },
    pulpCount: { default: 16, min: 4, max: 36, about: 'Rate of small fruit pulp flecks riding up and around the inside wall of the jar per second.' },
    jarSize: { default: 1.26, min: 0.75, max: 1.65, about: 'Overall size of the glass blender jar and vortex column in units.' },
    swirlWidth: { default: 1, min: 0.4, max: 1.8, about: 'Thickness of the glossy puree swirl ribbons winding up the funnel wall.' },
    froth: { default: 10, min: 0, max: 24, about: 'Rate of frothy bubbles rising along the churning upper rim per second; 0 for none.' },
    splash: { default: 8, min: 0, max: 24, about: 'Rate of tiny smoothie droplets flicking off the spinning rim and falling back under gravity; 0 for none.' },
  },
  variants: {
    mangoLassi: {
      about: 'A sunny golden-orange mango vortex with a deep creamy funnel, bright saffron flecks and generous top froth.',
      colors: ['#ff9f2e', '#c75a0a', '#ffe37a', '#fff8d6'],
      params: { funnelDepth: 0.94, pulpCount: 24, froth: 16 },
    },
    berryBlitz: {
      about: 'A high-speed magenta berry blend spinning briskly with a deep funnel, rich pulp and lively rim splashes.',
      colors: ['#d92b7a', '#590d3f', '#ff99cc', '#ffe6f2'],
      params: { spinSpeed: 4, funnelDepth: 1.1, pulpCount: 30, splash: 20, swirlWidth: 1.45 },
      shake: 1.6,
    },
    matchaSilk: {
      about: 'A calm jade-green matcha blend with a shallow vortex, silky wide swirl bands and no splashes.',
      colors: ['#6bc458', '#2a6b28', '#d9ff9e', '#f5ffe6'],
      params: { spinSpeed: 1, funnelDepth: 0.36, swirlWidth: 1.5, pulpCount: 8, froth: 14, splash: 0 },
    },
    tallCarafe: {
      about: 'A large-batch café blender jar churning with a deep wide funnel, thick swirl ribbons and dense froth.',
      params: { jarSize: 1.55, funnelDepth: 1.0, swirlWidth: 1.55, pulpCount: 26, froth: 18 },
    },
    cementSlurry: {
      about: 'Thick gritty grey cement slurry with dark aggregate flecks folding slowly through a shallow churn in the mixer.',
      colors: ['#89857a', '#2f2d28', '#b2ad9f', '#c6c1b2'],
      params: { funnelDepth: 0.24, spinSpeed: 1, pulpCount: 36, jarSize: 1.4, swirlWidth: 1.8, froth: 0, splash: 0 },
      parts: { pulpFlecks: { colors: ['#5c5851', '#9a9588'] } },
      particleSize: 1.5,
      density: 1.8,
      glow: 0.22,
      shake: 1.4,
    },
  },
  build(fx) {
    buildSmoothieSwirl(fx, false);
  },
  reduced(fx) {
    buildSmoothieSwirl(fx, true);
  },
});
