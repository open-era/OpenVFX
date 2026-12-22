import { clamp01, defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { brushNib } from '../../shapes/ink-brush.ts';

type Params = 'width' | 'dryness' | 'holdTime' | 'dryTime' | 'bristles' | 'flecks' | 'splatter' | 'flick';

// Two seconds: a whole number of drawings at both 15 fps (toon, 30 frames) and 12 fps (pixel, 24 frames),
// so the calligraphic sweep and particle streams close seamlessly without stuttering.
const PERIOD = 2;
// Seconds the drying ending takes after stop().
const RELEASE = 0.55;
// Times inside the 2 s sweep where the brush whips through its two sharp hairpin turns.
const TURN_RIGHT = 0.42;
const TURN_LEFT = 1.42;

/**
 * Dynamic calligraphy figure-8 sweep with two brisk hairpin whip-turns, kept strictly in y >= 0 so world-space
 * paint and falling splatter drops never spawn below a game's floor at negative y.
 */
function brushPos(age: number, amp: number): [number, number] {
  const th = (age / PERIOD) * TAU;
  const x = amp * (1.58 * Math.sin(th) - 0.15 * Math.sin(3 * th));
  const y = amp * (0.64 * (1 - Math.cos(2 * th - 0.35)) + 0.14 * (1 - Math.cos(th)));
  return [x, y];
}

/** Instantaneous travel angle along the calligraphic sweep, in radians. */
function brushAngle(age: number): number {
  const th = (age / PERIOD) * TAU;
  const dx = 1.58 * Math.cos(th) - 0.45 * Math.cos(3 * th);
  const dy = 1.28 * Math.sin(2 * th - 0.35) + 0.14 * Math.sin(th);
  return Math.atan2(dy, dx);
}

/** Shared builder for full motion and reduced motion (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const width = fx.p.width;
  const dryness = fx.p.dryness;
  const holdTime = fx.p.holdTime;
  const dryTime = fx.p.dryTime;
  const flick = fx.p.flick;
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const amp = calm ? 0.55 : 1;
  // Flat themes enlarge small sprites by `fx.look.chunk` (1.7 toon, 1.5 pixel); trim bristle dabs so they
  // roughen the stroke edges cleanly instead of swallowing the painted spine.
  const dabScale = flat ? 0.56 : 1;

  // Built-in calligraphic travel for standalone sweeps and previews; games driving position via moveTo/follow
  // can set handle.set('motion', 0) to disable the built-in path.
  fx.motion((age) => {
    const drive = clamp01(fx.input('motion', 1));
    return brushPos(age, amp * drive);
  });

  // Total time painted ink remains before fully drying away.
  // At defaults (0.3 + 0.2 = 0.5 s) this divides PERIOD (2 s) evenly into 4 cycles.
  const totalLife = holdTime + dryTime;
  const holdFrac = clamp01(holdTime / Math.max(0.05, totalLife));
  const dryMid = holdFrac + (1 - holdFrac) * 0.52;

  // Closing curves: the brush head lifts immediately on stop() so it never detaches ahead of the frozen trail;
  // ribbons shrink to zero while staying solid (no flat-theme fade ghosts), then drop alpha to zero right after
  // width reaches zero so zero ribbon vertices remain on the final frames.
  const closeHead = { size: keys([0, 1], [0.09, 0]) };
  const closeUnder = { size: keys([0, 1], [0.42, 0]), alpha: keys([0, 1], [0.42, 1], [0.43, 0]) };
  const closeStroke = { size: keys([0, 1], [0.48, 0]), alpha: keys([0, 1], [0.48, 1], [0.49, 0]) };
  const closeBristles = { size: keys([0, 1], [0.64, 0]) };
  const closeFlecks = { size: keys([0, 1], [0.76, 0]) };
  const closeSplatter = { size: keys([0, 1], [0.58, 0]) };

  // Expressive calligraphic brush-pressure variation: heavier on the sweeping downstrokes, lighter into the turns.
  // Periodic over u in 0..1 so loops remain seamless and per-part speed shifts the pressure rhythm.
  const pressure = (u: number): number => 1 + 0.14 * Math.sin(u * TAU * 2);

  // 1. Under-stroke: broader painterly outer dry-edge bleed drawn behind the main spine.
  // Width stays tucked inside the brush tuft heel so no square ribbon cap peeks out behind the nib.
  const underW = width * (1.04 + 0.14 * dryness);
  fx.trail({
    name: 'underStroke',
    length: holdTime + dryTime * 0.34,
    width: (u) => underW * pressure(u),
    color: ['accent', 'accent', 'secondary'],
    alpha: 1,
    glow: 0,
    segments: calm ? 24 : 36,
    close: closeUnder,
  });

  // 2. Main stroke: thick, opaque painted brush spine following the path.
  // Shorter than `flecks` so the drying tail breaks into ragged flecks rather than ending as a smooth thin needle.
  const coreW = width * (0.86 - 0.32 * dryness);
  fx.trail({
    name: 'stroke',
    length: holdTime + dryTime * 0.44,
    width: (u) => coreW * pressure(u),
    color: ['secondary', 'primary', 'primary'],
    alpha: 1,
    glow: 0,
    segments: calm ? 24 : 36,
    close: closeStroke,
  });

  // 3. Bristles: world-pinned ragged dry-brush paint dabs and edge streaks laid along the swept path.
  // They hold full for `holdTime`, then fracture and shrink away from the tail.
  const bristleRate = fx.p.bristles * n * (calm ? 0.55 : 1);
  const bristleSize = keys([0, 0.85], [0.06, 1], [holdFrac, 1], [dryMid, 0.58], [1, 0]);
  const bristleAlpha = flat ? 1 : keys([0, 1], [holdFrac, 1], [0.9, 0.42], [1, 0]);

  // Organic edge blotches that give the ribbon an uneven, hand-painted brush silhouette.
  fx.sprites({
    name: 'bristles',
    sprite: 'puff',
    rate: bristleRate * 0.52,
    life: [totalLife * 0.78, totalLife],
    from: { shape: 'disc', r: width * (0.2 + 0.24 * dryness) },
    speed: [0.04, 0.14],
    drag: 8,
    size: [width * (0.16 + 0.05 * dryness) * dabScale, width * (0.28 + 0.09 * dryness) * dabScale],
    aspect: flat ? [1.0, 1.35] : [1.2, 1.8 + 0.45 * dryness],
    rot: [-Math.PI, Math.PI],
    sizeOver: bristleSize,
    alphaOver: bristleAlpha,
    color: ['primary', 'secondary', 'secondary'],
    glow: 0,
    world: true,
    close: closeBristles,
    depthOffset: (p) => Math.sin(p.i * 2.39996 + p.r[2] * TAU) * width * 0.46,
    each(p) {
      // Drier bristles break up earlier along the drying tail, opening authentic dry-brush paper gaps.
      const breakStart = holdFrac * (1 - 0.38 * dryness * p.r[0]);
      if (p.u > breakStart) {
        const dryU = clamp01((p.u - breakStart) / Math.max(0.05, 1 - breakStart));
        p.size *= 1 - 0.48 * dryness * p.r[1] * ease.in(dryU);
      }
    },
  });

  // Ragged outer bristle scratches in accent & secondary pigment.
  fx.sprites({
    name: 'bristles',
    sprite: 'spark',
    rate: bristleRate * 0.48,
    life: [totalLife * 0.74, totalLife],
    from: { shape: 'ring', r: width * (0.3 + 0.22 * dryness) },
    speed: [0.06, 0.22],
    drag: 7,
    size: [width * (0.08 + 0.04 * dryness) * dabScale, width * (0.15 + 0.06 * dryness) * dabScale],
    aspect: flat ? [1.0, 1.45] : [1.65 + 0.8 * dryness, 2.7 + 1.1 * dryness],
    rot: [-Math.PI, Math.PI],
    sizeOver: bristleSize,
    alphaOver: bristleAlpha,
    color: ['accent', 'accent', 'secondary'],
    glow: 0,
    world: true,
    close: closeBristles,
    depthOffset: (p) => Math.cos(p.i * 2.39996 + p.r[1] * TAU) * width * 0.58,
  });

  // 4. Flecks: drying ink flecks fracturing off the stroke edges and outliving the ribbon tail.
  const fleckRate = fx.p.flecks * n * (calm ? 0.5 : 1);
  if (fleckRate > 0) {
    const fleckSize = keys([0, 0.45], [holdFrac * 0.55, 0.82], [holdFrac, 1], [dryMid, 0.88], [0.92, 0.42], [1, 0]);
    fx.sprites({
      name: 'flecks',
      sprite: 'shard',
      rate: fleckRate,
      life: [totalLife * 0.88, totalLife],
      from: { shape: 'ring', r: width * (0.34 + 0.22 * dryness) },
      speed: [0.12 + 0.22 * dryness, 0.36 + 0.5 * dryness],
      gravity: 0.45,
      drag: 4.2,
      size: [Math.max(0.058, width * 0.12 * dabScale), Math.max(0.092, width * (0.21 + 0.08 * dryness) * dabScale)],
      aspect: flat ? [1.0, 1.35] : [1.1, 1.85 + 0.5 * dryness],
      rot: [-Math.PI, Math.PI],
      spin: [-2.4, 2.4],
      sizeOver: fleckSize,
      alphaOver: flat ? 1 : keys([0, 0.9], [holdFrac, 1], [0.88, 0.42], [1, 0]),
      color: ['accent', 'accent', 'primary'],
      glow: 0,
      world: true,
      close: closeFlecks,
      depthOffset: (p) => Math.sin(p.i * 1.97 + p.r[2] * TAU) * width * (0.45 + 0.6 * p.u),
    });
  }

  // 5. Splatter: bold opaque ink droplets flicked off at sharp turns and along the sweep.
  // Drops fall under real gravity so top-down games (`gravity: 0`), wind and floor all act on them.
  const splatterCount = fx.p.splatter * n * (calm ? 0.45 : 1);
  if (splatterCount > 0) {
    const dropSizeOver = keys([0, 0.78], [0.1, 1], [0.72, 0.88], [1, 0]);
    const dropAlpha = flat ? 1 : fall(0.65);
    const dropSize: readonly [number, number] = [Math.max(0.058, width * 0.115 * dabScale), Math.max(0.098, width * 0.22 * dabScale)];

    // Continuous micro-splatter so droplets still flick off wherever a game moves the brush.
    fx.sprites({
      name: 'splatter',
      sprite: 'drop',
      rate: splatterCount * 2.2,
      life: [0.24, 0.46],
      from: { shape: 'disc', r: width * 0.24 },
      speed: [0.85 * flick, 2.0 * flick],
      gravity: 2.6,
      drag: 3.0,
      size: dropSize,
      aspect: [1.1, 1.7],
      rot: 'velocity',
      sizeOver: dropSizeOver,
      alphaOver: dropAlpha,
      color: ['accent', 'primary', 'secondary'],
      glow: 0,
      world: true,
      close: closeSplatter,
      depthOffset: (p) => Math.cos(p.i * 2.39996 + p.r[2] * TAU) * width * (0.35 + 1.05 * p.u) * flick,
    });

    // Expressive sharp-turn whip bursts at the two hairpin corners of the calligraphic sweep.
    if (!calm) {
      const turnBurst = Math.max(3, Math.round(splatterCount * 0.95));
      // Right hairpin corner: flings a fan of ink drops outward to the upper-right.
      fx.sprites({
        name: 'splatter',
        sprite: 'drop',
        at: TURN_RIGHT,
        dur: PERIOD,
        count: turnBurst,
        emit: 0.06,
        life: [0.28, 0.48],
        from: { shape: 'disc', r: width * 0.18 },
        dir: 0.5,
        spread: 0.9,
        speed: [1.7 * flick, 3.2 * flick],
        gravity: 2.8,
        drag: 2.6,
        size: [Math.max(0.065, width * 0.135 * dabScale), Math.max(0.115, width * 0.26 * dabScale)],
        aspect: [1.2, 1.9],
        rot: 'velocity',
        sizeOver: dropSizeOver,
        alphaOver: dropAlpha,
        color: ['accent', 'secondary', 'primary'],
        glow: 0,
        world: true,
        close: closeSplatter,
        depthOffset: (p) => Math.sin(p.i * 2.39996 + p.r[1] * TAU) * width * (0.4 + 1.45 * p.u) * flick,
      });
      // Left hairpin corner: flings a fan of ink drops outward to the upper-left.
      fx.sprites({
        name: 'splatter',
        sprite: 'drop',
        at: TURN_LEFT,
        dur: PERIOD,
        count: turnBurst,
        emit: 0.06,
        life: [0.28, 0.48],
        from: { shape: 'disc', r: width * 0.18 },
        dir: Math.PI - 0.5,
        spread: 0.9,
        speed: [1.7 * flick, 3.2 * flick],
        gravity: 2.8,
        drag: 2.6,
        size: [Math.max(0.065, width * 0.135 * dabScale), Math.max(0.115, width * 0.26 * dabScale)],
        aspect: [1.2, 1.9],
        rot: 'velocity',
        sizeOver: dropSizeOver,
        alphaOver: dropAlpha,
        color: ['accent', 'secondary', 'primary'],
        glow: 0,
        world: true,
        close: closeSplatter,
        depthOffset: (p) => Math.cos(p.i * 1.97 + p.r[1] * TAU) * width * (0.4 + 1.45 * p.u) * flick,
      });
    }

    // Brush lift-off flick when the game calls stop().
    fx.sprites({
      name: 'splatter',
      when: 'stop',
      sprite: 'drop',
      count: Math.max(2, Math.round(splatterCount * 0.65)),
      emit: 0.06,
      life: [0.16, 0.28],
      from: { shape: 'disc', r: width * 0.2 },
      speed: [1.0 * flick, 2.2 * flick],
      gravity: 2.8,
      drag: 3.2,
      size: dropSize,
      aspect: [1.15, 1.75],
      rot: 'velocity',
      sizeOver: keys([0, 0.8], [0.15, 1], [0.7, 0.8], [1, 0]),
      alphaOver: flat ? 1 : fall(0.55),
      color: ['accent', 'primary', 'secondary'],
      glow: 0,
      world: true,
      depthOffset: (p) => Math.sin(p.i * 2.39996 + p.r[2] * TAU) * width * (0.3 + 0.9 * p.u) * flick,
    });
  }

  // 6. Brush head: sleek opaque calligraphy nib tuft seamlessly capping the stroke tip along its exact tangent.
  const nibLen = width * (1.04 + 0.16 * dryness);
  const nibW = width * 0.78;
  fx.shape(brushNib, {
    name: 'brushHead',
    size: [nibLen, nibW],
    facing: 'upright',
    pos: [0, 0, -0.055 * width],
    rot: (u) => brushAngle(u * PERIOD),
    color: 'secondary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: 0,
    p: {
      dryness,
      taper: 0.72 - 0.14 * dryness,
      width: soft ? 0.74 : 0.82,
    },
    close: closeHead,
  });
  fx.shape(brushNib, {
    name: 'brushHead',
    size: [nibLen, nibW],
    facing: 'upright',
    rot: (u) => brushAngle(u * PERIOD),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: 0,
    p: {
      dryness,
      taper: 0.72 - 0.14 * dryness,
      width: soft ? 0.74 : 0.82,
    },
    close: closeHead,
  });

  // Subtle tactile brush-contact feel and painterly sweep audio.
  fx.feel({ at: 0.02, shake: 0.04, zoom: 0.015 });
  fx.sound('sweep', { volume: 0.6, pitch: 0.92 });
  fx.sound('whoosh', { when: 'stop', volume: 0.5, pitch: 1.25 });
}

export default defineEffect({
  id: 'trail.ink-brush',
  title: 'Ink brush trail',
  category: 'trail',
  kind: 'trail',
  objects: ['brushHead'],
  use: 'A painterly calligraphy brush trail that lays down a thick ragged stroke with sharp-turn ink splatter, holds wet on the canvas, then dries into flecks from the tail; set handle.set("motion", 0) when moving it yourself.',
  find: {
    en: ['ink brush', 'brush stroke', 'calligraphy trail', 'sumi-e', 'painterly trail', 'dry brush', 'ink splatter', 'paint trail'],
    zh: ['水墨拖尾', '毛笔笔触', '书法拖尾', '飞白', '墨迹', '水墨笔刷'],
  },
  events: ['slide', 'buff.speed'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.25,
  center: [0, 0.75],
  extentMax: 3.5,
  elemental: true,
  params: {
    width: { default: 0.54, min: 0.28, max: 0.98, about: 'Width of the painted brush stroke in units; scales the core ribbon, dry bristles and brush tip.' },
    dryness: { default: 0.45, min: 0, max: 1, about: 'How dry and ragged the brush bristles are: 0 is a lush wet stroke, 1 is a rough dry-brush stroke with broken edges.' },
    holdTime: { default: 0.3, min: 0.12, max: 0.65, about: 'Seconds the painted ink holds wet and full along the path before drying from the tail.' },
    dryTime: { default: 0.2, min: 0.08, max: 0.45, about: 'Seconds the stroke tail takes to dry and break into flecks after the hold phase.' },
    bristles: { default: 48, min: 14, max: 110, about: 'Dry-brush bristle dabs and edge streaks laid down per second along the stroke.' },
    flecks: { default: 40, min: 0, max: 85, about: 'Drying ink flecks breaking off the stroke edges per second; 0 for none.' },
    splatter: { default: 10, min: 0, max: 24, about: 'Ink splatter droplets flicked off at sharp turns and along the sweep; 0 for none.' },
    flick: { default: 1.0, min: 0.4, max: 1.8, about: 'How fast and far ink splatter droplets fly outward from sharp turns.' },
  },
  variants: {
    sumi: {
      about: 'Traditional sumi-e ink: charcoal-slate dry brushwork with coarse bristles, abundant flecks and sharp-turn ink drops.',
      colors: ['#4b556b', '#2b3245', '#8b95ad'],
      params: { dryness: 0.85, width: 0.58, flecks: 65, splatter: 14 },
    },
    vermilion: {
      about: 'A bold vermilion seal-ink stroke: wide, wet crimson-and-gold brushwork that holds long with minimal dryness.',
      colors: ['#e83828', '#8f1818', '#ffad33'],
      params: { width: 0.72, dryness: 0.12, holdTime: 0.5, splatter: 14 },
    },
    drySketch: {
      about: 'A scratchy dry-brush charcoal sketch: narrow, broken bristles and dense drying flecks with no under-stroke or wet splatter.',
      params: { width: 0.42, dryness: 1.0, holdTime: 0.22, bristles: 95, flecks: 80, splatter: 0 },
      parts: { underStroke: { off: true } },
    },
    calligraphy: {
      about: 'A slow, deliberate calligraphic sweep: lush cobalt ink with a long drying hold and sweeping splatter arcs.',
      colors: ['#2b68ff', '#162d7a', '#6ad4ff'],
      speed: 0.65,
      params: { width: 0.64, dryness: 0.25, holdTime: 0.55, dryTime: 0.35, flick: 1.4 },
    },
    watercolor: {
      about: 'A soft painted wash: wide translucent teal-and-violet pigment with gentle edges and no splatter dots.',
      colors: ['#32c8b4', '#5b4ce8', '#ff7eb6'],
      opacity: 0.85,
      params: { width: 0.82, dryness: 0.2, holdTime: 0.45, splatter: 0, flecks: 16 },
    },
    snailTrail: {
      about: 'A slow snail trail glistens with a silvery stripe that dries into faint specks at the tail.',
      colors: ['#d7f4df', '#fbffff', '#497f81'],
      speed: 0.28,
      opacity: 0.75,
      params: { width: 0.36, dryness: 0.06, holdTime: 0.58, dryTime: 0.45, bristles: 90, flecks: 0, splatter: 0 },
      parts: { brushHead: { off: true }, stroke: { size: 0.46 }, bristles: { size: 0.8 } },
    },
    dryingMatte: {
      about: 'A silvery sheen on fresh blue-black ink fades to a matte charcoal stroke as it dries.',
      colors: ['#a0aec0', '#505460', '#383d48'],
      speed: 0.48,
      params: { width: 0.74, dryness: 0.07, holdTime: 0.62, dryTime: 0.32, bristles: 68, flecks: 0, splatter: 0 },
      parts: {
        underStroke: { colors: ['#303544', '#515461', '#292f3f'] },
        stroke: { size: 0.17, colors: ['#dae2ee', '#515461', '#414551'] },
        bristles: { size: 0.46 },
        brushHead: { size: 0.72, colors: ['#252b39', '#4a5163', '#b1bdcc'] },
      },
    },
    metallicPaint: {
      about: 'Bright flakes shimmer along the edges of a wet metallic gold paint trail as it breaks into specks.',
      colors: ['#ffe58a', '#804314', '#fff8c2'],
      params: { width: 0.7, dryness: 0.16, holdTime: 0.46, dryTime: 0.24, bristles: 72, flecks: 82, splatter: 5, flick: 0.7 },
      parts: {
        underStroke: { colors: ['#d99222', '#743c0c', '#bf7415'] },
        stroke: { size: 0.84, colors: ['#fff2a5', '#c6861e', '#fffcee'] },
        brushHead: { colors: ['#ffda62', '#b06a13', '#fffcee'] },
        bristles: { size: 0.68 },
        flecks: { size: 0.88, colors: ['#cf8526', '#ffdb65', '#fffef2'] },
      },
    },
    pinkStorm: {
      about: 'Vivid pink brushstrokes with storm-violet edges and pale rose flecks sweep fast like painted streaks across storm clouds.',
      colors: ['#ff66c4', '#33224f', '#ffd6f2'],
      speed: 1.35,
      params: { width: 0.76, dryness: 0.42, holdTime: 0.28, dryTime: 0.18, bristles: 70, flecks: 62, splatter: 22, flick: 1.7 },
      parts: {
        underStroke: { colors: ['#b98ad4', '#4a2f74', '#2e1f47'] },
        stroke: { colors: ['#ff4fb8', '#ff66c4', '#ff8ad6'] },
        brushHead: { colors: ['#ff66c4', '#ff9ee0', '#ffd6f2'] },
        bristles: { size: 0.88 },
        flecks: { size: 0.92 },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
