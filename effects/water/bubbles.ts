import { clamp01, defineEffect, ease, fade, keys, pulse, Rng } from '../../core/index.ts';
import type { Fx, Particle, Pen, Role, SimIo } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'rate' | 'height' | 'sizeMin' | 'sizeMax' | 'spread' | 'wobble' | 'split' | 'speed';

const PERIOD = 2;
const RELEASE = 1.2;
const UP = Math.PI / 2;

interface Bubble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  /** Normalised size within the current range, 0 = smallest, 1 = largest. */
  big: number;
  age: number;
  phase: number;
  freq: number;
  buoy: number;
  canSplit: boolean;
  splitAt: number;
  /** Brief flash/ring pop age when born from a split, 0..1. */
  pop: number;
  rand: number;
}

interface State {
  rng: Rng;
  bubbles: Bubble[];
  owed: number;
  warmed: boolean;
}

/** Shared builder for both normal and reduced-motion versions so parts, framing and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const height = fx.p.height;
  const spread = fx.p.spread;
  const lo = Math.min(fx.p.sizeMin, fx.p.sizeMax);
  const hi = Math.max(fx.p.sizeMin, fx.p.sizeMax);
  const wobble = calm ? fx.p.wobble * 0.25 : fx.p.wobble;
  const splitChance = calm ? 0 : fx.p.split;
  const riseSpeed = fx.p.speed;
  const rate = fx.p.rate;

  // 1. Vent / source shimmer on the floor where the bubbles emerge.
  const ventR = Math.max(0.35, spread * 1.05);
  // Flat themes shrink the vent shut within the first third of the release while still opaque, avoiding ghosts.
  const closeShrink = keys([0, 1], [0.32, 0]);
  if (flat) {
    fx.shape(solidRing, {
      name: 'vent', space: 'ground', size: ventR, color: 'primary', color2: 'accent', glow: 0,
      p: {
        radius: (u) => 0.42 + 0.16 * pulse(2)(u),
        width: (u) => 0.14 * chunk * (0.7 + 0.3 * pulse(2)(u)),
      },
      close: { size: closeShrink },
    });
  } else {
    fx.shape(ring, {
      name: 'vent', space: 'ground', size: ventR * 1.15, color: 'primary', color2: 'accent',
      alpha: (u) => 0.45 + 0.22 * pulse(2)(u), glow: 0.65,
      p: { radius: (u) => 0.42 + 0.16 * pulse(2)(u), width: 0.12, bloom: 0.7 },
      close: { size: closeShrink, alpha: closeShrink },
    });
  }

  // 2. Hero bubble column simulation: mixed sizes rising from the small source, big ones faster with wobble and
  // occasional splitting in two, small ones zigzagging; each drawn with a bright rim and specular highlight.
  const simSeed = fx.rand.int(0x7fffffff);
  const spawnOne = (s: State, y0: number, age0 = 0): void => {
    const rng = s.rng;
    const tSize = rng.next() ** 1.15;
    const r = lo + (hi - lo) * tSize;
    const big = hi > lo + 1e-4 ? (r - lo) / (hi - lo) : 0.5;
    // Bigger bubbles have stronger buoyancy and rise faster; smaller ones rise slower and zigzag more rapidly.
    const targetV = (1.35 + 1.45 * big) * riseSpeed * (0.72 + 0.08 * height);
    const x0 = (rng.next() - 0.5) * spread * 1.5;
    s.bubbles.push({
      x: x0,
      y: y0,
      vx: (rng.next() - 0.5) * 0.45,
      vy: targetV * rng.range(0.55, 0.85),
      r,
      big,
      age: age0,
      phase: rng.angle(),
      freq: big > 0.5 ? rng.range(3.2, 5.4) : rng.range(6.2, 9.6),
      buoy: targetV * 2.2,
      canSplit: big > 0.55 && splitChance > 0 && rng.next() < splitChance,
      splitAt: height * rng.range(0.3, 0.64),
      pop: 0,
      rand: rng.next(),
    });
  };

  const init = (): State => ({ rng: new Rng(simSeed), bubbles: [], owed: 0, warmed: false });

  const step = (s: State, dt: number, _t: number, _rng: unknown, io: SimIo): void => {
    // Release a small starting cluster at the source so early frames already show bubbles rising cleanly.
    if (!s.warmed) {
      s.warmed = true;
      const startCount = Math.max(3, Math.round(rate * 0.28 * io.intensity * io.density));
      for (let i = 0; i < startCount; i += 1) {
        spawnOne(s, s.rng.range(0.1, Math.min(0.95, height * 0.26)), s.rng.range(0.08, 0.2));
      }
    }
    if (!io.stopped) {
      s.owed += rate * io.intensity * io.density * dt;
    }
    const maxBubbles = Math.max(8, Math.round(140 * io.intensity * Math.max(0.25, io.density)));
    while (s.owed >= 1 && s.bubbles.length < maxBubbles) {
      s.owed -= 1;
      spawnOne(s, s.rng.range(0, 0.08));
    }

    const dragY = 2.1;
    const dragX = 2.7;
    const maxX = Math.max(0.95, spread * 1.45 + 0.55 * wobble);
    for (let i = s.bubbles.length - 1; i >= 0; i -= 1) {
      const b = s.bubbles[i]!;
      b.age += dt;
      if (b.pop > 0) b.pop = Math.max(0, b.pop - dt * 4.5);

      // Buoyancy scales with io.gravity (0 stalls in top-down/zero-g, negative sinks); io.wind pushes sideways.
      const ay = b.buoy * io.gravity;
      // Small bubbles zigzag sharply; big bubbles sway gently in broader arcs.
      const swayAmp = (b.big > 0.5 ? 1.8 : 3.6) * wobble;
      const ax = Math.sin(b.age * b.freq + b.phase) * swayAmp + io.wind;
      // Gentle column cohesion keeps the stream reading as a loose column rather than drifting out of bounds.
      const pullX = Math.abs(b.x) > maxX * 0.68 ? -Math.sign(b.x) * (Math.abs(b.x) - maxX * 0.68) * 4.5 : 0;

      // Subtle neighbour separation so bubbles fan out naturally instead of clumping on top of each other.
      let sepX = 0;
      for (let j = 0; j < s.bubbles.length; j += 1) {
        if (j !== i) {
          const o = s.bubbles[j]!;
          const dx = b.x - o.x;
          const dy = b.y - o.y;
          const minD = (b.r + o.r) * 1.15;
          const d2 = dx * dx + dy * dy;
          if (d2 > 1e-5 && d2 < minD * minD) {
            const d = Math.sqrt(d2);
            sepX += (dx / d) * (minD - d) * 4.2;
          }
        }
      }

      b.vx += (ax + pullX + sepX - b.vx * dragX) * dt;
      b.vy += (ay - b.vy * dragY) * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      // Honour any floor the game declares (bounce and horizontal friction).
      if (io.floor !== null && b.y - b.r < io.floor.y) {
        b.y = io.floor.y + b.r;
        if (b.vy < 0) b.vy = Math.abs(b.vy) * io.floor.bounce;
        b.vx *= Math.max(0, 1 - io.floor.friction);
      }

      // Keep within safe lateral reach even under strong wind or high wobble.
      const hardX = maxX + 0.55;
      if (b.x > hardX) { b.x = hardX; b.vx = Math.min(0, b.vx); }
      if (b.x < -hardX) { b.x = -hardX; b.vx = Math.max(0, b.vx); }

      // Big bubble split-in-two mid-column: divides into two smaller daughter bubbles nudged apart.
      if (b.canSplit && b.y >= b.splitAt && s.bubbles.length < maxBubbles) {
        b.canSplit = false;
        const rA = Math.max(lo, b.r * 0.72);
        const rB = Math.max(lo, b.r * 0.62);
        const kick = 0.72 + 0.38 * wobble;
        b.r = rA;
        b.big = hi > lo + 1e-4 ? clamp01((rA - lo) / (hi - lo)) : 0.4;
        b.buoy *= 0.88;
        b.vx -= kick;
        b.pop = 1;
        s.bubbles.push({
          x: b.x + rA * 0.72,
          y: b.y - rB * 0.22,
          vx: b.vx + kick * 2,
          vy: b.vy * 0.92,
          r: rB,
          big: hi > lo + 1e-4 ? clamp01((rB - lo) / (hi - lo)) : 0.3,
          age: b.age,
          phase: b.phase + 2.1,
          freq: b.freq * 1.35,
          buoy: b.buoy * 0.9,
          canSplit: false,
          splitAt: height * 2,
          pop: 1,
          rand: s.rng.next(),
        });
      }

      // Remove once bubbles reach the top surface, drop below the source (reversed gravity), or finish release.
      const maxAge = Math.max(3.6, height / Math.max(0.4, riseSpeed) + 1.5);
      const flatDone = flat && io.stopped && io.sinceStop >= RELEASE * 0.37;
      if (b.y >= height || b.y < -0.6 || b.age > maxAge || flatDone || (io.stopped && io.sinceStop >= RELEASE * 0.9)) {
        s.bubbles.splice(i, 1);
      }
    }
  };

  const draw = (s: State, pen: Pen, _t: number, io: SimIo): void => {
    // On stop(), let remaining bubbles rise away. The core fades sim marks by alpha (run.env = 1 -> 0 over RELEASE),
    // so in flat themes (toon/pixel) shrink bubbles cleanly to 0 within the first 36% of RELEASE while run.env >= 0.64:
    // that keeps pixel completely solid (no checkerboard) and toon crisp (no beige ghost).
    let stopScale = 1;
    let stopAlpha = 1;
    if (io.stopped) {
      const e = clamp01(io.sinceStop / RELEASE);
      if (flat) {
        stopScale = e < 0.08 ? 1 : clamp01(1 - (e - 0.08) / 0.28);
      } else {
        stopAlpha = e < 0.4 ? 1 : clamp01(1 - (e - 0.4) / 0.46);
      }
    }
    if (stopScale <= 0.01 || stopAlpha <= 0.01) return;

    for (let i = 0; i < s.bubbles.length; i += 1) {
      const b = s.bubbles[i]!;
      const yNorm = clamp01(b.y / Math.max(0.5, height));
      // Smooth emergence at the source and surface fade/shrink over the top 24% of height.
      const enter = ease.out(clamp01(b.age / 0.09));
      const topShare = yNorm > 0.76 ? clamp01((1 - yNorm) / 0.24) : 1;
      const sizeScale = enter * stopScale * (flat ? topShare : 0.85 + 0.15 * topShare);
      const alpha = stopAlpha * (flat ? 1 : enter * ease.smooth(topShare));
      const r = b.r * sizeScale * (fx.look.outline > 0 && !soft && !pixel ? 0.84 : 1);
      if (r >= 0.028 && alpha > 0.01) {
        // Big bubbles visibly wobble in shape (squish horizontally/vertically as they rise); small ones stay round.
        const deform = b.big > 0.4 && !pixel ? 1 + (0.14 * b.big * Math.min(1.4, wobble)) * Math.sin(b.age * b.freq * 1.4 + b.phase) : 1;
        const rot = b.big > 0.4 && !pixel ? 0.18 * Math.cos(b.age * b.freq + b.phase) : 0;

        // Three-role rim/body depth: primary foreground bubbles, accent iridescent/split bubbles, secondary deeper bubbles.
        const rimRole: Role = b.pop > 0.2 || b.rand > 0.62 ? 'accent' : b.rand < 0.28 ? 'secondary' : 'primary';

        if (fx.look.outline > 0 && !soft && !pixel) {
          // Hard-edged outlined themes (toon): a 'ring' mark gets eaten entirely by its inner+outer ink outline, so draw
          // a crisp cel-shaded filled bubble disc with a single outer ink border and a curved upper-left specular shine.
          pen.mark({
            x: b.x, y: b.y, size: r, sprite: 'disc', color: rimRole,
            alpha, aspect: deform, rot, glow: 0, rand: b.rand,
          });
          if (r >= 0.08) {
            pen.mark({
              x: b.x - r * 0.34, y: b.y + r * 0.34, size: Math.max(0.028, r * 0.15), sprite: 'disc', color: 'core',
              alpha, aspect: 1.75, rot: 0.78, glow: 0, rand: b.rand,
            });
          }
          if (r >= 0.18) {
            pen.mark({
              x: b.x - r * 0.1, y: b.y + r * 0.54, size: Math.max(0.024, r * 0.075), sprite: 'disc', color: 'core',
              alpha, glow: 0, rand: b.rand,
            });
          }
        } else {
          // Soft-light themes (neon) get a translucent interior glow behind the rim; pixel stays crisp hollow rings.
          if (soft) {
            pen.mark({
              x: b.x, y: b.y, size: r * 0.92, sprite: 'disc', color: 'secondary',
              alpha: 0.22 * alpha, aspect: deform, rot, glow: 0.2, rand: b.rand,
            });
          }
          pen.mark({
            x: b.x, y: b.y, size: r, sprite: 'ring', color: rimRole,
            alpha: (soft ? 0.94 : 1) * alpha, aspect: deform, rot, glow: soft ? 0.72 : 0, rand: b.rand,
          });
          if (r >= 0.13 && soft) {
            const causticRole: Role = rimRole === 'accent' ? 'primary' : 'accent';
            pen.mark({
              x: b.x + r * 0.26, y: b.y - r * 0.26, size: r * 0.24, sprite: 'disc', color: causticRole,
              alpha: 0.42 * alpha, glow: 0.65, rand: b.rand,
            });
          }
          const hlSize = Math.max(0.032, r * (pixel ? 0.28 : 0.22));
          pen.mark({
            x: b.x - r * 0.33, y: b.y + r * 0.33, size: hlSize, sprite: pixel ? 'square' : 'disc', color: 'core',
            alpha: (soft ? 0.95 : 1) * alpha, aspect: pixel ? 1 : 1.5, rot: pixel ? 0 : 0.78, glow: soft ? 0.85 : 0, rand: b.rand,
          });
        }
      }
    }
  };

  fx.sim({ name: 'bubbles', init, step, draw });

  // 3. Fine aerated micro-bubble fizz streaming up from the source using real negative gravity (buoyancy) & wobble.
  // Max life 1.0 divides PERIOD (2 s) cleanly for exact seamless looping.
  const fizzRate = rate * 0.9 * fx.intensity;
  const fizzSpeed = (1.1 + 0.38 * height) * riseSpeed;
  const clipTop = (p: Particle): void => {
    if (p.y >= height || p.y < -0.5) {
      p.alpha = 0;
      p.size = 0;
      return;
    }
    const yNorm = clamp01(p.y / Math.max(0.5, height));
    if (yNorm > 0.72) {
      const t = clamp01((1 - yNorm) / 0.28);
      if (flat) p.size *= t;
      else p.alpha *= t;
    }
  };
  fx.sprites({
    name: 'fizz', sprite: 'mote', rate: fizzRate, life: [0.55, 1],
    from: { shape: 'disc', r: Math.max(0.14, spread * 0.58) },
    dir: UP, spread: 0.38, speed: [fizzSpeed * 0.65, fizzSpeed * 1.1],
    gravity: -2.2 * riseSpeed, drag: 0.75,
    wobble: { amp: 0.14 * wobble, freq: 3.4 },
    size: [0.04, 0.075], sizeOver: keys([0, 0.4], [0.15, 1], [0.85, 0.85], [1, 0.2]),
    alpha: soft ? 0.75 : 1, alphaOver: fade(0.08, 0.28),
    color: ['core', 'accent', 'primary'], glow: 0.8,
    each: clipTop,
    close: { size: keys([0, 1], [0.32, 0]) },
  });

  // 4. Delicate surface shimmer/pop glints at the top of the column where rising bubbles meet the water surface.
  fx.sprites({
    name: 'surface', at: 0.45, sprite: 'flare', rate: Math.max(2, rate * 0.32) * fx.intensity, life: [0.25, 0.5],
    from: { shape: 'box', w: spread * 2.2, h: 0.24, at: [0, height - 0.14] },
    dir: UP, spread: 1.6, speed: [0.15, 0.55], gravity: -0.6 * riseSpeed, drag: 2.8,
    size: [0.06, 0.12], sizeOver: keys([0, 0.2], [0.35, 1], [1, 0]),
    rot: [0, 1.57], spin: [-2, 2],
    alpha: soft ? 0.78 : 1, alphaOver: fade(0.1, 0.45),
    color: ['core', 'accent', 'primary'], glow: 0.85,
    close: { size: keys([0, 1], [0.3, 0]) },
  });

  // 5. Soft underwater caustic light illuminating the bubble column for lit/3D hosts.
  fx.light({
    name: 'light', pos: [0, height * 0.45], color: 'primary',
    intensity: (u) => 0.45 + 0.15 * pulse(1)(u), radius: Math.max(2.6, height * 0.9),
    close: { alpha: keys([0, 1], [0.65, 0]) },
  });

  // 6. Soft looping underwater ambience + gentle release pop sounds.
  fx.sound('rain', { loop: true, pitch: 0.65, volume: 0.22 });
  fx.sound('pop', { at: 0.1, pitch: 1.15, volume: 0.35 });
  fx.sound('pop', { when: 'stop', at: 0.16, pitch: 1.35, volume: 0.3 });
}

export default defineEffect({
  id: 'water.bubbles',
  title: 'Underwater bubbles',
  category: 'water',
  kind: 'bubbles',
  objects: [],
  use: 'Bubbles rising underwater from a vent, a diver or a sunken object; play at the source and stop it when the bubbling ends.',
  find: {
    en: ['underwater bubbles', 'bubbles', 'air bubbles', 'vent bubbles', 'diver bubbles', 'sea vent', 'oxygen', 'aquarium', 'water'],
    zh: ['水下气泡', '气泡', '泡泡', '冒泡', '海底气孔', '潜水气泡'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 2.3,
  center: [0, 1.9],
  extentMax: 4.8,
  params: {
    rate: { default: 14, min: 3, max: 32, about: 'Bubbles rising from the source per second.' },
    height: { default: 3.8, min: 1.8, max: 6.2, about: 'Height of the rising bubble column in units before bubbles reach the surface and fade out.' },
    sizeMin: { default: 0.09, min: 0.05, max: 0.2, about: 'Smallest bubble radius in units (low end of the size range).' },
    sizeMax: { default: 0.34, min: 0.16, max: 0.56, about: 'Largest bubble radius in units (high end of the size range).' },
    spread: { default: 0.58, min: 0.18, max: 1.3, about: 'Width of the source and loose rising column in units.' },
    wobble: { default: 1, min: 0.1, max: 2, about: 'How strongly large bubbles wobble and small bubbles zigzag as they rise.' },
    split: { default: 0.35, min: 0, max: 0.85, about: 'Chance that a large bubble splits into two smaller bubbles mid-column; 0 keeps every bubble whole.' },
    speed: { default: 1, min: 0.5, max: 1.8, about: 'How fast bubbles rise through the water, as a share of normal buoyancy.' },
  },
  variants: {
    thermal: {
      about: 'A vigorous hydrothermal vent: a tall, fast column of large, frequently splitting bubbles.',
      colors: ['#6cf2ff', '#1b72b8', '#fff4b8'],
      params: { rate: 26, height: 5.2, sizeMax: 0.48, speed: 1.5, split: 0.7 },
    },
    diver: {
      about: 'A diver exhaling underwater: a narrow, gentle stream of small cool-blue bubbles with no floor vent.',
      colors: ['#8ce8ff', '#2c68c4', '#e8fbff'],
      params: { rate: 10, height: 3.2, sizeMin: 0.07, sizeMax: 0.24, spread: 0.28, split: 0.15 },
      parts: { vent: { off: true } },
    },
    acid: {
      about: 'A bubbling acid vat: huge, slow, heavily wobbling toxic-green bubbles that frequently split.',
      colors: ['#8eff3a', '#266b14', '#f2ff8a'],
      params: { rate: 12, sizeMin: 0.14, sizeMax: 0.52, wobble: 1.7, speed: 0.7, split: 0.6 },
    },
    champagne: {
      about: 'Fine sparkling fizz: a dense, brisk stream of tiny golden bubbles rising nearly straight.',
      colors: ['#ffe89e', '#c9932e', '#fffdf0'],
      params: { rate: 30, height: 4.8, sizeMin: 0.05, sizeMax: 0.16, wobble: 0.35, speed: 1.4, split: 0 },
    },
    deep: {
      about: 'A quiet abyssal ocean seep: sparse, slow-drifting teal-violet bubbles with no surface pop.',
      colors: ['#5ce6d0', '#1a2f6e', '#b89eff'],
      speed: 0.65,
      params: { rate: 6, height: 4.4, spread: 0.75, wobble: 1.3 },
      parts: { surface: { off: true } },
    },
    statueGlints: {
      about: 'Pale turquoise sparkles wink across the crown of a submerged statue as fine flecks drift up its sides.',
      colors: ['#00c9ba', '#146499', '#50daff'],
      speed: 0.78,
      glow: 1.8,
      density: 1.8,
      params: { rate: 29, height: 2.8, spread: 1.25, wobble: 0.55, speed: 0.8 },
      parts: {
        vent: { off: true },
        bubbles: { off: true },
        fizz: { size: 2.25, offset: [0, 0.65], brightness: 1.2 },
        surface: { size: 4, offset: [0, -0.14], brightness: 1.2 },
      },
    },
    sparkleMist: {
      about: 'A wide, slow-drifting underwater veil of tiny sparkling aqua-white bubbles and shimmering micro-bubble mist.',
      colors: ['#5cf0ff', '#1b8cc4', '#e8ffff'],
      glow: 1.65,
      density: 1.75,
      intensity: 1.1,
      params: { rate: 32, height: 3.5, sizeMin: 0.05, sizeMax: 0.16, spread: 1.3, wobble: 1.0, split: 0, speed: 0.72 },
      parts: {
        vent: { off: true },
        bubbles: { size: 0.65 },
        fizz: { colors: ['#7ef5ff', '#28b8e0', '#e6ffff'], size: 1.5, stretch: [1.15, 1.35], offset: [0, 0.5], brightness: 1.1 },
        surface: { colors: ['#ffffff', '#9ef8ff', '#ffffff'], size: 1.85, offset: [0, -0.8], brightness: 1.3 },
      },
    },
    microMotes: {
      about: 'A loose cloud of tiny fine motes streaming steadily upward underwater, with no large bubble rims.',
      colors: ['#00b4d8', '#006f9e', '#7ce8f7'],
      glow: 1.55,
      density: 2,
      intensity: 1.2,
      params: { rate: 32, height: 3.6, spread: 0.72, wobble: 0.35, split: 0, speed: 1.55 },
      parts: {
        vent: { off: true },
        bubbles: { off: true },
        fizz: { size: 1.45, stretch: [1.15, 1.45], brightness: 1.2 },
        surface: { size: 1.5, brightness: 1.15 },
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
