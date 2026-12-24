import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { bentPanel, wheelTrim } from '../../shapes/crash-parts.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'size' | 'debris' | 'smokeTime' | 'sparks' | 'glass' | 'parts' | 'dust' | 'throw';

/** Total length in seconds: hard crunch, tumbling parts, then ~2 s of thin smoke curling up from the wreck. */
const DURATION = 2.4;
/** Room factor around the soft shockwave ring so its outer bloom never clips against the quad edge. */
const ROOM = 1.25;

/**
 * Pure ballistic trajectory for a tumbling wreckage shape (wheel trim or bent panel) that respects the game's
 * `gravity`, `wind` and `floor` bounce options.
 */
function tumbleAt(
  t: number, x0: number, y0: number, vx0: number, vy0: number, gBase: number, radius: number,
  gScale: number, wind: number, floor: { y: number; bounce: number; friction: number } | undefined,
): Vec2 {
  const g = gBase * gScale;
  const ax = wind * 0.25;
  const rawX = x0 + vx0 * t + 0.5 * ax * t * t;
  const rawY = y0 + vy0 * t - 0.5 * g * t * t;
  if (!floor) return [rawX, rawY];

  const floorY = floor.y + radius;
  if (y0 < floorY - 0.001) return [rawX, rawY];
  if (g <= 0.001) return [rawX, Math.max(floorY, rawY)];

  // Time when the falling part first meets the game's floor.
  const disc = vy0 * vy0 + 2 * g * (y0 - floorY);
  if (disc < 0) return [rawX, Math.max(floorY, rawY)];
  const tb = (vy0 + Math.sqrt(disc)) / g;
  if (t <= tb) return [rawX, Math.max(floorY, rawY)];

  const dt = t - tb;
  const xb = x0 + vx0 * tb + 0.5 * ax * tb * tb;
  const vyHit = vy0 - g * tb;
  const vy1 = Math.abs(vyHit) * floor.bounce;
  const vx1 = (vx0 + ax * tb) * (1 - 0.45 * floor.friction);
  const yAfter = floorY + vy1 * dt - 0.5 * g * dt * dt;
  return [xb + vx1 * dt + 0.5 * ax * dt * dt, Math.max(floorY, yAfter)];
}

/** Shared builder for full and reduced-motion versions so both stay in sync. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const S = fx.p.size * k;
  const n = fx.intensity;
  const throwK = fx.p.throw * (calm ? 0.55 : 1);
  const smokeDur = fx.p.smokeTime;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  // Flat themes enlarge particles by `chunk`; scale puffs partially back so they match neon's proportions.
  const P = S / Math.sqrt(chunk);

  // True dark dust/smoke by default; pure secondary when the game recolours the effect or the part.
  const dustPaint: Role | readonly Role[] = fx.recoloured('dust') ? 'secondary' : flat ? 'dark' : ['secondary', 'dark'];
  const smokePaint: Role | readonly Role[] = fx.recoloured('smoke') ? 'secondary' : flat ? 'dark' : ['secondary', 'secondary', 'dark'];

  // ---- 1. Hard mechanical crunch at the contact point: jagged starburst, impact flash and shock ring.
  if (soft) {
    fx.shape(glow, {
      name: 'crunch', dur: calm ? 0.28 : 0.16, size: ramp(0.8 * S, 1.45 * S, ease.outExpo),
      color: 'primary', color2: 'core', glow: 1,
      alpha: calm ? keys([0, 0.55], [0.22, 0.65], [1, 0]) : keys([0, 0.92], [0.25, 0.72], [1, 0]),
      p: { power: 1.6 },
    });
  }
  if (!calm) {
    fx.shape(burst, {
      name: 'crunch', dur: flat ? 0.13 : 0.15,
      size: flat ? keys([0, 0.72 * S], [0.3, 1.3 * S], [0.72, 0.96 * S], [1, 0]) : ramp(0.5 * S, 1.32 * S, ease.outExpo),
      rot: fx.rand.angle(), color: 'primary', color2: 'core',
      alpha: flat ? 1 : fall(0.32, ease.out), glow: flat ? 0 : 0.95,
      p: { spikes: 9, sharp: 2.2, inner: ramp(0.32, 0.12), jitter: 0.58 },
    });
  }
  if (flat) {
    fx.shape(solidRing, {
      name: 'crunch', at: calm ? 0 : 0.045, dur: calm ? 0.34 : 0.2, size: 1.62 * S,
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.24, 0.92, ease.outCubic), width: ramp(0.16, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'crunch', at: calm ? 0 : 0.035, dur: calm ? 0.38 : 0.24, size: 1.62 * S * ROOM,
      color: 'accent', color2: 'core', glow: 0.95,
      alpha: calm ? keys([0, 0.55], [0.2, 0.7], [1, 0]) : fall(0.22, ease.out),
      p: { radius: ramp(0.22 / ROOM, 0.92 / ROOM, ease.outCubic), width: ramp(0.19 / ROOM, 0.04 / ROOM, ease.out) },
    });
  }

  // ---- 2. Punch of dust and impact smoke blasting outward from the crunch point.
  if (fx.p.dust > 0) {
    fx.sprites({
      name: 'dust', sprite: 'puff', at: 0.02, count: fx.p.dust * n, emit: 0.04, life: [0.38, 0.62],
      from: { shape: 'disc', r: 0.34 * S }, speed: [1.8 * S * throwK, 3.8 * S * throwK], drag: 4.2,
      gravity: -0.75 * S, wobble: calm ? undefined : { amp: 0.07 * S, freq: 1.6 },
      size: flat ? [0.23 * P, 0.38 * P] : [0.3 * S, 0.5 * S],
      sizeOver: flat ? keys([0, 0.35], [0.2, 1.05], [0.72, 0.88], [1, 0]) : keys([0, 0.35], [0.22, 1.15], [0.8, 1.3], [1, 0]),
      alpha: soft ? 0.8 : 1, alphaOver: flat ? undefined : fade(0.06, 0.48),
      color: dustPaint, glow: soft ? 0.1 : 0,
    });
  }

  // ---- 3. Bright sparks showering outward from the metal-on-metal collision.
  if (fx.p.sparks > 0) {
    const sparkShrink = keys([0, 1], [0.6, 0.82], [1, 0]);
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: 0.01, count: fx.p.sparks * n, emit: 0.04, life: [0.24, 0.52],
      from: { shape: 'disc', r: 0.18 * S }, dir: Math.PI * 0.5, spread: 3.6,
      speed: [3.2 * S * throwK, 7.2 * S * throwK], drag: 3.0, gravity: 5.8 * S,
      size: [0.055, 0.095], aspect: [2.6, 4.8], sizeOver: sparkShrink,
      alphaOver: flat ? undefined : fall(0.45),
      color: ['core', 'primary', 'accent', 'secondary'], glow: flat ? 0 : 1,
    });
  }

  // ---- 4. Burst of glittering small glass bits (windshield / headlights) scattering outward.
  if (fx.p.glass > 0) {
    const glassCount = Math.max(4, fx.p.debris * 0.65 * fx.p.glass) * n;
    const glassShrink = keys([0, 0.7], [0.12, 1], [0.78, 0.88], [1, 0]);
    fx.sprites({
      name: 'glass', sprite: 'diamond', at: 0.01, count: glassCount, emit: 0.04, life: [0.34, 0.68],
      from: { shape: 'disc', r: 0.24 * S }, dir: Math.PI * 0.5, spread: 3.2,
      speed: [2.3 * S * throwK, 5.2 * S * throwK], drag: 1.8, gravity: 6.2 * S,
      size: flat ? [0.075 * Math.sqrt(S), 0.13 * Math.sqrt(S)] : [0.095 * Math.sqrt(S), 0.165 * Math.sqrt(S)],
      aspect: [1.1, 1.9], rot: [0, TAU], spin: calm ? [-2, 2] : [-10, 10],
      sizeOver: glassShrink, alphaOver: flat ? undefined : fall(0.65),
      color: ['core', 'accent', 'accent'], glow: flat ? 0 : 1,
    });
  }

  // ---- 5. Chunky metal scrap pieces scattering outward with gravity.
  const metalCount = Math.max(3, fx.p.debris * 0.5) * n;
  fx.sprites({
    name: 'metal', sprite: 'shard', at: 0.015, count: metalCount, emit: 0.04, life: [0.36, 0.7],
    from: { shape: 'disc', r: 0.25 * S }, dir: Math.PI * 0.5, spread: 3.1,
    speed: [1.9 * S * throwK, 4.4 * S * throwK], drag: 1.5, gravity: 6.8 * S,
    size: flat ? [0.078 * Math.sqrt(S), 0.135 * Math.sqrt(S)] : [0.095 * Math.sqrt(S), 0.165 * Math.sqrt(S)],
    aspect: [1.1, 2.0], rot: [0, TAU], spin: calm ? [-2, 2] : [-12, 12],
    sizeOver: keys([0, 0.7], [0.1, 1], [0.8, 0.9], [1, 0]),
    alphaOver: flat ? undefined : fall(0.7),
    color: ['primary', 'secondary', 'secondary'], glow: 0,
  });

  // ---- 6. Signature tumbling wreckage: a spoked wheel trim and a bent metal panel arcing & spinning away.
  if (fx.p.parts > 0) {
    const partSize = fx.p.parts * S;
    const gScale = fx.look.gravity;
    const wind = fx.look.wind;
    const floor = fx.look.floor;
    const flip = fx.rand.sign();
    const partShrink = keys([0, 0.35], [0.08, 1], [0.82, 0.96], [1, 0]);

    // Wheel trim / hubcap arcing to one side and spinning fast.
    const wheelDur = calm ? 0.8 : 0.94;
    const wheelR = 0.32 * partSize;
    const wheelVx = flip * (1.65 + fx.rand.next() * 0.45) * S * throwK;
    const wheelVy = (3.25 + fx.rand.next() * 0.6) * S * throwK;
    const wheelA0 = fx.rand.angle();
    const wheelSpin = -flip * (calm ? 4 : 13);
    fx.shape(wheelTrim, {
      name: 'parts', at: 0.02, dur: wheelDur,
      pos: (u) => tumbleAt(u * wheelDur, flip * 0.12 * S, 0.12 * S, wheelVx, wheelVy, 8.2 * S, wheelR * 0.84, gScale, wind, floor),
      size: (u) => wheelR * partShrink(u),
      rot: ramp(wheelA0, wheelA0 + wheelSpin),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { radius: 0.84, spokes: 5, hub: 0.3 },
    });

    // Crumpled bent fender / hood panel tumbling away in the opposite direction.
    const panelDur = calm ? 0.76 : 0.88;
    const panelR = 0.38 * partSize;
    const panelVx = -flip * (1.45 + fx.rand.next() * 0.45) * S * throwK;
    const panelVy = (2.9 + fx.rand.next() * 0.6) * S * throwK;
    const panelA0 = fx.rand.angle();
    const panelSpin = flip * (calm ? 3 : 9.5);
    fx.shape(bentPanel, {
      name: 'parts', at: 0.025, dur: panelDur,
      pos: (u) => tumbleAt(u * panelDur, -flip * 0.14 * S, 0.14 * S, panelVx, panelVy, 8.6 * S, panelR * 0.6, gScale, wind, floor),
      size: (u) => panelR * partShrink(u),
      rot: ramp(panelA0, panelA0 + panelSpin),
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { bend: 0.42, seed: fx.rand.next() },
    });
  }

  // ---- 7. Thin smoke curling steadily upward from the wreck for ~2 s (driven by `smokeTime`).
  const smokeEmit = smokeDur * 0.62;
  const smokeLifeMin = smokeDur * 0.28;
  const smokeLifeMax = smokeDur * 0.38;
  const smokeCount = Math.max(6, Math.round(28 * (smokeDur / 2))) * n;
  fx.sprites({
    name: 'smoke', sprite: 'puff', at: 0.18, count: smokeCount, emit: smokeEmit,
    life: [smokeLifeMin, smokeLifeMax],
    from: { shape: 'box', w: 0.32 * S, h: 0.18 * S, at: [0, 0.04 * S] },
    dir: Math.PI / 2, spread: 0.32, speed: [1.05 * S, 1.75 * S], drag: 0.6, gravity: -2.45 * S,
    wobble: calm ? { amp: 0.06 * S, freq: 1.1 } : { amp: 0.18 * S, freq: 1.8 },
    size: flat ? [0.105 * P, 0.18 * P] : [0.16 * S, 0.27 * S],
    sizeOver: flat ? keys([0, 0.45], [0.2, 1], [0.84, 0.85], [1, 0]) : keys([0, 0.3], [0.24, 1], [0.8, 1.32], [1, 0]),
    alpha: soft ? 0.84 : 1, alphaOver: flat ? undefined : fade(0.12, 0.48),
    color: smokePaint, glow: soft ? 0.12 : 0,
  });

  // ---- 8. Impact light, heavy camera shake + 0.06 s hitstop, and mechanical crunch sounds.
  fx.light({
    name: 'light', dur: 0.3, color: 'primary', radius: 4 * S,
    intensity: calm ? keys([0, 0.4], [0.2, 0.9], [1, 0]) : keys([0, 2.2], [0.18, 1.2], [1, 0]),
  });
  fx.feel(calm ? { hitstop: 60 } : { shake: 0.48, hitstop: 60, zoom: 0.04 });
  fx.sound('heavy', { volume: 0.9, pitch: 0.85 });
  fx.sound('hit', { at: 0.02, volume: 0.7, pitch: 1.45 });
  fx.sound('whoosh', { at: 0.06, volume: 0.42, pitch: 0.75 });
}

export default defineEffect({
  id: 'vehicle.crash',
  title: 'Vehicle crash',
  category: 'vehicle',
  kind: 'debris',
  objects: [],
  use: 'Two vehicles, or a vehicle and a wall, collide: play it at the point of contact for a hard crunch with flying glass, scrap, tumbling parts and lingering hood smoke.',
  find: {
    en: ['vehicle crash', 'car crash', 'collision', 'wreck', 'fender bender', 'metal crunch', 'smash', 'car smash', 'hubcap'],
    zh: ['撞车', '车辆碰撞', '车祸', '碰撞特效', '金属撞击', '残骸飞溅', '事故冒烟'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: DURATION,
  // Debris arcs outward and thin smoke curls high above the contact point, so centre slightly above the origin.
  center: [0, 0.4],
  extent: 2.55,
  // At size 2, throw 1.7, parts 1.8 and smokeTime 2.18, flying sparks/parts and rising smoke reach ~5.9 units from center.
  extentMax: 6.2,
  elemental: true,
  params: {
    size: { default: 1, min: 0.5, max: 2, about: 'Overall scale of the collision, burst and tumbling wreckage in units.' },
    debris: { default: 20, min: 4, max: 44, about: 'Number of metal pieces and glass bits scattered outward by the crunch.' },
    smokeTime: { default: 2, min: 0.55, max: 2.18, about: 'How many seconds thin smoke curls up from the wreck after impact.' },
    sparks: { default: 22, min: 0, max: 48, about: 'Hot sparks sprayed from the metal crunch; 0 for none.' },
    glass: { default: 1, min: 0, max: 2, about: 'Share of glittering glass shards in the debris burst; 0 for none.' },
    parts: { default: 1, min: 0, max: 1.8, about: 'Size of the tumbling bent panel and wheel trim; 0 for none.' },
    dust: { default: 12, min: 0, max: 26, about: 'Puffs of impact dust punched out at the collision; 0 for none.' },
    throw: { default: 1, min: 0.5, max: 1.7, about: 'How fast and far the sparks, debris and wreckage parts fly outward.' },
  },
  variants: {
    fenderBender: {
      about: 'A low-speed scrape: compact crunch, light sparks, a few glass chips, no tumbling parts and a shorter smoke curl.',
      params: { size: 0.82, debris: 10, sparks: 14, parts: 0, dust: 9, smokeTime: 1.45, throw: 0.72 },
      shake: 0.4, pitch: 1.25,
    },
    pileup: {
      about: 'A high-speed highway wreck: huge crunch, dense flying scrap and glass, oversized tumbling parts and heavy smoke.',
      params: { size: 1.6, debris: 40, sparks: 42, parts: 1.5, dust: 22, throw: 1.4, smokeTime: 2.15 },
      shake: 1.7,
    },
    electric: {
      about: 'A short-circuiting electric vehicle smash: bright cyan-violet spark shower, heavy glass scatter and no dust cloud.',
      colors: ['#5cf0ff', '#5842ff', '#fff07a'],
      params: { sparks: 44, glass: 1.7, dust: 0, smokeTime: 1.3 },
      jitter: 0.6,
    },
    desert: {
      about: 'An off-road dirt smash: warm ochre dust punching wide, rusty tumbling parts and only a few sparks.',
      colors: ['#e8a855', '#8f5a2b', '#ffe6b0'],
      params: { dust: 24, sparks: 6, glass: 0.4, smokeTime: 1.5, throw: 0.9 },
    },
    cartoon: {
      about: 'A slapstick comic bonk: bold crimson-gold impact burst, huge spinning wheel trim and panel, and bouncy low throw.',
      colors: ['#ff4747', '#ffd23f', '#42d4ff'],
      params: { parts: 1.7, glass: 1.5, throw: 0.85, smokeTime: 1.1 },
      pitch: 1.15,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
