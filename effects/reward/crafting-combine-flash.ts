import { bump, clamp01, defineEffect, ease, fade, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { craftingBowl, threadBeads } from '../../shapes/reward-crafting-combine-flash.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'orbitRadius' | 'orbitSpeed' | 'threadCount' | 'threadWidth' | 'trailArc' | 'waver' | 'sparkles' | 'flashSize';

// Two seconds: a whole number of drawings in both stepped themes (30 at 15 fps, 24 at 12 fps), so the loop never stutters.
const PERIOD = 2;
const OPEN = 0.28;
const RELEASE = 0.55;
// Slight vertical foreshortening matches the shallow bowl viewed slightly from above.
const ELLIPSE_Y = 0.86;

/** Compute a point along thread i's slightly wavering orbital path around the shallow bowl. */
function threadPoint(
  R: number,
  waver: number,
  angle: number,
  i: number,
): Vec2 {
  const w = 1 + waver * (0.65 * Math.sin(angle * 2 + i * 1.7) + 0.35 * Math.cos(angle * 3 - i * 1.1));
  return [Math.cos(angle) * R * w, Math.sin(angle) * R * ELLIPSE_Y * w];
}

/** Closing size curve over the release (0 at stop, 1 at end): tightens briefly then collapses cleanly to zero. */
function closeShrink(flat: boolean, endAt = 0.45): (e: number) => number {
  return (e) => {
    if (e >= endAt) return 0;
    const v = 1 - ease.inCubic(clamp01(e / endAt));
    return flat && v < 0.2 ? 0 : v;
  };
}

/** Shared builder for normal and reduced-motion plays. `calm` holds the threads poised without fast spinning. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.orbitRadius;
  // Whole turns per 2 s period so every orbiting thread & bead wraps seamlessly with zero jump.
  const turns = calm ? 0 : Math.round(fx.p.orbitSpeed);
  const dirSign = turns < 0 ? -1 : 1;
  const count = Math.max(2, Math.round(fx.p.threadCount));
  const tw = fx.p.threadWidth;
  const arcLen = fx.p.trailArc;
  const waver = fx.p.waver;
  const fScale = fx.p.flashSize;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();
  const omega = (TAU * turns) / PERIOD;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const bowlQuad = R * 0.86;
  const closeBowl = closeShrink(flat, 0.44);
  const closeRibbon = closeShrink(flat, 0.42);
  // Stays opaque while width shrinks to 0 (no flat-theme grey streak), then drops ribbon vertex alpha to 0 cleanly.
  const closeRibbonAlpha = keys([0, 1], [0.42, 1], [0.46, 0]);
  const openAlpha = flat ? 1 : fade(0.2, 0);

  // ---- 1. Shallow copper/alchemy bowl at the centre, opening smoothly then breathing gently in the loop.
  fx.shape(craftingBowl, {
    name: 'bowl',
    loop: false,
    dur: OPEN,
    size: (u) => bowlQuad * (0.25 + 0.75 * ease.outBack(clamp01(u))),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.5 : 0.05,
    alpha: openAlpha,
    p: { radius: 0.74, rim: 0.14, pulse: 0, phase, solid: flat ? 1 : 0 },
  });
  fx.shape(craftingBowl, {
    name: 'bowl',
    at: OPEN,
    size: bowlQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.5 : 0.05,
    p: { radius: 0.74, rim: 0.14, pulse: calm ? 0 : 1, phase, solid: flat ? 1 : 0 },
    close: { size: closeBowl },
  });

  // ---- 2. Orbiting saffron threads (ribbons) circling the bowl on loose, slightly wavering paths.
  // Keep ribbon alpha at 1 while width shrinks to 0, then drop alpha at e = 0.46 so no vertex alpha lingers at release end.
  const ribWidth = (0.13 + 0.032 * Math.sqrt(R)) * tw * (flat ? Math.sqrt(chunk) * 0.92 : 1);

  for (let i = 0; i < count; i += 1) {
    const baseA = (i / count) * TAU + phase * TAU;
    const alt = i % 2 === 1;
    const headAngle = (u: number): number => baseA + u * turns * TAU;
    const path = (s: number, u: number): Vec2 => {
      const a = headAngle(u) - dirSign * (1 - s) * arcLen;
      return threadPoint(R, waver, a, i);
    };

    fx.ribbon({
      name: 'threads',
      path,
      width: calm
        ? (u) => ribWidth * (0.85 + 0.15 * Math.sin(u * TAU))
        : ribWidth,
      taper: (s) => Math.sin(Math.min(1, s) * Math.PI * 0.82) ** 0.75 * (0.15 + 0.85 * s),
      color: alt ? ['accent', 'primary', 'core'] : ['secondary', 'primary', 'core'],
      alpha: 1,
      glow: soft ? 0.88 : 0.1,
      segments: 24,
      close: { size: closeRibbon, alpha: closeRibbonAlpha },
    });
  }

  // ---- 3. Luminous saffron knot beads riding the exact tips of all orbiting threads in one single draw call.
  const beadsQuad = R * (1 + waver) + 0.42 * Math.sqrt(tw);
  const beadNorm = (0.145 * Math.sqrt(tw) * (pix ? 0.92 : 1)) / Math.max(beadsQuad, 0.5);
  fx.shape(threadBeads, {
    name: 'heads',
    size: beadsQuad,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.95 : 0.15,
    p: {
      orbit: R / beadsQuad,
      count,
      turns,
      waver,
      bead: beadNorm,
      phase,
      solid: flat ? 1 : 0,
    },
    close: { size: closeRibbon },
  });

  // ---- 4. Buoyant golden crafting sparkles & star glints rising gently off the orbiting ring.
  // Max life 1.0 divides PERIOD (2 s) cleanly so the continuous stream loops seamlessly.
  const sparkRate = fx.p.sparkles * fx.intensity;
  const pScale = Math.sqrt(R / 1.25) * (pix ? 0.82 : 1);
  const sparkSizeOver = pix ? keys([0, 0.4], [0.16, 1], [0.76, 0.82], [1, 0]) : keys([0, 0.22], [0.18, 1], [0.78, 0.8], [1, 0]);
  const sparkAlphaOver = pix ? undefined : fade(0.12, 0.32);
  const shrinkOut = { size: keys([0, 1], [0.3, 0]) };

  fx.sprites({
    name: 'sparkles',
    sprite: 'mote',
    rate: sparkRate * 0.6,
    life: [0.55, 1],
    from: { shape: 'ring', r: R * 0.96 },
    speed: [0.15 * R, 0.45 * R],
    gravity: -1.65,
    drag: 1.2,
    orbit: calm ? 0 : [omega * 0.4, omega * 0.75],
    wobble: calm ? undefined : { amp: 0.08, freq: 1.4 },
    size: [0.065 * pScale, 0.115 * pScale],
    sizeOver: sparkSizeOver,
    alphaOver: sparkAlphaOver,
    color: ['core', 'primary', 'secondary'],
    glow: 1,
    close: shrinkOut,
  });

  fx.sprites({
    name: 'sparkles',
    sprite: 'flare',
    rate: sparkRate * 0.4,
    life: [0.5, 1],
    from: { shape: 'ring', r: R * 0.88 },
    speed: [0.1 * R, 0.35 * R],
    gravity: -1.35,
    drag: 1.3,
    orbit: calm ? 0 : [omega * 0.35, omega * 0.65],
    spin: calm ? 0 : [-2.4, 2.4],
    size: [0.095 * pScale, 0.16 * pScale],
    sizeOver: sparkSizeOver,
    alphaOver: sparkAlphaOver,
    color: ['core', 'accent', 'secondary'],
    glow: 1,
    close: shrinkOut,
  });

  // ---- 5. Combine pulse ring & crafting light (standing resonance + crisp combine flash on stop()).
  const pulseReach = R * (0.72 + 0.42 * fScale);
  const minPixW = pix ? 0.095 / Math.max(pulseReach, 0.5) : 0;
  if (flat) {
    fx.shape(solidRing, {
      name: 'combineFlash',
      at: OPEN,
      size: [pulseReach, pulseReach * ELLIPSE_Y],
      color: 'accent',
      color2: 'core',
      color3: 'secondary',
      glow: 0,
      p: {
        radius: (u) => 0.32 + 0.6 * ease.out(clamp01((u - 0.15) / 0.72)),
        width: keys([0, 0], [0.15, 0], [0.24, Math.max(0.065 * chunk, minPixW)], [0.85, 0]),
      },
      close: { size: closeRibbon },
    });
  } else {
    fx.shape(ring, {
      name: 'combineFlash',
      at: OPEN,
      size: [pulseReach * 1.15, pulseReach * 1.15 * ELLIPSE_Y],
      color: 'accent',
      color2: 'core',
      color3: 'secondary',
      glow: 0.85,
      alpha: keys([0, 0], [0.15, 0], [0.3, 0.55], [0.88, 0]),
      p: {
        radius: (u) => (0.32 + 0.6 * ease.out(clamp01((u - 0.15) / 0.72))) / 1.15,
        width: ramp(0.08, 0.025, ease.out),
        bloom: 0.75,
      },
      close: { size: closeRibbon },
    });
  }
  fx.light({
    name: 'combineFlash',
    color: 'primary',
    intensity: (u) => (0.65 + (calm ? 0 : 0.25 * Math.sin(u * TAU))) * (0.6 + 0.4 * fScale) * k,
    radius: R * (2.4 + 0.8 * fScale),
    close: { alpha: keys([0, 1], [0.15, 1.5], [0.78, 0]) },
  });

  // Closing combine flash when the craft finishes (stop() is called): starburst + shock ring + star pop.
  const flashReach = R * (0.72 + 0.44 * fScale);
  fx.shape(burst, {
    name: 'combineFlash',
    when: 'stop',
    dur: 0.28,
    size: (u) => {
      const env = bump(0.32)(u);
      return flat && env < 0.2 ? 0 : flashReach * 0.78 * (0.35 + 0.65 * ease.outCubic(u)) * env;
    },
    color: 'accent',
    color2: 'core',
    glow: soft ? 1 : 0.15,
    alpha: flat ? 1 : keys([0, 0], [0.22, 0.95], [1, 0]),
    p: { radius: 0.88, spikes: 8, sharp: 1.8, inner: 0.28, jitter: 0.25 },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'combineFlash',
      when: 'stop',
      dur: 0.26,
      size: flashReach * 0.95,
      color: 'primary',
      color2: 'core',
      glow: 1,
      alpha: keys([0, 0], [0.2, 0.85], [1, 0]),
      p: { radius: 1, power: 1.6 },
    });
    fx.shape(ring, {
      name: 'combineFlash',
      when: 'stop',
      dur: 0.34,
      size: flashReach * 1.15,
      color: 'primary',
      color2: 'core',
      glow: 0.95,
      alpha: keys([0, 0.9], [0.3, 0.85], [1, 0]),
      p: { radius: ramp(0.18, 0.82, ease.outCubic), width: ramp(0.14, 0.025, ease.out) },
    });
  } else {
    fx.shape(solidRing, {
      name: 'combineFlash',
      when: 'stop',
      dur: 0.32,
      size: flashReach,
      color: 'primary',
      color2: 'core',
      glow: 0,
      p: { radius: ramp(0.2, 0.86, ease.outCubic), width: ramp(0.11 * Math.sqrt(chunk), 0) },
    });
  }
  fx.sprites({
    name: 'combineFlash',
    when: 'stop',
    sprite: 'flare',
    count: Math.round(10 * fScale * k),
    emit: 0.03,
    life: [0.16, 0.27],
    from: { shape: 'ring', r: R * 0.35 },
    speed: [1.5 * R, 2.9 * R],
    gravity: -1.35,
    drag: 3.4,
    spin: calm ? 0 : [-4, 4],
    size: [0.11 * pScale, 0.19 * pScale],
    sizeOver: keys([0, 0.5], [0.2, 1], [0.75, 0.8], [1, 0]),
    alphaOver: pix ? undefined : fade(0.06, 0.35),
    color: ['core', 'accent', 'primary'],
    glow: 1,
  });

  // ---- Audio & subtle tactile pulse
  fx.sound('sparkle', { at: 0.04, pitch: 1.15, volume: 0.45 });
  fx.sound('charge', { loop: true, pitch: 1.08, volume: 0.45 });
  fx.sound('coin', { when: 'stop', pitch: 1.18, volume: 0.72 });
  fx.sound('sparkle', { when: 'stop', at: 0.06, pitch: 1.32, volume: 0.5 });
  if (!calm) {
    fx.feel({ when: 'stop', zoom: 0.035, shake: 0.06 });
  }
}

export default defineEffect({
  id: 'reward.crafting-combine-flash',
  title: 'Crafting Combine Flash',
  category: 'reward',
  kind: 'orbit',
  objects: ['bowl'],
  source: 'crafting-combine-flash/saffron-thread-orbit-ring',
  use: 'Luminous saffron crafting threads orbit a shallow gleaming bowl trailing buoyant sparkles while ingredients combine, then pop into a bright combine flash when stopped; place on the crafting bowl or workbench.',
  find: {
    en: ['crafting combine', 'saffron thread orbit', 'alchemy bowl', 'combine flash', 'crafting loop', 'ingredient orbit', 'workbench combine', 'synthesis ring'],
    zh: ['合成闪光', '炼金合成', '藏红花环绕', '制作光环', '道具合成', '材料融合'],
  },
  events: ['charge.gather', 'buff.luck', 'absorb'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.35,
  // At orbitRadius 2.1, waver 0.32, threadWidth 2, flashSize 1.8: orbiting threads reach 2.77 and closing flash ring reaches 2.1 * 1.51 * 1.15 = 3.65.
  extentMax: 4.0,
  elemental: true,
  params: {
    orbitRadius: { default: 1.35, min: 0.65, max: 2.1, about: 'Radius of the orbiting saffron threads circling the shallow bowl, in units.' },
    orbitSpeed: {
      default: 1, min: -3, max: 3,
      about: 'Full turns the threads orbit per 2 s loop; negative reverses direction, 0 holds them poised. Rounded to a whole number.',
    },
    threadCount: { default: 3, min: 2, max: 6, about: 'Number of luminous crafting threads circling the bowl; rounded to a whole number.' },
    threadWidth: { default: 1, min: 0.45, max: 2, about: 'Thickness of the orbiting threads and their glowing knot heads.' },
    trailArc: { default: 2.2, min: 0.8, max: 3.6, about: 'Arc length of each glowing thread trail behind its head, in radians.' },
    waver: { default: 0.18, min: 0, max: 0.32, about: 'Radial looseness and gentle wavering of the thread paths; 0 traces a pure ellipse.' },
    sparkles: { default: 18, min: 0, max: 44, about: 'Buoyant golden motes and star glints rising off the orbiting ring per second; 0 for none.' },
    flashSize: { default: 1, min: 0.5, max: 1.8, about: 'Scale of the standing alchemy pulse ring and the closing combine flash.' },
  },
  variants: {
    saffronGold: {
      about: 'Warm saffron and burnished copper threads circling a gleaming bowl with long golden trails and rich star sparkles.',
      colors: ['#ff9e2c', '#b8532a', '#ffe066', '#fff8dc'],
      params: { threadCount: 3, trailArc: 2.8, waver: 0.18, sparkles: 26 },
    },
    alchemyMint: {
      about: 'A cool emerald-and-silver herbal infusion with five fast, fine orbiting threads and lively rising sparkles.',
      colors: ['#2dd4bf', '#115e59', '#a7f3d0', '#ecfdf5'],
      params: { threadCount: 5, orbitSpeed: 2, threadWidth: 0.7, waver: 0.24, sparkles: 30 },
    },
    royalElixir: {
      about: 'A grand arcane synthesis with wide, bold violet-and-gold ribbons reversing orbit and ending in a huge combine flash.',
      colors: ['#a855f7', '#4c1d95', '#facc15', '#fef9c3'],
      params: { orbitRadius: 1.75, threadCount: 4, threadWidth: 1.65, orbitSpeed: -2, flashSize: 1.65 },
    },
    quietMortar: {
      about: 'A calm, tight workbench ring with two slow, steady threads, no path wavering, and no loose sparkles.',
      params: { orbitRadius: 0.8, threadCount: 2, waver: 0, sparkles: 0, trailArc: 1.4 },
      speed: 0.7,
      volume: 0.5,
    },
    emberForge: {
      about: 'A fiery smithing loop with thick glowing trails racing fast around a hot crucible and throwing bright sparks.',
      colors: ['#ff5722', '#7f1d1d', '#ffb300', '#fff3cd'],
      speed: 1.3,
      params: { threadCount: 4, orbitSpeed: 3, threadWidth: 1.5, trailArc: 3.2, sparkles: 38 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
